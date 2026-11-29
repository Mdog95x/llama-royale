/* ==== abilities/projectile — generic ranged attack (PURE) ====
   Config: {damage, speed, life, cooldown, spawnForward, spawnHeight, shape, knockback, lift, stun,
            meterGain, shield, shake, visual:{id,color,spin}, label} */
(function () {
  const LR = globalThis.LR, sim = LR.sim;
  LR.abilities.register('projectile', {
    slots: ['ranged'],
    start(m, f, c, intent) {
      let ax, az;
      if (intent && intent.aim) { ax = intent.aim.x; az = intent.aim.z; } else { ax = Math.sin(f.ang); az = Math.cos(f.ang); }
      const l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
      f.ang = Math.atan2(ax, az);
      const color = c.visual.color === 'owner' || c.visual.color == null ? sim.defOf(f).color : c.visual.color;
      sim.spawnEntity(m, {
        type: 'linear', owner: f.id,
        x: f.x + ax * c.spawnForward, y: f.y + c.spawnHeight, z: f.z + az * c.spawnForward,
        vx: ax * c.speed, vz: az * c.speed, yaw: f.ang, life: c.life,
        shape: c.shape, bounds: { type: 'radial', margin: 10 }, despawnOnHit: true,
        visual: { id: c.visual.id, color, spin: c.visual.spin || null },
        hit: sim.makeHit(c)
      });
    }
  });
})();
