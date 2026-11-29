/* ==== audio/audio.js — procedural WebAudio sound effects (BROWSER) ====
   No audio files: every effect is synthesised (oscillators + filtered noise), so the single-file build
   stays small. Sounds are driven by simulation EVENTS only. Character configs can still name custom cues
   (e.g. splash.audio.cast): register them with LR.audio.cues.register(id, (ev, synth) => ...).
   The AudioContext is created on the first key/mouse press (browser autoplay rules). */
(function () {
  const LR = globalThis.LR;
  LR.audio = LR.audio || {};
  LR.audio.cues = LR.registry('audio cue');
  /* Characters can also react to ANY simulation event: LR.audio.onEvent('hit', (ev, synth, m) => ...) (runs after the shared sound). */
  const listeners = {};
  LR.audio.onEvent = (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
  LR.audio.duck = { cur: 1, target: 1 };                  // normal-audio duck factor (1 = normal); an ultimate song lowers `target` and restores it afterwards
  LR.audio.tables = {}; LR.audio.tables.QUIET = {};      // move ids that must NOT get the melee whoosh (ranged / utility moves register themselves here)

  LR.audio.create = function () {
    let ctx = null, master = null, noiseBuf = null, budget = 0;
    const S = LR.settings;

    function ensure() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
      try {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return null;
        ctx = new AC();
        /* SOUND switch: every sound node (effects, voices' beeps, ambience, ultimate songs, synth music) connects to ctx.destination. From here on that is a
           gate gain in front of the real output, so LR.settings.soundOn can mute them all in one place. The recorded music (audio/music.js) connects to
           `out`, the real output, and is not affected. If the browser will not let us redefine `destination`, the gate stays unused (the switch then only mutes via `sfx`). */
        const out = ctx.destination, gate = ctx.createGain(); gate.connect(out);
        try { Object.defineProperty(ctx, 'destination', { value: gate, configurable: true }); } catch (e) { /* keep the real destination */ }
        master = ctx.createGain(); master.connect(ctx.destination);
        /* extra buses (kept OUT of `master` so the ultimate-music volume and the ducking are independent of the sound-effect level):
           bgm = future normal background music (ducked during ultimates), ult = a character's ultimate song (see audio/ultmusic.js) */
        const bgm = ctx.createGain(), ult = ctx.createGain(); bgm.connect(ctx.destination); ult.connect(ctx.destination);
        LR.audio.buses = { ctx, sfx: master, bgm, ult, gate, out };
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { ctx = null; }
      return ctx;
    }
    ['pointerdown', 'keydown'].forEach(t => addEventListener(t, ensure, { passive: true }));

    /* tone: {f0, f1, dur, type, gain, delay, attack} — frequency glides f0 -> f1 */
    function tone(o) {
      if (!ctx || budget <= 0) return; budget--;
      const t = ctx.currentTime + (o.delay || 0), osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f0, t); osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1 || o.f0), t + o.dur);
      const a = o.attack || .005; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.gain, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + o.dur);
      let out = osc; if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; osc.connect(f); out = f; }
      out.connect(g); g.connect(master); osc.start(t); osc.stop(t + o.dur + .02);
    }
    /* noise: {dur, gain, f0, f1, q, type, delay} — filtered noise with a sweeping centre frequency */
    function noise(o) {
      if (!ctx || budget <= 0) return; budget--;
      const t = ctx.currentTime + (o.delay || 0), src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = noiseBuf; f.type = o.type || 'bandpass'; f.Q.value = o.q || 1; f.frequency.setValueAtTime(o.f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1 || o.f0), t + o.dur);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.gain, t + (o.attack || .004)); g.gain.exponentialRampToValueAtTime(.0001, t + o.dur);
      src.connect(f); f.connect(g); g.connect(master); src.start(t, Math.random() * .5); src.stop(t + o.dur + .02);
    }
    const synth = { tone, noise, get ctx() { return ctx; } };

    const WHOOSH = { jab: [.09, .10, 900, 2200], cross: [.1, .11, 800, 2000], hook: [.16, .14, 500, 1500], heavy: [.24, .2, 300, 1200], run_attack: [.2, .16, 450, 1700], air_attack: [.2, .14, 600, 1600] };
    const HIT = { light: [150, 60, .22, .06], medium: [140, 50, .3, .09], heavy: [120, 40, .42, .14], finisher: [110, 35, .5, .18], slam: [100, 35, .5, .16], throw: [110, 40, .45, .14], projectile: [180, 80, .22, .05], splash: [160, 60, .26, .08], ultimate: [100, 35, .55, .18] };

    LR.audio.tables.WHOOSH = WHOOSH; LR.audio.tables.HIT = HIT;

    function play(ev, m) {
      switch (ev.type) {
        case 'attack_start': { if (ev.move && LR.audio.tables.QUIET[ev.move]) break; const mv = ev.kind === 'combo' ? ['jab', 'cross', 'hook'][Math.min(2, (m.fighters[ev.id] ? m.fighters[ev.id].comboIdx : 0))] : ev.kind === 'run' ? 'run_attack' : ev.kind === 'air' ? 'air_attack' : ev.kind;
          const w = WHOOSH[ev.move] || WHOOSH[mv] || WHOOSH.jab; noise({ dur: w[0] + .04, gain: w[1], f0: w[2], f1: w[3], q: 1.2 }); break; }
        case 'hit': { const h = HIT[ev.fx] || HIT[ev.strength] || HIT.light, v = ev.launched ? 1.2 : 1;
          tone({ f0: h[0], f1: h[1], dur: .16 + h[3], type: 'sine', gain: h[2] * v }); noise({ dur: .08 + h[3], gain: h[2] * .9 * v, f0: 2200, f1: 500, q: .8, type: 'lowpass' });
          if (ev.strength === 'heavy' || ev.strength === 'finisher' || ev.launched) tone({ f0: 70, f1: 28, dur: .4, gain: .5, type: 'sine' });
          if (ev.launched) noise({ dur: .25, gain: .18, f0: 3500, f1: 800, q: 1.5, delay: .02 }); break; }
        case 'shield_hit':
          if (ev.perfect) { tone({ f0: 1320, f1: 1320, dur: .5, gain: .22, type: 'sine' }); tone({ f0: 1980, f1: 1980, dur: .6, gain: .16, type: 'sine', delay: .03 }); tone({ f0: 2640, f1: 2640, dur: .45, gain: .1, delay: .06 }); }
          else { tone({ f0: 760, f1: 520, dur: .13, gain: .2, type: 'square', lp: 2500 }); noise({ dur: .06, gain: .12, f0: 3000, f1: 1500 }); } break;
        case 'shield_break': noise({ dur: .55, gain: .35, f0: 5000, f1: 300, q: .6 }); [1500, 1900, 2300].forEach((f, i) => tone({ f0: f, f1: f * .6, dur: .4, gain: .12, delay: i * .03 })); tone({ f0: 160, f1: 40, dur: .5, gain: .45 }); break;
        case 'dodge': noise({ dur: .16, gain: .13, f0: 1200, f1: 3500, q: 1 }); break;
        case 'jump': tone({ f0: 300, f1: 520, dur: .09, gain: .1, type: 'triangle' }); break;
        case 'double_jump': tone({ f0: 460, f1: 900, dur: .12, gain: .12, type: 'triangle' }); noise({ dur: .08, gain: .06, f0: 2500, f1: 4500 }); break;
        case 'land': if (ev.speed > .12) tone({ f0: 110, f1: 55, dur: .12, gain: Math.min(.3, ev.speed * .8), type: 'sine' }); break;
        case 'slam_start': tone({ f0: 500, f1: 900, dur: .15, gain: .12, type: 'triangle' }); break;
        case 'slam_dive': tone({ f0: 1000, f1: 180, dur: .35, gain: .13, type: 'sawtooth', lp: 1800 }); break;
        case 'slam_land': tone({ f0: 95, f1: 28, dur: .55, gain: .65, type: 'sine' }); noise({ dur: .4, gain: .35, f0: 2500, f1: 120, q: .5, type: 'lowpass' }); break;
        case 'grab_start': noise({ dur: .08, gain: .08, f0: 1500, f1: 2500 }); break;
        case 'grab_hit': tone({ f0: 400, f1: 250, dur: .08, gain: .22, type: 'square', lp: 1800 }); break;
        case 'throw': noise({ dur: .2, gain: .2, f0: 600, f1: 2800, q: 1 }); tone({ f0: 130, f1: 50, dur: .25, gain: .4 }); break;
        case 'charge_start': tone({ f0: 180, f1: 620, dur: .26, gain: .1, type: 'sawtooth', lp: 1500 }); break;
        case 'charge_ready': tone({ f0: 880, f1: 880, dur: .12, gain: .14, type: 'square', lp: 3000 }); break;
        case 'charge_full': tone({ f0: 1175, f1: 1175, dur: .16, gain: .14, type: 'square', lp: 3000 }); tone({ f0: 1760, f1: 1760, dur: .16, gain: .08, delay: .06 }); break;
        case 'charge_release': tone({ f0: 300, f1: 90, dur: .25, gain: .18, type: 'sawtooth', lp: 1200 }); break;
        case 'ultimate_ready': {                                   // only the human player's own meter gets the fanfare
          const f = m.fighters[ev.id]; if (!f || f.controller !== 'human') break;
          [523, 659, 784, 1047, 1319].forEach((fr, i) => { tone({ f0: fr, f1: fr, dur: .3, gain: .15, delay: i * .07, type: 'triangle' }); tone({ f0: fr * 2, f1: fr * 2, dur: .2, gain: .05, delay: i * .07 + .02, type: 'sine' }); });
          tone({ f0: 1568, f1: 1568, dur: .6, gain: .1, delay: .38, type: 'sine' }); break; }
        case 'perfect_dodge': { const f = m.fighters[ev.id]; if (f && f.controller === 'human') tone({ f0: 1400, f1: 2100, dur: .12, gain: .1, type: 'sine' }); break; }
        case 'sudden_death': [220, 185, 165, 110].forEach((fr, i) => tone({ f0: fr, f1: fr * .98, dur: .45, gain: .2, delay: i * .22, type: 'sawtooth', lp: 1200 })); break;
        case 'ko': tone({ f0: 900, f1: 60, dur: .7, gain: .3, type: 'sawtooth', lp: 2500 }); noise({ dur: .5, gain: .3, f0: 4000, f1: 150, q: .5 }); tone({ f0: 70, f1: 25, dur: .7, gain: .5 }); break;
        case 'respawn': tone({ f0: 300, f1: 1200, dur: .45, gain: .1, type: 'sine' }); break;
        case 'punished': tone({ f0: 500, f1: 300, dur: .12, gain: .12, type: 'square', lp: 1500 }); break;
        case 'cutscene_start': tone({ f0: 80, f1: 300, dur: 1.2, gain: .2, type: 'sawtooth', lp: 900 }); break;
        case 'match_over': [523, 659, 784, 1047].forEach((f, i) => tone({ f0: f, f1: f, dur: .4, gain: .13, delay: i * .12, type: 'triangle' })); break;
        case 'ability': {
          const def = LR.characters.get(ev.character), slot = def[ev.slot];
          if (slot && slot.audio && slot.audio.cast && LR.audio.cues.has(slot.audio.cast)) LR.audio.cues.get(slot.audio.cast)(ev, synth);
          else if (ev.slot === 'ranged') { tone({ f0: 700, f1: 350, dur: .1, gain: .12, type: 'triangle' }); noise({ dur: .1, gain: .07, f0: 1500, f1: 3000 }); }
          else if (ev.slot === 'splash') { tone({ f0: 220, f1: 110, dur: .3, gain: .3, type: 'sawtooth', lp: 1500 }); noise({ dur: .2, gain: .2, f0: 2500, f1: 500 }); }
          break; }
      }
    }

    return {
      /* battle-HUD sounds: ids come from hud/model.js (`h.sounds`), cues live in audio/hudsounds.js; volume = Notification volume (UI ids use Interface volume) */
      playHud(ids, st) {
        if (!ensure() || !LR.audio.hudCues) return; budget = Math.max(budget, 6);
        for (const id of ids) { const c = LR.audio.hudCues[id]; if (!c) continue; if (id.indexOf('ui_') !== 0 && id !== 'timer_tick' && LR.audio.music && LR.audio.music.duck) LR.audio.music.duck(.5, 1.8);  /* announcements (ultimate ready / timer / countdown / FIGHT / KO ...) dip the music */ const v = id.indexOf('ui_') === 0 ? (st.uiVolume == null ? 1 : st.uiVolume) : (st.notifyVolume == null ? 1 : st.notifyVolume); if (v <= 0) continue; try { c(synth, v); } catch (e) { /* never let audio break the game */ } }
      },
      handleEvents(evs, m) {
        if (!ensure()) return;
        const D = LR.audio.duck; D.cur += (D.target - D.cur) * .1;                         // smooth duck / restore of the normal audio while an ultimate song plays
        master.gain.value = S.volume * (S.sfxVolume == null ? 1 : S.sfxVolume) * .55 * D.cur * (S.soundOn === false ? 0 : 1); budget = 10;
        if (LR.audio.buses) { LR.audio.buses.bgm.gain.value = S.volume * D.cur; if (LR.audio.ultMusic) LR.audio.ultMusic.tick(S); }
        for (const ev of evs) {
          if (LR.audio.music && LR.audio.music.duck && (ev.type === 'cutscene_start' || (ev.type === 'ability' && ev.slot === 'ultimate'))) LR.audio.music.duck(.5, 2.6);      // an ultimate's effects dip the music
          if (ev.type === 'cutscene_start') { const def = LR.characters.get(ev.character); if (def.ultimate.audio && def.ultimate.audio.dialogue && LR.audio.cues.has(def.ultimate.audio.dialogue)) LR.audio.cues.get(def.ultimate.audio.dialogue)(ev, synth); }
          try { play(ev, m); const L = listeners[ev.type]; if (L) for (const fn of L) fn(ev, synth, m); } catch (e) { /* never let audio break the game */ if (LR.audio.onError) LR.audio.onError(e, ev); }
        }
      }
    };
  };
})();
