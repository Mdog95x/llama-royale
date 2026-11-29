/* ==== audio/victoryaudio.js — match end + victory ceremony audio (BROWSER; original, synthesised placeholders) ====
   LR.audio.victory.play(id)          one-shot cues: vic_game, vic_time, vic_cheer, vic_reveal, vic_trophy, vic_firework, vic_last (sad trombone),
                                      vic_teleport, vic_smash
   LR.audio.victory.stinger(character) a short character-specific victory stinger built from the profile (root note + feel)
   LR.audio.victory.fanfare()          the championship fanfare: the Llama Games motif (E-G-A-B / A-G-E-D) on triumphant guitar + drums
   Volume: Master x Music (stingers / fanfare) or Master x Sound effects (cues). Unreal: assets listed in AUDIO_ASSET_MANIFEST.json. */
(function () {
  const LR = globalThis.LR; LR.audio = LR.audio || {};
  const hz = n => 440 * Math.pow(2, (n - 69) / 12), SP = 60 / 138 / 4;
  let noiseBuf = null;
  function ctx() { const B = LR.audio.buses; return B && B.ctx && B.ctx.state === 'running' ? B.ctx : null; }
  function out(c, music) { const S = LR.settings, g = c.createGain(); g.gain.value = S.volume * (music ? (S.musicVolume == null ? 1 : S.musicVolume) : (S.sfxVolume == null ? 1 : S.sfxVolume)) * .6; g.connect(c.destination); return g; }
  function tone(c, bus, at, o) { const osc = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); osc.type = o.type || 'sawtooth'; osc.frequency.setValueAtTime(o.f, at); if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, at + o.d);
    f.type = 'lowpass'; f.frequency.value = o.lp || 2600; g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(o.g, at + (o.a || .008)); g.gain.exponentialRampToValueAtTime(.0001, at + o.d); osc.connect(f); f.connect(g); g.connect(bus); osc.start(at); osc.stop(at + o.d + .05); }
  function noise(c, bus, at, o) { if (!noiseBuf || noiseBuf.sampleRate !== c.sampleRate) { const len = c.sampleRate, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; noiseBuf = b; }
    const n = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); n.buffer = noiseBuf; f.type = o.type || 'bandpass'; f.frequency.value = o.f; if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, at + o.d); f.Q.value = o.q || .7;
    g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(o.g, at + (o.a || .01)); g.gain.exponentialRampToValueAtTime(.0001, at + o.d); n.connect(f); f.connect(g); g.connect(bus); n.start(at); n.stop(at + o.d + .05); }
  const power = (c, b, at, r, d, g) => [0, 7, 12].forEach(n => tone(c, b, at, { f: hz(r + n), d, g: g || .07, lp: 2800 }));
  const CUES = {
    vic_game: (c, b, t) => { power(c, b, t, 28, 1.4, .12); power(c, b, t, 40, 1.4, .08); noise(c, b, t, { f: 300, g: .25, d: 1, type: 'lowpass' }); tone(c, b, t, { f: 120, f1: 40, d: .7, g: .4, type: 'sine' }); },
    vic_time: (c, b, t) => { [0, .18, .36].forEach(d => tone(c, b, t + d, { f: 880, d: .14, g: .14, type: 'square', lp: 2400 })); tone(c, b, t + .54, { f: 440, d: .6, g: .16, type: 'square', lp: 1800 }); },
    vic_cheer: (c, b, t) => { noise(c, b, t, { f: 1400, g: .12, d: 2.6, a: .5, q: .4 }); noise(c, b, t + .2, { f: 2600, g: .06, d: 2.2, a: .3, q: .5 }); for (let i = 0; i < 6; i++) tone(c, b, t + .3 + i * .21, { f: 1800 + i * 90, f1: 2400, d: .12, g: .03, type: 'sine' }); },
    vic_reveal: (c, b, t) => { noise(c, b, t, { f: 600, f1: 4000, g: .1, d: .35, type: 'highpass' }); tone(c, b, t + .3, { f: hz(64), d: .3, g: .09, type: 'triangle' }); },
    vic_trophy: (c, b, t) => { [76, 83, 88].forEach((n, i) => tone(c, b, t + i * .07, { f: hz(n), d: 1.2, g: .06, type: 'sine' })); noise(c, b, t, { f: 6000, g: .05, d: 1.2, type: 'highpass' }); },
    vic_firework: (c, b, t) => { noise(c, b, t, { f: 3000, f1: 900, g: .05, d: .5, type: 'bandpass' }); noise(c, b, t + .45, { f: 220, g: .3, d: .6, type: 'lowpass' }); noise(c, b, t + .5, { f: 5000, g: .06, d: .9, type: 'highpass' }); },
    vic_last: (c, b, t) => { [[58, 0], [57, .35], [56, .7]].forEach(([n, d]) => tone(c, b, t + d, { f: hz(n), d: .32, g: .12, type: 'sawtooth', lp: 900 })); tone(c, b, t + 1.05, { f: hz(55), f1: hz(53), d: 1.1, g: .12, type: 'sawtooth', lp: 800 }); },
    vic_teleport: (c, b, t) => { tone(c, b, t, { f: 1800, f1: 4200, d: .25, g: .05, type: 'sine' }); noise(c, b, t, { f: 7000, g: .04, d: .3, type: 'highpass' }); },
    vic_smash: (c, b, t) => { noise(c, b, t, { f: 500, g: .35, d: .5, type: 'lowpass' }); noise(c, b, t + .05, { f: 2500, g: .1, d: .4 }); tone(c, b, t, { f: 90, f1: 40, d: .3, g: .3, type: 'sine' }); }
  };
  const MOTIF = [[64, 0, 2], [67, 2, 2], [69, 4, 2], [71, 6, 3], [69, 9, 1], [67, 10, 2], [64, 12, 2], [62, 14, 2]];
  LR.audio.victory = {
    play(id) { const c = ctx(); if (!c || !CUES[id]) return; try { CUES[id](c, out(c, false), c.currentTime + .01); } catch (e) { /* audio optional */ } },
    stinger(character) {
      if (LR.audio.music && !LR.audio.music.synthAllowed()) return;                       // the recorded theme plays through the ceremony; the synth stinger / fanfare would fight it
      const c = ctx(); if (!c) return; const P = LR.victory.profiles[character]; if (!P) return; const r = P.stinger.root, feel = P.stinger.feel, b = out(c, true), t = c.currentTime + .02;
      try {
        const runs = { shred: [0, 3, 5, 7, 10, 12, 15, 17], doom: [0, 1, 0, -2], siren: [0, 5, 0, 5], party: [0, 4, 7, 12], swagger: [0, 3, 5, 3], stadium: [0, 0, 7, 7, 12], metal: [0, 0, 1, 0, -2, 0], smash: [0, 6, 0], stunt: [0, 5, 7, 12, 17], sparkle: [12, 19, 24, 31], office: [0, 4, 7, 11], march: [0, 0, 0, 5] };
        const seq = runs[feel] || runs.party, step = feel === 'shred' ? .07 : feel === 'doom' ? .26 : .13;
        seq.forEach((n, i) => (feel === 'sparkle' ? tone(c, b, t + i * step, { f: hz(r + 12 + n), d: .3, g: .05, type: 'sine' }) : power(c, b, t + i * step, r + n, step * 1.6, .06)));
        const end = t + seq.length * step; power(c, b, end, r, 1.2, .08); noise(c, b, end, { f: 5000, g: .1, d: 1.1, type: 'highpass' }); tone(c, b, end, { f: 130, f1: 45, d: .4, g: .4, type: 'sine' });
      } catch (e) { /* audio optional */ }
    },
    fanfare() {
      if (LR.audio.music && !LR.audio.music.synthAllowed()) return;
      const c = ctx(); if (!c) return; const b = out(c, true), t = c.currentTime + .05;
      try {
        for (let bar = 0; bar < 2; bar++) for (let s = 0; s < 16; s++) { const at = t + (bar * 16 + s) * SP; if (s % 8 === 0) tone(c, b, at, { f: 150, f1: 42, d: .18, g: .45, type: 'sine', lp: 900 }); if (s % 8 === 4) noise(c, b, at, { f: 1700, g: .18, d: .14 }); if (s % 2 === 0) power(c, b, at, bar ? 43 : 40, .12, .045); }
        MOTIF.forEach(([n, s, len]) => { const f = hz(n + 12); tone(c, b, t + s * SP, { f: f * .944, f1: f, d: len * SP * .95, g: .07, type: 'square', lp: 2600 }); });
        MOTIF.slice(0, 4).forEach(([n, s, len]) => { const f = hz(n + 12); tone(c, b, t + (16 + s) * SP, { f: f * .944, f1: f, d: len * SP * .95, g: .07, type: 'square', lp: 2600 }); });
        power(c, b, t + 32 * SP, 40, 1.8, .09); noise(c, b, t + 32 * SP, { f: 4500, g: .14, d: 1.6, type: 'highpass' });
      } catch (e) { /* audio optional */ }
    },
    cues: Object.keys(CUES)
  };
})();
