/* ==== characters/black_llama/abilities.js — Black Llama's three custom abilities (PURE) ====
   Everything here is plain data manipulation (entities / emitters / cutscene) — no meshes, no DOM, no Math.random.
     critical_mass   Q  radioactive orb: falls in a shallow arc, detonates on a fighter or any solid surface
     ladder_spin     E  summons an aluminium stepladder and spins it 360 degrees around the owner
     nkj_tornado     F  ultimate: cutscene -> Amish-powered tornado that drifts, pulls, ticks damage, then launches
   Every number comes from the character's config block (see characters/black_llama/character.js).        */
(function () {
  const LR = globalThis.LR, sim = LR.sim, U = LR.util, TAU = Math.PI * 2;

  /* ---------------- Q: Critical Mass ---------------- */
  LR.abilities.register('critical_mass', {
    slots: ['ranged'],
    start(m, f, c, intent) {
      let ax, az;
      if (intent && intent.aim) { ax = intent.aim.x; az = intent.aim.z; } else { ax = Math.sin(f.ang); az = Math.cos(f.ang); }
      const l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
      f.ang = Math.atan2(ax, az);
      sim.spawnEntity(m, {
        type: 'linear', owner: f.id,
        x: f.x + ax * c.spawnForward, y: f.y + c.spawnHeight, z: f.z + az * c.spawnForward,
        vx: ax * c.speed, vz: az * c.speed, yaw: f.ang, life: c.life, gravity: c.gravity,
        shape: c.shape, bounds: { type: 'radial', margin: 10 }, despawnOnHit: true,
        visual: { id: c.visual.id, color: c.visual.color },
        explode: Object.assign({ onExpire: true }, c.explosion)
      });
    }
  });

  /* ---------------- E: Living Room Ladder ---------------- */
  function ladderEntity(m, e) { return m.entities.find(x => x.id === e.entity) || null; }
  function endLadder(m, e) { const l = ladderEntity(m, e); if (l) l.life = 1; }   // entity expires on its own next tick

  LR.abilities.register('ladder_spin', {
    slots: ['splash'],
    start(m, f, c) {
      const L = c.ladder, total = L.summonFrames + L.spinFrames + L.vanishFrames;
      const ent = sim.spawnEntity(m, {
        type: 'linear', owner: f.id, x: f.x, y: f.y, z: f.z, vx: 0, vz: 0, yaw: f.ang, life: total + 2,
        shape: null, bounds: { type: 'none' }, despawnOnHit: false,
        visual: { id: 'ladder', phase: 'summon', spin: null, k: 0, reach: L.reach }
      });
      m.emitters.push({ id: m.nextId++, ability: 'ladder_spin', owner: f.id, t: 0, entity: ent.id, a0: f.ang, dir: L.direction, params: c, hits: {} });
      sim.emit(m, { type: 'ladder_summon', id: f.id, x: f.x, y: f.y, z: f.z });
    },
    tickEmitter(m, e) {
      const f = m.fighters[e.owner], c = e.params, L = c.ladder, ent = ladderEntity(m, e);
      const S = L.summonFrames, P = L.spinFrames, V = L.vanishFrames;
      /* the ladder is cancelled if its owner is knocked out, stunned, grabbed, dodges, starts the ultimate... */
      if (!f || !sim.alive(f) || f.state !== 'neutral' || f.splashT <= 0) { endLadder(m, e); return true; }
      e.t++;
      const t = e.t;
      if (ent) { ent.x = f.x; ent.y = f.y; ent.z = f.z; }
      if (t <= S) { if (ent) { ent.visual.phase = 'summon'; ent.visual.k = t / S; ent.yaw = e.a0; } return false; }
      if (t > S + P) {
        if (ent) { ent.visual.phase = 'vanish'; ent.visual.k = (t - S - P) / V; }
        if (t >= S + P + V) { endLadder(m, e); return true; }
        return false;
      }
      /* spin: full 360 degrees over P frames; every opponent whose bearing the ladder sweeps across is hit once */
      const q = (t - S) / P, step = TAU / P, ang = e.a0 + e.dir * q * TAU;
      if (ent) { ent.visual.phase = 'spin'; ent.visual.k = q; ent.yaw = ang; }
      const reach = L.reach;
      for (const o of m.fighters) {
        if (o === f || !sim.alive(o) || o.inv > 0 || e.hits[o.id]) continue;
        const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz);
        if (d > reach + L.thickness || Math.abs(o.y - f.y) > L.vertical) continue;
        const bearing = Math.atan2(dx, dz);
        if (d > .35 && Math.abs(U.wrapAngle(bearing - ang)) > L.halfArc + step * .75) continue;
        e.hits[o.id] = 1;
        const dir = d > .05 ? { x: dx / d, z: dz / d } : { x: Math.sin(ang), z: Math.cos(ang) };
        sim.resolveHit(m, f, o, sim.makeHit(c, { dir, strength: 'heavy', fx: 'ladder', melee: true, hitstop: c.hitstop }));
      }
      return false;
    }
  });

  /* ---------------- F: NKJ Avengers Assemble ---------------- */
  function tornadoEntity(m, e) { return m.entities.find(x => x.id === e.entity) || null; }

  LR.abilities.register('nkj_tornado', {
    slots: ['ultimate'],
    canStart(m, f) { return !m.emitters.some(e => e.ability === 'nkj_tornado' && e.owner === f.id); },   // one tornado per owner: no stacking damage
    start(m, f, c) {
      m.cutscene = { owner: f.id, t: 0, frames: c.cutscene.frames };
      sim.emit(m, { type: 'cutscene_start', owner: f.id, character: f.character });
    },
    cutsceneEnd(m, f, c) {
      const T = c.tornado;
      const ent = sim.spawnEntity(m, {
        type: 'linear', owner: f.id, x: f.x, y: f.y, z: f.z, vx: 0, vz: 0, yaw: 0, life: T.duration + T.dissipateFrames + 4,
        shape: null, bounds: { type: 'none' }, despawnOnHit: false,
        visual: { id: 'tornado', phase: 'form', k: 0, radius: T.radius, height: T.height, spin: null, speed: T.spinSpeed }
      });
      m.emitters.push({
        id: m.nextId++, ability: 'nkj_tornado', owner: f.id, t: 0, entity: ent.id, params: T,
        hx: 0, hz: 1, ticks: {}, tickN: {}, affected: {}, done: false
      });
      sim.emit(m, { type: 'cutscene_end', owner: f.id });
      sim.emit(m, { type: 'tornado_start', x: f.x, y: f.y, z: f.z, radius: T.radius });
    },
    tickEmitter(m, e) {
      const T = e.params, f = m.fighters[e.owner], ent = tornadoEntity(m, e);
      if (!ent) return true;
      e.t++;
      const t = e.t, A = m.arena;

      /* ---- final phase: dissipate (launch happened on the first frame of it) ---- */
      if (t > T.duration) {
        ent.visual.phase = 'dissipate'; ent.visual.k = Math.min(1, (t - T.duration) / T.dissipateFrames);
        if (t >= T.duration + T.dissipateFrames) { ent.life = 1; return true; }
        return false;
      }

      /* ---- steering: drift toward the nearest opponent, but slowly and with limited turn rate ---- */
      let best = null, bd = 1e9;
      for (const o of m.fighters) {
        if (o.id === e.owner || !sim.alive(o)) continue;
        const d = Math.hypot(o.x - ent.x, o.z - ent.z);
        if (d < bd) { bd = d; best = o; }
      }
      const grow = Math.min(1, t / T.formFrames);
      ent.visual.phase = t < T.formFrames ? 'form' : 'active'; ent.visual.k = grow;
      if (best) {
        const want = Math.atan2(best.x - ent.x, best.z - ent.z), cur = Math.atan2(e.hx, e.hz);
        const na = cur + U.clamp(U.wrapAngle(want - cur), -T.turnRate, T.turnRate);
        e.hx = Math.sin(na); e.hz = Math.cos(na);
      }
      if (t > T.formFrames) {
        const sp = T.speed * (bd < T.coreRadius * .8 ? .35 : 1);          // lingers over a target instead of overshooting
        ent.x += e.hx * sp; ent.z += e.hz * sp;
        const r = Math.hypot(ent.x, ent.z), lim = A.radius * T.arenaLimit;  // stays inside the island
        if (r > lim) { ent.x *= lim / r; ent.z *= lim / r; }
      }
      ent.y = 0;
      ent.yaw = t * T.spinSpeed;
      if (t < T.formFrames) return false;                                   // harmless while it is still forming

      /* ---- pull + damage ticks ---- */
      for (const o of m.fighters) {
        if (o.id === e.owner || !sim.alive(o)) continue;                   // Black is immune to his own ultimate
        const dx = ent.x - o.x, dz = ent.z - o.z, d = Math.hypot(dx, dz);
        if (d > T.radius || Math.abs(o.y - ent.y) > T.height) continue;
        if (o.inv > 0) continue;                                           // dodge / respawn invulnerability = safe, no pull either
        e.affected[o.id] = 1;
        /* pull: strongest at the rim, fading to zero inside the core -> no jitter, always weaker than a run (speed .14) */
        if (d > T.coreRadius) {
          const k = (d - T.coreRadius) / (T.radius - T.coreRadius), pull = T.pull * (.35 + .65 * k);
          const free = o.state !== 'grabbed' && o.state !== 'hold';
          if (free) { o.x += dx / d * pull; o.z += dz / d * pull; }
        }
        /* damage ticks: only inside the damage radius, at a fixed interval, and capped per target */
        if (d <= T.damageRadius && (e.tickN[o.id] || 0) < T.maxTicks && t - (e.ticks[o.id] || -999) >= T.tickInterval) {
          e.ticks[o.id] = t; e.tickN[o.id] = (e.tickN[o.id] || 0) + 1;
          const dir = d > .05 ? { x: -dx / d, z: -dz / d } : { x: 1, z: 0 };
          const tan = { x: -dir.z * .6 + dir.x * .4, z: dir.x * .6 + dir.z * .4 };       // swirl sideways + a little outward
          sim.resolveHit(m, f, o, sim.makeHit(T, { dir: tan, strength: 'splash', fx: 'tornado', hitstop: 0, shield: T.tickShield, damage: T.damage, knockback: T.tickKnockback, lift: T.tickLift, stun: T.tickStun }));
        }
      }

      /* ---- the finisher: launch everything the tornado has touched, then it fades ---- */
      if (t === T.duration) {
        sim.emit(m, { type: 'tornado_end', x: ent.x, y: ent.y, z: ent.z, radius: T.radius });
        sim.emit(m, { type: 'shake', amount: T.finalShake, scope: 'global', ids: [e.owner] });
        for (const o of m.fighters) {
          if (o.id === e.owner || !sim.alive(o) || !e.affected[o.id]) continue;
          const dx = o.x - ent.x, dz = o.z - ent.z, d = Math.hypot(dx, dz);
          if (d > (T.finalRadius || T.radius) || o.inv > 0) continue;                                           // the dispersal launches whoever is still INSIDE the storm
          const dir = d > .05 ? { x: dx / d, z: dz / d } : { x: Math.sin(o.id * 2.1), z: Math.cos(o.id * 2.1) };
          sim.resolveHit(m, f, o, sim.makeHit(T, { dir, strength: 'ultimate', fx: 'tornado_finish', hitstop: 7, damage: T.finalDamage, knockback: T.finalKnockback, lift: T.finalLift, stun: T.finalStun, shield: T.finalShield, pierceShield: true, shieldCap: T.finalShieldCap }));
        }
      }
      return false;
    },
    finish() { }
  });

  /* ---------------- AI profile for the swordfighter ---------------- */
  LR.aiProfiles.register('swordfighter', Object.freeze(Object.assign({}, LR.aiProfiles.get('default'), {
    meleeRange: 3.0, closeSlow: 2.1, runRange: [4.6, 7.4], runProb: .3,
    splashRange: 3.4, splashProb: .06, rangedMin: 3.5, rangedMax: 12, rangedProb: .02, ultRange: 9, ultProb: .08
  })));
})();
