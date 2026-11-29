/* ==== sim/arena.js — arena geometry rules shared by the whole simulation (PURE: no THREE, DOM or Math.random) ====
   The original stage is a disc. Rectangular arenas (Kahler Farms) add, all optional and all data driven:
     rect:{hx,hz}          the walkable ground is the rectangle |x|<hx, |z|<hz (beyond it: embankment, no floor)
     blast:{x,z,top}       knockout boundary (rectangle) -- falling below killY also knocks out
     stepUp                a platform whose top is at most this much above the feet is stepped onto (ramps = stacks of small steps)
     blockers:[{x,z,r,top}] solid cylinders (silo body) that push fighters out sideways below `top`
     walls:[{x,z,hw,hd,y0,y1}] solid boxes (barn / shed walls): fighters cannot pass through them between y0 and y1
     platforms[].solid     a platform standing on the ground is also solid from the side (hay bales, tractor, crates...): you jump ONTO it, not through it
     props (destructible)  intact fences, crates, barrels, signs, scarecrows and loose bales block walking; a hard-launched fighter crashes through (and breaks them)
     spawns:[{x,z}]        8 ordered spawn points; sim.spawnSet picks the best-spaced subset for fewer players
     respawns:[{x,y,z}]    elevated drop points; sim.pickRespawn chooses by enemy distance and active danger
     majorPlatforms        platforms that count as "the" stage structures (random-step abilities use them)
   `radius` is always kept as the INSCRIBED circle of a rectangular arena, so every ability that scatters things "within the island"
   (ultimates, tornadoes, puddles...) stays on valid ground without knowing the arena is not round. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, SPAWNSETS = new WeakMap(), VARIANTS = new WeakMap();

  /* Signed distance inside the walkable rim: > 0 inside, < 0 outside. */
  sim.rimDist = function (A, x, z) {
    if (A.rect) return Math.min(A.rect.hx - Math.abs(x), A.rect.hz - Math.abs(z));
    return A.radius - Math.hypot(x, z);
  };
  sim.onGroundXZ = (A, x, z) => sim.rimDist(A, x, z) > 0;
  /* Pull a point inside the rim by `margin` (rect: per-axis clamp; disc: radial). */
  sim.clampToRim = function (A, x, z, margin) {
    margin = margin || 0;
    if (A.rect) {
      const lx = A.rect.hx - margin, lz = A.rect.hz - margin;
      const cx = Math.max(-lx, Math.min(lx, x)), cz = Math.max(-lz, Math.min(lz, z));
      return { x: cx, z: cz, clamped: cx !== x || cz !== z };
    }
    const lim = A.radius - margin, r = Math.hypot(x, z);
    return r > lim ? { x: x * lim / r, z: z * lim / r, clamped: true } : { x, z, clamped: false };
  };
  /* Knockout test (blast zones + fall line). */
  sim.blasted = function (A, f) {
    if (f.y < A.killY) return true;
    const b = A.blast;
    return !!b && (Math.abs(f.x) > b.x || Math.abs(f.z) > b.z || f.y > b.top);
  };
  /* entity despawn bound: true if (x,z) is more than `margin` outside the rim */
  sim.outsideRim = (A, x, z, margin) => sim.rimDist(A, x, z) < -(margin || 0);

  /* Reflect a rolling entity off the rim (rect or disc). Returns true when it bounced. */
  sim.rimBounce = function (A, e, margin) {
    if (A.rect) {
      const lx = A.rect.hx - margin, lz = A.rect.hz - margin; let hit = false;
      if (Math.abs(e.x) > lx) { e.x = Math.sign(e.x) * lx; if (e.vx * Math.sign(e.x) > 0) { e.vx = -e.vx; hit = true; } }
      if (Math.abs(e.z) > lz) { e.z = Math.sign(e.z) * lz; if (e.vz * Math.sign(e.z) > 0) { e.vz = -e.vz; hit = true; } }
      return hit;
    }
    const r0 = Math.hypot(e.x, e.z), lim = A.radius - margin;
    if (r0 > lim) {
      const nx = e.x / r0, nz = e.z / r0, vn = e.vx * nx + e.vz * nz;
      if (vn > 0) { e.vx -= 2 * vn * nx; e.vz -= 2 * vn * nz; e.x = nx * lim; e.z = nz * lim; return true; }
    }
    return false;
  };

  /* Sideways push out of solid cylinders (silo body). Only below the blocker's top, so decks on top stay walkable. */
  sim.pushOutBlockers = function (A, f) {
    if (!A.blockers) return;
    for (const b of A.blockers) {
      if (f.y >= b.top - .05) continue;
      const dx = f.x - b.x, dz = f.z - b.z, d = Math.hypot(dx, dz), R = b.r + (f.bodyR || 0) * .5;
      if (d < R) {
        const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0;
        f.x = b.x + nx * R; f.z = b.z + nz * R;
        const vn = f.vx * nx + f.vz * nz; if (vn < 0) { f.vx -= vn * nx; f.vz -= vn * nz; }
        const kn = f.kx * nx + f.kz * nz; if (kn < 0) { f.kx -= kn * nx; f.kz -= kn * nz; }
      }
    }
  };

  /* ---- solid boxes (walls, the sides of ground-standing platforms, intact props) ----
     One rule for all of them: push the fighter out along the axis of least penetration and remove the velocity / knockback going
     into the box, so movement slides along walls instead of sticking. A launched fighter keeps a little rebound (wall bounce). */
  const FIGHTER_R = .42, FIGHTER_H = 1.8;
  function pushBox(f, bx, bz, hw, hd, launched) {
    const R = FIGHTER_R + (f.bodyR || 0) * .5, ex = hw + R - Math.abs(f.x - bx), ez = hd + R - Math.abs(f.z - bz);
    if (ex <= 0 || ez <= 0) return false;
    if (ex < ez) {
      const s = f.x >= bx ? 1 : -1; f.x = bx + s * (hw + R);
      if (f.vx * s < 0) f.vx = 0;
      if (f.kx * s < 0) f.kx = launched ? -f.kx * .3 : 0;
    } else {
      const s = f.z >= bz ? 1 : -1; f.z = bz + s * (hd + R);
      if (f.vz * s < 0) f.vz = 0;
      if (f.kz * s < 0) f.kz = launched ? -f.kz * .3 : 0;
    }
    return true;
  }
  sim.solidPlatform = q => !!q.solid;
  const PROP_H = { fence: 1.2, crate: 1.0, barrel: 1.0, loosebale: 1.0, scarecrow: 2.0, sign: 1.8, baleprop: 0, pallet: 0 };   // pallets are flat (walk over); bale props are covered by their solid platform
  sim.CRASH_SPEED = .55;                                                         // launched-fighter speed (m/frame) that ploughs through scenery
  /* prev = the fighter's feet height before this frame's move */
  sim.pushOutSolids = function (m, f, prev) {
    const A = m.arena, su = A.stepUp || 0, launched = !!f.launched, fast = launched && Math.hypot(f.vx + f.kx, f.vz + f.kz) > sim.CRASH_SPEED;
    let hit = false;
    const spd = Math.hypot(f.kx, f.kz);
    if (f.wallFxT > 0) f.wallFxT--;
    if (A.walls) for (const w of A.walls) if (f.y < w.y1 && f.y + FIGHTER_H > w.y0 && pushBox(f, w.x, w.z, w.hw, w.hd, launched)) hit = true;
    for (const q of A.platforms) {
      if (!q.solid) continue;
      if (prev >= q.top - .05 || f.y >= q.top - .05) continue;                  // above it: that is landing, handled by the platform pass
      if (q.top - prev <= su) continue;                                          // a low step: walked onto, never a wall
      if (pushBox(f, q.x, q.z, q.hw, q.hd, launched)) hit = true;
    }
    if (m.props && !fast) for (const p of m.props) {
      if (p.broken) continue; const h = PROP_H[p.kind]; if (!h || f.y >= h - .05 || prev >= h - .05) continue;
      if (pushBox(f, p.x, p.z, p.hw, p.hd, launched)) hit = true;
    }
    if (hit && (launched || f.state === 'hitstun') && spd > .2 && !(f.wallFxT > 0)) { f.wallFxT = 12; sim.emit(m, { type: 'wall_impact', id: f.id, x: f.x, y: f.y + 1, z: f.z, speed: spd }); }   // slammed into a wall / bale / tractor
    f.blockedT = hit ? 8 : Math.max(0, (f.blockedT || 0) - 1);                 // the AI reads this to hop over / around what it ran into
    return hit;
  };
  /* is (x,z) at feet height y inside something solid? (spawn / teleport safety and tests) */
  sim.insideSolid = function (m, x, z, y) {
    const A = m.arena; y = y || 0;
    if (A.walls) for (const w of A.walls) if (y < w.y1 && y + FIGHTER_H > w.y0 && Math.abs(x - w.x) < w.hw && Math.abs(z - w.z) < w.hd) return true;
    for (const q of A.platforms) if (q.solid && y < q.top - .05 && Math.abs(x - q.x) < q.hw && Math.abs(z - q.z) < q.hd) return true;
    if (A.blockers) for (const b of A.blockers) if (y < b.top && Math.hypot(x - b.x, z - b.z) < b.r) return true;
    return false;
  };

  /* The structures that "count" for abilities that pick random steps (Neon / Ice): small hay bales and boxes are excluded so those
     abilities do not teleport to a 0.5 m step. */
  sim.majorPlatforms = m => m.arena.majorPlatforms || m.arena.platforms;

  /* ---- spawns ---- */
  /* Indices (into arena.spawns) for `count` players: farthest-point selection so a small match starts maximally spread out.
     Deterministic and memoised on the arena object. */
  sim.spawnSet = function (A, count) {
    const S = A.spawns; if (!S) return null;
    const n = Math.max(1, Math.min(count, S.length));
    let cache = SPAWNSETS.get(A); if (!cache) SPAWNSETS.set(A, cache = {});
    if (cache[n]) return cache[n];
    const chosen = [0];
    while (chosen.length < n) {
      let best = -1, bd = -1;
      for (let i = 0; i < S.length; i++) {
        if (chosen.indexOf(i) >= 0) continue;
        let md = Infinity; for (const c of chosen) md = Math.min(md, Math.hypot(S[i].x - S[c].x, S[i].z - S[c].z));
        if (md > bd + 1e-9) { bd = md; best = i; }
      }
      chosen.push(best);
    }
    return (cache[n] = chosen);
  };
  /* spawn for player i of `count`: {x,z,ang} facing the middle */
  sim.spawnFor = function (A, count, i) {
    if (!A.spawns) { const a = i / count * Math.PI * 2, x = Math.sin(a) * A.spawnRing, z = Math.cos(a) * A.spawnRing; return { x, z, ang: Math.atan2(-x, -z) }; }
    const s = A.spawns[sim.spawnSet(A, count)[i % Math.min(count, A.spawns.length)]];
    return { x: s.x, z: s.z, ang: Math.atan2(-s.x, -s.z) };
  };

  /* ---- danger (used by respawn selection) ---- */
  /* Is (x,z) inside something that is hurting people right now? Active / about-to-hit farm hazards and zone-carrying entities of an
     ultimate (damage zones). Returns the clearance still needed (>0 = dangerous). */
  sim.dangerAt = function (m, x, z) {
    let worst = 0;
    if (m.hazards) for (const h of m.hazards) { const d = sim.hazardClearance ? sim.hazardClearance(h, x, z) : 0; if (d > worst) worst = d; }
    for (const e of m.entities) {                                        // damaging entities (ultimate cars, projectiles, blasts) and anything flagged `danger`
      let r = e.danger || 0;
      if (!r && e.hit && e.shape) r = e.shape.radius || Math.max(e.shape.hx || 0, e.shape.hz || 0);
      if (!r && e.explode && e.explode.radius) r = e.explode.radius;
      if (!r) continue;
      const d = r + 2.5 - Math.hypot(e.x - x, e.z - z); if (d > worst) worst = d;
    }
    return worst;
  };
  /* Where does a fighter come back? Arenas with `respawns` choose the drop point farthest from living enemies and clear of danger;
     others use the single `respawn` point. */
  sim.pickRespawn = function (m, f) {
    const A = m.arena;
    if (!A.respawns) return A.respawn;
    let best = A.respawns[0], bs = -Infinity;
    for (const p of A.respawns) {
      let md = 60; for (const o of m.fighters) { if (o === f || !sim.alive(o)) continue; md = Math.min(md, Math.hypot(o.x - p.x, o.z - p.z)); }
      const score = Math.min(md, 18) - sim.dangerAt(m, p.x, p.z) * 4;
      if (score > bs + 1e-9) { bs = score; best = p; }
    }
    return best;
  };

  /* ---- variants ---- */
  /* LR.arenas.resolve(id, playerCount, size): the arena object a match plays on. Arenas may declare `build(size)`; `size` is
     'auto' | 'standard' | 'compact'. 'auto' picks compact for 2-3 players. Arenas without a builder resolve to themselves. */
  LR.arenas.resolve = function (id, count, size) {
    const a = LR.arenas.get(id);
    if (!a.build) return a;
    const s = size === 'standard' || size === 'compact' ? size : (count <= 3 ? 'compact' : 'standard');
    let v = VARIANTS.get(a); if (!v) VARIANTS.set(a, v = {});
    return v[s] || (v[s] = a.build(s));
  };
})();
