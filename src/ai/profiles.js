/* ==== ai/profiles.js — bot behaviour tuning (PURE data) ====
   Phase-1 bots: just enough to use every new mechanic. The full AI overhaul comes later. */
(function () {
  const LR = globalThis.LR;
  LR.aiProfiles.register('default', Object.freeze({
    edgeMargin: 1.5,                    // recover toward centre when this close to the rim
    meleeRange: 2.3, closeSlow: 1.5, closeSlowMult: .25,
    decideCd: [10, 26],                 // frames between offensive decisions (random in range)
    comboW: .55, heavyW: .14, grabW: .1, backoffW: .08, dodgeAwayW: .06,
    heavyHold: [22, 60],
    grabShieldProb: .65,                // chance to grab a shielding target instead of hitting it
    reactDelay: 3,                      // frames into an enemy attack before the bot can notice it
    reactDist: 3.2, reactProb: .38, shieldChance: .55, shieldFrames: 24,
    runRange: [3.5, 6], runProb: .25,
    airAttackProb: .08, slamProb: .06,
    splashRange: 3.6, splashProb: .05,
    ultRange: 6, ultProb: .05,
    rangedMin: 4, rangedMax: 13, rangedProb: .015,
    jumpProb: .006, hopUpProb: .05, hopUpHeight: 1.5,
    decoyFool: .5                       // chance a bot is fooled by a cardboard decoy (per decoy). The difficulty knob for decoys: 0 never, 1 always
  }));
  /* Difficulty = how a bot THINKS, never damage bonuses. Multipliers / overrides applied on top of the character's own profile by LR.ai.createBrain.
     normal is the identity (and consumes the RNG exactly like before, so seeded matches are unchanged). */
  LR.aiDifficulty = Object.freeze({
    easy:   { label: 'Easy',   decide: 1.9, react: .45, reactDelay: 6, shield: .6, ult: .5, special: .5, ranged: .6, heavy: .7, grab: .5, recoverDepth: 3.2, decoyFool: .85, ultRange: .8 },
    normal: { label: 'Normal', decide: 1,   react: 1,   reactDelay: 0, shield: 1,  ult: 1,  special: 1,  ranged: 1,  heavy: 1,  grab: 1,  recoverDepth: 0,   decoyFool: null, ultRange: 1 },
    hard:   { label: 'Hard',   decide: .7,  react: 1.5, reactDelay: -1, shield: 1.15, ult: 1.7, special: 1.35, ranged: 1.3, heavy: 1.2, grab: 1.3, recoverDepth: 0, decoyFool: .3, ultRange: 1.15 },
    expert: { label: 'Expert', decide: .5,  react: 2.2, reactDelay: -2, shield: 1.25, ult: 2.6, special: 1.7, ranged: 1.6, heavy: 1.35, grab: 1.6, recoverDepth: 0, decoyFool: .1, ultRange: 1.3 }
  });
  /* training-opponent behaviours (same mechanism) */
  LR.aiBehaviors = Object.freeze({
    stationary: { label: 'Stationary', idle: true },
    defensive: { label: 'Defensive', over: { reactProb: .95, shieldChance: .9, comboW: .12, heavyW: 0, grabW: 0, backoffW: .6, dodgeAwayW: .3, ultProb: 0, runProb: 0, rangedProb: 0, splashProb: 0, specialProb: 0, special2Prob: 0 } },
    aggressive: { label: 'Aggressive', over: { decideCd: [4, 10], comboW: .7, heavyW: .22, backoffW: 0, dodgeAwayW: 0, runProb: .6 } }
  });
  LR.ai = LR.ai || {};
  LR.ai.tuneProfile = function (P, difficulty, behavior) {
    const D = LR.aiDifficulty[difficulty] || LR.aiDifficulty.normal, Bh = behavior && LR.aiBehaviors[behavior];
    if (D === LR.aiDifficulty.normal && !Bh) return P;
    const c = v => Math.min(.97, v), Q = Object.assign({}, P);
    Q.decideCd = [Math.max(2, Math.round(P.decideCd[0] * D.decide)), Math.max(4, Math.round(P.decideCd[1] * D.decide))];
    Q.reactProb = c(P.reactProb * D.react); Q.reactDelay = Math.max(1, P.reactDelay + D.reactDelay); Q.shieldChance = c(P.shieldChance * D.shield);
    Q.ultProb = c(P.ultProb * D.ult); Q.ultRange = P.ultRange * D.ultRange; Q.splashProb = c(P.splashProb * D.special); Q.rangedProb = c(P.rangedProb * D.ranged);
    if (P.specialProb) Q.specialProb = c(P.specialProb * D.special); if (P.special2Prob) Q.special2Prob = c(P.special2Prob * D.special); if (P.shootProb) Q.shootProb = c(P.shootProb * D.ranged);
    Q.heavyW = P.heavyW * D.heavy; Q.grabW = P.grabW * D.grab; Q.grabShieldProb = c(P.grabShieldProb * D.grab); Q.recoverDepth = D.recoverDepth;
    if (D.decoyFool != null) Q.decoyFool = D.decoyFool;
    if (Bh && Bh.over) Object.assign(Q, Bh.over);
    if (Bh && Bh.idle) Q.idle = true;
    return Q;
  };
})();
