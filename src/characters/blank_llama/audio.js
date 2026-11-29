/* ==== characters/blank_llama/audio.js — Clear's sound cues, voice lines and ultimate sounds (BROWSER) ====
   SFX are synthesised (typing, spreadsheet notifications, formula errors, paper whooshes, crystal golem, the ultimate's one bottle + chug, shelves cracking, screws falling, accessories breaking, water spray, cartoon impacts, angry vocalisations).
   NO RuneScape audio. The beverage name in spoken / captioned lines honours the `fictionalBeer` setting ({beer} token).
   ULTIMATE "The Shelving Incident": `ult_duck` fades the battlefield music; `ult_line` speaks the mandatory line LOUDLY (regardless of the Voice toggle; only master Volume 0 silences it);
   `ult_music on:true` starts the "blank_ult" slot (a licensed recording if supplied, else the original synth track in music.js) and `ult_stage` cues move it through its moods
   (relaxed RPG -> quiet office -> chaotic -> aggressive -> orchestral buildup), `bath_collapse` plays the final impact synced to the collapse; `ult_restore`, the owner's KO or the match ending stop it.
   VOICE: speechSynthesis (may be missing / blocked -> wrapped). Normal lines obey the Voice toggle, a shared cooldown, and never repeat back to back. Captions always show.
   Audio is UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR, A = LR.audio;
  const now = () => (globalThis.performance ? globalThis.performance.now() : Date.now());
  const S = () => LR.settings || {};
  const volume = () => (S().volume != null ? S().volume : .6);
  ['bslash1', 'bslash2', 'bpunch', 'bcalc', 'blaptop', 'bshelfsmash', 'btoss', 'bsummon', 'bplan', 'bhome', 'bswing', 'bupper', 'bslam', 'brip', 'bthrow', 'bvanity', 'bcharge'].forEach(id => { A.tables.QUIET[id] = true; });
  const thud = (s, g, d) => { s.tone({ f0: 110, f1: 38, dur: d || .3, gain: g }); s.noise({ dur: (d || .3) * .6, gain: g * .4, f0: 1800, f1: 180, q: .6, type: 'lowpass' }); };
  const click = (s, g, delay) => s.noise({ dur: .02, gain: g, f0: 4800, f1: 3200, q: 3, type: 'bandpass', delay: delay || 0 });
  const ding = (s, g) => { s.tone({ f0: 1175, f1: 1175, dur: .25, gain: g, type: 'sine' }); s.tone({ f0: 1568, f1: 1568, dur: .3, gain: g * .7, type: 'sine', delay: .09 }); };
  const buzzer = (s, g) => { s.tone({ f0: 160, f1: 150, dur: .35, gain: g, type: 'sawtooth', lp: 700 }); s.tone({ f0: 164, f1: 154, dur: .35, gain: g * .8, type: 'square', lp: 600 }); };
  const crack = (s, g) => { s.noise({ dur: .08, gain: g, f0: 3000, f1: 500, q: .8, type: 'bandpass' }); s.tone({ f0: 240, f1: 90, dur: .09, gain: g * .6, type: 'square', lp: 1200 }); };
  const growl = (s, g, d) => { s.tone({ f0: 140, f1: 90, dur: d || .5, gain: g, type: 'sawtooth', lp: 600 }); s.tone({ f0: 143, f1: 85, dur: d || .5, gain: g * .8, type: 'square', lp: 500 }); s.noise({ dur: d || .5, gain: g * .3, f0: 500, f1: 300, q: 1.2, type: 'bandpass' }); };
  let lastBreak = 0, lastSpray = 0, lastClick = 0;

  A.cues.register('blank_ult', (ev, s) => { for (let i = 0; i < 8; i++) click(s, .03, i * .22 + (i % 3) * .05); s.tone({ f0: 196, f1: 196, dur: 1.4, gain: .03, type: 'sine' }); });       // the quiet office as the cutscene opens

  /* ---- combat impacts ---- */
  A.onEvent('hit', (ev, s) => {
    switch (ev.fx) {
      case 'blank_slash': click(s, .06); break;                                                                                                 // the rune scimitar layer comes from the shared 'rune' signature
      case 'blank_1': s.noise({ dur: .05, gain: .08, f0: 1500, f1: 700, q: .7 }); s.tone({ f0: 250, f1: 140, dur: .06, gain: .08 }); break;
      case 'blank_2': click(s, .1); s.tone({ f0: 300, f1: 180, dur: .08, gain: .12, type: 'triangle' }); break;
      case 'blank_3': thud(s, .26, .25); s.noise({ dur: .08, gain: .08, f0: 2800, f1: 900, q: .7 }); break;
      case 'blank_shelf_smash': crack(s, .18); thud(s, .32, .26); s.noise({ dur: .1, gain: .08, f0: 2400, f1: 600, q: .7 }); break;
      case 'blank_shelf_shatter': crack(s, .3); thud(s, .55, .5); s.noise({ dur: .35, gain: .2, f0: 5200, f1: 900, q: .5, type: 'highpass' }); for (let i = 0; i < 5; i++) s.tone({ f0: 3200 + i * 260, f1: 2000, dur: .04, gain: .035, type: 'triangle', delay: .08 + i * .05 }); break;
      case 'blank_golem': thud(s, .34, .3); s.tone({ f0: 1300, f1: 900, dur: .2, gain: .05, type: 'sine' }); s.tone({ f0: 1950, f1: 1400, dur: .25, gain: .03, type: 'sine', delay: .03 }); break;
      case 'blank_grid': { const t = now(); if (t - lastClick < 120) break; lastClick = t; click(s, .05); s.tone({ f0: 620, f1: 520, dur: .05, gain: .03, type: 'square', lp: 1600 }); break; }
      case 'blank_cell': click(s, .1); s.tone({ f0: 700, f1: 500, dur: .06, gain: .06, type: 'square', lp: 1800 }); break;
      case 'blank_counter': thud(s, .3, .3); ding(s, .08); break;
      case 'blank_acc': s.noise({ dur: .07, gain: .08, f0: 1800, f1: 700, q: .8 }); s.tone({ f0: 400, f1: 220, dur: .06, gain: .06, type: 'triangle' }); break;
      case 'blank_shelf': case 'blank_shelf_slam': case 'blank_shelf_heavy': crack(s, .16); thud(s, ev.fx === 'blank_shelf' ? .2 : .34, .26); break;
      case 'blank_vanity': thud(s, .75, 1.0); s.noise({ dur: .5, gain: .22, f0: 5000, f1: 700, q: .6, type: 'highpass' }); break;
      case 'blank_break': crack(s, .1); break;
      case 'blank_collapse': thud(s, 1.0, 1.5); s.noise({ dur: .5, gain: .3, f0: 7000, f1: 900, q: .5, type: 'highpass' }); break;
    }
  });
  A.onEvent('sheet_open', (ev, s) => { for (let i = 0; i < 4; i++) click(s, .05, i * .045); ding(s, .04); });
  A.onEvent('sheet_toss', (ev, s) => { s.noise({ dur: .12, gain: .05, f0: 2600, f1: 1200, q: .9 }); });
  A.onEvent('shelf_pull', (ev, s) => { s.noise({ dur: (ev.frames || 18) / 60, gain: .05, f0: 500, f1: 1600, q: .8 }); if (ev.full) s.tone({ f0: 500, f1: 1000, dur: (ev.frames || 18) / 60, gain: .04, type: 'triangle' }); });
  A.onEvent('shelf_shatter', (ev, s) => { s.noise({ dur: .5, gain: .1, f0: 1800, f1: 300, q: .6, delay: .05 }); });
  A.onEvent('golem_spawn', (ev, s) => { s.tone({ f0: 80, f1: 220, dur: .6, gain: .14, type: 'sawtooth', lp: 700 }); [988, 1319, 1568].forEach((f, i) => s.tone({ f0: f, f1: f, dur: .3, gain: .035, type: 'sine', delay: .2 + i * .08 })); });
  A.onEvent('golem_windup', (ev, s) => { s.tone({ f0: 120, f1: 260, dur: (ev.frames || 20) / 60, gain: .05, type: 'sawtooth', lp: 600 }); });
  A.onEvent('golem_strike', (ev, s) => { thud(s, .2, .3); });
  A.onEvent('golem_end', (ev, s) => { for (let i = 0; i < 4; i++) s.tone({ f0: 2000 - i * 260, f1: 1500 - i * 200, dur: .12, gain: .03, type: 'sine', delay: i * .06 }); });
  A.onEvent('grid_place', (ev, s) => { for (let i = 0; i < 6; i++) click(s, .05, i * .035); ding(s, .05); });
  A.onEvent('home_pull', (ev, s) => { [523, 659, 784, 1047].forEach((f, i) => s.tone({ f0: f, f1: f, dur: .12, gain: .04, type: 'sine', delay: i * .035 })); });
  A.onEvent('home_done', (ev, s) => { s.tone({ f0: 1600, f1: 400, dur: .25, gain: .06, type: 'sine' }); s.noise({ dur: .2, gain: .04, f0: 5000, f1: 2000, q: .6, type: 'highpass' }); });
  A.onEvent('eff_gain', (ev, s) => { s.tone({ f0: 880 + ev.eff * 12, f1: 880 + ev.eff * 12, dur: .07, gain: .035, type: 'square', lp: 2600 }); });
  A.onEvent('eff_level', (ev, s) => { if (ev.up) { ding(s, .06); if (ev.level >= 3) [659, 784, 988].forEach((f, i) => s.tone({ f0: f, f1: f, dur: .12, gain: .05, type: 'triangle', delay: .12 + i * .08 })); } });
  A.onEvent('chain_start', (ev, s) => { growl(s, .1, .5); });
  A.onEvent('chain_break', (ev, s) => { const t = now(); if (t - lastBreak < 60) return; lastBreak = t; crack(s, .12 + .1 * (ev.n / (ev.of || 1))); thud(s, .12 + .14 * (ev.n / (ev.of || 1)), .25); });
  A.onEvent('tp_out', (ev, s) => { s.tone({ f0: 1400, f1: 300, dur: .15, gain: .07, type: 'sine' }); });
  A.onEvent('tp_in', (ev, s) => { s.tone({ f0: 300, f1: 1500, dur: .18, gain: .07, type: 'sine' }); });
  A.onEvent('calc_start', (ev, s) => { click(s, .05); click(s, .05, .05); });
  A.onEvent('calc_done', (ev, s) => { ding(s, .12); thud(s, .24, .22); });
  A.onEvent('calc_error', (ev, s) => { buzzer(s, .1); });
  A.onEvent('shelf_start', (ev, s) => { crack(s, .06); });
  A.onEvent('shelf_block', (ev, s) => { crack(s, .12); });
  A.onEvent('shelf_break', (ev, s) => { crack(s, .2); s.noise({ dur: .3, gain: .12, f0: 2200, f1: 400, q: .6 }); });
  A.onEvent('charge_launch', (ev, s) => { growl(s, .1, .4); s.noise({ dur: .3, gain: .1, f0: 1600, f1: 500, q: .7 }); });
  A.onEvent('barrage_throw', (ev, s) => { s.noise({ dur: .08, gain: .06, f0: 2000, f1: 800, q: .8 }); });
  A.onEvent('vanity_pull', (ev, s) => { growl(s, .1, (ev.frames || 40) / 60); });
  A.onEvent('vanity_target', (ev, s) => { for (let i = 0; i < 6; i++) s.tone({ f0: i % 2 ? 620 : 840, f1: i % 2 ? 620 : 840, dur: .12, gain: .08, type: 'square', lp: 2400, delay: i * .12 }); });

  /* ---- the ultimate sounds ---- */
  A.onEvent('blank_desk', (ev, s) => { for (let i = 0; i < 40; i++) click(s, .025 + (i % 5) * .004, i * .07 + (i % 7) * .012); });               // typing
  A.onEvent('sheet_perfect', (ev, s) => { ding(s, .08); [880, 1109, 1319].forEach((f, i) => s.tone({ f0: f, f1: f, dur: .1, gain: .04, type: 'triangle', delay: .2 + i * .08 })); });
  A.onEvent('bottles_appear', (ev, s) => { for (let i = 0; i < (ev.n || 1); i++) { s.tone({ f0: 900, f1: 400, dur: .05, gain: .05, type: 'triangle', delay: i * .12 }); s.noise({ dur: .04, gain: .08, f0: 6000, f1: 3000, q: 2, type: 'highpass', delay: i * .12 }); } });
  A.onEvent('blank_drink', (ev, s) => { s.noise({ dur: .05, gain: .1, f0: 6000, f1: 3000, q: 2, type: 'highpass' }); for (let i = 0; i < 8; i++) s.tone({ f0: 170 - i * 7, f1: 120, dur: .1, gain: .08, type: 'sine', delay: .06 + i * .11 }); buzzer(s, .03 + ev.n * .015); click(s, .08, .5); });
  A.onEvent('sheet_decay', (ev, s) => { ding(s, .03); buzzer(s, .04 + ev.level * .01); });
  A.onEvent('sheet_errors', (ev, s) => { for (let i = 0; i < 4; i++) buzzer(s, .06); [0, .12, .24, .36].forEach(d => s.tone({ f0: 880, f1: 880, dur: .08, gain: .05, type: 'square', lp: 2600, delay: d })); });
  A.onEvent('laptop_slam', (ev, s) => { thud(s, .5, .35); s.noise({ dur: .1, gain: .2, f0: 3000, f1: 800, q: .7 }); });
  A.onEvent('blank_rage', (ev, s) => { growl(s, .18, .8); });
  A.onEvent('bath_build', (ev, s) => { s.tone({ f0: 300, f1: 900, dur: .8, gain: .06, type: 'sine' }); s.noise({ dur: .6, gain: .06, f0: 4000, f1: 1000, q: .6, type: 'highpass' }); });
  A.onEvent('shelf_rip', (ev, s) => { crack(s, .22); s.noise({ dur: .4, gain: .14, f0: 1400, f1: 300, q: .6 }); for (let i = 0; i < 5; i++) s.tone({ f0: 3000 + i * 300, f1: 1800, dur: .04, gain: .04, type: 'triangle', delay: .1 + i * .07 }); });          // wood cracking + screws falling
  A.onEvent('prop_break', (ev, s) => { const t = now(); if (t - lastBreak < 80) return; lastBreak = t; crack(s, .14); if (ev.kind === 'accessories' || ev.kind === 'toilet' || ev.kind === 'mirror') s.tone({ f0: 2600, f1: 1800, dur: .08, gain: .05, type: 'triangle' }); if (ev.kind === 'vanity') thud(s, .4, .4); });
  A.onEvent('plumbing_spray', (ev, s) => { const t = now(); if (t - lastSpray < 300) return; lastSpray = t; s.noise({ dur: .6, gain: .08, f0: 4000, f1: 2500, q: .5, type: 'highpass' }); });
  A.onEvent('shelf_straighten', (ev, s) => { click(s, .05); click(s, .05, .1); });
  A.onEvent('shelf_crooked', (ev, s) => { buzzer(s, .06); });
  A.onEvent('tape_out', (ev, s) => { s.noise({ dur: .3, gain: .06, f0: 3000, f1: 1000, q: 2, type: 'bandpass' }); s.tone({ f0: 1500, f1: 2400, dur: .3, gain: .03, type: 'square', lp: 3000 }); });
  A.onEvent('tape_measure', (ev, s) => { click(s, .08); click(s, .08, .08); ding(s, .04); });
  A.onEvent('finale_look', (ev, s) => { s.tone({ f0: 200 + ev.k * 60, f1: 200 + ev.k * 60, dur: .1, gain: .05, type: 'square', lp: 1200 }); });
  A.onEvent('finale_lose', (ev, s) => { growl(s, .22, 1.0); });
  A.onEvent('bath_target', (ev, s) => { for (let i = 0; i < 8; i++) s.tone({ f0: i % 2 ? 620 : 840, f1: i % 2 ? 620 : 840, dur: .13, gain: .09, type: 'square', lp: 2400, delay: i * .15 }); });
  A.onEvent('bath_collapse', (ev, s) => { thud(s, 1.0, 1.6); s.noise({ dur: .6, gain: .34, f0: 7000, f1: 800, q: .5, type: 'highpass' }); crack(s, .3); try { if (A.ultMusic && owner != null) A.ultMusic.cue('impact'); } catch (e) { /* ignore */ } });
  A.onEvent('assessment', (ev, s) => { for (let i = 0; i < 14; i++) click(s, .03, i * .06); ding(s, .05); });
  A.onEvent('ult_phase', (ev, s) => { thud(s, .14 + (ev.ph || 1) * .02, .4); });

  let owner = null;
  const duck = v => { try { if (A.duck) A.duck.target = v; } catch (e) { /* ignore */ } };
  A.onEvent('ult_duck', () => duck(.05));
  A.onEvent('ult_music', (ev) => {
    try {
      if (!A.ultMusic) return;
      if (ev.on) { owner = ev.owner != null ? ev.owner : ev.id; duck(.35); A.ultMusic.start('blank_ult'); }
      else if (owner == null || ev.owner === owner || ev.ko) { owner = null; A.ultMusic.stop(ev.ko ? .25 : 1.2); duck(1); }
    } catch (e) { if (A.onError) A.onError(e, { type: 'ult_music' }); }
  });
  A.onEvent('ult_stage', (ev) => { try { if (A.ultMusic && owner != null) A.ultMusic.cue('stage' + ev.stage); } catch (e) { /* ignore */ } });
  const kill = () => { try { owner = null; if (A.ultMusic) A.ultMusic.stop(.25); duck(1); } catch (e) { /* ignore */ } };
  A.onEvent('ult_restore', (ev) => { if (owner != null && (ev.id === owner || ev.ko)) { owner = null; duck(1); } });
  A.onEvent('eliminated', (ev) => { if (owner != null && ev.id === owner) kill(); });
  A.onEvent('ko', (ev) => { if (owner != null && ev.id === owner) kill(); });
  A.onEvent('match_over', () => { kill(); try { const SS = globalThis.speechSynthesis; if (SS && SS.cancel) SS.cancel(); } catch (e) { /* ignore */ } });

  /* ---- voice ---- */
  const V = { last: -1e9, lastKey: null, per: {}, ultUntil: 0, rival: -1e9 };
  const beerText = s => { try { return LR.blankKit ? LR.blankKit.beerText(s) : String(s).replace(/\{beer\}/g, 'beer'); } catch (e) { return String(s); } };
  const caption = (text, ms, col) => { try { if (LR.ui && LR.ui.say) LR.ui.say(text, col || '#3fd16a', ms); } catch (e) { /* captions unavailable */ } };
  function speak(text, o) {
    const SS = globalThis.speechSynthesis; if (!SS || !globalThis.SpeechSynthesisUtterance) return false;
    try { const u = new globalThis.SpeechSynthesisUtterance(text); u.rate = o.rate; u.pitch = o.pitch; u.volume = Math.max(0, Math.min(1, o.volume)); if (o.cancel) SS.cancel(); SS.speak(u); return true; } catch (e) { return false; }
  }
  A.onEvent('blank_line', (ev, s) => {
    try {
      if (S().voice === false) return;
      const t = now(), loud = !!ev.loud, gap = loud ? 1400 : 2000;
      if (t - V.last < gap || (t < V.ultUntil && !loud) || t - (V.per[ev.line] || -1e9) < (loud ? 4000 : 9000) || V.lastKey === ev.line) return;
      V.last = t; V.per[ev.line] = t; V.lastKey = ev.line; const text = beerText(ev.text); caption(text, loud ? 2000 : 1600, loud ? '#ff8a2a' : '#3fd16a');
      if (loud) growl(s, .08, .25);
      speak(text, { rate: loud ? 1.15 : 1.0, pitch: loud ? .55 : .85, volume: Math.min(1, volume() * (loud ? 1.3 : 1.1)), cancel: false });
    } catch (e) { /* speech unavailable */ }
  });
  A.onEvent('ult_line', (ev, s) => {                                                                          // THE mandatory line: uncensored, full volume
    if (ev.id !== 'blank_ult') return;
    try {
      const text = ev.text || '', vol = volume();
      V.last = now(); V.lastKey = 'ult'; V.ultUntil = now() + 3200; caption(text, 3200, '#ff8a2a');
      if (vol <= 0 || !text) return;
      const ok = speak(text, { rate: 1.05, pitch: .5, volume: 1, cancel: true });
      growl(s, .16, .7); if (!ok) thud(s, .3, .5);
    } catch (e) { /* never let audio break the game */ }
  });
  A.onEvent('rivalry_line', (ev, s) => {                                                                       // the rival's shout (Red Llama): cosmetic, captioned, cooldown-limited; Clear ignores it
    if (/^(blue_clothes|blank_shelves|ice_noshow)$/.test(ev.rivalry)) return;                                                                  // Fall Llama's rivalries are voiced by his own audio file
    try {
      const t = now(); if (t - V.rival < 4000) return; V.rival = t; caption(ev.text, 2200, '#e0313a');
      if (S().voice === false || volume() <= 0) return; speak(ev.text, { rate: 1.1, pitch: 1.1, volume: Math.min(1, volume() * 1.1), cancel: false });
    } catch (e) { /* ignore */ }
  });
})();
