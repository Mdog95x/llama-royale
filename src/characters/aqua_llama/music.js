/* ==== characters/aqua_llama/music.js — the ORIGINAL placeholder track for Aqua's ultimate music slot "aqua_ult" (BROWSER) ====
   NOT a recording and NOT derived from any existing song or artist (in particular it is NOT "Highway to Hell"): an original, plain hard-rock groove
   written for this game, 150 bpm so one beat = the sim's 24 frames and the song lines up with the cutscene and the drive. Electric-guitar-style riffs
   (distorted sawtooth through a wave shaper), a driving bass, and drums (kick / snare / hats / crash).
   Structure: 2-beat drum-fill intro (starts just before the car does) -> Verse (8 beats, a muted riff in E) -> Pre-chorus (4 beats, rising) -> Chorus (8 beats, open power chords) ->
   "No Brakes" (loops: double-time kick, a lead line on top). The sim calls cue('finale') at the crash: the song cuts into ONE huge final chord + crash, then a ringing tail.
   TO USE A REAL (LICENSED) RECORDING: put it at assets/music/aqua_ult.mp3 (or .ogg/.wav/.m4a) and run `npm run build`, or call
   LR.audio.ultMusic.configure('aqua_ult', { src }) at run time. A real recording replaces this synth automatically.
   UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR;
  const BPM = 150, SP = 60 / BPM, EP = SP / 2;
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const E = 40, RIFF = [0, 0, 3, 0, 5, 0, 3, 7], CH = [[40, 47], [43, 50], [45, 52], [38, 45]];            // E minor pentatonic riff; E5 / G5 / A5 / D5 power chords
  LR.audio.ultMusic.register('aqua_ult', {
    bpm: BPM, gain: .65,
    synth({ ctx, out, start }) {
      let stopped = false, beat = 0, next = start + .05, timer = null, noiseBuf = null, finale = false;
      const dist = ctx.createWaveShaper(), curve = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 4); } dist.curve = curve;
      const gtr = ctx.createGain(); gtr.gain.value = .5; dist.connect(gtr); gtr.connect(out);
      const nb = () => noiseBuf || (noiseBuf = (() => { const b = ctx.createBuffer(1, ctx.sampleRate * .5, ctx.sampleRate), d = b.getChannelData(0); let s = 1234567; for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; } return b; })());
      const osc = (type, f, t, d, g, dest, f1) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + d); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(a); a.connect(dest || out); o.start(t); o.stop(t + d + .05); };
      const noise = (t, d, g, f, hp) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = nb(); fl.type = hp ? 'highpass' : 'bandpass'; fl.frequency.value = f; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(fl); fl.connect(a); a.connect(out); s.start(t); s.stop(t + d + .05); };
      const kick = t => osc('sine', 130, t, .1, .7, out, 40), snare = t => { noise(t, .14, .38, 1900); osc('triangle', 190, t, .09, .2); }, hat = (t, o) => noise(t, o ? .1 : .03, .06, 7800, true), crash = (t, d) => noise(t, d || .9, .22, 5200, true);
      const riff = (n, t, d, g) => osc('sawtooth', hz(n), t, d, g || .2, dist), bass = (n, t, d) => osc('sawtooth', hz(n - 12), t, d, .24, out), chord = (c, t, d, g) => c.forEach(n => riff(n, t, d, g || .18));
      function bar(b, t) {
        const bi = b % 4, ch = CH[Math.floor(b / 4) % 4];
        if (b < 2) { kick(t); kick(t + EP); snare(t + EP / 2); if (b === 1) { snare(t); snare(t + EP / 2); snare(t + EP); crash(t + EP * 1.5, 1.2); } return; }
        const pb = b - 2;
        if (pb < 8) { kick(t); if (bi === 1 || bi === 3) snare(t); kick(t + EP * 1.5); hat(t, false); hat(t + EP, false); for (let k = 0; k < 2; k++) { riff(E + RIFF[(bi * 2 + k) % 8], t + k * EP, EP * .6, .2); bass(E, t + k * EP, EP * .7); } return; }                  // verse
        if (pb < 12) { kick(t); kick(t + EP); if (bi % 2) snare(t); hat(t, true); hat(t + EP, true); chord([E + 7 + (bi * 2), E + 14 + (bi * 2)], t, EP * 1.2, .16); bass(E + bi * 2, t, EP); bass(E + bi * 2, t + EP, EP); return; }                // pre-chorus, rising
        if (pb < 20) { kick(t); kick(t + EP * 1.5); snare(t + EP * (bi % 2 ? 0 : 1)); if (bi === 0) crash(t); hat(t, true); hat(t + EP, false); chord(ch, t, SP * .95, .22); bass(ch[0], t, EP * .8); bass(ch[0], t + EP, EP * .8); return; }              // chorus
        kick(t); kick(t + EP / 2); kick(t + EP); kick(t + EP * 1.5); if (bi === 1 || bi === 3) snare(t); if (bi === 0) crash(t, .6); hat(t, true); hat(t + EP, true);                                                       // No Brakes (loops)
        chord([ch[0] + 12, ch[1] + 12], t, EP * 1.8, .2); osc('sawtooth', hz(ch[0] + 24 + (bi % 2 ? 3 : 0)), t, EP * 1.7, .1, dist, hz(ch[0] + 24 + (bi % 2 ? 5 : 2))); for (let k = 0; k < 2; k++) bass(ch[0], t + k * EP, EP * .8);
      }
      function pump() {
        if (stopped) return;
        if (finale) return;
        while (next < ctx.currentTime + .4) { bar(beat, next); beat++; next += SP; if (beat > 34) beat = 22; }
      }
      timer = setInterval(pump, 80); pump();
      const stop = () => { stopped = true; if (timer) clearInterval(timer); timer = null; };
      stop.cue = name => {                                                         // the finale: ONE huge final chord synced with the explosion (the sim sends this on the crash)
        if (name !== 'finale' || stopped) return; finale = true; const t = ctx.currentTime + .02;
        [40, 47, 52, 59].forEach(n => osc('sawtooth', hz(n), t, 1.8, .26, dist)); osc('sawtooth', hz(28), t, 1.8, .3, out); kick(t); snare(t); crash(t, 1.8); osc('sine', 90, t, .6, .5, out, 28);
      };
      return stop;
    }
  });
})();
