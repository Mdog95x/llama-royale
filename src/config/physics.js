/* ==== config/physics.js — global physics constants (PURE) ==== */
(function () {
  const LR = globalThis.LR;
  LR.physics = Object.freeze({
    gravity: .012,       // per sim step
    terminalFall: -.5,
    stunDecay: .98,      // horizontal velocity multiplier while stunned
    stepHz: 60           // the simulation always advances in fixed 1/60 s steps
  });
})();
