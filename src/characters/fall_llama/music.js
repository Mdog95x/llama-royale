/* ==== characters/fall_llama/music.js — the ORIGINAL placeholder track for Fall's ultimate music slot "fall_ult" (BROWSER) ====
   An exaggerated parody-march written for this game: NOT a recording and NOT derived from any existing march, anthem or historical piece. 120 bpm (the sim's beat = 24 frames).
   Heavy drums, a pompous brass-like riff (sawtooth stabs in a comic minor-key fanfare), synchronized "footsteps", cheeky flourishes and a dramatic percussion hit at the end.
   Moods are driven by `stage` cues from the simulation:
     stage 3  Emergency Cabin Declaration  steady drum + brass stabs
     stage 4  Total Cabin Control          more percussion, a counter-melody, faster hat
     stage 6  Supreme Llama Parade         full bombast: tuba bass line, cymbal crashes, ascending fanfare
     stage 5  The Final Decree             the drums roll up under the declaration
     impact   the final percussion hit; then silence for the tail
   TO USE A REAL (LICENSED) RECORDING: put it at assets/music/fall_ult.mp3 and run `npm run build`, or LR.audio.ultMusic.configure('fall_ult', { src }).
   UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR;
  const BPM = 120, SP = 60 / BPM, EP = SP / 2;
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const D = 50, FAN = [0, 0, 3, 5, 7, 5, 3, 0], COUNTER = [12, 10, 8, 7, 8, 10, 12, 15], TUBA = [0, 7, 0, 5, 0, 7, 3, 7];
  LR.audio.ultMusic.register('fall_ult', {
    bpm: BPM, gain: .55,
    synth({ ctx, out, start }) {
      let stopped = false, beat = 0, next = start + .05, timer = null, noiseBuf = null, mode = 'decl', sil = false, roll = 0;
      const nb = () => noiseBuf || (noiseBuf = (() => { const b = ctx.createBuffer(1, ctx.sampleRate * .6, ctx.sampleRate), d = b.getChannelData(0); let s = 777; for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; } return b; })());
      const osc = (type, f, t, d, g, f1, lp) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + d); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); let n = o; if (lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); n = fl; } n.connect(a); a.connect(out); o.start(t); o.stop(t + d + .02); };
      const noise = (t, d, g, f, hp) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = nb(); fl.type = hp ? 'highpass' : 'bandpass'; fl.frequency.value = f; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(fl); fl.connect(a); a.connect(out); s.start(t); s.stop(t + d + .02); };
      const kick = (t, g) => osc('sine', 120, t, .14, g || .5, 40), snare = t => { noise(t, .12, .22, 2200); osc('triangle', 190, t, .08, .1); }, crash = (t, d) => noise(t, d || .9, .1, 6500, true), step = t => noise(t, .03, .06, 900);
      const brass = (n, t, d, g) => { osc('sawtooth', hz(n), t, d, g, 0, 1800); osc('sawtooth', hz(n) * 1.006, t, d, g * .7, 0, 1800); };
      const tuba = (n, t, d, g) => osc('square', hz(n), t, d, g, 0, 420);
      const toot = t => { osc('square', 880, t, .06, .04, 1200, 2400); osc('square', 1320, t + .07, .08, .035, 880, 2400); };                      // comedic flourish
      function bar(b, t) {
        if (sil) return;
        if (mode === 'decl') {                                                                       // steady march, brass stabs
          kick(t); if (b % 2) snare(t); step(t + EP); if (b % 2 === 0) brass(D + FAN[(b / 2) % 8], t, SP * .8, .06); if (b % 8 === 7) toot(t + EP);
        } else if (mode === 'ctrl') {                                                                // more percussion + a counter-melody
          kick(t); kick(t + EP, .3); if (b % 2) snare(t); step(t); step(t + EP); brass(D + FAN[b % 8], t, SP * .7, .07); if (b % 2) brass(D + COUNTER[b % 8], t + EP, EP, .04); if (b % 4 === 0) crash(t, .5); if (b % 6 === 5) toot(t);
        } else if (mode === 'parade') {                                                              // full bombast
          kick(t); snare(t + EP); kick(t + EP, .3); step(t); if (b % 2 === 0) crash(t, .8); tuba(D - 24 + TUBA[b % 8], t, SP * .6, .12); brass(D + FAN[b % 8] + (b % 16 >= 8 ? 5 : 0), t, SP * .9, .08); brass(D + COUNTER[b % 8], t + EP, EP * .9, .05); if (b % 5 === 4) toot(t + EP);
        } else if (mode === 'roll') {                                                                // the drums roll up under the declaration
          const k = roll++; kick(t, .4); for (let i = 0; i < 4; i++) noise(t + i * EP / 2, .05, .05 + Math.min(.1, k * .005), 1400); brass(D + [0, 3, 5, 7, 8, 10, 12, 15][Math.min(7, k)], t, SP, .05 + Math.min(.07, k * .005));
        }
      }
      function pump() { if (stopped) return; while (next < ctx.currentTime + .4) { bar(beat, next); beat++; next += SP; } }
      timer = setInterval(pump, 80); pump();
      const stop = () => { stopped = true; if (timer) clearInterval(timer); timer = null; };
      stop.cue = name => {
        if (stopped) return; const t = ctx.currentTime + .02;
        if (name === 'stage3') mode = 'decl'; else if (name === 'stage4') { mode = 'ctrl'; crash(t, .7); } else if (name === 'stage6') { mode = 'parade'; crash(t, 1.2); kick(t); } else if (name === 'stage5') { mode = 'roll'; roll = 0; }
        else if (name === 'impact') { sil = true; kick(t, .95); osc('sine', 70, t, 1.1, .7, 24); crash(t, 2.6); noise(t, 1.0, .2, 600); [D - 24, D - 17, D - 12, D].forEach(n => brass(n, t, 1.4, .1)); for (let i = 1; i < 5; i++) { kick(t + i * .18, .35); noise(t + i * .18, .1, .08, 1800); } }       // a final marching-band impact
      };
      return stop;
    }
  });
})();
