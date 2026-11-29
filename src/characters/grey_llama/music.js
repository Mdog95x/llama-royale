/* ==== characters/grey_llama/music.js — the ORIGINAL placeholder track for Grey's ultimate music slot "grey_ult" (BROWSER) ====
   NOT a recording and NOT derived from any existing song: an original heavy-metal-style piece written for this game, 180 bpm so one beat = the sim's 20 frames.
   Distorted power-chord guitar (a waveshaper), a palm-muted gallop, a bass line, double-bass kicks, snare and crash. It intensifies by section.
   Structure: Riff (8 beats) -> Verse gallop (8 beats) -> Chug breakdown (8 beats, loops; in Complete Rage a double-time kick is added).
   Cues from the simulation: `pause` (everything cuts to silence for the beat before the finale), `finale` (a huge breakdown chord + crash + low boom),
   `phase2` (the intensity step: double-time kicks), `crash` (the impact: a cymbal wash + boom).
   TO USE A REAL (LICENSED) RECORDING: put it at assets/music/grey_ult.mp3 (or .ogg/.wav/.m4a) and run `npm run build`, or call LR.audio.ultMusic.configure('grey_ult', { src }).
   UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR;
  const BPM = 180, SP = 60 / BPM, EP = SP / 2, SX = SP / 4;
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const E = 40, RIFF = [0, 0, 3, 0, 5, 3, 0, -2], CH = [0, 0, -2, 0, 3, 2, 0, -4];                       // E-minor-ish; a falling, chugging riff
  LR.audio.ultMusic.register('grey_ult', {
    bpm: BPM, gain: .55,
    synth({ ctx, out, start }) {
      let stopped = false, beat = 0, next = start + .05, timer = null, noiseBuf = null, silent = false, dbl = false;
      const nb = () => noiseBuf || (noiseBuf = (() => { const b = ctx.createBuffer(1, ctx.sampleRate * .6, ctx.sampleRate), d = b.getChannelData(0); let s = 424242; for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; } return b; })());
      const curve = (() => { const n = 256, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * 6); } return c; })();
      const dist = ctx.createWaveShaper(); dist.curve = curve; dist.oversample = '2x'; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400; const dg = ctx.createGain(); dg.gain.value = .5; dist.connect(lp); lp.connect(dg); dg.connect(out);
      const osc = (type, f, t, d, g, f1, dest) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + d); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(a); a.connect(dest || out); o.start(t); o.stop(t + d + .02); };
      const noise = (t, d, g, f, hp) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = nb(); fl.type = hp ? 'highpass' : 'bandpass'; fl.frequency.value = f; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(fl); fl.connect(a); a.connect(out); s.start(t); s.stop(t + d + .02); };
      const kick = t => osc('sine', 130, t, .09, .55, 38), snare = t => { noise(t, .14, .26, 2400); osc('triangle', 210, t, .09, .14); }, crash = (t, d) => noise(t, d || .9, .12, 6500, true), hat = t => noise(t, .03, .04, 9000, true);
      const gtr = (n, t, d, g, fifth) => { osc('sawtooth', hz(n), t, d, g, 0, dist); osc('sawtooth', hz(n) * 1.006, t, d, g * .8, 0, dist); if (fifth !== false) osc('sawtooth', hz(n + 7), t, d, g * .7, 0, dist); };
      const bass = (n, t, d, g) => osc('square', hz(n - 12), t, d, g * .5, 0, out);
      function bar(b, t) {
        if (silent) return;
        const sec = b < 8 ? 0 : b < 16 ? 1 : 2, n = E + (sec === 2 ? CH : RIFF)[b % 8];
        if (sec === 0) { kick(t); if (b % 2) snare(t); gtr(n, t, SP * .9, .13); gtr(n, t + EP, EP * .8, .09); bass(n, t, SP * .9, .12); hat(t); hat(t + EP); if (b === 0) crash(t, 1.2); return; }
        if (sec === 1) { for (let k = 0; k < 4; k++) { kick(t + k * SX); gtr(n, t + k * SX, SX * .55, .08, false); } if (b % 2) snare(t); bass(n, t, SP * .9, .12); hat(t + EP); if (b % 8 === 0) crash(t, 1.0); return; }
        kick(t); kick(t + EP); if (dbl) { kick(t + SX); kick(t + EP + SX); } if (b % 2) snare(t + EP * 0); gtr(n - 12 + 12, t, SP * .45, .15); gtr(n, t + EP, SP * .45, .12); gtr(n + 3, t + EP + SX, SX * .8, .08, false); bass(n, t, SP * .9, .14); hat(t); if (b % 4 === 0) crash(t, .8);
      }
      function pump() { if (stopped) return; while (next < ctx.currentTime + .4) { bar(beat, next); beat++; next += SP; if (beat > 40) beat = 16; } }
      timer = setInterval(pump, 80); pump();
      const stop = () => { stopped = true; if (timer) clearInterval(timer); timer = null; };
      stop.cue = name => {
        if (stopped) return; const t = ctx.currentTime + .02;
        if (name === 'phase2') { dbl = true; crash(t, 1.0); }
        else if (name === 'pause') { silent = true; }                                                         // total silence before the finale
        else if (name === 'finale') { silent = false; dbl = true; beat = 16; next = Math.max(next, t + .1); [E - 12, E - 5, E, E + 7].forEach(nn => gtr(nn, t, 1.8, .16)); osc('sine', 80, t, .7, .6, 28); crash(t, 1.6); snare(t); kick(t); }
        else if (name === 'crash') { silent = true; crash(t, 2.2); osc('sine', 70, t, .8, .7, 26); noise(t, 1.0, .2, 600); }
      };
      return stop;
    }
  });
})();
