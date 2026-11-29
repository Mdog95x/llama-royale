/* ==== sim/entities.js — projectiles & hazards (PURE) ====
   An entity is plain data that moves in a straight line and hits fighters it overlaps. Lettuce wedges,
   orbs and PT Cruisers are all the same kind of thing with different numbers. Entities carry only a
   `visual` id; the renderer decides what mesh that id means.

   Optional entity features (all plain data):
     gravity, vy        entity falls (units/frame^2) — orbs that arc down onto the floor
     explode:{...}      instead of `hit`: detonate (sim.areaHit) on touching a fighter OR a solid surface (floor / platform)
     hit:null           "ghost" entity: moves/animates only (the ladder, the tornado body) — never hits by itself
     bounds:{type:'none'}  never despawn for leaving the arena
     fuse:N             (with explode) a TIMED bomb: ignores contact, bounces, detonates when age reaches N (Aqua Llama's dynamite)
     roll:{accel,max,margin,ev}  arcade rolling: gains speed up to max and reflects off the arena rim (Aqua Llama's tires)
     bounce.rest:k      after `max` bounces settle onto the surface and keep rolling / sliding (speed x k per tick) instead of vanishing
     bounce.jitter:rad  each bounce turns the ball by a seeded random angle up to +-rad/2 (tennis balls: lively, still deterministic)
     ricochet:{max,margin,ev,endEv}  reflects off barn / shed walls and the arena rim up to `max` times instead of stopping (soccer balls, golf balls)
   entity = { id, type:'linear', owner, x,y,z, vx,vz, yaw, life|null, age,
              shape:{type:'cylinder',radius,yMin,yMax} | {type:'box',hx,hz,hy},
              bounds:{type:'radial'|'box', margin}, despawnOnHit, hits:{}, hit:<hit def>, visual:{...} } */
(function () {
  const LR = globalThis.LR, sim = LR.sim;

  sim.spawnEntity = function (m, e) {
    e.id = m.nextId++; e.age = 0; e.hits = {};
    if (m.ultCtx != null) e.ultOf = m.ultCtx;            // spawned by an ultimate (sim/meter.js uses this to know when it is really over)
    if (e.life === undefined) e.life = null;
    if (e.vy === undefined) e.vy = 0;
    if (e.hit === undefined) e.hit = null;
    m.entities.push(e);
    return e;
  };

  function overlaps(e, o) {
    const s = e.shape;
    if (s.type === 'cylinder') {
      if (o.lowT > 0 && e.y > o.y + .9) return false;                       // a low slide passes under high projectiles
      if (!(e.y > o.y + s.yMin && e.y < o.y + s.yMax)) return false;
      const R = s.radius + (o.bodyR || 0), sp = Math.hypot(e.vx, e.vz);
      if (sp <= R) return Math.hypot(o.x - e.x, o.z - e.z) < R;
      /* swept test for fast shots: closest point of this frame's path (previous -> current position) to the fighter, so a projectile
         that travels more than its own width per frame can never tunnel through someone */
      const ax = e.x - e.vx, az = e.z - e.vz, t = Math.max(0, Math.min(1, ((o.x - ax) * e.vx + (o.z - az) * e.vz) / (sp * sp)));
      return Math.hypot(o.x - (ax + e.vx * t), o.z - (az + e.vz * t)) < R;
    }
    return Math.abs(o.x - e.x) < s.hx && Math.abs(o.z - e.z) < s.hz && Math.abs(o.y - e.y) < s.hy;
  }

  /* Area damage around a point (explosions, shockwaves). c: {radius, vertical, damage, knockback, lift, stun,
     meterGain, shield, shake, strength, fx, hitstop, pierceShield}. The owner is never hit. `fallback` = {x,z} push
     direction used when a target stands exactly on the centre. Returns how many fighters were hit. */
  const MN_CAP = 16;                                            // max summoned-attacker hits on one target per ultimate
  sim.areaHit = function (m, owner, x, y, z, c, fallback) {
    let n = 0;
    for (const o of m.fighters) {
      if (owner && o.id === owner.id || !sim.alive(o) || o.inv > 0) continue;
      if (c.mn && o.mhitT > 0) continue;                       // summoned attackers: a victim cannot be re-hit by them for a few frames (no stun-lock)
      const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz);
      if (d >= c.radius + .3 + (o.bodyR || 0) || Math.abs(o.y + 1 - y) >= c.vertical) continue;
      if (c.cap && owner) {                                   // per-target hit cap (an ultimate can never stack unlimited damage)
        const key = c.cap.key + ':' + o.id;
        if ((owner.hitCount[key] || 0) >= c.cap.max) continue;
        owner.hitCount[key] = (owner.hitCount[key] || 0) + 1;
      }
      const dir = d > .05 ? { x: dx / d, z: dz / d } : (fallback || { x: 0, z: 1 });
      if (c.mn) { if (owner) { const key = 'mn:' + o.id; if ((owner.hitCount[key] || 0) >= MN_CAP) continue; owner.hitCount[key] = (owner.hitCount[key] || 0) + 1; } o.mhitT = c.mn; }
      sim.resolveHit(m, owner, o, sim.makeHit(c, { dir, strength: c.strength || 'splash', fx: c.fx, hitstop: c.hitstop, mn: c.mn || 0 }));
      n++;
    }
    if (owner && !c.noDecoy) sim.decoyArea(m, owner, x, y, z, c.radius, c.vertical);
    return n;
  };

  function onSurface(m, e, py) {
    const A = m.arena;
    if (e.y <= 0 && py > -.4 && sim.rimDist(A, e.x, e.z) > 0) return true;
    for (const q of A.platforms) {
      if (Math.abs(e.x - q.x) < q.hw && Math.abs(e.z - q.z) < q.hd && ((e.y <= q.top && e.y >= q.top - .45) || (py > q.top && e.y <= q.top))) return true;
    }
    return false;
  }

  function inWall(A, e) {
    if (!A.walls) return false;
    for (const w of A.walls) if (e.y >= w.y0 && e.y < w.y1 && Math.abs(e.x - w.x) < w.hw && Math.abs(e.z - w.z) < w.hd) return true;
    return false;
  }
  function detonate(m, e) {
    const c = e.explode;
    sim.emit(m, { type: 'explosion', x: e.x, y: e.y, z: e.z, radius: c.radius, fx: c.fx || null, owner: e.owner });
    sim.emit(m, { type: 'shake', amount: c.shake ? c.shake.amount : .3, scope: 'global', ids: [e.owner] });
    const sp = Math.hypot(e.vx, e.vz) || 1;
    sim.areaHit(m, m.fighters[e.owner], e.x, e.y, e.z, c, { x: e.vx / sp, z: e.vz / sp });
    if (c.after) LR.abilities.get(c.after).detonated(m, e, c);          // optional follow-up (e.g. leave a puddle)
  }

  /* Slippery / sticky ground patches: ghost entities carrying a `zone`. At most `cap` of one kind per owner (oldest go first). */
  sim.spawnZone = function (m, owner, x, y, z, zone, life, cap, visual) {
    const mine = m.entities.filter(e => e.zone && e.owner === owner && e.zone.kind === zone.kind);
    for (let i = 0; i <= mine.length - cap; i++) mine[i].life = 1;        // expire the oldest next tick
    return sim.spawnEntity(m, { type: 'linear', owner, x, y, z, vx: 0, vz: 0, yaw: 0, life, shape: null, bounds: { type: 'none' }, despawnOnHit: false, zone, visual: Object.assign({ id: 'puddle', radius: zone.radius }, visual || {}) });
  };
  /* zone effect on a grounded fighter (the zone's owner is immune) */
  sim.slipAt = function (m, f) {
    { const hz = sim.hazardSlip && sim.hazardSlip(m, f); if (hz) return hz; }
    for (const e of m.entities) {
      if (!e.zone || e.zone.noSlip || e.owner === f.id || e.life <= 1) continue;
      if (Math.abs(f.y - e.y) < .7 && Math.hypot(f.x - e.x, f.z - e.z) < e.zone.radius) return e.zone;
    }
    return null;
  };

  sim.tickEntities = function (m) {
    const A = m.arena;
    for (let i = m.entities.length - 1; i >= 0; i--) {
      const e = m.entities[i];
      const py = e.y;
      e.x += e.vx; e.z += e.vz; e.age++;
      if (e.gravity) e.vy -= e.gravity;
      e.y += e.vy;
      let gone = false;
      if (e.roll) {                                                        // rolling things gain momentum (up to a cap) and bounce off the rim
        const sp0 = Math.hypot(e.vx, e.vz); if (sp0 > 1e-6) { const k = Math.min(e.roll.max, sp0 + e.roll.accel) / sp0; e.vx *= k; e.vz *= k; }
        if (sim.rimBounce(A, e, e.roll.margin || 1)) sim.emit(m, { type: e.roll.ev || 'roll_wall', x: e.x, y: e.y, z: e.z, owner: e.owner, v: e.visual });
      }
      if (e.life != null) { e.life--; if (e.life <= 0) { gone = true; if (e.explode && e.explode.onExpire) detonate(m, e); } }
      if (e.bounds.type === 'none') { /* lives until `life` ends or its emitter removes it */ }
      else if (e.bounds.type === 'radial') { if (sim.outsideRim(A, e.x, e.z, e.bounds.margin)) gone = true; }
      else if (A.rect ? sim.outsideRim(A, e.x, e.z, e.bounds.margin) : (Math.abs(e.x) > A.radius + e.bounds.margin || Math.abs(e.z) > A.radius + e.bounds.margin)) gone = true;

      if (!gone && e.bounce && e.vy < 0 && onSurface(m, e, py)) {          // bouncing projectiles (beer cans)
        const fl = sim.floorBelow(m, { x: e.x, y: py + .5, z: e.z });
        if ((e.bounceN || 0) < e.bounce.max) { e.bounceN = (e.bounceN || 0) + 1; e.y = Math.max(e.y, fl + .02); e.vy = -e.vy * e.bounce.e; e.vx *= e.bounce.keep; e.vz *= e.bounce.keep; if (e.bounce.jitter) { const r = (m.rng() - .5) * e.bounce.jitter, c = Math.cos(r), s = Math.sin(r), vx = e.vx; e.vx = vx * c - e.vz * s; e.vz = vx * s + e.vz * c; } sim.emit(m, { type: e.bounce.ev || 'can_bounce', x: e.x, y: e.y, z: e.z, n: e.bounceN, owner: e.owner, v: e.visual }); }
        else if (e.bounce.rest != null) { e.y = Math.max(e.y, fl + .02); e.vy = 0; e.vx *= e.bounce.rest; e.vz *= e.bounce.rest; }       // settles and keeps rolling / sliding
        else { gone = true; sim.emit(m, { type: e.bounce.endEv || 'foam_burst', x: e.x, y: e.y, z: e.z, owner: e.owner, v: e.visual }); }
      }
      if (!gone && e.fuse != null) { if (e.age >= e.fuse) { detonate(m, e); gone = true; } else if (e.y < A.killY) gone = true; }          // a timed bomb
      if (!gone && e.explode && e.fuse == null && onSurface(m, e, py)) { detonate(m, e); gone = true; }
      if (!gone && e.ricochet) {                                            // ricochet off walls and the rim (soccer / golf balls)
        let hitW = false;
        if (inWall(A, e)) { const x1 = e.x, z1 = e.z; e.x = x1 - e.vx; const bx = inWall(A, e); e.x = x1; e.z = z1 - e.vz; const bz = inWall(A, e); e.z = z1;
          if (!bx || bz === bx) e.vx = -e.vx; if (!bz || bz === bx) e.vz = -e.vz; e.x = x1 + e.vx; e.z = z1 + e.vz; hitW = true; }
        else if (sim.rimBounce(A, e, e.ricochet.margin || .8)) hitW = true;
        if (hitW) { e.ricN = (e.ricN || 0) + 1; sim.emit(m, { type: e.ricochet.ev || 'ricochet', x: e.x, y: e.y, z: e.z, owner: e.owner, v: e.visual, n: e.ricN }); if (e.ricN > e.ricochet.max) { gone = true; sim.emit(m, { type: e.ricochet.endEv || 'projectile_wall', x: e.x, y: e.y, z: e.z, owner: e.owner, v: e.visual }); } }
      }
      if (!gone && !e.ricochet && e.shape && e.despawnOnHit && !e.zone && !(e.shape.type === 'box' && Math.hypot(e.vx, e.vz) > .2) && inWall(A, e)) {     // projectiles stop at barn / shed walls (vehicles and puddles don't)
        if (e.explode) detonate(m, e); else sim.emit(m, { type: 'projectile_wall', x: e.x, y: e.y, z: e.z, owner: e.owner, v: e.visual });
        gone = true;
      }
      if (!gone && e.hit && e.shape && e.fuse == null && sim.decoyShot(m, m.fighters[e.owner], e.x, e.y, e.z) && e.despawnOnHit) gone = true;   // a shot that strikes a decoy
      if (!gone && (e.hit || e.explode) && e.fuse == null) {
        const owner = m.fighters[e.owner], sp = Math.hypot(e.vx, e.vz) || 1, dir = { x: e.vx / sp, z: e.vz / sp };
        for (const o of m.fighters) {
          if (o.id === e.owner || !sim.alive(o) || o.inv > 0 || e.hits[o.id]) continue;
          if (e.mn && (o.mhitT > 0 || (owner.hitCount['mn:' + o.id] || 0) >= MN_CAP)) continue;
          if (!overlaps(e, o)) continue;
          if (e.mn) { o.mhitT = e.mn; owner.hitCount['mn:' + o.id] = (owner.hitCount['mn:' + o.id] || 0) + 1; }
          e.hits[o.id] = 1;
          if (e.explode) { detonate(m, e); gone = true; break; }
          sim.resolveHit(m, owner, o, Object.assign({}, e.hit, { dir }));
          if (e.despawnOnHit) { gone = true; if (e.bounce) sim.emit(m, { type: e.bounce.endEv || 'foam_burst', x: e.x, y: e.y, z: e.z, owner: e.owner, v: e.visual, hit: 1 }); break; }
        }
      }
      if (gone) { if (e.decoy && !e.decoy.broken) sim.emit(m, { type: 'decoy_expire', owner: e.owner, id: e.id, x: e.x, y: e.y, z: e.z, ult: e.decoy.ult, kind: e.decoy.kind }); m.entities.splice(i, 1); }
    }
  };

  /* Emitters spawn things over time (e.g. the PT Cruiser swarm). Their ability implements tickEmitter(). */
  sim.tickEmitters = function (m) {
    for (let i = m.emitters.length - 1; i >= 0; i--) {
      const e = m.emitters[i];
      if (LR.abilities.get(e.ability).tickEmitter(m, e)) m.emitters.splice(i, 1);
    }
  };
})();
