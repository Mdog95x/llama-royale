/* ==== config/balance.js — THE centralized gameplay balance table (PURE data) ====
   Every universal timing / force / threshold lives here, in simulation frames (60 per second).
   Where a value was specified in milliseconds it is written with LR.ms(<ms>) so intent stays visible.
   Per-character numbers (damage, speed, weight, move frame data) live in the character config and
   default to templates built from this table (config/movesets.js). */
(function () {
  const LR = globalThis.LR, ms = LR.ms;
  LR.balance = LR.util.deepFreeze({
    /* how long a button press is remembered while the fighter is busy (input buffering) */
    buffer: { jump: ms(120), attack: 6, dodge: 6, grab: 6, slam: 6, ability: 4, ultimate: 6 },

    movement: {
      coyote: ms(100),            // can still ground-jump this long after walking off an edge
      sprintAfter: 26,            // frames of sustained input before walking becomes a sprint (~0.43 s)
      sprintCancelDot: -.17,      // reversing input more than ~100 degrees cancels the sprint
      brake: 2,                   // acceleration multiplier while reversing direction (no sliding)
      stopEps: .004,              // velocities below this snap to 0 (no edge drift)
      turn: { ground: .42, air: .22, attack: .6, charge: .3, shield: .3 }   // max radians per frame
    },

    knockback: {
      hitstunDecay: .98,          // knockback velocity multiplier per frame while in hitstun
      groundDecay: .7,            // ...after hitstun, grounded
      airDecay: .88,              // ...after hitstun, airborne
      launchSpeed: .38,           // knockback speed that counts as "launched" (trails, tumble anim)
      diAccel: .0065,             // directional-influence acceleration per frame
      diMax: .2                   // DI can change at most this fraction of the launch speed
    },

    hitstun: {
      perKb: 14,                  // extra hitstun frames per unit of knockback speed
      max: 46,                    // hard cap on one hit's stun
      chainDecay: .22,            // each extra hit in a chain shortens stun by this fraction
      minFactor: .35,
      chainWindow: 36,            // frames after stun ends in which a hit still counts as chained
      maxChain: 6                 // after this many chained hits the target is no longer stunned
    },

    /* freeze-frames applied to attacker and victim on contact */
    hitstop: { light: 3, medium: 4, heavy: 7, finisher: 9, slam: 6, throw: 8, shield: 3, perfect: 8, projectile: 2, splash: 4, ultimate: 4 },

    meter: { perDamage: 3, shieldPerDamage: 1 },          // ultimate meter gained per damage dealt / blocked
    shieldHit: { damageMult: 4, push: .08, breakStun: 80 },   // melee vs shield

    combo: { chainGrace: 8, finisherCooldown: 12 },

    charge: {
      threshold: ms(230),         // hold longer than this => heavy attack on release
      max: ms(1200),              // charge stops growing here
      damageBonus: 1,             // +100% damage at full charge
      knockbackBonus: .45,        // +45% knockback at full charge
      stunBonus: 8,
      moveMult: .35,              // movement speed while charging
      missRecovery: 20            // extra recovery frames when a heavy hits nothing
    },

    shield: {
      perfect: ms(100),           // perfect-shield window after raising the shield
      perfectIdle: 24,            // shield must have been down this long for a perfect to be possible
      regenDelay: 40,             // frames after lowering/being hit before durability regenerates
      raiseCost: 4,               // durability cost of raising the shield (anti-tap)
      minHold: 6, lowerLag: 8,    // releasing earlier than minHold locks the shield for lowerLag
      counterStun: 26,            // how long a perfectly-blocked melee attacker is exposed
      counterRange: 4.5,
      minUse: 6,                  // minimum durability needed to raise the shield
      breakRegenWait: 60
    },

    kills: { creditWindow: 360 }  // last attacker gets the KO credit for 6 s
  });
})();
