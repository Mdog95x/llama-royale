/* ==== abilities/charge_burst — generic ultimate: brief invulnerable charge, then a big burst (PURE) ====
   Config: {meterMax, chargeFrames, invFrames, burst:<radial_burst block>} */
(function () {
  const LR = globalThis.LR, sim = LR.sim;
  LR.abilities.register('charge_burst', {
    slots: ['ultimate'],
    start(m, f, c) {
      f.ult = c.chargeFrames;
      f.inv = Math.max(f.inv, c.invFrames);
      f.vx = f.vz = 0;
      sim.enter(m, f, 'ult', null, true);
    },
    finish(m, f, c) { sim.burst(m, f, Object.assign({ strength: 'ultimate' }, c.burst)); }
  });
})();
