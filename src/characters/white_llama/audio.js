/* ==== characters/white_llama/audio.js — White Llama's sound cues, voice lines and ultimate sounds (BROWSER) ====
   Everything reacts to simulation events: slaps and pokes, the table breaking (a glass shatter + tinkling shards), the beer, the flick, thrown furniture,
   the tackle, Don't Touch Me, Rage level-ups, and the whole Triple IPA Meltdown (chug, can crush, the big smash, the warning beeps, the final slam).
   No music slot: the sound of breaking furniture is the soundtrack. Synthesised placeholders; every sound is short and capped by cooldowns.
   VOICE: speechSynthesis (may be missing / blocked -> wrapped). Calm lines are low and slow, Rage lines fast and loud. THE ULTIMATE LINE plays on EVERY activation.
   Audio is UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR, A = LR.audio, ID = 'white_llama';
  const now = () => (globalThis.performance ? globalThis.performance.now() : Date.now());
  ['poopy_poke', 'open_slap', 'two_hand_shove', 'finger_flick', 'dont_touch_me'].forEach(id => { A.tables.QUIET[id] = true; });
  const volume = () => (LR.settings && LR.settings.volume != null ? LR.settings.volume : .6);
  /* glass table shatter: a sharp bright crack, a burst of high noise, then a few falling 'tinkles' */
  const shatter = (s, g) => { s.noise({ dur: .05, gain: g * 1.1, f0: 9000, f1: 4000, q: 1.5, type: 'highpass' }); s.noise({ dur: .45, gain: g * .7, f0: 7000, f1: 2500, q: .7, type: 'bandpass', delay: .02 });
    [0, 1, 2, 3, 4, 5].forEach(i => s.tone({ f0: 2600 + ((i * 1733) % 2400), f1: 2400 + ((i * 977) % 2000), dur: .07, gain: g * .22, type: 'sine', delay: .08 + i * .055 })); };
  const crack = (s, g, lo) => { s.noise({ dur: .07, gain: g, f0: 5200, f1: 1800, q: 1.2, type: 'highpass' }); s.tone({ f0: lo || 170, f1: 60, dur: .16, gain: g * 1.2, type: 'square', lp: 900 }); s.noise({ dur: .3, gain: g * .6, f0: 2600, f1: 500, q: .5, delay: .05 }); };   // wood snap + rattling debris
  const boom = (s, g, d) => { s.tone({ f0: 80, f1: 26, dur: d || .6, gain: g }); s.noise({ dur: (d || .6) * .8, gain: g * .5, f0: 2400, f1: 80, q: .5, type: 'lowpass' }); };

  A.cues.register('white_ult', (ev, s) => { s.noise({ dur: .5, gain: .04, f0: 600, f1: 200, q: .6 }); s.tone({ f0: 100, f1: 60, dur: .5, gain: .1, type: 'triangle' }); });

  A.onEvent('hit', (ev, s) => {
    switch (ev.fx) {
      case 'white_1': s.tone({ f0: 360, f1: 170, dur: .05, gain: .09, type: 'triangle' }); s.noise({ dur: .03, gain: .05, f0: 3000, f1: 1500, q: .8 }); break;
      case 'white_2': s.noise({ dur: .07, gain: .12, f0: 2800, f1: 900, q: .5 }); s.tone({ f0: 260, f1: 110, dur: .08, gain: .14 }); break;
      case 'white_3': s.tone({ f0: 160, f1: 55, dur: .2, gain: .32 }); s.noise({ dur: .12, gain: .15, f0: 2200, f1: 500, q: .8 }); break;
      case 'table_smash': shatter(s, .32); boom(s, .3, .35); break;
      case 'flick': s.tone({ f0: 300, f1: 140, dur: .07, gain: .08, type: 'triangle' }); s.noise({ dur: .08, gain: .06, f0: 900, f1: 400, q: 1.2 }); break;     // a wet little splat
      case 'tackle': crack(s, .26, 130); s.tone({ f0: 110, f1: 40, dur: .25, gain: .3 }); break;
      case 'dtm': s.tone({ f0: 140, f1: 50, dur: .3, gain: .36 }); s.noise({ dur: .2, gain: .14, f0: 1600, f1: 300, q: .7 }); break;
      case 'furn': crack(s, .2, 190); break;
      case 'furn_wave': s.tone({ f0: 100, f1: 36, dur: .3, gain: .3 }); break;
      case 'hand_of_filth': boom(s, .5, .9); break;
    }
  });
  A.onEvent('table_summon', (ev, s) => { s.noise({ dur: .18, gain: .06, f0: 400, f1: 900, q: 1 }); s.tone({ f0: 160, f1: 220, dur: Math.min(.5, ev.frames / 60), gain: .06, type: 'sawtooth', lp: 700 }); });
  A.onEvent('table_break', (ev, s) => { shatter(s, ev.emp ? .4 : .3); boom(s, ev.emp ? .5 : .32, ev.emp ? .7 : .45); });
  A.onEvent('ipa_open', (ev, s) => { s.noise({ dur: .08, gain: .1, f0: 5000, f1: 3000, q: 2 }); s.tone({ f0: 1900, f1: 1400, dur: .05, gain: .06, type: 'square', lp: 4000, delay: .05 }); });
  A.onEvent('ipa_drunk', (ev, s) => { for (let i = 0; i < 6; i++) s.tone({ f0: 200 + (i % 3) * 40, f1: 120, dur: .06, gain: .05, delay: i * .05 }); s.tone({ f0: 130, f1: 85, dur: .28, gain: .1, type: 'sawtooth', lp: 500, delay: .36 }); });
  A.onEvent('can_inspect', (ev, s) => { s.tone({ f0: 700, f1: 500, dur: .05, gain: .05, type: 'square', lp: 2000 }); s.tone({ f0: 520, f1: 420, dur: .05, gain: .04, type: 'square', lp: 2000, delay: .1 }); });
  A.onEvent('flick_start', (ev, s) => { s.noise({ dur: .12, gain: .05, f0: 800, f1: 500, q: 1.4 }); });
  A.onEvent('flick_throw', (ev, s) => { s.noise({ dur: .08, gain: .08, f0: 3000, f1: 1000, q: .6 }); });
  A.onEvent('disgusted', (ev, s) => { s.tone({ f0: 300, f1: 180, dur: .25, gain: .05, type: 'sawtooth', lp: 800 }); });
  A.onEvent('furn_throw', (ev, s) => { s.noise({ dur: .12, gain: .1, f0: 2800, f1: 800, q: .6 }); s.tone({ f0: 180, f1: 90, dur: .14, gain: .12 }); });
  A.onEvent('furn_break', (ev, s) => { crack(s, ev.emp ? .32 : .22, 180); });
  A.onEvent('tackle_start', (ev, s) => { s.tone({ f0: 90, f1: 140, dur: .22, gain: .14, type: 'sawtooth', lp: 600 }); s.noise({ dur: .3, gain: .08, f0: 500, f1: 1200, q: .6 }); });
  A.onEvent('tackle_break', (ev, s) => { crack(s, ev.hit ? .3 : .18, 150); });
  A.onEvent('dtm_start', (ev, s) => { s.tone({ f0: 240, f1: 200, dur: .12, gain: .06, type: 'triangle' }); });
  A.onEvent('dtm_catch', (ev, s) => { s.tone({ f0: 120, f1: 45, dur: .35, gain: .4 }); s.noise({ dur: .2, gain: .16, f0: 1500, f1: 250, q: .7 }); });
  A.onEvent('dtm_fizzle', (ev, s) => { s.tone({ f0: 330, f1: 230, dur: .16, gain: .05, type: 'triangle' }); });                                  // a small, resigned "huh"
  A.onEvent('fly_swarm', (ev, s) => { s.tone({ f0: 210, f1: 230, dur: .5, gain: .018, type: 'sawtooth', lp: 700 }); s.tone({ f0: 160, f1: 150, dur: .5, gain: .014, type: 'sawtooth', lp: 600, delay: .05 }); });   // a faint buzzing
  A.onEvent('rage_level', (ev, s) => { if (ev.up) [150, 190, 240].slice(0, 1 + Math.min(2, ev.level - 1)).forEach((f, i) => s.tone({ f0: f, f1: f * 1.4, dur: .14, gain: .08, type: 'sawtooth', lp: 1200, delay: i * .06 })); });
  A.onEvent('rage_spend', (ev, s) => { s.tone({ f0: 520, f1: 150, dur: .22, gain: .06, type: 'sawtooth', lp: 1400 }); });
  A.onEvent('overload_wave', (ev, s) => { s.tone({ f0: 110, f1: 55, dur: .2, gain: .12 }); });

  /* ---- the Triple IPA Meltdown ---- */
  A.onEvent('ipa_pull', (ev, s) => { s.noise({ dur: .08, gain: .12, f0: 5000, f1: 3000, q: 2 }); });
  A.onEvent('ipa_chug_end', (ev, s) => { s.tone({ f0: 120, f1: 70, dur: .45, gain: .14, type: 'sawtooth', lp: 500 }); });                          // a huge "ahhh"
  A.onEvent('ipa_crush', (ev, s) => { s.noise({ dur: .22, gain: .22, f0: 6000, f1: 800, q: .6, type: 'highpass' }); s.tone({ f0: 800, f1: 160, dur: .18, gain: .14, type: 'square', lp: 2500 }); });
  A.onEvent('rage_max', (ev, s) => { s.tone({ f0: 70, f1: 150, dur: .5, gain: .3, type: 'sawtooth', lp: 900 }); s.noise({ dur: .4, gain: .12, f0: 300, f1: 2000, q: .6 }); });
  A.onEvent('ult_table', (ev, s) => { s.noise({ dur: .3, gain: .06, f0: 400, f1: 900, q: 1 }); s.tone({ f0: 110, f1: 190, dur: .4, gain: .12, type: 'sawtooth', lp: 600 }); });
  A.onEvent('ult_smash', (ev, s) => { boom(s, .7, 1.1); crack(s, .45, 120); s.noise({ dur: .25, gain: .3, f0: 7000, f1: 1200, q: .5, type: 'highpass' }); });
  A.onEvent('furn_appear', (ev, s) => { s.tone({ f0: 300, f1: 90, dur: Math.min(.5, ev.drop / 60), gain: .04, type: 'triangle' }); });
  A.onEvent('furn_smash', (ev, s) => { crack(s, .3, 140); boom(s, .35, .5); });
  A.onEvent('hof_warn', (ev, s) => { [0, .3, .6, .9, 1.1].forEach((d, i) => s.tone({ f0: i % 2 ? 620 : 840, f1: i % 2 ? 620 : 840, dur: .14, gain: .14, type: 'square', lp: 2600, delay: d })); });   // a clear audible warning
  A.onEvent('hof_explosion', (ev, s) => { boom(s, .75, 1.3); crack(s, .5, 100); s.noise({ dur: .22, gain: .3, f0: 7000, f1: 1200, q: .5, type: 'highpass' }); });
  A.onEvent('white_relief', (ev, s) => { s.noise({ dur: .3, gain: .03, f0: 2000, f1: 900, q: .8 }); s.noise({ dur: .08, gain: .1, f0: 5000, f1: 3000, q: 2, delay: .6 }); });                          // wipes hands, cracks another beer
  A.onEvent('ipa_celebrate', (ev, s) => { [330, 415, 494].forEach((f, i) => s.tone({ f0: f, f1: f, dur: .18, gain: .05, type: 'square', lp: 2000, delay: .1 + i * .08 })); });

  /* ---- voice ---- */
  const V = { last: -1e9, lastKey: null, per: {}, ultUntil: 0 };
  const caption = (text, ms, col) => { try { if (LR.ui && LR.ui.say) LR.ui.say(text, col || '#e8e4dc', ms); } catch (e) { /* captions unavailable */ } };
  function speak(text, o) {
    const SS = globalThis.speechSynthesis; if (!SS || !globalThis.SpeechSynthesisUtterance) return false;
    try { const u = new globalThis.SpeechSynthesisUtterance(text); u.rate = o.rate; u.pitch = o.pitch; u.volume = Math.max(0, Math.min(1, o.volume)); if (o.cancel) SS.cancel(); SS.speak(u); return true; } catch (e) { return false; }
  }
  A.onEvent('white_line', (ev) => {
    try {
      if (LR.settings && LR.settings.voice === false) return;
      const t = now(), rage = ev.group === 'rage' || ev.group === 'heavy', ult = ev.group === 'ult';
      if (!ult && (t - V.last < 2500 || t < V.ultUntil || t - (V.per[ev.line] || -1e9) < 15000 || V.lastKey === ev.line)) return;
      V.last = t; V.per[ev.line] = t; V.lastKey = ev.line; caption(ev.text, ult ? 2200 : 1800, rage ? '#ff6a4a' : '#e8e4dc');
      speak(ev.text, rage || ult ? { rate: 1.15, pitch: .55 + Math.random() * .15, volume: Math.min(1, volume() * 1.3), cancel: false } : { rate: .85, pitch: .6 + Math.random() * .1, volume: Math.min(1, volume() * 1.0), cancel: false });   // gruff, low
    } catch (e) { /* speech unavailable */ }
  });
  A.onEvent('ult_line', (ev, s) => {                                                                          // THE ULTIMATE LINE: every activation, loud
    if (ev.id !== 'ipa_meltdown') return;
    try {
      const text = ev.text || LR.characters.get(ID).ultimate.line, vol = volume();
      V.last = now(); V.lastKey = 'ult'; V.ultUntil = now() + 2400; caption(text, 2600, '#ff6a4a');
      if (vol <= 0) return;
      const ok = speak(text, { rate: 1.0, pitch: .5, volume: Math.min(1, .7 + vol * 1.2), cancel: true });
      if (!ok) { [[140, 900, .13], [160, 1100, .13], [130, 800, .22]].reduce((d, [f, lp, dur]) => { s.tone({ f0: f * 1.2, f1: f, dur, gain: .2, type: 'sawtooth', lp, delay: d }); return d + dur + .05; }, 0); }
    } catch (e) { /* never let audio break the game */ }
  });
})();
