/* ==== characters/ice_llama/music.js — the ORIGINAL placeholder track for Ice's ultimate music slot "ice_ult" (BROWSER) ====
   NOT a recording and NOT derived from any existing song: an original piece written for this game, 164 bpm so one beat = the sim's 22 frames.
   A dramatic orchestral-style synth (low string pulse, a rising brass line) over a hospital-alarm two-tone and a driving electronic beat; it intensifies by section.
   Structure: Intro (4 beats: alarm two-tone + a low pulse) -> Panic (8 beats: beat + arpeggio) -> Escalation (8 beats, loops: double-time beat, a lead line, the alarm louder).
   The sim stops the music itself when the finale hits ("alarms stop"), then plays a short resolving chord via cue('finale') when he arrives.
   TO USE A REAL (LICENSED) RECORDING: put it at assets/music/ice_ult.mp3 (or .ogg/.wav/.m4a) and run `npm run build`, or call LR.audio.ultMusic.configure('ice_ult', { src }).
   UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR;
  const BPM = 164, SP = 60 / BPM, EP = SP / 2;
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const ROOT = 45, ARP = [0, 3, 7, 10, 12, 10, 7, 3], PROG = [0, 0, -2, -4];                               // A minor-ish arpeggio, a falling progression
  LR.audio.ultMusic.register('ice_ult', {
    bpm: BPM, gain: .6,
    synth({ ctx, out, start }) {
      let stopped = false, beat = 0, next = start + .05, timer = null, noiseBuf = null, finale = false;
      const nb = () => noiseBuf || (noiseBuf = (() => { const b = ctx.createBuffer(1, ctx.sampleRate * .5, ctx.sampleRate), d = b.getChannelData(0); let s = 987654; for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; } return b; })());
      const osc = (type, f, t, d, g, f1) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + d); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(a); a.connect(out); o.start(t); o.stop(t + d + .05); };
      const noise = (t, d, g, f, hp) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = nb(); fl.type = hp ? 'highpass' : 'bandpass'; fl.frequency.value = f; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(fl); fl.connect(a); a.connect(out); s.start(t); s.stop(t + d + .05); };
      const kick = t => osc('sine', 120, t, .1, .6, 40), snare = t => { noise(t, .12, .3, 2200); osc('triangle', 200, t, .08, .16); }, hat = (t, o) => noise(t, o ? .08 : .03, .05, 8200, true);
      const alarm = (t, g) => { osc('square', 880, t, .12, g); osc('square', 660, t + EP, .12, g); };                                                       // the hospital two-tone
      const strings = (n, t, d, g) => { osc('sawtooth', hz(n), t, d, g); osc('sawtooth', hz(n) * 1.004, t, d, g * .8); };
      function bar(b, t) {
        const sec = b < 4 ? 0 : b < 12 ? 1 : 2, ch = PROG[Math.floor(b / 4) % 4];
        if (sec === 0) { alarm(t, .05); strings(ROOT - 12 + ch, t, SP * .95, .1); if (b === 3) { snare(t); snare(t + EP); } return; }
        if (sec === 1) { kick(t); if (b % 2) snare(t); hat(t, false); hat(t + EP, false); strings(ROOT - 12 + ch, t, SP * .95, .1); for (let k = 0; k < 2; k++) osc('triangle', hz(ROOT + ch + ARP[(b * 2 + k) % 8]), t + k * EP, EP * .8, .12); alarm(t, .04); return; }
        kick(t); kick(t + EP * .5 + EP * .5 * 0); kick(t + EP); if (b % 2) snare(t); hat(t, true); hat(t + EP, true); strings(ROOT - 12 + ch, t, SP * .95, .13); strings(ROOT + ch, t, SP * .9, .06);
        for (let k = 0; k < 2; k++) osc('sawtooth', hz(ROOT + 12 + ch + ARP[(b * 2 + k) % 8]), t + k * EP, EP * .75, .08); alarm(t, .07);
      }
      function pump() { if (stopped || finale) return; while (next < ctx.currentTime + .4) { bar(beat, next); beat++; next += SP; if (beat > 32) beat = 12; } }
      timer = setInterval(pump, 80); pump();
      const stop = () => { stopped = true; if (timer) clearInterval(timer); timer = null; };
      stop.cue = name => {                                                         // the finale: the alarms stop; one resolving, triumphant chord
        if (name !== 'finale' || stopped) return; finale = true; const t = ctx.currentTime + .02;
        [45, 52, 57, 64].forEach(n => strings(n, t, 1.6, .16)); osc('sine', 90, t, .5, .5, 30); noise(t, 1.2, .16, 5200, true);
      };
      return stop;
    }
  });
})();
