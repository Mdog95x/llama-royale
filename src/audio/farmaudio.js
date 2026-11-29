/* ==== audio/farmaudio.js — Kahler Farms music, ambience, footsteps, impacts and hazard cues (BROWSER) ====
   Everything is SYNTHESISED placeholder audio (original: a country-rock loop in G with acoustic + electric guitar, bass, drums and a
   very quiet banjo roll, plus wind, birds, rustling corn, distant tractor, cows, chickens and barn-door creaks). Real recordings can replace it
   later through the same slot ids (config/kahler_farms.js `audio`). The arena music plays on the `bgm` bus, so an ultimate's own song
   (audio/ultmusic.js) ducks it through the existing LR.audio.duck, and it is lowered further during any ultimate and restored afterwards.
   Also here: the cosmetic character lines (Aqua near the tractor / tyres, Black Llama about the distant deer) -- no gameplay effect.
   Never throws into the game; with no AudioContext it is silent. UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR;
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const PROG = [[55, 59, 62], [55, 59, 62], [60, 64, 67], [55, 59, 62], [50, 54, 57], [60, 64, 67], [55, 59, 62], [50, 54, 57]];        // G G C G | D C G D  (triad MIDI notes, bass uses root - 12)
  let st = null;

  LR.audio.farm = {
    start(m) {
      st = { m, ready: false, nextBeat: 0, beat: 0, nextBird: 0, nextCow: 0, nextHen: 0, nextDoor: 0, step: 0, said: {}, ambStarted: false, lastDuck: 1 };
    },
    stop() { try { if (st && st.music) { st.music.gain.setTargetAtTime(0, st.ctx.currentTime, .2); st.amb.gain.setTargetAtTime(0, st.ctx.currentTime, .2); } } catch (e) { /* ignore */ } st = null; },
    tick(m, evs, dt) {
      if (!st || m !== st.m) return;
      try {
        const B = LR.audio.buses; if (!B) return;
        const ctx = B.ctx, S = LR.settings; if (!ctx || ctx.state === 'suspended') return;
        if (!st.ready) init(B, ctx);
        const now = ctx.currentTime;
        /* music level: lower while any ultimate is active, restore afterwards (its own song, if any, ducks the bgm bus as well) */
        const ult = m.cutscene || m.fighters.some(f => LR.sim.ultActive && LR.sim.ultActive(m, f)), song = LR.audio.ultMusic && LR.audio.ultMusic.playing && LR.audio.ultMusic.playing();
        const target = LR.audio.music && !LR.audio.music.synthAllowed() ? 0 : (S.musicVolume == null ? 1 : S.musicVolume) * (song ? .12 : ult ? .4 : 1);      // 0 while the recorded playlist (audio/music.js) is in charge, or Music is off
        st.music.gain.setTargetAtTime(.55 * target, now, .25); st.amb.gain.setTargetAtTime(.8 * (S.ambientVolume == null ? 1 : S.ambientVolume), now, .4);
        schedule(ctx, now, m);
        ambience(ctx, now);
        for (const e of evs) cue(ctx, B, e, m);
        footsteps(ctx, B, m);
        lines(m);
      } catch (e) { /* never break the game */ }
    }
  };

  function init(B, ctx) {
    st.ctx = ctx; st.music = ctx.createGain(); st.music.gain.value = 0; st.music.connect(B.bgm);
    st.amb = ctx.createGain(); st.amb.gain.value = 0; st.amb.connect(B.bgm);
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; st.nb = nb;
    st.nextBeat = ctx.currentTime + .1;
    /* wind: looped noise through a low-pass, with a slow gust LFO */
    const wind = ctx.createBufferSource(); wind.buffer = nb; wind.loop = true; const wf = ctx.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 520; const wg = ctx.createGain(); wg.gain.value = .07;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .11; lg.gain.value = .04; lfo.connect(lg); lg.connect(wg.gain); lfo.start(); wind.connect(wf); wf.connect(wg); wg.connect(st.amb); wind.start();
    /* rustling corn: band-passed noise */
    const rs = ctx.createBufferSource(); rs.buffer = nb; rs.loop = true; const rf = ctx.createBiquadFilter(); rf.type = 'bandpass'; rf.frequency.value = 3200; rf.Q.value = .6; const rg = ctx.createGain(); rg.gain.value = .018; rs.connect(rf); rf.connect(rg); rg.connect(st.amb); rs.start(1);
    /* distant tractor: a low, slowly pulsing saw */
    const tr = ctx.createOscillator(); tr.type = 'sawtooth'; tr.frequency.value = 52; const tf = ctx.createBiquadFilter(); tf.type = 'lowpass'; tf.frequency.value = 160; const tg = ctx.createGain(); tg.gain.value = .02;
    const tl = ctx.createOscillator(), tlg = ctx.createGain(); tl.frequency.value = 9; tlg.gain.value = .012; tl.connect(tlg); tlg.connect(tg.gain); tl.start(); tr.connect(tf); tf.connect(tg); tg.connect(st.amb); tr.start();
    st.ready = true;
  }

  function note(o) {                                                   // tone with an envelope into a bus
    const ctx = st.ctx, t = o.t, osc = ctx.createOscillator(), g = ctx.createGain(); osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t); if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + o.dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.g, t + (o.a || .008)); g.gain.exponentialRampToValueAtTime(.0001, t + o.dur);
    let out = osc; if (o.lp || o.bp) { const f = ctx.createBiquadFilter(); f.type = o.bp ? 'bandpass' : 'lowpass'; f.frequency.value = o.bp || o.lp; if (o.bp) f.Q.value = 1.2; osc.connect(f); out = f; }
    out.connect(g); g.connect(o.bus || st.music); osc.start(t); osc.stop(t + o.dur + .03);
  }
  function hit(o) {                                                    // noise burst
    const ctx = st.ctx, t = o.t, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = st.nb; f.type = o.type || 'bandpass'; f.frequency.value = o.f; f.Q.value = o.q || 1;
    g.gain.setValueAtTime(o.g, t); g.gain.exponentialRampToValueAtTime(.0001, t + o.dur); s.connect(f); f.connect(g); g.connect(o.bus || st.music); s.start(t, Math.random()); s.stop(t + o.dur + .03);
  }

  /* country-rock loop, 100 bpm, scheduled a little ahead of the audio clock */
  function schedule(ctx, now) {
    const BEAT = 60 / 100, EIGHTH = BEAT / 2;
    while (st.nextBeat < now + .3) {
      const t = st.nextBeat, s = st.step++, bar = Math.floor(s / 8) % PROG.length, e = s % 8, ch = PROG[bar], root = ch[0] - 12;
      /* drums: kick on 1 & 3, snare on 2 & 4, hats on every eighth */
      if (e === 0 || e === 4) { note({ t, f: 130, f1: 45, dur: .16, g: .5, type: 'sine' }); }
      if (e === 2 || e === 6) { hit({ t, f: 1900, dur: .13, g: .22, q: .8 }); note({ t, f: 190, f1: 120, dur: .09, g: .14, type: 'triangle' }); }
      hit({ t, f: 7500, dur: .04, g: e % 2 ? .035 : .06, type: 'highpass' });
      /* bass: root on 1 & 3, fifth on 2 & 4 (walks to the next root at the end of the bar) */
      if (e % 2 === 0) note({ t, f: hz(e === 0 || e === 4 ? root : root + 7), dur: .34, g: .3, type: 'triangle', lp: 700 });
      /* acoustic strum on the off-beats: a quick down-stroke across the triad */
      if (e % 2 === 1 || e === 0) ch.forEach((n, i) => note({ t: t + i * .018, f: hz(n), dur: .42, g: .05, type: 'sawtooth', lp: 2300 }));
      /* electric guitar: power chord that rings on the first beat of every second bar; a short pentatonic lick every 4th bar */
      if (e === 0 && bar % 2 === 0) { note({ t, f: hz(ch[0] - 12), dur: 1.3, g: .06, type: 'square', lp: 1500 }); note({ t, f: hz(ch[0] - 5), dur: 1.3, g: .05, type: 'square', lp: 1500 }); }
      if (bar % 4 === 3 && e >= 4) note({ t, f: hz([67, 69, 71, 74][e - 4]), dur: .22, g: .06, type: 'square', lp: 2600, a: .01 });
      /* banjo: a very quiet forward roll on the chord tones */
      note({ t, f: hz(ch[[0, 2, 1, 2, 0, 1, 2, 1][e]] + 12), dur: .12, g: .022, type: 'sawtooth', bp: 2100 });
      st.nextBeat += EIGHTH;
    }
  }

  function ambience(ctx, now) {
    if (now > st.nextBird) { st.nextBird = now + 2 + Math.random() * 5; const n = 2 + Math.floor(Math.random() * 3), base = 2600 + Math.random() * 1800; for (let i = 0; i < n; i++) note({ t: now + .05 + i * .12, f: base, f1: base * (1.2 + Math.random() * .4), dur: .1, g: .02, type: 'sine', bus: st.amb }); }
    if (now > st.nextCow) { st.nextCow = now + 18 + Math.random() * 20; note({ t: now + .05, f: 120, f1: 80, dur: 1.1, g: .018, type: 'sawtooth', lp: 400, a: .15, bus: st.amb }); }
    if (now > st.nextHen) { st.nextHen = now + 12 + Math.random() * 14; for (let i = 0; i < 4; i++) hit({ t: now + .05 + i * .11, f: 1500 + Math.random() * 500, dur: .07, g: .02, bus: st.amb }); }
    if (now > st.nextDoor) { st.nextDoor = now + 22 + Math.random() * 20; note({ t: now + .05, f: 420, f1: 250, dur: .9, g: .012, type: 'sawtooth', bp: 600, a: .2, bus: st.amb }); }
  }

  /* one-shots (impacts, hazard cues) go to the sound-effect bus */
  function cue(ctx, B, e, m) {
    const t = ctx.currentTime, bus = B.sfx;
    if (e.type === 'prop_break') {
      if (e.kind === 'barrel') { note({ t, f: 520, f1: 260, dur: .3, g: .18, type: 'square', lp: 1800, bus }); hit({ t, f: 2400, dur: .12, g: .14, bus }); }
      else if (e.kind === 'loosebale' || e.kind === 'baleprop') hit({ t, f: 300, dur: .35, g: .3, type: 'lowpass', bus });
      else { hit({ t, f: 1400, dur: .2, g: .25, bus }); note({ t, f: 240, f1: 110, dur: .16, g: .16, type: 'triangle', bus }); }
    } else if (e.type === 'farm_warn' || e.type === 'farm_start') {
      const k = e.audio, start = e.type === 'farm_start';
      if (k === 'hz_tractor') { note({ t, f: 330, dur: .32, g: .16, type: 'square', lp: 1400, bus }); note({ t: t + .36, f: 415, dur: .32, g: .16, type: 'square', lp: 1400, bus }); note({ t, f: 70, f1: start ? 95 : 80, dur: 1.2, g: .12, type: 'sawtooth', lp: 220, bus }); }
      else if (k === 'hz_trailer') { for (let i = 0; i < 6; i++) hit({ t: t + i * .09, f: 900 + i * 90, dur: .06, g: .13, bus }); note({ t, f: 90, f1: 60, dur: .9, g: .1, type: 'sawtooth', lp: 200, bus }); }
      else if (k === 'hz_bale') { hit({ t, f: 260, dur: 1.2, g: .22, type: 'lowpass', bus }); note({ t, f: 55, f1: 80, dur: 1.2, g: .12, type: 'sine', bus }); }
      else if (k === 'hz_sprinkler') { for (let i = 0; i < 5; i++) hit({ t: t + i * .16, f: 4800, dur: .14, g: .09, type: 'highpass', bus }); }
      else if (k === 'hz_hay') { note({ t, f: 300, f1: 160, dur: .7, g: .08, type: 'sawtooth', bp: 500, a: .3, bus }); hit({ t: t + .15, f: 1200, dur: .5, g: .1, bus }); }
    } else if (e.type === 'farm_impact') { hit({ t, f: 260, dur: .4, g: .35, type: 'lowpass', bus }); }
  }

  function footsteps(ctx, B, m) {
    const f = m.fighters[LR.game ? LR.game.localId : 0]; if (!f || !LR.sim.alive(f) || !f.ground) { st.stepT = 0; return; }
    const sp = Math.hypot(f.vx, f.vz); if (sp < .05) return; st.stepT = (st.stepT || 0) + sp; if (st.stepT < 2.1) return; st.stepT = 0;
    const t = ctx.currentTime; let surf = 'gravel';
    for (const p of m.arena.platforms) if (Math.abs(f.x - p.x) < p.hw && Math.abs(f.z - p.z) < p.hd && Math.abs(f.y - p.top) < .05) { surf = p.group === 'silo' || p.group === 'shed' && p.id === 'shed_roof' || p.id.indexOf('roof') >= 0 || p.group === 'tractor' ? 'metal' : p.kind === 'bale' ? 'hay' : 'wood'; break; }
    if (surf === 'gravel') hit({ t, f: 2600, dur: .06, g: .07, bus: B.sfx }); else if (surf === 'wood') note({ t, f: 190, f1: 120, dur: .07, g: .09, type: 'triangle', bus: B.sfx }); else if (surf === 'metal') note({ t, f: 700, f1: 520, dur: .09, g: .05, type: 'square', lp: 2000, bus: B.sfx }); else hit({ t, f: 500, dur: .08, g: .08, type: 'lowpass', bus: B.sfx });
  }

  /* cosmetic lines (subtitles only); no gameplay effect */
  function lines(m) {
    if (!LR.ui || !LR.ui.say) return;
    for (const f of m.fighters) {
      if (f.character === 'aqua_llama' && LR.sim.alive(f) && !st.said.aqua && (Math.hypot(f.x + 19, f.z - 14.5) < 3.5 || Math.hypot(f.x - 13.9, f.z - 11.5) < 2.6)) { st.said.aqua = 1; LR.ui.say('Aqua Llama: "Green tractor, stacked tyres… this is basically a stunt course. I\'m not saying I\'ll jump it. I\'m saying I\'ve measured it."', '#4cc9f0', 4200); }
    }
    if (!st.said.deer && m.clock > 2400 && m.fighters.some(f => f.character === 'black_llama')) { st.said.deer = 1; LR.ui.say('Black Llama: "Don\'t look now — the deer on the far hill are watching us. They\'ve been there the whole fight."', '#c9ccd3', 4200); }
  }
})();
