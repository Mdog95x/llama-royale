/* ==== core/time.js — fixed-step time helpers (PURE) ====
   The simulation advances in fixed 1/60 s ticks, independent of display refresh rate.
   Designers think in milliseconds; LR.ms() converts to whole simulation frames. */
(function () {
  const LR = globalThis.LR;
  LR.STEP_HZ = 60;
  LR.ms = ms => Math.max(1, Math.round(ms * LR.STEP_HZ / 1000));
  LR.framesToMs = fr => fr * 1000 / LR.STEP_HZ;
})();
