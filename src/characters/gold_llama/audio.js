/* ==== characters/gold_llama/audio.js — Gold Llama's sound cues + voice lines (BROWSER) ====
   Named cues (from the character config): gold_vape, gold_queue, gold_retreat (ability casts); gold_ult (cutscene start: drone + wind).
   Everything else reacts to simulation events: AK bursts, reload clicks, sand, vape inhale / exhale, queue stanchions and angry crowd,
   slide, Queue level-ups, and the whole Great Sandstorm (hush, last hit, the line, brass stab, wind, drums, thunder, warning beeps, explosion).
   "Dramatic activation music" is synthesised in layers across the ultimate's events (drone -> brass stab -> storm drums), because the
   synth has a small per-frame voice budget.
   VOICE: speechSynthesis (may be missing / blocked -> wrapped). Waiting lines use a global cooldown, a per-line cooldown, no immediate
   repeats and the "voice" setting; each is also shown as a caption. THE ULTIMATE LINE ("How many kids you got, bitch?") plays on EVERY
   activation, at full volume, and is NOT silenced by the voice-lines toggle (only by a volume of 0); without speech support a
   synthesised spoken-ish stand-in plays instead and the line is always shown as a caption.
   Audio is UNVERIFIED by execution (no audio device in the build environment). Nothing here is gas / digestive related. */
(function () {
  const LR = globalThis.LR, A = LR.audio, ID = 'gold_llama';
  const now = () => (globalThis.performance ? globalThis.performance.now() : Date.now());
  ['golden_burst', 'run_burst', 'air_burst', 'reload', 'pocket_sand', 'cloud_chaser', 'back_of_the_line', 'tactical_retreat'].forEach(id => { A.tables.QUIET[id] = true; });

  const shot = (s, g) => { s.noise({ dur: .09, gain: .2 * g, f0: 5200, f1: 900, q: .7 }); s.tone({ f0: 190, f1: 55, dur: .12, gain: .24 * g, type: 'square', lp: 1400 }); };
  const click = (s, f, g, d) => { s.tone({ f0: f, f1: f * .55, dur: .04, gain: g, type: 'square', lp: 3500, delay: d || 0 }); s.noise({ dur: .03, gain: g * .6, f0: 4500, f1: 2500, q: 1.4, delay: d || 0 }); };
  const tink = (s, f, g, d) => { s.tone({ f0: f, f1: f * .72, dur: .11, gain: g, type: 'square', lp: 4200, delay: d || 0 }); };
  const bubble = (s, n, g, d0) => { for (let i = 0; i < n; i++) s.tone({ f0: 260 + (i % 3) * 70 + i * 22, f1: 160 + (i % 2) * 60, dur: .06, gain: g, type: 'sine', delay: (d0 || 0) + i * .055 }); };
  const wind = (s, dur, g, f0, f1) => s.noise({ dur, gain: g, f0, f1, q: .5 });

  /* ---- ability casts ---- */
  A.cues.register('gold_vape', (ev, s) => { click(s, 1800, .07); bubble(s, 2, .05, .05); });
  A.cues.register('gold_queue', (ev, s) => { s.tone({ f0: 2200, f1: 2700, dur: .16, gain: .09, type: 'sine' }); s.tone({ f0: 2700, f1: 2700, dur: .12, gain: .08, type: 'sine', delay: .2 }); });
  A.cues.register('gold_retreat', (ev, s) => { s.noise({ dur: .3, gain: .14, f0: 1800, f1: 500, q: .8 }); s.tone({ f0: 220, f1: 110, dur: .22, gain: .08, type: 'triangle' }); });
  A.cues.register('gold_ult', (ev, s) => {                                           // cutscene start: the arena goes quiet, a low drone swells
    s.tone({ f0: 52, f1: 66, dur: 2.6, gain: .17, type: 'sawtooth', lp: 380 }); s.tone({ f0: 78, f1: 98, dur: 2.4, gain: .08, type: 'triangle', delay: .2 }); wind(s, 2.4, .05, 300, 900);
  });

  /* ---- Golden Burst / reload ---- */
  A.onEvent('burst_shot', (ev, s) => { shot(s, ev.i === 0 ? 1 : .85); });
  A.onEvent('reload_start', (ev, s) => { click(s, 1500, .09); s.tone({ f0: 220, f1: 110, dur: .08, gain: .06, type: 'sine', delay: .04 }); });
  A.onEvent('reload_mid', (ev, s) => { s.tone({ f0: 300, f1: 120, dur: .07, gain: .14, type: 'square', lp: 1600 }); click(s, 2000, .07, .02); });
  A.onEvent('reload_done', (ev, s) => { click(s, 1200, .1); click(s, 2100, .1, .08); });
  A.onEvent('hit', (ev, s) => {
    switch (ev.fx) {
      case 'gold_bullet': s.tone({ f0: 900, f1: 380, dur: .05, gain: .08, type: 'square', lp: 2600 }); break;
      case 'stock': s.tone({ f0: 115, f1: 42, dur: .22, gain: .42 }); s.noise({ dur: .1, gain: .22, f0: 2400, f1: 500, q: 1 }); tink(s, 1100, .06, .02); break;
      case 'sand': s.noise({ dur: .12, gain: .09, f0: 3000, f1: 1200, q: .7, type: 'lowpass' }); break;
      case 'queue': s.tone({ f0: 150, f1: 60, dur: .12, gain: .18 }); tink(s, 1500, .06); break;
      case 'tornado': s.noise({ dur: .3, gain: .16, f0: 600, f1: 1800, q: .6 }); s.tone({ f0: 90, f1: 45, dur: .25, gain: .25 }); break;
      case 'debris': s.tone({ f0: 320, f1: 140, dur: .06, gain: .08, type: 'square', lp: 1500 }); break;
      case 'lightning': s.noise({ dur: .14, gain: .22, f0: 6000, f1: 1500, q: .5, type: 'highpass' }); s.tone({ f0: 120, f1: 40, dur: .3, gain: .4 }); break;
      case 'sand_blast': s.tone({ f0: 80, f1: 28, dur: .5, gain: .55 }); s.noise({ dur: .4, gain: .3, f0: 1800, f1: 200, q: .5, type: 'lowpass' }); break;
    }
  });

  /* ---- Pocket Sand / Cloud Chaser / queue / retreat / Queue level ---- */
  A.onEvent('sand_wind', (ev, s) => { s.noise({ dur: .08, gain: .05, f0: 800, f1: 1600, q: 1 }); });
  A.onEvent('sand_throw', (ev, s) => { s.noise({ dur: .24, gain: .13, f0: 2800, f1: 5000, q: .5, type: 'highpass' }); s.noise({ dur: .18, gain: .06, f0: 900, f1: 500, q: .8 }); });
  A.onEvent('sand_hit', (ev, s) => { s.noise({ dur: .09, gain: .1, f0: 2000, f1: 700, q: .8, type: 'lowpass' }); });
  A.onEvent('sand_interrupt', (ev, s) => { s.tone({ f0: 1760, f1: 1760, dur: .3, gain: .13, type: 'sine' }); s.tone({ f0: 2640, f1: 2640, dur: .35, gain: .08, type: 'sine', delay: .03 }); });
  A.onEvent('vape_inhale', (ev, s) => { bubble(s, 6, .05); s.noise({ dur: Math.min(.5, ev.frames / 60), gain: .05, f0: 500, f1: 1800, q: 1.2, delay: .05 }); });
  A.onEvent('vapor_release', (ev, s) => { s.noise({ dur: 1.1, gain: .1, f0: 3500, f1: 700, q: .5, type: 'highpass' }); s.tone({ f0: 140, f1: 90, dur: .6, gain: .08, type: 'triangle' }); });
  A.onEvent('queue_summon_start', (ev, s) => { s.tone({ f0: 2200, f1: 2700, dur: .14, gain: .08 }); });
  A.onEvent('queue_summon', (ev, s) => { for (let i = 0; i < 5; i++) tink(s, 1300 + i * 140, .06, i * .045); wind(s, .8, .045, 500, 300); });
  A.onEvent('queue_cut', (ev, s) => { [330, 260, 380].forEach((f, i) => s.tone({ f0: f, f1: f * .75, dur: .2, gain: .09, type: 'sawtooth', lp: 1300, delay: i * .06 })); s.noise({ dur: .4, gain: .05, f0: 700, f1: 400, q: .6 }); });
  A.onEvent('queue_bump', (ev, s) => { s.tone({ f0: 140, f1: 60, dur: .12, gain: .2 }); tink(s, 1600, .07); });
  A.onEvent('queue_end', (ev, s) => { [0, .07, .14].forEach((d, i) => tink(s, 1100 - i * 120, .05, d)); });
  A.onEvent('retreat', (ev, s) => { s.noise({ dur: .22, gain: .09, f0: 1400, f1: 400, q: .8 }); });
  A.onEvent('queue_level', (ev, s) => { if (ev.up) [660, 880, 1100].slice(0, 1 + Math.min(2, ev.level)).forEach((f, i) => s.tone({ f0: f, f1: f * 1.02, dur: .25, gain: .07, type: 'sine', delay: i * .07 })); });
  A.onEvent('queue_empower', (ev, s) => { s.tone({ f0: 1320, f1: 1320, dur: .35, gain: .12, type: 'sine' }); s.tone({ f0: 1980, f1: 1980, dur: .4, gain: .08, type: 'sine', delay: .04 }); s.noise({ dur: .2, gain: .1, f0: 4000, f1: 1500, q: .8 }); });
  A.onEvent('gold_gesture', (ev, s) => {
    if (ev.kind === 'vape') { bubble(s, 3, .035); s.noise({ dur: .5, gain: .04, f0: 3000, f1: 1000, q: .5, type: 'highpass', delay: .9 }); }
    else if (ev.kind === 'phone') { click(s, 2400, .04); click(s, 2600, .035, .18); }
    else if (ev.kind === 'watch') { for (let i = 0; i < 3; i++) click(s, 3200, .025, i * .12); }
    else if (ev.kind === 'irritated') s.noise({ dur: .4, gain: .05, f0: 900, f1: 300, q: .8 });
  });

  /* ---- The Great Sandstorm ---- */
  A.onEvent('storm_hush', (ev, s) => { wind(s, .9, .025, 450, 160); });
  A.onEvent('vape_final', (ev, s) => { bubble(s, 6, .07); s.noise({ dur: .6, gain: .06, f0: 500, f1: 2200, q: 1.2, delay: .1 }); s.tone({ f0: 330, f1: 220, dur: .4, gain: .06, type: 'sine', delay: .45 }); });
  A.onEvent('cutscene_end', (ev, s) => { s.tone({ f0: 110, f1: 110, dur: .9, gain: .12, type: 'sawtooth', lp: 800 }); s.tone({ f0: 165, f1: 165, dur: .9, gain: .09, type: 'sawtooth', lp: 800 }); s.tone({ f0: 131, f1: 131, dur: .9, gain: .09, type: 'sawtooth', lp: 800 }); });   // the brass stab
  A.onEvent('storm_start', (ev, s) => { wind(s, 1.8, .24, 200, 1900); s.tone({ f0: 48, f1: 120, dur: 1.8, gain: .32, type: 'sawtooth', lp: 520 }); s.tone({ f0: 75, f1: 38, dur: .9, gain: .5 }); s.noise({ dur: .5, gain: .2, f0: 6000, f1: 800, q: .5, type: 'highpass' }); });
  A.onEvent('storm_wind', (ev, s) => {
    if (ev.t % 30 === 0) wind(s, .75, .04 + .09 * ev.k, 350 + ev.k * 200, 900 + ev.k * 600);
    if (ev.t % 72 === 0) { s.tone({ f0: 90, f1: 42, dur: .22, gain: .12 + .08 * ev.k }); s.noise({ dur: .08, gain: .06, f0: 400, f1: 150, q: 1 }); }          // war-drum pulse
    if (ev.t % 144 === 36) s.tone({ f0: 70, f1: 70, dur: .5, gain: .05, type: 'triangle', delay: .1 });
  });
  A.onEvent('tornado_spawn', (ev, s) => { s.noise({ dur: .9, gain: .14, f0: 300, f1: 1500, q: .5 }); s.tone({ f0: 70, f1: 115, dur: .9, gain: .12, type: 'sawtooth', lp: 500 }); });
  A.onEvent('lightning_warn', (ev, s) => { for (let i = 0; i < 3; i++) s.tone({ f0: 1500 + i * 400, f1: 2600, dur: .05, gain: .045, type: 'square', lp: 4000, delay: i * .12 }); });
  A.onEvent('lightning_strike', (ev, s) => { s.noise({ dur: .18, gain: .4, f0: 7000, f1: 1500, q: .5, type: 'highpass' }); s.tone({ f0: 1200, f1: 60, dur: .45, gain: .26, type: 'sawtooth', lp: 3000 }); s.noise({ dur: 1.3, gain: .28, f0: 320, f1: 55, q: .5, type: 'lowpass', delay: .08 }); });
  A.onEvent('storm_gather', (ev, s) => { s.tone({ f0: 60, f1: 190, dur: 1.4, gain: .2, type: 'sawtooth', lp: 600 }); wind(s, 1.2, .14, 300, 2200); });
  A.onEvent('giant_form', (ev, s) => { wind(s, 1.0, .22, 250, 1400); s.tone({ f0: 42, f1: 72, dur: 1.0, gain: .3, type: 'sawtooth', lp: 400 }); });
  A.onEvent('storm_warn', (ev, s) => { [0, .3, .6].forEach((d, i) => s.tone({ f0: i % 2 ? 660 : 880, f1: i % 2 ? 660 : 880, dur: .15, gain: .15, type: 'square', lp: 2600, delay: d })); });          // a clear audible warning
  A.onEvent('storm_explosion', (ev, s) => { s.tone({ f0: 72, f1: 22, dur: 1.3, gain: .65 }); s.noise({ dur: 1.1, gain: .5, f0: 3000, f1: 60, q: .5, type: 'lowpass' }); s.noise({ dur: .2, gain: .35, f0: 7000, f1: 1200, q: .5, type: 'highpass' }); s.tone({ f0: 1000, f1: 90, dur: .5, gain: .2, type: 'sawtooth', lp: 2500 }); });
  A.onEvent('storm_end', (ev, s) => { wind(s, 1.4, .12, 1200, 200); s.tone({ f0: 220, f1: 220, dur: .9, gain: .07, type: 'sine', delay: .3 }); s.tone({ f0: 330, f1: 330, dur: .9, gain: .05, type: 'sine', delay: .4 }); bubble(s, 3, .04, .9); });

  /* ---- voice ---- */
  const V = { last: -1e9, lastKey: null, per: {}, ultUntil: 0 };
  const caption = (text, ms) => { try { if (LR.ui && LR.ui.say) LR.ui.say(text, '#f2b632', ms); } catch (e) { /* captions unavailable */ } };
  const volume = () => { const v = LR.settings && LR.settings.volume != null ? LR.settings.volume : .6; return v; };
  function speak(text, o) {
    const SS = globalThis.speechSynthesis;
    if (!SS || !globalThis.SpeechSynthesisUtterance) return false;
    try {
      const u = new globalThis.SpeechSynthesisUtterance(text);
      u.rate = o.rate; u.pitch = o.pitch; u.volume = Math.max(0, Math.min(1, o.volume));
      if (o.cancel) SS.cancel();
      SS.speak(u); return true;
    } catch (e) { return false; }
  }
  /* waiting lines: global cooldown + per-line cooldown + no immediate repeat (the simulation also spaces them out) */
  function say(ev) {
    try {
      if (LR.settings && LR.settings.voice === false) return;
      const t = now(), key = ev.line;
      if (t - V.last < 3600 || t < V.ultUntil || t - (V.per[key] || -1e9) < 26000 || V.lastKey === key) return;
      V.last = t; V.per[key] = t; V.lastKey = key;
      caption(ev.text, 1800);
      speak(ev.text, { rate: .9 + Math.random() * .1, pitch: .62 + Math.random() * .16, volume: Math.min(1, volume() * 1.2), cancel: false });
    } catch (e) { /* speech unavailable */ }
  }
  A.onEvent('gold_line', (ev) => { say(ev); });

  /* synthesised stand-in for the ultimate line when speech synthesis is missing: seven voiced syllables with vowel-ish formant filters */
  function spokenStandIn(s) {
    const syl = [[140, 700, .17], [150, 950, .16], [165, 1500, .1], [150, 1800, .2], [135, 650, .14], [130, 750, .16], [118, 1800, .3]];
    let d = 0; syl.forEach(([f, lp, dur], i) => { s.tone({ f0: f * 1.15, f1: f * .88, dur, gain: .2, type: 'sawtooth', lp, delay: d }); d += dur + .07 + (i === 3 ? .05 : 0); });
    s.noise({ dur: .12, gain: .08, f0: 5200, f1: 4000, q: 2, delay: d - .1 });
  }
  /* THE ULTIMATE LINE: every activation, loud, immediately before the storm. */
  A.onEvent('ult_line', (ev, s) => {
    if (ev.id && ev.id !== 'how_many_kids') return;                                   // another character's ultimate line
    try {
      const text = ev.text || LR.characters.get(ID).ultimate.line, vol = volume();
      V.last = now(); V.lastKey = 'ult'; V.ultUntil = now() + 2600;
      caption(text, 2800);
      s.tone({ f0: 220, f1: 110, dur: .5, gain: .12, type: 'sawtooth', lp: 700 });                                  // a low stinger under the voice
      if (vol <= 0) return;                                                                                         // a muted game stays muted
      const ok = speak(text, { rate: .86, pitch: .5, volume: Math.min(1, .7 + vol * 1.2), cancel: true });
      if (!ok) spokenStandIn(s);
    } catch (e) { /* never let audio break the game */ }
  });
})();
