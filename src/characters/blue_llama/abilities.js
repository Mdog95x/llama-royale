/* ==== characters/blue_llama/abilities.js — Blue Llama's custom abilities (PURE) ====
   Plain data manipulation only (entities / zones / cutscene) — no meshes, no DOM, no Math.random (uses the match's seeded rng).
     bean_grenade        Q  lobbed can of beans: explodes on a fighter / surface / expiry, leaves a slippery puddle
     officer_down        E  diving tackle (ground or air; the air version is also a recovery move)
     indecent_exposure   passive: after enough damage the uniform comes off -> +speed, +attack speed, -knockback resistance
     beans_of_mass_destruction  F  cutscene -> mounted bean cannon (player-aimed) + falling cans + finale blast
   Every number comes from the character's config block (characters/blue_llama/character.js).
   NOTE: nothing here (or in Blue's visuals / audio) involves gas or digestive humour. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, U = LR.util;
  const ab = id => LR.abilities.get(id);
  const lerp = (a, b, t) => a + (b - a) * t;

  /* Where does a lobbed shot land? Humans: camera pitch (aim.y). Bots: distance to their target (aim.d). Else: middle. */
  function lobRange(aim, R, fallback) {
    if (aim && aim.y != null) return lerp(R[0], R[1], U.clamp((aim.y + .9) / 1.1, 0, 1));
    if (aim && aim.d != null) return U.clamp(aim.d, R[0], R[1]);
    return fallback != null ? U.clamp(fallback, R[0], R[1]) : (R[0] + R[1]) / 2;
  }
  /* A ballistic arc from (x,y) that lands `D` away at ground level after T frames (gravity g per frame^2). */
  function arc(D, T, g, y0) { return { speed: D / T, vy: g * T / 2 - y0 / T }; }

  /* ---------------- Q: Bean Grenade ---------------- */
  LR.abilities.register('bean_grenade', {
    slots: ['ranged'],
    start(m, f, c, intent) {
      let ax, az;
      const aim = intent && intent.aim;
      if (aim && (aim.x || aim.z)) { ax = aim.x; az = aim.z; } else { ax = Math.sin(f.ang); az = Math.cos(f.ang); }
      const l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
      f.ang = Math.atan2(ax, az); f.faceWant = f.ang;
      const D = lobRange(aim, c.range), a = arc(D, c.flight, c.gravity, c.spawnHeight);
      sim.spawnEntity(m, {
        type: 'linear', owner: f.id,
        x: f.x + ax * c.spawnForward, y: f.y + c.spawnHeight, z: f.z + az * c.spawnForward,
        vx: ax * a.speed, vz: az * a.speed, vy: a.vy, yaw: f.ang, life: c.flight + 30, gravity: c.gravity,
        shape: c.shape, bounds: { type: 'radial', margin: 12 }, despawnOnHit: true,
        visual: { id: 'bean_can', small: true, spin: .3 },
        explode: Object.assign({ onExpire: true, after: 'bean_grenade' }, c.explosion)
      });
    },
    /* follow-up after any bean explosion that carries a `puddle` block (grenade, shells, falling cans) */
    detonated(m, e, c) {
      const P = c.puddle;
      if (!P) return;
      const floor = sim.floorBelow(m, { x: e.x, y: e.y + .6, z: e.z });
      if (floor === -Infinity || e.y - floor > 5) return;             // exploded over the void: no puddle
      sim.spawnZone(m, e.owner, e.x, floor, e.z, { kind: P.kind, radius: P.radius, accel: P.accel, decel: P.decel }, P.life, P.cap);
      sim.emit(m, { type: 'bean_puddle', owner: e.owner, x: e.x, y: floor, z: e.z, radius: P.radius });
    }
  });

  /* ---------------- E: Officer Down ---------------- */
  LR.abilities.register('officer_down', {
    slots: ['splash'],
    canStart(m, f, c) { return f.state === 'neutral' && (f.ground || !f.airAbil); },    // one air tackle per airtime
    start(m, f, c, n) {
      const air = !f.ground, T = air ? c.air : c.ground;
      let intent = n;
      if (air) {
        f.airAbil = true;
        const r = Math.hypot(f.x, f.z);
        /* no stick input while off the stage / low: dive back toward the middle (recovery) */
        if (!(n.mx || n.mz) && (r > m.arena.radius * .8 || f.y < -1)) intent = Object.assign({}, n, { mx: -f.x / (r || 1), mz: -f.z / (r || 1) });
      }
      const total = T.windup + T.active;
      const mv = {
        id: 'officer_down', animation: 'tackle', windup: T.windup, active: T.active, recovery: T.recovery, landingLag: c.landingLag,
        advance: { speed: T.speed, frames: total }, float: air ? { frames: total, vy: T.floatVy } : null, hit: c.hit
      };
      sim.beginMove(m, f, intent, 'tackle', mv, { assist: air ? 0 : 2.8 });
      sim.emit(m, { type: 'tackle', id: f.id, air, x: f.x, y: f.y, z: f.z });
    }
  });

  /* ---------------- passive: Indecent Exposure ---------------- */
  function expose(m, f, frames) {
    const p = f.p;
    if (!(p.exp > 0)) sim.emit(m, { type: 'exposure_on', id: f.id, x: f.x, y: f.y, z: f.z });
    p.exp = Math.max(p.exp || 0, frames); p.acc = 0;
  }
  LR.abilities.register('indecent_exposure', {
    slots: ['passive'],
    expose,
    tick(m, f, c) {
      const p = f.p;
      if (p.last == null) { p.last = f.dmg; p.acc = 0; p.exp = 0; p.eat = 0; }
      if (f.dmg > p.last && !(p.exp > 0)) p.acc += f.dmg - p.last;        // only damage taken while dressed counts
      p.last = f.dmg;
      if (p.exp > 0) {
        if (--p.exp === 0) sim.emit(m, { type: 'exposure_off', id: f.id, x: f.x, y: f.y, z: f.z });
      } else if (p.acc >= c.threshold) expose(m, f, c.duration);
      const on = p.exp > 0;
      f.mod.speed = on ? c.speed : 0; f.mod.atk = on ? c.attackSpeed : 0; f.mod.res = on ? -c.resistance : 0;
      if (p.eat > 0) { if (f.state !== 'neutral') p.eat = 0; else p.eat--; }   // cosmetic spoonful of beans after the ultimate
    }
  });

  /* ---------------- F: Beans of Mass Destruction ---------------- */
  const cannonEnt = (m, f) => m.entities.find(e => e.id === f.p.cannon) || null;
  const nearestFoe = (m, f) => sim.nearest(m, f);

  /* a bean shell leaves the cannon barrel */
  function fireShell(m, f, c, aimAng, D) {
    const C = c.cannon, S = C.shell, ang = aimAng + (m.rng() - .5) * C.spread, d = D * (1 + (m.rng() - .5) * .14);
    const a = arc(d, C.flight, C.gravity, C.barrelHeight), sx = Math.sin(ang), sz = Math.cos(ang);
    f.p.fired = (f.p.fired || 0) + 1;
    const puddle = f.p.fired % S.puddleEvery === 0 ? S.puddle : null;
    sim.spawnEntity(m, {
      type: 'linear', owner: f.id, x: f.x + sx * C.barrelLength, y: f.y + C.barrelHeight, z: f.z + sz * C.barrelLength,
      vx: sx * a.speed, vz: sz * a.speed, vy: a.vy, yaw: ang, life: C.flight + 24, gravity: C.gravity,
      shape: S.shape, bounds: { type: 'radial', margin: 14 }, despawnOnHit: true,
      visual: { id: 'bean_can', small: true, shell: true, spin: .45 },
      explode: Object.assign({ onExpire: true, puddle, after: puddle ? 'bean_grenade' : null }, S.explosion)
    });
    sim.emit(m, { type: 'cannon_fire', id: f.id, x: f.x + sx * C.barrelLength, y: f.y + C.barrelHeight, z: f.z + sz * C.barrelLength, dx: sx, dz: sz });
  }

  /* a giant can falls from the sky onto a marked spot (visible warning ring for the whole fall = dodge window) */
  function dropCan(m, f, c) {
    const C = c.cannon, K = C.can, A = m.arena;
    let tx, tz;
    const foes = m.fighters.filter(o => o !== f && sim.alive(o) && o.y > -2);
    if (foes.length && m.rng() < K.aimedChance) {
      const o = foes[Math.floor(m.rng() * foes.length) % foes.length];
      tx = o.x + (m.rng() - .5) * K.jitter * 2; tz = o.z + (m.rng() - .5) * K.jitter * 2;
    } else {
      const r = Math.sqrt(m.rng()) * A.radius * .85, a = m.rng() * Math.PI * 2; tx = Math.sin(a) * r; tz = Math.cos(a) * r;
    }
    const rr = Math.hypot(tx, tz), lim = A.radius * .9;
    if (rr > lim) { tx *= lim / rr; tz *= lim / rr; }
    const floor = sim.floorBelow(m, { x: tx, y: 60, z: tz });
    if (floor === -Infinity) return;
    sim.spawnEntity(m, {
      type: 'linear', owner: f.id, x: tx, y: floor + K.fallFrames * K.fallSpeed, z: tz, vx: 0, vz: 0, vy: -K.fallSpeed, yaw: 0, life: K.fallFrames + 20,
      shape: K.shape, bounds: { type: 'none' }, despawnOnHit: true,
      visual: { id: 'bean_can', giant: true, target: { x: tx, y: floor, z: tz }, fall: K.fallFrames, radius: K.explosion.radius },
      explode: Object.assign({ onExpire: true, after: 'bean_grenade' }, K.explosion)
    });
    f.p.cans = (f.p.cans || 0) + 1;
    sim.emit(m, { type: 'can_drop', id: f.id, x: tx, y: floor, z: tz });
  }

  LR.abilities.register('beans_of_mass_destruction', {
    slots: ['ultimate'],
    canStart(m, f) { return sim.floorBelow(m, f) > -Infinity && !m.entities.some(e => e.owner === f.id && e.visual && e.visual.id === 'bean_cannon'); },
    start(m, f, c) {
      m.cutscene = { owner: f.id, t: 0, frames: c.cutscene.frames };
      f.hitCount = {};
      sim.emit(m, { type: 'cutscene_start', owner: f.id, character: f.character });
    },
    cutsceneEnd(m, f, c) {
      const C = c.cannon, fl = sim.floorBelow(m, f);
      if (fl > -Infinity) { f.y = fl; f.ground = true; f.vy = 0; }
      f.vx = f.vz = f.kx = f.kz = 0;
      sim.enter(m, f, 'ult', null, true);
      f.ult = C.frames; f.inv = 0;
      f.p.cAng = f.ang; f.p.cD = (C.range[0] + C.range[1]) / 2; f.p.fired = 0; f.p.cans = 0;
      const ent = sim.spawnEntity(m, {
        type: 'linear', owner: f.id, x: f.x, y: f.y, z: f.z, vx: 0, vz: 0, yaw: f.ang, life: C.frames + C.sinkFrames + 6,
        shape: null, bounds: { type: 'none' }, despawnOnHit: false,
        visual: { id: 'bean_cannon', phase: 'fire', k: 1, range: f.p.cD, warn: 0, finale: C.finale.radius, shell: C.shell.explosion.radius }
      });
      f.p.cannon = ent.id;
      ab('indecent_exposure').expose(m, f, c.exposureFrames);
      sim.emit(m, { type: 'cutscene_end', owner: f.id });
      sim.emit(m, { type: 'cannon_up', id: f.id, x: f.x, y: f.y, z: f.z });
    },
    /* every frame the owner is mounted on the cannon: steer, fire, drop cans */
    tickState(m, f, c, n) {
      const C = c.cannon, p = f.p, ent = cannonEnt(m, f), t = C.frames - f.ult;
      const [foe, fd] = nearestFoe(m, f);
      let ax = 0, az = 0, D;
      if (n.aim && (n.aim.x || n.aim.z)) { ax = n.aim.x; az = n.aim.z; }
      else if (foe) { ax = foe.x - f.x; az = foe.z - f.z; }
      else { ax = Math.sin(p.cAng); az = Math.cos(p.cAng); }
      D = lobRange(n.aim, C.range, foe ? fd : null);
      const want = Math.atan2(ax, az);
      p.cAng = U.wrapAngle(p.cAng + U.clamp(U.wrapAngle(want - p.cAng), -C.turnRate, C.turnRate));     // the cannon swings slowly: foes can run out of the line
      p.cD += U.clamp(D - p.cD, -C.rangeRate, C.rangeRate);
      f.ang = p.cAng; f.faceWant = p.cAng; f.atkAng = p.cAng;
      if (ent) { ent.yaw = p.cAng; ent.visual.range = p.cD; ent.visual.warn = f.ult <= C.warnFrames ? 1 - f.ult / C.warnFrames : 0; }
      if (t >= C.startDelay && (t - C.startDelay) % C.fireEvery === 0) fireShell(m, f, c, p.cAng, p.cD);
      if (t >= C.canStart && (t - C.canStart) % C.canEvery === 0 && p.cans < C.canMax) dropCan(m, f, c);
      if (f.ult === C.warnFrames) sim.emit(m, { type: 'cannon_warn', id: f.id, x: f.x, y: f.y, z: f.z, radius: C.finale.radius });
    },
    /* the finale: one huge blast around the cannon, then it sinks into the ground */
    finish(m, f, c) {
      const C = c.cannon, F = C.finale, ent = cannonEnt(m, f);
      sim.emit(m, { type: 'explosion', x: f.x, y: f.y + 1, z: f.z, radius: F.radius, fx: 'bean_finale', owner: f.id });
      sim.emit(m, { type: 'shake', amount: F.shake.amount, scope: 'global', ids: [f.id] });      // F.shake is {amount, scope, onShield}: passing the object made the camera NaN (the 'light-blue screen' bug)
      sim.areaHit(m, f, f.x, f.y + 1, f.z, F, { x: Math.sin(f.ang), z: Math.cos(f.ang) });
      for (let i = 0; i < F.puddles; i++) {                       // splatter ring
        const a = i / F.puddles * Math.PI * 2 + f.p.cAng, r = F.radius * .62;
        const x = f.x + Math.sin(a) * r, z = f.z + Math.cos(a) * r;
        if (Math.hypot(x, z) < m.arena.radius - 1) ab('bean_grenade').detonated(m, { owner: f.id, x, y: f.y, z }, { puddle: F.puddle });
      }
      if (ent) { ent.visual.phase = 'sink'; ent.life = C.sinkFrames; ent.age = 0; }
      f.p.eat = c.eat.frames; f.p.cannon = null;
      sim.emit(m, { type: 'cannon_end', id: f.id, x: f.x, y: f.y, z: f.z });
    }
  });

  /* ---------------- AI profile: close-range brawler / grappler ---------------- */
  LR.aiProfiles.register('brawler', Object.freeze(Object.assign({}, LR.aiProfiles.get('default'), {
    meleeRange: 2.4, closeSlow: 1.7, heavyW: .2, grabW: .14, comboW: .5, heavyHold: [22, 44],
    splashRange: 7, splashProb: .035,                     // officer down closes distance
    rangedMin: 4.5, rangedMax: 15, rangedProb: .028,
    ultRange: 8, ultProb: .07
  })));
})();
