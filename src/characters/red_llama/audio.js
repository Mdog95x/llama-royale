/* ==== characters/red_llama/audio.js — Red Llama's sound cues, voice lines and ultimate-music control (BROWSER) ====
   Named cues (from the character config): red_turnip, red_sports (ability casts); red_ult (cutscene start: crowd hush + speaker thump).
   Everything else reacts to simulation events: yarn throws / hits / tangles / bursts, turnip and sports bounces, the bumper car, Yarn Meter level-ups,
   fist pumps, and the whole ultimate (speaker, the rise, cheeks, cartoon corn stream, cobs, Cornpocalypse).
   MUSIC: `ult_music on:true` starts the "red_ult" slot (a licensed recording if one was supplied, else the original synth placeholder);
   `ult_music on:false`, the owner's KO / elimination, or the match ending stops it and restores the normal audio. `ult_duck` ducks the normal audio.
   VOICE: speechSynthesis (may be missing / blocked -> wrapped). Waiting lines honour the "voice" setting + cooldowns; the catchphrase is spoken
   when `red_catch` is not muted. THE ULTIMATE LINE ("IT'S CORN TIME!") plays on EVERY activation and is only silenced by volume 0.
   Audio is UNVERIFIED by execution (no audio device in the build environment). Nothing here is gas / digestive related (the corn is cartoon "vomit" only). */
(function () {
  const LR = globalThis.LR, A = LR.audio, ID = 'red_llama';
  const now = () => (globalThis.performance ? globalThis.performance.now() : Date.now());
  ['yarn_quick', 'yarn_bounce', 'yarn_spin', 'run_yarn', 'air_yarn', 'sports_center', 'corn_vomit'].forEach(id => { A.tables.QUIET[id] = true; });
  const swish = (s, g, f0, f1) => s.noise({ dur: .14, gain: g, f0: f0 || 2600, f1: f1 || 900, q: .6 });
  const boing = (s, g, f) => s.tone({ f0: f || 260, f1: (f || 260) * 1.8, dur: .16, gain: g, type: 'sine' });
  const pop = (s, g, f) => s.tone({ f0: f || 700, f1: (f || 700) * .35, dur: .07, gain: g, type: 'triangle' });
  const horn = (s, g) => { s.tone({ f0: 330, f1: 330, dur: .18, gain: g, type: 'square', lp: 1800 }); s.tone({ f0: 262, f1: 262, dur: .2, gain: g, type: 'square', lp: 1800, delay: .15 }); };

  A.cues.register('red_turnip', (ev, s) => { swish(s, .08); boing(s, .05, 320); });
  A.cues.register('red_sports', (ev, s) => { s.tone({ f0: 1900, f1: 2400, dur: .1, gain: .09, type: 'sine' }); s.tone({ f0: 2400, f1: 2400, dur: .14, gain: .08, type: 'sine', delay: .1 }); });         // a referee-whistle-ish blip
  A.cues.register('red_ult', (ev, s) => { s.noise({ dur: 1.2, gain: .05, f0: 600, f1: 200, q: .6 }); s.tone({ f0: 55, f1: 45, dur: 1.2, gain: .25 }); s.tone({ f0: 110, f1: 80, dur: .6, gain: .1, type: 'triangle', delay: .1 }); });

  A.onEvent('hit', (ev, s) => {
    switch (ev.fx) {
      case 'yarn_1': case 'yarn_2': s.tone({ f0: 360, f1: 150, dur: .07, gain: .1, type: 'triangle' }); s.noise({ dur: .05, gain: .06, f0: 3000, f1: 1500, q: .8 }); break;
      case 'yarn_3': s.tone({ f0: 200, f1: 70, dur: .14, gain: .22 }); s.noise({ dur: .08, gain: .1, f0: 2500, f1: 800, q: .8 }); break;
      case 'yarn_big': s.tone({ f0: 120, f1: 42, dur: .3, gain: .4 }); s.noise({ dur: .2, gain: .2, f0: 2200, f1: 400, q: .7 }); break;
      case 'yarn_burst': s.noise({ dur: .22, gain: .14, f0: 3500, f1: 800, q: .5, type: 'highpass' }); pop(s, .1, 500); break;
      case 'turnip': s.tone({ f0: 180, f1: 90, dur: .1, gain: .14 }); pop(s, .06, 420); break;
      case 'turnip_big': s.tone({ f0: 110, f1: 45, dur: .22, gain: .3 }); s.noise({ dur: .1, gain: .12, f0: 1800, f1: 500, q: .8 }); break;
      case 'sport': s.tone({ f0: 160, f1: 70, dur: .12, gain: .22 }); pop(s, .08, 900); break;
      /* Sports Ball Roulette: a distinct impact per ball */
      case 'sport_football': s.tone({ f0: 140, f1: 60, dur: .14, gain: .22 }); s.noise({ dur: .06, gain: .1, f0: 1200, f1: 500, q: 1 }); break;
      case 'sport_basketball': s.tone({ f0: 220, f1: 120, dur: .12, gain: .2, type: 'triangle' }); s.tone({ f0: 90, f1: 60, dur: .1, gain: .15 }); break;
      case 'sport_baseball': s.noise({ dur: .03, gain: .2, f0: 6000, f1: 3000, q: 1, type: 'highpass' }); s.tone({ f0: 300, f1: 120, dur: .08, gain: .16 }); break;
      case 'sport_soccer': s.tone({ f0: 180, f1: 80, dur: .12, gain: .2 }); pop(s, .08, 700); break;
      case 'sport_bowling': s.tone({ f0: 70, f1: 30, dur: .4, gain: .35 }); s.noise({ dur: .3, gain: .16, f0: 1500, f1: 300, q: .6, type: 'lowpass' }); for (let i = 0; i < 4; i++) s.tone({ f0: 500 + i * 90, f1: 300, dur: .06, gain: .05, type: 'triangle', delay: .05 + i * .04 }); break;
      case 'sport_tennis': s.tone({ f0: 700, f1: 500, dur: .05, gain: .1, type: 'triangle' }); break;
      case 'sport_volleyball': s.tone({ f0: 200, f1: 110, dur: .12, gain: .18 }); s.noise({ dur: .05, gain: .08, f0: 2000, f1: 900, q: 1 }); break;
      case 'yarn_flail': s.tone({ f0: 160, f1: 70, dur: .2, gain: .25 }); s.noise({ dur: .12, gain: .1, f0: 900, f1: 300, q: 1 }); break;
      case 'tackle': s.tone({ f0: 90, f1: 40, dur: .3, gain: .32 }); s.noise({ dur: .15, gain: .14, f0: 1600, f1: 400, q: .8 }); break;
      case 'corn_wave': s.tone({ f0: 70, f1: 30, dur: .4, gain: .3 }); break;
      case 'corn': pop(s, .04, 1200); break;
      case 'cob': s.tone({ f0: 130, f1: 48, dur: .22, gain: .32 }); s.noise({ dur: .12, gain: .12, f0: 2000, f1: 500, q: .8 }); break;
      case 'cornpocalypse': s.tone({ f0: 80, f1: 25, dur: .8, gain: .55 }); s.noise({ dur: .7, gain: .4, f0: 3500, f1: 120, q: .5, type: 'lowpass' }); break;
    }
  });
  A.onEvent('yarn_throw', (ev, s) => { swish(s, ev.heavy ? .16 : .07, ev.heavy ? 1800 : 3000, 800); if (ev.heavy) s.tone({ f0: 90, f1: 60, dur: .25, gain: .12, type: 'triangle' }); });
  A.onEvent('yarn_tangle', (ev, s) => { s.noise({ dur: .3, gain: .07, f0: 4000, f1: 1500, q: 1.4 }); boing(s, .05, 200); });
  A.onEvent('yarn_empower', (ev, s) => { [660, 880, 1320].forEach((f, i) => s.tone({ f0: f, f1: f * 1.02, dur: .22, gain: .08, type: 'sine', delay: i * .05 })); });
  A.onEvent('yarn_burst', (ev, s) => { s.noise({ dur: .3, gain: .14, f0: 3800, f1: 600, q: .5, type: 'highpass' }); s.tone({ f0: 200, f1: 70, dur: .2, gain: .2 }); });
  A.onEvent('turnips_windup', (ev, s) => { s.tone({ f0: 140, f1: 260, dur: Math.min(.55, ev.frames / 60), gain: .1, type: 'sawtooth', lp: 700 }); });
  A.onEvent('turnip_throw', (ev, s) => { swish(s, .06, 2200, 1000); });
  ['yarn', 'turnip', 'ball', 'corn', 'cob'].forEach(k => { A.onEvent(k + '_bounce', (ev, s) => { boing(s, k === 'cob' ? .1 : .035, k === 'cob' ? 140 : 300 + Math.random() * 120); }); A.onEvent(k + '_pop', (ev, s) => { pop(s, k === 'cob' ? .12 : .05, k === 'cob' ? 300 : 800); }); });
  A.onEvent('sport_launch', (ev, s) => { s.tone({ f0: 240, f1: 120, dur: .09, gain: .14, type: 'triangle' }); swish(s, .06); });
  A.onEvent('bat_swing', (ev, s) => { swish(s, .12, 2000, 500); s.tone({ f0: 900, f1: 300, dur: .06, gain: .2, type: 'square', lp: 2400, delay: .06 }); });     // wood crack
  A.onEvent('sport_hit', (ev, s) => { pop(s, .1, 600); });
  A.onEvent('yarn_level', (ev, s) => { if (ev.up) [520, 660, 780].slice(0, 1 + Math.min(2, ev.level)).forEach((f, i) => s.tone({ f0: f, f1: f * 1.02, dur: .2, gain: .07, type: 'sine', delay: i * .07 })); });
  A.onEvent('fist_pump', (ev, s) => { s.tone({ f0: 420, f1: 560, dur: .12, gain: .06, type: 'square', lp: 2000 }); });
  A.onEvent('touchdown', (ev, s) => { [392, 523, 659, 784].forEach((f, i) => s.tone({ f0: f, f1: f, dur: .16, gain: .09, type: 'square', lp: 2400, delay: i * .08 })); s.noise({ dur: .6, gain: .06, f0: 3000, f1: 1200, q: .5, type: 'highpass', delay: .3 }); });        // a crowd roar + fanfare

  /* ---- Higher Than Corn ---- */
  A.onEvent('ult_duck', (ev, s) => { try { A.duck.target = .45; } catch (e) { /* ignore */ } });
  A.onEvent('speaker_up', (ev, s) => { s.tone({ f0: 70, f1: 50, dur: .5, gain: .3 }); s.noise({ dur: .3, gain: .12, f0: 1200, f1: 300, q: .8 }); });
  A.onEvent('cheeks', (ev, s) => { s.tone({ f0: 160, f1: 520, dur: .6, gain: .12, type: 'sine' }); s.tone({ f0: 90, f1: 320, dur: .6, gain: .1, type: 'triangle' }); });
  A.onEvent('corn_start', (ev, s) => { s.noise({ dur: .6, gain: .3, f0: 600, f1: 2400, q: .5 }); s.tone({ f0: 120, f1: 50, dur: .6, gain: .3 }); });
  A.onEvent('corn_stream', (ev, s) => { if (ev.t % 4 === 0) { s.noise({ dur: .2, gain: .09 + .06 * ev.k, f0: 700 + ev.k * 500, f1: 300, q: .6 }); if (ev.t % 8 === 0) s.tone({ f0: 100 + Math.random() * 40, f1: 60, dur: .15, gain: .1, type: 'sawtooth', lp: 400 }); } });   // cartoon splorting
  A.onEvent('cob_launch', (ev, s) => { s.tone({ f0: 90, f1: 40, dur: .3, gain: .35 }); s.noise({ dur: .25, gain: .2, f0: 1500, f1: 300, q: .6 }); });
  A.onEvent('corn_stop', (ev, s) => { s.tone({ f0: 260, f1: 120, dur: .35, gain: .1, type: 'sine' }); s.noise({ dur: .3, gain: .05, f0: 800, f1: 300, q: .7 }); });
  A.onEvent('deep_breath', (ev, s) => { s.noise({ dur: 1.4, gain: .07, f0: 300, f1: 1400, q: .8 }); });
  A.onEvent('cornpocalypse_warn', (ev, s) => { [0, .3, .6].forEach((d, i) => s.tone({ f0: i % 2 ? 660 : 880, f1: i % 2 ? 660 : 880, dur: .15, gain: .15, type: 'square', lp: 2600, delay: d })); });   // a clear audible warning
  A.onEvent('cornpocalypse', (ev, s) => { s.tone({ f0: 72, f1: 22, dur: 1.4, gain: .7 }); s.noise({ dur: 1.2, gain: .5, f0: 3500, f1: 60, q: .5, type: 'lowpass' }); s.noise({ dur: .2, gain: .3, f0: 7000, f1: 1200, q: .5, type: 'highpass' }); try { if (A.ultMusic) A.ultMusic.cue('finale'); } catch (e) { /* ignore */ } });
  A.onEvent('red_celebrate', (ev, s) => { [440, 554, 659].forEach((f, i) => s.tone({ f0: f, f1: f, dur: .2, gain: .07, type: 'square', lp: 2200, delay: i * .08 })); });

  /* ---- the music slot: start on the sim's say-so; stop on its end, the owner's KO / elimination, or the match ending ---- */
  let owner = null;
  A.onEvent('ult_music', (ev) => {
    try {
      if (!A.ultMusic) return;
      if (ev.on) { owner = ev.owner != null ? ev.owner : ev.id; A.ultMusic.start('red_ult'); }
      else if (owner == null || ev.owner === owner || ev.ko) { owner = null; A.ultMusic.stop(ev.ko ? .25 : .8); }
    } catch (e) { if (A.onError) A.onError(e, { type: 'ult_music' }); }
  });
  A.onEvent('eliminated', (ev) => { try { if (owner != null && ev.id === owner && A.ultMusic) { owner = null; A.ultMusic.stop(.25); } } catch (e) { /* ignore */ } });
  A.onEvent('ko', (ev) => { try { if (owner != null && ev.id === owner && A.ultMusic) { owner = null; A.ultMusic.stop(.25); } } catch (e) { /* ignore */ } });
  A.onEvent('match_over', () => { try { owner = null; if (A.ultMusic) A.ultMusic.stop(.8); } catch (e) { /* ignore */ } });

  /* ---- voice ---- */
  const V = { last: -1e9, lastKey: null, per: {}, ultUntil: 0 };
  const caption = (text, ms) => { try { if (LR.ui && LR.ui.say) LR.ui.say(text, '#ff4a52', ms); } catch (e) { /* captions unavailable */ } };
  const volume = () => (LR.settings && LR.settings.volume != null ? LR.settings.volume : .6);
  function speak(text, o) {
    const SS = globalThis.speechSynthesis; if (!SS || !globalThis.SpeechSynthesisUtterance) return false;
    try { const u = new globalThis.SpeechSynthesisUtterance(text); u.rate = o.rate; u.pitch = o.pitch; u.volume = Math.max(0, Math.min(1, o.volume)); if (o.cancel) SS.cancel(); SS.speak(u); return true; } catch (e) { return false; }
  }
  function say(ev, key, gap) {
    try {
      if (LR.settings && LR.settings.voice === false) return;
      const t = now();
      if (t - V.last < 3000 || t < V.ultUntil || t - (V.per[key] || -1e9) < (gap || 22000) || V.lastKey === key) return;
      V.last = t; V.per[key] = t; V.lastKey = key; caption(ev.text, 1800);
      speak(ev.text, { rate: 1.05 + Math.random() * .1, pitch: 1.15 + Math.random() * .25, volume: Math.min(1, volume() * 1.2), cancel: false });          // loud and excited
    } catch (e) { /* speech unavailable */ }
  }
  A.onEvent('red_line', (ev) => { say(ev, ev.line); });
  A.onEvent('red_catch', (ev) => { if (ev.muted) { caption(ev.text, 1500); return; } say(ev, 'catch', 12000); });
  function spokenStandIn(s) {                                                                                 // a synthesised shout when speech is unavailable
    const syl = [[190, 900, .13], [210, 1200, .13], [230, 1500, .18], [180, 800, .22]]; let d = 0;
    syl.forEach(([f, lp, dur]) => { s.tone({ f0: f * 1.2, f1: f * .9, dur, gain: .2, type: 'sawtooth', lp, delay: d }); d += dur + .06; });
  }
  A.onEvent('ult_line', (ev, s) => {                                                                          // THE ULTIMATE LINE: every activation, loud
    if (ev.id !== 'corn_time') return;
    try {
      const text = ev.text || LR.characters.get(ID).ultimate.line, vol = volume();
      V.last = now(); V.lastKey = 'ult'; V.ultUntil = now() + 2400; caption(text, 2600);
      if (vol <= 0) return;
      const ok = speak(text, { rate: 1.0, pitch: 1.1, volume: Math.min(1, .7 + vol * 1.2), cancel: true });
      if (!ok) spokenStandIn(s);
    } catch (e) { /* never let audio break the game */ }
  });
})();

(function () {
  const A = globalThis.LR.audio; if (!A || !A.onEvent) return;
  A.onEvent('ball_bounce', (ev, s) => { s.tone({ f0: ev.v && ev.v.sport === 'tennis' ? 650 : 240, f1: 160, dur: .05, gain: .05, type: 'triangle' }); });
  A.onEvent('ball_ricochet', (ev, s) => { s.tone({ f0: 300, f1: 180, dur: .07, gain: .08, type: 'triangle' }); });
  A.onEvent('corn_vomit', (ev, s) => { s.noise({ dur: .08, gain: .05, f0: 700, f1: 300, q: 1.2 }); });
  A.onEvent('football_tackle', (ev, s) => { s.noise({ dur: .3, gain: .08, f0: 500, f1: 1800, q: 1 }); });
  A.onEvent('yarn_grapple', (ev, s) => { s.tone({ f0: 300, f1: 900, dur: .18, gain: .06, type: 'triangle' }); s.noise({ dur: .2, gain: .05, f0: 2000, f1: 4000, q: 2 }); });
  A.onEvent('red_ascend', (ev, s) => { s.tone({ f0: 110, f1: 330, dur: 1.2, gain: .06, type: 'sawtooth', lp: 1200 }); });
  A.onEvent('corn_tidal', (ev, s) => { s.tone({ f0: 50, f1: 25, dur: 1.2, gain: .4 }); s.noise({ dur: 1.0, gain: .2, f0: 400, f1: 1600, q: .6, type: 'lowpass' }); });
})();
