/* ==== audio/music.js — Llama Radio: the soundtrack manager (BROWSER) ====
   ONE authoritative background-music player for the whole game. It plays the supplied Original Game Soundtrack (config/soundtrack.js, files in
   assets/soundtrack/, shipped unmodified) and nothing else; there is no synthesised stand-in for these tracks.
   CONTEXTS (contextFor, a pure table): what the game is doing decides which track plays unless the player picked one in Llama Radio.
     intro    studio logos, opening cinematic, title  -> Main Theme (starts at the first screen after the click-to-start gate)
     menu     main menu and every screen reached from it, Llama Radio, settings, lobby... -> Retro 8-Bit Edition: the first song on the main menu (the
              Main Theme crossfades into it), never restarted by navigation
     select   character select and map select -> Retro 8-Bit Edition too (the same song carries on, no restart)
     battle   arena intro, match, pause (and settings / training opened from it) -> a random ENABLED track, no back-to-back repeats (unless only one is
              enabled), advancing automatically through long matches; respawns, KOs and eliminations never touch it
     victory  victory, results, statistics -> Main Theme entering at its highest-energy section (analysis, not by ear), smooth crossfade from the battle track
   LLAMA RADIO OVERRIDE: playing a track in the radio sets `sel`; every non-battle, non-intro, non-victory context then plays it (repeat / shuffle apply).
     Starting a battle clears it. Pausing in the radio pauses the music until Play or the next battle.
   LEVELS: bus = Master x Music (x Cinematic during the opening) x duck; each track also has its measured loudness-matching gain (analysis.json, applied
     here at playback, the files are never altered) and a context level (battle is quiet). Announcements / ultimates call duck() to lower the music briefly.
   SWITCHES: muteAll, musicOn, soundOn (LR.settings). soundOn / muteAll are applied at the audio-context level (audio.js routes every non-music node
   through LR.audio.buses.gate; the music uses the real output). Speech synthesis is gated and scaled by Character voice volume here too.
   LOADING: tracks load on demand (at most the current and the fading one exist). A track that cannot be loaded (blocked, missing, corrupt) is marked
   unavailable and skipped; if nothing loads at all active() turns false and the old synthesised menu / cinematic music is allowed again.
   UNVERIFIED by execution: how it sounds, and playback inside the published page (browser autoplay / media loading). */
(function () {
  const LR = globalThis.LR; LR.audio = LR.audio || {};
  const ST = LR.soundtrack, byId = ST.byId;
  const FADE = { intro: 1.2, menu: 1.2, select: 1.3, victory: 1.6, battle: 1.5, none: .7 };
  const LEVEL = { intro: .85, menu: .85, select: .8, victory: .9, battle: .3 };               // battle music sits quietly under the fight
  const dbLin = db => Math.pow(10, db / 20);

  /* pure: application state (+ is a match up behind it) -> context */
  function contextFor(state, inMatch) {
    switch (state) {
      case 'studio_intro': case 'game_intro': case 'title': return 'intro';
      case 'arena_intro': case 'match': case 'paused': return 'battle';
      case 'victory': case 'results': case 'stats': return 'victory';
      case 'character_select': case 'arena_select': return 'select';
      case 'settings': case 'training': return inMatch ? 'battle' : 'menu';
      case 'main_menu': case 'mode_select': case 'match_config': case 'lobby': case 'roster': case 'credits': case 'radio': case 'online': case 'online_lobby': return 'menu';
      default: return 'none';                                                                 // the click-to-start gate (nothing can play before it) and loading
    }
  }

  const files = () => (LR.assets && LR.assets.soundtrack && LR.assets.soundtrack.files) || {};
  function meta(id) { const t = byId[id], f = t && files()[t.file]; return f ? { url: f.url, duration: f.duration || 0, gainDb: f.gainDb || 0, climax: f.climaxStart || 0 } : null; }
  const S = () => LR.settings || {};
  const prefs = () => LR.profile ? (LR.profile.radio = LR.profile.radio || ST.defaults()) : (fallbackPrefs = fallbackPrefs || ST.defaults());
  let fallbackPrefs = null;
  const save = () => { try { if (LR.saveSettings) LR.saveSettings(); } catch (e) { /* storage optional */ } };

  let want = 'none', inMatch = false, cur = null, sel = null, userPaused = false, history = [], bag = [], lastBattle = null, lastCtx = 'none', started = false;
  let sawOk = false, sawBad = 0, speechPatched = false, lastSound = true, duckUntil = 0, duckF = 1, duckNow = 1, finished = false;
  const badUrls = {}, dying = [], listeners = [];
  const isBad = id => { const m = meta(id); return !m || !!badUrls[m.url]; };
  const ready = () => { const B = LR.audio.buses; return !!(B && B.ctx && B.out && B.ctx.state === 'running'); };
  const now = () => Date.now();

  /* ---- track selection ---- */
  const shuffled = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const enabled = () => ST.order.filter(id => prefs().disabled.indexOf(id) < 0 && !isBad(id));
  function pickBattle() {
    const list = enabled(); if (!list.length) return null; if (list.length === 1) return (lastBattle = list[0]);
    if (S().musicShuffle !== false) {
      bag = bag.filter(id => list.indexOf(id) >= 0);
      if (!bag.length) { bag = shuffled(list); if (bag[0] === lastBattle) bag.push(bag.shift()); }
      return (lastBattle = bag.shift());
    }
    const i = list.indexOf(lastBattle); return (lastBattle = list[(i + 1) % list.length]);          // playlist order; wraps
  }
  /* the list Llama Radio's Previous / Next walk: the favourites filter when it is on and has tracks, else every available track */
  function viewList() { const p = prefs(), all = ST.order.filter(id => !isBad(id)); if (p.filter === 'favorites') { const f = all.filter(id => p.favorites.indexOf(id) >= 0); if (f.length) return f; } return all; }
  function neighbour(dir) {
    const list = viewList(); if (!list.length) return null; const id = (cur && cur.id) || sel;
    if (prefs().shuffle && list.length > 1) { if (dir < 0 && history.length) return history.pop(); let r; do { r = list[Math.floor(Math.random() * list.length)]; } while (r === id); return r; }
    const i = list.indexOf(id); return list[i < 0 ? 0 : (i + dir + list.length) % list.length];
  }

  /* ---- elements ---- */
  function dispose(c) { try { c.el.pause(); c.el.removeAttribute && c.el.removeAttribute('src'); c.el.load && c.el.load(); c.g.disconnect(); if (c.node) c.node.disconnect(); } catch (e) { /* closed */ } }
  function open(id, ctx, startAt, autoplay) {
    const B = LR.audio.buses, a = B.ctx, Aud = globalThis.Audio, m = meta(id); if (!Aud || !m) return null;
    const el = new Aud(), g = a.createGain(); g.gain.value = 0; g.connect(B.musicBus);
    const c = { id, ctx, url: m.url, el, g, node: null, triedBlob: false, ended: false, ok: false, fading: false, announced: false, startAt: startAt || 0, level: dbLin(m.gainDb) };
    el.preload = 'auto'; el.loop = false;
    try { c.node = a.createMediaElementSource(el); c.node.connect(g); } catch (e) { c.node = null; try { el.volume = 0; } catch (e2) { /* ignore */ } }
    el.addEventListener('ended', () => { c.ended = true; });
    el.addEventListener('playing', () => { c.ok = true; sawOk = true; if (!c.announced && c === cur) { c.announced = true; announce(c.id, c.ctx); } });
    el.addEventListener('loadedmetadata', () => { if (c.startAt > 0) { try { el.currentTime = Math.min(c.startAt, Math.max(0, (el.duration || 1e9) - 5)); } catch (e) { /* not seekable yet */ } c.startAt = 0; } });
    el.addEventListener('error', () => fail(c));
    el.src = m.url; if (autoplay !== false) play(c);
    return c;
  }
  function play(c) { try { const p = c.el.play(); if (p && p.catch) p.catch(() => { /* blocked or still loading: tick() retries */ }); } catch (e) { /* ignore */ } }
  function fail(c) {
    if (c !== cur || c.fading) return;
    if (!c.triedBlob && globalThis.fetch && globalThis.URL && globalThis.URL.createObjectURL) {
      c.triedBlob = true;                                                                    // media element refused the URL: fetch it once and play from a blob: URL
      globalThis.fetch(c.url).then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.blob(); }).then(b => { if (c !== cur) return; c.el.src = globalThis.URL.createObjectURL(b); c.el.load && c.el.load(); play(c); }).catch(() => bad(c));
    } else bad(c);
  }
  function bad(c) { sawBad++; badUrls[c.url] = 1; if (c === cur) { cur = null; dispose(c); } if (sel === c.id) sel = null; notify('unavailable', c.id); }
  function fadeOut(c, secs) {
    if (!c || c.fading) return; c.fading = true; const a = LR.audio.buses.ctx, t = a.currentTime;
    try { c.g.gain.cancelScheduledValues(t); c.g.gain.setTargetAtTime(0, t, Math.max(.05, secs / 3.5)); } catch (e) { /* ignore */ }
    dying.push({ c, until: now() + secs * 1000 + 250 });
  }
  function notify(kind, id) { for (const fn of listeners.slice()) { try { fn(kind, id, byId[id]); } catch (e) { /* listener errors never reach the game */ } } }
  function announce(id, ctx) { notify('track', id); }

  /* ---- the reconciler: what SHOULD play now vs what plays ---- */
  function active() { const f = files(); if (!Object.keys(f).length) return false; return !(sawBad > 0 && !sawOk); }
  function target(ctx) {
    if (ctx === 'none') return null;
    if (ctx === 'battle') { if (cur && cur.ctx === 'battle' && !cur.ended && !cur.el.ended && !cur.skipped && !isBad(cur.id) && enabled().indexOf(cur.id) >= 0) return { id: cur.id }; const id = pickBattle(); return id ? { id } : null; }
    if (ctx === 'victory') return { id: ST.contexts.victory, startAt: (meta(ST.contexts.victory) || {}).climax || 0 };
    if (ctx === 'intro') return { id: ST.contexts.intro };
    if (sel && !isBad(sel)) return { id: sel };                                              // menu / select: the radio choice wins
    return { id: ST.contexts[ctx] };
  }
  function reconcile() {
    const B = LR.audio.buses, a = B.ctx, s = S(), on = s.musicOn !== false && !s.muteAll && active();
    const ctx = on ? want : 'none';
    if (ctx === 'battle' && lastCtx !== 'battle') { sel = null; userPaused = false; finished = false; }       // a new fight: back to the playlist
    if (ctx === 'intro') { sel = null; }
    lastCtx = ctx;
    const tg = target(ctx);
    if (!tg || isBad(tg.id)) { if (cur) { const old = cur; cur = null; fadeOut(old, FADE.none); } return; }
    const restart = cur && cur.id === tg.id && cur.restart;
    if (!cur || cur.id !== tg.id || restart) {
      const old = cur; cur = null; if (old) fadeOut(old, FADE[ctx] || 1);
      cur = open(tg.id, ctx, tg.startAt, !userPaused);
      if (cur) { finished = false; if (userPaused) { try { cur.el.pause(); } catch (e) { /* ignore */ } } }
    }
    if (!cur || cur.fading) return;
    cur.ctx = ctx;
    if (cur.ok && !cur.announced) { cur.announced = true; announce(cur.id, ctx); }                           // (also covers a 'playing' event that fired before cur was assigned)
    const overridePlaying = !!sel && cur.id === sel && ctx !== 'battle';
    const rep = prefs().repeat;
    try { cur.el.loop = ctx === 'battle' ? false : overridePlaying ? rep === 'one' : true; } catch (e) { /* ignore */ }
    cur.g.gain.setTargetAtTime(cur.level * (LEVEL[ctx] || .8), a.currentTime, .4);
    if (cur.ended || cur.el.ended) {                                                          // a radio track reached its end
      if (overridePlaying && !cur.handled) { cur.handled = true; if (rep === 'all') { const n = neighbour(1); if (n) { M.play(n, true); return; } } finished = true; }
    }
    if (cur.el.paused && !userPaused && !cur.ended && !finished && !cur.triedBlob && a.state === 'running') play(cur);
    if (!cur.node) { try { cur.el.volume = Math.min(1, B.musicBus.gain.value * cur.level * (LEVEL[ctx] || .8)); } catch (e) { /* ignore */ } }
  }

  function patchSpeech() {
    if (speechPatched) return; speechPatched = true;
    try {
      const SS = globalThis.speechSynthesis; if (!SS || typeof SS.speak !== 'function') return; const orig = SS.speak.bind(SS);
      SS.speak = function (u) { const s = S(); if (s.soundOn === false || s.muteAll) return undefined; if (u && typeof u.volume === 'number') u.volume = Math.max(0, Math.min(1, u.volume * (s.voiceVolume == null ? 1 : s.voiceVolume))); return orig(u); };     // Character voice volume is applied here, once, for every character
    } catch (e) { /* optional */ }
  }

  const M = LR.audio.music = {
    contextFor, channelFor: contextFor,
    setState(state, inM) { want = contextFor(state, !!inM); inMatch = !!inM; },
    want() { return want; },
    active,
    /* the old synthesised menu / cinematic / victory music may play only when no recording is in charge, Music is on and nothing is muted */
    synthAllowed() { const s = S(); return !active() && s.musicOn !== false && !s.muteAll; },
    onChange(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; },

    /* ---- Llama Radio controls ---- */
    tracks() {
      const p = prefs(); return ST.tracks.map(t => { const m = meta(t.id); return { id: t.id, no: t.no, title: t.title, duration: m ? m.duration : 0, favorite: p.favorites.indexOf(t.id) >= 0, enabled: p.disabled.indexOf(t.id) < 0, unavailable: isBad(t.id), current: !!(cur && cur.id === t.id) }; });
    },
    prefs: () => prefs(),
    status() {
      const el = cur && cur.el, m = cur && meta(cur.id), d = el && isFinite(el.duration) && el.duration > 0 ? el.duration : (m ? m.duration : 0);
      return { id: cur ? cur.id : null, title: cur ? byId[cur.id].title : null, no: cur ? byId[cur.id].no : null, time: el ? Math.min(d || 1e9, el.currentTime || 0) : 0, duration: d, paused: !cur || userPaused || finished || !!(el && el.paused), userPaused, finished, context: cur ? cur.ctx : 'none', selected: sel, ready: ready() };
    },
    isPlaying() { const s = M.status(); return !!cur && !s.paused; },
    play(id, keepHistory) {
      if (!byId[id] || isBad(id)) return false;
      if (!keepHistory && cur && cur.id !== id && prefs().shuffle) { history.push(cur.id); if (history.length > 50) history.shift(); }
      sel = id; userPaused = false; finished = false;
      if (cur && cur.id === id) { cur.restart = true; cur.handled = false; if (cur.fading) cur.fading = false; }
      want = want === 'none' ? 'menu' : want; return true;
    },
    pause() { userPaused = true; if (cur) { try { cur.el.pause(); } catch (e) { /* ignore */ } } },
    resume() {
      userPaused = false; if (finished && cur) { finished = false; cur.handled = false; cur.ended = false; try { cur.el.currentTime = 0; } catch (e) { /* ignore */ } }
      if (!cur && !sel) sel = null; if (cur) { play(cur); }
    },
    toggle() { if (!cur) { M.resume(); return; } if (M.status().paused) M.resume(); else M.pause(); },
    next() { if (want === 'battle') { if (cur) cur.skipped = true; return true; } const n = neighbour(1); return n ? M.play(n) : false; },
    prev() {
      if (want === 'battle') return false;
      if (cur && cur.el && cur.el.currentTime > 3) { try { cur.el.currentTime = 0; } catch (e) { /* ignore */ } return true; }          // a restart first, like a real player
      const n = neighbour(-1); return n ? M.play(n, true) : false;
    },
    seek(frac) { if (!cur) return false; const d = M.status().duration; if (!d) return false; try { cur.el.currentTime = Math.max(0, Math.min(.999, frac)) * d; cur.ended = false; finished = false; } catch (e) { return false; } return true; },
    seekBy(secs) { if (!cur) return false; const st = M.status(); return M.seek((st.time + secs) / Math.max(1, st.duration)); },
    setShuffle(on) { prefs().shuffle = !!on; if (!on) history = []; save(); },
    setRepeat(mode) { if (ST.REPEAT.indexOf(mode) < 0) return; prefs().repeat = mode; save(); },
    cycleRepeat() { const p = prefs(); M.setRepeat(ST.REPEAT[(ST.REPEAT.indexOf(p.repeat) + 1) % ST.REPEAT.length]); return prefs().repeat; },
    setFilter(f) { prefs().filter = f === 'favorites' ? 'favorites' : 'all'; save(); },
    toggleFavorite(id) { if (!byId[id]) return false; const p = prefs(), i = p.favorites.indexOf(id); if (i >= 0) p.favorites.splice(i, 1); else p.favorites.push(id); p.favorites = ST.order.filter(x => p.favorites.indexOf(x) >= 0); save(); return i < 0; },
    /* gameplay enable / disable; the last enabled track cannot be switched off (the playlist would be empty) */
    toggleEnabled(id) {
      if (!byId[id]) return null; const p = prefs(), i = p.disabled.indexOf(id);
      if (i >= 0) p.disabled.splice(i, 1); else { if (ST.order.filter(x => p.disabled.indexOf(x) < 0).length <= 1) return null; p.disabled.push(id); }
      p.disabled = ST.order.filter(x => p.disabled.indexOf(x) >= 0); save(); return i >= 0;
    },
    /* the music dips for an announcement / ultimate: factor (0..1) for `secs` seconds, then eases back */
    duck(factor, secs) { const t = now() + (secs || 1.5) * 1000; if (t > duckUntil || factor < duckF) { duckF = Math.min(duckF < 1 && now() < duckUntil ? duckF : 1, factor); duckUntil = Math.max(duckUntil, t); } },
    /* bar heights 0..1 for the visualiser (n bands); a quiet idle shimmer when nothing is playing */
    levels(n) {
      const out = new Array(n).fill(0), B = LR.audio.buses;
      if (B && B.analyser && cur && !M.status().paused) { try { const d = B.analyserData || (B.analyserData = new Uint8Array(B.analyser.frequencyBinCount)); B.analyser.getByteFrequencyData(d); const top = Math.max(8, Math.floor(d.length * .75)); for (let i = 0; i < n; i++) { const a = Math.floor(i * top / n), b = Math.max(a + 1, Math.floor((i + 1) * top / n)); let s = 0; for (let k = a; k < b; k++) s += d[k]; out[i] = Math.min(1, (s / (b - a)) / 255 * 1.25); } return out; } catch (e) { /* fall through */ } }
      const t = now() / 900; for (let i = 0; i < n; i++) out[i] = .04 + .03 * Math.sin(t + i * .6);
      return out;
    },

    tick() {
      try {
        if (!started) { started = true; patchSpeech(); }
        const B = LR.audio.buses; if (!B || !B.ctx || !B.out) return;
        const a = B.ctx, s = S(), D = LR.audio.duck || { cur: 1 };
        if (!B.musicBus) {
          B.musicBus = a.createGain(); B.musicBus.gain.value = 0; B.musicBus.connect(B.out);
          try { const an = a.createAnalyser(); an.fftSize = 128; an.smoothingTimeConstant = .78; B.musicBus.connect(an); B.analyser = an; } catch (e) { /* visualiser optional */ }
        }
        const snd = s.soundOn !== false && !s.muteAll; if (B.gate) B.gate.gain.setTargetAtTime(snd ? 1 : 0, a.currentTime, .05);
        if (!snd && lastSound) { try { globalThis.speechSynthesis && globalThis.speechSynthesis.cancel && globalThis.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
        lastSound = snd;
        if (now() >= duckUntil) duckF = 1;
        const ultDuck = D.cur < 1 ? D.cur * D.cur : 1, cin = want === 'intro' && (s.cinematicVolume != null) ? s.cinematicVolume : 1;
        const vol = (s.volume == null ? .6 : s.volume) * (s.musicVolume == null ? 1 : s.musicVolume) * ultDuck * duckF * cin;
        B.musicBus.gain.setTargetAtTime(s.musicOn === false || s.muteAll ? 0 : vol, a.currentTime, duckF < 1 ? .08 : .3);
        if (a.state === 'running') reconcile();
        for (let i = dying.length - 1; i >= 0; i--) if (now() >= dying[i].until) { dispose(dying[i].c); dying.splice(i, 1); }
      } catch (e) { if (LR.audio.onError) LR.audio.onError(e, { type: 'music' }); }
    }
  };
})();
