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
    sim.enter(m, f, 'attack', act);
    sim.emit(m, { type: 'attack_start', id: f.id, kind, move: mv.id, frac: act.frac, x: f.x, y: f.y, z: f.z });
  }
  sim.startCombo = function (m, f, def, n, idx, skip) {
    begin(m, f, n, 'combo', def.moves.combo[idx], { idx, skip });
    f.comboIdx = idx;
  };
  sim.beginMove = begin;                      // abilities (e.g. a tackle) start a data-driven move through this
  sim.startHeavy = function (m, f, def, n, frac) {
    if (def.moves.heavy.grabMove) { sim.startHeavyGrab(m, f, def, n, frac); return; }   // heavy that is a grab (Resisting Arrest)
    begin(m, f, n, 'heavy', def.moves.heavy, { frac }); sim.emit(m, { type: 'charge_release', id: f.id, frac });
  };

  sim.endAttack = function (m, f, def) {
    const a = f.act;
    if (a.kind === 'combo') {
      if (a.idx + 1 >= def.moves.combo.length) { f.comboIdx = 0; f.comboCd = B.combo.finisherCooldown; f.comboWindow = 0; }
      else { f.comboIdx = a.idx + 1; f.comboWindow = B.combo.chainGrace; }
    }
    if (a.kind === 'run') f.runT = 0;
    sim.enter(m, f, 'neutral', null, true);
  };

  /* Build the hit description for one landed move. */
  function moveHit(f, mv, frac, dx, dz) {
    const h = mv.hit, dmg = h.damage * (1 + B.charge.damageBonus * frac), kb = 1 + B.charge.knockbackBonus * frac;
    return {
      damage: dmg, dir: { x: dx, z: dz },
      knockback: { base: h.knockback.base * kb, scale: h.knockback.scale * kb }, lift: h.lift,
      stun: h.stun + B.charge.stunBonus * frac, strength: h.strength, fx: h.fx,
      hitstop: (B.hitstop[h.strength] || 0) + Math.round(3 * frac),
      melee: true, meterGain: dmg * B.meter.perDamage,
      shield: { damage: dmg * B.shieldHit.damageMult, push: B.shieldHit.push, breakStun: B.shieldHit.breakStun, meterGain: dmg * B.meter.shieldPerDamage },
      shake: { amount: h.shake * (1 + frac * .8), scope: 'involved', onShield: false }
    };
  }

  sim.meleeHits = function (m, f, def, a) {
    const mv = a.move, h = mv.hit, fx = Math.sin(f.atkAng), fz = Math.cos(f.atkAng), R = h.range * def.stats.reach;
    for (const o of m.fighters) {
      if (o === f || !sim.alive(o) || o.inv > 0 || a.hits[o.id]) continue;
      const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz) - (o.bodyR || 0);          // a larger transformed body is easier to reach (bodyR is 0 for everyone else)
      if (Math.abs(o.y - f.y) >= h.vertical) continue;
      if (h.shape === 'sphere') { if (d >= R) continue; }
      else if (!(d < R && (d < h.close || (dx * fx + dz * fz) / d > h.facingDot))) continue;
      a.hits[o.id] = 1; a.connected = true;
      { const dl = Math.hypot(dx, dz) || 1; sim.resolveHit(m, f, o, moveHit(f, mv, a.frac, dx / dl, dz / dl)); }
    }
    if (sim.decoyMelee && sim.decoyMelee(m, f, h, R, fx, fz)) a.decoyHit = true;                // cardboard decoys collapse when struck
  };

  /* ---------- state handlers ---------- */
  sim.attackState = function (m, f, def, n) {
    const a = f.act, mv = a.move, M = B.movement;
    a.t++;
    if (f.mod.atk > 0) { f.atkAcc += f.mod.atk; if (f.atkAcc >= 1) { f.atkAcc -= 1; a.t++; } }   // attack-speed bonus: occasionally skip a frame
    f.faceWant = f.atkAng; sim.faceToward(f, M.turn.attack);

    if (mv.steer && (n.mx || n.mz)) { f.atkAng += U.clamp(U.wrapAngle(Math.atan2(n.mx, n.mz) - f.atkAng), -mv.steer, mv.steer); f.faceWant = f.atkAng; }   // a steerable charge (Drunken Stumble)
    const adv = mv.advance;
    if (adv && a.t <= adv.frames) { f.vx = Math.sin(f.atkAng) * adv.speed; f.vz = Math.cos(f.atkAng) * adv.speed; }
    else if (f.ground && mv.moveMult) sim.locomote(f, def, n, { speed: mv.moveMult, accel: .8, face: false, noSprint: true });   // ranged moves can be fired while strafing (Golden Burst)
    else if (f.ground) { f.vx *= .6; f.vz *= .6; if (Math.hypot(f.vx, f.vz) < M.stopEps) f.vx = f.vz = 0; }
    else sim.locomote(f, def, n, { accel: .6, face: false, noSprint: true });

    if (mv.float && !f.ground && a.t <= mv.float.frames) { f.noGrav = true; f.vy = mv.float.vy; }   // dive keeps its height (air tackle recovery)
    if (mv.fire && mv.fire.at.indexOf(a.t) >= 0) LR.abilities.get(mv.fire.ability).fire(m, f, a, mv, mv.fire.at.indexOf(a.t), n);   // ranged moves: fire frames (Golden Burst)
    if (mv.hit && a.t > mv.windup && a.t <= mv.windup + mv.active) sim.meleeHits(m, f, def, a);
    if (f.act !== a) return;                                       // a hit above (perfect-shield punish, a counter) already changed our state: nothing left to advance
    if (a.kind === 'heavy' && !a.missChk && a.t >= mv.windup + mv.active) { a.missChk = true; if (!a.connected) a.total += mv.missRecovery != null ? mv.missRecovery : B.charge.missRecovery; }

    if (mv.chainCombo && a.t >= mv.chainCombo.from && a.t < a.total && sim.take(f, 'attack')) { sim.startCombo(m, f, def, n, mv.chainCombo.idx); return; }   // a move may flow into a combo hit (Half-Off Socks)
    if (a.kind === 'combo') {
      const next = a.idx + 1;
      if (next < def.moves.combo.length && a.t >= mv.chainFrom && sim.take(f, 'attack')) { sim.startCombo(m, f, def, n, next); return; }
    }
    if (a.t >= a.total) sim.endAttack(m, f, def);
  };

  sim.chargeState = function (m, f, def, n) {
    const C = B.charge;
    if (f.chargeT < C.max) f.chargeT++;
    if (f.chargeT === C.threshold) sim.emit(m, { type: 'charge_ready', id: f.id });
    if (f.chargeT === C.max) sim.emit(m, { type: 'charge_full', id: f.id });
    sim.locomote(f, def, n, { speed: C.moveMult, noSprint: true, turn: B.movement.turn.charge });
    if (!n.attackDown) sim.releaseCharge(m, f, def, n);
  };

  sim.releaseCharge = function (m, f, def, n) {
    const C = B.charge, t = f.chargeT; f.chargeT = 0;
    if (t < C.threshold) {
      const mv = def.moves.combo[0];
      sim.startCombo(m, f, def, n, 0, Math.min(t, mv.windup - 1));   // time already spent holding counts as windup
    } else {
      sim.startHeavy(m, f, def, n, Math.min(1, (t - C.threshold) / (C.max - C.threshold)));
    }
  };

  /* Click: aerial / running attack fire on press; grounded click starts a (tap-or-hold) charge. */
  sim.tryAttack = function (m, f, def, n) {
    if (!sim.peek(f, 'attack')) return false;
    const mv = def.moves;
    if (!f.ground) {
      if (f.airAtkCd > 0) return false;
      sim.take(f, 'attack'); f.airAtkCd = mv.air.cooldown;
      begin(m, f, n, 'air', mv.air); return true;
    }
    if (f.sprinting && f.runAtkCd <= 0 && Math.hypot(f.vx, f.vz) > def.stats.speed * 1.1) {
      sim.take(f, 'attack'); f.runAtkCd = mv.run.cooldown;
      begin(m, f, n, 'run', mv.run); return true;
    }
    sim.take(f, 'attack');
    if (f.comboWindow > 0 && f.comboIdx > 0 && f.comboCd <= 0) { sim.startCombo(m, f, def, n, f.comboIdx); return true; }
    if (f.comboCd > 0) return true;                 // finisher cooldown: swallow the click (no spam)
    f.chargeT = 0; sim.enter(m, f, 'charge');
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
