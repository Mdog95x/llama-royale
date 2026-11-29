/* ==== characters/black_llama/audio.js — Black Llama's synthesised sound cues (BROWSER) ====
   Named cues (referenced from the character config): black_ladder, black_orb, black_ult.
   Event listeners add: sword swishes, metallic ladder clangs, radioactive explosions, tornado wind, deer taunt.
   The ultimate shout also uses the browser's speech synthesis when available (wrapped: it may be missing or blocked). */
(function () {
  const LR = globalThis.LR, A = LR.audio;
  const clang = (s, base, gain, delay) => {
    [1, 1.52, 2.31, 3.17].forEach((k, i) => s.tone({ f0: base * k, f1: base * k * .985, dur: .5 - i * .08, gain: gain / (1 + i * .7), type: 'sine', delay: delay || 0 }));
    s.noise({ dur: .07, gain: gain * .9, f0: 6000, f1: 2500, q: .7, type: 'highpass', delay: delay || 0 });
  };

  A.cues.register('black_ladder', (ev, s) => {                       // unfolding clatter + heavy whoosh as it spins up
    clang(s, 520, .12, 0); clang(s, 690, .09, .07); clang(s, 410, .1, .15);
    s.noise({ dur: .55, gain: .16, f0: 400, f1: 1800, q: 1.2, delay: .25 });
  });
  A.cues.register('black_orb', (ev, s) => {                          // charged hum -> zap
    s.tone({ f0: 180, f1: 760, dur: .22, gain: .13, type: 'sawtooth', lp: 1800 });
    s.tone({ f0: 1400, f1: 420, dur: .2, gain: .08, type: 'square', lp: 2600, delay: .02 });
    s.noise({ dur: .15, gain: .08, f0: 2400, f1: 6000, q: 1.4 });
  });
  A.cues.register('black_ult', (ev, s) => {                          // fanfare under the shout, then a rising wind
    [[196, 0], [196, .25], [261.6, .5], [329.6, .75], [392, 1.0]].forEach(([f, d]) => { s.tone({ f0: f, f1: f, dur: .4, gain: .15, type: 'sawtooth', lp: 2400, delay: d }); s.tone({ f0: f * 1.5, f1: f * 1.5, dur: .4, gain: .08, type: 'triangle', delay: d }); });
    s.noise({ dur: 2.2, gain: .12, f0: 300, f1: 1800, q: .8, delay: 1.5 });
    s.tone({ f0: 55, f1: 160, dur: 2.6, gain: .12, type: 'sine', delay: 1.4 });
    try {
      const SS = globalThis.speechSynthesis;
      if (SS && globalThis.SpeechSynthesisUtterance) {
        const u = new globalThis.SpeechSynthesisUtterance('NKJ Avengers Assemble!');
        u.rate = .85; u.pitch = .6; u.volume = Math.min(1, (LR.settings ? LR.settings.volume : .6) * 1.4);
        setTimeout(() => { try { SS.cancel(); SS.speak(u); } catch (e) { /* speech unavailable */ } }, 1000);   // lands with the typed line
      }
    } catch (e) { /* speech unavailable */ }
  });

  A.cues.register('black_wave', (ev, s) => {                         // a roaring rush of fire along the ground
    s.noise({ dur: .45, gain: .2, f0: 300, f1: 1600, q: .7 }); s.tone({ f0: 70, f1: 140, dur: .35, gain: .2, type: 'sine' });
    s.tone({ f0: 220, f1: 660, dur: .25, gain: .06, type: 'sawtooth', lp: 1400 });
  });
  A.onEvent('reactor_vent', (ev, s) => { s.tone({ f0: 90, f1: 30, dur: .35, gain: .4, type: 'sine' }); s.noise({ dur: .4, gain: .25, f0: 2500, f1: 300, q: .7 }); s.tone({ f0: 600, f1: 1800, dur: .2, gain: .06, type: 'sawtooth', lp: 2500 }); });
  A.onEvent('heat_hot', (ev, s) => { s.tone({ f0: 300, f1: 900, dur: .3, gain: .07, type: 'sawtooth', lp: 2000 }); s.noise({ dur: .3, gain: .08, f0: 1200, f1: 3500, q: 1 }); });
  A.onEvent('meltdown', (ev, s) => {                                // geiger crackle + siren sweep + deep thump
    for (let i = 0; i < 8; i++) s.noise({ dur: .02, gain: .14, f0: 5000, f1: 4000, q: 3, delay: i * .045 + (i % 3) * .01 });
    s.tone({ f0: 440, f1: 880, dur: .45, gain: .1, type: 'square', lp: 2200 }); s.tone({ f0: 60, f1: 25, dur: .7, gain: .5, type: 'sine' });
  });
  A.onEvent('attack_start', (ev, s, m) => {                          // steel swish over the shared whoosh
    const f = m.fighters[ev.id]; if (!f || f.character !== 'black_llama') return;
    s.noise({ dur: .14, gain: .1, f0: 3000, f1: 7000, q: 2.2 });
    s.tone({ f0: 1800, f1: 900, dur: .1, gain: .04, type: 'sine' });
  });
  A.onEvent('hit', (ev, s) => {
    if (ev.fx === 'ladder') { clang(s, 640, .22, 0); clang(s, 880, .12, .03); }                   // metallic ladder impact
    else if (ev.fx === 'sword_light' || ev.fx === 'sword_heavy') { s.noise({ dur: .09, gain: .14, f0: 5200, f1: 2200, q: 1.5 }); s.tone({ f0: 1500, f1: 1100, dur: .12, gain: .05 }); }
    else if (ev.fx === 'tornado_finish') { s.noise({ dur: .6, gain: .3, f0: 4000, f1: 200, q: .6 }); s.tone({ f0: 90, f1: 30, dur: .6, gain: .45 }); }
  });
  A.onEvent('shield_hit', () => { /* reserved: reactor-shield specific hit tone could go here */ });
  A.onEvent('ladder_summon', (ev, s) => { clang(s, 480, .1, .02); s.noise({ dur: .18, gain: .1, f0: 1500, f1: 4000, q: 1.5 }); });
  A.onEvent('explosion', (ev, s) => {
    if (ev.fx !== 'radiation') return;
    s.tone({ f0: 160, f1: 40, dur: .5, gain: .5, type: 'sine' }); s.noise({ dur: .4, gain: .3, f0: 3500, f1: 200, q: .6, type: 'lowpass' });
    s.tone({ f0: 900, f1: 200, dur: .25, gain: .1, type: 'sawtooth', lp: 1800 }); s.noise({ dur: .12, gain: .12, f0: 6000, f1: 3000, q: 1.2 });
  });
  A.onEvent('tornado_start', (ev, s) => { s.noise({ dur: 1.4, gain: .22, f0: 200, f1: 1400, q: .8 }); s.tone({ f0: 50, f1: 110, dur: 1.4, gain: .25 }); });
  A.onEvent('tornado_end', (ev, s) => { s.noise({ dur: .8, gain: .3, f0: 2200, f1: 150, q: .6 }); s.tone({ f0: 120, f1: 30, dur: .8, gain: .5 }); });
  A.onEvent('taunt', (ev, s, m) => {                                // a deer bleats, Black grumbles
    if (ev.character !== 'black_llama') return;
    s.tone({ f0: 420, f1: 330, dur: .35, gain: .08, type: 'sawtooth', lp: 1500, delay: .4 }); s.tone({ f0: 100, f1: 70, dur: .6, gain: .12, type: 'square', lp: 500, delay: 1.3 });
  });
})();
