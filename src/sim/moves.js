/* ==== sim/moves.js — melee moves: combo, heavy (charge), running, aerial, slam (PURE) ====
   One executor runs every melee move from data: windup -> active -> recovery. During active frames the
   move scans for targets; each target can be hit at most once per move (act.hits registry).
   Characters differ only in the data (frame numbers, hit shapes, animation ids), never in this code. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, B = LR.balance, U = LR.util;

  /* Pick the direction an attack goes: stick direction (else facing), softly assisted toward a nearby foe. */
  function pickAngle(m, f, n, assist) {
    let ang = (n.mx || n.mz) ? Math.atan2(n.mx, n.mz) : f.ang;
    const [t, d] = sim.nearest(m, f);
    if (t && d < assist) {
      const a = Math.atan2(t.x - f.x, t.z - f.z);
      if (Math.abs(U.wrapAngle(a - ang)) < 1.75) ang = a;
    }
    return ang;
  }

  function begin(m, f, n, kind, mv, o) {
    o = o || {};
    f.atkAng = pickAngle(m, f, n, o.assist != null ? o.assist : 3.8); f.faceWant = f.atkAng;
    const act = { kind, move: mv, idx: o.idx || 0, t: o.skip || 0, total: mv.windup + mv.active + mv.recovery, hits: {}, connected: false, frac: o.frac || 0, air: !f.ground };
    if (sim.identityStart) sim.identityStart(m, f, sim.defOf(f), act);
    sim.enter(m, f, 'attack', act);
    sim.emit(m, { type: 'attack_start', id: f.id, kind, move: mv.id, frac: act.frac, x: f.x, y: f.y, z: f.z });
  }
  sim.startCombo = function (m, f, def, n, idx, skip) {
    begin(m, f, n, 'combo', def.moves.combo[idx], { idx, skip });
    f.comboIdx = idx;
  };
  sim.beginMove = begin;                      // abilities (e.g. a tackle) start a data-driven move through this
  /* Charged heavies. dir: 'forward' (default), 'up' (hold JUMP while releasing), 'down' (hold the slam key), 'air' (charged in the air).
     Characters may define moves.heavyUp / heavyDown / airHeavy; missing ones fall back to the forward heavy. */
  const DIRS = new Map();                                                     // generated directional heavies, per DEFINITION object (a form shares its base's id, not its moves)
  sim.directionalMoves = function (def) {
    let d = DIRS.get(def);
    if (!d) { const g = LR.moveset.directional(def.moves.heavy), M = def.moves; d = { heavyUp: M.heavyUp || g.heavyUp, heavyDown: M.heavyDown || g.heavyDown, airHeavy: M.airHeavy === false ? null : (M.airHeavy || g.airHeavy) }; DIRS.set(def, d); }
    return d;
  };
  sim.heavyFor = function (def, dir) {
    const D = sim.directionalMoves(def);
    return (dir === 'up' && D.heavyUp) || (dir === 'down' && D.heavyDown) || (dir === 'air' && D.airHeavy) || def.moves.heavy;
  };
  sim.startHeavy = function (m, f, def, n, frac, dir) {
    dir = dir || 'forward';
    if (dir === 'forward' && def.moves.heavy.grabMove) { sim.startHeavyGrab(m, f, def, n, frac); return; }   // heavy that is a grab (Resisting Arrest)
    const mv = sim.heavyFor(def, dir);
    begin(m, f, n, 'heavy', mv, { frac }); f.act.dir = dir; if (dir === 'air') f.act.air = true;
    if (sim.identityHeavy) sim.identityHeavy(m, f, def, f.act);
    sim.emit(m, { type: 'charge_release', id: f.id, frac, dir, move: mv.id });
  };
  /* knockback multiplier for a charge fraction: piecewise-linear through [frac, mult] points (balance.charge.kb or move.charge.kb) */
  sim.chargeCurve = function (pts, frac) {
    if (frac <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (frac <= pts[i][0]) { const a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (frac - a[0]) / (b[0] - a[0]); }
    return pts[pts.length - 1][1];
  };
  /* charge settings for a character: the balance table, shaped by weight (heavier llamas charge slower and hit harder, light ones are
     quicker with a lower cap), then any per-move override (move.charge = { max, kb, damageBonus, holdMax, ... }) */
  const CCACHE = new Map();                                                   // per DEFINITION object: a form (sim.formDef) has the base id but its own heavy
  sim.chargeCfg = function (def, air) {
    let slot = CCACHE.get(def); if (!slot) CCACHE.set(def, slot = {});
    const key = air ? 'air' : 'ground';
    if (slot[key]) return slot[key];
    const C = B.charge, base = Object.assign({}, C, air ? C.air : {});
    const wf = Math.max(-.15, Math.min(.2, ((def.stats.weight || 1) - 1) * 1.4));
    base.max = base.threshold + Math.round((base.max - base.threshold) * (1 + wf));
    base.kb = base.kb.map(([fr, k], i) => [fr, i === 0 ? k : 1 + (k - 1) * (1 + wf * .5)]);
    const mv = air ? sim.directionalMoves(def).airHeavy : def.moves.heavy;
    if (def.combat && def.combat.charge === false) { base.none = true; base.max = base.threshold + 1; }   // no charging: holding attack fires the heavy as soon as it is a hold
    else if (def.combat && def.combat.charge && !air) Object.assign(base, def.combat.charge);
    return (slot[key] = mv && mv.charge ? Object.assign(base, mv.charge) : base);
  };

  sim.endAttack = function (m, f, def) {
    const a = f.act;
    if (sim.identityEnd) sim.identityEnd(m, f, def, a);
    if (a.kind === 'combo') {
      if (a.idx + 1 >= def.moves.combo.length) { f.comboIdx = 0; f.comboCd = B.combo.finisherCooldown; f.comboWindow = 0; }
      else { f.comboIdx = a.idx + 1; f.comboWindow = B.combo.chainGrace; }
    }
    if (a.kind === 'run') f.runT = 0;
    sim.enter(m, f, 'neutral', null, true);
  };

  /* Build the hit description for one landed move. */
  function moveHit(m, f, mv, frac, dx, dz, a, spot) {
    const h = mv.hit, heavy = a && a.kind === 'heavy', C = heavy ? sim.chargeCfg(sim.defOf(f), a.dir === 'air') : null;
    const sp = spot ? (spot === 'sweet' && h.sweet && h.sweet.dmg ? h.sweet : B.spots[spot]) : null;   // a move may carry its own sweet-spot multipliers (Clear's Critical Calculation)
    const dmg = h.damage * (heavy ? 1 + C.damageBonus * frac : 1) * (sp ? sp.dmg : 1), kb = (heavy ? sim.chargeCurve(C.kb, frac) : 1) * (sp ? sp.kb : 1);
    const full = heavy && frac >= .99, strength = full ? 'devastating' : h.strength;
    const out = {
      damage: dmg, dir: { x: dx, z: dz },
      knockback: { base: h.knockback.base * kb, scale: h.knockback.scale * kb }, lift: h.lift, angle: h.angle,
      stun: h.stun + (heavy ? C.stunBonus * frac : 0), strength, fx: h.fx,
      hitstop: h.hitstop != null ? h.hitstop : (B.hitstop[strength] || 0) + (heavy && !full ? Math.round(3 * frac) : 0),
      charge: heavy ? frac : 0, spot: spot || null, heavyDir: heavy ? (a.dir || 'forward') : null, multiIdx: a && a.hits ? 0 : 0,
      melee: true, meterGain: dmg * B.meter.perDamage,
      shield: { damage: dmg * B.shieldHit.damageMult, push: B.shieldHit.push, breakStun: B.shieldHit.breakStun, meterGain: dmg * B.meter.shieldPerDamage },
      shake: { amount: h.shake * (1 + frac * .8), scope: 'involved', onShield: false }
    };
    return sim.identityHit ? sim.identityHit(m, f, sim.defOf(f), a, out) : out;
  }

  sim.meleeHits = function (m, f, def, a) {
    const mv = a.move, h = mv.hit, fx = Math.sin(f.atkAng), fz = Math.cos(f.atkAng), R = h.range * def.stats.reach * (a.kind === 'heavy' && mv.charge && mv.charge.rangeBonus ? 1 + mv.charge.rangeBonus * (a.frac || 0) : 1);   // charge.rangeBonus: a charged flail reaches further (Red)
    const MU = h.multi;                                                    // intentional multi-hit: { every: frames, max: hits }
    for (const o of m.fighters) {
      if (o === f || !sim.alive(o) || o.inv > 0) continue;
      const prev = a.hits[o.id];
      if (prev && (!MU || prev.n >= MU.max || a.t - prev.t < MU.every)) continue;    // one hit per target per move, unless the move is a multi-hit
      const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz) - (o.bodyR || 0);          // a larger transformed body is easier to reach (bodyR is 0 for everyone else)
      const dy = o.y - f.y;
      if (h.above != null ? (dy >= h.above || dy <= -h.vertical) : Math.abs(dy) >= h.vertical) continue;   // `above`: an upward hitbox reaches higher than it reaches down
      if (h.shape === 'sphere') { if (d >= R) continue; }
      else if (!(d < R && (d < h.close || (dx * fx + dz * fz) / d > h.facingDot))) continue;
      a.hits[o.id] = { n: (prev ? prev.n : 0) + 1, t: a.t }; a.connected = true;
      /* sweet / sour spot: how deep inside the reach the target is (move.hit.sweet: false disables, { tip: true } rewards the far end instead) */
      let spot = null; const SW = h.sweet;
      if (SW !== false && (SW || a.kind === 'heavy')) {                    // by default only heavies have spots; any move can opt in with hit.sweet
        const fr = Math.max(0, d) / R, tip = SW && SW.tip;
        const within = (SW && SW.within) || B.spots.sweet.within;
        if (tip ? fr > 1 - within : fr < within) spot = 'sweet'; else if (tip ? fr < 1 - B.spots.sour.beyond : fr > B.spots.sour.beyond) spot = 'sour';
      }
      { const dl = Math.hypot(dx, dz) || 1, hit = moveHit(m, f, mv, a.frac, dx / dl, dz / dl, a, spot); if (MU) { hit.multiIdx = a.hits[o.id].n; if (a.hits[o.id].n < MU.max) { hit.stun = Math.max(hit.stun, MU.every + 6); } } const res = sim.resolveHit(m, f, o, hit); if (sim.identityLanded) sim.identityLanded(m, f, def, a, res, o); }
    }
    if (sim.decoyMelee && sim.decoyMelee(m, f, h, R, fx, fz)) a.decoyHit = true;                // cardboard decoys collapse when struck
  };

  /* ---------- state handlers ---------- */
  sim.attackState = function (m, f, def, n) {
    const a = f.act, mv = a.move, M = B.movement;
    const t0 = a.t; a.t++;
    if (f.mod.atk > 0) { f.atkAcc += f.mod.atk; if (f.atkAcc >= 1) { f.atkAcc -= 1; a.t++; } }   // attack-speed bonus: occasionally skip a frame
    f.faceWant = f.atkAng; sim.faceToward(f, M.turn.attack);

    if (mv.steer && (n.mx || n.mz)) { f.atkAng += U.clamp(U.wrapAngle(Math.atan2(n.mx, n.mz) - f.atkAng), -mv.steer, mv.steer); f.faceWant = f.atkAng; }   // a steerable charge (Drunken Stumble)
    const adv = mv.advance;
    if (adv && a.t <= adv.frames) { f.vx = Math.sin(f.atkAng) * adv.speed; f.vz = Math.cos(f.atkAng) * adv.speed; }
    else if (f.ground && mv.moveMult) sim.locomote(f, def, n, { speed: mv.moveMult, accel: .8, face: false, noSprint: true });   // ranged moves can be fired while strafing (Golden Burst)
    else if (f.ground) { f.vx *= .6; f.vz *= .6; if (Math.hypot(f.vx, f.vz) < M.stopEps) f.vx = f.vz = 0; }
    else sim.locomote(f, def, n, { accel: .6, face: false, noSprint: true });

    if (mv.float && !f.ground && a.t <= mv.float.frames) { f.noGrav = true; f.vy = mv.float.vy; }   // dive keeps its height (air tackle recovery)
    if (mv.fire) for (let k = 0; k < mv.fire.at.length; k++) { const at = mv.fire.at[k]; if (at > t0 && at <= a.t) { LR.abilities.get(mv.fire.ability).fire(m, f, a, mv, k, n); if (f.act !== a) break; } }   // fire frames (Golden Burst); a frame skipped by an attack-speed bonus still fires
    if (mv.hit && a.t > mv.windup && a.t <= mv.windup + mv.active) sim.meleeHits(m, f, def, a);
    if (f.act !== a) return;                                       // a hit above (perfect-shield punish, a counter) already changed our state: nothing left to advance
    if (a.kind === 'heavy' && !a.missChk && a.t >= mv.windup + mv.active) { a.missChk = true; if (!a.connected) a.total += mv.missRecovery != null ? mv.missRecovery : B.charge.missRecovery; }

    if (mv.chainCombo && a.t >= mv.chainCombo.from && a.t < a.total && sim.take(f, 'attack')) { sim.startCombo(m, f, def, n, mv.chainCombo.idx); return; }   // a move may flow into a combo hit (Half-Off Socks)
    if (a.kind === 'combo') {
      const next = a.idx + 1;
      if (n.attackPress && a.t < mv.chainFrom - 1) a.early = true;                                  // pressed before the chain opened (mashing): no perfect tick for this link
      const age = B.buffer.attack - f.buf.attack;                                                 // how many frames ago the buffered press was made
      if (next < def.moves.combo.length && a.t >= mv.chainFrom && sim.take(f, 'attack')) { const skip = sim.identityChain ? sim.identityChain(m, f, def, a, age) : 0; sim.startCombo(m, f, def, n, next, skip); return; }
    }
    if (a.t >= a.total) sim.endAttack(m, f, def);
  };

  sim.chargeFrac = (C, t) => C.none ? 0 : Math.max(0, Math.min(1, (t - C.threshold) / (C.max - C.threshold)));
  sim.chargeState = function (m, f, def, n) {
    const air = !!f.chargeAir, C = sim.chargeCfg(def, air);
    if (air && f.ground) { f.chargeT = 0; f.chargeAir = false; f.chargeLatch = null; sim.enter(m, f, 'neutral', null, true); sim.emit(m, { type: 'charge_cancel', id: f.id }); return; }   // landed before releasing an aerial heavy: it fizzles
    if (C.none && f.chargeT + 1 >= C.threshold) { f.chargeT = C.threshold; sim.releaseCharge(m, f, def, n); return; }   // a character without charged heavies: it fires right away
    const grew = f.chargeT < C.max;
    if (grew) f.chargeT++; else f.chargeHold = (f.chargeHold || 0) + 1;
    if (grew) {                                                                 // tier / MAX announcements only on the frame the charge actually crosses them
      if (f.chargeT === C.threshold) sim.emit(m, { type: 'charge_ready', id: f.id, air });
      const fr = sim.chargeFrac(C, f.chargeT), prevFr = sim.chargeFrac(C, f.chargeT - 1);
      for (let i = 0; i < C.tiers.length; i++) if (fr >= C.tiers[i] && prevFr < C.tiers[i]) sim.emit(m, { type: 'charge_tier', id: f.id, tier: i + 1, air });
      if (f.chargeT === C.max) sim.emit(m, { type: 'charge_full', id: f.id, air });
    }
    f.chargeDir = air ? 'air' : f.chargeLatch || 'forward';                                    // what releasing NOW would do (shown by the renderer)
    if (f.chargeAir) { f.vx *= .96; f.vz *= .96; if (f.vy < -.12) f.vy = -.12; }                   // a charging aerial falls slowly
    else sim.locomote(f, def, n, { speed: C.moveMult, noSprint: true, turn: B.movement.turn.charge });
    if (!n.attackDown || (f.chargeHold || 0) >= C.holdMax) sim.releaseCharge(m, f, def, n);       // released, or held at full charge too long: it fires
  };

  sim.releaseCharge = function (m, f, def, n) {
    const air = !!f.chargeAir, C = sim.chargeCfg(def, air), t = f.chargeT, dir = air ? 'air' : (f.chargeLatch || 'forward');
    f.chargeT = 0; f.chargeHold = 0; f.chargeAir = false; f.chargeDir = null; f.chargeLatch = null;
    if (t < C.threshold) {
      if (air) { begin(m, f, n, 'air', def.moves.air); return; }
      const mv = def.moves.combo[0];
      sim.startCombo(m, f, def, n, 0, Math.min(t, mv.windup - 1));   // time already spent holding counts as windup
    } else {
      sim.startHeavy(m, f, def, n, sim.chargeFrac(C, t), dir);
    }
  };

  /* Click: aerial / running attack fire on press; grounded click starts a (tap-or-hold) charge. */
  sim.tryAttack = function (m, f, def, n) {
    if (!sim.peek(f, 'attack')) return false;
    const mv = def.moves;
    if (!f.ground) {
      if (f.airAtkCd > 0) return false;
      sim.take(f, 'attack'); f.airAtkCd = mv.air.cooldown;
      if (sim.directionalMoves(def).airHeavy && n.shield) {                                         // attack while holding SHIELD in the air: charge the aerial heavy (a plain tap stays an instant aerial)
        f.chargeT = 0; f.chargeHold = 0; f.chargeAir = true; f.chargeLatch = null; sim.enter(m, f, 'charge');
        sim.emit(m, { type: 'charge_start', id: f.id, air: true });
        return true;
      }
      begin(m, f, n, 'air', mv.air); return true;
    }
    if (f.sprinting && f.runAtkCd <= 0 && Math.hypot(f.vx, f.vz) > def.stats.speed * 1.1) {
      sim.take(f, 'attack'); f.runAtkCd = mv.run.cooldown;
      begin(m, f, n, 'run', mv.run); return true;
    }
    sim.take(f, 'attack');
    if (f.comboWindow > 0 && f.comboIdx > 0 && f.comboCd <= 0) { sim.startCombo(m, f, def, n, f.comboIdx); return true; }
    if (f.comboCd > 0) return true;                 // finisher cooldown: swallow the click (no spam)
    f.chargeT = 0; f.chargeHold = 0; f.chargeAir = false; f.chargeLatch = null; sim.enter(m, f, 'charge');
    sim.emit(m, { type: 'charge_start', id: f.id });
    if (!n.attackDown) sim.releaseCharge(m, f, def, n);   // click and release within one tick
    return true;
  };

  /* ---------- ground slam ---------- */
  sim.trySlam = function (m, f, def, n) {
    if (!sim.peek(f, 'slam')) return false;
    if (f.ground) { sim.take(f, 'slam'); return false; }
    const S = def.moves.slam;
    if (f.slamUsed || f.slamCd > 0 || f.y - sim.floorBelow(m, f) < S.minHeight) return false;
    sim.take(f, 'slam');
    f.slamUsed = true; f.slamCd = S.cooldown;
    sim.enter(m, f, 'slam', { phase: 'wind', t: 0 });
    sim.emit(m, { type: 'slam_start', id: f.id, x: f.x, y: f.y, z: f.z });
    return true;
  };

  sim.slamState = function (m, f, def, n) {
    const S = def.moves.slam, a = f.act; a.t++;
    if (a.phase === 'wind') {
      f.noGrav = true; f.vy = 0; f.vx *= .8; f.vz *= .8;
      if (a.t >= S.windup) { a.phase = 'dive'; a.t = 0; sim.emit(m, { type: 'slam_dive', id: f.id }); }
    } else if (a.phase === 'dive') {
      f.noGrav = true; f.vy = S.diveSpeed;
      sim.locomote(f, def, n, { speed: .4, accel: .5, face: false, noSprint: true });
    } else if (a.phase === 'land') {
      f.vx = f.vz = 0;
      if (a.t >= S.landRecovery) sim.enter(m, f, 'neutral');
    }
  };

  /* Landing from a dive: shockwave around the fighter, then landing recovery. */
  sim.slamLand = function (m, f, def) {
    const S = def.moves.slam, sh = S.shock, a = f.act;
    a.phase = 'land'; a.t = 0; f.vx = f.vz = 0;
    sim.emit(m, { type: 'slam_land', id: f.id, x: f.x, y: f.y, z: f.z, radius: sh.radius, fx: sh.fx });
    sim.emit(m, { type: 'shake', amount: sh.shake, scope: 'global', ids: [f.id] });
    for (const o of m.fighters) {
      if (o === f || !sim.alive(o) || o.inv > 0) continue;
      const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz);
      if (d < sh.radius && Math.abs(o.y - f.y) < sh.vertical) {
        sim.resolveHit(m, f, o, {
          damage: sh.damage, dir: { x: dx / (d || 1), z: dz / (d || 1) }, knockback: sh.knockback, lift: sh.lift, stun: sh.stun,
          strength: sh.strength, fx: sh.fx, melee: true, meterGain: sh.damage * B.meter.perDamage,
          shield: { damage: sh.damage * B.shieldHit.damageMult, push: B.shieldHit.push, breakStun: B.shieldHit.breakStun, meterGain: sh.damage }
        });
      }
    }
  };
})();
