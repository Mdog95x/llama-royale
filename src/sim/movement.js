/* ==== sim/movement.js — locomotion, jumping, integration, collisions (PURE) ====
   Two separate horizontal velocities:
     (vx, vz)  VOLUNTARY  — what the fighter is doing under their own control (walk/sprint/dodge/lunge)
     (kx, kz)  KNOCKBACK  — externally applied; decays by friction/drag; only hitstun DI can nudge it
   Position += voluntary + knockback each tick, so players can steer during knockback without cancelling it.
   vy is shared (jumps and launches both use it). */
(function () {
  const LR = globalThis.LR, sim = LR.sim, B = LR.balance, PH = LR.physics, U = LR.util;

  sim.faceToward = function (f, rate) {
    const d = U.wrapAngle(f.faceWant - f.ang);
    f.ang = U.wrapAngle(f.ang + Math.max(-rate, Math.min(rate, d)));
  };

  /* Move the voluntary velocity toward a target with a max change per frame. */
  function approach(f, tx, tz, a) {
    const dx = tx - f.vx, dz = tz - f.vz, l = Math.hypot(dx, dz);
    if (l <= a) { f.vx = tx; f.vz = tz; } else { f.vx += dx / l * a; f.vz += dz / l * a; }
  }
  sim.approachVel = approach;

  /* o: {speed: multiplier on top speed, accel: multiplier on acceleration, noSprint, face:false, turn:rate} */
  sim.locomote = function (f, def, n, o) {
    o = o || {};
    const st = def.stats, A = st.accel, M = B.movement;
    const wish = Math.min(1, Math.hypot(n.mx, n.mz));
    const moving = wish > .05;
    const dirx = moving ? n.mx / Math.hypot(n.mx, n.mz) : 0, dirz = moving ? n.mz / Math.hypot(n.mx, n.mz) : 0;

    if (f.ground) {
      if (o.noSprint) { f.runT = 0; f.sprinting = false; }
      else {
        if (wish > .6) f.runT++; else if (wish < .2) f.runT = 0;
        const sp = Math.hypot(f.vx, f.vz);
        if (f.sprinting && moving && sp > .02 && (f.vx * dirx + f.vz * dirz) / sp < M.sprintCancelDot) f.runT = 0;
        f.sprinting = f.runT >= M.sprintAfter;
      }
    }
    let top = st.speed * (1 + f.mod.speed) * (o.speed == null ? 1 : o.speed) * (f.slowT > 0 ? f.slowF : 1);   // generic slow (queue barrier / sandstorm / pocket sand)
    if (f.sprinting && !o.noSprint) top *= st.sprintMult;

    const tx = dirx * top * wish, tz = dirz * top * wish;
    let a = f.ground ? (moving ? (f.sprinting ? A.sprint : A.ground) : A.decel) : (moving ? A.air : A.airDecel);
    a *= (o.accel == null ? 1 : o.accel);
    if (!f.ground && f.mod.airAccel) a *= 1 + f.mod.airAccel;                                     // character passives (Aqua Llama's Adrenaline) may improve air acceleration
    if (f.slip && f.ground) a *= moving ? f.slip.accel : f.slip.decel;   // bean puddle: slippery footing
    if (moving && f.vx * tx + f.vz * tz < 0) a *= M.brake;
    approach(f, tx, tz, a);
    if (!moving && Math.hypot(f.vx, f.vz) < M.stopEps) { f.vx = 0; f.vz = 0; }

    if (o.face !== false) {
      if (moving) f.faceWant = Math.atan2(dirx, dirz);
      sim.faceToward(f, o.turn != null ? o.turn : (f.ground ? M.turn.ground : M.turn.air));
    }
  };

  sim.floorBelow = function (m, f) {
    let best = -Infinity;
    if (sim.rimDist(m.arena, f.x, f.z) > 0 && f.y >= -.01) best = 0;
    for (const q of m.arena.platforms) {
      if (Math.abs(f.x - q.x) < q.hw && Math.abs(f.z - q.z) < q.hd && f.y >= q.top - .01 && q.top > best) best = q.top;
    }
    return best;
  };

  sim.tryJump = function (m, f, def) {
    if (!sim.peek(f, 'jump')) return false;
    const st = def.stats;
    if (f.ground || f.coyote > 0) {
      sim.take(f, 'jump');
      f.vy = st.jumpVelocity; f.ground = false; f.coyote = 0; f.jumps = st.jumps - 1; f.runT = Math.max(f.runT, 0);
      sim.emit(m, { type: 'jump', id: f.id, x: f.x, y: f.y, z: f.z });
      return true;
    }
    if (f.jumps > 0) {
      sim.take(f, 'jump');
      f.vy = st.doubleJumpVelocity; f.jumps--; f.djT = 18;
      sim.emit(m, { type: 'double_jump', id: f.id, x: f.x, y: f.y, z: f.z });
      return true;
    }
    return false;
  };

  /* Called from integrate() on the frame a fighter touches a valid surface. */
  sim.onLand = function (m, f, def, impact) {
    const a = f.act;
    if (impact > .08) sim.emit(m, { type: 'land', id: f.id, x: f.x, y: f.y, z: f.z, speed: impact });
    /* landing out of a launch: TECH (shield pressed just before touching down) = instant recovery with a short invulnerability;
       otherwise a hard landing bounces once and kicks up dust */
    if (f.state === 'hitstun' && f.launched) {
      const T = B.tech;
      if (f.techBuf > 0) {
        f.techBuf = 0; f.stun = 0; f.launched = false; f.kx = f.kz = 0; f.vx = f.vz = 0; f.inv = Math.max(f.inv, T.invuln); f.chainT = 0;
        sim.enter(m, f, 'neutral', null, true); sim.emit(m, { type: 'tech', id: f.id, x: f.x, y: f.y, z: f.z });
        return;
      }
      if (impact > T.bounceMin) { f.vy = impact * .38; f.ground = false; f.kx *= .6; f.kz *= .6; sim.emit(m, { type: 'ground_impact', id: f.id, x: f.x, y: f.y, z: f.z, speed: impact }); }
    }
    if (f.state === 'attack' && a && a.air) {
      a.total = a.t + (a.move.landingLag || 8);
      a.air = false;
    } else if (f.state === 'slam' && a.phase === 'dive') {
      sim.slamLand(m, f, def);
    } else if (f.state === 'dodge' && a.air) {
      sim.enter(m, f, 'neutral', null, true); f.dodgeCd = def.moves.dodge.cooldown; f.vx = f.vz = 0;
    }
  };

  sim.integrate = function (m, f, def) {
    const st = def.stats, A = m.arena, K = B.knockback;
    const was = f.ground;
    if (!f.noGrav) f.vy = Math.max(f.vy - PH.gravity * st.gravityScale, PH.terminalFall);
    f.noGrav = false;
    const prev = f.y, vyBefore = f.vy;
    f.x += f.vx + f.kx; f.z += f.vz + f.kz; f.y += f.vy; f.ground = false;
    if (A.blockers) sim.pushOutBlockers(A, f);
    sim.pushOutSolids(m, f, prev);
    if (f.vy <= 0 && prev >= -.01 && f.y <= 0 && sim.rimDist(A, f.x, f.z) > 0) { f.y = 0; f.vy = 0; f.ground = true; }
    const su = A.stepUp || 0;
    for (const q of A.platforms) {
      if (Math.abs(f.x - q.x) >= q.hw || Math.abs(f.z - q.z) >= q.hd) continue;
      if (f.vy <= 0 && prev >= q.top - .01 && f.y <= q.top) { f.y = q.top; f.vy = 0; f.ground = true; }
      else if (su && was && f.vy <= 0 && f.y < q.top && q.top - prev <= su && prev < q.top) { f.y = q.top; f.vy = 0; f.ground = true; }   // walking up a ramp step
    }
    if (f.ground) {
      if (!was) sim.onLand(m, f, def, -vyBefore);
      f.jumps = st.jumps; f.airDodge = true; f.slamUsed = false; f.airAbil = false; f.coyote = 0;
    } else if (was && vyBefore <= 0 && f.state !== 'hitstun') {
      f.coyote = B.movement.coyote;                // walked / fell off an edge
    }
    /* knockback decay */
    const kd = f.state === 'hitstun' ? K.hitstunDecay : (f.ground ? K.groundDecay : K.airDecay);
    f.kx *= kd; f.kz *= kd;
    if (Math.abs(f.kx) < 1e-3) f.kx = 0;
    if (Math.abs(f.kz) < 1e-3) f.kz = 0;
    if (sim.blasted(A, f)) sim.respawn(m, f);
  };
})();
