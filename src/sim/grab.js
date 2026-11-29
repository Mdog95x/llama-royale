/* ==== sim/grab.js — grab, hold, throw (PURE) ====
   Grab: short-range, ground-only, ignores shields, whiffs against invulnerable (dodging) or hit-stunned targets.
         windup -> active -> missRecovery (long, punishable).  A hit on the grabber cancels the attempt.
   Hold: victim is pinned in front of the grabber for at most `holdMax` frames (victim mashing shortens it).
   Throw: direction = movement input (camera-relative) else facing. Damage/knockback from the throw config.
   Anti-chain: after any release/throw the victim is immune to grabs for `immunity` frames and the grabber
   has `throwRecovery`/`releaseLag` frames of lag. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, B = LR.balance;

  sim.tryGrab = function (m, f, def, n) {
    if (!sim.peek(f, 'grab')) return false;
    if (!f.ground) { sim.take(f, 'grab'); return false; }
    const G = def.moves.grab;
    sim.take(f, 'grab'); f.chargeT = 0;
    sim.enter(m, f, 'grab', { t: 0, total: G.windup + G.active + G.missRecovery, G });
    sim.emit(m, { type: 'grab_start', id: f.id, x: f.x, y: f.y, z: f.z });
    return true;
  };

  sim.grabState = function (m, f, def, n) {
    const a = f.act, G = a.G; a.t++;
    f.vx *= .6; f.vz *= .6;
    if (a.t > G.windup && a.t <= G.windup + G.active) {
      const fx = Math.sin(f.ang), fz = Math.cos(f.ang);
      for (const o of m.fighters) {
        if (o === f || !sim.alive(o) || o.inv > 0 || o.grabImmune > 0 || (sim.sameTeam(f, o) && !m.cfg.friendlyFire)) continue;
        if (o.state === 'hitstun' || o.state === 'grabbed' || o.state === 'hold' || o.state === 'ult') continue;
        const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz);
        if (d < G.range && Math.abs(o.y - f.y) < G.vertical && (d < .7 || (dx * fx + dz * fz) / d > .3)) { f.holdG = G; f.holdFrac = a.frac || 0; f.spinT = 0; startHold(m, f, o); return; }
      }
    }
    if (a.t >= a.total) { sim.emit(m, { type: 'grab_miss', id: f.id }); sim.enter(m, f, 'neutral'); }
  };

  function startHold(m, f, v) {
    sim.releaseGrab(m, v);
    f.holdTarget = v.id; v.heldBy = f.id; f.holdT = 0;
    v.chargeT = 0; v.vx = v.vz = v.kx = v.kz = 0; v.vy = 0;
    sim.enter(m, v, 'grabbed', null, true);
    sim.enter(m, f, 'hold', { t: 0 });
    sim.emit(m, { type: 'grab_hit', attacker: f.id, target: v.id, x: v.x, y: v.y + 1, z: v.z });
  }

  function pinVictim(f, v) {
    v.x = f.x + Math.sin(f.ang) * 1.05; v.z = f.z + Math.cos(f.ang) * 1.05; v.y = f.y; v.vy = 0;
    v.ang = LR.util.wrapAngle(f.ang + Math.PI); v.faceWant = v.ang;
  }

  /* Heavy attack that is a grab (e.g. Resisting Arrest): same grab -> hold -> throw machine, with a longer wind-up,
     a spinning hold and a long, punishable miss recovery. Config = def.moves.heavy.grabMove (a full grab config + spin). */
  sim.startHeavyGrab = function (m, f, def, n, frac) {
    const G = def.moves.heavy.grabMove;
    f.chargeT = 0;
    if (n.mx || n.mz) { f.ang = Math.atan2(n.mx, n.mz); f.faceWant = f.ang; }
    sim.enter(m, f, 'grab', { t: 0, total: G.windup + G.active + G.missRecovery, G, heavy: true, frac });
    sim.emit(m, { type: 'grab_start', id: f.id, heavy: true, x: f.x, y: f.y, z: f.z });
  };

  sim.holdState = function (m, f, def, n) {
    const G = f.holdG || def.moves.grab, v = m.fighters[f.holdTarget];
    if (!v || !sim.alive(v) || v.heldBy !== f.id) { f.holdTarget = null; sim.enter(m, f, 'neutral', null, true); return; }
    f.holdT++; f.vx = f.vz = 0; f.noGrav = true; f.vy = 0;
    pinVictim(f, v);
    const wish = Math.hypot(n.mx, n.mz), S = G.spin;
    if (S) { f.spinT++; f.ang = LR.util.wrapAngle(f.ang + S.rate); f.faceWant = f.ang; }   // spinning the victim around
    else { if (wish > .2) f.faceWant = Math.atan2(n.mx, n.mz); sim.faceToward(f, B.movement.turn.attack); }
    const early = S ? f.spinT >= S.minFrames : true, auto = S && f.spinT >= S.frames;
    if (auto || (early && (sim.take(f, 'grab') || sim.take(f, 'attack')))) {
      const dx = wish > .2 ? n.mx / wish : Math.sin(f.ang), dz = wish > .2 ? n.mz / wish : Math.cos(f.ang);
      sim.enter(m, f, 'throw', { t: 0, total: G.throwWindup + G.throwRecovery, dx, dz, G, done: false, frac: f.holdFrac || 0 });
      sim.emit(m, { type: 'throw_start', id: f.id, dx, dz });
    } else if (f.holdT >= G.holdMax) {
      sim.releaseGrab(m, f, true);
      sim.enter(m, f, 'throw', { t: 0, total: G.releaseLag, G, done: true });
      sim.emit(m, { type: 'grab_release', id: f.id });
    }
  };

  sim.throwState = function (m, f, def, n) {
    const a = f.act, G = a.G; a.t++;
    f.vx = f.vz = 0;
    if (!a.done) {
      const v = m.fighters[f.holdTarget];
      if (v && v.heldBy === f.id) pinVictim(f, v);
      if (a.t === G.throwWindup && v && v.heldBy === f.id) {
        const T = G.throw, fr = a.frac || 0, bonus = G.fracBonus || 0;
        f.holdTarget = null; v.heldBy = null; v.grabImmune = G.immunity;
        sim.enter(m, v, 'neutral', null, true);
        sim.resolveHit(m, f, v, {
          damage: T.damage * (1 + bonus * fr), dir: { x: a.dx, z: a.dz }, fx: T.fx, knockback: bonus ? (km => ({ base: T.knockback.base * km, scale: T.knockback.scale * km }))(sim.chargeCurve(sim.chargeCfg(sim.defOf(f), false).kb, fr)) : T.knockback, charge: bonus ? fr : 0,   /* a charged heavy GRAB follows the same charge curve as every other heavy */ lift: T.lift, stun: T.stun,
          strength: T.strength, melee: true, grab: true, meterGain: T.damage * B.meter.perDamage,
          shake: { amount: T.shake, scope: 'involved', onShield: true }
        });
        a.done = true;
        sim.emit(m, { type: 'throw', id: f.id, target: v.id, dx: a.dx, dz: a.dz, x: v.x, y: v.y + 1, z: v.z });
      }
    }
    if (a.t >= a.total) sim.enter(m, f, 'neutral');
  };

  sim.grabbedState = function (m, f, def, n) {
    const h = m.fighters[f.heldBy];
    if (!h || h.holdTarget !== f.id) { f.heldBy = null; sim.enter(m, f, 'neutral', null, true); return; }
    f.vx = f.vz = 0; f.noGrav = true; f.vy = 0;
    if (n.jump || n.attackPress || n.dodge || n.grab) h.holdT += sim.defOf(h).moves.grab.struggle;   // struggle
    pinVictim(h, f);
  };

  /* Release any grab this fighter is part of (as holder or victim). `timeout` = natural end (no hitstun). */
  sim.releaseGrab = function (m, f, timeout) {
    if (f.holdTarget != null) {
      const v = m.fighters[f.holdTarget], G = sim.defOf(f).moves.grab;
      f.holdTarget = null;
      if (v) {
        v.heldBy = null; v.grabImmune = G.immunity;
        if (v.state === 'grabbed') { sim.enter(m, v, 'neutral', null, true); if (timeout) { v.kx = Math.sin(f.ang) * .1; v.kz = Math.cos(f.ang) * .1; } }
      }
    }
    if (f.heldBy != null) {
      const h = m.fighters[f.heldBy];
      f.heldBy = null; f.grabImmune = Math.max(f.grabImmune, sim.defOf(h || f).moves.grab.immunity);
      if (h) { h.holdTarget = null; if (h.state === 'hold' || h.state === 'throw') sim.enter(m, h, 'neutral', null, true); }
    }
  };
})();
