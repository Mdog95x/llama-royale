/* ==== config/rules.js — match rulesets (PURE) ==== */
(function () {
  const LR = globalThis.LR;
  LR.rulesets.register('ffa', Object.freeze({
    id: 'ffa',
    stocks: 3,
    spawnInvulnerability: 60,
    respawnInvulnerability: 110,
    endWhenAllHumansOut: true   // the original game ended as soon as the player was knocked out
  }));
})();
