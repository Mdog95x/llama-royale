/* ==== characters/orange_llama/abilities.js — Orange Llama's abilities (PURE) ====
   Plain data manipulation only (entities / emitters / cutscene): no meshes, no DOM, no Math.random (seeded m.rng).
     the_chuckle             passive: the Buzz Meter (0..100), its four levels, chuckles, combo/ability buzz
     crack_a_cold_one        G  drink a beer (+25 Buzz, armoured against light hits); at max Buzz crush the can and throw it
     beer_barrage            Q  five cans from an imaginary cooler, bouncing, foam on impact (usable in the air)
     drunken_stumble         E  stagger -> shoulder tackle; also his air recovery (once per airtime)
     into_the_dannyverse     F  portal + 8..12 alternate-reality Orange Llamas (20 professions), driven by ONE emitter
   Liquid Courage (the shield button) lives in sim/defense.js + sim/combat.js (`shield.brace` in the character data).
   Every number comes from the character's data (characters/orange_llama/character.js).
   The drunk look is cosmetic only: the only gameplay effect of Buzz is the small, capped modifier table in the data
   (speed never drops more than 5%; no input is ever delayed, randomised or reversed).
   NOTE: nothing here (or in Orange's visuals / audio) involves gas or digestive humour. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, U = LR.util;
  const ab = id => LR.abilities.get(id);
  const defOf = f => LR.characters.get(f.character);
  const clamp = U.clamp;

  /* ---------------- passive: The Chuckle / Buzz Meter ---------------- */
  const levelOf = (P, b) => { let l = 0; for (let i = 0; i < P.levels.length; i++) if (b >= P.levels[i].at) l = i; return l; };
  function chuckle(m, f, why, big) {
    const P = defOf(f).passive, p = f.p;
    if (p.chT > 0 && !big) return false;
    const lvl = levelOf(P, p.buzz || 0);
    p.chT = P.chuckleCd[Math.min(lvl, P.chuckleCd.length - 1)];
    sim.emit(m, { type: 'chuckle', id: f.id, why, lvl, x: f.x, y: f.y, z: f.z, v: Math.floor(m.rng() * 6) });
    return true;
  }
  function addBuzz(m, f, amount) {
    const P = defOf(f).passive, p = f.p, before = p.buzz || 0;
    p.buzz = clamp(before + amount, 0, P.max);
    if (p.buzz > before) p.lastUp = m.frame;
    return p.buzz - before;
  }

  LR.abilities.register('the_chuckle', {
    slots: ['passive'],
    addBuzz, chuckle, levelOf,
    tick(m, f, c) {
      const p = f.p;
      if (p.buzz == null) { p.buzz = 0; p.lvl = 0; p.chT = 0; p.emp = 0; p.idle = 200 + Math.floor(m.rng() * 160); }
      const drinking = f.state === 'attack' && f.act && f.act.move && f.act.move.id === 'cold_one';
      if (p.chT > 0) p.chT--;
      if (p.emp > 0) p.emp--;
      if (!drinking && p.buzz > 0 && m.frame - (p.lastUp || -1e9) > c.decayDelay) p.buzz = Math.max(0, p.buzz - c.decay);               // gradual sobering up (after a pause: a fresh beer lasts)
      const lvl = levelOf(c, p.buzz), L = c.levels[lvl];
      if (lvl !== p.lvl) {
        sim.emit(m, { type: 'buzz_level', id: f.id, level: lvl, name: L.name, up: lvl > p.lvl, x: f.x, y: f.y, z: f.z });
        if (lvl > p.lvl) chuckle(m, f, 'level', true);
        p.lvl = lvl;
      }
      /* the whole gameplay effect of Buzz: a small power bonus, a little knockback resistance, and at most -5% speed */
      f.mod.speed = -L.slow; f.mod.dmg = L.power;
      f.mod.res = L.res + (drinking ? c.drinkRes : 0) + (p.emp > 0 ? c.braceRes : 0);
      f.mod.atk = 0;
      tickDrink(m, f);
      if (--p.idle <= 0) {                                                                 // idle chuckles: more often the drunker he is
        const band = c.idleEvery[lvl];
        p.idle = band[0] + Math.floor(m.rng() * (band[1] - band[0]));
        if (f.state === 'neutral') chuckle(m, f, 'idle', false);
      }
    },
    /* a hit of his own landed (variants' hits carry `mn` and never count) */
    onDealt(m, f, tgt, h, strength, dmg) {
      if (h.mn) return;
      const c = defOf(f).passive;
      if (strength === 'finisher' && h.fx === 'brawl3') { addBuzz(m, f, c.comboBuzz); chuckle(m, f, 'combo', true); return; }   // completing the 3-hit combo
      if (h.fx === 'mug') { addBuzz(m, f, c.mugBuzz); chuckle(m, f, 'hit', true); return; }
      if (h.fx === 'shoulder') { chuckle(m, f, 'hit', true); return; }
      if (h.fx === 'beer_can') { addBuzz(m, f, c.canBuzz); if (m.rng() < .35) chuckle(m, f, 'hit', false); return; }
      if (strength === 'heavy' || strength === 'finisher' || m.rng() < .22) chuckle(m, f, 'hit', false);
    },
    onEvent(m, f, ev, c) {
      if (ev.type === 'perfect_dodge' && ev.id === f.id) chuckle(m, f, 'dodge', true);
      else if (ev.type === 'ko' && ev.by === f.id) chuckle(m, f, 'ko', true);
      else if (ev.type === 'brace_absorb' && ev.id === f.id) chuckle(m, f, 'brace', true);
      else if (ev.type === 'ko' && ev.id !== f.id && m.rng() < .3) chuckle(m, f, 'event', false);
    }
  });

  /* a small bouncing beer can (the empty can / barrage cans / the max-Buzz crushed can) */
  function can(m, f, o) {
    return sim.spawnEntity(m, {
      type: 'linear', owner: f.id, x: o.x, y: o.y, z: o.z, vx: o.vx, vz: o.vz, vy: o.vy, yaw: Math.atan2(o.vx, o.vz), life: o.life, gravity: o.gravity,
      shape: { type: 'cylinder', radius: o.radius || .7, yMin: -.3, yMax: 2 }, bounds: { type: 'radial', margin: 12 }, despawnOnHit: true,
      bounce: o.bounce, visual: { id: 'beer_can', spin: o.spin || .35, crushed: !!o.crushed, small: true },
      hit: sim.makeHit(o.hit, { fx: 'beer_can', melee: false })
    });
  }
  function aimDir(f, intent) {
    let ax, az;
    const aim = intent && intent.aim;
    if (aim && (aim.x || aim.z)) { ax = aim.x; az = aim.z; } else { ax = Math.sin(f.ang); az = Math.cos(f.ang); }
    const l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
    f.ang = Math.atan2(ax, az); f.faceWant = f.ang;
    return [ax, az, aim];
  }

  /* ---------------- G: Crack a Cold One ---------------- */
  LR.abilities.register('crack_a_cold_one', {
    slots: ['special'],
    canStart(m, f) { return f.state === 'neutral' && f.ground; },
    start(m, f, c, n) {
      const mv = { id: 'cold_one', animation: 'cold_one', windup: c.frames, active: 0, recovery: c.recovery, armorRank: c.armorRank, armorDmg: c.armorDmg, hit: null };
      sim.beginMove(m, f, n, 'cold', mv, { assist: 0 });
      f.act.drink = { crushed: (f.p.buzz || 0) >= defOf(f).passive.crushAt };
      sim.emit(m, { type: 'beer_crack', id: f.id, x: f.x, y: f.y, z: f.z, crush: f.act.drink.crushed });
    },
    /* called by the passive's tick every frame the drink move is running (see tickDrink) */
    finishDrink(m, f) {
      const C = defOf(f).special, P = defOf(f).passive, crushed = f.act.drink.crushed;
      const sx = Math.sin(f.atkAng), sz = Math.cos(f.atkAng);
      if (!crushed) { addBuzz(m, f, C.buzz); sim.emit(m, { type: 'drink_done', id: f.id, x: f.x, y: f.y, z: f.z, buzz: f.p.buzz }); chuckle(m, f, 'drink', true); }
      else { sim.emit(m, { type: 'can_crush', id: f.id, x: f.x, y: f.y + 1.6, z: f.z }); chuckle(m, f, 'drink', true); }
      /* the empty can: a small projectile; at max Buzz it is crushed on the forehead and thrown AT an opponent */
      let dx = sx, dz = sz, vy = C.can.vy; const [foe, d] = sim.nearest(m, f);
      if (crushed && foe) { dx = foe.x - f.x; dz = foe.z - f.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; vy = C.crush.vy; }
      const K = crushed ? C.crush : C.can;
      can(m, f, { x: f.x + dx * .7, y: f.y + 1.5, z: f.z + dz * .7, vx: dx * K.speed, vz: dz * K.speed, vy, life: 70, gravity: K.gravity, crushed,
        bounce: { max: 1, e: .4, keep: .8 }, hit: K.hit });
    }
  });
  /* the drink completes when its windup is over; being interrupted (a heavy hit) leaves state 'attack' first */
  function tickDrink(m, f) {
    const a = f.state === 'attack' && f.act;
    if (a && a.move.id === 'cold_one' && !a.done && a.t >= a.move.windup - 1) { a.done = true; ab('crack_a_cold_one').finishDrink(m, f); }
    else if (a && a.move.id === 'cold_one' && a.t === 8) sim.emit(m, { type: 'gulp', id: f.id, x: f.x, y: f.y, z: f.z });
  }

  /* ---------------- Q: Beer Barrage ---------------- */
  LR.abilities.register('beer_barrage', {
    slots: ['ranged'],
    start(m, f, c, intent) {
      const [ax, az, aim] = aimDir(f, intent);
      const lvl = levelOf(defOf(f).passive, f.p.buzz || 0);
      m.emitters.push({ id: m.nextId++, ability: 'beer_barrage', owner: f.id, t: 0, ax, az, py: aim && aim.y != null ? aim.y : 0, n: c.cans + (lvl >= 3 ? 1 : 0), lvl });
      sim.emit(m, { type: 'cooler_open', id: f.id, x: f.x, y: f.y, z: f.z });
    },
    tickEmitter(m, em) {
      const f = m.fighters[em.owner], c = defOf(f).ranged;
      if (!sim.alive(f) || em.t > c.every * em.n + 4) return true;
      if (em.t % c.every === 0 && em.t / c.every < em.n) {
        const i = em.t / c.every, spread = (em.n === 1 ? 0 : (i / (em.n - 1) - .5)) * c.fan + (m.rng() - .5) * c.jitter;
        const a = Math.atan2(em.ax, em.az) + spread, sx = Math.sin(a), sz = Math.cos(a);
        const kbMul = 1 + c.knockbackPerLevel * em.lvl;                                     // higher Buzz: slightly more knockback
        const h = Object.assign({}, c.hit, { knockback: { base: c.hit.knockback.base * kbMul, scale: c.hit.knockback.scale * kbMul } });
        can(m, f, { x: f.x + sx * .8, y: f.y + 1.45, z: f.z + sz * .8, vx: sx * c.speed, vz: sz * c.speed, vy: c.vy + clamp(em.py, -.8, .8) * c.pitch, life: c.life, gravity: c.gravity,
          bounce: c.bounce, hit: h, spin: .4 });
        sim.emit(m, { type: 'can_throw', id: f.id, x: f.x, y: f.y + 1.4, z: f.z, i });
      }
      em.t++;
      return false;
    }
  });

  /* ---------------- E: Drunken Stumble ---------------- */
  LR.abilities.register('drunken_stumble', {
    slots: ['splash'],
    canStart(m, f) { return f.state === 'neutral' && (f.ground || !f.airAbil); },          // one air stumble per airtime
    start(m, f, c, n) {
      const air = !f.ground, T = air ? c.air : c.ground;
      let intent = n;
      if (air) {
        f.airAbil = true;
        const r = Math.hypot(f.x, f.z);
        if (!(n.mx || n.mz) && (r > m.arena.radius * .8 || f.y < -1)) intent = Object.assign({}, n, { mx: -f.x / (r || 1), mz: -f.z / (r || 1) });   // no stick off-stage: stumble home
      }
      const total = T.windup + T.active;
      const mv = { id: 'drunken_stumble', animation: 'stumble', windup: T.windup, active: T.active, recovery: T.recovery, landingLag: c.landingLag,
        advance: { speed: T.speed, frames: total }, float: air ? { frames: total, vy: T.floatVy } : null, hit: c.hit, steer: c.steer };
      sim.beginMove(m, f, intent, 'tackle', mv, { assist: air ? 0 : 2.8 });
      sim.emit(m, { type: 'stumble', id: f.id, air, x: f.x, y: f.y, z: f.z });
    }
  });

  /* ======================= F: Into the Dannyverse ======================= */
  const floorAt = (m, x, y, z) => sim.floorBelow(m, { x, y: y + 1.4, z });
  const foesOf = (m, f) => sim.foesOf(m, f);
  const nearestOf = (v, foes) => { let b = null, bd = 1e9; for (const o of foes) { const d = Math.hypot(o.x - v.x, o.z - v.z); if (d < bd) { bd = d; b = o; } } return [b, bd]; };

  /* damage / knockback numbers shared by every profession hit (each profession scales them by its own `dmg`) */
  function hitCfg(U_, A, k, ds) {
    return {
      radius: A.radius, vertical: 2.3, damage: +(A.dmg * ds).toFixed(2), strength: 'light', fx: A.fx, hitstop: U_.hitstop, mn: U_.immune,
      knockback: { base: A.kb[0], scale: A.kb[1] }, lift: { base: A.lift == null ? .05 : A.lift, scale: .0008 }, stun: Math.min(U_.maxStun, A.stun || 14),
      shield: { damage: A.dmg * ds * 2.2, push: .05, breakStun: 70, meterGain: 0 },
      shake: { amount: U_.shake, scope: 'involved', onShield: false }
    };
  }
  function projEntity(m, f, v, A, ang, ds, U_) {
    const sx = Math.sin(ang), sz = Math.cos(ang), H = hitCfg(U_, A, v.kind, ds);
    const e = {
      type: 'linear', owner: f.id, x: v.x + sx * .9, y: v.y + 1.3, z: v.z + sz * .9, vx: sx * A.speed, vz: sz * A.speed, vy: A.vy || 0, yaw: ang, life: A.life, gravity: A.gravity || 0,
      shape: { type: 'cylinder', radius: A.size || .75, yMin: -.35, yMax: 2.1 }, bounds: { type: 'radial', margin: 12 }, despawnOnHit: true, mn: U_.immune,
      visual: { id: 'variant_shot', kind: v.kind, shot: A.shot, spin: A.spin || 0, size: A.size || .75 }
    };
    if (A.explode) e.explode = Object.assign({ onExpire: false, radius: A.explode }, H, { radius: A.explode });
    else e.hit = sim.makeHit(H, { fx: A.fx, mn: U_.immune, melee: false, strength: 'projectile' });
    return sim.spawnEntity(m, e);
  }

  /* one attack of one variant. `v.act` = {A, t, ang}; returns true when the attack is over. */
  function runAttack(m, f, em, v, U_) {
    const A = v.act.A, a = v.act, ds = em.ds;
    a.t++;
    const t = a.t - A.windup;                                                     // frames since the windup ended
    const fx = Math.sin(a.ang), fz = Math.cos(a.ang);
    if (A.b === 'melee') {
      if (t === 1) {
        const cx = v.x + fx * A.reach * .75, cz = v.z + fz * A.reach * .75;
        sim.emit(m, { type: 'variant_atk', v: v.n, kind: v.kind, b: 'melee', x: cx, y: v.y, z: cz, dx: fx, dz: fz, radius: A.radius });
        sim.areaHit(m, f, cx, v.y + 1, cz, hitCfg(U_, A, v.kind, ds), { x: fx, z: fz });
      }
      return t >= A.active;
    }
    if (A.b === 'charge') {
      if (t >= 1 && t <= A.dur) {
        const wob = A.wobble ? Math.sin(t * A.wobble.f + v.n) * A.wobble.a : 0, ang = a.ang + wob;
        v.x += Math.sin(ang) * A.speed; v.z += Math.cos(ang) * A.speed; v.ang = ang;
        if (t % 3 === 0) sim.areaHit(m, f, v.x + Math.sin(ang) * .6, v.y + 1, v.z + Math.cos(ang) * .6, hitCfg(U_, A, v.kind, ds), { x: Math.sin(ang), z: Math.cos(ang) });
        if (t === 1) sim.emit(m, { type: 'variant_atk', v: v.n, kind: v.kind, b: 'charge', x: v.x, y: v.y, z: v.z, dx: fx, dz: fz, radius: A.radius });
      }
      if (t === A.dur + 1 && A.finish) {
        sim.emit(m, { type: 'variant_atk', v: v.n, kind: v.kind, b: 'slam', x: v.x, y: v.y, z: v.z, dx: fx, dz: fz, radius: A.finish.radius });
        sim.areaHit(m, f, v.x, v.y + 1, v.z, hitCfg(U_, Object.assign({}, A, A.finish), v.kind, ds), { x: fx, z: fz });
      }
      return t >= A.dur + (A.finish ? 2 : 0);
    }
    if (A.b === 'proj') {
      const burst = A.burst || { n: 1, every: 1 };
      if (t >= 1 && (t - 1) % burst.every === 0 && (t - 1) / burst.every < burst.n) {
        const cnt = A.count || 1;
        for (let i = 0; i < cnt; i++) {
          const spr = A.random ? (m.rng() - .5) * A.spread * 2 : (cnt === 1 ? 0 : (i / (cnt - 1) - .5) * A.spread);
          projEntity(m, f, v, A, a.ang + spr, ds, U_);
        }
        sim.emit(m, { type: 'variant_atk', v: v.n, kind: v.kind, b: 'proj', x: v.x, y: v.y + 1.3, z: v.z, dx: fx, dz: fz, radius: 0 });
      }
      return t >= (burst.n - 1) * burst.every + 2;
    }
    if (A.b === 'cone') {                                                          // fire hose: short pulses along a line, each pushes
      if (t >= 1 && t <= A.dur && t % A.every === 1) {
        const k = Math.floor((t - 1) / A.every), reach = A.reach * (.45 + .55 * Math.min(1, k / 2));
        sim.emit(m, { type: 'variant_atk', v: v.n, kind: v.kind, b: 'cone', x: v.x + fx * reach * .5, y: v.y, z: v.z + fz * reach * .5, dx: fx, dz: fz, radius: A.radius });
        sim.areaHit(m, f, v.x + fx * reach, v.y + 1, v.z + fz * reach, hitCfg(U_, A, v.kind, ds), { x: fx, z: fz });
        sim.areaHit(m, f, v.x + fx * reach * .55, v.y + 1, v.z + fz * reach * .55, hitCfg(U_, A, v.kind, ds), { x: fx, z: fz });
      }
      return t >= A.dur;
    }
    if (A.b === 'pull') {                                                          // lasso: the target is dragged toward the cowboy
      if (t === 1) {
        const tg = a.tgt;
        sim.emit(m, { type: 'variant_atk', v: v.n, kind: v.kind, b: 'pull', x: v.x, y: v.y + 1.2, z: v.z, dx: fx, dz: fz, radius: 0, tx: tg ? tg.x : v.x + fx * A.range, tz: tg ? tg.z : v.z + fz * A.range });
        if (tg && sim.alive(tg)) {
          const dx = tg.x - v.x, dz = tg.z - v.z, d = Math.hypot(dx, dz) || 1;
          if (d <= A.range + 1 && Math.abs(dx / d * fx + dz / d * fz) > .5) {
            const px = tg.x + dx / d * 1.1, pz = tg.z + dz / d * 1.1;             // a point BEHIND the target: the push direction becomes "toward the cowboy"
            sim.areaHit(m, f, px, tg.y + 1, pz, Object.assign(hitCfg(U_, A, v.kind, ds), { radius: 1.6 }), { x: -dx / d, z: -dz / d });
          }
        }
      }
      return t >= A.active;
    }
    if (A.b === 'slide') {                                                         // janitor: slides on the mop, leaving slippery puddles
      if (t >= 1 && t <= A.dur) {
        v.x += fx * A.speed; v.z += fz * A.speed;
        if (t % 3 === 0) sim.areaHit(m, f, v.x, v.y + 1, v.z, hitCfg(U_, A, v.kind, ds), { x: fx, z: fz });
        if (t % A.puddleEvery === 1) {
          sim.spawnZone(m, f.id, v.x, v.y, v.z, { kind: 'mop', radius: A.puddle.radius, accel: A.puddle.accel, decel: A.puddle.decel }, A.puddle.life, A.puddle.cap);
          sim.emit(m, { type: 'bean_puddle', owner: f.id, x: v.x, y: v.y, z: v.z, radius: A.puddle.radius });
        }
      }
      return t >= A.dur;
    }
    return true;
  }

  /* move a variant on its own level; it never leaves the stage and never blocks anybody (no collision with fighters at all) */
  function stepTo(m, v, tx, tz, speed) {
    const dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz);
    if (d > .01) { const s = Math.min(speed, d); v.x += dx / d * s; v.z += dz / d * s; }
  }
  function settle(m, v) {
    const R = m.arena.radius - 1.2, r = Math.hypot(v.x, v.z);
    if (r > R) { v.x *= R / r; v.z *= R / r; }
    const fl = floorAt(m, v.x, v.y, v.z);
    v.y = fl === -Infinity ? v.y : fl;
  }

  function spawnVariant(m, f, em, kind, i) {
    const C = defOf(f).ultimate, V = C.variants.list.find(x => x.id === kind), P = em.portal;
    const a = (m.rng() - .5) * 1.4 + P.ang, r = 1 + m.rng() * 1.2;
    const v = { n: i, kind, x: P.x + Math.sin(a) * r, y: P.y, z: P.z + Math.cos(a) * r, ang: P.ang + Math.PI, st: 'enter', t: 0, cd: 20 + Math.floor(m.rng() * 30), act: null,
      life: C.variants.lifeMin + Math.floor(m.rng() * (C.variants.lifeMax - C.variants.lifeMin)), tgt: -1, retarget: 0, laugh: 90 + Math.floor(m.rng() * 200), rec: 0 };
    const e = sim.spawnEntity(m, { type: 'linear', owner: f.id, x: v.x, y: v.y, z: v.z, vx: 0, vz: 0, yaw: v.ang, life: v.life + C.variants.enterFrames + C.variants.leaveFrames + 30, shape: null,
      bounds: { type: 'none' }, despawnOnHit: false, visual: { id: 'variant', kind, st: 'enter', t: 0, n: i, wind: 0, speed: 0 } });
    v.eid = e.id;
    em.v.push(v);
    sim.emit(m, { type: 'variant_in', owner: f.id, v: i, kind, x: v.x, y: v.y, z: v.z });
    return v;
  }

  function tickVariant(m, f, em, v, foes, C, U_) {
    const ent = m.entities.find(e => e.id === v.eid), VC = C.variants;
    v.t++;
    if (!ent) { v.dead = true; return; }
    const D = VC.list.find(x => x.id === v.kind);
    if (v.st === 'enter') {
      stepTo(m, v, em.portal.x + Math.sin(em.portal.ang + Math.PI) * 3.4, em.portal.z + Math.cos(em.portal.ang + Math.PI) * 3.4, D.speed * 1.2);
      if (v.t >= VC.enterFrames) { v.st = 'seek'; v.t = 0; }
    } else if (v.st === 'leave') {
      stepTo(m, v, em.portal.x, em.portal.z, VC.leaveSpeed);
      if (v.t >= VC.leaveFrames || Math.hypot(em.portal.x - v.x, em.portal.z - v.z) < 1.1) { v.dead = true; sim.emit(m, { type: 'variant_out', owner: f.id, v: v.n, kind: v.kind, x: v.x, y: v.y, z: v.z }); }
    } else {
      if (em.t - v.born >= v.life) { v.st = 'leave'; v.t = 0; v.act = null; }
      let tg = m.fighters[v.tgt];
      if (!tg || !sim.alive(tg) || --v.retarget <= 0) {
        const pool = foes.filter(o => o !== f); v.retarget = 90 + Math.floor(m.rng() * 90);
        if (pool.length) { const pick = m.rng() < .6 ? nearestOf(v, pool)[0] : pool[Math.floor(m.rng() * pool.length) % pool.length]; v.tgt = pick.id; tg = pick; }
        else tg = null;
      }
      if (v.st === 'seek' || v.st === 'rec') {
        if (v.cd > 0) v.cd--;
        if (!tg) { v.ang += .02; }
        else {
          const dx = tg.x - v.x, dz = tg.z - v.z, d = Math.hypot(dx, dz) || 1, want = Math.atan2(dx, dz);
          v.ang += clamp(U.wrapAngle(want - v.ang), -.18, .18);
          const A = (D.atk2 && d < D.atk2.under) ? D.atk2 : D.atk;
          const prefer = A.keep != null ? A.keep : A.reach != null ? A.reach * .85 : 3;
          if (v.st === 'rec') { if (--v.rec <= 0) v.st = 'seek'; }
          else if (d > prefer + .4) stepTo(m, v, v.x + dx / d * 3, v.z + dz / d * 3, D.speed);
          else if (A.keep != null && d < A.keep - 1.2) stepTo(m, v, v.x - dx / d * 3, v.z - dz / d * 3, D.speed * .7);   // ranged variants back off a little
          if (v.st === 'seek' && v.cd <= 0 && d <= (A.range != null ? A.range : prefer + 1.6) && em.attackers < VC.maxAttackers && Math.abs(U.wrapAngle(want - v.ang)) < .5) {
            v.st = 'wind'; v.t = 0; v.act = { A, t: 0, ang: want, tgt: tg }; em.attackers++;
            sim.emit(m, { type: 'variant_wind', owner: f.id, v: v.n, kind: v.kind, b: A.b, x: v.x, y: v.y, z: v.z });
          }
        }
      } else if (v.st === 'wind') {
        v.act.t++;
        if (v.act.t < v.act.A.windup * .55 && v.act.tgt && sim.alive(v.act.tgt)) v.act.ang = Math.atan2(v.act.tgt.x - v.x, v.act.tgt.z - v.z);   // aims early, then commits (a readable telegraph)
        v.ang = v.act.ang;
        if (v.act.t >= v.act.A.windup) { v.st = 'act'; v.t = 0; }
      } else if (v.st === 'act') {
        if (runAttack(m, f, em, v, U_)) { v.st = 'rec'; v.rec = D.recover; v.cd = v.act.A.cd + Math.floor(m.rng() * 24); v.act = null; v.t = 0; }
      }
      if (--v.laugh <= 0) { v.laugh = 150 + Math.floor(m.rng() * 260); sim.emit(m, { type: 'variant_chuckle', owner: f.id, v: v.n, kind: v.kind, x: v.x, y: v.y, z: v.z }); }
    }
    settle(m, v);
    ent.x = v.x; ent.y = v.y; ent.z = v.z; ent.yaw = v.ang;
    const vis = ent.visual; vis.st = v.st; vis.t = v.t; vis.wind = v.st === 'wind' ? v.t / (v.act ? v.act.A.windup : 1) : 0; vis.act = v.st === 'act' && v.act ? v.act.t - v.act.A.windup : 0;
  }

  LR.abilities.register('into_the_dannyverse', {
    slots: ['ultimate'],
    canStart(m, f) { return !m.emitters.some(e => e.owner === f.id && e.ability === 'into_the_dannyverse'); },
    start(m, f, c) {
      m.cutscene = { owner: f.id, t: 0, frames: c.cutscene.frames };
      f.hitCount = {};
      sim.emit(m, { type: 'cutscene_start', owner: f.id, character: f.character });
    },
    /* the cutscene is over: Orange is back in control (state 'neutral'); the portal opens behind him and the emitter takes over */
    cutsceneEnd(m, f, c) {
      const fl = sim.floorBelow(m, f);
      if (fl > -Infinity) { f.y = fl; f.ground = true; f.vy = 0; }
      f.vx = f.vz = f.kx = f.kz = 0;
      sim.enter(m, f, 'neutral', null, true);
      f.ult = 0; f.inv = 0;
      const VC = c.variants, n = VC.countMin + Math.floor(m.rng() * (VC.countMax - VC.countMin + 1));
      const kinds = VC.list.map(v => v.id);
      for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(m.rng() * (i + 1)); const t = kinds[i]; kinds[i] = kinds[j]; kinds[j] = t; }   // seeded shuffle: a different crowd every time
      const ang = f.ang + Math.PI, px = f.x + Math.sin(ang) * VC.portalDist, pz = f.z + Math.cos(ang) * VC.portalDist;
      let r = Math.hypot(px, pz); const R = m.arena.radius - 2, cx = r > R ? px * R / r : px, cz = r > R ? pz * R / r : pz;
      const py = floorAt(m, cx, f.y, cz), py2 = py === -Infinity ? f.y : py;
      const portal = sim.spawnEntity(m, { type: 'linear', owner: f.id, x: cx, y: py2, z: cz, vx: 0, vz: 0, yaw: ang + Math.PI, life: 2000, shape: null, bounds: { type: 'none' }, despawnOnHit: false,
        visual: { id: 'portal', phase: 'open', k: 0, radius: VC.portalRadius } });
      const em = { id: m.nextId++, ability: 'into_the_dannyverse', owner: f.id, t: 0, n, kinds: kinds.slice(0, n), spawned: 0, v: [], portal: { x: cx, y: py2, z: cz, ang: ang + Math.PI, eid: portal.id }, ds: clamp(VC.budget / n, VC.dsMin, VC.dsMax), attackers: 0, closing: 0, finale: false };
      m.emitters.push(em);
      sim.emit(m, { type: 'cutscene_end', owner: f.id });
      sim.emit(m, { type: 'portal_open', owner: f.id, x: cx, y: py2, z: cz, n });
    },
    tickEmitter(m, em) {
      m.ultCtx = em.owner;                                           // entities the crowd spawns are tagged as ultimate entities (sim/meter.js)
      const done = tickDannyverse(m, em);
      m.ultCtx = null;
      return done;
    }
  });
  function tickDannyverse(m, em) {
    {
      const f = m.fighters[em.owner], C = defOf(f).ultimate, VC = C.variants, U_ = VC.hit;
      const portal = m.entities.find(e => e.id === em.portal.eid);
      const kill = () => { for (const v of em.v) { const e = m.entities.find(x => x.id === v.eid); if (e) e.life = 1; } if (portal) portal.life = 1; };
      if (!sim.alive(f) || !f.ultActive) { kill(); return true; }                      // Orange eliminated / lost the life: every variant vanishes
      em.t++;
      const foes = foesOf(m, f);
      if (portal) { const o = portal.visual; o.k = em.closing ? 1 - em.closing / VC.collapseFrames : Math.min(1, em.t / VC.openFrames); o.phase = em.closing ? 'collapse' : 'open'; o.t = em.t; }
      if (!em.closing) {
        if (em.t >= VC.spawnStart && em.spawned < em.n && (em.t - VC.spawnStart) % VC.spawnEvery === 0) {
          const v = spawnVariant(m, f, em, em.kinds[em.spawned], em.spawned); v.born = em.t; em.spawned++;
        }
      }
      em.attackers = em.v.filter(v => v.st === 'wind' || v.st === 'act').length;
      for (const v of em.v) if (!v.dead) tickVariant(m, f, em, v, foes, C, U_);
      for (let i = em.v.length - 1; i >= 0; i--) if (em.v[i].dead) { const e = m.entities.find(x => x.id === em.v[i].eid); if (e) e.life = 1; em.v.splice(i, 1); }
      if (!em.closing && em.spawned >= em.n && em.v.length === 0) { em.closing = 1; sim.emit(m, { type: 'portal_close', owner: f.id, x: em.portal.x, y: em.portal.y, z: em.portal.z }); }
      else if (em.closing) {
        em.closing++;
        if (em.closing >= VC.collapseFrames) {
          if (portal) portal.life = 1;
          f.p.finT = m.frame;
          sim.emit(m, { type: 'dannyverse_end', owner: f.id, x: f.x, y: f.y, z: f.z });     // the triumphant "another beer" pose
          return true;
        }
      }
      return false;
    }
  }

  /* ---------------- AI profile: unpredictable brawler ---------------- */
  LR.aiProfiles.register('orange', Object.freeze(Object.assign({}, LR.aiProfiles.get('default'), {
    meleeRange: 2.5, closeSlow: 1.8, heavyW: .3, grabW: .06, comboW: .55, heavyHold: [10, 26],
    splashRange: 6, splashProb: .03, rangedMin: 4.5, rangedMax: 13, rangedProb: .03,
    specialProb: .02, specialWhen: (f, d) => d > 4 && (f.p.buzz || 0) < 90,
    ultRange: 9, ultProb: .07
  })));
})();
