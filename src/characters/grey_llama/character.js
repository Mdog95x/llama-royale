/* ==== characters/grey_llama/character.js — Grey Llama (PURE data) ====
   A DEFENSIVE TRANSFORMATION FIGHTER: an extremely quiet, monotone, milk-drinking firefighter who loves heavy metal and cannot stand loud chewing.
   Ratings (1..10, normal): speed 7, power 7, attack speed 6, defense 9, range 7, recovery 8, crowd control 8, difficulty 5.
   Ratings (transformed, Misophonia Rage): speed 9, power 10, attack speed 7, defense 10, range 9, recovery 9, crowd control 10.
   Ground speed is the roster average (Neon x1.05 = 13.23 u/s). His loose socks are purely cosmetic: they never touch movement or controls.
   DESIGN RULES
   * IRRITATION (0..100, separate from the ultimate meter) rises with repeated hits taken, blocks, projectiles, counters and staying in the fight; milk lowers it by 30.
     It NEVER transforms him: the enormous form belongs to Misophonia alone.
   * TRANSFORMATION is a reusable FORM (sim.defOf swaps in `forms.rage`): its own stats, abilities (replace the normal ones), body size. It ends with the ultimate, or with the loss of a life.
     It is strong but never invulnerable, has no unlimited chains (each slam / clap has a cooldown, Fire Truck Throw once, Rage Leap once per airtime) and no unlimited air time.
   * Water / fire-fighting gags are cartoons. No flatulence (Green), no corn vomiting (Red). The chewing NPCs are cosmetic. Every number is in this file. */
(function () {
  const LR = globalThis.LR;
  const NEON = LR.characters.get('neon_llama');
  const GREY = 0x9aa3ab;
  const arc = { shape: 'arc', vertical: 1.9, facingDot: .15, close: .8 };
  const wide = { shape: 'arc', vertical: 2.0, facingDot: -.35, close: 1.3 };
  const sph = { shape: 'sphere', facingDot: -1, close: 0 };
  const sh = (damage, push, breakStun) => ({ damage, push, breakStun: breakStun || 75, meterGain: 0 });
  const SP = +(NEON.stats.speed * .95).toFixed(4);                                      // roster overhaul: heavy and slow (speed 4)
  const base = LR.moveset.standard({ damage: 5 });

  /* ---- the transformed kit (FORM `rage`): a 4-hit combo, an overhead slam, a clap, a truck, a leap, a roar ---- */
  const rageMoves = Object.assign(LR.moveset.standard({
    damage: 7,
    override: {
      heavy: { id: 'shut_up_slam', animation: 'rslam', windup: 30, active: 5, recovery: 30, advance: null, armorRank: 0, missRecovery: 20,
        hit: Object.assign({ damage: 14.5, range: 5.4, vertical: 1.5, knockback: { base: .3, scale: .0052 }, lift: { base: .3, scale: .0028 }, stun: 30, strength: 'heavy', shake: .9, fx: 'grey_slam', crack: true }, sph) },     // a shockwave on the ground: jump or step out of it
      run: { id: 'rage_charge', animation: 'run_attack', windup: 4, active: 8, recovery: 20, cooldown: 60, advance: { speed: .34, frames: 12 },
        hit: Object.assign({ damage: 8.6, range: 3.6, knockback: { base: .22, scale: .0042 }, lift: { base: .2, scale: .002 }, stun: 20, strength: 'medium', shake: .45, fx: 'grey_r2' }, arc) },
      air: { id: 'rage_air', animation: 'rair', windup: 4, active: 6, recovery: 10, cooldown: 12, landingLag: 8, advance: null,
        hit: Object.assign({ damage: 6.4, range: 3.4, vertical: 2.6, knockback: { base: .17, scale: .0036 }, lift: { base: .1, scale: .0016 }, stun: 18, strength: 'medium', shake: .35, fx: 'grey_r1' }, sph) },
      dodge: { duration: 13, recovery: 9, cooldown: 28, speed: .32 },
      airDodge: { duration: 14, recovery: 6, hover: 6, speed: .28 }
    }
  }), {
    combo: [
      { id: 'rage_left', animation: 'r1', windup: 8, active: 3, recovery: 12, chainFrom: 10, advance: { speed: .06, frames: 4 },
        hit: Object.assign({ damage: 6.4, range: 3.4, knockback: { base: .12, scale: .0030 }, lift: { base: .06, scale: .0006 }, stun: 15, strength: 'medium', shake: .4, fx: 'grey_r1' }, arc) },
      { id: 'rage_right', animation: 'r2', windup: 9, active: 3, recovery: 13, chainFrom: 11, advance: { speed: .06, frames: 4 },
        hit: Object.assign({ damage: 8.4, range: 3.5, knockback: { base: .18, scale: .0038 }, lift: { base: .1, scale: .0010 }, stun: 18, strength: 'medium', shake: .55, fx: 'grey_r2' }, arc) },
      { id: 'rage_slam', animation: 'r3', windup: 12, active: 4, recovery: 16, chainFrom: 15, advance: null,
        hit: Object.assign({ damage: 9.4, range: 3.5, vertical: 1.6, knockback: { base: .24, scale: .0044 }, lift: { base: .14, scale: .0016 }, stun: 22, strength: 'heavy', shake: .7, fx: 'grey_r3', crack: true }, sph) },
      { id: 'rage_uppercut', animation: 'r4', windup: 12, active: 4, recovery: 28, advance: { speed: .05, frames: 4 },
        hit: Object.assign({ damage: 11.6, range: 3.6, vertical: 2.6, knockback: { base: .3, scale: .0054 }, lift: { base: .42, scale: .0044 }, stun: 30, strength: 'finisher', shake: .9, fx: 'grey_r4' }, arc) }
    ]
  });

  LR.defineCharacter({
    id: 'grey_llama',
    name: 'Grey Llama',
    title: 'Misophonia',
    description: 'A quiet, milk-drinking firefighter who speaks in monotone, listens to heavy metal, and can’t be bothered to pull his socks up when he’s tired. He rarely gets angry, but if you start chewing in his ear, prepare to meet an entirely different Grey Llama.',
    archetype: 'Defensive transformation fighter',
    color: GREY,
    accent: 0xdfe4e8,
    portrait: { src: null, accent: '#aab2b9' },
    body: { heightIn: 73, weightLb: 195 },
    tips: [
      { name: 'Silent Treatment (click)', text: 'A controlled three-hit combination: a quick straight punch, a powerful elbow strike and a heavy shoulder strike that launches. Directional, running and airborne versions. His face does not change.' },
      { name: 'Firefighter’s Axe (hold)', text: 'A large cartoon axe and a wide, readable sweep: substantial damage and knockback on everyone nearby, stronger at higher Irritation. If it misses he is open for a moment. “Okay.”' },
      { name: 'Fire Hose (Q)', text: 'A medium-range stream of water you can aim on the ground or in the air: it pushes opponents back and does small periodic damage. A balanced cooldown, and nobody can be pinned against anything by it: each victim is only pushed a limited amount per use and is immune for a moment afterwards.' },
      { name: 'Got Milk? (G)', text: 'A long drink from an enormous jug: Irritation drops by about 30, knockback resistance rises, incoming damage is briefly reduced and his face is perfectly neutral again. Then he throws the empty jug. Offence or defence: your call. “That’s good milk.”' },
      { name: 'Half-Off Socks (V)', text: 'He notices his socks, and slides across the battlefield: low (under high projectiles), a little damage along the way, and he can flow straight into the elbow of his combo. A grey trail. He looks down at the socks, decides not to fix them and keeps fighting. Movement stays fully reliable.' },
      { name: 'Emergency Response (E)', text: 'Uses the pressure of the hose to jet himself in the direction you choose: strong horizontal and vertical recovery, usable in the air once per airtime, pushing nearby opponents away. A jet of water behind him.' },
      { name: 'Fireproof (tap shield)', text: 'Braces behind a large firefighter shield: reduced damage and no knockback while he braces. Blocking a heavy hit adds Irritation. A block at the very start of the window is perfect: he delivers a powerful counter. “That was unnecessary.”' },
      { name: 'Man of Few Words (passive)', text: 'Counters add Irritation, consecutive blocks briefly improve his knockback resistance, perfect dodges give a small defensive bonus, and he talks far less than anyone else.' }
    ],
    combat: { sound: 'axe' },
    profile: {
      weapon: 'Fire axe + fire hose',
      strengths: ['Powerful axe at close range', 'Fire Hose pushes foes where he wants them', 'Very durable (Got Milk?)'],
      weaknesses: ['Slow', 'Axe is slow to start', 'Hose does little damage'],
      stats: { melee: 9, ranged: 7, speed: 4, knockback: 9, durability: 9 },
      moves: [
        { cat: 'melee', name: 'Silent Treatment', input: 'attack', text: 'Punch, elbow, launching shoulder.' },
        { cat: 'charged', name: 'Fire Axe / Five Alarm Smash', input: 'heavy', text: 'A wide axe sweep; full charge (Five Alarm Smash) reaches 2.4x knockback.' },
        { cat: 'ranged', name: 'Firehose', input: 'ranged', text: 'An aimable stream: continuous push, little damage.' },
        { cat: 'special', name: 'Whole Milk (Got Milk?)', input: 'special', text: 'Drink: knockback resistance, less damage taken.' },
        { cat: 'special', name: 'Sock Mode (Half-Off Socks)', input: 'special2', text: 'Low sock slide under projectiles into a combo.' },
        { cat: 'special', name: 'Emergency Response', input: 'splash', text: 'Water-jet recovery, once per airtime.' },
        { cat: 'special', name: 'Fireproof', input: 'shield', text: 'Tap shield: brace; a perfect block counters.' }
      ]
    },
    ratings: { speed: 7, power: 7, attackSpeed: 6, defense: 9, range: 7, recovery: 8, crowdControl: 8, difficulty: 5 },                     // the select screen shows these (the transformed ratings are on forms.rage.ratings)
    abilityText: [
      { name: 'Silent Treatment (click)', text: 'Straight punch, elbow, then a heavy launching shoulder.' },
      { name: 'Firefighter’s Axe (hold)', text: 'A wide, readable axe sweep that hits everyone nearby. Open if it misses. Stronger with Irritation.' },
      { name: 'Fire Hose (Q)', text: 'An aimable stream: pushes back, small periodic damage. Cannot pin anyone.' },
      { name: 'Got Milk? (G)', text: 'Drink: -30 Irritation, knockback resistance, less damage taken. Throws the jug.' },
      { name: 'Half-Off Socks (V)', text: 'A low slide that passes under projectiles, damages, and flows into a combo hit.' },
      { name: 'Emergency Response (E)', text: 'A water-jet recovery in any direction, once per airtime. Pushes opponents away.' },
      { name: 'Fireproof (tap shield)', text: 'Brace: reduced damage, no knockback. A perfect block counters.' }
    ],
    ultimateText: 'Misophonia: he stands perfectly still while a crowd of ridiculous NPCs chew potato chips, popcorn, apples and cereal right beside his ears. “Can you stop?” They don’t. “Seriously.” Silence… then heavy metal, a scream, and he becomes an enormous grey rage monster for about 11 seconds: bigger, faster, much stronger, with an entirely new set of moves (Absolute Rage, Shut Up Slam, Rage Clap, Fire Truck Throw, Rage Leap, Enough). It ends with a warned final jump and The Last Crunch. Then he shrinks, drinks some milk, looks at his socks and says “I’m tired.”',
    appearance: {
      model: 'humanoid', scale: 1.0, widthMul: 1.05,
      hair: 0x6b7178, beard: false, tattoo: false, faceTexture: null, glow: null, props: [],
      held: null, shieldColor: GREY
    },

    stats: {
      speed: SP,
      accel: { ground: .075, decel: .095, sprint: .038, air: .04, airDecel: .01 },
      jumpVelocity: NEON.stats.jumpVelocity, doubleJumpVelocity: NEON.stats.doubleJumpVelocity, gravityScale: 1,
      weight: +(NEON.stats.weight * 1.13).toFixed(3),
      reach: 1.02, knockbackResistance: .04
    },

    /* tap shield = Fireproof (the generic `tapMove` hook); hold shield is a normal shield */
    shield: Object.assign({}, NEON.shield, {
      tapMove: { tap: 10, ability: 'fireproof', cooldown: 280, window: 40, perfect: 10, fizzleRecovery: 16, armorDmg: .45, irr: { heavy: 6, block: 3, counter: 10 },
        counter: { radius: 2.7, vertical: 2.3, damage: 7.6, knockback: { base: .26, scale: .0046 }, lift: { base: .14, scale: .0016 }, stun: 22, strength: 'heavy', fx: 'grey_counter', hitstop: 4, shield: sh(8, .05), shake: { amount: .35, scope: 'involved', onShield: true } } }
    }),

    /* LEFT CLICK x3: Silent Treatment. HOLD: Firefighter's Axe. */
    moves: LR.moveset.standard({
      damage: 5.0,
      override: {
        combo: [
          { id: 'silent_punch', animation: 'grey1', windup: 5, active: 2, recovery: 9, chainFrom: 7, advance: { speed: .06, frames: 3 },
            hit: Object.assign({ damage: 3.0, range: 2.2, knockback: { base: .04, scale: .0014 }, lift: { base: .04, scale: 0 }, stun: 12, strength: 'light', shake: .1, fx: 'grey_1' }, arc) },
          { id: 'elbow_strike', animation: 'grey2', windup: 8, active: 3, recovery: 12, chainFrom: 10, advance: { speed: .05, frames: 3 },
            hit: Object.assign({ damage: 4.6, range: 2.2, knockback: { base: .1, scale: .0026 }, lift: { base: .06, scale: .0006 }, stun: 15, strength: 'medium', shake: .22, fx: 'grey_2' }, arc) },
          { id: 'shoulder_strike', animation: 'grey3', windup: 11, active: 4, recovery: 24, advance: { speed: .09, frames: 5 },
            hit: Object.assign({ damage: 8.0, range: 2.6, knockback: { base: .27, scale: .0046 }, lift: { base: .2, scale: .0026 }, stun: 25, strength: 'finisher', shake: .6, fx: 'grey_3' }, arc) }
        ],
        heavy: {
          id: 'firefighters_axe', animation: 'greyaxe', windup: 28, active: 5, recovery: 24, advance: null, armorRank: 0, missRecovery: 26,
          charge: { kb: [[0, 1], [.33, 1.45], [.66, 1.9], [1, 2.4]], damageBonus: .55 },          // a full charge is the Five Alarm Smash
          hit: Object.assign({ damage: 10.4, range: 3.4, knockback: { base: .25, scale: .0046 }, lift: { base: .14, scale: .0018 }, stun: 25, strength: 'heavy', shake: .55, fx: 'grey_axe' }, wide)
        },
        run: { id: 'rolling_shoulder', animation: 'run_attack', windup: 5, active: 6, recovery: 18, cooldown: 52, advance: { speed: .26, frames: 10 },
          hit: Object.assign({ damage: 5.4, range: 2.5, knockback: { base: .16, scale: .0034 }, lift: { base: .14, scale: .0016 }, stun: 17, strength: 'medium', shake: .28, fx: 'grey_2' }, arc) },
        air: { id: 'ladder_swing', animation: 'grey_air', windup: 4, active: 5, recovery: 9, cooldown: 10, landingLag: 7, advance: null,
          hit: Object.assign({ damage: 4.4, range: 2.6, vertical: 2.2, knockback: { base: .11, scale: .0028 }, lift: { base: .07, scale: .0012 }, stun: 14, strength: 'medium', shake: .22, fx: 'grey_air' }, sph) },
        dodge: { duration: 12, recovery: 8, cooldown: 24, speed: .3 },
        airDodge: { duration: 13, recovery: 6, hover: 5, speed: .27 }
      }
    }),

    /* Q: Fire Hose. A held stream (a pulse every 6 frames), steerable, push + minor periodic damage. Nobody can be pinned: capped pulses per victim, then immune. */
    ranged: {
      ability: 'fire_hose', label: 'hose', cooldown: 380, animation: 'greyhose', windup: 10, recovery: 16, moveMult: .35, steer: .035,
      pulses: 9, every: 6, range: 7.2, half: { near: .8, far: 1.9 }, vertical: 2.6, push: .062, maxPulses: 6, immune: 80,
      hit: { damage: 1.0, knockback: { base: .02, scale: 0 }, lift: { base: 0, scale: 0 }, stun: 5, strength: 'light', fx: 'grey_hose', hitstop: 0, shield: sh(1.2, .03, 60), shake: { amount: 0, scope: 'involved', onShield: false } },
      audio: { cast: 'grey_hose', hit: null }
    },

    /* G: Got Milk? A long drink: -30 Irritation, a short defensive bonus, then the jug is thrown. */
    special: {
      ability: 'got_milk', label: 'milk', cooldown: 620, animation: 'greymilk', windup: 40, fireAt: 40, recovery: 18, armorRank: 1, armorDmg: 1, drop: 30,
      buff: { frames: 260, res: .25, takenMul: .8 },
      jug: { speed: .32, vy: .03, gravity: .004, life: 60, radius: .8, damage: 3.6, knockback: { base: .1, scale: .0024 }, lift: { base: .05, scale: .0008 }, stun: 12, shield: sh(3, .03, 60) },
      line: 'goodmilk', lineChance: .4,
      audio: { cast: 'grey_milk', hit: null }
    },

    /* V: Half-Off Socks. A fast low slide that can flow into the second hit of his combo. His movement stays reliable: this is an ability, not a handicap. */
    special2: {
      ability: 'half_off_socks', label: 'socks', cooldown: 480, animation: 'greysock', windup: 6, active: 12, recovery: 22, advance: { speed: .34, frames: 18 }, low: 20, chain: { from: 12, idx: 1 },
      hit: Object.assign({ damage: 3.8, range: 1.9, vertical: 1.5, knockback: { base: .09, scale: .0022 }, lift: { base: .05, scale: .0004 }, stun: 14, strength: 'medium', shake: .18, fx: 'grey_sock' }, arc, { close: 1.9 }),
      audio: { cast: 'grey_sock', hit: null }
    },

    /* E: Emergency Response. A water-jet recovery: strong horizontal and vertical, once per airtime (the shared recovery rule), pushes people away. */
    splash: {
      ability: 'emergency_response', label: 'jet', animation: 'greyjet', recovery: true, cooldown: 300, animFrames: 0, landingLag: 6, windup: 8, speed: .5, frames: 22, up: .2, inv: 8, lock: 22,
      push: { radius: 3.0, vertical: 2.2, damage: 2.2, knockback: { base: .2, scale: .0036 }, lift: { base: .06, scale: .0008 }, stun: 12, strength: 'medium', fx: 'grey_jet', hitstop: 0, shield: sh(2, .06, 60), shake: { amount: .1, scope: 'involved', onShield: false } },
      audio: { cast: 'grey_jet', hit: null }
    },

    /* PASSIVE: Man of Few Words (+ the Irritation meter, milk, voice) */
    passive: {
      ability: 'man_of_few_words',
      irr: {
        max: 100, start: 0, empowerAt: 75, combatFrames: 300,
        gain: { hit: 3.0, proj: 4.2, block: 3.0, heavyBlock: 6, counter: 10, chain: 2.0 },
        gap: { hit: 10, proj: 10, block: 14, heavyBlock: 30, counter: 40 },
        presence: { range: 7, perSecond: 1.4, cap: 60 },                                              // staying in the fight adds a little, never beyond "Getting Irritated"
        decay: { after: 480, perSecond: 2.0 },                                                        // out of the fight it cools off slowly
        heavyEmp: { dmg: .2, kb: .1 }
      },
      levels: [
        { at: 0,  name: 'Completely Unbothered', dmg: 0,   res: 0 },
        { at: 25, name: 'Mildly Annoyed',        dmg: .05, res: 0 },
        { at: 50, name: 'Getting Irritated',     dmg: .10, res: .05 },
        { at: 75, name: 'Internally Screaming',  dmg: .15, res: .10 }
      ],
      streak: { frames: 150, res: .12, max: 3 },                                                      // consecutive blocks briefly improve knockback resistance
      pdodge: { frames: 120, takenMul: .88, res: .06 },                                               // a perfect dodge: a small, brief defensive bonus
      chew: { cd: [420, 700], from: 1 },                                                              // quiet, fictional chewing sounds as Irritation increases (more often when higher)
      cosmetic: { gestureAfter: [420, 900], gestureFrames: [90, 150] },
      voice: {
        cd: [1000, 1700], hiCd: [600, 1000], hiFrom: 60,
        lines: {
          yeah: 'Yeah.', okay: 'Okay.', cool: 'Cool.', nice: 'Nice.', tired: "I'm tired.", fine: "That's fine.", dunno: "I don't know.", probably: 'Probably.', guess: 'I guess.',
          anybody: 'Anybody got milk?', goodmilk: "That's good milk.", stopchew: 'Can you stop chewing?', annoying: "That's annoying.", whatever: 'Whatever.', metal: 'Put some metal on.', unnecessary: 'That was unnecessary.',
          serious: 'Seriously.', please: 'Please stop.', gettingannoying: "That's getting annoying.", notdoing: "I'm not doing this.", chewelse: 'Can you chew somewhere else?',
          stopq: 'Can you stop?',
          r1: 'STOP FUCKING CHEWING!', r2: 'SHUT UP!', r3: 'ENOUGH!', r4: 'I CAN STILL HEAR IT!', r5: 'STOP!'
        },
        groups: {
          idle: ['yeah', 'okay', 'cool', 'nice', 'tired', 'fine', 'dunno', 'probably', 'guess', 'anybody', 'whatever', 'metal'],
          axe: ['okay', 'okay', 'yeah'], milk: ['goodmilk', 'anybody'], counter: ['unnecessary', 'fine'], hurt: ['annoying', 'whatever', 'stopchew'], ko: ['whatever', 'tired', 'dunno'],
          hi: ['serious', 'please', 'gettingannoying', 'notdoing', 'chewelse'], rage: ['r1', 'r2', 'r3', 'r4', 'r5']
        }
      },
      celebrate: { frames: 150 }
    },

    hudMeter: {
      label: 'IRRITATION', key: 'irr', max: 100, icon: 'face', color: '#aab2b9', empowerAt: 75,
      levels: [{ at: 0, name: 'Completely Unbothered' }, { at: 25, name: 'Mildly Annoyed' }, { at: 50, name: 'Getting Irritated' }, { at: 75, name: 'Internally Screaming' }],
      alt: { when: 'rage', key: 'xfPct', label: 'MISOPHONIA', color: '#e0313a' }                          // a separate transformation duration indicator while transformed
    },

    /* THE TRANSFORMED FORM (applied by Misophonia through f.form = 'rage'): complete replacements for stats, moves and ability slots, and a larger body. Provisional numbers. */
    forms: {
      rage: {
        ratings: { speed: 9, power: 10, attackSpeed: 7, defense: 10, range: 9, recovery: 9, crowdControl: 10 },
        stats: Object.assign({}, NEON.stats, {
          speed: +(SP * 1.2).toFixed(4), accel: { ground: .085, decel: .1, sprint: .04, air: .045, airDecel: .01 },
          jumpVelocity: +(NEON.stats.jumpVelocity * 1.22).toFixed(4), doubleJumpVelocity: +(NEON.stats.doubleJumpVelocity * 1.15).toFixed(4), gravityScale: 1,
          weight: +(NEON.stats.weight * 1.5).toFixed(3), reach: 1.28, knockbackResistance: .3
        }),
        body: { scale: 2.5, radius: 1.25, height: 4.4 },                                               // collision / hit-reach body (bodyR); validated on transformation (sim.safeSpot)
        moves: rageMoves,
        ranged: null,
        /* Rage Clap: a directional shockwave, a short cooldown */
        special: {
          ability: 'rage_clap', label: 'clap', cooldown: 150, animation: 'rclap', windup: 12, fireAt: 12, recovery: 18, dist: 2.4,
          hit: { radius: 3.8, vertical: 2.6, damage: 8.2, knockback: { base: .4, scale: .0056 }, lift: { base: .1, scale: .0010 }, stun: 24, strength: 'heavy', fx: 'grey_clap', hitstop: 5, shield: sh(9, .08), shake: { amount: .5, scope: 'involved', onShield: true } },
          audio: { cast: 'grey_clap', hit: null }
        },
        /* Fire Truck Throw: ONCE per transformation; a marked landing area */
        special2: {
          ability: 'fire_truck_throw', label: 'truck', cooldown: 60, animation: 'rtruck', windup: 34, fireAt: 34, recovery: 28, once: true, minDist: 4, maxDist: 10, flight: 40, gravity: .012, warn: 40,
          hit: { radius: 5.4, vertical: 3.6, damage: 16, knockback: { base: .42, scale: .0058 }, lift: { base: .3, scale: .0030 }, stun: 36, strength: 'ultimate', fx: 'grey_truck', hitstop: 6, shield: sh(20, .1, 90), shake: { amount: .8, scope: 'involved', onShield: true } },
          audio: { cast: 'grey_truck', hit: null }
        },
        /* Rage Leap: a huge leap, once per airtime, a shockwave on landing */
        splash: {
          ability: 'rage_leap', label: 'leap', animation: 'rleap', recovery: true, cooldown: 200, animFrames: 0, landingLag: 6, windup: 10, speed: .36, frames: 26, up: .46, inv: 6, lock: 24,
          land: { radius: 4.2, vertical: 2.4, damage: 7.5, knockback: { base: .3, scale: .005 }, lift: { base: .2, scale: .002 }, stun: 22, strength: 'heavy', fx: 'grey_leap', hitstop: 4, shield: sh(8, .07), shake: { amount: .5, scope: 'involved', onShield: true } },
          audio: { cast: 'grey_leap', hit: null }
        },
        /* Enough: a brace with extra resistance; struck in the window he roars and pushes everyone away */
        shield: Object.assign({}, NEON.shield, {
          tapMove: { tap: 10, ability: 'enough', cooldown: 240, window: 34, perfect: 34, fizzleRecovery: 14, armorDmg: .5, irr: { heavy: 0, block: 0, counter: 0 },
            counter: { radius: 5.0, vertical: 3.0, damage: 6.0, knockback: { base: .5, scale: .0062 }, lift: { base: .1, scale: .0010 }, stun: 24, strength: 'heavy', fx: 'grey_roar', hitstop: 5, shield: sh(8, .1), shake: { amount: .6, scope: 'involved', onShield: true } } }
        })
      }
    },

    /* F: Misophonia. Cutscene (NPCs chew beside his ears, "Can you stop?", twitch, clench, "Seriously.", silence, metal, the transformation) -> ~8.3 s of FULL CONTROL as the rage form
       (+ its own kit) -> the "Final Straw" (one more crunch, a pause, glowing eyes) -> a WARNED leap and The Last Crunch slam -> he shrinks, drinks milk, "I'm tired." */
    ultimate: {
      ability: 'misophonia', name: 'Misophonia', meterMax: 100, chargeMult: 1.2, knockbackBoost: false, armor: .6,
      line: 'Can you stop?',
      music: { beat: 20, bpm: 180, startAt: 228 },
      cutscene: {
        frames: 246, title: 'GREY LLAMA', accent: '#b8c0c8', lights: true, lightsFrom: 150, lightsTheme: 'grey',
        dialogue: 'CAN YOU STOP?', typeStart: 78, typeFrames: 24,
        animation: 'misophonia', fadeAt: 6, npcsAt: 16, npcEvery: 5, npcCount: 8, line1At: 78, twitchAt: 108, clenchAt: 128, loudAt: 150, line2At: 172, silenceAt: 198, transformAt: 228,
        camera: { startDist: 6.4, endDist: 4.4, lateral: .3, height: 1.7, zoomFrames: 240, fovFrom: 56, fovTo: 44 }
      },
      rage: {
        frames: 500, phases: [0, 70], res: 0, flee: 70, grow: 14, atk: .35,                            // `atk` is the +35% attack power (provisional)
        shock: { radius: 6.5, vertical: 3.0, damage: 6.5, knockback: { base: .34, scale: .0050 }, lift: { base: .12, scale: .0012 }, stun: 22, strength: 'heavy', fx: 'grey_transform', hitstop: 4, shield: sh(8, .08), shake: { amount: .8, scope: 'global' } },
        vocal: { every: [150, 260] },
        budget: 8
      },
      finale: {
        total: 150, strawAt: 0, pauseAt: 12, glowAt: 36, crunchAt: 56, warnAt: 56, leapAt: 74, hang: 9, peak: 10, radius: 7.0, vertical: 3.4, damage: 17, knockback: { base: .46, scale: .0058 }, lift: { base: .34, scale: .0030 }, stun: 38, shake: 1.1,
        endIrr: 20, shrink: 70, after: { milkAt: 18, lineAt: 66, musicOutAt: 24, done: 100 }
      },
      audio: { cast: null, dialogue: 'grey_ult', music: 'grey_ult' }
    },

    taunt: { frames: 130, animation: 'grey_taunt' },
    personality: { sleepAfter: 0 },
    ai: 'grey'
  });

})();
