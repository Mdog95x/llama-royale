/* ==== characters/orange_llama/audio.js — Orange Llama's sound cues + voice lines (BROWSER) ====
   Named cues (from the character config): orange_crack, orange_stumble, orange_throw, orange_ult.
   THE CHUCKLE is the signature sound: a synthesised "heh-heh-heh" (6 pitch/rhythm variations, longer + wheezier when more Buzz,
   "uncontrollable" at level 3) with per-owner and global cooldowns. Summoned variants chuckle independently as a quiet chorus
   (at most 3 at once). Also: can opening, glugging, can crush, bouncing cans, foam bursts, mug shatter, portal hum / crackle / collapse.
   Voice lines: speechSynthesis (may be missing/blocked -> wrapped), randomised, with a global cooldown, a per-line cooldown,
   no immediate repeats and per-trigger probabilities; gated by the "voice" setting; each line is also shown as a caption.
   Audio is UNVERIFIED by execution (no audio device in the build environment). Nothing here is gas/digestive related. */
(function () {
  const LR = globalThis.LR, A = LR.audio, ID = 'orange_llama';
  const isOrange = (m, id) => { const f = m && m.fighters && m.fighters[id]; return !!f && f.character === ID; };
  const now = () => (globalThis.performance ? globalThis.performance.now() : Date.now());

  /* ---- the chuckle: n short voiced bursts with a falling pitch contour; v (0..5) picks the rhythm/pitch; lvl (0..3) the intensity ---- */
  const CH = { last: -1e9, perOwner: {}, chorus: [] };
  function chuckleSfx(s, v, lvl, gain, pitchMul) {
    const n = 3 + (v % 3) + (lvl >= 2 ? 1 : 0) + (lvl >= 3 ? 2 : 0), base = (118 + (v * 13) % 40) * (pitchMul || 1), gap = .095 - lvl * .008 + (v % 2) * .012;
    for (let i = 0; i < n; i++) {
      const d = i * gap, f0 = base * (1.28 - i * .035), f1 = f0 * .8;
      s.tone({ f0, f1, dur: .075, gain: gain * (1 - i * .06), type: 'sawtooth', lp: 900 + lvl * 160, delay: d });
      s.noise({ dur: .05, gain: gain * .35, f0: 1500, f1: 700, q: 2.2, delay: d });                // breathy "h"
    }
    if (lvl >= 3) s.tone({ f0: base * 2.2, f1: base * 1.6, dur: .35, gain: gain * .35, type: 'triangle', lp: 1500, delay: n * gap });   // wheeze
  }
  A.onEvent('chuckle', (ev, s, m) => {
    const t = now(); if (t - CH.last < 120 || t - (CH.perOwner[ev.id] || -1e9) < 260) return;
    CH.last = t; CH.perOwner[ev.id] = t;
    chuckleSfx(s, ev.v, ev.lvl, .11 + ev.lvl * .015, 1);
    if (ev.why === 'combo' || ev.why === 'ko' || (ev.lvl >= 3 && ev.why !== 'idle')) say('crazy', .18);
    else if (ev.why === 'idle' && ev.lvl === 0) say('hehe', .1);
  });
  A.onEvent('variant_chuckle', (ev, s) => {
    const t = now(); CH.chorus = CH.chorus.filter(x => t - x < 500);
    if (CH.chorus.length >= 3) return; CH.chorus.push(t);
    chuckleSfx(s, (ev.v * 5 + 2) % 6, 1, .045, .85 + (ev.v % 5) * .07);                           // each one slightly different: a chorus
  });

  const foam = (s, g) => { s.noise({ dur: .22, gain: g, f0: 5000, f1: 2000, q: .8, type: 'highpass' }); s.tone({ f0: 500, f1: 250, dur: .1, gain: g * .6, type: 'sine' }); };
  const tink = (s, g, f) => { s.tone({ f0: f || 2600, f1: (f || 2600) * .7, dur: .09, gain: g, type: 'square', lp: 4200 }); s.noise({ dur: .05, gain: g * .5, f0: 6000, f1: 3000, q: 1.6 }); };
  const crack = s => { s.noise({ dur: .05, gain: .16, f0: 6500, f1: 3000, q: 1.4 }); s.tone({ f0: 1800, f1: 900, dur: .07, gain: .1, type: 'square', lp: 3500 }); s.noise({ dur: .45, gain: .08, f0: 7000, f1: 4500, q: .6, type: 'highpass', delay: .06 }); };   // pop + fizz
  const glug = (s, d) => { for (let i = 0; i < 5; i++) s.tone({ f0: 260 + (i % 2) * 90, f1: 150, dur: .08, gain: .08, type: 'sine', delay: d + i * .1 }); };

  A.cues.register('orange_crack', (ev, s) => { crack(s); });
  A.cues.register('orange_stumble', (ev, s) => { s.noise({ dur: .22, gain: .1, f0: 500, f1: 2000, q: 1 }); s.tone({ f0: 300, f1: 140, dur: .25, gain: .12, type: 'triangle' }); s.tone({ f0: 180, f1: 70, dur: .2, gain: .22, type: 'sawtooth', lp: 1000, delay: .18 }); });
  A.cues.register('orange_throw', (ev, s) => { s.noise({ dur: .12, gain: .08, f0: 1000, f1: 2600, q: 1 }); tink(s, .06, 2200); });
  A.cues.register('orange_ult', (ev, s) => {
    crack(s); glug(s, .35);
    s.tone({ f0: 70, f1: 260, dur: 1.5, gain: .16, type: 'sawtooth', lp: 900, delay: .5 }); s.noise({ dur: 1.1, gain: .1, f0: 400, f1: 4000, q: .8, delay: 1.0 });
    chuckleSfx(s, 4, 3, .12, 1);
  });

  A.onEvent('beer_crack', (ev, s) => { crack(s); });
  A.onEvent('gulp', (ev, s) => { glug(s, 0); });
  A.onEvent('can_crush', (ev, s) => { s.noise({ dur: .12, gain: .22, f0: 3000, f1: 700, q: .7 }); s.tone({ f0: 900, f1: 200, dur: .12, gain: .14, type: 'square', lp: 2500 }); });
  A.onEvent('can_throw', (ev, s, m) => { if (ev.i === 0 || ev.i % 2 === 0) { s.noise({ dur: .08, gain: .06, f0: 1400, f1: 3000, q: 1 }); } });
  A.onEvent('can_bounce', (ev, s) => { tink(s, .05 + .02 * Math.random(), 1800 + ev.n * 300 + Math.random() * 400); });
  A.onEvent('foam_burst', (ev, s) => { foam(s, .09); });
  A.onEvent('hit', (ev, s, m) => {
    if (ev.fx === 'brawl') { s.tone({ f0: 210, f1: 90, dur: .08, gain: .18, type: 'square', lp: 1300 }); s.noise({ dur: .05, gain: .1, f0: 2500, f1: 900, q: 1 }); }
    else if (ev.fx === 'brawl3') { s.tone({ f0: 160, f1: 55, dur: .16, gain: .3, type: 'square', lp: 1100 }); s.noise({ dur: .09, gain: .16, f0: 3000, f1: 700, q: 1 }); }
    else if (ev.fx === 'mug') { s.tone({ f0: 130, f1: 45, dur: .2, gain: .4 }); for (let i = 0; i < 6; i++) tink(s, .09, 2000 + i * 330 + Math.random() * 300); foam(s, .14); }   // the mug shatters
    else if (ev.fx === 'shoulder') { s.tone({ f0: 140, f1: 55, dur: .2, gain: .35 }); s.noise({ dur: .12, gain: .15, f0: 1800, f1: 400, q: .8 }); }
    else if (ev.fx === 'beer_can') { foam(s, .08); tink(s, .06, 1500); }
    else if (typeof ev.fx === 'string' && ev.fx.indexOf('v_') === 0) { s.tone({ f0: 240, f1: 110, dur: .07, gain: .08, type: 'square', lp: 1400 }); }
    if (ev.braced) { s.tone({ f0: 420, f1: 300, dur: .2, gain: .14, type: 'triangle' }); s.noise({ dur: .08, gain: .08, f0: 800, f1: 400, q: 1 }); }
  });
  A.onEvent('drink_done', (ev, s) => { s.tone({ f0: 200, f1: 120, dur: .18, gain: .1, type: 'triangle' }); });         // "ahhh"
  A.onEvent('buzz_level', (ev, s) => { if (ev.up) { s.tone({ f0: 330 + ev.level * 90, f1: 660 + ev.level * 140, dur: .3, gain: .08, type: 'sine' }); s.tone({ f0: 500 + ev.level * 90, f1: 900 + ev.level * 140, dur: .25, gain: .06, type: 'triangle', delay: .08 }); } });
  A.onEvent('stumble', (ev, s) => { s.noise({ dur: .15, gain: .07, f0: 500, f1: 1500, q: 1 }); });

  /* ---- the Dannyverse ---- */
  A.onEvent('portal_open', (ev, s) => {
    s.tone({ f0: 40, f1: 200, dur: 1.0, gain: .4, type: 'sawtooth', lp: 700 }); s.noise({ dur: 1.0, gain: .22, f0: 300, f1: 5000, q: .7 });
    for (let i = 0; i < 6; i++) s.tone({ f0: 900 + i * 120, f1: 300, dur: .1, gain: .05, type: 'square', lp: 3000, delay: .1 + i * .13 });          // electrical crackle
  });
  A.onEvent('variant_in', (ev, s) => { s.tone({ f0: 300, f1: 900, dur: .14, gain: .05, type: 'sine' }); s.noise({ dur: .1, gain: .04, f0: 2500, f1: 6000, q: 1 }); });
  A.onEvent('variant_out', (ev, s) => { s.tone({ f0: 900, f1: 250, dur: .14, gain: .045, type: 'sine' }); });
  A.onEvent('variant_wind', (ev, s) => { s.tone({ f0: 600, f1: 800, dur: .08, gain: .03, type: 'triangle' }); });
  A.onEvent('variant_atk', (ev, s) => {
    if (ev.b === 'melee' || ev.b === 'slam') { s.tone({ f0: 150, f1: 60, dur: .16, gain: .13 }); s.noise({ dur: .08, gain: .08, f0: 2000, f1: 500, q: 1 }); }
    else if (ev.b === 'cone') s.noise({ dur: .25, gain: .06, f0: 3000, f1: 5000, q: .6, type: 'highpass' });
    else if (ev.b === 'proj') s.noise({ dur: .08, gain: .05, f0: 1200, f1: 2600, q: 1 });
    else if (ev.b === 'pull') s.tone({ f0: 800, f1: 300, dur: .12, gain: .05, type: 'triangle' });
    else s.noise({ dur: .14, gain: .06, f0: 700, f1: 2200, q: 1 });
  });
  A.onEvent('portal_close', (ev, s) => { s.tone({ f0: 240, f1: 35, dur: 1.0, gain: .42, type: 'sawtooth', lp: 800 }); s.noise({ dur: .8, gain: .2, f0: 5000, f1: 200, q: .6 }); });
  A.onEvent('dannyverse_end', (ev, s) => { crack(s); });

  /* ---- voice ---- */
  const LINES = {
    hehe: 'Hehehehe.', hold: 'Hold my beer.', one: 'One more.', hilarious: "That's hilarious.", good: "I'm good, I'm good.", watch: 'Watch this.', invited: 'Who invited all these guys?',
    more: "Oh, there's more of me!", boys: 'The boys are here!', cheers: 'Cheers!', notdrunk: "I'm not even that drunk.", another: 'Anyone got another beer?', crazy: "Hehehe, that's crazy."
  };
  const V = { last: -1e9, lastKey: null, per: {} };
  function say(key, prob, force) {
    try {
      if (LR.settings && LR.settings.voice === false) return;
      const t = now();
      if (!force && (t - V.last < 3200 || t - (V.per[key] || -1e9) < 14000 || V.lastKey === key)) return;
      if (!force && Math.random() > (prob == null ? 1 : prob)) return;
      V.last = t; V.per[key] = t; V.lastKey = key;
      const text = LINES[key];
      if (LR.ui && LR.ui.say) LR.ui.say(text, '#ffb347', 1700);
      const SS = globalThis.speechSynthesis;
      if (SS && globalThis.SpeechSynthesisUtterance) {
        const u = new globalThis.SpeechSynthesisUtterance(text);
        u.rate = .95 + Math.random() * .12; u.pitch = .6 + Math.random() * .25; u.volume = Math.min(1, (LR.settings ? LR.settings.volume : .6) * 1.2);
        SS.cancel(); SS.speak(u);
      }
    } catch (e) { /* speech or captions unavailable */ }
  }
  A.onEvent('cutscene_start', (ev) => { if (ev.character === ID) say('hold', 1, true); });
  A.onEvent('portal_open', (ev, s, m) => { if (isOrange(m, ev.owner)) setTimeout(() => say(Math.random() < .5 ? 'more' : 'boys', 1, true), 700); });
  A.onEvent('variant_in', (ev, s, m) => { if (ev.v === 5 && isOrange(m, ev.owner)) say('invited', .5); });
  A.onEvent('dannyverse_end', (ev, s, m) => { if (isOrange(m, ev.owner)) say('cheers', 1, true); });
  A.onEvent('drink_done', (ev, s, m) => { if (isOrange(m, ev.id)) say(Math.random() < .5 ? 'one' : 'good', .4); });
  A.onEvent('ability', (ev, s, m) => { if (ev.character === ID && ev.slot === 'ranged') say('watch', .3); });
  A.onEvent('buzz_level', (ev, s, m) => { if (ev.up && ev.level === 3 && isOrange(m, ev.id)) say('notdrunk', .8); });
  A.onEvent('ko', (ev, s, m) => { if (ev.by != null && ev.by !== ev.id && isOrange(m, ev.by)) say('hilarious', .7); });
  A.onEvent('eliminated', (ev, s, m) => { if (isOrange(m, ev.id)) say('another', 1, true); });
  A.onEvent('taunt', (ev, s) => { if (ev.character === ID) { say('cheers', 1, true); chuckleSfx(s, 2, 1, .1, 1); } });
})();
