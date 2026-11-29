/* ==== characters/green_llama/music.js — the ORIGINAL placeholder track for Green's ultimate music slot "green_ult" (BROWSER) ====
   NOT a recording and NOT derived from any existing song or artist: a fast, plain heavy-metal groove written for this game
   (200 bpm, so one beat = the sim's 18 frames and the song lines up with the cutscene + blast): 2 beats of drum-fill intro (the metal starts just
   BEFORE the fart) -> Ignition (10 beats: palm-muted gallop in E) -> Maximum Pressure (16 beats: full riff, double-kick, power chords) ->
   Goy Overdrive (10 beats: higher chords + a harmony line) -> loops the overdrive until the sim stops it (it stops the song at the end of the
   blast, which is what makes the following silence funny).
   TO USE A REAL (LICENSED) RECORDING: put it at assets/music/green_ult.mp3 (or .ogg/.wav/.m4a) and run `npm run build`, or call
   LR.audio.ultMusic.configure('green_ult', { src }) at run time. A real recording replaces this synth automatically.
   UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR;
  const BPM = 200, SP = 60 / BPM, EP = SP / 2;
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const E = 40, GALLOP = [0, 0, 0, 0, 3, 0, 5, 0], BEATCH = [[40, 47], [43, 50], [38, 45], [40, 47]];          // E minor: E5 / G5 / D5 / E5 power chords
  LR.audio.ultMusic.register('green_ult', {
    bpm: BPM, gain: .65,
    synth({ ctx, out, start }) {
      let stopped = false, beat = 0, next = start + .05, timer = null, noiseBuf = null;
      const dist = ctx.createWaveShaper(), curve = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 4.5); } dist.curve = curve;
      const gtr = ctx.createGain(); gtr.gain.value = .5; dist.connect(gtr); gtr.connect(out);
      const nb = () => noiseBuf || (noiseBuf = (() => { const b = ctx.createBuffer(1, ctx.sampleRate * .5, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })());
      const osc = (type, f, t, d, g, dest, f1) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + d); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .004); a.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(a); a.connect(dest || out); o.start(t); o.stop(t + d + .05); };
      const noise = (t, d, g, f, hp) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = nb(); fl.type = hp ? 'highpass' : 'bandpass'; fl.frequency.value = f; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(fl); fl.connect(a); a.connect(out); s.start(t); s.stop(t + d + .02); };
      const kick = t => osc('sine', 140, t, .09, .75, out, 42), snare = t => { noise(t, .13, .4, 2000); osc('triangle', 200, t, .08, .22); }, hat = (t, o) => noise(t, o ? .1 : .03, .07, 7500, true), crash = t => { noise(t, 1.2, .45, 5500, true); };
      const riff = (n, t, d, g) => osc('sawtooth', hz(n), t, d, g || .22, dist), bass = (n, t, d) => osc('sawtooth', hz(n - 12), t, d, .26, out), chord = (c, t, d, g) => c.forEach(n => riff(n, t, d, g || .2));
      function bar(b, t) {                                                         // schedule one beat (two 8th notes, optionally four 16ths)
        const bi = b % 4, ch = BEATCH[Math.floor(b / 4) % 4];
        if (b < 2) { kick(t); kick(t + EP); snare(t + EP / 2); if (b === 1) { snare(t); snare(t + EP / 2); snare(t + EP); crash(t + EP * 1.5); } return; }              // intro fill
        const pb = b - 2;
        if (pb < 10) {                                                             // Ignition: palm-muted gallop, steady kick
          kick(t); kick(t + EP); if (bi === 1 || bi === 3) snare(t); hat(t, false); hat(t + EP, false);
          for (let k = 0; k < 2; k++) { riff(E + GALLOP[(bi * 2 + k) % 8] - 12 + 12, t + k * EP, EP * .55, .24); bass(E, t + k * EP, EP * .7); }
          return;
        }
        if (pb < 26) {                                                             // Maximum Pressure: double kick, full chords, a harmony
          kick(t); kick(t + EP / 2); kick(t + EP); kick(t + EP * 1.5); if (bi === 1 || bi === 3) snare(t); hat(t, true); hat(t + EP, false);
          if (bi === 0) crash(t); chord(ch, t, EP * 1.6, .22); for (let k = 0; k < 2; k++) { riff(E + GALLOP[(bi * 2 + k) % 8] + 12, t + k * EP, EP * .5, .18); bass(ch[0], t + k * EP, EP * .8); }
          return;
        }
        {                                                                          // Goy Overdrive (loops): everything up, a screaming lead on top
          kick(t); kick(t + EP / 2); kick(t + EP); kick(t + EP * 1.5); snare(t + EP); if (bi === 0) crash(t); hat(t, true); hat(t + EP, true);
          chord([ch[0] + 12, ch[1] + 12], t, EP * 1.8, .22); osc('sawtooth', hz(ch[0] + 24 + (bi % 2 ? 3 : 0)), t, EP * 1.7, .12, dist, hz(ch[0] + 24 + (bi % 2 ? 5 : 2)));
          for (let k = 0; k < 2; k++) bass(ch[0], t + k * EP, EP * .8);
        }
      }
      function pump() {
        if (stopped) return;
        while (next < ctx.currentTime + .4) { bar(beat, next); beat++; next += SP; if (beat > 38) beat = 28; }   // the overdrive repeats until the sim ends the song
      }
      timer = setInterval(pump, 80); pump();
      const stop = () => { stopped = true; if (timer) clearInterval(timer); timer = null; };
      stop.cue = () => { };
      return stop;
    }
  });
})();
