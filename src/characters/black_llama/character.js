/* ==== characters/black_llama/character.js — Black Llama, "The Atomic Swordsman" (PURE data) ====
   Relative to Neon Llama (the reference): speed 115%, acceleration 120%, jump 110%, melee reach 135%,
   knockback resistance 80%, shield durability 90%. Each of those is its own number below, derived from
   Neon's value through the `rel` table so they stay independently tweakable.
   Body: human male, 5'6", 135 lb, slim. Temporary black outfit + placeholder face (no face photo yet). */
(function () {
  const LR = globalThis.LR, ms = LR.ms;
  const NEON = LR.characters.get('neon_llama');

  /* ---- balance relative to Neon (change any ONE of these without touching the others) ---- */
  const rel = { speed: 1.11, accel: 1.20, jump: 1.10, reach: 1.35, knockbackResistance: .88, shield: .90 };
  const WEIGHT = .9;                                                // lightweight: launched earlier than almost anyone (roster overhaul)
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
      { name: 'Reactor Slash (click)', text: 'Fast flaming slashes with the longest melee reach in the roster.' },
      { name: 'Critical Mass (hold)', text: 'A charged nuclear sword strike. Charges a little longer than most heavies, but at MAX it has the biggest knockback in the game.' },
      { name: 'Fallout Wave (Q)', text: 'A low wave of radioactive fire that rolls along the ground. Jump it.' },
      { name: 'Reactor Vent (G)', text: 'A nuclear blast propels him in the held direction. A short-range burst, and a recovery once per airtime.' },
      { name: 'Ladder Spin (E)', text: 'Spins a ladder around himself to clear space.' },
      { name: 'Meltdown (passive)', text: 'Landed sword hits build HEAT. A hot blade hits harder; at 100 it melts down for a few seconds of maximum power, then vents.' }
    ],
    ultimateText: 'An Amish-powered tornado tears across the arena.',
    description: 'A lightweight swordsman with huge reach and the hardest-hitting charged strike in the game. Easy to launch.',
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
      weight: WEIGHT,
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
        /* HOLD: Critical Mass — the charged nuclear strike: a longer charge with the highest ceiling in the roster */
        heavy: { id: 'critical_mass_strike', animation: 'sword_heavy', windup: 9, active: 5, recovery: 28,
          charge: { max: ms(1700), kb: [[0, 1], [.33, 1.45], [.66, 1.95], [1, 2.6]], damageBonus: .6 },
          hit: { damage: 15.5, knockback: { base: .21, scale: .0039 }, lift: { base: .26, scale: .0024 }, fx: 'sword_heavy', sweet: { tip: true } } },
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

    /* Q: Fallout Wave — a low wave of radioactive fire that hugs the ground (replaces the old orb). Jumpable. */
    ranged: {
      ability: 'projectile', label: 'fallout wave',
      speed: .34, life: 52, cooldown: 130, spawnForward: 1.1, spawnHeight: .35,
      shape: { type: 'cylinder', radius: 1.05, yMin: -.4, yMax: 1.1 },
      visual: { id: 'fallout_wave', color: GREEN },
      damage: 7.5, knockback: { base: .14, scale: .0032 }, lift: { base: .2, scale: .0018 }, stun: 18, strength: 'projectile', fx: 'radiation', meterGain: 8,
      shield: { damage: 14, push: .07, breakStun: 70, meterGain: 0 },
      shake: { amount: .2, scope: 'involved', onShield: false },
      audio: { cast: 'black_wave', hit: null }
    },

    /* G: Reactor Vent — a nuclear propulsion burst (recovery once per airtime); scorches anyone close */
    special: {
      ability: 'melee_move', label: 'reactor vent', recovery: true, cooldown: 150, air: 'once', event: 'reactor_vent', assist: 0,
      boost: { h: .3, v: .24 },
      move: LR.moveset.melee({ id: 'reactor_vent', animation: 'sweep', windup: 3, active: 10, recovery: 14, landingLag: 10, advance: { speed: .34, frames: 12 },
        hit: { damage: 6, shape: 'sphere', range: 2.2, vertical: 2, facingDot: -1, close: 0, knockback: { base: .17, scale: .0032 }, lift: { base: .2, scale: .002 }, stun: 18, strength: 'medium', fx: 'radiation' } })
    },

    /* Meltdown + impact sound profile (sim/identity.js) */
    combat: {
      sound: 'nuclear',
      heat: { perHit: 14, heavyHit: 26, max: 100, hotAt: 60, hold: 150, decay: .5, hotFrames: ms(3500), dmg: .2, kb: .18 }
    },
    hudMeter: { label: 'HEAT', key: 'heat', max: 100, icon: 'atom', color: '#ff8a2a', empowerAt: 60,
      levels: [{ at: 0, name: 'Cold' }, { at: 30, name: 'Warm' }, { at: 60, name: 'Critical' }, { at: 100, name: 'MELTDOWN' }] },
    profile: {
      weapon: 'Flaming nuclear sword',
      strengths: ['Longest melee reach', 'Strongest charged strike (Critical Mass)', 'Fast and mobile', 'Meltdown makes long combos snowball'],
      weaknesses: ['Lightweight: launched early', 'Long charge leaves him exposed', 'Weak shield'],
      stats: { melee: 10, ranged: 7, speed: 7, knockback: 9, durability: 4 },
      moves: [
        { cat: 'melee', name: 'Reactor Slash', input: 'attack', text: 'Three fast flaming slashes with huge reach.' },
        { cat: 'charged', name: 'Critical Mass', input: 'heavy', text: 'Charged nuclear strike: 2.6x knockback at MAX (about 1.7 s). Tip of the blade is the sweet spot.' },
        { cat: 'ranged', name: 'Fallout Wave', input: 'ranged', text: 'Ground-hugging wave of radioactive fire.' },
        { cat: 'special', name: 'Reactor Vent', input: 'special', text: 'Nuclear propulsion burst; recovery once per airtime.' },
        { cat: 'special', name: 'Ladder Spin', input: 'splash', text: 'Spins a ladder around himself.' },
        { cat: 'special', name: 'Meltdown', input: 'passive', text: 'Sword hits build HEAT; 60+ empowers strikes, 100 melts down.' }
      ]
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
        radius: 9.5,            // pull radius (ultimate overhaul: a much bigger storm, 9.5 of the 14-21 arena radius)
        coreRadius: 2.2,        // no pull inside this
        damageRadius: 4.4,      // damage ticks only here
        finalRadius: 7.2,       // the dispersal launches whoever is still near the storm (smaller than the pull, so it can be outrun)
        height: 11,
        duration: ms(5200),     // active frames (after the 40-frame formation)
        formFrames: 40, dissipateFrames: 40,
        speed: .05, turnRate: .035, arenaLimit: .85, spinSpeed: .32,      // travels further across the arena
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
