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
        const out = ctx.destination, gate = ctx.createGain();
        /* master LIMITER on every synthesised sound + ultimate song (the recorded soundtrack bypasses it): no clipping, no ultimate louder than the rest */
        let lim = null; try { lim = ctx.createDynamicsCompressor(); lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .22; gate.connect(lim); lim.connect(out); } catch (e) { gate.connect(out); }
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
      out.connect(g); g.connect(panTo(o.pan, t + o.dur + .05)); osc.start(t); osc.stop(t + o.dur + .02);
    }
    /* noise: {dur, gain, f0, f1, q, type, delay} — filtered noise with a sweeping centre frequency */
    function noise(o) {
      if (!ctx || budget <= 0) return; budget--;
      const t = ctx.currentTime + (o.delay || 0), src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = noiseBuf; f.type = o.type || 'bandpass'; f.Q.value = o.q || 1; f.frequency.setValueAtTime(o.f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1 || o.f0), t + o.dur);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.gain, t + (o.attack || .004)); g.gain.exponentialRampToValueAtTime(.0001, t + o.dur);
      src.connect(f); f.connect(g); g.connect(panTo(o.pan, t + o.dur + .05)); src.start(t, Math.random() * .5); src.stop(t + o.dur + .02);
    }
    /* spatial audio: a stereo pan (-1 left .. 1 right) from the sound's screen position (LR.audio.panOf, set by main.js); centre if unknown */
    function panTo(pan, until) {
      if (!pan || !ctx.createStereoPanner) return master;
      try { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(master); return p; } catch (e) { return master; }
    }
    const synth = { tone, noise, get ctx() { return ctx; } };

    const WHOOSH = { jab: [.09, .10, 900, 2200], cross: [.1, .11, 800, 2000], hook: [.16, .14, 500, 1500], heavy: [.24, .2, 300, 1200], run_attack: [.2, .16, 450, 1700], air_attack: [.2, .14, 600, 1600] };
    const HIT = { light: [150, 60, .22, .06], medium: [140, 50, .3, .09], heavy: [120, 40, .42, .14], finisher: [110, 35, .5, .18], slam: [100, 35, .5, .16], throw: [110, 40, .45, .14], projectile: [180, 80, .22, .05], splash: [160, 60, .26, .08], ultimate: [100, 35, .55, .18] };

    LR.audio.tables.WHOOSH = WHOOSH; LR.audio.tables.HIT = HIT;

    /* ---------------- combat sound design (all synthesised, original) ----------------
       Every impact is LAYERED: a sharp transient (filtered noise click), a body (pitched thump), a low sub (felt more than heard)
       and, for weapons, a material layer (metal ring / wooden knock). Each play gets a little random pitch + level variation, a
       stereo position from the screen, and a per-category limiter so a 4-player brawl never turns into mush. */
    const J = (s) => 1 + (Math.random() - .5) * (s || .12);                         // +-6% pitch / level variation
    const lastCat = {};
    const allow = (cat, gapMs) => { const now = ctx.currentTime * 1000; if (lastCat[cat] && now - lastCat[cat] < (gapMs || 35)) return false; lastCat[cat] = now; return true; };
    const panOf = ev => (LR.audio.panOf && ev && ev.x != null) ? LR.audio.panOf(ev.x, ev.y || 0, ev.z) : 0;
    const BLADE = /sword|blade|axe|knife|katana|scythe/, BLUNT = /baton|club|stock|pipe|wrench|hammer|shelf|cane|mug|table|furn/;
    const SFX = {
      light(p, pan) { const j = J(); noise({ dur: .035, gain: .22 * p, f0: 5200 * j, f1: 2200, q: .9, type: 'highpass', pan }); tone({ f0: 210 * j, f1: 95, dur: .09, gain: .3 * p, type: 'sine', pan }); tone({ f0: 900 * j, f1: 500, dur: .03, gain: .05 * p, type: 'square', lp: 2500, pan }); },
      medium(p, pan) { const j = J(); noise({ dur: .05, gain: .28 * p, f0: 4200 * j, f1: 1400, q: .8, type: 'highpass', pan }); tone({ f0: 170 * j, f1: 62, dur: .14, gain: .42 * p, type: 'sine', pan }); noise({ dur: .09, gain: .2 * p, f0: 1800, f1: 500, q: .9, pan }); tone({ f0: 85, f1: 42, dur: .18, gain: .3 * p, pan }); },
      heavy(p, pan) { const j = J(); noise({ dur: .05, gain: .36 * p, f0: 6000 * j, f1: 900, q: .7, type: 'highpass', pan }); tone({ f0: 140 * j, f1: 44, dur: .26, gain: .55 * p, type: 'sine', pan }); tone({ f0: 320 * j, f1: 80, dur: .13, gain: .18 * p, type: 'sawtooth', lp: 1300, pan }); tone({ f0: 62, f1: 26, dur: .45, gain: .55 * p, pan }); noise({ dur: .22, gain: .22 * p, f0: 2200, f1: 180, q: .5, type: 'lowpass', pan }); },
      devastating(p, pan) { SFX.heavy(p * 1.1, pan); const j = J(.06); noise({ dur: .7, gain: .38 * p, f0: 3200 * j, f1: 90, q: .4, type: 'lowpass', pan }); tone({ f0: 55 * j, f1: 20, dur: .9, gain: .75 * p }); tone({ f0: 2400 * j, f1: 2300, dur: .5, gain: .06 * p, type: 'sine', delay: .02, pan }); },
      blade(p, pan) { const j = J(.08); [1250, 1870, 2940].forEach((f, i) => tone({ f0: f * j, f1: f * j * .985, dur: .32 - i * .06, gain: (.11 - i * .025) * p, type: 'sine', pan })); noise({ dur: .07, gain: .18 * p, f0: 7000, f1: 3500, q: 1.2, type: 'highpass', pan }); },
      blunt(p, pan) { const j = J(.1); tone({ f0: 420 * j, f1: 260, dur: .07, gain: .16 * p, type: 'triangle', pan }); noise({ dur: .06, gain: .16 * p, f0: 1500 * j, f1: 700, q: 2.2, pan }); },
      swing(heavy, blade, pan) { const j = J(); if (blade) noise({ dur: heavy ? .2 : .12, gain: heavy ? .16 : .1, f0: 2600 * j, f1: 6500, q: 2.4, pan }); else noise({ dur: heavy ? .26 : .13, gain: heavy ? .2 : .1, f0: (heavy ? 280 : 700) * j, f1: heavy ? 1300 : 2100, q: 1.1, pan }); },
      launch(k, pan) { if (!allow('launch', 80)) return; noise({ dur: .32 + k * .2, gain: Math.min(.26, .1 + k * .14), f0: 900, f1: 4200, q: 1.4, delay: .03, pan }); },
      ground(sp, pan) { if (!allow('ground', 60)) return; const j = J(); tone({ f0: 95 * j, f1: 34, dur: .3, gain: Math.min(.55, .25 + sp * .6), type: 'sine', pan }); noise({ dur: .3, gain: Math.min(.3, .12 + sp * .3), f0: 1200 * j, f1: 120, q: .5, type: 'lowpass', pan }); },
      wall(sp, pan) { if (!allow('wall', 60)) return; const j = J(); tone({ f0: 120 * j, f1: 38, dur: .32, gain: Math.min(.6, .3 + sp * .5), pan }); noise({ dur: .14, gain: .26, f0: 3000 * j, f1: 600, q: .7, pan }); tone({ f0: 260 * j, f1: 120, dur: .1, gain: .12, type: 'square', lp: 1100, pan }); },
      critical(pan) {
        tone({ f0: 48, f1: 18, dur: 1.4, gain: .95 }); tone({ f0: 96, f1: 30, dur: .8, gain: .5 });
        noise({ dur: 1.0, gain: .45, f0: 4000, f1: 60, q: .35, type: 'lowpass', pan });
        for (let i = 0; i < 5; i++) noise({ dur: .05 + Math.random() * .05, gain: .2, f0: 5000 + Math.random() * 3000, f1: 2500, q: 1, type: 'highpass', delay: i * .045 + Math.random() * .03, pan });
        tone({ f0: 1800, f1: 3600, dur: .35, gain: .07, type: 'sawtooth', lp: 5000, delay: .05 });
      },
      ringout() { tone({ f0: 900, f1: 60, dur: .7, gain: .28, type: 'sawtooth', lp: 2500 }); noise({ dur: .6, gain: .32, f0: 4000, f1: 140, q: .5 }); tone({ f0: 62, f1: 22, dur: .95, gain: .7 }); tone({ f0: 1568, f1: 1568, dur: .5, gain: .07, delay: .15, type: 'triangle' }); }
    };
    /* character impact signatures (def.combat.sound): one extra layer on every melee hit so you can tell who is hitting by ear */
    const SIG = {
      fist(p, pan) { const j = J(); noise({ dur: .03, gain: .2 * p, f0: 3200 * j, f1: 1600, q: 3, pan }); tone({ f0: 75 * j, f1: 40, dur: .16, gain: .3 * p, type: 'sine', pan }); },                          // knuckle crack + meaty thud
      baton(p, pan) { SFX.blunt(p * 1.1, pan); tone({ f0: 620 * J(), f1: 540, dur: .05, gain: .06 * p, type: 'triangle', pan }); },                                                                     // hard rubber/wood knock
      blade(p, pan) { SFX.blade(p, pan); },
      nuclear(p, pan) { SFX.blade(p, pan); noise({ dur: .22, gain: .14 * p, f0: 2400 * J(), f1: 400, q: .5, type: 'lowpass', pan }); for (let i = 0; i < 4; i++) noise({ dur: .008, gain: .12 * p, f0: 6000, f1: 6000, q: 4, delay: .03 + i * .025 + Math.random() * .02, type: 'highpass', pan }); },   // flame whoosh + geiger ticks
      axe(p, pan) { const j = J(.06); tone({ f0: 980 * j, f1: 940, dur: .22, gain: .07 * p, type: 'triangle', pan }); tone({ f0: 1460 * j, f1: 1420, dur: .14, gain: .04 * p, type: 'sine', pan }); tone({ f0: 70 * j, f1: 34, dur: .24, gain: .32 * p, pan }); },   // heavy steel chop
      guitar(p, pan) { const j = J(.04), f = 82.4 * j; [1, 1.5, 2].forEach((r, i) => tone({ f0: f * r, f1: f * r * .99, dur: .3, gain: .06 * p, type: 'sawtooth', lp: 900 + 600 * p, pan, delay: i * .004 })); },   // a distorted power-chord stab
      authority(p, pan) { const j = J(.05); tone({ f0: 1320 * j, f1: 1320, dur: .05, gain: .05 * p, type: 'square', lp: 3500, pan }); tone({ f0: 990 * j, f1: 990, dur: .05, gain: .04 * p, type: 'square', lp: 3000, delay: .06, pan }); },   // electronic citation beep
      medical(p, pan) { const j = J(.1); tone({ f0: 500 * j, f1: 1300 * j, dur: .1, gain: .06 * p, type: 'triangle', pan }); tone({ f0: 2600 * j, f1: 2550, dur: .12, gain: .03 * p, type: 'sine', delay: .04, pan }); },   // cartoon boing + instrument ping
      explosive(p, pan) { noise({ dur: .18, gain: .2 * p, f0: 1600 * J(), f1: 120, q: .5, type: 'lowpass', pan }); tone({ f0: 90, f1: 30, dur: .22, gain: .28 * p, pan }); },                                   // a little pop
      yarn(p, pan) { const j = J(.15); tone({ f0: 300 * j, f1: 180, dur: .12, gain: .07 * p, type: 'triangle', pan }); noise({ dur: .1, gain: .07 * p, f0: 900 * j, f1: 400, q: 1.5, pan }); },                  // soft whump + twang
      gun(p, pan) { tone({ f0: 1900 * J(), f1: 1700, dur: .03, gain: .06 * p, type: 'square', lp: 4000, pan }); },                                                                                                // metal stock click
      smash(p, pan) { SIG.fist(p * 1.2, pan); for (let i = 0; i < 3; i++) tone({ f0: (3000 + Math.random() * 2500), f1: 2800, dur: .07, gain: .025 * p, type: 'sine', delay: .04 + i * .03, pan }); }        // a heavy smash with a glassy tinkle
    };
    SIG.rune = (p, pan) => { SFX.blade(p * .9, pan); tone({ f0: 1568 * J(.04), f1: 2093, dur: .07, gain: .04 * p, type: 'square', lp: 4500, delay: .03, pan }); };                                         // fantasy steel + a digital blip
    LR.audio.combat = SFX; LR.audio.signatures = SIG;
    const sigOf = (m, id) => { const f = m && id != null && m.fighters ? m.fighters[id] : null; const d = f && LR.characters.get(f.character); return d && d.combat && SIG[d.combat.sound]; };

    /* charging hum: one per charging fighter (max 3), pitch + brightness rise with the charge, a wobble at MAX; it stops the moment the
       fighter leaves the charge state (release, cancel, hit) */
    const hums = {};
    function humTick(m) {
      if (!m || !ctx) return;
      for (const id in hums) { const f = m.fighters[id], h = hums[id]; if (!f || f.state !== 'charge') { try { h.g.gain.setTargetAtTime(0, ctx.currentTime, .03); h.o1.stop(ctx.currentTime + .15); h.o2.stop(ctx.currentTime + .15); } catch (e) { /* stopped */ } delete hums[id]; } }
      for (const f of m.fighters) {
        if (f.state !== 'charge' || f.chargeT < 3) continue;
        const C = LR.sim.chargeCfg ? LR.sim.chargeCfg(LR.sim.defOf(f), !!f.chargeAir) : LR.balance.charge, c = Math.min(1, f.chargeT / C.max), mine = f.controller === 'human';
        let h = hums[f.id];
        if (!h) {
          if (Object.keys(hums).length >= 3) continue;
          const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), dest = panTo(panOf({ x: f.x, y: f.y, z: f.z }), 0);
          o1.type = 'sawtooth'; o2.type = 'square'; fl.type = 'lowpass'; fl.Q.value = 6; g.gain.value = 0;
          o1.connect(fl); o2.connect(fl); fl.connect(g); g.connect(dest); o1.start(); o2.start();
          h = hums[f.id] = { o1, o2, fl, g };
        }
        const t = ctx.currentTime, full = c >= 1, wob = full ? 1 + .04 * Math.sin(t * 40) : 1;
        h.o1.frequency.setTargetAtTime((90 + c * 240) * wob, t, .04); h.o2.frequency.setTargetAtTime((181 + c * 482) * wob, t, .04);
        h.fl.frequency.setTargetAtTime(300 + c * 2600 + (full ? 1200 : 0), t, .05);
        h.g.gain.setTargetAtTime((mine ? .07 : .035) * (.35 + c * .65), t, .05);
      }
    }

    function play(ev, m) {
      switch (ev.type) {
        case 'attack_start': { if (ev.move && LR.audio.tables.QUIET[ev.move]) break;
          { const f = m.fighters[ev.id], mv = f && f.act && f.act.move, fxn = (mv && mv.hit && mv.hit.fx) || '', hv = ev.kind === 'heavy';
            if (hv || BLADE.test(fxn)) { SFX.swing(hv, BLADE.test(fxn), panOf(ev)); break; } } const mv = ev.kind === 'combo' ? ['jab', 'cross', 'hook'][Math.min(2, (m.fighters[ev.id] ? m.fighters[ev.id].comboIdx : 0))] : ev.kind === 'run' ? 'run_attack' : ev.kind === 'air' ? 'air_attack' : ev.kind;
          const w = WHOOSH[ev.move] || WHOOSH[mv] || WHOOSH.jab; noise({ dur: w[0] + .04, gain: w[1], f0: w[2], f1: w[3], q: 1.2 }); break; }
        case 'hit': {
          const pan = panOf(ev), st = ev.strength, fxn = ev.fx || '', p = ev.spot === 'sweet' ? 1.15 : ev.spot === 'sour' ? .8 : 1;
          if (ev.armored) { if (allow('armor', 50)) tone({ f0: 300 * J(), f1: 180, dur: .08, gain: .18, type: 'square', lp: 1600, pan }); break; }
          if (!allow('hit:' + ev.target, 25)) break;                                    // never stack two impacts on the same victim in the same instant
          const cat = st === 'devastating' ? 'devastating' : (st === 'heavy' || st === 'finisher' || st === 'slam' || st === 'throw' || st === 'ultimate') ? 'heavy' : (st === 'medium' || st === 'splash') ? 'medium' : 'light';
          if (st === 'projectile' || HIT[fxn]) { const h = HIT[fxn] || HIT.projectile, j = J(); tone({ f0: h[0] * j, f1: h[1], dur: .14 + h[3], type: 'sine', gain: h[2], pan }); noise({ dur: .07 + h[3], gain: h[2] * .8, f0: 2600 * j, f1: 600, q: .8, type: 'lowpass', pan }); }
          else SFX[cat](p, pan);
          const sig = st !== 'projectile' && sigOf(m, ev.attacker), lv = cat === 'light' ? .8 : cat === 'medium' ? 1 : 1.25;
          if (sig) sig(lv, pan); else if (BLADE.test(fxn)) SFX.blade(lv, pan); else if (BLUNT.test(fxn)) SFX.blunt(lv, pan);
          if (ev.spot === 'sweet') tone({ f0: 1760 * J(.05), f1: 1700, dur: .18, gain: .06, type: 'triangle', pan });
          if (ev.launched) SFX.launch(ev.k || .4, pan);
          break; }
        case 'critical': SFX.critical(panOf(ev)); break;
        case 'ult_impact': if (allow('ultimp', 90)) { const pan = panOf(ev); tone({ f0: 58 * J(.06), f1: 24, dur: .55, gain: .5, pan }); noise({ dur: .35, gain: .22, f0: 3000, f1: 200, q: .5, type: 'lowpass', pan }); } break;   // a felt bass boom under the hit
        case 'momentum_strike': if (allow('mom', 120)) noise({ dur: .22, gain: .12, f0: 700, f1: 3800, q: 1.3, pan: panOf(ev) }); break;                                   // Green: a rushing whoosh
        case 'tick_perfect': tone({ f0: 1046 * (1 + (ev.n - 1) * .26), f1: 1046 * (1 + (ev.n - 1) * .26), dur: .06, gain: .06, type: 'square', lp: 5000, pan: panOf(ev) }); break;   // Clear: a rising game-tick blip
        case 'tick_lost': tone({ f0: 330, f1: 220, dur: .12, gain: .04, type: 'square', lp: 2000 }); break;
        case 'streak_spend': tone({ f0: 110, f1: 55, dur: .35, gain: .12, type: 'sawtooth', lp: 1200, pan: panOf(ev) }); noise({ dur: .3, gain: .08, f0: 3000, f1: 800, q: .7, pan: panOf(ev) }); break;   // Neon: amp feedback surge
        case 'tangle': if (allow('tangle', 80)) SIG.yarn(1, panOf(ev)); break;
        case 'ground_impact': case 'spike_bounce': SFX.ground(ev.speed || .4, panOf(ev)); break;
        case 'wall_impact': SFX.wall(ev.speed || .3, panOf(ev)); break;
        case 'tech': noise({ dur: .12, gain: .14, f0: 1500, f1: 5000, q: 1.2, pan: panOf(ev) }); tone({ f0: 900, f1: 1400, dur: .1, gain: .08, type: 'triangle', pan: panOf(ev) }); break;
        case 'charge_tier': { const f = m.fighters[ev.id]; const g = f && f.controller === 'human' ? 1 : .5; if (ev.tier >= 3) { tone({ f0: 1175, f1: 1175, dur: .16, gain: .14 * g, type: 'square', lp: 3000 }); tone({ f0: 1760, f1: 1760, dur: .3, gain: .1 * g, delay: .05 }); tone({ f0: 2349, f1: 2349, dur: .35, gain: .05 * g, delay: .1 }); } else tone({ f0: 660 + ev.tier * 220, f1: 660 + ev.tier * 220, dur: .09, gain: .08 * g, type: 'square', lp: 2600 }); break; }
        case 'charge_dir': tone({ f0: ev.dir === 'up' ? 700 : ev.dir === 'down' ? 380 : 520, f1: ev.dir === 'up' ? 1100 : ev.dir === 'down' ? 260 : 520, dur: .08, gain: .08, type: 'triangle' }); break;
        case 'charge_cancel': noise({ dur: .12, gain: .07, f0: 900, f1: 300, q: .8 }); break;
        case 'shield_hit':
          if (ev.perfect) { tone({ f0: 1320, f1: 1320, dur: .5, gain: .22, type: 'sine' }); tone({ f0: 1980, f1: 1980, dur: .6, gain: .16, type: 'sine', delay: .03 }); tone({ f0: 2640, f1: 2640, dur: .45, gain: .1, delay: .06 }); }
          else { tone({ f0: 760, f1: 520, dur: .13, gain: .2, type: 'square', lp: 2500 }); noise({ dur: .06, gain: .12, f0: 3000, f1: 1500 }); } break;
        case 'shield_break': noise({ dur: .55, gain: .35, f0: 5000, f1: 300, q: .6 }); [1500, 1900, 2300].forEach((f, i) => tone({ f0: f, f1: f * .6, dur: .4, gain: .12, delay: i * .03 })); tone({ f0: 160, f1: 40, dur: .5, gain: .45 }); break;
        case 'dodge': noise({ dur: .16, gain: .13, f0: 1200 * J(), f1: 3500, q: 1, pan: panOf(ev) }); break;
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
        case 'charge_full': break;                                                   // MAX is voiced by charge_tier 3
        case 'charge_release': { const j = J(); tone({ f0: (300 + (ev.frac || 0) * 200) * j, f1: 90, dur: .25, gain: .14 + (ev.frac || 0) * .08, type: 'sawtooth', lp: 1200 + (ev.frac || 0) * 1500, pan: panOf(m.fighters[ev.id]) }); break; }
        case 'ultimate_ready': {                                   // only the human player's own meter gets the fanfare
          const f = m.fighters[ev.id]; if (!f || f.controller !== 'human') break;
          [523, 659, 784, 1047, 1319].forEach((fr, i) => { tone({ f0: fr, f1: fr, dur: .3, gain: .15, delay: i * .07, type: 'triangle' }); tone({ f0: fr * 2, f1: fr * 2, dur: .2, gain: .05, delay: i * .07 + .02, type: 'sine' }); });
          tone({ f0: 1568, f1: 1568, dur: .6, gain: .1, delay: .38, type: 'sine' }); break; }
        case 'perfect_dodge': { const f = m.fighters[ev.id], g = f && f.controller === 'human' ? 1 : .45; tone({ f0: 1400, f1: 2100, dur: .12, gain: .1 * g, type: 'sine' }); tone({ f0: 2800, f1: 4200, dur: .18, gain: .05 * g, type: 'sine', delay: .04 }); noise({ dur: .2, gain: .06 * g, f0: 3000, f1: 8000, q: 2, delay: .02 }); break; }
        case 'sudden_death': [220, 185, 165, 110].forEach((fr, i) => tone({ f0: fr, f1: fr * .98, dur: .45, gain: .2, delay: i * .22, type: 'sawtooth', lp: 1200 })); break;
        case 'ko': SFX.ringout(); break;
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
        master.gain.value = S.volume * (S.sfxVolume == null ? 1 : S.sfxVolume) * .55 * D.cur * (S.soundOn === false ? 0 : 1); budget = 18;
        if (LR.audio.buses) { LR.audio.buses.bgm.gain.value = S.volume * D.cur; if (LR.audio.ultMusic) LR.audio.ultMusic.tick(S); }
        for (const ev of evs) {
          if (LR.audio.music && LR.audio.music.duck && (ev.type === 'cutscene_start' || (ev.type === 'ability' && ev.slot === 'ultimate'))) LR.audio.music.duck(.5, 2.6);      // an ultimate's effects dip the music
          if (ev.type === 'cutscene_start') { const def = LR.characters.get(ev.character); if (def.ultimate.audio && def.ultimate.audio.dialogue && LR.audio.cues.has(def.ultimate.audio.dialogue)) LR.audio.cues.get(def.ultimate.audio.dialogue)(ev, synth); }
          try { play(ev, m); const L = listeners[ev.type]; if (L) for (const fn of L) fn(ev, synth, m); } catch (e) { /* never let audio break the game */ if (LR.audio.onError) LR.audio.onError(e, ev); }
        }
        try { humTick(m); } catch (e) { /* charge hum is optional */ }
      }
    };
  };
})();
