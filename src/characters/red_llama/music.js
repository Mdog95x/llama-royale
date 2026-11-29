/* ==== characters/red_llama/music.js — the ORIGINAL placeholder track for Red's ultimate music slot "red_ult" (BROWSER) ====
   NOT a recording and NOT derived from any existing song (no Creed melody, riff or lyrics): a plain mid-tempo rock groove written for this game
   (128.6 bpm, so one beat = the sim's 28 frames and the song lines up with the cutscene + barrage): intro (kick + bass, 8 beats) -> full band for
   the barrage (20 beats) -> drop-out for the deep breath (4 beats) -> crash on the Cornpocalypse (cue 'finale') -> outro.
   TO USE A REAL (LICENSED) RECORDING: put it at assets/music/red_ult.mp3 (or .ogg/.wav/.m4a) and run `npm run build`, or call
   LR.audio.ultMusic.configure('red_ult', { src }) at run time. A real recording replaces this synth automatically.
   UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR;
  const BPM = 128.6, SP = 60 / BPM;
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const RIFF = [45, 45, 48, 45, 50, 45, 52, 50], CH = [[45, 52], [41, 48], [43, 50], [40, 47]];          // A minor groove; power chords A5 F5 G5 E5
  LR.audio.ultMusic.register('red_ult', {
    bpm: BPM, gain: .9,
    synth({ ctx, out, start }) {
      let stopped = false, beat = 0, next = start + .08, finale = -1, timer = null, noiseBuf = null;
      const dist = ctx.createWaveShaper(), curve = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 3.2); } dist.curve = curve;
      const gtr = ctx.createGain(); gtr.gain.value = .5; dist.connect(gtr); gtr.connect(out);
      const nb = () => noiseBuf || (noiseBuf = (() => { const b = ctx.createBuffer(1, ctx.sampleRate * .5, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })());
      const osc = (type, f, t, d, g, dest, f1) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + d); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .008); a.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(a); a.connect(dest || out); o.start(t); o.stop(t + d + .05); };
      const noise = (t, d, g, f, hp) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = nb(); fl.type = hp ? 'highpass' : 'bandpass'; fl.frequency.value = f; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(fl); fl.connect(a); a.connect(out); s.start(t); s.stop(t + d + .02); };
      const kick = t => osc('sine', 150, t, .18, .8, out, 45), snare = t => { noise(t, .16, .35, 1800); osc('triangle', 190, t, .1, .25); }, hat = (t, o) => noise(t, o ? .12 : .04, .09, 7000, true);
      const bass = (n, t, d) => osc('sawtooth', hz(n - 12), t, d, .3, out), chord = (c, t, d) => c.forEach(n => osc('sawtooth', hz(n), t, d, .22, dist)), crash = t => { noise(t, 1.8, .5, 5000, true); osc('sine', 70, t, 1.2, .6, out, 28); };
      function bar(b, t) {                                                         // schedule one beat
        const i = b, bi = i % 4, bar_ = Math.floor(i / 4), ch = CH[bar_ % 4];
        if (i < 8) { kick(t); if (bi % 2 === 1) hat(t, false); if (bi === 0) osc('sawtooth', hz(33), t, SP * 4, .22, out); return; }                    // intro: kick + low drone, hats on the off-beats
        if (i < 28) {                                                             // the band: drums, riff, chords
          kick(t); if (bi === 1 || bi === 3) snare(t); hat(t, false); hat(t + SP / 2, true);
          for (let k = 0; k < 2; k++) bass(RIFF[(bi * 2 + k) % 8] + (bar_ % 4 === 1 ? -4 : bar_ % 4 === 2 ? -2 : bar_ % 4 === 3 ? -5 : 0), t + k * SP / 2, SP / 2 * .9);
          if (bi === 0 || bi === 2) chord(ch, t, SP * 1.9); if (bi === 3) chord(ch, t + SP / 2, SP * .4);
          return;
        }
        if (i < 32) { if (bi === 0) osc('sawtooth', hz(33), t, SP * 4, .3, out, hz(45)); if (i === 31) { noise(t, SP, .3, 3000, true); } return; }                         // drop-out: a riser for the deep breath
        if (i === 32) { crash(t); chord([45, 52, 57], t, SP * 3); kick(t); return; }                                                                                  // finale crash
        if (i < 36) { if (bi === 0) chord([45, 52], t, SP * 2.2); if (bi === 2) kick(t); return; }                                                                    // outro
        if (i === 36) { chord([45, 52, 57], t, SP * 2.5); crash(t); }
      }
      function pump() {
        if (stopped) return;
        while (next < ctx.currentTime + .4) {
          if (finale >= 0 && beat < 32) { beat = 32; }                              // the finale cue jumps straight to the crash
          if (beat <= 37) bar(beat, next); beat++; next += SP;
        }
      }
      timer = setInterval(pump, 90); pump();
      const stop = () => { stopped = true; if (timer) clearInterval(timer); timer = null; };
      stop.cue = name => { if (name === 'finale') { finale = beat; if (beat < 32) { /* the sim reached the finale: jump */ } } };
      return stop;
    }
  });
})();
