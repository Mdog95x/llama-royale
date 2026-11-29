/* ==== characters/blue_llama/audio.js — Blue Llama's sound cues + voice lines (BROWSER) ====
   Named cues (from the character config): blue_throw, blue_tackle, blue_ult.
   Event listeners (all filtered to Blue): spawn siren, baton cracks, bean splats/booms, cannon thumps, falling-can whistles,
   perfect-block clang, exposure slide-whistle.
   Voice lines: speechSynthesis (may be missing/blocked -> wrapped), randomised, with a global cooldown, a per-line cooldown,
   no immediate repeats and per-trigger probabilities; gated by the "voice" setting; each line is also shown as a caption.
   Audio is UNVERIFIED by execution (no audio device in the build environment). Nothing here is gas/digestive related. */
(function () {
  const LR = globalThis.LR, A = LR.audio, BLUE = 'blue_llama';
  const siren = (s, delay, n) => { for (let i = 0; i < (n || 2); i++) { s.tone({ f0: 620, f1: 960, dur: .22, gain: .1, type: 'sawtooth', lp: 2200, delay: delay + i * .44 }); s.tone({ f0: 960, f1: 620, dur: .22, gain: .1, type: 'sawtooth', lp: 2200, delay: delay + i * .44 + .22 }); } };
  const splat = (s, g) => { s.noise({ dur: .22, gain: g, f0: 900, f1: 250, q: .6, type: 'lowpass' }); s.tone({ f0: 240, f1: 90, dur: .18, gain: g * .9, type: 'sine' }); s.noise({ dur: .08, gain: g * .5, f0: 3200, f1: 1500, q: 1 }); };
  const isBlue = (m, id) => { const f = m && m.fighters && m.fighters[id]; return !!f && f.character === BLUE; };

  A.cues.register('blue_throw', (ev, s) => { s.tone({ f0: 500, f1: 260, dur: .14, gain: .12, type: 'triangle' }); s.noise({ dur: .12, gain: .08, f0: 1200, f1: 2800, q: 1 }); });
  A.cues.register('blue_tackle', (ev, s) => { s.noise({ dur: .3, gain: .18, f0: 500, f1: 2400, q: .9 }); s.tone({ f0: 260, f1: 80, dur: .3, gain: .25, type: 'sawtooth', lp: 1200 }); });
  A.cues.register('blue_ult', (ev, s) => { siren(s, 0, 4); s.tone({ f0: 70, f1: 200, dur: 1.6, gain: .14, type: 'sawtooth', lp: 800 }); s.noise({ dur: 1.2, gain: .1, f0: 300, f1: 1600, q: .8, delay: 1.4 }); });

  /* ---- voice ---- */
  const LINES = { arrest: "You're under arrest!", stop: 'Stop resisting!', pants: 'Where are my pants?', misd: "That's a misdemeanor.", beans: 'Nobody touches my beans.', cause: "I've got probable cause.", time: "It's bean time!", right: 'You have the right to remain beaned.' };
  const V = { last: -1e9, lastKey: null, per: {}, now: () => (globalThis.performance ? globalThis.performance.now() : Date.now()) };
  function say(key, prob, force) {
    try {
      if (LR.settings && LR.settings.voice === false) return;
      const t = V.now();
      if (!force && (t - V.last < 3500 || t - (V.per[key] || -1e9) < 20000 || V.lastKey === key)) return;
      if (!force && Math.random() > (prob == null ? 1 : prob)) return;
      V.last = t; V.per[key] = t; V.lastKey = key;
      const text = LINES[key];
      if (LR.ui && LR.ui.say) LR.ui.say(text, '#7fb8ff', 1700);
      const SS = globalThis.speechSynthesis;
      if (SS && globalThis.SpeechSynthesisUtterance) {
        const u = new globalThis.SpeechSynthesisUtterance(text);
        u.rate = 1.05 + Math.random() * .1; u.pitch = .8 + Math.random() * .2; u.volume = Math.min(1, (LR.settings ? LR.settings.volume : .6) * 1.2);
        SS.cancel(); SS.speak(u);
      }
    } catch (e) { /* speech or captions unavailable */ }
  }
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  /* ---- spawn / respawn: short siren ---- */
  const spawnSiren = (ev, s, m) => { if (isBlue(m, ev.id)) siren(s, 0, 1); };
  A.onEvent('spawn', (ev, s) => { if (ev.character === BLUE) siren(s, 0, 1); });
  A.onEvent('respawn', spawnSiren);

  A.onEvent('attack_start', (ev, s, m) => {
    if (!isBlue(m, ev.id)) return;
    s.noise({ dur: .1, gain: .09, f0: 2200, f1: 800, q: 1.6 }); s.tone({ f0: 900, f1: 500, dur: .08, gain: .04, type: 'sine' });
  });
  A.onEvent('hit', (ev, s, m) => {
    if (ev.fx === 'baton') { s.tone({ f0: 320, f1: 160, dur: .08, gain: .16, type: 'square', lp: 1500 }); s.noise({ dur: .05, gain: .1, f0: 3000, f1: 1500, q: 1.2 }); }
    else if (ev.fx === 'baton_heavy') { s.tone({ f0: 220, f1: 90, dur: .14, gain: .26, type: 'square', lp: 1300 }); s.noise({ dur: .08, gain: .15, f0: 3500, f1: 1200, q: 1 }); }
    else if (ev.fx === 'tackle') { s.tone({ f0: 140, f1: 55, dur: .2, gain: .35 }); s.noise({ dur: .12, gain: .15, f0: 1800, f1: 400, q: .8 }); }
    else if (ev.fx === 'bean' || ev.fx === 'bean_big') splat(s, ev.fx === 'bean_big' ? .24 : .15);
    if (ev.attacker != null && isBlue(m, ev.attacker) && ev.fx === 'baton_heavy' && ev.launched) say('arrest', .35);
  });
  A.onEvent('explosion', (ev, s) => {
    if (typeof ev.fx !== 'string' || ev.fx.indexOf('bean') !== 0) return;
    if (ev.fx === 'bean_finale') { s.tone({ f0: 120, f1: 30, dur: .9, gain: .6 }); s.noise({ dur: .8, gain: .35, f0: 3000, f1: 150, q: .6, type: 'lowpass' }); splat(s, .3); }
    else { s.tone({ f0: 150, f1: 50, dur: .35, gain: .35 }); splat(s, .22); s.noise({ dur: .2, gain: .12, f0: 4500, f1: 1500, q: 1 }); }
  });
  A.onEvent('cannon_fire', (ev, s) => { s.tone({ f0: 110, f1: 45, dur: .22, gain: .3 }); s.noise({ dur: .14, gain: .14, f0: 2600, f1: 600, q: .9 }); });
  A.onEvent('can_drop', (ev, s) => { s.tone({ f0: 1500, f1: 300, dur: .9, gain: .05, type: 'sine', delay: .1 }); });
  A.onEvent('cannon_up', (ev, s) => { s.tone({ f0: 60, f1: 30, dur: .6, gain: .5 }); s.noise({ dur: .6, gain: .25, f0: 800, f1: 150, q: .5, type: 'lowpass' }); });
  A.onEvent('cannon_warn', (ev, s) => { siren(s, 0, 2); });
  A.onEvent('tackle', (ev, s) => { s.noise({ dur: .18, gain: .1, f0: 600, f1: 2000, q: 1 }); });
  A.onEvent('exposure_on', (ev, s, m) => {
    s.tone({ f0: 1400, f1: 300, dur: .5, gain: .1, type: 'sine' }); s.tone({ f0: 500, f1: 900, dur: .2, gain: .08, type: 'square', lp: 1800, delay: .5 });
    if (isBlue(m, ev.id)) say('pants', .8);
  });
  A.onEvent('shield_hit', (ev, s, m) => {
    if (!isBlue(m, ev.target)) return;
    s.tone({ f0: 700, f1: 600, dur: .3, gain: ev.perfect ? .22 : .12, type: 'square', lp: 2600 }); s.noise({ dur: .05, gain: .1, f0: 5000, f1: 2500, q: 1.5 });
    if (ev.perfect) say('cause', .8);
  });
  A.onEvent('grab_start', (ev, s, m) => { if (ev.heavy && isBlue(m, ev.id)) say('stop', .6); });
  A.onEvent('throw', (ev, s, m) => { if (isBlue(m, ev.id)) say('right', .6); });
  A.onEvent('ko', (ev, s, m) => { if (ev.by != null && ev.by !== ev.id && isBlue(m, ev.by)) say('misd', .8); });
  A.onEvent('ability', (ev, s, m) => {
    if (ev.character !== BLUE) return;
    if (ev.slot === 'ranged') say(Math.random() < .5 ? 'beans' : 'time', .35);
  });
  A.onEvent('cutscene_start', (ev) => { if (ev.character === BLUE) say('time', 1, true); });
})();
