/* ==== audio/cinemusic.js — opening-cinematic score (BROWSER; original, synthesised, sample-accurate to the timeline) ====
   LR.audio.cine.start(ms) / .stop(fadeSeconds) / .tick(ms)
   The score is a function of TIMELINE TIME, not of wall time: tick(ms) schedules every sixteenth-note step that falls in the next 150 ms of
   cinematic time, choosing the pattern from the `musicCue` of the shot it lands in (config/cinematic.js) and adding the sync hits
   (LR.cinematic.musicSync: name reveals, the distant chord, the final hit). Skipping simply stops it with a short fade.
   E minor, 138 bpm (the menu theme's key and tempo, so the title screen music continues naturally). The recurring LLAMA GAMES MOTIF is the
   lead line E-G-A-B-A-G-E-D (also in audio/menuaudio.js). Volume: Master x Cinematic volume.
   Unreal: replaced by a produced score (see AUDIO_PRODUCTION_PLAN.md) on the LS_Opening_Master audio track; the sync points stay. */
(function () {
  const LR = globalThis.LR; LR.audio = LR.audio || {};
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const SP = 60 / 138 / 4 * 1000;                                       // ms per sixteenth
  const MOTIF = [[64, 0, 2], [67, 2, 2], [69, 4, 2], [71, 6, 3], [69, 9, 1], [67, 10, 2], [64, 12, 2], [62, 14, 2]];
  const ROOT = { intro_riff: 40, first_chord: 40, build_1: 40, build_2: 36, drive: 43, breakdown_green: 28, stop_start: 38, breakdown_grey: 28, march: 40, full_metal: 40, final_impact: 40, title_chord: 40 };
  let st = null;
  function nz() { const B = LR.audio.buses; if (st.noise || !B) return st.noise; const c = B.ctx, len = c.sampleRate * .6, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; return (st.noise = b); }
  function tone(c, at, o) { const osc = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); osc.type = o.type || 'sawtooth'; osc.frequency.setValueAtTime(o.f, at); if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, at + o.d);
    f.type = 'lowpass'; f.frequency.value = o.lp || 2600; g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(o.g, at + (o.a || .006)); g.gain.exponentialRampToValueAtTime(.0001, at + o.d); osc.connect(f); f.connect(g); g.connect(st.bus); osc.start(at); osc.stop(at + o.d + .05); }
  function noise(c, at, o) { const n = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); n.buffer = nz(); f.type = o.type || 'highpass'; f.frequency.value = o.f; if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, at + o.d);
    g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(o.g, at + (o.a || .004)); g.gain.exponentialRampToValueAtTime(.0001, at + o.d); n.connect(f); f.connect(g); g.connect(st.bus); n.start(at); n.stop(at + o.d + .05); }
  const kick = (c, at, g) => tone(c, at, { f: 150, f1: 42, d: .18, g: g || .55, type: 'sine', lp: 900 });
  const snare = (c, at, g) => { noise(c, at, { f: 1700, g: g || .22, d: .14, type: 'bandpass' }); tone(c, at, { f: 230, f1: 170, d: .08, g: .14, type: 'triangle' }); };
  const hat = (c, at, g, open) => noise(c, at, { f: 7200, g: g || .05, d: open ? .12 : .03 });
  const crash = (c, at, g) => noise(c, at, { f: 4200, g: g || .14, d: 1.3, a: .002 });
  const power = (c, at, root, d, g, lp) => [0, 7, 12].forEach(n => tone(c, at, { f: hz(root + n), d, g: g || .07, lp: lp || 2400 }));
  const chug = (c, at, root, g) => [0, 7].forEach(n => tone(c, at, { f: hz(root + n), d: .07, g: g || .06, lp: 1100 }));
  const bass = (c, at, root, d) => tone(c, at, { f: hz(root - 12), d: d || .12, g: .2, lp: 500 });
  const lead = (c, at, n, len, g) => { const f = hz(n); tone(c, at, { f: f * .944, f1: f, d: len * SP / 1000 * .95, g: g || .06, type: 'square', lp: 2300 }); };

  /* one sixteenth step of cinematic time `ms` (shot-relative pattern) */
  function stepAt(c, at, ms, i) {
    const r = LR.cinematic.at(ms); if (!r) return; const s = r.shot, cue = s.musicCue, root = ROOT[cue] || 40, b = i % 16, bar = Math.floor(i / 16), L = r.local, k = r.k;
    switch (cue) {
      case 'intro_riff':                                                   // clean country-rock picking of the motif, a wind bed; drums tease in
        if (L < 3400) { for (const [n, at16, len] of MOTIF) if (at16 === b) tone(c, at, { f: hz(n - 12), d: len * SP / 1000 * 1.6, g: .05, type: 'triangle', lp: 3000 }); if (b % 4 === 0 && L > 1800) hat(c, at, .025); }
        break;
      case 'first_chord': case 'build_1':
        if (b % 8 === 0) kick(c, at); if (b % 8 === 4) snare(c, at, .16); if (b % 2 === 0) hat(c, at); if (b % 2 === 0) bass(c, at, root); if (b === 0 || b === 8) power(c, at, root, .5, .06); break;
      case 'build_2': case 'drive':
        if (b % 8 === 0 || b === 10) kick(c, at); if (b % 8 === 4) snare(c, at); if (b % 2 === 0) hat(c, at, .05, b % 4 === 2); bass(c, at, root + (b >= 12 ? 2 : 0), .1);
        if (b % 2 === 0 || b === 3 || b === 11) chug(c, at, root); if (cue === 'drive') for (const [n, at16, len] of MOTIF) if (at16 === b && bar % 2) lead(c, at, n + 12, len); break;
      case 'breakdown_green':                                              // half-time heavy breakdown with double kicks
        if (k < .3) { if (b % 4 === 0) hat(c, at, .04); if (b === 0) chug(c, at, 40, .05); break; }
        if ([0, 3, 6, 10, 11, 14].indexOf(b) >= 0) { power(c, at, 28, .16, .09, 1400); kick(c, at, .6); } if (b === 8) snare(c, at, .3); if (b % 2) kick(c, at, .3); break;
      case 'stop_start':                                                   // Ice: hits, silence, teleport sparkle
        if (b === 0 || b === 6 || b === 12) { power(c, at, root, .18, .07); kick(c, at); } if (b === 15) tone(c, at, { f: 2400, f1: 3600, d: .12, g: .03, type: 'sine' }); break;
      case 'breakdown_grey':                                               // silence + chewing, then the heaviest breakdown
        if (k < .44) { if (k > .12 && (b % 3 === 0)) noise(c, at, { f: 900, g: LR.settings.reducedChewing ? .02 : .06, d: .05, type: 'bandpass' }); break; }
        if (b % 2 === 0) power(c, at, 28, .14, .1, 1200); if (b % 4 === 0) kick(c, at, .7); if (b % 2) kick(c, at, .35); if (b === 4 || b === 12) snare(c, at, .32); break;
      case 'march':                                                        // Fall: snare march + chugs
        if (b % 4 === 0) kick(c, at); snare(c, at, b % 4 === 0 ? .2 : .07); if (b % 2 === 0) chug(c, at, root); if (b === 0) power(c, at, root, .3, .06); break;
      case 'full_metal':                                                   // montage: everything, double kick, motif in octaves
        kick(c, at, .45); if (b % 8 === 4) snare(c, at, .28); if (b % 2 === 0) hat(c, at, .06, true); chug(c, at, root + (bar % 2 ? 3 : 0), .07); bass(c, at, root + (bar % 2 ? 3 : 0), .09);
        for (const [n, at16, len] of MOTIF) if (at16 === b) lead(c, at, n + 12, len, .07); break;
      case 'final_impact':                                                 // riser into the hit; silence after the freeze
        if (L < s.freezeAt) { if (b % 2 === 0) snare(c, at, .05 + .2 * (L / s.freezeAt)); if (b % 4 === 0) kick(c, at); }
        break;
      default: break;
    }
  }
  function syncHit(c, at, cue) {
    if (cue === 'name_hit') { crash(c, at, .12); power(c, at, 40, .4, .08); kick(c, at, .6); }
    else if (cue === 'distant_chord') { power(c, at, 40, 1.6, .09, 3200); crash(c, at, .1); }
    else if (cue === 'final_hit') { power(c, at, 28, 2.2, .14, 3000); power(c, at, 40, 2.2, .1, 3200); crash(c, at, .22); kick(c, at, .9); noise(c, at, { f: 300, g: .2, d: 1.2, type: 'lowpass' }); }
    else if (cue === 'title_chord') { [40, 47, 52, 56, 59].forEach(n => tone(c, at, { f: hz(n), d: 2.4, g: .08, lp: 3400 })); crash(c, at, .2); MOTIF.slice(0, 4).forEach(([n, a16, len]) => lead(c, at + .6 + a16 * SP / 1000, n + 12, len, .06)); }
  }
  LR.audio.cine = {
    start(ms) { st = { ms: ms || 0, step: Math.floor((ms || 0) / SP), sync: 0, bus: null, ctx: null, noise: null, on: true, vol: -1 }; },
    stop(fade) { if (!st) return; st.on = false; try { if (st.bus) st.bus.gain.setTargetAtTime(0, st.ctx.currentTime, Math.max(.02, (fade == null ? .5 : fade) / 3)); } catch (e) { /* closed */ } },
    playing: () => !!(st && st.on),
    tick(ms) {
      if (!st || !st.on) return; const B = LR.audio.buses; if (!B || !B.ctx || B.ctx.state !== 'running') return;
      if (LR.audio.music && !LR.audio.music.synthAllowed()) return;                      // the recorded theme (audio/music.js) plays under the cinematic instead of this synth score
      const c = B.ctx, S = LR.settings;
      if (!st.bus || st.ctx !== c) { st.ctx = c; st.bus = c.createGain(); st.bus.gain.value = 0; st.bus.connect(c.destination); st.noise = null; }
      const v = S.volume * (S.cinematicVolume == null ? 1 : S.cinematicVolume) * .55; if (v !== st.vol) { st.vol = v; st.bus.gain.setTargetAtTime(v, c.currentTime, .08); }
      const now = c.currentTime, ahead = 150, Y = LR.cinematic.musicSync;
      if (st.step * SP < ms - 400) st.step = Math.ceil(ms / SP);           // resync after a hitch (never play a backlog)
      while (st.step * SP < ms + ahead) { const sms = st.step * SP; if (sms >= ms - 20) stepAt(c, now + Math.max(0, sms - ms) / 1000, sms, st.step); st.step++; }
      while (st.sync < Y.length && Y[st.sync].at < ms + ahead) { const y = Y[st.sync++]; if (y.at >= ms - 60) syncHit(c, now + Math.max(0, y.at - ms) / 1000, y.cue); }
    }
  };
})();
