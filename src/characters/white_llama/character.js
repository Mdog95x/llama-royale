/* ==== characters/white_llama/character.js — White Llama (PURE data) ====
   A filthy, technology-rejecting triple-IPA enthusiast with a personal vendetta against glass tables. A destructive HEAVYWEIGHT BRUISER.
   Signature beverage: triple IPAs.  Weapons: glass tables (and other furniture), beer cans, bare hands (his infamous "Poopy Fingers").  NO modern technology anywhere in his kit.
   Ratings (1..10): speed 7, attack power 9, attack speed 6, defense 9, range 6, recovery 7, crowd control 9, unpredictability 8, difficulty 5.
   Relative to Neon Llama: speed 103% (about 97% of the roster average: competitive mobility despite the heavyweight style), weight 122%, knockback resistance +12%.
   DESIGN RULES
   * Heavy attacks are balanced by WINDUP, RECOVERY and COOLDOWNS, never by slow movement. Table Rage never changes movement or controls.
   * TABLE RAGE (0..100) is built by combat frustration and destruction (taking damage, landing heavy hits, smashing furniture, drinking IPAs, blocking
     big hits) and is spent by EMPOWERED furniture attacks (Table Smasher / Furniture Throw / Table Tackle) at 75+. It resets when he loses a life.
   * Hygiene effects are cartoonish (brown puffs, buzzing flies, a stink bubble), never graphic. "Disgusted" is a small, temporary, NON-STACKING
     attack-power reduction (sim.applyDisgust); he and other White Llamas are immune to it.
   * Furniture is a pooled, non-solid prop: it can never trap or block anyone.
   Every number the meter and abilities use is in this file. */
(function () {
  const LR = globalThis.LR;
  const NEON = LR.characters.get('neon_llama');
  const WHITE = 0xe8e4dc;
  const arc = { shape: 'arc', vertical: 1.8, facingDot: .15, close: .7 };
  const sh = (damage, push, breakStun) => ({ damage, push, breakStun: breakStun || 75, meterGain: 0 });
  LR.defineCharacter({
    id: 'white_llama',
    name: 'White Llama',
    title: 'The Triple IPA Meltdown',
    description: 'A filthy, technology-rejecting triple IPA enthusiast with a personal vendetta against glass tables. His infamous Poopy Fingers are disgusting enough, but when the tables start breaking, nobody is safe.',
    archetype: 'Destructive heavyweight bruiser',
    color: WHITE,
    accent: 0x8a5a2a,
    portrait: { src: null, accent: '#e8e4dc' },
    body: { heightIn: 72, weightLb: 245 },
    tips: [
      'Click x3: Poopy Fingers. A finger poke, an open-handed slap, then a two-handed shove that launches. Short and close: step in.',
      'Hold click: Table Smasher. A long, readable windup, then a table is smashed and a shockwave launches everyone nearby. Big Rage generator; wide open if it whiffs.',
      'Table Rage builds when you take damage, land heavies, smash furniture, drink IPAs and block big hits. 25 Getting Pissed (+5% power), 50 Table Threat (+10% power, +5% knockback resistance), 75 Furniture Apocalypse (+15% power, +10% resistance, and furniture attacks are EMPOWERED).',
      'G Triple IPA: +25 Rage, extra knockback resistance, and the empty can is thrown. Strong hits interrupt the chug.',
      'Q Poopy Finger Flick: a short-to-medium ranged glob. A hit makes them Disgusted: a small, temporary power reduction (it cannot be stacked).',
      'V Furniture Throw: a random chair, table, stool, bench or nightstand, each with its own flight path. E Table Tackle: charge forward behind a table; also a recovery in the air.',
      'Tap shield: Don’t Touch Me. Hit in the window and he grabs and throws you; otherwise he looks at his hands and shrugs.',
      'F The Triple IPA Meltdown: chug, crush, smash. Furniture rains in; smash it with heavy attacks. Then the Hand of Filth: watch the warning ring and run.'
    ],
    combat: { sound: 'smash', charge: { max: LR.ms(1800), kb: [[0, 1], [.33, 1.45], [.66, 1.95], [1, 2.5]], damageBonus: .6 } },   // Triple IPA Rage: a longer charge, a huge ceiling
    profile: {
      weapon: 'Glass tables + Poopy Fingers',
      strengths: ['Some of the highest raw melee damage', 'Heavy and hard to launch', 'Disgusted weakens opponents'],
      weaknesses: ['Slow', 'Long recovery on whiffs', 'Limited ranged game'],
      stats: { melee: 10, ranged: 4, speed: 4, knockback: 10, durability: 8 },
      moves: [
        { cat: 'melee', name: 'Poopy Fingers', input: 'attack', text: 'Poke, slap, two-handed shove launcher. Hits can leave foes Disgusted (weaker attacks).' },
        { cat: 'charged', name: 'Table Breaker (Triple IPA Rage)', input: 'heavy', text: 'Charged two-fisted glass-table smash: a 1.8 s charge, up to 2.5x knockback.' },
        { cat: 'ranged', name: 'IPA Toss', input: 'special', text: 'Triple IPA: chug for Rage and toughness, then throw the heavy can.' },
        { cat: 'ranged', name: 'Furniture Throw', input: 'special2', text: 'A random piece of furniture, thrown.' },
        { cat: 'ranged', name: 'Poopy Finger Flick', input: 'ranged', text: 'Short-range glop that Disgusts.' },
        { cat: 'special', name: 'Table Tackle', input: 'splash', text: 'Charges behind a table; air recovery.' },
        { cat: 'special', name: 'Don\u2019t Touch Me', input: 'shield', text: 'Tap shield: a counter-grab.' }
      ]
    },
    ratings: { speed: 7, power: 9, attackSpeed: 6, defense: 9, range: 6, recovery: 7, crowdControl: 9, unpredictability: 8, difficulty: 5 },
    abilityText: [
      { name: 'Poopy Fingers (click)', text: 'A three-hit combo: a disgusting finger poke, an open-handed slap, then a powerful two-handed shove that launches. Hits leave cartoon brown puffs and the occasional fly. Also running and airborne attacks.' },
      { name: 'Table Smasher (hold)', text: 'He summons a glass table, raises both fists and smashes it to pieces: a ground shockwave that launches nearby opponents and sends shattered glass flying. Generates Table Rage and gets stronger with it. Readable windup, and a long recovery if it hits nothing.' },
      { name: 'Triple IPA (G)', text: 'Pulls out an oversized triple IPA, cracks it open and chugs it. About +25 Table Rage, temporary knockback resistance, and the empty can is thrown. Interruptible by strong attacks. He sometimes inspects the can and nods.' },
      { name: 'Poopy Finger Flick (Q)', text: 'Flicks disgusting cartoon brown glops from his fingers: a dodgeable short-to-medium range projectile with moderate damage. A hit applies Disgusted: a small temporary attack-power reduction that cannot stack.' },
      { name: 'Furniture Throw (V)', text: 'Pulls a random piece of furniture out of nowhere and throws it: a chair, glass coffee table, glass dining table, bar stool, bench or nightstand. Each flies differently; all break apart on impact. Empowered at 75+ Rage.' },
      { name: 'Table Tackle (E)', text: 'Grabs a table and charges behind it: rapid movement, damage and knockback in his path, light frontal protection, and the table breaks at the end. Usable in midair as a recovery. Leaves him open if it misses.' },
      { name: 'Don’t Touch Me (tap shield)', text: 'He raises his hands. If an opponent attacks in the window he grabs them with his Poopy Fingers and throws them away (and they are Disgusted). If nobody does, he looks at his hands and shrugs.' },
      { name: 'Questionable Hygiene (passive)', text: 'He leaks cartoon dirt and attracts flies. Opponents who stay too close for too long become Disgusted: they should reposition. It never immobilises anyone and never does passive damage. He is immune to his own hygiene.' }
    ],
    ultimateText: 'He pulls out an enormous triple IPA, chugs it, crushes the can and hits maximum Table Rage. A huge dining table appears: he smashes it, the arena shakes, and furniture starts appearing everywhere. You keep full control: heavy attacks smash nearby furniture into expanding shockwaves. In the last phase his fingers glow brown and white, flies swarm, and a reinforced table appears for the Hand of Filth: a warned, enormous two-handed slam. Run. Then he wipes his hands on his shirt and opens another beer.',

    appearance: {
      model: 'humanoid', scale: 1.06, widthMul: 1.22,
      hair: 0x4a3f2c, beard: true, tattoo: false, faceTexture: null, glow: null, props: [],
      held: null, shieldColor: WHITE
    },

    stats: {
      speed: +(NEON.stats.speed * .94).toFixed(4),                                          // roster overhaul: slow and reckless
      accel: { ground: .075, decel: .09, sprint: .04, air: .026, airDecel: .005 },            // responsive, with good air control
      jumpVelocity: .26, doubleJumpVelocity: .26,
      weight: +(NEON.stats.weight * 1.22).toFixed(3),
      reach: 1.0, knockbackResistance: .12
    },

    /* tap shield = Don't Touch Me (the generic `tapMove` hook); hold shield = a normal (sturdy) shield */
    shield: Object.assign({}, NEON.shield, {
      max: +(NEON.shield.max * 1.12).toFixed(1),
      tapMove: { tap: 10, ability: 'dont_touch_me', cooldown: 210, window: 20, fizzleRecovery: 14, guard: 12, range: 3.6,
        hit: { damage: 9.5, knockback: { base: .3, scale: .0046 }, lift: { base: .3, scale: .003 }, stun: 28, strength: 'throw', fx: 'dtm', shake: { amount: .45, scope: 'involved', onShield: false }, shield: sh(10, .05) },
        disgust: { frames: 200, atk: .1, immune: 180 } }
    }),

    /* LEFT CLICK x3: Poopy Fingers. HOLD: Table Smasher. Slower than Green / Neon (attack speed 6); the light hits are chip-style so he cannot stun-lock. */
    moves: LR.moveset.standard({
      damage: 6.2,
      override: {
        combo: [
          { id: 'poopy_poke', animation: 'wp1', windup: 5, active: 2, recovery: 9, chainFrom: 7, advance: { speed: .05, frames: 3 },
            hit: Object.assign({ damage: 3.3, range: 2.1, knockback: { base: .04, scale: .0014 }, lift: { base: .04, scale: 0 }, stun: 12, strength: 'light', shake: .1, fx: 'white_1' }, arc) },
          { id: 'open_slap', animation: 'wp2', windup: 7, active: 3, recovery: 12, chainFrom: 9, advance: { speed: .06, frames: 4 },
            hit: Object.assign({ damage: 5.0, range: 2.25, knockback: { base: .09, scale: .0024 }, lift: { base: .06, scale: .0006 }, stun: 15, strength: 'medium', shake: .22, fx: 'white_2' }, arc) },
          { id: 'two_hand_shove', animation: 'wp3', windup: 11, active: 4, recovery: 24, advance: { speed: .07, frames: 5 },
            hit: Object.assign({ damage: 9.6, range: 2.35, knockback: { base: .26, scale: .0042 }, lift: { base: .22, scale: .0024 }, stun: 24, strength: 'finisher', shake: .55, fx: 'white_3' }, arc) }
        ],
        heavy: {
          id: 'table_smasher', animation: 'smash', windup: 34, active: 4, recovery: 26, missRecovery: 22, advance: null, armorRank: 1, armorDmg: .85,
          fire: { ability: 'table_smasher', at: [35] },
          hit: { damage: 14.5, shape: 'sphere', range: 3.1, vertical: 2.3, facingDot: -1, close: 0, knockback: { base: .28, scale: .0044 }, lift: { base: .28, scale: .003 }, stun: 26, strength: 'heavy', shake: .65, fx: 'table_smash' }
        },
        run: { id: 'shoulder_charge', animation: 'run_attack', windup: 5, active: 6, recovery: 20, cooldown: 55, advance: { speed: .27, frames: 10 },
          hit: Object.assign({ damage: 6.4, range: 2.3, knockback: { base: .16, scale: .0034 }, lift: { base: .14, scale: .0016 }, stun: 18, strength: 'medium', shake: .3, fx: 'white_2' }, arc) },
        air: { id: 'air_slap', animation: 'air_attack', windup: 4, active: 6, recovery: 12, cooldown: 20, landingLag: 8, advance: null,
          hit: { damage: 5.4, shape: 'sphere', range: 2.2, vertical: 1.8, facingDot: -1, close: 0, knockback: { base: .12, scale: .003 }, lift: { base: .06, scale: .0012 }, stun: 15, strength: 'medium', shake: .2, fx: 'white_2' } },
        dodge: { duration: 12, recovery: 8, cooldown: 30, speed: .34 },                              // a quick shoulder roll
        airDodge: { duration: 13, recovery: 6, hover: 6, speed: .28 }
      }
    }),

    /* Q: Poopy Finger Flick. A dodgeable glob; a hit applies Disgusted (see passive.disgust). */
    ranged: {
      ability: 'finger_flick', label: 'flick', cooldown: 150, animation: 'flick', windup: 9, fireAt: 9, recovery: 14,
      glob: { speed: .46, life: 30, radius: .55, gravity: .0014, vy: .006,
        hit: { damage: 4.6, knockback: { base: .08, scale: .0018 }, lift: { base: .04, scale: 0 }, stun: 14, strength: 'projectile', fx: 'flick',
          shield: sh(5, .02), shake: { amount: .06, scope: 'involved', onShield: false } } },
      disgust: { frames: 210, atk: .12, immune: 150 },
      audio: { cast: 'white_flick', hit: null }
    },

    /* G: Triple IPA. Chug (punishable), +25 Table Rage, extra knockback resistance, the empty can is thrown. */
    special: {
      ability: 'triple_ipa', label: 'IPA', cooldown: 480, animation: 'ipa', windup: 36, fireAt: 33, recovery: 14, armorRank: 1, armorDmg: .8,
      rage: 25, buffFrames: 300, res: .18, inspectChance: .4,
      can: { speed: .52, life: 40, radius: .55, gravity: .006, vy: .02,
        hit: { damage: 2.8, knockback: { base: .06, scale: .0016 }, lift: { base: .05, scale: 0 }, stun: 11, strength: 'projectile', fx: 'can', shield: sh(3, .02), shake: { amount: .05, scope: 'involved', onShield: false } } },
      audio: { cast: 'white_ipa', hit: null }
    },

    /* V: Furniture Throw. A random piece (never the same twice in a row); every piece has its own flight, similar overall strength. */
    special2: {
      ability: 'furniture_throw', label: 'throw', cooldown: 270, animation: 'throw', windup: 18, fireAt: 17, recovery: 20, empowerCost: 25, empowerDmg: .35,
      pieces: {
        chair:        { speed: .50, vy: .030, gravity: .0040, radius: .55, boom: 1.9, damage: 6.6, spin: 6 },
        coffee_table: { speed: .62, vy: .000, gravity: .0012, radius: .75, boom: 2.1, damage: 6.4, spin: 0 },
        dining_table: { speed: .36, vy: .090, gravity: .0060, radius: 1.00, boom: 2.5, damage: 7.6, spin: 2 },
        bar_stool:    { speed: .60, vy: .014, gravity: .0030, radius: .45, boom: 1.7, damage: 5.8, spin: 14 },
        bench:        { speed: .46, vy: .035, gravity: .0045, radius: 1.35, boom: 2.3, damage: 6.2, spin: 1 },
        nightstand:   { speed: .30, vy: .120, gravity: .0080, radius: .60, boom: 2.0, damage: 7.2, spin: 3 }
      },
      boom: { vertical: 2.2, knockback: { base: .2, scale: .0036 }, lift: { base: .16, scale: .0018 }, stun: 20, strength: 'medium', fx: 'furn', hitstop: 3,
        shield: sh(9, .05), shake: { amount: .25, scope: 'involved', onShield: false } },
      audio: { cast: 'white_throw', hit: null }
    },

    /* E: Table Tackle. A rapid charge behind a table (light frontal armour), usable once per airtime as a recovery; open if it misses. */
    splash: {
      ability: 'table_tackle', label: 'tackle', animation: 'tackle', recovery: true, cooldown: 240, animFrames: 0, landingLag: 7, steer: .045, inv: 0, armorRank: 2, armorDmg: .65, empowerCost: 20, empowerDmg: .35,
      ground: { windup: 8, active: 17, recovery: 14, speed: .34, missRecovery: 24 },
      air: { windup: 6, active: 19, recovery: 10, speed: .34, floatVy: .010, up: .16, missRecovery: 14 },
      hit: Object.assign({ damage: 8.6, range: 2.5, knockback: { base: .24, scale: .0038 }, lift: { base: .16, scale: .002 }, stun: 22, strength: 'heavy', shake: .45, fx: 'tackle' }, arc),
      audio: { cast: 'white_tackle', hit: null }
    },

    /* PASSIVE: Questionable Hygiene (+ the Table Rage Meter, the dirty cosmetics, the voice) */
    passive: {
      ability: 'questionable_hygiene',
      rage: {
        max: 100, start: 0, empowerAt: 75,
        gain: { hurtBase: 1.0, hurtDmg: .3, heavy: 4, finisher: 3, smash: 8, block: 6, drink: 25 },
        cost: { smash: 30, throw: 25, tackle: 20 },
        decay: { after: 420, perSecond: .8 }                                    // slowly cools off when nothing is happening
      },
      levels: [
        { at: 0, name: 'Relatively Calm', dmg: 0, res: 0 },
        { at: 25, name: 'Getting Pissed', dmg: .05, res: 0 },
        { at: 50, name: 'Table Threat', dmg: .10, res: .05 },
        { at: 75, name: 'Furniture Apocalypse', dmg: .15, res: .10 }
      ],
      smash: { empowerDmg: .3, empowerKb: .25, radiusMult: 1.0 },              // an empowered Table Smasher
      hygiene: { radius: 2.6, vertical: 2.0, frames: 150, cooldown: 360, disgust: { frames: 150, atk: .08, immune: 240 }, puffEvery: 40, flyEvery: 110 },
      voice: {
        cd: [330, 660], rageCd: [240, 420], rageFrom: 62,
        lines: {
          ipa: "That's a triple IPA.", another: 'Get me another beer.', smashthis: "I'm gonna smash this fucking table!", poopy: 'POOPY FINGERS!',
          tech: "I don't need technology.", whatthe: 'What the hell is that?', dontknow: "I don't know how to use that shit.", hadit: 'That table had it coming.',
          dontbeer: "Don't touch my beer.", myhands: 'My hands are fine.', disgusting: "That's disgusting.", wheretable: "WHERE'S THE TABLE?!",
          notstrong: "That's not strong enough.", breakmore: "I'll break another one!"
        },
        groups: {
          idle: ['tech', 'whatthe', 'dontknow', 'myhands', 'ipa'], combo: ['poopy', 'myhands'], heavy: ['smashthis', 'breakmore'], after: ['hadit', 'breakmore', 'notstrong'],
          ipa: ['ipa', 'another', 'dontbeer'], rage: ['wheretable', 'smashthis', 'notstrong', 'breakmore'], ko: ['hadit', 'disgusting'], flick: ['poopy'], counter: ['myhands', 'disgusting'],
          hurt: ['notstrong', 'dontbeer']
        }
      },
      celebrate: { idleAfter: [330, 700], idleFrames: [90, 160], celebrate: 150 }
    },

    hudMeter: {
      label: 'TABLE RAGE', key: 'rage', max: 100, icon: 'table', color: '#e8e4dc', empowerAt: 75,
      levels: [{ at: 0, name: 'Relatively Calm' }, { at: 25, name: 'Getting Pissed' }, { at: 50, name: 'Table Threat' }, { at: 75, name: 'Furniture Apocalypse' }]
    },

    /* F: The Triple IPA Meltdown. Short cutscene (chug, crush, smash) then ~8 s of full control and a warned finale. */
    ultimate: {
      ability: 'ipa_meltdown', name: 'The Triple IPA Meltdown', meterMax: 100, chargeMult: 1.25, knockbackBoost: false,
      line: "I'M GONNA SMASH THIS FUCKING TABLE!",
      cutscene: {
        frames: 200, title: 'WHITE LLAMA', accent: '#e8e4dc', lights: true, lightsFrom: 70, lightsTheme: 'white',
        dialogue: "I'M GONNA SMASH THIS FUCKING TABLE!", typeStart: 150, typeFrames: 34,
        animation: 'ipa_meltdown', beerAt: 8, chugEnd: 82, crushAt: 90, rageMaxAt: 96, tableAt: 118, raiseAt: 150, smashAt: 192,
        camera: { startDist: 5.6, endDist: 4.6, lateral: .5, height: 1.6, zoomFrames: 190, fovFrom: 58, fovTo: 46 }
      },
      meltdown: {
        control: 450,                                         // frames of full control (7.5 s) before the finale
        phases: [0, 150, 300],                                // Triple IPA Rage / Furniture Destruction / Poopy Finger Overload (frames into the control time)
        buff: { dmg: .10, res: .30 },                         // on top of the maxed Rage level
        furniture: { first: 3, every: [52, 36, 26], max: 9, life: 330, drop: 26, ring: [3, 11], edge: 3, kinds: ['chair', 'coffee_table', 'dining_table', 'bar_stool', 'bench', 'nightstand'] },
        initial: { radius: 6.2, vertical: 2.6, damage: 7.5, knockback: { base: .3, scale: .0046 }, lift: { base: .26, scale: .0028 }, stun: 26, strength: 'splash', fx: 'furn_wave', hitstop: 4,
          shield: sh(12, .06), shake: { amount: .6, scope: 'involved', onShield: true } },
        smash: { reach: 4.8,                                  // a heavy attack smashes every summoned piece within this distance of him
          radius: [2.9, 3.4, 4.0], vertical: 2.2, damage: 5.4, knockback: { base: .24, scale: .0038 }, lift: { base: .2, scale: .0024 }, stun: 18, strength: 'splash', fx: 'furn_wave', hitstop: 3,
          cap: { key: 'wf', max: 5 }, mn: 20, shield: sh(7, .05), shake: { amount: .35, scope: 'involved', onShield: false } },
        overload: { radius: 2.5, damage: 3.4, vertical: 2.0, knockback: { base: .14, scale: .0028 }, lift: { base: .1, scale: .0014 }, stun: 14, strength: 'splash', fx: 'furn_wave', hitstop: 2,
          cap: { key: 'wo', max: 6 }, mn: 30, shield: sh(4, .03), shake: { amount: .2, scope: 'involved', onShield: false } },
        finale: { warn: 66, radius: 7.6, expand: 22, dist: 3.4, damage: 15, knockback: { base: .4, scale: .006 }, lift: { base: .38, scale: .0038 }, stun: 32, strength: 'splash', fx: 'hand_of_filth', hitstop: 6, vertical: 5.5,
          shield: sh(18, .08, 85), shake: { amount: 1.0, scope: 'involved', onShield: true }, recovery: 70, endRage: 14, celebrate: 150 }
      },
      audio: { cast: null, dialogue: 'white_ult', music: null }
    },

    personality: { sleepAfter: 0 },
    taunt: { frames: 130, animation: 'white_taunt' },
    ai: 'white'
  });
})();
