/* ==== characters/aqua_llama/audio.js — Aqua Llama's sound cues, voice lines and ultimate sounds (BROWSER) ====
   Everything reacts to simulation events: kicks and punches, the dynamite (fuse hiss, bounce, warning blips, aqua blast), tires, the beer and the retch, smoke,
   Full Send, Tire Bounce, Adrenaline level-ups, and the whole Highway to Hell (blast, engine, jumps, crash, final chord).
   MUSIC: `ult_music on:true` starts the "aqua_ult" slot (a licensed recording if one was supplied, else the original synth placeholder); `ult_music on:false`, the owner's
   KO / elimination, or the match ending stops it and restores the normal audio. `ult_duck` ducks the normal audio. `ult_music_cue` plays the final chord on the crash.
   VOICE: speechSynthesis (may be missing / blocked -> wrapped). Laid-back lines are low and slow, the excited ones faster. THE ULTIMATE LINE plays on EVERY activation.
   Synthesised placeholders; every sound is short and capped by cooldowns. Audio is UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR, A = LR.audio, ID = 'aqua_llama';
  const now = () => (globalThis.performance ? globalThis.performance.now() : Date.now());
  ['stunt_punch', 'spin_kick', 'backflip_kick', 'light_weight', 'smoke_break', 'tire_bounce'].forEach(id => { A.tables.QUIET[id] = true; });
  const volume = () => (LR.settings && LR.settings.volume != null ? LR.settings.volume : .6);
  const boom = (s, g, d) => { s.tone({ f0: 90, f1: 28, dur: d || .5, gain: g }); s.noise({ dur: (d || .5) * .8, gain: g * .5, f0: 2600, f1: 90, q: .5, type: 'lowpass' }); s.tone({ f0: 900, f1: 200, dur: .12, gain: g * .3, type: 'square', lp: 2500 }); };
  const rubber = (s, g) => { s.noise({ dur: .12, gain: g, f0: 900, f1: 500, q: 1.4 }); s.tone({ f0: 140, f1: 90, dur: .1, gain: g * .8, type: 'triangle' }); };

  A.cues.register('aqua_tire', (ev, s) => { rubber(s, .08); });
  A.cues.register('aqua_beer', (ev, s) => { s.noise({ dur: .08, gain: .1, f0: 5000, f1: 3000, q: 2 }); });
  A.cues.register('aqua_smoke', (ev, s) => { s.noise({ dur: .3, gain: .05, f0: 1500, f1: 700, q: .6 }); });
  A.cues.register('aqua_send', (ev, s) => { s.tone({ f0: 160, f1: 70, dur: .2, gain: .14, type: 'sawtooth', lp: 900 }); });
  A.cues.register('aqua_ult', (ev, s) => { s.tone({ f0: 100, f1: 60, dur: .5, gain: .1, type: 'triangle' }); });

  A.onEvent('hit', (ev, s) => {
    switch (ev.fx) {
      case 'aq_1': s.tone({ f0: 340, f1: 160, dur: .05, gain: .09, type: 'triangle' }); s.noise({ dur: .03, gain: .05, f0: 3000, f1: 1500, q: .8 }); break;
      case 'aq_2': s.noise({ dur: .07, gain: .1, f0: 2600, f1: 900, q: .5 }); s.tone({ f0: 250, f1: 110, dur: .08, gain: .13 }); break;
      case 'aq_3': s.noise({ dur: .08, gain: .11, f0: 2400, f1: 800, q: .5 }); s.tone({ f0: 220, f1: 90, dur: .1, gain: .16 }); break;
      case 'aq_4': s.tone({ f0: 150, f1: 50, dur: .22, gain: .34 }); s.noise({ dur: .12, gain: .14, f0: 2000, f1: 500, q: .8 }); break;
      case 'aq_air': s.tone({ f0: 280, f1: 130, dur: .07, gain: .1 }); s.noise({ dur: .05, gain: .06, f0: 2800, f1: 1200, q: .7 }); break;
      case 'aqua_tire': rubber(s, .2); s.tone({ f0: 120, f1: 60, dur: .15, gain: .2 }); break;
      case 'aqua_boom': boom(s, .5, .7); break;
      case 'aqua_fs': boom(s, .38, .5); break;
      case 'aqua_bounce': s.tone({ f0: 130, f1: 50, dur: .3, gain: .32 }); rubber(s, .2); break;
      case 'aqua_puke': s.tone({ f0: 300, f1: 180, dur: .08, gain: .05, type: 'triangle' }); break;
      case 'aqua_car': s.tone({ f0: 110, f1: 40, dur: .3, gain: .38 }); s.noise({ dur: .15, gain: .15, f0: 1800, f1: 300, q: .7 }); break;
      case 'aqua_crash': boom(s, .8, 1.3); break;
    }
  });
  A.onEvent('dyn_pull', (ev, s) => { s.noise({ dur: .1, gain: .06, f0: 1400, f1: 700, q: 1 }); });
  A.onEvent('dyn_light', (ev, s) => { s.noise({ dur: .3, gain: .07, f0: 4200, f1: 2400, q: 1.5, type: 'highpass' }); s.tone({ f0: 1800, f1: 1500, dur: .08, gain: .04, type: 'square', lp: 4000 }); });
  A.onEvent('dyn_throw', (ev, s) => { s.noise({ dur: .22, gain: .06, f0: 4000, f1: 2600, q: 1.5, type: 'highpass' }); s.tone({ f0: 220, f1: 120, dur: .1, gain: .08, type: 'triangle' }); });
  A.onEvent('dyn_bounce', (ev, s) => { s.tone({ f0: 240, f1: 130, dur: .06, gain: .07, type: 'triangle' }); });
  A.onEvent('dyn_warn', (ev, s) => { [0, .12, .24, .34, .42, .5].forEach((d, i) => s.tone({ f0: 1100 + i * 90, f1: 1100 + i * 90, dur: .05, gain: .09, type: 'square', lp: 3200, delay: d })); });   // a clear, rising blip: it is about to blow
  A.onEvent('dyn_boom', (ev, s) => { boom(s, ev.big || ev.ult ? .55 : .45, .8); });
  A.onEvent('dyn_fizzle', (ev, s) => { s.noise({ dur: .2, gain: .04, f0: 2200, f1: 800, q: 1 }); });
  A.onEvent('tire_throw', (ev, s) => { rubber(s, .08); });
  A.onEvent('tire_bounce', (ev, s) => { s.tone({ f0: 180, f1: 90, dur: .08, gain: .07, type: 'triangle' }); });
  A.onEvent('tire_wall', (ev, s) => { s.tone({ f0: 150, f1: 70, dur: .12, gain: .1 }); s.noise({ dur: .06, gain: .06, f0: 1400, f1: 600, q: 1 }); });
  A.onEvent('lw_swig', (ev, s) => { for (let i = 0; i < 3; i++) s.tone({ f0: 200 + i * 30, f1: 120, dur: .07, gain: .05, delay: i * .08 }); });
  A.onEvent('lw_retch', (ev, s) => { s.tone({ f0: 140, f1: 90, dur: .3, gain: .07, type: 'sawtooth', lp: 500 }); s.tone({ f0: 100, f1: 70, dur: .25, gain: .05, type: 'sawtooth', lp: 400, delay: .15 }); });          // brief, cartoon, non-graphic
  A.onEvent('lw_stumble', (ev, s) => { s.tone({ f0: 300, f1: 120, dur: .25, gain: .06, type: 'triangle' }); s.noise({ dur: .2, gain: .05, f0: 800, f1: 300, q: .8 }); });
  A.onEvent('smoke_puff', (ev, s) => { s.noise({ dur: .45, gain: .06, f0: 1800, f1: 700, q: .6 }); s.tone({ f0: 330, f1: 220, dur: .1, gain: .03, type: 'triangle' }); });
  A.onEvent('fs_toss', (ev, s) => { s.noise({ dur: .15, gain: .08, f0: 4200, f1: 2600, q: 1.4, type: 'highpass' }); });
  A.onEvent('fs_blast', (ev, s) => { boom(s, ev.emp ? .5 : .4, .6); s.tone({ f0: 200, f1: 700, dur: .35, gain: .08, type: 'sawtooth', lp: 1600 }); });
  A.onEvent('tb_start', (ev, s) => { rubber(s, .06); });
  A.onEvent('tb_catch', (ev, s) => { s.tone({ f0: 120, f1: 45, dur: .35, gain: .4 }); s.tone({ f0: 220, f1: 380, dur: .25, gain: .1, type: 'triangle', delay: .05 }); rubber(s, .15); });
  A.onEvent('tb_fizzle', (ev, s) => { s.tone({ f0: 160, f1: 100, dur: .09, gain: .07, type: 'triangle' }); s.tone({ f0: 150, f1: 95, dur: .08, gain: .05, type: 'triangle', delay: .12 }); });
  A.onEvent('adr_level', (ev, s) => { if (ev.up) [330, 415, 494, 659].slice(0, 1 + ev.level).forEach((f, i) => s.tone({ f0: f, f1: f * 1.02, dur: .09, gain: .06, type: 'square', lp: 2600, delay: i * .05 })); });
  A.onEvent('adr_full', (ev, s) => { s.tone({ f0: 200, f1: 800, dur: .4, gain: .08, type: 'sawtooth', lp: 2200 }); });
  A.onEvent('adr_spend', (ev, s) => { s.tone({ f0: 700, f1: 160, dur: .25, gain: .06, type: 'sawtooth', lp: 1600 }); });
  A.onEvent('flip_land', (ev, s) => { s.tone({ f0: 160, f1: 70, dur: .12, gain: .12 }); });

  /* ---- Highway to Hell ---- */
  A.onEvent('car_boom', (ev, s) => { boom(s, .7, 1.1); });
  A.onEvent('car_rev', (ev, s) => { [0, .14, .3].forEach((d, i) => s.tone({ f0: 90 + i * 60, f1: 160 + i * 110, dur: .22, gain: .12, type: 'sawtooth', lp: 900, delay: d })); });
  A.onEvent('car_start', (ev, s) => { s.tone({ f0: 80, f1: 220, dur: .5, gain: .12, type: 'sawtooth', lp: 1000 }); s.noise({ dur: .4, gain: .06, f0: 800, f1: 2000, q: .7 }); });
  A.onEvent('car_phase', (ev, s) => { s.tone({ f0: 120, f1: 420, dur: .45, gain: .12, type: 'sawtooth', lp: 1800 }); });
  let skid = 0;
  A.onEvent('car_skid', (ev, s) => { if (skid++ % 6 === 0) s.noise({ dur: .18, gain: .025, f0: 2400, f1: 1500, q: 2 }); });
  A.onEvent('car_wall', (ev, s) => { s.tone({ f0: 140, f1: 60, dur: .15, gain: .18 }); s.noise({ dur: .12, gain: .1, f0: 3000, f1: 1000, q: .8 }); });
  A.onEvent('car_jump', (ev, s) => { s.tone({ f0: 150, f1: 380, dur: .18, gain: .08, type: 'sawtooth', lp: 1400 }); });
  A.onEvent('car_land', (ev, s) => { s.tone({ f0: 120, f1: 50, dur: .2, gain: .2 }); s.noise({ dur: .1, gain: .08, f0: 1500, f1: 500, q: .8 }); });
  A.onEvent('car_roll', (ev, s) => { s.tone({ f0: 300, f1: 700, dur: .3, gain: .06, type: 'triangle' }); });
  A.onEvent('car_hit', (ev, s) => { s.tone({ f0: 140, f1: 50, dur: .25, gain: .3 }); });
  A.onEvent('car_warn', (ev, s) => { for (let i = 0; i < 9; i++) s.tone({ f0: i % 2 ? 640 : 880, f1: i % 2 ? 640 : 880, dur: .12, gain: .13, type: 'square', lp: 2600, delay: i * .22 }); });   // a long, clear audible warning
  A.onEvent('car_ramp', (ev, s) => { s.tone({ f0: 100, f1: 500, dur: .6, gain: .14, type: 'sawtooth', lp: 2000 }); });
  A.onEvent('car_launch', (ev, s) => { boom(s, .5, .6); s.tone({ f0: 200, f1: 900, dur: .5, gain: .1, type: 'sawtooth', lp: 2400 }); });
  A.onEvent('car_crash', (ev, s) => { boom(s, .9, 1.5); s.noise({ dur: .3, gain: .3, f0: 7000, f1: 1200, q: .5, type: 'highpass' }); });
  A.onEvent('aqua_hero', (ev, s) => { [330, 415, 494].forEach((f, i) => s.tone({ f0: f, f1: f, dur: .16, gain: .05, type: 'square', lp: 2000, delay: .3 + i * .08 })); });

  /* ---- the music slot: start on the sim's say-so; stop on its end, the owner's KO / elimination, or the match ending ---- */
  let owner = null;
  A.onEvent('ult_duck', (ev) => { try { A.duck.target = .45; } catch (e) { /* ignore */ } });
  A.onEvent('ult_music', (ev) => {
    try {
      if (!A.ultMusic) return;
      if (ev.on) { owner = ev.owner != null ? ev.owner : ev.id; A.ultMusic.start('aqua_ult'); }
      else if (owner == null || ev.owner === owner || ev.ko) { owner = null; A.ultMusic.stop(ev.ko ? .25 : .9); if (A.duck) A.duck.target = 1; }
    } catch (e) { if (A.onError) A.onError(e, { type: 'ult_music' }); }
  });
  A.onEvent('ult_music_cue', (ev) => { try { if (A.ultMusic && owner != null) A.ultMusic.cue(ev.cue); } catch (e) { /* ignore */ } });
  const kill = () => { try { owner = null; if (A.ultMusic) A.ultMusic.stop(.25); if (A.duck) A.duck.target = 1; } catch (e) { /* ignore */ } };
  A.onEvent('eliminated', (ev) => { if (owner != null && ev.id === owner) kill(); });
  A.onEvent('ko', (ev) => { if (owner != null && ev.id === owner) kill(); });
  A.onEvent('match_over', () => { kill(); });

  /* ---- voice ---- */
  const V = { last: -1e9, lastKey: null, per: {}, ultUntil: 0 };
  const caption = (text, ms, col) => { try { if (LR.ui && LR.ui.say) LR.ui.say(text, col || '#8afff2', ms); } catch (e) { /* captions unavailable */ } };
  function speak(text, o) {
    const SS = globalThis.speechSynthesis; if (!SS || !globalThis.SpeechSynthesisUtterance) return false;
    try { const u = new globalThis.SpeechSynthesisUtterance(text); u.rate = o.rate; u.pitch = o.pitch; u.volume = Math.max(0, Math.min(1, o.volume)); if (o.cancel) SS.cancel(); SS.speak(u); return true; } catch (e) { return false; }
  }
  A.onEvent('aqua_line', (ev) => {
    try {
      if (LR.settings && LR.settings.voice === false) return;
      const t = now(), hot = ev.group === 'hi' || ev.group === 'fs' || ev.group === 'dyn' || ev.group === 'ult';
      if (ev.group !== 'ult' && (t - V.last < 2300 || t < V.ultUntil || t - (V.per[ev.line] || -1e9) < 14000 || V.lastKey === ev.line)) return;
      V.last = t; V.per[ev.line] = t; V.lastKey = ev.line; caption(ev.text, ev.group === 'ult' ? 2000 : 1700, hot ? '#8afff2' : '#cfeeee');
      speak(ev.text, hot ? { rate: 1.1, pitch: .85 + (t % 7) * .02, volume: Math.min(1, volume() * 1.3), cancel: false } : { rate: .82, pitch: .75 + (t % 5) * .02, volume: volume(), cancel: false });
    } catch (e) { /* speech unavailable */ }
  });
  A.onEvent('ult_line', (ev, s) => {                                                                          // THE ULTIMATE LINE: every activation, loud
    if (ev.id !== 'highway_to_hell') return;
    try {
      const text = ev.text || LR.characters.get(ID).ultimate.line, vol = volume();
      V.last = now(); V.lastKey = 'ult'; V.ultUntil = now() + 2300; caption(text, 2400, '#8afff2');
      if (vol <= 0) return;
      const ok = speak(text, { rate: 1.0, pitch: .8, volume: Math.min(1, .7 + vol * 1.2), cancel: true });
      if (!ok) { [[220, 900, .12], [260, 1100, .12], [200, 900, .22]].reduce((d, [f, lp, dur]) => { s.tone({ f0: f * 1.2, f1: f, dur, gain: .18, type: 'sawtooth', lp, delay: d }); return d + dur + .05; }, 0); }
    } catch (e) { /* never let audio break the game */ }
  });
})();
