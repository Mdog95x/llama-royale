/* ==== characters/neon_llama/music.js — the ORIGINAL placeholder track for Neon's ultimate music slot "neon_ult" (BROWSER) ====
   NOT a recording and NOT derived from any existing song: an original aggressive guitar-rock piece written for this game, 164 bpm (the sim's beat = 22 frames).
   Distorted power-chord guitar (a waveshaper), a driving 8th-note palm-muted chug, a bass line, four-on-the-floor kick with a snare backbeat and crash accents. It intensifies by section.
   Structure: Riff (8 beats) -> Verse chug (8 beats) -> Overload (8 beats, loops; the chord roots climb and a double-time kick joins on the final phase).
   Cues from the simulation: `phase2` (adds crash + a driving hat), `overload` (double-time kick), `finale` (a huge final chord + crash + low boom, synced to the King's launch), `crash` (the impact: cymbal wash + boom, then silence for the tail).
   TO USE A REAL (LICENSED) RECORDING: put it at assets/music/neon_ult.mp3 (or .ogg/.wav/.m4a) and run `npm run build`, or call LR.audio.ultMusic.configure('neon_ult', { src }).
   UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR;
  const BPM = 164, SP = 60 / BPM, EP = SP / 2;
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const E = 40, RIFF = [0, 0, 3, 0, 5, 3, 7, 5], CH = [0, 3, 5, 7, 0, 3, 7, 10];
  LR.audio.ultMusic.register('neon_ult', {
    bpm: BPM, gain: .55,
    synth({ ctx, out, start }) {
      let stopped = false, beat = 0, next = start + .05, timer = null, noiseBuf = null, silent = false, dbl = false, drive = false;
      const nb = () => noiseBuf || (noiseBuf = (() => { const b = ctx.createBuffer(1, ctx.sampleRate * .6, ctx.sampleRate), d = b.getChannelData(0); let s = 777; for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; } return b; })());
      const curve = (() => { const n = 256, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * 5); } return c; })();
      const dist = ctx.createWaveShaper(); dist.curve = curve; dist.oversample = '2x'; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600; const dg = ctx.createGain(); dg.gain.value = .5; dist.connect(lp); lp.connect(dg); dg.connect(out);
      const osc = (type, f, t, d, g, f1, dest) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + d); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(a); a.connect(dest || out); o.start(t); o.stop(t + d + .02); };
      const noise = (t, d, g, f, hp) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = nb(); fl.type = hp ? 'highpass' : 'bandpass'; fl.frequency.value = f; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(fl); fl.connect(a); a.connect(out); s.start(t); s.stop(t + d + .02); };
      const kick = t => osc('sine', 130, t, .09, .55, 38), snare = t => { noise(t, .14, .26, 2400); osc('triangle', 210, t, .09, .14); }, crash = (t, d) => noise(t, d || .9, .12, 6500, true), hat = t => noise(t, .03, .04, 9000, true);
      const gtr = (n, t, d, g, fifth) => { osc('sawtooth', hz(n), t, d, g, 0, dist); osc('sawtooth', hz(n) * 1.006, t, d, g * .8, 0, dist); if (fifth !== false) osc('sawtooth', hz(n + 7), t, d, g * .7, 0, dist); };
      const bass = (n, t, d, g) => osc('square', hz(n - 12), t, d, g * .5, 0, out);
      function bar(b, t) {
        if (silent) return;
        const sec = b < 8 ? 0 : b < 16 ? 1 : 2, n = E + (sec === 2 ? CH : RIFF)[b % 8];
        if (sec === 0) { kick(t); if (b % 2) snare(t); gtr(n, t, SP * .9, .13); gtr(n, t + EP, EP * .7, .09, false); bass(n, t, SP * .9, .12); hat(t); hat(t + EP); if (b === 0) crash(t, 1.2); return; }
        if (sec === 1) { kick(t); kick(t + EP); if (b % 2) snare(t); for (let k = 0; k < 2; k++) gtr(n, t + k * EP, EP * .55, .1, false); bass(n, t, SP * .9, .12); hat(t); hat(t + EP); if (b % 8 === 0) crash(t, 1.0); return; }
        kick(t); if (dbl) kick(t + EP); if (b % 2) snare(t); gtr(n, t, SP * .5, .15); gtr(n + 7, t + EP, EP * .8, .1, false); bass(n, t, SP * .9, .14); hat(t); if (drive) hat(t + EP); if (b % 4 === 0) crash(t, .8);
      }
      function pump() { if (stopped) return; while (next < ctx.currentTime + .4) { bar(beat, next); beat++; next += SP; if (beat > 40) beat = 16; } }
      timer = setInterval(pump, 80); pump();
      const stop = () => { stopped = true; if (timer) clearInterval(timer); timer = null; };
      stop.cue = name => {
        if (stopped) return; const t = ctx.currentTime + .02;
        if (name === 'phase2') { drive = true; crash(t, 1.0); }
        else if (name === 'overload') { drive = true; dbl = true; crash(t, 1.2); }
        else if (name === 'finale') { silent = false; dbl = true; [E - 12, E - 5, E, E + 7].forEach(nn => gtr(nn, t, 1.8, .16)); osc('sine', 80, t, .7, .6, 28); crash(t, 1.6); snare(t); kick(t); silent = true; }       // the King's launch chord, then the track holds for the impact
        else if (name === 'crash') { silent = true; crash(t, 2.2); osc('sine', 70, t, .8, .7, 26); noise(t, 1.0, .2, 600); }
      };
      return stop;
    }
  });
})();
