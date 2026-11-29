/* ==== characters/neon_llama/audio.js — Neon's sound cues, voice lines and ultimate sounds (BROWSER) ====
   Cues: the electric-guitar power chord (E), the ultimate cue. Combat impacts and every ability beat are synthesised (no files).
   ULTIMATE "P.T. Cruisers Attack!": `ult_duck` fades the battlefield music; `ult_line` speaks the mandatory line LOUDLY (full volume, regardless of the Voice toggle; only master Volume 0 silences it)
   over a building guitar-feedback swell; `ult_music on:true` starts the "neon_ult" slot (a licensed recording if supplied, else the original synth track in music.js);
   engines, tire squeals and horns for the cars (capped); a siren + the final chord for the King Cruiser; `ult_restore`, the owner's KO or the match ending stop the music and restore the normal audio.
   VOICE: speechSynthesis (may be missing / blocked -> wrapped). Normal lines (`neon_line`) obey the Voice toggle, a shared cooldown, and never repeat back to back.
   Audio is UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR, A = LR.audio, ID = 'neon_llama';
  const now = () => (globalThis.performance ? globalThis.performance.now() : Date.now());
  const S = () => LR.settings || {};
  const volume = () => (S().volume != null ? S().volume : .6);
  ['guitar_strum', 'neon_finisher', 'neon_croc', 'neon_boost'].forEach(id => { A.tables.QUIET[id] = true; });
  const thud = (s, g, d) => { s.tone({ f0: 110, f1: 38, dur: d || .3, gain: g }); s.noise({ dur: (d || .3) * .6, gain: g * .4, f0: 1800, f1: 180, q: .6, type: 'lowpass' }); };
  const chord = (s, g, root, dur) => [1, 1.5, 2, 3].forEach((r, i) => s.tone({ f0: root * r * 1.4, f1: root * r, dur: dur || .55, gain: g - i * .012, type: 'sawtooth', lp: 1800 + i * 400, delay: i * .012 }));
  const squeal = (s, g, d) => s.noise({ dur: d || .35, gain: g, f0: 3800, f1: 2400, q: 6, type: 'bandpass' });
  const honk = (s, g) => { s.tone({ f0: 410, f1: 405, dur: .28, gain: g, type: 'square', lp: 1800 }); s.tone({ f0: 520, f1: 515, dur: .28, gain: g * .8, type: 'square', lp: 1800 }); };
  const engine = (s, g, d) => { s.tone({ f0: 55, f1: 140, dur: d || .5, gain: g, type: 'sawtooth', lp: 500 }); s.tone({ f0: 110, f1: 280, dur: d || .5, gain: g * .5, type: 'square', lp: 700 }); };
  let lastCar = 0, lastHorn = 0, lastSq = 0;

  A.cues.register('neon_chord', (ev, s) => { chord(s, .13, 82.4); s.noise({ dur: .12, gain: .12, f0: 3000, f1: 800 }); });
  A.cues.register('neon_ult', (ev, s) => {                                                                       // a building guitar feedback swell under the line
    [110, 164.8, 220].forEach((f, i) => s.tone({ f0: f, f1: f * 1.02, dur: 1.9, gain: .05 + i * .02, type: 'sawtooth', lp: 1400 + i * 500, delay: i * .15 }));
    s.tone({ f0: 600, f1: 2400, dur: 2.2, gain: .05, type: 'sine', lp: 4200 }); s.noise({ dur: 2.0, gain: .05, f0: 700, f1: 4200, q: .6, type: 'bandpass' });
  });

  /* ---- combat impacts ---- */
  A.onEvent('hit', (ev, s) => {
    switch (ev.fx) {
      case 'neon_1': s.noise({ dur: .05, gain: .08, f0: 1600, f1: 700, q: .7 }); s.tone({ f0: 240, f1: 130, dur: .06, gain: .08 }); break;
      case 'neon_2': s.tone({ f0: 200, f1: 100, dur: .08, gain: .13 }); s.noise({ dur: .06, gain: .06, f0: 1400, f1: 500, q: .8 }); break;
      case 'neon_3': thud(s, .28, .26); s.tone({ f0: 330, f1: 330, dur: .12, gain: .05, type: 'sawtooth', lp: 1500 }); break;
      case 'neon_chord': chord(s, .08, 82.4, .3); thud(s, .24, .22); break;
      case 'neon_lettuce': s.noise({ dur: .1, gain: .1, f0: 2800, f1: 900, q: .6 }); s.tone({ f0: 420, f1: 200, dur: .07, gain: .06, type: 'triangle' }); break;
      case 'neon_croc': s.tone({ f0: 600, f1: 260, dur: .09, gain: .1, type: 'square', lp: 1800 }); s.noise({ dur: .05, gain: .06, f0: 2000, f1: 800 }); break;
      case 'neon_boost': thud(s, .2, .2); break;
      case 'neon_wave': chord(s, .06, 98, .3); thud(s, .2, .2); break;
      case 'neon_car': thud(s, .45, .5); s.noise({ dur: .15, gain: .14, f0: 4200, f1: 1200, q: .6, type: 'highpass' }); break;
      case 'neon_king': thud(s, .9, 1.4); s.noise({ dur: .4, gain: .3, f0: 7000, f1: 1000, q: .5, type: 'highpass' }); break;
    }
  });
  A.onEvent('chord_pull', (ev, s) => { s.tone({ f0: 150, f1: 700, dur: (ev.frames || 14) / 60, gain: .05, type: 'sawtooth', lp: 1500 }); });
  A.onEvent('chord_fire', (ev, s) => { chord(s, .14 + (ev.lvl || 0) * .02, 82.4, .6); if (ev.emp) s.tone({ f0: 50, f1: 30, dur: .5, gain: .25 }); });
  A.onEvent('lettuce_throw', (ev, s) => { s.noise({ dur: .12, gain: .06, f0: 2400, f1: 900, q: .7 }); });
  A.onEvent('croc_throw', (ev, s) => { s.tone({ f0: 500, f1: 300, dur: .15, gain: .06, type: 'square', lp: 1600 }); });
  A.onEvent('croc_bounce', (ev, s) => { s.tone({ f0: 360, f1: 160, dur: .1, gain: .06, type: 'square', lp: 1200 }); });
  A.onEvent('neon_disgust', (ev, s) => { s.tone({ f0: 240, f1: 120, dur: .35, gain: .05, type: 'sawtooth', lp: 700 }); });
  A.onEvent('boost_launch', (ev, s) => { chord(s, .12, 110, .4); s.noise({ dur: .4, gain: .12, f0: 2600, f1: 600, q: .8 }); });
  A.onEvent('neon_wave', (ev, s) => { chord(s, .12, 98, .4); thud(s, .2, .25); });
  A.onEvent('mom_level', (ev, s) => { if (ev.up) [330, 392, 494, 659].slice(0, 1 + ev.level).forEach((f, i) => s.tone({ f0: f, f1: f, dur: .1, gain: .04, type: 'sawtooth', lp: 1800, delay: i * .06 })); });
  A.onEvent('mom_spend', (ev, s) => { s.tone({ f0: 400, f1: 80, dur: .3, gain: .07, type: 'sawtooth', lp: 1200 }); });

  /* ---- the ultimate: cars (capped), the King, and the music ---- */
  A.onEvent('neon_lights', (ev, s) => { s.tone({ f0: 80, f1: 160, dur: .5, gain: .06, type: 'sawtooth', lp: 800 }); });
  A.onEvent('neon_fists', (ev, s) => { chord(s, .1, 98, .6); });
  A.onEvent('car_warn', (ev, s) => { if (now() - lastSq < 120) return; lastSq = now(); s.tone({ f0: 880, f1: 880, dur: .08, gain: .05, type: 'square', lp: 2600 }); s.tone({ f0: 880, f1: 880, dur: .08, gain: .05, type: 'square', lp: 2600, delay: .14 }); });
  A.onEvent('car_spawn', (ev, s) => { const t = now(); if (t - lastCar < 90) return; lastCar = t; engine(s, .07, .55); if (t - lastSq > 250) { lastSq = t; squeal(s, .03, .3); } });
  A.onEvent('car_horn', (ev, s) => { const t = now(); if (t - lastHorn < 400) return; lastHorn = t; honk(s, .06); });
  A.onEvent('ult_phase', (ev, s) => { chord(s, .12, 82.4 * (1 + ((ev.ph || 1) - 1) * .12), .6); });
  A.onEvent('king_target', (ev, s) => { for (let i = 0; i < 6; i++) s.tone({ f0: i % 2 ? 620 : 840, f1: i % 2 ? 620 : 840, dur: .13, gain: .09, type: 'square', lp: 2400, delay: i * .15 }); engine(s, .12, 1.2); });
  A.onEvent('neon_final_chord', (ev, s) => { chord(s, .2, 55, 1.6); thud(s, .5, 1.0); });
  A.onEvent('king_impact', (ev, s) => { thud(s, 1.0, 1.6); s.noise({ dur: .5, gain: .32, f0: 7000, f1: 900, q: .5, type: 'highpass' }); try { if (A.ultMusic && owner != null) A.ultMusic.cue('crash'); } catch (e) { /* ignore */ } });
  A.onEvent('neon_shirt', (ev, s) => { s.noise({ dur: .12, gain: .03, f0: 1000, f1: 500, q: .8 }); });

  let owner = null;
  const duck = v => { try { if (A.duck) A.duck.target = v; } catch (e) { /* ignore */ } };
  A.onEvent('ult_duck', () => duck(.05));                                                                       // the normal battlefield music fades
  A.onEvent('ult_music', (ev) => {
    try {
      if (!A.ultMusic) return;
      if (ev.on) { owner = ev.owner != null ? ev.owner : ev.id; duck(.35); A.ultMusic.start('neon_ult'); }
      else if (owner == null || ev.owner === owner || ev.ko) { owner = null; A.ultMusic.stop(ev.ko ? .25 : 1.2); duck(1); }
    } catch (e) { if (A.onError) A.onError(e, { type: 'ult_music' }); }
  });
  A.onEvent('ult_phase', (ev) => { try { if (A.ultMusic && owner != null && ev.ph >= 2) A.ultMusic.cue(ev.ph >= 3 ? 'overload' : 'phase2'); } catch (e) { /* ignore */ } });
  A.onEvent('neon_final_chord', () => { try { if (A.ultMusic && owner != null) A.ultMusic.cue('finale'); } catch (e) { /* ignore */ } });
  const kill = () => { try { owner = null; if (A.ultMusic) A.ultMusic.stop(.25); duck(1); } catch (e) { /* ignore */ } };
  A.onEvent('ult_restore', (ev) => { if (owner != null && (ev.id === owner || ev.ko)) { owner = null; duck(1); } });
  A.onEvent('eliminated', (ev) => { if (owner != null && ev.id === owner) kill(); });
  A.onEvent('ko', (ev) => { if (owner != null && ev.id === owner) kill(); });
  A.onEvent('match_over', () => { kill(); try { const SS = globalThis.speechSynthesis; if (SS && SS.cancel) SS.cancel(); } catch (e) { /* ignore */ } });

  /* ---- voice ---- */
  const V = { last: -1e9, lastKey: null, per: {}, ultUntil: 0 };
  const caption = (text, ms, col) => { try { if (LR.ui && LR.ui.say) LR.ui.say(text, col || '#39ff14', ms); } catch (e) { /* captions unavailable */ } };
  function speak(text, o) {
    const SS = globalThis.speechSynthesis; if (!SS || !globalThis.SpeechSynthesisUtterance) return false;
    try { const u = new globalThis.SpeechSynthesisUtterance(text); u.rate = o.rate; u.pitch = o.pitch; u.volume = Math.max(0, Math.min(1, o.volume)); if (o.cancel) SS.cancel(); SS.speak(u); return true; } catch (e) { return false; }
  }
  A.onEvent('neon_line', (ev) => {
    try {
      if (S().voice === false) return;
      const t = now();
      if (t - V.last < 2000 || t < V.ultUntil || t - (V.per[ev.line] || -1e9) < 9000 || V.lastKey === ev.line) return;
      V.last = t; V.per[ev.line] = t; V.lastKey = ev.line; caption(ev.text, 1600, '#39ff14');
      speak(ev.text, { rate: 1.05, pitch: .7, volume: Math.min(1, volume() * 1.1), cancel: false });
    } catch (e) { /* speech unavailable */ }
  });
  A.onEvent('ult_line', (ev, s) => {                                                                          // THE mandatory line: uncensored, full volume, clearly audible over everything
    if (ev.id !== 'neon_ult') return;
    try {
      const text = ev.text || '', vol = volume();
      V.last = now(); V.lastKey = 'ult'; V.ultUntil = now() + 3200; caption(text, 3200, '#39ff14');
      if (vol <= 0 || !text) return;
      const ok = speak(text, { rate: .95, pitch: .6, volume: 1, cancel: true });
      s.tone({ f0: 160, f1: 160, dur: .0001, gain: 0 });
      if (!ok) { chord(s, .2, 98, 1.0); }                                                                       // speech missing/blocked: the caption stays and a loud chord covers the beat
    } catch (e) { /* never let audio break the game */ }
  });
})();
