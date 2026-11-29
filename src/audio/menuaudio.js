/* ==== audio/menuaudio.js — menu soundtrack, startup cues and interface sounds (BROWSER; synthesised, original, no audio files) ====
   LR.audio.menu.start() / .stop(fade) / .tick(state)   ONE continuous rock loop (E minor, 138 bpm: drums, bass, palm-muted rhythm guitar,
                                                        lead theme with a country-rock bend) shared by every menu screen — navigating never restarts it.
                                                        `intense` states (character select, lobby, results) add the lead + open hats instead of restarting.
   Interface cues are added to LR.audio.hudCues so they use the Interface volume. Ids are listed in LR.menuConfig.sounds.
   Unreal: one MetaSound per cue; the theme becomes a Quartz-clocked music cue with a stinger layer. Browsers stay silent until the first input. */
(function () {
  const LR = globalThis.LR; LR.audio = LR.audio || {};
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  Object.assign(LR.audio.hudCues, {
    ui_back: (s, v) => { s.tone({ f0: 520, f1: 380, dur: .08, gain: .07 * v, type: 'sine' }); },
    ui_error: (s, v) => { s.tone({ f0: 180, f1: 150, dur: .14, gain: .1 * v, type: 'square', lp: 900 }); s.tone({ f0: 150, f1: 130, dur: .16, gain: .1 * v, type: 'square', lp: 900, delay: .12 }); },
    ui_ready: (s, v) => { s.tone({ f0: 660, f1: 660, dur: .09, gain: .09 * v, type: 'triangle' }); s.tone({ f0: 990, f1: 990, dur: .16, gain: .09 * v, type: 'triangle', delay: .08 }); },
    ui_char: (s, v) => { s.tone({ f0: 330, f1: 660, dur: .12, gain: .09 * v, type: 'sawtooth', lp: 2400 }); s.noise({ dur: .1, gain: .04 * v, f0: 1200, f1: 3000, q: .8 }); },
    ui_launch: (s, v) => { s.tone({ f0: 164, f1: 164, dur: .5, gain: .14 * v, type: 'sawtooth', lp: 1800 }); s.tone({ f0: 247, f1: 247, dur: .5, gain: .1 * v, type: 'sawtooth', lp: 2200 }); s.noise({ dur: .35, gain: .09 * v, f0: 400, f1: 4000, q: .6 }); },
    ui_load_done: (s, v) => { s.tone({ f0: 784, f1: 784, dur: .1, gain: .08 * v, type: 'sine' }); s.tone({ f0: 1175, f1: 1175, dur: .2, gain: .08 * v, type: 'sine', delay: .09 }); },
    ui_victory: (s, v) => { [0, 4, 7, 12].forEach((n, i) => s.tone({ f0: hz(64 + n), f1: hz(64 + n), dur: i === 3 ? .7 : .16, gain: .13 * v, type: 'sawtooth', lp: 2600, delay: i * .13 })); s.noise({ dur: .5, gain: .07 * v, f0: 2000, f1: 6000, q: .5, delay: .39 }); },
    ui_game: (s, v) => { s.tone({ f0: 110, f1: 55, dur: .7, gain: .2 * v, type: 'sawtooth', lp: 700 }); s.noise({ dur: .5, gain: .12 * v, f0: 300, f1: 2400, q: .5 }); },
    /* startup: parent = calm, low, corporate swell; studio = brighter, faster, metallic hit; intro = wind bed, rumble, then the title impact chord */
    ui_logo_parent: (s, v) => { s.tone({ f0: 98, f1: 98, dur: 1.7, gain: .1 * v, type: 'sine' }); s.tone({ f0: 147, f1: 147, dur: 1.6, gain: .07 * v, type: 'sine', delay: .12 }); s.tone({ f0: 392, f1: 392, dur: 1.2, gain: .04 * v, type: 'triangle', delay: .35 }); },
    ui_logo_studio: (s, v) => { s.noise({ dur: .25, gain: .1 * v, f0: 3000, f1: 800, q: .7 }); [0, 7, 12, 19].forEach((n, i) => s.tone({ f0: hz(52 + n), f1: hz(52 + n), dur: 1.1 - i * .12, gain: .09 * v, type: 'sawtooth', lp: 2800, delay: i * .07 })); s.tone({ f0: 1318, f1: 1318, dur: .5, gain: .05 * v, type: 'sine', delay: .3 }); },
    ui_intro_calm: (s, v) => { s.noise({ dur: 1.5, gain: .04 * v, f0: 500, f1: 900, q: .4 }); s.tone({ f0: 196, f1: 196, dur: 1.4, gain: .05 * v, type: 'triangle' }); s.tone({ f0: 294, f1: 294, dur: 1.2, gain: .04 * v, type: 'triangle', delay: .3 }); },
    ui_intro_chaos: (s, v) => { s.noise({ dur: .6, gain: .16 * v, f0: 150, f1: 1800, q: .5 }); s.tone({ f0: 70, f1: 40, dur: .8, gain: .2 * v, type: 'sawtooth', lp: 500 }); for (let i = 0; i < 6; i++) s.tone({ f0: hz(40 + i * 2), f1: hz(41 + i * 2), dur: .2, gain: .1 * v, type: 'sawtooth', lp: 2000, delay: .25 + i * .2 }); s.noise({ dur: .4, gain: .12 * v, f0: 200, f1: 2600, q: .5, delay: .8 }); },
    ui_title_impact: (s, v) => { [40, 47, 52, 56, 59].forEach(n => s.tone({ f0: hz(n), f1: hz(n), dur: 1.3, gain: .11 * v, type: 'sawtooth', lp: 3200 })); s.noise({ dur: .7, gain: .16 * v, f0: 6000, f1: 400, q: .4 }); s.tone({ f0: 60, f1: 35, dur: .9, gain: .24 * v, type: 'sine' }); }
  });

  /* ---- the theme: 4 bars of E5 | C5 | G5 | D5, sixteenth-note grid ---- */
  const ROOTS = [40, 36, 43, 38], LEAD = [[76, 0, 3], [79, 3, 2], [81, 5, 1], [83, 6, 2], [79, 8, 3], [76, 11, 2], [74, 13, 1], [76, 14, 2]];      // [midi, step, length] per bar (transposed with the chord)
  let st = null;
  function voice(ctx, bus, o) {
    const osc = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(), t = o.t;
    osc.type = o.type || 'sawtooth'; osc.frequency.setValueAtTime(o.f, t); if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    f.type = 'lowpass'; f.frequency.value = o.lp || 2400; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(o.g, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + o.dur);
    osc.connect(f); f.connect(g); g.connect(bus); osc.start(t); osc.stop(t + o.dur + .03);
  }
  function hit(ctx, bus, o) {
    const n = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); n.buffer = st.noise; f.type = o.type || 'highpass'; f.frequency.value = o.f;
    g.gain.setValueAtTime(o.g, o.t); g.gain.exponentialRampToValueAtTime(.0001, o.t + o.dur); n.connect(f); f.connect(g); g.connect(bus); n.start(o.t); n.stop(o.t + o.dur + .02);
  }
  function schedule(ctx, t, step) {
    const bar = Math.floor(step / 16) % 4, s = step % 16, root = ROOTS[bar], B = st.bus, I = st.intense;
    if (s % 8 === 0 || (s === 10 && bar % 2)) { voice(ctx, B, { t, f: 150, f1: 45, dur: .16, g: .5, type: 'sine', lp: 800 }); }                 // kick
    if (s % 8 === 4) { hit(ctx, B, { t, f: 1800, g: .22, dur: .13, type: 'bandpass' }); voice(ctx, B, { t, f: 220, f1: 160, dur: .08, g: .16, type: 'triangle' }); }   // snare
    if (s % 2 === 0) hit(ctx, B, { t, f: 7000, g: I && s % 4 === 2 ? .07 : .04, dur: I && s % 4 === 2 ? .09 : .03 });                             // hats
    if (s % 2 === 0) voice(ctx, B, { t, f: hz(root - 12 + (s === 14 ? 7 : 0)), dur: .13, g: .2, type: 'sawtooth', lp: 500 });                     // bass eighths
    if (s % 2 === 0 || s === 3 || s === 11) { const open = s === 0 || s === 6 || s === 12; [0, 7, 12].forEach(n => voice(ctx, B, { t, f: hz(root + n), dur: open ? .22 : .07, g: open ? .06 : .045, type: 'sawtooth', lp: open ? 2600 : 1300 })); }   // rhythm guitar (palm mutes + open accents)
    if (I || st.bars % 8 >= 4) for (const [n, at, len] of LEAD) if (at === s) { const f = hz(n + (root - 40)); voice(ctx, B, { t, f: f * .944, f1: f, dur: len * st.sp * .95, g: .07, type: 'square', lp: 2200 }); }   // lead theme, each note bent up (the country-rock touch)
    if (s === 15) st.bars++;
  }
  LR.audio.menu = {
    start() { if (!st) st = { on: true, next: 0, step: 0, bars: 0, intense: false, bus: null, sp: 60 / 138 / 4, noise: null, vol: -1 }; st.on = true; st.vol = -1; },
    stop(fade) { if (st && st.bus) { try { st.bus.gain.setTargetAtTime(0, st.ctx.currentTime, Math.max(.02, (fade == null ? .5 : fade) / 3)); } catch (e) { /* closed */ } } if (st) st.on = false; },
    playing: () => !!(st && st.on),
    /* called every frame while a menu is up. Schedules ~150 ms ahead; survives tab throttling by resynchronising. */
    tick(intense) {
      if (!st || !st.on) return; const B = LR.audio.buses; if (!B || !B.ctx || B.ctx.state !== 'running') return;
      const ctx = B.ctx, S = LR.settings;
      if (!st.bus || st.ctx !== ctx) { st.ctx = ctx; st.bus = ctx.createGain(); st.bus.gain.value = 0; st.bus.connect(ctx.destination); const len = ctx.sampleRate * .5, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; st.noise = buf; st.next = 0; st.vol = -1; }
      st.intense = !!intense;
      const allowed = !LR.audio.music || LR.audio.music.synthAllowed();                 // the recorded menu loop (audio/music.js) replaces this synth when it is available; Music off silences both
      const vol = allowed ? S.volume * (S.musicVolume == null ? 1 : S.musicVolume) * .5 : 0; if (vol !== st.vol) { st.vol = vol; st.bus.gain.setTargetAtTime(vol, ctx.currentTime, .25); }
      if (!allowed) { st.next = 0; return; }
      if (st.next < ctx.currentTime - .3) st.next = ctx.currentTime + .05;
      let guard = 0; while (st.next < ctx.currentTime + .15 && guard++ < 16) { schedule(ctx, st.next, st.step++); st.next += st.sp; }
    }
  };
})();
