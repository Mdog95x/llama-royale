/* ==== characters/green_llama/audio.js — Green Llama's sound cues, voice lines, the SUSTAINED fart and the ultimate-music control (BROWSER) ====
   Named cues (from the character config): green_ult (cutscene start: the arena falls quiet).
   Everything else reacts to simulation events: punches, the breakdown, the beer, Crop Duster toots, propulsion, the Gas Counter, Rage level-ups,
   and the whole Goy Blast (hush, the squeak, the warning beeps, the explosion).
   THE SUSTAINED FART: ONE continuous synthesised sound (a raspy low oscillator + filtered noise with a flutter) that starts on `goy_start`,
   is steered by the stream events (pitch, flutter, loudness follow the three phases) and ends on `goy_end`, the owner's KO / elimination, the match
   ending, or if the events stop arriving. It runs on its OWN gain (not the ducked effects bus), scaled by the master volume, so it stays audible over
   the metal; it is muted while the game is paused. Never a series of short sounds.
   MUSIC: `ult_music on:true` starts the "green_ult" slot (a licensed recording if one was supplied, else the original synth placeholder); `ult_music on:false`,
   the owner's KO / elimination, or the match ending stops it and restores the normal audio. `goy_hush` drops the normal audio to near silence first.
   VOICE: speechSynthesis (may be missing / blocked -> wrapped). Normal lines are laid-back, Rage lines are fast and loud. THE ULTIMATE LINE ("GOY BLAST!") plays on EVERY activation.
   Audio is UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR, A = LR.audio, ID = 'green_llama';
  const now = () => (globalThis.performance ? globalThis.performance.now() : Date.now());
  ['left_punch', 'right_punch', 'spin_kick', 'green_finisher', 'crop_duster', 'emergency_beer', 'fart_propulsion', 'gas_counter'].forEach(id => { A.tables.QUIET[id] = true; });
  const swish = (s, g, f0, f1) => s.noise({ dur: .12, gain: g, f0: f0 || 2800, f1: f1 || 900, q: .6 });
  const toot = (s, g, f, d) => { s.tone({ f0: f || 120, f1: (f || 120) * .7, dur: d || .18, gain: g, type: 'sawtooth', lp: 500 }); s.noise({ dur: (d || .18), gain: g * .6, f0: 400, f1: 200, q: .8 }); };
  const ctxOf = () => (A.buses && A.buses.ctx) || null, volume = () => (LR.settings && LR.settings.volume != null ? LR.settings.volume : .6);

  A.cues.register('green_ult', (ev, s) => { s.noise({ dur: .6, gain: .04, f0: 500, f1: 150, q: .6 }); s.tone({ f0: 90, f1: 55, dur: .6, gain: .12, type: 'triangle' }); });

  A.onEvent('hit', (ev, s) => {
    switch (ev.fx) {
      case 'green_1': case 'green_2': s.tone({ f0: 340, f1: 150, dur: .06, gain: .1, type: 'triangle' }); s.noise({ dur: .04, gain: .06, f0: 3000, f1: 1500, q: .8 }); break;
      case 'green_3': s.tone({ f0: 200, f1: 80, dur: .12, gain: .2 }); s.noise({ dur: .08, gain: .1, f0: 2500, f1: 800, q: .8 }); break;
      case 'green_4': s.tone({ f0: 150, f1: 50, dur: .22, gain: .34 }); s.noise({ dur: .14, gain: .16, f0: 2200, f1: 500, q: .8 }); break;
      case 'breakdown': s.tone({ f0: 110, f1: 38, dur: .35, gain: .42 }); s.noise({ dur: .22, gain: .2, f0: 2000, f1: 300, q: .7 }); break;
      case 'rush': s.tone({ f0: 190, f1: 70, dur: .12, gain: .2 }); break;
      case 'gas': s.noise({ dur: .08, gain: .04, f0: 500, f1: 250, q: 1 }); break;
      case 'can': s.tone({ f0: 900, f1: 500, dur: .06, gain: .1, type: 'square', lp: 2400 }); break;
      case 'propulsion': s.tone({ f0: 130, f1: 60, dur: .18, gain: .25 }); break;
      case 'counter': s.tone({ f0: 90, f1: 40, dur: .3, gain: .4 }); s.noise({ dur: .25, gain: .2, f0: 800, f1: 200, q: .6 }); break;
    }
  });
  A.onEvent('breakdown_windup', (ev, s) => { s.tone({ f0: 180, f1: 420, dur: Math.min(.5, ev.frames / 60), gain: .1, type: 'sawtooth', lp: 900 }); });
  A.onEvent('breakdown_wave', (ev, s) => { s.tone({ f0: 70, f1: 30, dur: .5, gain: .4 + .15 * Math.min(1, (ev.rage || 0) / 100) }); s.noise({ dur: .3, gain: .2, f0: 2600, f1: 300, q: .6 }); });
  A.onEvent('beer_open', (ev, s) => { s.noise({ dur: .08, gain: .1, f0: 5000, f1: 3000, q: 2 }); s.tone({ f0: 1900, f1: 1400, dur: .05, gain: .06, type: 'square', lp: 4000, delay: .05 }); });
  A.onEvent('beer_drunk', (ev, s) => { for (let i = 0; i < 6; i++) s.tone({ f0: 210 + (i % 3) * 50, f1: 130, dur: .06, gain: .05, type: 'sine', delay: i * .05 }); s.tone({ f0: 140, f1: 90, dur: .25, gain: .1, type: 'sawtooth', lp: 500, delay: .35 }); });   // glug + "ahh"
  A.onEvent('duster_start', (ev, s) => { toot(s, .14, 130, .3); swish(s, .06); });
  A.onEvent('duster_cloud', (ev, s) => { if (ev.i % 3 === 0) toot(s, .06, 100 + (ev.i % 4) * 14, .12); });
  A.onEvent('prop_start', (ev, s) => { toot(s, .22, 100, .4); s.noise({ dur: .4, gain: .12, f0: 300, f1: 900, q: .6 }); });
  A.onEvent('prop_blast', (ev, s) => { s.tone({ f0: 80, f1: 40, dur: .22, gain: .3 }); });
  A.onEvent('counter_start', (ev, s) => { s.tone({ f0: 260, f1: 180, dur: .12, gain: .06, type: 'triangle' }); });
  A.onEvent('counter_blast', (ev, s) => { toot(s, .3, 90, .35); s.tone({ f0: 100, f1: 36, dur: .4, gain: .4 }); });
  A.onEvent('counter_fizzle', (ev, s) => { s.tone({ f0: 620, f1: 360, dur: .14, gain: .06, type: 'sawtooth', lp: 1200 }); });    // pffft: small and disappointing
  A.onEvent('toot', (ev, s) => { s.tone({ f0: 520, f1: 300, dur: .12, gain: .05, type: 'sawtooth', lp: 1000 }); });
  A.onEvent('rage_level', (ev, s) => { if (ev.up) [200, 260, 330].slice(0, 1 + Math.min(2, ev.level - 1)).forEach((f, i) => s.tone({ f0: f, f1: f * 1.3, dur: .14, gain: .07, type: 'sawtooth', lp: 1500, delay: i * .06 })); });
  A.onEvent('momentum', (ev, s) => { s.tone({ f0: 900, f1: 1300, dur: .05, gain: .03, type: 'sine' }); });

  /* ---- Goy Blast ---- */
  A.onEvent('goy_hush', (ev, s) => { try { A.duck.target = .03; } catch (e) { /* ignore */ } });                         // the arena goes quiet
  A.onEvent('ult_duck', (ev, s) => { try { A.duck.target = .45; } catch (e) { /* ignore */ } });
  A.onEvent('goy_bolt', (ev, s) => { s.noise({ dur: .1, gain: .1, f0: 6000, f1: 1500, q: .6, type: 'highpass' }); s.tone({ f0: 1200, f1: 120, dur: .09, gain: .06, type: 'sawtooth', lp: 3000 }); });
  A.onEvent('goy_squeak', (ev, s) => { s.tone({ f0: 1700, f1: 2300, dur: .09, gain: .1, type: 'sine' }); s.tone({ f0: 2300, f1: 1900, dur: .05, gain: .06, type: 'sine', delay: .09 }); });     // a tiny squeak
  A.onEvent('goy_warn', (ev, s) => { [0, .3, .6, .9].forEach((d, i) => s.tone({ f0: i % 2 ? 660 : 880, f1: i % 2 ? 660 : 880, dur: .14, gain: .14, type: 'square', lp: 2600, delay: d })); });   // a clear audible warning
  A.onEvent('goy_explosion', (ev, s) => { s.tone({ f0: 70, f1: 22, dur: 1.2, gain: .65 }); s.noise({ dur: 1.0, gain: .45, f0: 3000, f1: 60, q: .5, type: 'lowpass' }); s.noise({ dur: .2, gain: .3, f0: 7000, f1: 1200, q: .5, type: 'highpass' }); });
  A.onEvent('beer_celebrate', (ev, s) => { s.noise({ dur: .08, gain: .1, f0: 5000, f1: 3000, q: 2 }); [440, 554, 659].forEach((f, i) => s.tone({ f0: f, f1: f, dur: .18, gain: .06, type: 'square', lp: 2200, delay: .1 + i * .08 })); });

  /* ---- the sustained fart: ONE continuous sound, steered by the stream events ---- */
  const F = { on: false, t: 0, last: 0, nodes: null, owner: null };
  function fartStart(ev) {
    try {
      const ctx = ctxOf(); if (!ctx || F.on) return; if (ctx.state === 'suspended') ctx.resume();
      const out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
      const sat = ctx.createWaveShaper(), curve = new Float32Array(129); for (let i = 0; i < 129; i++) { const x = i / 64 - 1; curve[i] = Math.tanh(x * 2.4); } sat.curve = curve; sat.connect(out);
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), lfo = ctx.createOscillator(), lfoG = ctx.createGain(), body = ctx.createGain(), lp = ctx.createBiquadFilter();
      o1.type = 'sawtooth'; o2.type = 'square'; o1.frequency.value = 92; o2.frequency.value = 46; lfo.type = 'sawtooth'; lfo.frequency.value = 27; lfoG.gain.value = .5; body.gain.value = .5;
      lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 3;
      lfo.connect(lfoG); lfoG.connect(body.gain); o1.connect(body); o2.connect(body); body.connect(lp); lp.connect(sat);                       // flutter: the LFO modulates the body's amplitude
      const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const ns = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain(); ns.buffer = nb; ns.loop = true; nf.type = 'bandpass'; nf.frequency.value = 320; nf.Q.value = 1.2; ng.gain.value = .35; ns.connect(nf); nf.connect(ng); ng.connect(sat);
      const t0 = ctx.currentTime; o1.start(t0); o2.start(t0); lfo.start(t0); ns.start(t0);
      out.gain.setTargetAtTime(.5 * Math.max(0, volume()) * 1.6, t0, .12);
      F.nodes = { ctx, out, o1, o2, lfo, lp, nf, ng, ns }; F.on = true; F.last = now(); F.owner = ev.id;
      F.watch = setInterval(() => { try { if (F.on && !(LR.game && LR.game.paused) && now() - F.last > 1500) fartStop(.15); if (F.nodes) F.nodes.out.gain.setTargetAtTime((LR.game && LR.game.paused) ? 0 : .5 * Math.max(0, volume()) * 1.6, F.nodes.ctx.currentTime, .05); } catch (e) { /* ignore */ } }, 250);
    } catch (e) { F.on = false; if (A.onError) A.onError(e, { type: 'goy_start' }); }
  }
  function fartSteer(ev) {
    if (!F.on || !F.nodes) return; F.last = now();
    try {
      const n = F.nodes, t = n.ctx.currentTime, ph = ev.ph || 0, k = Math.max(0, Math.min(1, ev.k || 0)), base = 84 + ph * 16 + k * 26;
      n.o1.frequency.setTargetAtTime(base + Math.sin(ev.t * .13) * 4, t, .06); n.o2.frequency.setTargetAtTime(base * .5, t, .06);
      n.lfo.frequency.setTargetAtTime(24 + ph * 5 + k * 6, t, .1); n.lp.frequency.setTargetAtTime(420 + ph * 260 + k * 400, t, .1); n.nf.frequency.setTargetAtTime(280 + ph * 180, t, .1);
      n.ng.gain.setTargetAtTime(.28 + ph * .12, t, .1);
    } catch (e) { /* ignore */ }
  }
  function fartStop(fade) {
    const n = F.nodes; F.on = false; F.nodes = null; if (F.watch) { clearInterval(F.watch); F.watch = null; } if (!n) return;
    try { const t = n.ctx.currentTime, f = fade == null ? .25 : fade; n.out.gain.cancelScheduledValues(t); n.out.gain.setTargetAtTime(0, t, Math.max(.01, f / 4));
      setTimeout(() => { try { n.o1.stop(); n.o2.stop(); n.lfo.stop(); n.ns.stop(); n.out.disconnect(); } catch (e) { /* ignore */ } }, f * 1000 + 120); } catch (e) { /* ignore */ }
  }
  A.green = { fartPlaying: () => F.on, fartStop };                                                                      // for tests and the match-over path
  A.onEvent('goy_start', (ev) => { fartStart(ev); });
  A.onEvent('goy_stream', (ev) => { if (!F.on) fartStart(ev); fartSteer(ev); });
  A.onEvent('goy_end', (ev) => { fartStop(ev.ko ? .1 : .35); try { A.duck.target = 1; } catch (e) { /* ignore */ } });

  /* ---- the music slot: start on the sim's say-so; stop on its end, the owner's KO / elimination, or the match ending ---- */
  let owner = null;
  A.onEvent('ult_music', (ev) => {
    try {
      if (!A.ultMusic) return;
      if (ev.on) { owner = ev.owner != null ? ev.owner : ev.id; A.ultMusic.start('green_ult'); }
      else if (owner == null || ev.owner === owner || ev.ko) { owner = null; A.ultMusic.stop(ev.ko ? .15 : .06); }          // a hard cut: the silence after it is the joke
    } catch (e) { if (A.onError) A.onError(e, { type: 'ult_music' }); }
  });
  const stopAll = (fast) => { try { if (A.ultMusic) A.ultMusic.stop(fast ? .1 : .25); fartStop(.1); A.duck.target = 1; } catch (e) { /* ignore */ } };
  A.onEvent('eliminated', (ev) => { if (owner != null && ev.id === owner) { owner = null; stopAll(true); } else if (F.owner === ev.id) stopAll(true); });
  A.onEvent('ko', (ev) => { if (owner != null && ev.id === owner) { owner = null; stopAll(true); } else if (F.on && F.owner === ev.id) stopAll(true); });
  A.onEvent('match_over', () => { owner = null; stopAll(false); });

  /* ---- voice ---- */
  const V = { last: -1e9, lastKey: null, per: {}, ultUntil: 0 };
  const caption = (text, ms, col) => { try { if (LR.ui && LR.ui.say) LR.ui.say(text, col || '#7aff8a', ms); } catch (e) { /* captions unavailable */ } };
  function speak(text, o) {
    const SS = globalThis.speechSynthesis; if (!SS || !globalThis.SpeechSynthesisUtterance) return false;
    try { const u = new globalThis.SpeechSynthesisUtterance(text); u.rate = o.rate; u.pitch = o.pitch; u.volume = Math.max(0, Math.min(1, o.volume)); if (o.cancel) SS.cancel(); SS.speak(u); return true; } catch (e) { return false; }
  }
  A.onEvent('green_line', (ev) => {
    try {
      if (LR.settings && LR.settings.voice === false) return;
      const t = now(), rage = ev.group === 'rage', ult = ev.group === 'ult';
      if (!ult && (t - V.last < 3000 || t < V.ultUntil || t - (V.per[ev.line] || -1e9) < 20000 || V.lastKey === ev.line)) return;
      V.last = t; V.per[ev.line] = t; V.lastKey = ev.line; caption(ev.text, ult ? 2200 : 1800, rage ? '#ff8a4a' : '#7aff8a');
      speak(ev.text, rage || ult ? { rate: 1.2, pitch: .8 + Math.random() * .25, volume: Math.min(1, volume() * 1.3), cancel: false } : { rate: .88, pitch: .7 + Math.random() * .1, volume: Math.min(1, volume() * 1.0), cancel: false });   // laid-back vs fast
    } catch (e) { /* speech unavailable */ }
  });
  A.onEvent('ult_line', (ev, s) => {                                                                          // THE ULTIMATE LINE: every activation, loud
    if (ev.id !== 'goy_blast') return;
    try {
      const text = ev.text || LR.characters.get(ID).ultimate.line, vol = volume();
      V.last = now(); V.lastKey = 'ult'; V.ultUntil = now() + 2400; caption(text, 2600, '#b6ff4a');
      if (vol <= 0) return;
      const ok = speak(text, { rate: 1.05, pitch: .6, volume: Math.min(1, .7 + vol * 1.2), cancel: true });
      if (!ok) { [[150, 900, .13], [170, 1100, .13], [140, 800, .2]].reduce((d, [f, lp, dur]) => { s.tone({ f0: f * 1.2, f1: f, dur, gain: .2, type: 'sawtooth', lp, delay: d }); return d + dur + .05; }, 0); }
    } catch (e) { /* never let audio break the game */ }
  });
})();
