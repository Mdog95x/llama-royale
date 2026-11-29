/* ==== characters/green_llama/character.js — Green Llama (PURE data) ====
   The fastest llama alive: laid-back, friendly, funny. A high-speed RUSHDOWN fighter whose GAS meter builds while he moves fast and fights.
   LORE (owner correction, Nov 29 2026): no shaking, trembling or withdrawal of any kind; no drinking at all (character revisions); going without it never causes rage.
   Music: heavy metal.  Flatulence-based combat is EXCLUSIVE to him (a cartoon gimmick, never graphic).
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
    description: 'The fastest Llama alive is laid-back, friendly and impossible to catch. The longer he keeps moving, the harder he hits. Crank the heavy metal and the battlefield had better brace for the most ridiculous propulsion in history: the Goy Blast.',
    archetype: 'High-speed rushdown fighter',
    color: GREEN,
    accent: 0xf2e03a,
    portrait: { src: null, accent: '#4cc36b' },
    body: { heightIn: 73, weightLb: 160 },
    tips: [
      'Click x4: Green Machine. Two quick punches, a spinning kick, then a finisher that launches. Short reach: stay on them.',
      'Hold click: Running Dropkick. Charge it, then he lunges feet-first: more damage and knockback with the charge AND with Momentum.',
      'Momentum builds while you keep moving fast, finish combos and dodge, and fades if you stand still: 25 Warmed Up (+5% power), 50 Full Throttle (+10% power, +5% attack speed), 75 Overdrive (+15% power, +10% attack speed, +5% speed, a little less knockback resistance).',
      'Q Gas Cannon: a green gas ball that bursts on impact. G Full Sprint: rocket across the arena, knocking people aside. V Slip \'N Slide: a fast low slide that launches.',
      'E Gas Boost: fart propulsion launches you upward (and back toward the stage when you are off it). Once per airtime.',
      'Tap shield: Gas Counter. If you are hit in the window you blast everything away; if not, you shrug and smile.',
      'F Goy Blast: he rockets across the arena. Steer with the move keys; every run rams whoever is in the way, the edge bounces him back. Dodge during the short re-aim pauses. Then the squeak: get out of the warned circle.'
    ],
    ratings: { speed: 10, power: 7, attackSpeed: 10, defense: 5, range: 5, recovery: 9, crowdControl: 8, unpredictability: 9, difficulty: 7 },
    abilityText: [
      { name: 'Green Machine (click)', text: 'A lightning-fast four-hit combo: left punch, right punch, spinning kick and a launching finisher. Also running and airborne attacks. Faster and meaner with more Momentum.' },
      { name: 'Running Dropkick (hold)', text: 'A charged, lunging two-footed dropkick. Damage and knockback grow with the charge and with his Momentum. If it misses he is open.' },
      { name: 'Gas Cannon (Q)', text: 'Fires a concentrated ball of green gas that bursts on impact, hitting everyone in a small area.' },
      { name: 'Full Sprint (G)', text: 'Rockets forward at full speed for a moment, knocking every opponent in the way aside.' },
      { name: "Slip 'N Slide (V)", text: 'A fast, low sliding sweep that launches and displaces opponents.' },
      { name: 'Gas Boost (E)', text: 'Exaggerated fart propulsion launches him upward (toward the stage when he is off it) and blasts anyone underneath. His recovery, once per airtime.' },
      { name: 'Gas Counter (tap shield)', text: 'He braces. If an opponent hits him in the window, a sudden fart explosion interrupts the attack and launches everyone nearby. If not: a small disappointing fart, a shrug and a smile.' },
      { name: 'Momentum (passive)', text: 'Sustained movement gradually raises his offensive power (up to +15% damage, +10% attack speed); it fades when he stands still. Casual cosmetics: laughter and accidental toots.' }
    ],
    ultimateText: 'He stretches, cracks his knuckles and grins. A deep rumble, the arena goes quiet, heavy metal kicks in, green lightning crackles, and he takes off on a column of green propulsion: about seven seconds of steerable ROCKET RUNS across the whole arena. Every run rams whoever is in his path; the arena edge bounces him back in; short re-aim pauses give everyone a chance to dodge. Then a tiny squeak, a clearly warned delay, and an ENORMOUS green blast that covers a big part of the arena.',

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

    /* LEFT CLICK x4: Green Machine. HOLD: Running Dropkick (charged). Light hits are short-stun chip hits; the 4th launches. */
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
        /* HOLD: Running Dropkick — a charged, lunging two-footed dropkick (character revisions): damage + knockback grow with the charge and with Momentum */
        heavy: {
          id: 'running_dropkick', animation: 'dropkick', windup: 9, active: 6, recovery: 24, missRecovery: 16, advance: { speed: .36, frames: 12 },
          hit: Object.assign({ damage: 11.5, range: 2.5, knockback: { base: .24, scale: .0044 }, lift: { base: .2, scale: .0022 }, stun: 22, strength: 'heavy', shake: .5, fx: 'dropkick', sweet: false }, arc)
        },
        run: { id: 'run_rush', animation: 'run_attack', windup: 4, active: 6, recovery: 18, cooldown: 45, advance: { speed: .33, frames: 10 },
          hit: Object.assign({ damage: 5.2, range: 2.4, knockback: { base: .13, scale: .003 }, lift: { base: .12, scale: .0016 }, stun: 16, strength: 'medium', shake: .25, fx: 'rush' }, arc) },
        air: { id: 'air_rush', animation: 'air_attack', windup: 3, active: 6, recovery: 10, cooldown: 16, landingLag: 7, advance: null,
          hit: { damage: 4.4, shape: 'sphere', range: 2.1, vertical: 1.8, facingDot: -1, close: 0, knockback: { base: .1, scale: .0026 }, lift: { base: .05, scale: .0012 }, stun: 14, strength: 'medium', shake: .18, fx: 'rush' } },
        dodge: { duration: 12, recovery: 7, cooldown: 28, speed: .37 },
        airDodge: { duration: 13, recovery: 5, hover: 6, speed: .3 }
      }
    }),

    /* Q: Gas Cannon — a concentrated ball of green gas that BURSTS on impact (a small area blast). */
    ranged: {
      ability: 'volley', id: 'gas_cannon', label: 'gas cannon', cooldown: 95, animation: 'propel', windup: 8, recovery: 14, moveMult: .3, kind: 'ranged', fireEvent: 'gas_cannon_fire',
      origin: { forward: .8, height: 1.0 },
      shot: { visual: 'gas_ball', speed: .62, life: 42, radius: .6, gravity: .004, vy: .03,
        explode: { radius: 2.4, vertical: 2.4, damage: 7, knockback: { base: .2, scale: .0038 }, lift: { base: .14, scale: .0016 }, stun: 18, strength: 'splash', fx: 'gas_burst', hitstop: 4, onExpire: true,
          shield: { damage: 9, push: .06, breakStun: 70, meterGain: 0 }, shake: { amount: .2, scope: 'involved', onShield: false } } },
      audio: { cast: 'green_duster', hit: null }
    },

    /* G: Full Sprint — he rockets forward at top speed for ~0.6 s, knocking everyone in the way aside (each once). */
    special: {
      ability: 'melee_move', label: 'full sprint', cooldown: 210, event: 'full_sprint', air: false, assist: 0,
      move: LR.moveset.melee({ id: 'full_sprint', animation: 'run_attack', windup: 4, active: 34, recovery: 14, advance: { speed: .48, frames: 38 },
        hit: { damage: 6.5, shape: 'sphere', range: 1.8, vertical: 2, facingDot: -.2, close: 0, knockback: { base: .2, scale: .0036 }, lift: { base: .16, scale: .0016 }, angle: 25, stun: 18, strength: 'medium', shake: .3, fx: 'rush' } })
    },

    /* V: Slip 'N Slide — a fast low slide that sweeps foes off their feet and shoves them aside. */
    special2: {
      ability: 'melee_move', label: "slip 'n slide", cooldown: 160, event: 'slip_slide', air: false, assist: 0,
      move: LR.moveset.melee({ id: 'slip_slide', animation: 'slide', windup: 3, active: 20, recovery: 16, advance: { speed: .42, frames: 22 },
        hit: { damage: 7, shape: 'sphere', range: 1.7, vertical: 1.1, facingDot: -.1, close: 0, knockback: { base: .18, scale: .0034 }, lift: { base: .26, scale: .0024 }, angle: 55, stun: 20, strength: 'medium', shake: .3, fx: 'slide' } })
    },
    combat: { sound: 'fist', momentum: { dmg: .35, kb: .45, min: .45 } },   // Momentum Strike: attacks started at speed hit harder; the dropkick also charges
    profile: {
      weapon: 'Fists, feet and fart propulsion',
      strengths: ['The fastest fighter in the game', 'Momentum: keep moving and every hit gets stronger', 'Gap-closers everywhere (sprint, slide, dropkick)'],
      weaknesses: ['Light: easy to launch', 'Short reach', 'Loses Momentum if he stands still'],
      stats: { melee: 8, ranged: 5, speed: 10, knockback: 6, durability: 4 },
      moves: [
        { cat: 'melee', name: 'Goy Rush', input: 'attack', text: 'Lightning-fast four-hit combo ending in a launcher.' },
        { cat: 'charged', name: 'Running Dropkick', input: 'heavy', text: 'Hold to charge a lunging dropkick: more damage and knockback with charge and Momentum.' },
        { cat: 'ranged', name: 'Gas Cannon', input: 'ranged', text: 'A concentrated green gas ball that bursts on impact.' },
        { cat: 'special', name: 'Full Sprint', input: 'special', text: 'Rockets across the arena, knocking opponents aside.' },
        { cat: 'special', name: "Slip 'N Slide", input: 'special2', text: 'A fast sliding sweep that launches and displaces.' },
        { cat: 'special', name: 'Momentum', input: 'passive', text: 'Sustained movement builds offensive power; it fades if he stands still.' },
        { cat: 'special', name: 'Gas Boost', input: 'splash', text: 'Fart propulsion launches him upward (toward the stage when off it): his recovery.' },
        { cat: 'special', name: 'Gas Counter', input: 'shield', text: 'Tap shield: a counter that blasts attackers away.' }
      ]
    },

    /* E: Gas Boost — exaggerated fart propulsion launches him UPWARD (and toward the stage when he is off it); a blast hits anyone underneath. Once per airtime. */
    splash: {
      ability: 'melee_move', label: 'gas boost', recovery: true, cooldown: 150, air: 'once', event: 'gas_boost', assist: 0,
      boost: { h: .16, v: .5, home: true },
      move: LR.moveset.melee({ id: 'fart_propulsion', animation: 'propel', windup: 3, active: 8, recovery: 10, landingLag: 6,
        hit: { damage: 5, shape: 'sphere', range: 2.2, vertical: 2.6, facingDot: -1, close: 0, knockback: { base: .2, scale: .0034 }, lift: { base: -.05, scale: 0 }, angle: -40, stun: 16, strength: 'medium', shake: .25, fx: 'propulsion' } })
    },

    /* PASSIVE: Momentum (internal names: natural_speed / rage; builds while he moves, fades while he stands still) + the voice */
    passive: {
      ability: 'natural_speed',
      rage: {
        max: 100, start: 8, perSecond: 7, moveFrac: .55, idleDecay: 8, speedCap: .08,      // Momentum builds while moving faster than 55% of his top speed; dissipates 8/s while standing still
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
          easy: 'Easy does it.', goodone: "That's a good one.", another: 'Here comes another.', chill: 'Too easy.', bad: "Oh, that's a bad one.", better: 'Much better.',
          long: 'That was a long one.', metal: 'Put some metal on.', inme: "I've got another one in me.", impressive: "That's impressive.",
          catchme: 'Catch me if you can!', toofast: 'Too fast!', letsgo: "Let's go!", turnup: 'TURN THAT SHIT UP!', comes: 'HERE IT COMES!',
          goy: 'GOY BLAST!', more: "There's still more!", notdone: "I'm not done yet!"
        },
        groups: { idle: ['easy', 'chill', 'inme', 'metal'], combo: ['goodone', 'impressive', 'another'], ko: ['impressive', 'goodone', 'better'], toot: ['bad', 'long'],
          rage: ['catchme', 'toofast', 'letsgo', 'turnup'], heavy: ['comes'], counter: ['impressive'], prop: ['another'] }
      },
      celebrate: { idleAfter: [360, 720], idleFrames: [90, 150], celebrate: 150 }
    },

    hudMeter: {
      label: 'MOMENTUM', key: 'rage', max: 100, icon: 'can', color: '#4cc36b', empowerAt: 75,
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
        animation: 'goy_blast', pauseAt: 10, warmAt: 34, grinAt: 96, rumbleAt: 104, hushAt: 108, turnAt: 146, bendAt: 184, musicAt: 204,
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
        warn: 54, radius: 12, expand: 26, damage: 12, knockback: { base: .38, scale: .0058 }, lift: { base: .36, scale: .0036 }, stun: 30, shake: .9, vertical: 5.5, celebrate: 150, endRage: 12
      },
      audio: { cast: null, dialogue: 'green_ult', music: 'green_ult' }
    },

    personality: { sleepAfter: 0 },
    taunt: { frames: 130, animation: 'green_taunt' },
    ai: 'green'
  });
})();
