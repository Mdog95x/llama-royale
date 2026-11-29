/* ==== sim/tactics.js — reusable teleportation, decoys and status effects (PURE) ====
   Generic building blocks first used by Ice Llama; any character can use them.
     sim.safeSpot / sim.teleport   a VALIDATED teleport destination (inside the arena, above the floor, never inside another fighter) and the move itself
     sim.spawnDecoy / sim.breakDecoy / sim.decoyAt*   cardboard decoys: targetable by melee, area hits and projectiles; bots can be lured (sim.decoyLure)
     sim.applyStatus / sim.tickStatus   NON-STACKING timed status effects on one shared channel (strongest wins, capped duration, post-expiry immunity) */
(function () {
  const LR = globalThis.LR, sim = LR.sim, U = LR.util;

  /* ---------------- teleport ---------------- */
  /* From f, along (dx,dz) for up to `dist` units: the furthest point that is inside the arena rim (minus `margin`), not inside another fighter, and
     (vertically) above the floor / on top of a platform. `up` (0..1) adds height (up to `upH`, never above `maxY`). Always returns a valid spot. */
  sim.safeSpot = function (m, f, dx, dz, dist, o) {
    o = o || {};
    const A = m.arena, margin = o.margin != null ? o.margin : 1.0, step = .25, upH = o.upH != null ? o.upH : 4.5, maxY = o.maxY != null ? o.maxY : 11;
    const L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, startIn = sim.rimDist(A, f.x, f.z) >= margin;
    const free = (x, z) => { for (const q of m.fighters) { if (q === f || !sim.alive(q)) continue; if (Math.hypot(q.x - x, q.z - z) < (o.gap != null ? o.gap : 1.0) && Math.abs(q.y - f.y) < 2.2) return false; } return true; };
    let bx = f.x, bz = f.z, ok = startIn && free(f.x, f.z), clamped = false;
    for (let s = step; s <= dist + 1e-9; s += step) {
      const cx = f.x + ux * s, cz = f.z + uz * s;
      if (sim.rimDist(A, cx, cz) < margin) { clamped = true; continue; }
      if (!free(cx, cz)) continue;
      bx = cx; bz = cz; ok = true;
    }
    if (sim.rimDist(A, bx, bz) < margin) { const c = sim.clampToRim(A, bx, bz, margin); bx = c.x; bz = c.z; clamped = true; }       // never outside the rim (a recovery from far away lands on the edge of the stage)
    let y = Math.min(maxY, f.y + (o.up || 0) * upH);
    for (const q of m.arena.platforms) if (Math.abs(bx - q.x) < q.hw && Math.abs(bz - q.z) < q.hd && y >= q.top - .6 && y < q.top) y = q.top;   // never inside a platform slab
    let fl = sim.floorBelow(m, { x: bx, y: Math.max(y, 0) + .02, z: bz }); if (fl === -Infinity) fl = 0;
    if (y < fl) y = fl;
    return { x: bx, y, z: bz, dist: Math.hypot(bx - f.x, bz - f.z), clamped, ground: Math.abs(y - fl) < .02, floor: fl };
  };
  /* the teleport itself: events for the effects, momentum cleared, ground state recomputed. `o`: {kind, vy, keepJumps} */
  sim.teleport = function (m, f, d, o) {
    o = o || {};
    sim.emit(m, { type: 'tp_out', id: f.id, kind: o.kind || 'tp', x: f.x, y: f.y, z: f.z, tx: d.x, tz: d.z });
    f.x = d.x; f.y = d.y; f.z = d.z; f.vx = f.vz = f.kx = f.kz = 0;
    f.vy = o.vy != null ? o.vy : (d.ground ? 0 : Math.max(f.vy, 0));
    f.ground = !!d.ground && f.vy <= 0; f.coyote = 0;
    f.tpCount = (f.tpCount || 0) + 1;
    sim.emit(m, { type: 'tp_in', id: f.id, kind: o.kind || 'tp', x: f.x, y: f.y, z: f.z });
    return d;
  };

  /* ---------------- decoys ---------------- */
  /* A decoy is a ghost entity carrying `decoy`. `o`: {ability, sign, life, yaw, max, ult}. At most `max` non-ultimate decoys per owner (the oldest goes). */
  sim.spawnDecoy = function (m, owner, x, y, z, o) {
    if (o.max) { const mine = m.entities.filter(e => e.decoy && e.owner === owner && !e.decoy.ult && e.life > 1); for (let i = 0; i <= mine.length - o.max; i++) mine[i].life = 1; }
    const e = sim.spawnEntity(m, { type: 'linear', owner, x, y, z, vx: 0, vz: 0, yaw: o.yaw || 0, life: o.life, shape: null, bounds: { type: 'none' }, despawnOnHit: false, hit: null,
      decoy: { ability: o.ability || null, sign: o.sign || '', ult: !!o.ult, broken: false, kind: o.kind || 'cutout' }, visual: { id: 'ice_decoy', sign: o.sign || '', ult: !!o.ult, kind: o.kind || 'cutout', yaw: o.yaw || 0 } });
    sim.emit(m, { type: 'decoy_spawn', owner, id: e.id, x, y, z, ult: !!o.ult, kind: o.kind || 'cutout' });
    return e;
  };
  /* a decoy was hit: it collapses (once). The owner's ability may react (decoyBroken). `how`: melee | area | shot | ability */
  sim.breakDecoy = function (m, e, att, how) {
    if (!e.decoy || e.decoy.broken || e.life <= 1) return false;
    e.decoy.broken = true; e.life = 1;
    sim.emit(m, { type: 'decoy_break', owner: e.owner, id: e.id, by: att ? att.id : -1, how: how || 'melee', sign: e.visual.sign, kind: e.decoy.kind, ult: e.decoy.ult, x: e.x, y: e.y, z: e.z });
    if (e.decoy.ability) { const ab = LR.abilities.get(e.decoy.ability); if (ab && ab.decoyBroken) ab.decoyBroken(m, e, att, how); }
    return true;
  };
  const decoysOf = (m, att) => { let out = null; for (const e of m.entities) if (e.decoy && !e.decoy.broken && e.life > 1 && (!att || e.owner !== att.id)) (out || (out = [])).push(e); return out; };
  /* melee: the same arc / sphere test the fighters use */
  sim.decoyMelee = function (m, f, h, R, fx, fz) {
    const ds = decoysOf(m, f); if (!ds) return 0; let n = 0;
    for (const e of ds) {
      const dx = e.x - f.x, dz = e.z - f.z, d = Math.hypot(dx, dz);
      if (Math.abs(e.y - f.y) >= h.vertical) continue;
      if (h.shape === 'sphere') { if (d >= R) continue; }
      else if (!(d < R && (d < h.close || (dx * fx + dz * fz) / (d || 1) > h.facingDot))) continue;
      if (sim.breakDecoy(m, e, f, 'melee')) n++;
    }
    return n;
  };
  sim.decoyArea = function (m, owner, x, y, z, radius, vertical) {
    const ds = decoysOf(m, owner); if (!ds) return 0; let n = 0;
    for (const e of ds) { if (Math.hypot(e.x - x, e.z - z) < radius + .3 && Math.abs(e.y + 1 - y) < vertical && sim.breakDecoy(m, e, owner, 'area')) n++; }
    return n;
  };
  sim.decoyShot = function (m, owner, x, y, z) {
    const ds = decoysOf(m, owner); if (!ds) return false;
    for (const e of ds) if (Math.hypot(e.x - x, e.z - z) < .95 && y > e.y - .3 && y < e.y + 2.2) return sim.breakDecoy(m, e, owner, 'shot');
    return false;
  };
  /* A bot's view of decoys: the nearest enemy decoy that is closer than the real target (by a margin) and that this bot has been FOOLED by. Whether a bot
     bites is decided ONCE per decoy from `fool` (the AI profile's `decoyFool`, 0..1: higher = easier to fool) with the brain's own rng.
     Returns { target, d } (target is a stand-in with x / y / z) or null. */
  sim.decoyLure = function (m, f, tg, d, fool, mem, rng) {
    if (!(fool > 0)) return null; let best = null, bd = 1e9;
    for (const e of m.entities) {
      if (!e.decoy || e.decoy.broken || e.life <= 6 || e.owner === f.id) continue;
      const dd = Math.hypot(e.x - f.x, e.z - f.z); if (dd > 11 || dd >= bd) continue;
      mem.fool = mem.fool || {}; if (mem.fool[e.id] == null) mem.fool[e.id] = rng() < fool;
      if (mem.fool[e.id]) { bd = dd; best = e; }
    }
    if (!best) return null;
    if (tg && bd > d - 1.2) return null;
    return { target: { id: -2, decoy: true, x: best.x, y: best.y, z: best.z, vx: 0, vz: 0, state: 'neutral', ground: true, stocks: 1, dmg: 0 }, d: bd, decoy: best };
  };

  /* ---------------- status effects ---------------- */
  /* ONE slow channel shared by every slowing status: applying a status refreshes it (never beyond `frames`), the strongest factor wins, and when it ends the
     target is immune to that status id for `immune` frames, so nobody can be kept slowed. o: {slow (speed factor), frames, immune} */
  sim.applyStatus = function (m, f, id, o) {
    if (!f || f.stocks <= 0 || f.down > 0) return false;
    const S = f.status || (f.status = {}), s = S[id] || (S[id] = { t: 0, slow: 1, imm: 0, immFrames: 0 });
    if (s.imm > 0) return false;
    const was = s.t > 0;
    s.slow = was ? Math.min(s.slow, o.slow) : o.slow; s.t = Math.max(s.t, o.frames); s.immFrames = o.immune || 0;
    if (!was) sim.emit(m, { type: 'status_on', id: f.id, status: id, frames: o.frames, x: f.x, y: f.y, z: f.z });
    sim.applySlow(f, s.slow, 2);
    return !was;
  };
  sim.hasStatus = (f, id) => !!(f.status && f.status[id] && f.status[id].t > 0);
  sim.tickStatus = function (m, f) {
    const S = f.status; if (!S) return;
    for (const id in S) {
      const s = S[id];
      if (s.t > 0) { s.t--; sim.applySlow(f, s.slow, 2); if (s.t === 0) { s.imm = s.immFrames; s.slow = 1; sim.emit(m, { type: 'status_off', id: f.id, status: id, x: f.x, y: f.y, z: f.z }); } }
      else if (s.imm > 0) s.imm--;
    }
  };
  sim.clearStatus = f => { f.status = {}; };
})();
