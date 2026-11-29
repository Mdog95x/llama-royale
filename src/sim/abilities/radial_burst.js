/* ==== abilities/radial_burst — generic splash attack (PURE) ====
   Hits everything within `radius` (and `vertical` height). Used as a splash slot (Neon's guitar chord)
   and reused by the generic charge ultimate. Config block:
   {radius, vertical, damage, knockback, lift, stun, meterGain, shield, pierceShield, shieldCap,
    shake:{amount}, vfx:{yOffset, grow, frames, opacity}, cooldown, animFrames, animation, label} */
(function () {
  const LR = globalThis.LR, sim = LR.sim;

  sim.burst = function (m, f, c) {
    sim.emit(m, { type: 'shake', amount: c.shake.amount, scope: 'global', ids: [f.id] });
    sim.emit(m, { type: 'vfx', kind: 'ring', x: f.x, y: f.y + c.vfx.yOffset, z: f.z, color: sim.defOf(f).color, grow: c.vfx.grow, frames: c.vfx.frames, opacity: c.vfx.opacity });
    for (const o of m.fighters) {
      if (o === f || !sim.alive(o) || o.inv > 0) continue;
      const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz);
      if (d < c.radius && Math.abs(o.y - f.y) < c.vertical) {
        sim.resolveHit(m, f, o, {
          damage: c.damage, dir: { x: dx / (d || 1), z: dz / (d || 1) },
          knockback: c.knockback, lift: c.lift, stun: c.stun, meterGain: c.meterGain || 0,
          shield: c.shield, pierceShield: !!c.pierceShield, shieldCap: c.shieldCap,
          melee: false, strength: c.strength || 'splash'
        });
      }
    }
  };

  LR.abilities.register('radial_burst', {
    slots: ['splash'],
    start(m, f, c) { sim.burst(m, f, c); }
  });
})();
