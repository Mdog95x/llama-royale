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
      angleLift: 1.05,            // hits with an explicit launch `angle`: vertical speed = k * sin(angle) * angleLift
      spikeBounce: .5,            // a downward (spike) hit on a GROUNDED target pops it up at this fraction instead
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
    /* light 3 = 50 ms, medium 4 = 67 ms, heavy 7 = 117 ms, finisher 9 = 150 ms, devastating 10 = 167 ms (fully charged heavies);
       critical = the finishing-blow freeze (attacker + victim only: other fighters keep playing) */
    hitstop: { light: 3, medium: 4, heavy: 7, finisher: 9, devastating: 10, slam: 6, throw: 8, shield: 3, perfect: 8, projectile: 2, splash: 4, ultimate: 4, critical: 20, ultMajor: 9, ultMajorDmg: 8.5 },   // ultMajor: any ULTIMATE hit of ultMajorDmg+ damage freezes the victim (and a melee attacker) ~150 ms

    meter: { perDamage: 3, shieldPerDamage: 1 },          // ultimate meter gained per damage dealt / blocked
    shieldHit: { damageMult: 4, push: .08, breakStun: 80 },   // melee vs shield

    combo: { chainGrace: 8, finisherCooldown: 12 },

    /* charged heavies (hold attack, release to strike). Every number can be overridden per character / move with move.charge.
       knockback multiplier by charge fraction (piecewise linear): uncharged 100%, partial 140%, heavy 180%, maximum 220% */
    charge: {
      threshold: ms(230),         // hold longer than this => heavy attack on release
      max: ms(1500),              // full charge 1.5 s after the press
      kb: [[0, 1], [.33, 1.4], [.66, 1.8], [1, 2.2]],
      tiers: [.33, .66, 1],       // charge_tier events (partial / heavy / MAX) for sound + visuals
      damageBonus: .5,            // +50% damage at full charge
      stunBonus: 10,
      moveMult: .35,               // movement speed while charging
      holdMax: 45,                // frames a full charge can be held before it fires by itself (no indefinite charging)
      missRecovery: 20,           // extra recovery frames when a heavy hits nothing
      air: { threshold: 0, max: 40, kb: [[0, 1], [.5, 1.35], [1, 1.7]], damageBonus: .3 }   // aerial heavy: a short charge while falling
    },
    /* sweet / sour spots: the hit's distance from the attacker as a fraction of its reach (per move: hit.sweet) */
    spots: { sweet: { within: .45, dmg: 1.15, kb: 1.2 }, sour: { beyond: .85, dmg: .85, kb: .8 } },
    /* finishing blows: a hit predicted to ring the target out (or a full charge at a huge launch) freezes attacker + victim longer,
       with lightning, flash and a bass hit. Rare by design. */
    critical: { cooldown: 600, minK: 1.15, predictMinK: .6, predictFrames: 220 },
    tech: { window: 12, invuln: 20, bounceMin: .22 },     // press shield just before landing from a launch to tech (quick recovery)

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
