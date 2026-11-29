/* ==== characters/blank_llama/music.js — the ORIGINAL placeholder track for Blank's ultimate music slot "blank_ult" (BROWSER) ====
   NOT a recording and NOT derived from any existing song or game soundtrack (nothing from RuneScape): an original piece written for this game, 150 bpm (the sim's beat = 24 frames).
   It travels through the cutscene's moods, driven by `stage` cues from the simulation:
     rpg     (start)   relaxed, medieval-fantasy-RPG flavoured: a plucked lute-like line in D dorian over a soft drone and a hand-drum, half-time
     office  (stage 1) a quiet office: a soft pad, a muted pulse and a keyboard-click tick
     chaos   (2-3)     off-kilter: detuned pluck stabs, a nervous hat, notes that start to disagree
     rage    (4-5)     aggressive: a distorted low riff, a heavy kick/snare, crash accents, faster
     build   (6)       dramatic orchestral buildup: a rising string-like swell, timpani rolls, a climbing bass
     finale  (7)       the final-impact cue: a huge boom + crash exactly on the collapse, then silence for the tail
   Cues: `stage1..stage7`, `finale` (the warning is the build; the boom is `impact`), `impact`.  TO USE A REAL (LICENSED) RECORDING: put it at assets/music/blank_ult.mp3 and run `npm run build`, or LR.audio.ultMusic.configure('blank_ult', { src }).
   UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR;
  const BPM = 150, SP = 60 / BPM, EP = SP / 2;
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const D = 50, DOR = [0, 2, 3, 5, 7, 9, 10, 12], LUTE = [0, 2, 3, 7, 5, 3, 2, 0, 5, 7, 9, 7, 5, 3, 2, 3], RIFF = [0, 0, 3, 0, 5, 3, 7, 5];
  LR.audio.ultMusic.register('blank_ult', {
    bpm: BPM, gain: .55,
    synth({ ctx, out, start }) {
      let stopped = false, beat = 0, next = start + .05, timer = null, noiseBuf = null, mode = 'rpg', sil = false, swell = 0;
      const nb = () => noiseBuf || (noiseBuf = (() => { const b = ctx.createBuffer(1, ctx.sampleRate * .6, ctx.sampleRate), d = b.getChannelData(0); let s = 4242; for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; } return b; })());
      const curve = (() => { const n = 256, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * 6); } return c; })();
      const dist = ctx.createWaveShaper(); dist.curve = curve; dist.oversample = '2x'; const dl = ctx.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 3000; const dg = ctx.createGain(); dg.gain.value = .5; dist.connect(dl); dl.connect(dg); dg.connect(out);
      const osc = (type, f, t, d, g, f1, dest) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + d); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(a); a.connect(dest || out); o.start(t); o.stop(t + d + .02); };
      const noise = (t, d, g, f, hp) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = nb(); fl.type = hp ? 'highpass' : 'bandpass'; fl.frequency.value = f; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(fl); fl.connect(a); a.connect(out); s.start(t); s.stop(t + d + .02); };
      const kick = (t, g) => osc('sine', 130, t, .1, g || .5, 40), snare = t => { noise(t, .14, .24, 2400); osc('triangle', 200, t, .09, .12); }, crash = (t, d) => noise(t, d || .9, .11, 6500, true), tick = t => noise(t, .02, .05, 5200, true);
      const pluck = (n, t, d, g, det) => { osc('triangle', hz(n), t, d, g); osc('sine', hz(n + 12), t, d * .6, g * .35); if (det) osc('triangle', hz(n) * (1 + det), t, d, g * .8); };
      const pad = (n, t, d, g) => { osc('sine', hz(n), t, d, g); osc('sine', hz(n + 7), t, d, g * .7); osc('sine', hz(n + 12), t, d, g * .4); };
      const drum = (t, g) => osc('sine', 95, t, .18, g || .3, 55);
      const string = (n, t, d, g) => { osc('sawtooth', hz(n), t, d, g, 0, out); osc('sawtooth', hz(n) * 1.004, t, d, g * .8, 0, out); };
      const gtr = (n, t, d, g) => { osc('sawtooth', hz(n), t, d, g, 0, dist); osc('sawtooth', hz(n + 7), t, d, g * .6, 0, dist); };
      function bar(b, t) {
        if (sil) return;
        if (mode === 'rpg') {                                                                       // a relaxed fantasy-RPG-flavoured lute line, half-time
          if (b % 2 === 0) { drum(t); pluck(D + DOR[LUTE[(b / 2) % LUTE.length] % 8], t, SP * 1.8, .09); } if (b % 8 === 0) pad(D - 12, t, SP * 8, .05); if (b % 4 === 3) osc('triangle', hz(D + 24), t, SP, .03);
        } else if (mode === 'office') {                                                              // quiet office: soft pad, muted pulse, keyboard ticks
          if (b % 4 === 0) pad(D - 12, t, SP * 4, .04); if (b % 2 === 0) osc('sine', hz(D), t, SP * .5, .03); tick(t); if (b % 3 === 0) tick(t + EP); if (b % 8 === 7) osc('sine', hz(D + 24), t, .1, .03);
        } else if (mode === 'chaos') {                                                               // off-kilter: detuned stabs and a nervous hat
          if (b % 2 === 0) kick(t, .3); pluck(D + RIFF[b % 8] + (b % 3 ? 1 : 0), t, SP * .5, .09, .02 * (b % 4)); tick(t); tick(t + EP); if (b % 4 === 3) noise(t, .1, .06, 900);
        } else if (mode === 'rage') {                                                                // aggressive, heavy
          kick(t); if (b % 2) snare(t); kick(t + EP, .3); gtr(D - 12 + RIFF[b % 8], t, SP * .55, .14); gtr(D - 12 + RIFF[b % 8], t + EP, EP * .8, .1); if (b % 4 === 0) crash(t, .8); tick(t);
        } else if (mode === 'build') {                                                               // dramatic orchestral buildup: rising strings, timpani, a climbing bass
          const k = swell++; string(D + [0, 3, 5, 7, 8, 10, 12, 14][Math.min(7, Math.floor(k / 4))], t, SP * 1.1, .05 + Math.min(.08, k * .002)); string(D - 12 + (k % 4 === 3 ? 7 : 0), t, SP, .08); drum(t, .4); if (k > 8) drum(t + EP, .35); if (k > 14) { drum(t + EP / 2, .3); noise(t, .2, .06, 5000, true); } if (k % 8 === 0) crash(t, 1.0);
        }
      }
      function pump() { if (stopped) return; while (next < ctx.currentTime + .4) { bar(beat, next); beat++; next += SP; } }
      timer = setInterval(pump, 80); pump();
      const stop = () => { stopped = true; if (timer) clearInterval(timer); timer = null; };
      stop.cue = name => {
        if (stopped) return; const t = ctx.currentTime + .02;
        if (name === 'stage1') mode = 'office'; else if (name === 'stage2' || name === 'stage3') mode = 'chaos'; else if (name === 'stage4' || name === 'stage5') { if (mode !== 'rage') { crash(t, 1.0); kick(t); } mode = 'rage'; }
        else if (name === 'stage6') { mode = 'build'; swell = 0; } else if (name === 'stage7') { mode = 'build'; swell = Math.max(swell, 14); }
        else if (name === 'impact') { sil = true; kick(t, .9); osc('sine', 70, t, 1.0, .7, 24); crash(t, 2.4); noise(t, 1.0, .22, 600); [D - 24, D - 17, D - 12, D].forEach(n => gtr(n, t, 1.6, .16)); }
      };
      return stop;
    }
  });
})();
