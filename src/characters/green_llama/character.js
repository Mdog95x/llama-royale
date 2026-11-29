/* ==== characters/green_llama/character.js — Green Llama (PURE data) ====
   The fastest llama alive: relaxed, friendly, funny. A high-speed RUSHDOWN fighter whose Rage Meter RISES while he goes without beer.
   Signature beverage: beer.  Music: heavy metal.  Flatulence-based combat is EXCLUSIVE to him (a cartoon gimmick, never graphic).
   Ratings (1..10): speed 10, attack power 7, attack speed 10, defense 5, range 5, recovery 9, crowd control 8, unpredictability 9, difficulty 7.
   Relative to Neon Llama: speed 117% (the fastest of the roster; rage adds at most +5%), weight 86% (light), knockback resistance -6%, melee reach short.
   DESIGN RULES
   * Everything shaky / twitchy is COSMETIC: no randomised movement, no input delay, no reversed controls, no involuntary falls, no unreliable recovery.
     "Unpredictable" means opponents cannot easily read his gas clouds, counter and propulsion, never that HE is out of control.
   * Rage is bounded: damage +15% / attack speed +10% / movement +5% at most; the speed bonuses of Rage and Momentum together are capped (rage.speedCap).
   * Rapid attacks cannot stun-lock: light hits are chip-style short stuns, the finisher launches, and the Goy Blast has a per-victim damage budget.
   Every number the Rage Meter and the abilities use is in this file. */
(function () {
  const LR = globalThis.LR;
  const NEON = LR.characters.get('neon_llama');
  const GREEN = 0x4cc36b;
  const arc = { shape: 'arc', vertical: 1.8, facingDot: .15, close: .7 };
  LR.defineCharacter({
    id: 'green_llama',
    name: 'Green Llama',
    title: 'The Fastest Llama Alive',
    description: 'The fastest Llama alive is surprisingly laid-back, provided there’s plenty of beer. When the beer runs out, the rage builds, the heavy metal starts playing, and the battlefield prepares for the longest and most devastating fart imaginable: the Goy Blast.',
    archetype: 'High-speed rushdown fighter',
    color: GREEN,
    accent: 0xf2e03a,
    portrait: { src: null, accent: '#4cc36b' },
    body: { heightIn: 73, weightLb: 160 },
    tips: [
      'Click x4: Green Machine. Two quick punches, a spinning kick, then a finisher that launches. Short reach: stay on them.',
      'Hold click: Beerless Breakdown. A readable two-handed smash with an expanding shockwave. Stronger at high Rage, wide open if it misses.',
      'Rage rises while you go without beer: 25 Getting Thirsty (+5% power), 50 Running Dry (+10% power, +5% attack speed), 75 Absolute Rage (+15% power, +10% attack speed, +5% speed, a little less knockback resistance).',
      'G Emergency Beer: chug to cut Rage by 35 and get a short defensive buff. The drink is short, but a strong hit still interrupts it.',
      'Q Crop Duster: a fast dash that leaves green gas clouds. Jump or dodge around them.',
      'E Fart Propulsion: a rocket dash (aim up in the air to recover). Once per airtime, shared with Crop Duster.',
      'Tap shield: Gas Counter. If you are hit in the window you blast everything away; if not, you shrug and smile.',
      'F Goy Blast: the longest fart in history, aimed with your orientation. Then the squeak. Get out of the way of the squeak.'
    ],
    ratings: { speed: 10, power: 7, attackSpeed: 10, defense: 5, range: 5, recovery: 9, crowdControl: 8, unpredictability: 9, difficulty: 7 },
    abilityText: [
      { name: 'Green Machine (click)', text: 'A lightning-fast four-hit combo: left punch, right punch, spinning kick and a launching finisher. Also running and airborne attacks. Faster and meaner at high Rage.' },
      { name: 'Beerless Breakdown (hold)', text: 'He raises both fists in rage, then delivers a devastating two-handed strike with an expanding green shockwave. Stronger at higher Rage. A readable windup; if it misses he is vulnerable.' },
      { name: 'Emergency Beer (G)', text: 'Pulls out a beer, cracks it open and chugs it. Rage -35, brief damage reduction and knockback resistance, he calms right down, and the empty can is thrown as a small projectile. Short and punishable.' },
      { name: 'Crop Duster (Q)', text: 'A fast dash that leaves a trail of green gas clouds: minor periodic damage and a small shove. His speed is kept. Jump or dodge around the clouds; they fade on their own.' },
      { name: 'Fart Propulsion (E)', text: 'A concentrated fart that rockets him in the chosen direction (aim upward in the air to recover). Damages opponents caught behind him, leaves an exhaust trail. Once per airtime.' },
      { name: 'Gas Counter (tap shield)', text: 'He braces. If an opponent hits him in the window, a sudden fart explosion interrupts the attack and launches everyone nearby. If not: a small disappointing fart, a shrug and a smile.' },
      { name: 'Natural Speed (passive)', text: 'Dodging and finishing combos add Rage; movement-based hits give a short, capped momentum bonus. Casual cosmetics: beer sips, laughter, accidental toots, pocket checks and shaky hands.' }
    ],
    ultimateText: 'He stops and searches his pockets: no beer. Rage maxes out, the arena goes silent, heavy metal begins, green lightning strikes and he unleashes one impossibly long, continuous fart for about ten seconds. Aim it with your orientation: it grows through Ignition, Maximum Pressure and Goy Overdrive. After a comedic silence comes one tiny squeak, a clearly warned delayed explosion, and a very casual beer.',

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
      drop: 35, buffFrames: 300, fuelSpeed: .1, res: .3, dmgTaken: .78, rateMult: .3, relaxFrames: 150,
      can: { speed: .56, life: 46, radius: .6, gravity: .006, vy: .02,
        hit: { damage: 2.6, knockback: { base: .06, scale: .0016 }, lift: { base: .05, scale: 0 }, stun: 11, strength: 'projectile', fx: 'can',
          shield: { damage: 3, push: .02, breakStun: 70, meterGain: 0 }, shake: { amount: .05, scope: 'involved', onShield: false } } },
      audio: { cast: 'green_beer', hit: null }
    },

    /* V: Withdrawal Rage — a frantic flurry of punches (an intentional multi-hit: 6 quick hits, the last one shoves) */
    special2: {
      ability: 'melee_move', label: 'withdrawal rage', cooldown: 170, event: 'withdrawal_rage', air: false,
      move: LR.moveset.melee({ id: 'withdrawal_rage', animation: 'gm2', windup: 4, active: 26, recovery: 16, advance: { speed: .07, frames: 26 },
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
        { cat: 'melee', name: 'Withdrawal Rage', input: 'special2', text: 'A frantic six-hit flurry of punches.' },
        { cat: 'melee', name: 'Beerless Breakdown', input: 'heavy', text: 'Hold: a two-handed rage strike with a shockwave (no charge; faster at speed).' },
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
        max: 100, start: 8, perSecond: 2.2, speedCap: .08,
        gain: { dodge: 4, comboEnd: 3, hurt: 1.2, ko: -6 },
        momentum: { frames: 80, speed: .035 }
      },
      levels: [
        { at: 0, name: 'Satisfied', dmg: 0, atk: 0, speed: 0, res: 0 },
        { at: 25, name: 'Getting Thirsty', dmg: .05, atk: 0, speed: 0, res: 0 },
        { at: 50, name: 'Running Dry', dmg: .10, atk: .05, speed: 0, res: 0 },
        { at: 75, name: 'Absolute Rage', dmg: .15, atk: .10, speed: .05, res: -.1 }
      ],
      breakdown: { dmgPerRage: .003, kbPerRage: .0022 },               // Beerless Breakdown: up to +30% damage and +22% knockback at 100 Rage
      voice: {
        cd: [300, 600], rageCd: [240, 420], rageFrom: 62,
        lines: {
          anyone: 'Anyone got a beer?', goodone: "That's a good one.", another: 'Here comes another.', cheers: 'Cheers.', bad: "Oh, that's a bad one.", better: 'Much better.',
          long: 'That was a long one.', metal: 'Put some metal on.', inme: "I've got another one in me.", impressive: "That's impressive.",
          need: 'I NEED A BEER!', where: "WHERE'S MY BEER?!", somebody: 'SOMEBODY GET ME A BEER!', turnup: 'TURN THAT SHIT UP!', comes: 'HERE IT COMES!',
          goy: 'GOY BLAST!', more: "There's still more!", notdone: "I'm not done yet!"
        },
        groups: { idle: ['anyone', 'cheers', 'inme', 'metal'], combo: ['goodone', 'impressive', 'another'], ko: ['impressive', 'goodone'], toot: ['bad', 'long'], beer: ['better', 'cheers'],
          rage: ['need', 'where', 'somebody', 'turnup'], heavy: ['comes'], counter: ['impressive'], prop: ['another'] }
      },
      celebrate: { idleAfter: [360, 720], idleFrames: [90, 150], celebrate: 150 }
    },

    hudMeter: {
      label: 'RAGE', key: 'rage', max: 100, icon: 'can', color: '#4cc36b', empowerAt: 75, invert: true,
      levels: [{ at: 0, name: 'Satisfied' }, { at: 25, name: 'Getting Thirsty' }, { at: 50, name: 'Running Dry' }, { at: 75, name: 'Absolute Rage' }]
    },

    /* F: Goy Blast.  Music grid: one beat = 18 frames (200 bpm). Cutscene 240 (13.3 beats), blast 648 = 36 beats (10.8 s), relief 72, warning 54. */
    ultimate: {
      ability: 'goy_blast', name: 'Goy Blast', meterMax: 100, chargeMult: 1.25, knockbackBoost: false,
      armor: .6,                                            // takes 60% damage during the blast and cannot be knocked out of it
      line: 'GOY BLAST!',
      music: { beat: 18, bpm: 200, startAt: 204 },
      cutscene: {
        frames: 240, title: 'GREEN LLAMA', accent: '#4cc36b', lights: true, lightsFrom: 100, lightsTheme: 'green',
        dialogue: 'GOY BLAST!', typeStart: 214, typeFrames: 16,
        animation: 'goy_blast', pauseAt: 10, pocketsAt: 34, noBeerAt: 96, rageMaxAt: 104, hushAt: 108, turnAt: 146, bendAt: 184, musicAt: 204,
        camera: { startDist: 6.2, endDist: 4.4, lateral: .6, height: 1.7, zoomFrames: 200, fovFrom: 60, fovTo: 46 }
      },
      blast: {
        frames: 648, phases: [0, 180, 468],                 // Ignition / Maximum Pressure / Goy Overdrive (frames into the blast)
        len: [6.5, 9.5, 13], halfW: [1.0, 1.8, 2.7],         // the aimed stream: a long capsule behind him that grows
        every: 6, vertical: 2.3, hitGap: 6, budget: 34,       // damage tick, vertical reach (jump over it), per-victim re-hit gap, TOTAL damage one victim can take from one blast
        dmg: [.85, 1.45, 2.15], kb: [.05, .085, .13], kbScale: .0012, lift: .02, stun: 5,
        thrust: [.011, .02, .03], cap: .16, moveMult: .55, turn: .06, edge: 3,   // propulsion: controllable, capped, never takes him off the stage
        clouds: { every: 42, max: 14, life: 300, radius: 2.1 },
        pulse: 36, shake: [.05, .12, .26], beatFrames: 18, mn: 6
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
