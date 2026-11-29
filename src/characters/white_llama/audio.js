/* ==== characters/white_llama/audio.js — White Llama's sound cues, voice lines and ultimate sounds (BROWSER) ====
   Everything reacts to simulation events: slaps and pokes, the charged jab, the Shotgun Temper Tantrum (a clatter, then a cartoon blast), stink, the barrage,
   the table breaking (a glass shatter + tinkling shards), the tackle, Don't Touch Me, Rage level-ups, and the Poopocalypse (growth, the cloud, the warning, the slam).
   No music slot: the sound of breaking furniture is the soundtrack. Synthesised placeholders; every sound is short and capped by cooldowns.
   VOICE: speechSynthesis (may be missing / blocked -> wrapped). Calm lines are low and slow, Rage lines fast and loud. THE ULTIMATE LINE plays on EVERY activation.
   Audio is UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR, A = LR.audio, ID = 'white_llama';
  const now = () => (globalThis.performance ? globalThis.performance.now() : Date.now());
  ['poopy_poke', 'open_slap', 'two_hand_shove', 'dont_touch_me'].forEach(id => { A.tables.QUIET[id] = true; });
  const volume = () => (LR.settings && LR.settings.volume != null ? LR.settings.volume : .6);
  /* glass table shatter: a sharp bright crack, a burst of high noise, then a few falling 'tinkles' */
  const shatter = (s, g) => { s.noise({ dur: .05, gain: g * 1.1, f0: 9000, f1: 4000, q: 1.5, type: 'highpass' }); s.noise({ dur: .45, gain: g * .7, f0: 7000, f1: 2500, q: .7, type: 'bandpass', delay: .02 });
    [0, 1, 2, 3, 4, 5].forEach(i => s.tone({ f0: 2600 + ((i * 1733) % 2400), f1: 2400 + ((i * 977) % 2000), dur: .07, gain: g * .22, type: 'sine', delay: .08 + i * .055 })); };
  const crack = (s, g, lo) => { s.noise({ dur: .07, gain: g, f0: 5200, f1: 1800, q: 1.2, type: 'highpass' }); s.tone({ f0: lo || 170, f1: 60, dur: .16, gain: g * 1.2, type: 'square', lp: 900 }); s.noise({ dur: .3, gain: g * .6, f0: 2600, f1: 500, q: .5, delay: .05 }); };   // wood snap + rattling debris
  const boom = (s, g, d) => { s.tone({ f0: 80, f1: 26, dur: d || .6, gain: g }); s.noise({ dur: (d || .6) * .8, gain: g * .5, f0: 2400, f1: 80, q: .5, type: 'lowpass' }); };

  A.cues.register('white_ult', (ev, s) => { s.noise({ dur: .5, gain: .04, f0: 600, f1: 200, q: .6 }); s.tone({ f0: 100, f1: 60, dur: .5, gain: .1, type: 'triangle' }); });

  const squish = (s, g) => { s.tone({ f0: 240 * (.9 + Math.random() * .2), f1: 90, dur: .12, gain: g, type: 'triangle' }); s.noise({ dur: .1, gain: g * .6, f0: 900, f1: 300, q: 1.4 }); };   // a wet cartoon squish
  A.onEvent('hit', (ev, s) => {
    switch (ev.fx) {
      case 'white_1': s.tone({ f0: 360, f1: 170, dur: .05, gain: .09, type: 'triangle' }); s.noise({ dur: .03, gain: .05, f0: 3000, f1: 1500, q: .8 }); break;
      case 'white_2': s.noise({ dur: .07, gain: .12, f0: 2800, f1: 900, q: .5 }); s.tone({ f0: 260, f1: 110, dur: .08, gain: .14 }); break;
      case 'white_3': s.tone({ f0: 160, f1: 55, dur: .2, gain: .32 }); s.noise({ dur: .12, gain: .15, f0: 2200, f1: 500, q: .8 }); break;
      case 'poopy_jab': squish(s, .16); s.tone({ f0: 120, f1: 45, dur: .25, gain: .3 }); break;
      case 'shotgun': s.noise({ dur: .03, gain: .05, f0: 4000, f1: 2000, q: 1 }); break;
      case 'stink': case 'poop_cloud': s.tone({ f0: 200, f1: 150, dur: .12, gain: .03, type: 'sawtooth', lp: 600 }); break;
      case 'tackle': crack(s, .26, 130); s.tone({ f0: 110, f1: 40, dur: .25, gain: .3 }); break;
      case 'dtm': s.tone({ f0: 140, f1: 50, dur: .3, gain: .36 }); s.noise({ dur: .2, gain: .14, f0: 1600, f1: 300, q: .7 }); break;
      case 'poop_wave': s.tone({ f0: 100, f1: 36, dur: .3, gain: .3 }); break;
      case 'poop_slam': boom(s, .5, .9); break;
    }
  });
  A.onEvent('jab_windup', (ev, s) => { s.tone({ f0: 180, f1: 260, dur: Math.min(.35, ev.frames / 60), gain: .05, type: 'triangle' }); });
  A.onEvent('jab_full', (ev, s) => { boom(s, .45, .5); squish(s, .22); s.noise({ dur: .15, gain: .15, f0: 6000, f1: 1500, q: .6, type: 'highpass' }); });                // the exaggerated full-charge jab
  A.onEvent('shotgun_throw', (ev, s) => { s.tone({ f0: 150, f1: 110, dur: .3, gain: .07, type: 'sawtooth', lp: 700 }); });                                            // an angry grunt
  A.onEvent('shotgun_blast', (ev, s) => { s.noise({ dur: .04, gain: .14, f0: 3000, f1: 1500, q: 1, type: 'bandpass' }); s.tone({ f0: 900, f1: 500, dur: .04, gain: .06, type: 'square', lp: 3000 });   // the clatter on the ground...
    s.noise({ dur: .32, gain: .34, f0: 2400, f1: 160, q: .5, type: 'lowpass', delay: .04 }); s.tone({ f0: 90, f1: 30, dur: .35, gain: .4, delay: .04 }); s.noise({ dur: .06, gain: .2, f0: 7000, f1: 3000, q: .6, type: 'highpass', delay: .04 });   // ...then the BLAM
    s.tone({ f0: 700, f1: 600, dur: .05, gain: .04, type: 'square', lp: 2500, delay: .35 }); s.tone({ f0: 620, f1: 540, dur: .05, gain: .03, type: 'square', lp: 2500, delay: .52 }); });   // it bounces away
  A.onEvent('stink_cloud', (ev, s) => { s.noise({ dur: .5, gain: .07, f0: 300, f1: 900, q: .7 }); s.tone({ f0: 110, f1: 80, dur: .4, gain: .05, type: 'sawtooth', lp: 400 }); });
  A.onEvent('stink_stack', (ev, s) => { s.tone({ f0: 380 + ev.n * 60, f1: 300 + ev.n * 50, dur: .07, gain: .025, type: 'triangle' }); });
  A.onEvent('barrage_jab', (ev, s) => { squish(s, .18); s.tone({ f0: 110, f1: 40, dur: .24, gain: .26 }); });
  A.onEvent('disgusted', (ev, s) => { s.tone({ f0: 300, f1: 180, dur: .25, gain: .05, type: 'sawtooth', lp: 800 }); });
  A.onEvent('tackle_start', (ev, s) => { s.tone({ f0: 90, f1: 140, dur: .22, gain: .14, type: 'sawtooth', lp: 600 }); s.noise({ dur: .3, gain: .08, f0: 500, f1: 1200, q: .6 }); });
  A.onEvent('tackle_break', (ev, s) => { crack(s, ev.hit ? .3 : .18, 150); });
  A.onEvent('dtm_start', (ev, s) => { s.tone({ f0: 240, f1: 200, dur: .12, gain: .06, type: 'triangle' }); });
  A.onEvent('dtm_catch', (ev, s) => { s.tone({ f0: 120, f1: 45, dur: .35, gain: .4 }); s.noise({ dur: .2, gain: .16, f0: 1500, f1: 250, q: .7 }); });
  A.onEvent('dtm_fizzle', (ev, s) => { s.tone({ f0: 330, f1: 230, dur: .16, gain: .05, type: 'triangle' }); });                                  // a small, resigned "huh"
  A.onEvent('fly_swarm', (ev, s) => { s.tone({ f0: 210, f1: 230, dur: .5, gain: .018, type: 'sawtooth', lp: 700 }); s.tone({ f0: 160, f1: 150, dur: .5, gain: .014, type: 'sawtooth', lp: 600, delay: .05 }); });   // a faint buzzing
  A.onEvent('rage_level', (ev, s) => { if (ev.up) [150, 190, 240].slice(0, 1 + Math.min(2, ev.level - 1)).forEach((f, i) => s.tone({ f0: f, f1: f * 1.4, dur: .14, gain: .08, type: 'sawtooth', lp: 1200, delay: i * .06 })); });
  A.onEvent('rage_spend', (ev, s) => { s.tone({ f0: 520, f1: 150, dur: .22, gain: .06, type: 'sawtooth', lp: 1400 }); });

  /* ---- the Poopocalypse ---- */
  A.onEvent('poop_sniff', (ev, s) => { s.noise({ dur: .6, gain: .05, f0: 2500, f1: 1200, q: 1.5 }); });                                            // a long, satisfied sniff
  A.onEvent('poop_grow', (ev, s) => { s.tone({ f0: 50, f1: 110, dur: 1.2, gain: .3, type: 'sawtooth', lp: 500 }); s.noise({ dur: 1, gain: .08, f0: 200, f1: 900, q: .6 }); });   // a rising, growing groan
  A.onEvent('poop_fingers', (ev, s) => { boom(s, .4, .6); [0, .08, .16].forEach(d => s.tone({ f0: 230, f1: 260, dur: .4, gain: .03, type: 'sawtooth', lp: 900, delay: d })); });   // a thump + the fly swarm swells
  A.onEvent('poop_shock', (ev, s) => { boom(s, .55, .8); });
  A.onEvent('ult_phase', (ev, s) => { s.tone({ f0: 120, f1: 160, dur: .3, gain: .08, type: 'sawtooth', lp: 700 }); });
  A.onEvent('poop_warn', (ev, s) => { [0, .3, .6, .9].forEach((d, i) => s.tone({ f0: i % 2 ? 620 : 840, f1: i % 2 ? 620 : 840, dur: .14, gain: .12, type: 'square', lp: 2600, delay: d })); });   // a clear audible warning
  A.onEvent('poop_slam', (ev, s) => { boom(s, .7, 1.2); squish(s, .3); s.noise({ dur: .3, gain: .18, f0: 1800, f1: 200, q: .5, type: 'lowpass' }); });
  A.onEvent('poop_celebrate', (ev, s) => { [330, 415, 494].forEach((f, i) => s.tone({ f0: f, f1: f, dur: .18, gain: .05, type: 'square', lp: 2000, delay: .1 + i * .08 })); });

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
    if (ev.id !== 'poopocalypse') return;
    try {
      const text = ev.text || LR.characters.get(ID).ultimate.line, vol = volume();
      V.last = now(); V.lastKey = 'ult'; V.ultUntil = now() + 2400; caption(text, 2600, '#ff6a4a');
      if (vol <= 0) return;
      const ok = speak(text, { rate: 1.0, pitch: .5, volume: Math.min(1, .7 + vol * 1.2), cancel: true });
      if (!ok) { [[140, 900, .13], [160, 1100, .13], [130, 800, .22]].reduce((d, [f, lp, dur]) => { s.tone({ f0: f * 1.2, f1: f, dur, gain: .2, type: 'sawtooth', lp, delay: d }); return d + dur + .05; }, 0); }
    } catch (e) { /* never let audio break the game */ }
  });
})();
