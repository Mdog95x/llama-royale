/* ==== sim/defense.js — shield, perfect shield, shield break, dodge, air dodge (PURE) ====
   RELATIONSHIP:  shields beat normal attacks;  grabs beat shields;  attacks/dodges beat predictable grabs.

   SHIELD  durability `sh` (0..max). While held: drains `shield.drain`/frame, blocked hits drain their
           shield damage. After lowering (or being hit) it regenerates after `regenDelay` frames.
           Raising costs `raiseCost` and releasing within `minHold` frames locks the shield for `lowerLag`
           (anti shield-tap). PERFECT: a hit landing within `perfect` frames (100 ms) of raising, if the shield
           was down for `perfectIdle` frames, deals NO shield damage and exposes a nearby melee attacker.
   DODGE   invulnerable for `invuln` frames (150 ms), commits for duration+recovery, then `cooldown`.
           Direction = movement input; no input = backward (ground) / in place (air).
           Air dodge: once per airborne sequence, reset on landing or respawn. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, B = LR.balance;

  /* ---------- shield ---------- */
  sim.tryShield = function (m, f, def, n) {
    if (!n.shield || !f.ground || f.sh < B.shield.minUse || f.shieldLock > 0) return false;
    f.perfectOk = f.shLow >= B.shield.perfectIdle;
    f.shieldT = 0; f.sh = Math.max(0, f.sh - B.shield.raiseCost);
    sim.enter(m, f, 'shield');
    sim.emit(m, { type: 'shield_up', id: f.id });
    return true;
  };

  sim.lowerShield = function (m, f) {
    if (f.shieldT < B.shield.minHold) f.shieldLock = B.shield.lowerLag;
    const BR = sim.defOf(f).shield.brace; if (BR) f.shieldLock = Math.max(f.shieldLock, BR.cooldown);   // Liquid Courage: always on a cooldown
    const YN = sim.defOf(f).shield.yarn; if (YN) { f.shieldLock = Math.max(f.shieldLock, YN.lock); if (f.p) f.p.wrapT = YN.wrapFrames; }   // Yarn Shield: short re-raise lock; the yarn clings for a moment (knockback resistance)
    f.shLow = 0; f.shRegenWait = B.shield.regenDelay;
    sim.enter(m, f, 'neutral');
    sim.emit(m, { type: 'shield_down', id: f.id });
  };

  sim.shieldState = function (m, f, def, n) {
    const S = def.shield;
    f.shieldT++; f.sh -= S.drain;
    if (f.sh <= 0) { sim.breakShield(m, f, S.breakStun); return; }
    if (S.maxHold && f.shieldT >= S.maxHold) { sim.lowerShield(m, f); f.shieldLock = Math.max(f.shieldLock, S.holdLock || 24); return; }   // riot shields can't be held forever
    if (sim.peek(f, 'jump')) { sim.lowerShield(m, f); sim.tryJump(m, f, def); return; }   // jump out of shield
    if (sim.tryDodge(m, f, def, n)) return;
    if (sim.tryGrab(m, f, def, n)) return;
    sim.locomote(f, def, n, { speed: S.moveMult, noSprint: true, turn: B.movement.turn.shield });
    if (!n.shield) {
      const wasT = f.shieldT; sim.lowerShield(m, f);
      const T = S.tapMove || S.sand; if (T && wasT <= T.tap) LR.abilities.get(T.ability).onTap(m, f, T, n);   // (`shield.tapMove` is the generic name; `shield.sand` is the original one)
        // a quick shield tap becomes Pocket Sand (when off cooldown)
    }
  };

  sim.shieldBreakState = function (m, f, def, n) {
    const a = f.act; a.t++;
    f.vx *= .8; f.vz *= .8;
    if (a.t >= a.total) sim.enter(m, f, 'neutral');
  };

  /* ---------- dodge ---------- */
  sim.tryDodge = function (m, f, def, n) {
    if (!sim.peek(f, 'dodge') || f.dodgeCd > 0) return false;
    const air = !f.ground && f.coyote <= 0;
    if (air && !f.airDodge) return false;
    const D = air ? def.moves.airDodge : def.moves.dodge;
    sim.take(f, 'dodge');
    const wish = Math.hypot(n.mx, n.mz);
    let dx = 0, dz = 0;
    if (wish > .2) { dx = n.mx / wish; dz = n.mz / wish; }
    else if (!air) { dx = -Math.sin(f.ang); dz = -Math.cos(f.ang); }          // backward dodge
    if (wish > .2) f.faceWant = Math.atan2(dx, dz);
    if (air) f.airDodge = false;
    f.coyote = 0; f.chargeT = 0;
    f.inv = Math.max(f.inv, D.invuln);
    f.vx = f.vz = 0;
    sim.enter(m, f, 'dodge', { t: 0, dx, dz, air, total: D.duration + D.recovery, D });
    sim.emit(m, { type: 'dodge', id: f.id, air, x: f.x, y: f.y, z: f.z, dx, dz });
    return true;
  };

  sim.dodgeState = function (m, f, def, n) {
    const a = f.act, D = a.D; a.t++;
    const k = a.t <= D.duration ? 1 - (a.t / D.duration) * .55 : Math.max(0, .45 * Math.pow(.6, a.t - D.duration));
    f.vx = a.dx * D.speed * k; f.vz = a.dz * D.speed * k;
    if (a.air && a.t <= D.hover) { f.noGrav = true; f.vy *= .2; }
    sim.faceToward(f, B.movement.turn.attack);
    if (a.t >= a.total) {
      f.dodgeCd = def.moves.dodge.cooldown; f.vx = f.vz = 0;
      sim.enter(m, f, 'neutral');
    }
  };
})();
