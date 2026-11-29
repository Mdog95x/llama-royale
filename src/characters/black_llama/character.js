/* ==== characters/black_llama/character.js — Black Llama, "The Atomic Swordsman" (PURE data) ====
   Relative to Neon Llama (the reference): speed 115%, acceleration 120%, jump 110%, melee reach 135%,
   knockback resistance 80%, shield durability 90%. Each of those is its own number below, derived from
   Neon's value through the `rel` table so they stay independently tweakable.
   Body: human male, 5'6", 135 lb, slim. Temporary black outfit + placeholder face (no face photo yet). */
(function () {
  const LR = globalThis.LR, ms = LR.ms;
  const NEON = LR.characters.get('neon_llama');

  /* ---- balance relative to Neon (change any ONE of these without touching the others) ---- */
  const rel = { speed: 1.15, accel: 1.20, jump: 1.10, reach: 1.35, knockbackResistance: .80, shield: .90 };
  const nstat = NEON.stats, GREEN = 0x7dff4f, FIRE = { color: 0xff7a1a };

  const sword = (damage, kb, lift, stun, strength, fx, shake) => ({ damage, knockback: kb, lift, stun, strength, fx, shake });

  LR.defineCharacter({
    id: 'black_llama',
    name: 'Black Llama',
    title: 'The Atomic Swordsman',
    color: 0x16161c,                 // temporary black outfit
    accent: GREEN,                   // card / marker / effect colour (reactor green)
    portrait: { src: null, accent: '#7dff4f' },
    body: { heightIn: 66, weightLb: 135 },
    archetype: 'Fast long-reach swordfighter',
    abilityText: [
      { name: 'Sword combo', text: 'Fast slashes with the longest melee reach in the roster.' },
      { name: 'Critical Mass (Q)', text: 'Throws a radioactive orb.' },
      { name: 'Ladder Spin (E)', text: 'Spins a ladder around himself to clear space.' }
    ],
    ultimateText: 'An Amish-powered tornado tears across the arena.',
    description: 'Fast, long-reach swordfighter: sword combo, radioactive orb, a spinning ladder and an Amish-powered tornado.',
    ratings: { speed: 8, power: 7, attackSpeed: 6, defense: 4, range: 9, recovery: 6, crowdControl: 6, difficulty: 6 },

    appearance: {
      model: 'humanoid', scale: .93, widthMul: .84,
      hair: 0x3a2412, beard: false, tattoo: false, faceTexture: null, glow: null, props: [],
      held: 'nuclear_sword', mustache: 0x4a2c14, shieldColor: GREEN
    },

    stats: {
      speed: +(nstat.speed * rel.speed).toFixed(4),
      accel: {
        ground: +(NEON.stats.accel.ground * rel.accel).toFixed(4), decel: +(NEON.stats.accel.decel * rel.accel).toFixed(4),
        sprint: +(NEON.stats.accel.sprint * rel.accel).toFixed(4), air: +(NEON.stats.accel.air * rel.accel).toFixed(4), airDecel: NEON.stats.accel.airDecel
      },
      jumpVelocity: +(nstat.jumpVelocity * rel.jump).toFixed(4), doubleJumpVelocity: +(nstat.doubleJumpVelocity * rel.jump).toFixed(4),
      reach: rel.reach,
      weight: nstat.weight,                                       // same base weight; the 80% resistance is the lightweight part
      knockbackResistance: +((1 + nstat.knockbackResistance) * rel.knockbackResistance - 1).toFixed(4)   // divisor (1+res) is 80% of Neon's
    },
    shield: { max: NEON.shield.max * rel.shield },

    /* LEFT CLICK: Nuclear Blade — slash, reverse diagonal slash, overhead finisher.
       Ranges are the universal arcs x stats.reach (1.35). Frame data is slightly quicker than fists but with sword recovery. */
    moves: LR.moveset.standard({
      damage: 7,
      combo: [
        { id: 'slash_h', animation: 'slash_h', windup: 3, active: 4, recovery: 10,
          hit: { damage: 4.5, fx: 'sword_light' } },
        { id: 'slash_diag', animation: 'slash_diag', windup: 4, active: 4, recovery: 12,
          hit: { damage: 5.5, fx: 'sword_light' } },
        { id: 'overhead', animation: 'overhead', windup: 9, active: 4, recovery: 24, advance: { speed: .09, frames: 7 },
          hit: { damage: 10, knockback: { base: .23, scale: .0036 }, lift: { base: .22, scale: .002 }, stun: 24, strength: 'finisher', shake: .55, fx: 'sword_heavy' } }
      ],
      override: {
        heavy: { id: 'heavy', animation: 'sword_heavy', windup: 8, active: 5, recovery: 26,
          hit: { damage: 15.5, knockback: { base: .21, scale: .0039 }, lift: { base: .26, scale: .0024 }, fx: 'sword_heavy' } },
        run: { id: 'run_attack', animation: 'thrust', windup: 5, active: 6, recovery: 22, advance: { speed: .3, frames: 12 },
          hit: { damage: 9.5, fx: 'sword_light', knockback: { base: .17, scale: .0036 }, lift: { base: .14, scale: .002 } } },
        air: { id: 'air_attack', animation: 'sweep', windup: 4, active: 8, recovery: 12, hit: { damage: 6.5, fx: 'sword_light' } },
        slam: { id: 'slam', animation: 'sword_slam', shock: { radius: 3.8, fx: 'radiation', damage: 9 } }
      }
    }),

    /* E: Living Room Ladder — summon, spin 360 degrees, vanish. Lasts 62 frames; cooldown 150. */
    splash: {
      ability: 'ladder_spin', label: 'ladder', animation: 'ladder_spin',
      damage: 8, cooldown: 150, animFrames: 64, lock: { moveMult: .5 },
      ladder: { summonFrames: 16, spinFrames: 34, vanishFrames: 12, reach: 3.6, thickness: .5, halfArc: .5, vertical: 2.4, direction: 1 },
      knockback: { base: .17, scale: .0034 }, lift: { base: .16, scale: .002 }, stun: 20, meterGain: 18, hitstop: 6,
      shield: { damage: 22, push: .08, breakStun: 80, meterGain: 4 },
      shake: { amount: .35, scope: 'global', onShield: true },
      audio: { cast: 'black_ladder', hit: 'metal' }
    },

    /* Q: Critical Mass — green orb, arcs down, explodes on a fighter or any solid surface */
    ranged: {
      ability: 'critical_mass', label: 'critical mass',
      speed: .42, life: 90, gravity: .0035, cooldown: 100, spawnForward: .8, spawnHeight: 1.25,
      shape: { type: 'cylinder', radius: .75, yMin: -.2, yMax: 2 },
      visual: { id: 'radiation_orb', color: GREEN },
      explosion: {
        radius: 2.5, vertical: 2.4, damage: 9, knockback: { base: .12, scale: .0028 }, lift: { base: .16, scale: .0015 }, stun: 16,
        meterGain: 10, strength: 'splash', fx: 'radiation', hitstop: 4,
        shield: { damage: 16, push: .06, breakStun: 70, meterGain: 0 },
        shake: { amount: .3, scope: 'global', onShield: true }
      },
      audio: { cast: 'black_orb', hit: null }
    },

    /* F: NKJ Avengers Assemble */
    ultimate: {
      ability: 'nkj_tornado', name: 'NKJ Avengers Assemble', meterMax: 100,
      cutscene: {
        frames: 270, title: 'BLACK LLAMA', accent: '#7dff4f',
        dialogue: 'NKJ Avengers Assemble!',
        typeStart: 60, typeFrames: 40,
        animation: 'sword_raise',
        camera: { startDist: 6.5, endDist: 5.2, lateral: .8, height: 1.8, zoomFrames: 60, fovFrom: 62, fovTo: 50 }
      },
      /* all tornado numbers in one place */
      tornado: {
        radius: 7.5,            // pull radius
        coreRadius: 1.8,        // no pull inside this
        damageRadius: 3.6,      // damage ticks only here
        height: 7,
        duration: ms(5200),     // active frames (after the 40-frame formation)
        formFrames: 40, dissipateFrames: 40,
        speed: .042, turnRate: .035, arenaLimit: .85, spinSpeed: .32,
        pull: .05,              // max pull speed per frame (sprinting is .15+, dodging .3, so it can always be outrun)
        damage: 3.2, tickInterval: 26, maxTicks: 5,     // at most 16 damage from ticks per target (+10 final)
        tickKnockback: { base: .03, scale: 0 }, tickLift: { base: .11, scale: 0 }, tickStun: 9,
        tickShield: { damage: 5, push: 0, breakStun: 70, meterGain: 0 },
        finalDamage: 10, finalKnockback: { base: .36, scale: .0052 }, finalLift: { base: .3, scale: .002 }, finalStun: 36,
        finalShield: { damage: 40, push: .1, breakStun: 90, meterGain: 0 }, finalShieldCap: 40, finalShake: .7,
        amish: 14
      },
      vfx: {},
      audio: { cast: null, dialogue: 'black_ult', music: null }
    },

    /* personality (cosmetic) */
    personality: { sleepAfter: ms(7000) },
    taunt: { frames: 150, animation: 'deer_taunt' },
    ai: 'swordfighter'
  });
})();
