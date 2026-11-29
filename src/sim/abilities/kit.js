/* ==== sim/abilities/kit.js — reusable, data-driven ability building blocks (PURE) ====
   Characters configure these in their character.js (the config travels on the move as `mv.cfg`, so one ability serves any slot):
     aura_zone     a lingering area: damage ticks with a per-victim gap + budget, an optional slow (White's Stink Cloud, Clear's Tactical Planning)
     volley        a move that fires shots on chosen frames: streams, spreads, lobs (Red's Corn Vomit, White's Shotgun Temper Tantrum, Clear's Spreadsheet Toss, Green's Gas Cannon)
     summon        a temporary ally that walks to the nearest foe and attacks with a readable windup (Clear's crystal golem)
     charged_shot  hold the RANGED button to charge, release to fire (Fall's FORE!): quick taps are fast and weak, full charge is fast-moving and strong
   No randomness except the match's seeded m.rng; no THREE / DOM. Every emitter ends on its own and when its owner is eliminated. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, U = LR.util;
  const clamp = U.clamp, lerp = (a, b, k) => a + (b - a) * k;
  const aimOf = (f, n) => { let x, z; if (n && n.aim && (n.aim.x || n.aim.z)) { x = n.aim.x; z = n.aim.z; } else { x = Math.sin(f.ang); z = Math.cos(f.ang); } const l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l }; };
  const floorAt = (m, x, y, z) => { const v = sim.floorBelow(m, { x, y: y + 2, z }); return v === -Infinity ? y : v; };
  const gone = (m, id) => { const e = m.entities.find(x => x.id === id); if (e) e.life = 1; };
  const ownerOut = (m, e) => { const f = m.fighters[e.owner]; return !f || f.stocks <= 0; };
  function aimedMove(m, f, n, c, ability, extra) {
    const d = aimOf(f, n), mv = Object.assign({ id: c.id, animation: c.animation, windup: c.windup, active: c.active || 0, recovery: c.recovery, moveMult: c.moveMult || 0, hit: null, cfg: c,
      fire: { ability, at: c.fireAt || [c.windup] } }, extra || {});
    sim.beginMove(m, f, n, c.kind || 'special', mv, { assist: 0 }); f.atkAng = Math.atan2(d.x, d.z); f.faceWant = f.atkAng; f.ang = f.atkAng;
    if (c.startEvent) sim.emit(m, { type: c.startEvent, id: f.id, x: f.x, y: f.y, z: f.z, dx: d.x, dz: d.z });
    return mv;
  }

  /* ---------------- aura_zone ---------------- */
  LR.abilities.register('aura_zone', {
    slots: ['special', 'special2', 'ranged'],
    canStart(m, f) { return f.state === 'neutral'; },
    start(m, f, c, n) { aimedMove(m, f, n, c, 'aura_zone'); },
    fire(m, f, a, mv) {
      const c = mv.cfg, dx = Math.sin(f.atkAng), dz = Math.cos(f.atkAng), x = f.x + dx * (c.place || 0), z = f.z + dz * (c.place || 0), y = floorAt(m, x, f.y, z);
      const mine = m.emitters.filter(e => e.ability === 'aura_zone' && e.owner === f.id && e.cfg.id === c.id);
      for (let i = 0; i <= mine.length - (c.max || 1); i++) mine[i].t = mine[i].life;                                  // the oldest one expires
      const ent = sim.spawnEntity(m, { type: 'linear', owner: f.id, x, y, z, vx: 0, vz: 0, yaw: f.atkAng, life: c.life + 2, shape: null, bounds: { type: 'none' }, despawnOnHit: false, hit: null,
        visual: { id: c.visual, radius: c.radius, life: c.life } });
      m.emitters.push({ id: m.nextId++, ability: 'aura_zone', owner: f.id, x, y, z, t: 0, life: c.life, cfg: c, ent: ent.id, hitT: {}, bud: {}, inside: {} });
      sim.emit(m, { type: c.placeEvent || 'zone_place', id: f.id, x, y, z, radius: c.radius, kind: c.id });
    },
    tickEmitter(m, e) {
      const c = e.cfg, f = m.fighters[e.owner];
      if (++e.t >= e.life || ownerOut(m, e)) { gone(m, e.ent); sim.emit(m, { type: 'zone_end', id: e.owner, x: e.x, y: e.y, z: e.z, kind: c.id }); return true; }
      if (e.t < (c.armFrames || 0)) return false;
      for (const o of m.fighters) {
        if (o === f || !sim.alive(o) || o.inv > 0 || (sim.sameTeam && sim.sameTeam(f, o) && !m.cfg.friendlyFire)) continue;
        const dx = o.x - e.x, dz = o.z - e.z, d = Math.hypot(dx, dz);
        if (d > c.radius + (o.bodyR || 0) || Math.abs(o.y - e.y) > (c.vertical || 2.4)) { e.inside[o.id] = false; continue; }
        if (!e.inside[o.id]) { e.inside[o.id] = true; sim.emit(m, { type: 'zone_enter', id: e.owner, target: o.id, kind: c.id, x: o.x, y: o.y + 1, z: o.z }); }
        if (c.slow) sim.applySlow(o, c.slow.factor, c.slow.frames);
        if (c.hit && (e.hitT[o.id] || 0) <= e.t && (e.bud[o.id] || 0) < (c.budget || 1e9)) {
          e.hitT[o.id] = e.t + c.every; e.bud[o.id] = (e.bud[o.id] || 0) + c.hit.damage;
          sim.resolveHit(m, f, o, sim.makeHit(c.hit, { dir: { x: dx / (d || 1), z: dz / (d || 1) }, melee: false, chip: !!c.chip, fx: c.hit.fx }));
          if (c.onHit && sim.zoneHitHooks[c.onHit]) sim.zoneHitHooks[c.onHit](m, f, o, c);
        }
      }
      return false;
    }
  });
  sim.zoneHitHooks = sim.zoneHitHooks || {};

  /* ---------------- volley ---------------- */
  LR.abilities.register('volley', {
    slots: ['special', 'special2', 'ranged'],
    canStart(m, f, c) { return f.state === 'neutral' && (f.ground || c.air); },
    start(m, f, c, n) { aimedMove(m, f, n, c, 'volley'); },
    fire(m, f, a, mv, k, n) {
      const c = mv.cfg, S = c.shot;
      if (c.track && n && n.aim && (n.aim.x || n.aim.z)) { const want = Math.atan2(n.aim.x, n.aim.z); f.atkAng = U.wrapAngle(f.atkAng + clamp(U.wrapAngle(want - f.atkAng), -c.track, c.track)); f.faceWant = f.atkAng; }
      const per = c.perShot || 1, O = c.origin || { forward: 1, height: 1.2 };
      const dx0 = Math.sin(f.atkAng), dz0 = Math.cos(f.atkAng), ox = f.x + dx0 * O.forward, oz = f.z + dz0 * O.forward, oy = O.ground ? floorAt(m, ox, f.y, oz) + O.height : f.y + O.height;
      for (let j = 0; j < per; j++) {
        const ang = f.atkAng + (per > 1 ? (j / (per - 1) - .5) * (c.spread || 0) : 0) + (c.jitter ? (m.rng() - .5) * c.jitter : 0), dx = Math.sin(ang), dz = Math.cos(ang);
        const sp = S.speed * (S.speedJitter ? 1 + (m.rng() - .5) * S.speedJitter : 1);
        sim.spawnEntity(m, { type: 'linear', owner: f.id, x: ox, y: oy, z: oz, vx: dx * sp, vz: dz * sp, vy: (S.vy || 0) + (S.vyJitter ? (m.rng() - .5) * S.vyJitter : 0), gravity: S.gravity || 0, yaw: ang, life: S.life,
          shape: { type: 'cylinder', radius: S.radius, yMin: S.yMin != null ? S.yMin : -.6, yMax: S.yMax != null ? S.yMax : 1.4 }, bounds: { type: 'radial', margin: 6 }, despawnOnHit: !S.pierce,
          bounce: S.bounce || null, ricochet: S.ricochet || null, roll: S.roll || null, mn: S.mn || 0, explode: S.explode ? Object.assign({}, S.explode) : undefined,
          visual: { id: S.visual, spin: S.spin || null, color: S.color, k: j, big: S.big }, hit: S.explode ? null : sim.makeHit(S.hit, { fx: S.hit.fx, melee: false }) });
      }
      if (c.fireEvent) sim.emit(m, { type: c.fireEvent, id: f.id, x: ox, y: oy, z: oz, dx: dx0, dz: dz0, k, n: per });
    }
  });

  /* ---------------- summon ---------------- */
  LR.abilities.register('summon', {
    slots: ['special', 'special2'],
    canStart(m, f) { return f.state === 'neutral' && f.ground; },
    start(m, f, c, n) { aimedMove(m, f, n, c, 'summon'); },
    fire(m, f, a, mv) {
      const c = mv.cfg, dx = Math.sin(f.atkAng), dz = Math.cos(f.atkAng);
      let x = f.x + dx * c.place, z = f.z + dz * c.place; if (sim.outsideRim(m.arena, x, z, -2)) { x = f.x; z = f.z; }
      const y = floorAt(m, x, f.y, z);
      for (const e of m.emitters) if (e.ability === 'summon' && e.owner === f.id) e.t = e.life;                       // one at a time
      const ent = sim.spawnEntity(m, { type: 'linear', owner: f.id, x, y, z, vx: 0, vz: 0, yaw: f.atkAng, life: c.life + 4, shape: null, bounds: { type: 'none' }, despawnOnHit: false, hit: null,
        visual: { id: c.visual, atk: 0, walk: 0 } });
      m.emitters.push({ id: m.nextId++, ability: 'summon', owner: f.id, x, y, z, ang: f.atkAng, t: 0, life: c.life, cfg: c, ent: ent.id, cd: c.firstAttack, atkT: 0, hits: {} });
      sim.emit(m, { type: c.spawnEvent || 'summon_spawn', id: f.id, x, y, z });
    },
    tickEmitter(m, e) {
      const c = e.cfg, f = m.fighters[e.owner], ent = m.entities.find(x => x.id === e.ent);
      if (++e.t >= e.life || ownerOut(m, e) || !ent) { if (ent) ent.life = 1; sim.emit(m, { type: c.endEvent || 'summon_end', id: e.owner, x: e.x, y: e.y, z: e.z }); return true; }
      let tgt = null, td = c.seek; for (const o of m.fighters) { if (o === f || !sim.alive(o) || (sim.sameTeam && sim.sameTeam(f, o) && !m.cfg.friendlyFire)) continue; const d = Math.hypot(o.x - e.x, o.z - e.z); if (d < td && Math.abs(o.y - e.y) < 4) { td = d; tgt = o; } }
      if (e.cd > 0) e.cd--;
      if (e.atkT > 0) {                                                                                                // a readable windup, then the strike
        if (--e.atkT === 0) {
          const hx = e.x + Math.sin(e.ang) * c.reach * .7, hz = e.z + Math.cos(e.ang) * c.reach * .7;
          sim.areaHit(m, f, hx, e.y + 1, hz, c.hit, { x: Math.sin(e.ang), z: Math.cos(e.ang) });
          sim.emit(m, { type: c.strikeEvent || 'summon_strike', id: e.owner, x: hx, y: e.y, z: hz, radius: c.hit.radius });
        }
      } else if (tgt) {
        const want = Math.atan2(tgt.x - e.x, tgt.z - e.z); e.ang = U.wrapAngle(e.ang + clamp(U.wrapAngle(want - e.ang), -c.turn, c.turn));
        if (td > c.reach * .8) { const nx = e.x + Math.sin(e.ang) * c.speed, nz = e.z + Math.cos(e.ang) * c.speed; if (!sim.outsideRim(m.arena, nx, nz, -1.5)) { e.x = nx; e.z = nz; e.y = floorAt(m, e.x, e.y, e.z); } }
        else if (e.cd <= 0) { e.atkT = c.windup; e.cd = c.every; sim.emit(m, { type: c.windupEvent || 'summon_windup', id: e.owner, x: e.x, y: e.y, z: e.z, frames: c.windup }); }
      }
      ent.x = e.x; ent.y = e.y; ent.z = e.z; ent.yaw = e.ang; ent.visual.atk = e.atkT > 0 ? 1 - e.atkT / c.windup : 0; ent.visual.walk = tgt && td > c.reach * .8 ? 1 : 0; ent.visual.fade = e.life - e.t < 20 ? (e.life - e.t) / 20 : 1;
      return false;
    }
  });

  /* ---------------- charged_shot (hold RANGED) ---------------- */
  LR.abilities.register('charged_shot', {
    slots: ['ranged'],
    canStart(m, f) { return f.state === 'neutral'; },
    start(m, f, c, n) {
      const at = []; for (let k = 1; k <= c.maxCharge; k++) at.push(k);
      aimedMove(m, f, n, c, 'charged_shot', { id: c.id + '_charge', animation: c.chargeAnimation, windup: c.maxCharge + 2, recovery: 0, moveMult: c.chargeMove || 0, fire: { ability: 'charged_shot', at }, charging: true });
      sim.emit(m, { type: 'shot_charge', id: f.id, x: f.x, y: f.y, z: f.z, max: c.maxCharge, kind: c.id });
    },
    fire(m, f, a, mv, k, n) {
      const c = mv.cfg;
      if (mv.charging) {
        a.held = k + 1;
        if (n && n.aim && (n.aim.x || n.aim.z)) { f.atkAng = Math.atan2(n.aim.x, n.aim.z); f.faceWant = f.atkAng; f.ang = f.atkAng; }   // aim while charging
        if (a.held === c.maxCharge) sim.emit(m, { type: 'shot_full', id: f.id, x: f.x, y: f.y + 1, z: f.z, kind: c.id });
        if (n && n.rangedDown && a.held < c.maxCharge) return;                                                         // keep charging
        const frac = clamp((a.held - c.minCharge) / (c.maxCharge - c.minCharge), 0, 1);
        const sw = { id: c.id, animation: c.animation, windup: c.swingWindup, active: 0, recovery: Math.round(lerp(c.recovery[0], c.recovery[1], frac)), hit: null, cfg: c, frac, fire: { ability: 'charged_shot', at: [c.swingWindup] } };
        sim.beginMove(m, f, n || sim.neutralIntent(), c.kind || 'ranged', sw, { assist: 0 }); f.atkAng = f.ang;
        sim.emit(m, { type: 'shot_swing', id: f.id, x: f.x, y: f.y, z: f.z, frac, kind: c.id });
        return;
      }
      const B = c.ball, frac = mv.frac || 0, dx = Math.sin(f.atkAng), dz = Math.cos(f.atkAng), sp = lerp(B.speed[0], B.speed[1], frac);
      const H = B.hit, hit = sim.makeHit(Object.assign({}, H, { damage: lerp(H.damage[0], H.damage[1], frac), knockback: { base: lerp(H.knockback.base[0], H.knockback.base[1], frac), scale: lerp(H.knockback.scale[0], H.knockback.scale[1], frac) },
        stun: Math.round(lerp(H.stun[0], H.stun[1], frac)), strength: frac >= .99 ? 'heavy' : frac > .5 ? 'medium' : 'projectile' }), { fx: H.fx, melee: false, charge: frac });
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x: f.x + dx * B.forward, y: f.y + B.height, z: f.z + dz * B.forward, vx: dx * sp, vz: dz * sp, vy: lerp(B.vy[0], B.vy[1], frac), gravity: B.gravity, yaw: f.atkAng, life: B.life,
        shape: { type: 'cylinder', radius: B.radius, yMin: -.7, yMax: 1.5 }, bounds: { type: 'radial', margin: 8 }, despawnOnHit: true, bounce: B.bounce, ricochet: B.ricochet,
        visual: { id: B.visual, frac, trail: true }, hit });
      sim.emit(m, { type: c.fireEvent || 'shot_fire', id: f.id, x: f.x + dx, y: f.y + 1, z: f.z + dz, dx, dz, frac, full: frac >= .99, kind: c.id });
    }
  });

  /* ---------------- melee_move extras: a finishing strike (`c.finisher`) and a homing recovery boost (`c.boost.home`) ---------------- */
  sim.meleeFinisher = function (m, f, a, mv) {
    const F = mv.finisher, dx = Math.sin(f.atkAng), dz = Math.cos(f.atkAng);
    sim.areaHit(m, f, f.x + dx * F.forward, f.y + 1, f.z + dz * F.forward, F.hit, { x: dx, z: dz });
    sim.emit(m, { type: F.event || 'melee_finisher', id: f.id, x: f.x + dx * F.forward, y: f.y + 1, z: f.z + dz * F.forward, dx, dz });
  };
  LR.abilities.register('melee_finisher', { slots: [], fire(m, f, a, mv) { sim.meleeFinisher(m, f, a, mv); } });
  /* a recovery that pulls TOWARD the stage when off it (Red's Yarn Grapple): returns the angle to launch at */
  sim.homeAngle = function (m, f, fallback) {
    const r = Math.hypot(f.x, f.z), off = sim.outsideRim(m.arena, f.x, f.z, 1.5) || f.y < -.5;
    return off && r > .5 ? Math.atan2(-f.x, -f.z) : fallback;
  };
})();
