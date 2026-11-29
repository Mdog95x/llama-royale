/* ==== characters/green_llama/character.js — Green Llama (PURE data) ====
   The fastest llama alive: laid-back, friendly, beer-loving, funny. A high-speed RUSHDOWN fighter whose GAS meter builds while he moves fast and fights.
   LORE (owner correction, Nov 29 2026): no shaking, trembling or withdrawal of any kind; beer never 'runs out' and going without it never causes rage.
   Signature beverage: beer.  Music: heavy metal.  Flatulence-based combat is EXCLUSIVE to him (a cartoon gimmick, never graphic).
   Ratings (1..10): speed 10, attack power 7, attack speed 10, defense 5, range 5, recovery 9, crowd control 8, unpredictability 9, difficulty 7.
   Relative to Neon Llama: speed 117% (the fastest of the roster; rage adds at most +5%), weight 86% (light), knockback resistance -6%, melee reach short.
   DESIGN RULES
   * No randomised movement, no input delay, no reversed controls, no involuntary falls, no unreliable recovery.
     "Unpredictable" means opponents cannot easily read his gas clouds, counter and propulsion, never that HE is out of control.
   * Gas is bounded: damage +15% / attack speed +10% / movement +5% at most; the speed bonuses of Gas and Momentum together are capped (rage.speedCap).
   * Rapid attacks cannot stun-lock: light hits are chip-style short stuns, the finisher launches, and the Goy Blast has a per-victim damage budget.
   Every number the Gas meter and the abilities use is in this file (the meter's internal key is still `rage` for save compatibility). */
(function () {
  const LR = globalThis.LR;
  const NEON = LR.characters.get('neon_llama');
  const GREEN = 0x4cc36b;
  const arc = { shape: 'arc', vertical: 1.8, facingDot: .15, close: .7 };
  LR.defineCharacter({
    id: 'green_llama',
    name: 'Green Llama',
    title: 'The Fastest Llama Alive',
    description: 'The fastest Llama alive is laid-back, friendly and always up for a cold beer. The faster he moves, the more the gas builds. Crank the heavy metal and the battlefield had better brace for the most ridiculous propulsion in history: the Goy Blast.',
    archetype: 'High-speed rushdown fighter',
    color: GREEN,
    accent: 0xf2e03a,
    portrait: { src: null, accent: '#4cc36b' },
    body: { heightIn: 73, weightLb: 160 },
    tips: [
      'Click x4: Green Machine. Two quick punches, a spinning kick, then a finisher that launches. Short reach: stay on them.',
      'Hold click: Turbo Smash. A readable two-handed smash with an expanding shockwave. Stronger with more Gas, wide open if it misses.',
      'Gas builds while you run fast, finish combos and dodge (it settles if you stand around): 25 Warmed Up (+5% power), 50 Full Throttle (+10% power, +5% attack speed), 75 Overdrive (+15% power, +10% attack speed, +5% speed, a little less knockback resistance).',
      'G Liquid Fuel: chug a beer for +25 Gas, a burst of speed and a short defensive buff, then throw the can (Beer Bullet). A strong hit still interrupts the chug.',
      'Q Crop Duster: a fast dash that leaves green gas clouds. Jump or dodge around them.',
      'E Fart Propulsion: a rocket dash (aim up in the air to recover). Once per airtime, shared with Crop Duster.',
      'Tap shield: Gas Counter. If you are hit in the window you blast everything away; if not, you shrug and smile.',
      'F Goy Blast: he rockets across the arena. Steer with the move keys; every run rams whoever is in the way, the edge bounces him back. Dodge during the short re-aim pauses. Then the squeak: get out of the warned circle.'
    ],
    ratings: { speed: 10, power: 7, attackSpeed: 10, defense: 5, range: 5, recovery: 9, crowdControl: 8, unpredictability: 9, difficulty: 7 },
    abilityText: [
      { name: 'Green Machine (click)', text: 'A lightning-fast four-hit combo: left punch, right punch, spinning kick and a launching finisher. Also running and airborne attacks. Faster and meaner with more Gas.' },
      { name: 'Turbo Smash (hold)', text: 'He winds up both fists, then delivers a two-handed strike with an expanding green shockwave. Stronger with more Gas. A readable windup; if it misses he is vulnerable.' },
      { name: 'Liquid Fuel (G)', text: 'Cracks a beer and chugs it: +25 Gas, a burst of speed, brief damage reduction and knockback resistance, then the empty can is thrown (Beer Bullet). Short and punishable.' },
      { name: 'Crop Duster (Q)', text: 'A fast dash that leaves a trail of green gas clouds: minor periodic damage and a small shove. His speed is kept. Jump or dodge around the clouds; they fade on their own.' },
      { name: 'Fart Propulsion (E)', text: 'A concentrated fart that rockets him in the chosen direction (aim upward in the air to recover). Damages opponents caught behind him, leaves an exhaust trail. Once per airtime.' },
      { name: 'Gas Counter (tap shield)', text: 'He braces. If an opponent hits him in the window, a sudden fart explosion interrupts the attack and launches everyone nearby. If not: a small disappointing fart, a shrug and a smile.' },
      { name: 'Natural Speed (passive)', text: 'Running fast, dodging and finishing combos build Gas; movement-based hits give a short, capped momentum bonus. Casual cosmetics: beer sips, laughter and accidental toots.' }
    ],
    ultimateText: 'He cracks a cold one, chugs it, crushes the can and grins. A deep rumble, the arena goes quiet, heavy metal kicks in, green lightning crackles, and he takes off: about seven seconds of steerable ROCKET RUNS across the whole arena on a column of green propulsion. Every run rams whoever is in his path; the arena edge bounces him back in; short re-aim pauses give everyone a chance to dodge. Then a tiny squeak, a clearly warned delay, and one huge green explosion.',

    appearance: {
      model: 'humanoid', scale: 1.0, widthMul: .92,
      hair: 0x2a4a1e, beard: false, tattoo: false, faceTexture: null, glow: null, props: [],
      held: null, shieldColor: GREEN
    },

    stats: {
      speed: +(NEON.stats.speed * 1.17).toFixed(4),
      accel: { ground: .09, decel: .1, sprint: .045, air: .03, airDecel: .006 },         // very responsive acceleration and excellent air control
      jumpVelocity: .27, doubleJumpVelocity: .27,
      weight: +(NEON.stats.weight * .86).toFixed(3),
      reach: .92, knockbackResistance: -.06
    },

    /* tap shield = Gas Counter (the generic `tapMove` hook); hold shield = a normal shield */
    shield: Object.assign({}, NEON.shield, {
      max: +(NEON.shield.max * .92).toFixed(1),
      tapMove: { tap: 10, ability: 'gas_counter', cooldown: 210, window: 22, recovery: 18, fizzleRecovery: 10,
        blast: { radius: 3.9, vertical: 2.6, damage: 8.5, knockback: { base: .3, scale: .0048 }, lift: { base: .22, scale: .0024 }, stun: 26, strength: 'splash', fx: 'counter', hitstop: 5,
          shield: { damage: 14, push: .08, breakStun: 75, meterGain: 0 }, shake: { amount: .5, scope: 'involved', onShield: true } },
        guard: 10 }                                              // invulnerable frames after a successful counter (the cancelled hit cannot repeat)
    }),

    /* LEFT CLICK x4: Green Machine. HOLD: Beerless Breakdown. Light hits are short-stun chip hits; the 4th launches. */
    moves: LR.moveset.standard({
      damage: 5.6,
      override: {
        combo: [
          { id: 'left_punch', animation: 'gm1', windup: 2, active: 2, recovery: 6, chainFrom: 5, advance: { speed: .07, frames: 3 },
            hit: Object.assign({ damage: 2.7, range: 2.15, knockback: { base: .03, scale: .0012 }, lift: { base: .04, scale: 0 }, stun: 10, strength: 'light', shake: .08, fx: 'green_1' }, arc) },
          { id: 'right_punch', animation: 'gm2', windup: 2, active: 2, recovery: 7, chainFrom: 5, advance: { speed: .08, frames: 3 },
            hit: Object.assign({ damage: 3.0, range: 2.15, knockback: { base: .04, scale: .0016 }, lift: { base: .05, scale: 0 }, stun: 11, strength: 'light', shake: .1, fx: 'green_2' }, arc) },
          { id: 'spin_kick', animation: 'gm3', windup: 4, active: 3, recovery: 9, chainFrom: 8, advance: { speed: .09, frames: 4 },
            hit: Object.assign({ damage: 3.9, range: 2.3, knockback: { base: .07, scale: .0022 }, lift: { base: .09, scale: .0008 }, stun: 14, strength: 'medium', shake: .2, fx: 'green_3' }, arc, { close: 1.4, facingDot: -.25 }) },
          { id: 'green_finisher', animation: 'gm4', windup: 7, active: 4, recovery: 19, advance: { speed: .1, frames: 6 },
            hit: Object.assign({ damage: 7.8, range: 2.35, knockback: { base: .2, scale: .0036 }, lift: { base: .2, scale: .0022 }, stun: 22, strength: 'finisher', shake: .5, fx: 'green_4' }, arc) }
        ],
        heavy: {
          id: 'beerless_breakdown', animation: 'breakdown', windup: 24, active: 3, recovery: 22, missRecovery: 18, advance: null, armorRank: 0,
          fire: { ability: 'beerless_breakdown', at: [25] },
          hit: Object.assign({ damage: 12.5, range: 2.5, knockback: { base: .2, scale: .0038 }, lift: { base: .2, scale: .0022 }, stun: 22, strength: 'heavy', shake: .5, fx: 'breakdown' }, arc)
        },
        run: { id: 'run_rush', animation: 'run_attack', windup: 4, active: 6, recovery: 18, cooldown: 45, advance: { speed: .33, frames: 10 },
          hit: Object.assign({ damage: 5.2, range: 2.4, knockback: { base: .13, scale: .003 }, lift: { base: .12, scale: .0016 }, stun: 16, strength: 'medium', shake: .25, fx: 'rush' }, arc) },
        air: { id: 'air_rush', animation: 'air_attack', windup: 3, active: 6, recovery: 10, cooldown: 16, landingLag: 7, advance: null,
          hit: { damage: 4.4, shape: 'sphere', range: 2.1, vertical: 1.8, facingDot: -1, close: 0, knockback: { base: .1, scale: .0026 }, lift: { base: .05, scale: .0012 }, stun: 14, strength: 'medium', shake: .18, fx: 'rush' } },
        dodge: { duration: 12, recovery: 7, cooldown: 28, speed: .37 },
        airDodge: { duration: 13, recovery: 5, hover: 6, speed: .3 }
      }
    }),

    /* Q: Crop Duster. A fast dash (faster than his sprint) leaving gas clouds. Shares the once-per-airtime air ability with Fart Propulsion. */
    ranged: {
      ability: 'crop_duster', label: 'duster', cooldown: 300, animation: 'duster', windup: 5, active: 17, recovery: 10, landingLag: 6, speed: .33, steer: .05, floatVy: .012,
      cloudEvery: 3, cloudRadius: 1.6, cloudLife: 170, maxClouds: 9, vertical: 2.4, tickEvery: 8, hitGap: 18, maxHitsPerVictim: 4,
      hit: { damage: 1.1, knockback: { base: .06, scale: .0011 }, lift: { base: .0, scale: 0 }, stun: 8, strength: 'light', fx: 'gas',
        shield: { damage: 2, push: .02, breakStun: 70, meterGain: 0 }, shake: { amount: .04, scope: 'involved', onShield: false } },
      audio: { cast: 'green_duster', hit: null }
    },

    /* G: Emergency Beer. Chug (punishable), Rage -35, a brief damage + knockback buff, and the empty can is thrown. */
    special: {
      ability: 'emergency_beer', label: 'beer', cooldown: 420, animation: 'beer', windup: 30, fireAt: 27, recovery: 12, armorRank: 1, armorDmg: .75,
      gain: 25, buffFrames: 300, fuelSpeed: .1, res: .3, dmgTaken: .78, rateMult: 1.6, relaxFrames: 150,      // Liquid Fuel: +25 Gas, faster, tougher; Gas builds faster while fuelled
      can: { speed: .56, life: 46, radius: .6, gravity: .006, vy: .02,
        hit: { damage: 2.6, knockback: { base: .06, scale: .0016 }, lift: { base: .05, scale: 0 }, stun: 11, strength: 'projectile', fx: 'can',
          shield: { damage: 3, push: .02, breakStun: 70, meterGain: 0 }, shake: { amount: .05, scope: 'involved', onShield: false } } },
      audio: { cast: 'green_beer', hit: null }
    },

    /* V: Turbo Flurry — a blur of punches (an intentional multi-hit: 6 quick hits, the last one shoves) */
    special2: {
      ability: 'melee_move', label: 'turbo flurry', cooldown: 170, event: 'turbo_flurry', air: false,
      move: LR.moveset.melee({ id: 'turbo_flurry', animation: 'gm2', windup: 4, active: 26, recovery: 16, advance: { speed: .07, frames: 26 },
        hit: { damage: 1.7, range: 2.4, facingDot: .1, close: 1, knockback: { base: .05, scale: .0012 }, lift: { base: .03, scale: 0 }, stun: 10, strength: 'light', shake: .12, fx: 'rush', multi: { every: 4, max: 6 } } })
    },
    combat: { sound: 'fist', charge: false, momentum: { dmg: .35, kb: .45, min: .45 } },   // no stationary charging: speed is his power (Momentum Strike)
    profile: {
      weapon: 'Fists (fast ones)',
      strengths: ['The fastest fighter in the game', 'Momentum Strike: attacks at full sprint hit much harder', 'Relentless multi-hit pressure'],
      weaknesses: ['Light: easy to launch', 'Short reach', 'Rage makes him reckless'],
      stats: { melee: 8, ranged: 5, speed: 10, knockback: 6, durability: 4 },
      moves: [
        { cat: 'melee', name: 'Goy Rush', input: 'attack', text: 'Lightning-fast four-hit combo ending in a launcher.' },
        { cat: 'melee', name: 'Turbo Flurry', input: 'special2', text: 'A blur of six quick punches.' },
        { cat: 'melee', name: 'Turbo Smash', input: 'heavy', text: 'Hold: a two-handed strike with a shockwave (no charge; stronger with Gas).' },
        { cat: 'special', name: 'Momentum Strike', input: 'passive', text: 'Attacks started at a sprint gain up to +35% damage and +45% knockback.' },
        { cat: 'ranged', name: 'Beer Bullet', input: 'special', text: 'Emergency Beer: chug for Liquid Fuel (speed, toughness), then throw the can.' },
        { cat: 'ranged', name: 'Crop Duster', input: 'ranged', text: 'A fast dash that leaves gas clouds behind.' },
        { cat: 'special', name: 'Fart Propulsion', input: 'splash', text: 'Rocket dash; recovery once per airtime.' }
      ]
    },

    /* E: Fart Propulsion. A rocket dash on the ground or in the air (aim up to recover); a blast behind him; once per airtime. */
    splash: {
      ability: 'fart_propulsion', label: 'propel', animation: 'propel', recovery: true, cooldown: 150, animFrames: 0, landingLag: 6, steer: .06, inv: 0,
      ground: { windup: 5, active: 20, recovery: 10, speed: .42 },
      air: { windup: 4, active: 22, recovery: 8, speed: .38, floatVy: .012, up: .2 },
      blast: { radius: 2.4, vertical: 2.4, behind: 1.5, damage: 5.5, knockback: { base: .2, scale: .0036 }, lift: { base: .14, scale: .0014 }, stun: 16, strength: 'medium', fx: 'propulsion', hitstop: 3,
        shield: { damage: 8, push: .05, breakStun: 70, meterGain: 0 }, shake: { amount: .2, scope: 'involved', onShield: false } },
      audio: { cast: 'green_prop', hit: null }
    },

    /* PASSIVE: Natural Speed (+ the Rage Meter, momentum, the voice) */
    passive: {
      ability: 'natural_speed',
      rage: {
        max: 100, start: 8, perSecond: 7, moveFrac: .55, idleDecay: 2, speedCap: .08,      // Gas builds while moving faster than 55% of his top speed; settles 2/s while standing still
        gain: { dodge: 4, comboEnd: 4, hurt: 0, ko: 8 },
        momentum: { frames: 80, speed: .035 }
      },
      levels: [
        { at: 0, name: 'Cruising', dmg: 0, atk: 0, speed: 0, res: 0 },
        { at: 25, name: 'Warmed Up', dmg: .05, atk: 0, speed: 0, res: 0 },
        { at: 50, name: 'Full Throttle', dmg: .10, atk: .05, speed: 0, res: 0 },
        { at: 75, name: 'Overdrive', dmg: .15, atk: .10, speed: .05, res: -.1 }
      ],
      breakdown: { dmgPerRage: .003, kbPerRage: .0022 },               // Turbo Smash: up to +30% damage and +22% knockback at 100 Gas
      voice: {
        cd: [300, 600], rageCd: [240, 420], rageFrom: 62,
        lines: {
          anyone: 'Anyone got a beer?', goodone: "That's a good one.", another: 'Here comes another.', cheers: 'Cheers.', bad: "Oh, that's a bad one.", better: 'Much better.',
          long: 'That was a long one.', metal: 'Put some metal on.', inme: "I've got another one in me.", impressive: "That's impressive.",
          catchme: 'Catch me if you can!', toofast: 'Too fast!', letsgo: "Let's go!", turnup: 'TURN THAT SHIT UP!', comes: 'HERE IT COMES!',
          goy: 'GOY BLAST!', more: "There's still more!", notdone: "I'm not done yet!"
        },
        groups: { idle: ['anyone', 'cheers', 'inme', 'metal'], combo: ['goodone', 'impressive', 'another'], ko: ['impressive', 'goodone'], toot: ['bad', 'long'], beer: ['better', 'cheers'],
          rage: ['catchme', 'toofast', 'letsgo', 'turnup'], heavy: ['comes'], counter: ['impressive'], prop: ['another'] }
      },
      celebrate: { idleAfter: [360, 720], idleFrames: [90, 150], celebrate: 150 }
    },

    hudMeter: {
      label: 'GAS', key: 'rage', max: 100, icon: 'can', color: '#4cc36b', empowerAt: 75,
      levels: [{ at: 0, name: 'Cruising' }, { at: 25, name: 'Warmed Up' }, { at: 50, name: 'Full Throttle' }, { at: 75, name: 'Overdrive' }]
    },

    /* F: Goy Blast.  Music grid: one beat = 18 frames (200 bpm). Cutscene 240, blast 432 = 24 beats (7.2 s: 60 ignition + rocket runs), relief 72, warning 54. */
    ultimate: {
      ability: 'goy_blast', name: 'Goy Blast', meterMax: 100, chargeMult: 1.25, knockbackBoost: false,
      armor: .6,                                            // takes 60% damage during the blast and cannot be knocked out of it
      line: 'GOY BLAST!',
      music: { beat: 18, bpm: 200, startAt: 204 },
      cutscene: {
        frames: 240, title: 'GREEN LLAMA', accent: '#4cc36b', lights: true, lightsFrom: 100, lightsTheme: 'green',
        dialogue: 'GOY BLAST!', typeStart: 214, typeFrames: 16,
        animation: 'goy_blast', pauseAt: 10, chugAt: 34, crushAt: 96, rumbleAt: 104, hushAt: 108, turnAt: 146, bendAt: 184, musicAt: 204,
        camera: { startDist: 6.2, endDist: 4.4, lateral: .6, height: 1.7, zoomFrames: 200, fovFrom: 60, fovTo: 46 }
      },
      blast: {
        frames: 432, phases: [0, 60, 264],                  // Ignition (hover, pressure builds) / Rocket Runs / Goy Overdrive (frames into the blast)
        len: [3, 6.5, 9], halfW: [.7, 1.1, 1.5],             // the exhaust trail behind him (a capsule that grows)
        every: 6, vertical: 2.3, hitGap: 8, budget: 14,       // trail chip: damage tick, vertical reach (jump over it), per-victim re-hit gap, TOTAL trail damage per victim
        dmg: [.4, .7, 1.0], kb: [.04, .06, .08], kbScale: .001, lift: .02, stun: 5,
        moveMult: .3,                                         // slow drift while igniting
        run: { frames: 40, pause: 16, speed: [0, .62, .82], turn: .045, edge: 2.6, radius: 1.5, side: .45, bounceShake: .25,
          damage: [0, 7.5, 10], knockback: { base: .34, scale: .005 }, lift: { base: .24, scale: .0024 }, stun: 24, maxPerFoe: 3 },   // the RAM: one hit per foe per run, at most 3 per foe per blast
        clouds: { every: 54, max: 8, life: 240, radius: 2.1 },
        pulse: 36, shake: [.04, .1, .16], beatFrames: 18, mn: 6
      },
      relief: 72,                                           // the music stops; he looks around, relieved
      finale: {
        warn: 54, radius: 8.6, expand: 20, damage: 12, knockback: { base: .38, scale: .0058 }, lift: { base: .36, scale: .0036 }, stun: 30, shake: .9, vertical: 5.5, celebrate: 150, endRage: 12
      },
      audio: { cast: null, dialogue: 'green_ult', music: 'green_ult' }
    },

    personality: { sleepAfter: 0 },
    taunt: { frames: 130, animation: 'green_taunt' },
    ai: 'green'
  });
})();
