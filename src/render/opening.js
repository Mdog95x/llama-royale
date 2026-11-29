/* ==== render/opening.js — opening cinematic DIRECTOR (BROWSER prototype; the timeline is data in config/cinematic.js) ====
   Plays LR.cinematic on the real Kahler Farms world with the real fighters:
     farm     aerial-to-ground camera over the empty farm, location titles
     intro    ONE visible fighter at its staging spot performs its real ultimate cutscene (fast-forwarded so the punchline lands in the shot),
              camera from the character's own cutscene camera data, freeze-frame + name reveal + voice-line subtitle + transition wipe
     montage  all thirteen in the yard, a fast cut to each as it fires a real ability, then everyone brawls
     group    two rows in front of the barn, pull-back, explosion + PT Cruisers, everyone charges, freeze on the final hit
     title    the frozen group shot under the title lockup
   Prototype only: the bespoke sets, props and animations in each shot's `storyboard` are for the Unreal production (LS_* sequences).
   Purely cosmetic: its match is private, never scored, never saved. Overlay = ui/cinematic.js, score = audio/cinemusic.js. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, STEP = 1000 / 60;
  LR.render.onEvent('intro_boom', (ev, c) => {
    const fx = c.fx, k = ev.big ? 1.4 : 1;
    fx.burst(ev.x, ev.y, ev.z, Math.round(46 * k), { color: [0xffe08a, 0xff8a1a, 0xff3b1a, 0xffffff], speed: 11 * k, size: .34 * k, life: 1.1, grav: 1.5, up: 3 });
    fx.burst(ev.x, ev.y, ev.z, 26, { color: [0x4a4038, 0x6b5d50, 0x2c2622], speed: 5 * k, size: .5 * k, life: 1.6, grav: -.6, up: 2 });
    fx.burst(ev.x, ev.y, ev.z, 30, { color: [0xe8c86a, 0xd4a93c], speed: 9, size: .18, life: 1.4, grav: 3, up: 4 });
    fx.ring('sphere', ev.x, ev.y, ev.z, 0xffb347, 1, 7 * k, .5, .75); fx.ring('ground', ev.x, .1, ev.z, 0xffd27a, 1, 9 * k, .6, .6);
    if (c.shock) c.shock.v = Math.max(c.shock.v, ev.calm ? 0 : 1);
  });

  LR.render.createOpening = function (o) {
    const gfx = o.gfx, overlay = o.overlay, CIN = LR.cinematic, S = LR.settings, ORDER = CIN.order;
    let boomed = false, m = null, t = 0, active = false, shotIdx = -1, shot = null, frozenUntil = -1, accum = 0, sub = -1, brains = null, done = false, camLast = null, prepared = false;
    const defOf = f => LR.characters.get(f.character), byChar = id => m.fighters.find(f => f.character === id);
    const lerp = (a, b, k) => a + (b - a) * k, lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)], ease = k => k * k * (3 - 2 * k);
    const ROWS = ORDER.map((id, i) => i < 7 ? [-9 + i * 3, -4.2] : [-7.5 + (i - 7) * 3, -7]);         // the group-shot formation (also where hidden fighters wait)

    function prepare() {
      if (prepared && m) return m;
      m = sim.createMatch({ arena: 'kahler_farms', ruleset: 'ffa', seed: 20261128, roster: ORDER.map(c => ({ character: c, controller: 'bot', difficulty: 'normal' })),
        match: { preset: 'custom', lives: 'unlimited', minutes: 0, ultFreq: 'standard', arenaSize: 'standard', farmChaos: 'off', props: true } });
      m.farm.on = false;
      m.fighters.forEach(f => park(f));
      gfx.reset(m, 0); prepared = true; return m;
    }
    function park(f) {
      const p = ROWS[ORDER.indexOf(f.character)];
      f.x = p[0]; f.z = p[1]; f.y = 0; f.vx = f.vz = f.vy = f.kx = f.kz = 0; f.ang = f.faceWant = f.atkAng = 0; f.ground = true;
      f.inv = 1e6; f.blink = 0; f.hitstop = 1e6; f.dmg = 0; f.stun = 0;
    }
    /* end whatever a fighter's ultimate left behind so the next shot starts clean */
    function clean(f) {
      if (!f) return;
      if (m.cutscene && m.cutscene.owner === f.id) m.cutscene = null;
      m.entities = m.entities.filter(e => e.owner !== f.id && e.ultOf !== f.id);
      m.emitters = m.emitters.filter(e => e.owner !== f.id);
      try { if (f.form) sim.endForm(m, f, 'ult_over'); } catch (e) { /* cosmetic */ }
      f.ultActive = false; f.ult = 0; f.ultCd = 0; f.meter = 0; f.ultReady = false; f.p = {}; f.status = null; f.slowT = 0; f.disgustT = 0; f.holdTarget = null; f.heldBy = null;
      try { sim.enter(m, f, 'neutral', null, true); } catch (e) { /* cosmetic */ }
      if (LR.timeScale != null) LR.timeScale = 1;
    }
    function step(intents) { sim.step(m, intents || {}); }
    function intent(extra) { return Object.assign(sim.neutralIntent(), extra); }
    function fire(f, slots) {                                                   // a real ability, whichever of the list the character has
      const d = defOf(f); for (const s of slots) { if (s === 'attack' || d[s]) { f.cd[s] = 0; return s === 'attack' ? intent({ attackPress: true, attackDown: true }) : intent({ [s]: true, aim: { x: Math.sin(f.ang), z: Math.cos(f.ang), d: 8 } }); } }
      return intent({ attackPress: true, attackDown: true });
    }
    function startUlt(f) {
      f.meter = 1e6; f.ultCd = 0; f.hitstop = 0; let g = 0;
      while (!m.cutscene && g++ < 6) step({ [f.id]: intent({ ultimate: true }) });
      return !!m.cutscene;
    }

    function enterShot(i) {
      const prev = shot; shotIdx = i; shot = CIN.shots[i]; sub = -1; frozenUntil = -1; boomed = false;
      if (prev && prev.kind === 'intro') { const p = byChar(prev.character); clean(p); park(p); }
      if (prev && (prev.kind === 'montage')) m.fighters.forEach(f => { clean(f); park(f); });
      if (shot.kind === 'intro') {
        const f = byChar(shot.character), [x, z, a] = shot.spot;
        clean(f); f.x = x; f.z = z; f.y = 0; f.ang = f.faceWant = f.atkAng = a; f.hitstop = 0; f.inv = 1e6;
        if (startUlt(f)) {
          const frames = m.cutscene.frames, want = Math.round(shot.ms / STEP * (shot.cutEnd || .82)), from = shot.cutFrom != null ? shot.cutFrom : Math.max(0, frames - want);
          for (let k = 0; k < from && m.cutscene; k++) step({});
        }
        m.events.length = 0;
      } else if (shot.kind === 'montage') {
        m.fighters.forEach((f, k) => { clean(f); const a = k / m.fighters.length * Math.PI * 2; f.x = Math.sin(a) * 9; f.z = Math.cos(a) * 9 - 1; f.y = 0; f.ang = f.faceWant = Math.atan2(-f.x, -1 - f.z); f.hitstop = 0; f.inv = 1e6; f.ground = true; });
        brains = m.fighters.map(f => LR.ai.createBrain(defOf(f).ai, 77 + f.id, 'hard'));
      } else if (shot.kind === 'group') {
        m.fighters.forEach(f => { clean(f); park(f); f.hitstop = 0; });
        brains = null;
      }
      if (o.onShot) o.onShot(shot);
    }

    /* ---- camera per shot ---- */
    function camera(local, k) {
      const s = shot;
      if (s.kind === 'farm') { const c = s.camera, e = ease(Math.min(1, k * 1.08)); return { pos: lerp3(c.from, c.to, e), look: lerp3(c.look0, c.look1, e), fov: lerp(c.fov[0], c.fov[1], e) }; }
      if (s.kind === 'intro') {
        const f = byChar(s.character), cc = defOf(f).ultimate.cutscene.camera || { startDist: 6, endDist: 4.5, lateral: .6, height: 1.5, zoomFrames: 60, fovFrom: 55, fovTo: 48 };
        const a = f.ang, kk = m.cutscene && m.cutscene.owner === f.id ? Math.min(1, m.cutscene.t / cc.zoomFrames) : 1, push = ease(k) * .9;
        const dd = cc.startDist - kk * (cc.startDist - cc.endDist) - push, lat = cc.lateral * kk + (s.character === 'gold_llama' ? Math.sin(k * 2.4) * 1.4 : 0);
        return camLast = { pos: [f.x + Math.sin(a) * dd + Math.cos(a) * lat, f.y + cc.height + .15, f.z + Math.cos(a) * dd - Math.sin(a) * lat], look: [f.x, f.y + cc.height - .1, f.z], fov: lerp(cc.fovFrom, cc.fovTo, kk) - (s.character === 'green_llama' && k > .35 && k < .5 ? 14 * Math.sin((k - .35) / .15 * Math.PI) : 0) };
      }
      if (s.kind === 'montage') {
        const f = m.fighters[Math.max(0, sub) % m.fighters.length], a = Math.atan2(-f.x, -1 - f.z) + .5, w = (local % s.cut) / s.cut;
        return { pos: [f.x + Math.sin(a) * (3.4 - w * .6), f.y + 1.6, f.z + Math.cos(a) * (3.4 - w * .6)], look: [f.x, f.y + 1.1, f.z], fov: 54 };
      }
      const e = ease(Math.min(1, (s.kind === 'title' ? 1 : k)));
      return { pos: lerp3([0, 2.2, 5.5], [0, 4.4, 13], e), look: [0, 1.6, -6], fov: 50 };
    }

    /* ---- one rendered frame ---- */
    function frame(dt) {
      if (!active || !m) return false;
      t += dt;
      if (t >= CIN.totalMs) { finish(); return false; }
      const at = CIN.at(t); if (CIN.shots.indexOf(at.shot) !== shotIdx) enterShot(CIN.shots.indexOf(at.shot));
      const s = shot, local = at.local, k = at.k, rm = !!S.reducedMotion;
      /* freeze-frames */
      let freeze = false;
      if (s.kind === 'intro' && local >= s.ms * s.freezeAt && local < s.ms * s.freezeAt + s.freezeMs) freeze = true;
      if ((s.kind === 'group' && local >= s.freezeAt) || s.kind === 'title') freeze = true;
      const extra = [];
      if (!freeze) {
        accum += dt; let n = 0;
        while (accum >= STEP && n++ < 3) {
          const it = {};
          if (s.kind === 'montage') {
            const ci = Math.floor(local / s.cut);
            if (ci !== sub) { sub = ci; if (ci < m.fighters.length) { const f = m.fighters[ci]; it[f.id] = fire(f, ['splash', 'ranged', 'special', 'special2']); } }
            for (const f of m.fighters) if (!it[f.id] && brains && sim.alive(f) && sub >= 3) it[f.id] = brains[f.id].think(m, f);
          } else if (s.kind === 'group') {
            if (local >= s.boomAt && !boomed) { boomed = true; extra.push({ type: 'intro_boom', x: -17, y: 4, z: -13.5, big: true, calm: rm }, { type: 'intro_boom', x: -6.5, y: 7, z: -17, calm: rm });
              const n0 = byChar('neon_llama'); try { const u = defOf(n0).ultimate; n0.ultActive = true; m.ultCtx = n0.id; LR.abilities.get(u.ability).cutsceneEnd(m, n0, u); m.ultCtx = null; } catch (e) { m.ultCtx = null; } }
            if (local >= s.chargeAt) for (const f of m.fighters) { const dz = f.z > -5.6 ? -1 : 1, dx = -f.x * .08; it[f.id] = intent({ mx: dx, mz: dz, attackPress: local - s.chargeAt < 40, attackDown: true }); f.hitstop = 0; }
          }
          step(it); accum -= STEP;
        }
        if (n > 3) accum = 0;
      } else accum = 0;
      const events = m.events.splice(0).concat(extra);
      const only = s.kind === 'intro' ? new Set([byChar(s.character).id]) : s.kind === 'farm' ? new Set() : null;
      const cam = Object.assign(camera(local, k), { clean: true, only });
      if (!rm && s.kind === 'intro' && Math.abs(local - s.ms * s.nameAt) < 20) events.push({ type: 'shake', amount: .5 });
      gfx.draw(m, events, 1, freeze ? 0 : dt / 1000, cam);
      if (overlay) overlay.update({ shot: s, local, k, t, freeze, def: s.character ? LR.characters.get(s.character) : null });
      if (LR.audio.cine) LR.audio.cine.tick(t);
      return true;
    }

    function start() { prepare(); active = true; done = false; t = 0; shotIdx = -1; shot = null; accum = 0; boomed = false; if (overlay) overlay.start(); if (LR.audio.cine) LR.audio.cine.start(0); }
    function finish() { if (!active) return; active = false; done = true; if (overlay) overlay.stop(); if (LR.audio.cine) LR.audio.cine.stop(1.2); if (m) m.fighters.forEach(f => clean(f)); if (LR.timeScale != null) LR.timeScale = 1; if (o.onEnd) o.onEnd(); }
    function skip() { if (!active) return; active = false; done = true; if (overlay) overlay.stop(); if (LR.audio.cine) LR.audio.cine.stop(.25); if (m) m.fighters.forEach(f => clean(f)); if (LR.timeScale != null) LR.timeScale = 1; }
    /* behind the opaque logo screens: draw the farm once so building + shader compilation never eat the cinematic */
    function warm(dt) { if (!m) return; m.events.length = 0; gfx.draw(m, [], 1, dt / 1000, { pos: [-6, 34, 56], look: [-10, 2, -10], fov: 48, clean: true, only: new Set() }); }
    function release() { m = null; prepared = false; shot = null; shotIdx = -1; }
    return { prepare, start, frame, skip, warm, release, get active() { return active; }, get done() { return done; }, get t() { return t; }, get match() { return m; }, get shot() { return shot; } };
  };
})();
