/* ==== characters/white_llama/character.js — White Llama (PURE data) ====
   A filthy, technology-rejecting brute with a personal vendetta against glass tables. A destructive HEAVYWEIGHT BRUISER.
   Weapons: his infamous "Poopy Fingers", a cartoon shotgun he throws in a tantrum, his stink, tables.  NO modern technology and NO drinking anywhere in his kit (owner revision, Nov 29 2026).
   Ratings (1..10): speed 7, attack power 9, attack speed 6, defense 9, range 6, recovery 7, crowd control 9, unpredictability 8, difficulty 5.
   Relative to Neon Llama: speed 103% (about 97% of the roster average: competitive mobility despite the heavyweight style), weight 122%, knockback resistance +12%.
   DESIGN RULES
   * Heavy attacks are balanced by WINDUP, RECOVERY and COOLDOWNS, never by slow movement. Table Rage never changes movement or controls.
   * TABLE RAGE (0..100) is built by combat frustration (taking damage, landing heavy hits, blocking big hits) and powers an EMPOWERED Table Tackle at 75+.
     It resets when he loses a life.
   * STINKY: melee hits stack STINK on a foe (max 3 stacks, 4 s, refreshed): each stack is a small attack-power cut. Bounded and temporary.
   * Hygiene effects are cartoonish (brown puffs, buzzing flies, a stink bubble), never graphic. "Disgusted" is a small, temporary, NON-STACKING
     attack-power reduction (sim.applyDisgust); he and other White Llamas are immune to it.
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
    title: 'The Poopocalypse',
    description: 'A filthy, technology-rejecting brute with a personal vendetta against glass tables. His infamous Poopy Fingers are disgusting enough; get hit by them and the stink sticks to you.',
    archetype: 'Destructive heavyweight bruiser',
    color: WHITE,
    accent: 0x8a5a2a,
    portrait: { src: null, accent: '#e8e4dc' },
    body: { heightIn: 72, weightLb: 245 },
    tips: [
      'Click x3: Poopy Fingers. A finger poke, an open-handed slap, then a two-handed shove that launches. Short and close: step in.',
      'Hold click: Poopy Finger Attack. Charge it for more damage, reach and knockback; a FULL charge is an exaggerated finger jab. Hold + JUMP / SLAM for up / down versions.',
      'Stinky: every melee hit stacks STINK on the target (up to 3, for 4 s): each stack makes their attacks a little weaker.',
      'Q Shotgun Temper Tantrum: he throws a cartoon shotgun at the ground in front of him and it goes off: a short-range spread of pellets. Strongest up close.',
      'G Stink Cloud: a lingering green cloud that damages, slows and stinks up anyone inside. V Poopy Finger Barrage: a flurry of pokes and a big final jab.',
      'E Table Tackle: charge forward behind a table; also a recovery in the air (empowered at 75+ Table Rage).',
      'Tap shield: Don’t Touch Me. Hit in the window and he grabs and throws you; otherwise he looks at his hands and shrugs.',
      'F The Poopocalypse: he grows enormous, his fingers swell, and a huge stink cloud spreads across the arena. Get out of it, then watch the warning ring for the slam.'
    ],
    combat: { sound: 'smash', charge: { max: LR.ms(1800), kb: [[0, 1], [.33, 1.45], [.66, 1.95], [1, 2.5]], damageBonus: .6 } },   // Triple IPA Rage: a longer charge, a huge ceiling
    profile: {
      weapon: 'Poopy Fingers + a thrown cartoon shotgun',
      strengths: ['Some of the highest raw melee damage', 'Heavy and hard to launch', 'Stink stacks weaken opponents'],
      weaknesses: ['Slow', 'Long recovery on whiffs', 'Short-range shotgun only'],
      stats: { melee: 10, ranged: 4, speed: 4, knockback: 10, durability: 8 },
      moves: [
        { cat: 'melee', name: 'Poopy Fingers', input: 'attack', text: 'Poke, slap, two-handed shove launcher. Every hit stacks stink.' },
        { cat: 'charged', name: 'Poopy Finger Attack', input: 'heavy', text: 'A charged finger jab: more damage, reach and knockback; a full charge is a huge, exaggerated jab.' },
        { cat: 'ranged', name: 'Shotgun Temper Tantrum', input: 'ranged', text: 'Throws a cartoon shotgun at the ground; it fires a short-range spread of pellets.' },
        { cat: 'special', name: 'Stink Cloud', input: 'special', text: 'A lingering cloud that damages, slows and stinks up foes inside.' },
        { cat: 'melee', name: 'Poopy Finger Barrage', input: 'special2', text: 'Rapid pokes, then a powerful final jab.' },
        { cat: 'special', name: 'Stinky', input: 'passive', text: 'Melee hits stack stink (max 3, 4 s): each stack weakens their attacks.' },
        { cat: 'special', name: 'Table Tackle', input: 'splash', text: 'Charges behind a table; air recovery.' },
        { cat: 'special', name: 'Don\u2019t Touch Me', input: 'shield', text: 'Tap shield: a counter-grab.' }
      ]
    },
    ratings: { speed: 7, power: 9, attackSpeed: 6, defense: 9, range: 6, recovery: 7, crowdControl: 9, unpredictability: 8, difficulty: 5 },
    abilityText: [
      { name: 'Poopy Fingers (click)', text: 'A three-hit combo: a disgusting finger poke, an open-handed slap, then a powerful two-handed shove that launches. Every hit stacks stink. Also running and airborne attacks.' },
      { name: 'Poopy Finger Attack (hold)', text: 'He winds up one filthy finger and jabs. Charging adds damage, reach and knockback; a full charge is an exaggerated, screen-shaking jab that stacks extra stink. Readable windup, and a long recovery if it misses.' },
      { name: 'Shotgun Temper Tantrum (Q)', text: 'In a fit of rage he hurls a loaded cartoon shotgun at the ground in front of him; it goes off with a muzzle flash and a short-range spread of pellets. Brutal up close, weak at range.' },
      { name: 'Stink Cloud (G)', text: 'A lingering green stink cloud: small damage ticks (capped), a light slow, and stink stacks for anyone who stays inside. One cloud at a time.' },
      { name: 'Poopy Finger Barrage (V)', text: 'A rapid flurry of finger pokes, finished by one powerful jab that launches.' },
      { name: 'Stinky (passive)', text: 'His melee hits stack STINK on opponents: up to 3 stacks for 4 seconds (refreshed by each hit); each stack slightly weakens their attacks. He leaks cartoon dirt and attracts flies; opponents who hug him too long become Disgusted. He is immune to stink.' },
      { name: 'Table Tackle (E)', text: 'Grabs a table and charges behind it: rapid movement, damage and knockback in his path, light frontal protection. Usable in midair as a recovery. Empowered at 75+ Table Rage.' },
      { name: 'Don’t Touch Me (tap shield)', text: 'He raises his hands. If an opponent attacks in the window he grabs them with his Poopy Fingers and throws them away. If nobody does, he looks at his hands and shrugs.' }
    ],
    ultimateText: 'He sniffs a finger, grins, and GROWS to enormous size; his poopy fingers swell to comic proportions. For about seven seconds you control the giant: every attack reaches further and hits harder, and a massive green stink cloud spreads out from him over a large part of the arena, damaging, slowing and stinking up everyone inside. Then he raises one giant finger: a clearly warned POOPY-FINGER SLAM sends a brown and green shockwave through everyone nearby, and he shrinks back to normal.',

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

    /* LEFT CLICK x3: Poopy Fingers. HOLD: Poopy Finger Attack (charged jab). Slower than Green / Neon (attack speed 6); the light hits are chip-style so he cannot stun-lock. */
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
          id: 'poopy_jab', animation: 'wjab', windup: 12, active: 4, recovery: 22, missRecovery: 18, advance: { speed: .1, frames: 6 }, armorRank: 0,
          charge: { rangeBonus: .5 },
          hit: { damage: 11, shape: 'arc', range: 2.6, vertical: 1.8, facingDot: .3, close: .6, knockback: { base: .26, scale: .0046 }, lift: { base: .2, scale: .0022 }, stun: 22, strength: 'heavy', shake: .5, fx: 'poopy_jab', sweet: { tip: true } }
        },
        run: { id: 'shoulder_charge', animation: 'run_attack', windup: 5, active: 6, recovery: 20, cooldown: 55, advance: { speed: .27, frames: 10 },
          hit: Object.assign({ damage: 6.4, range: 2.3, knockback: { base: .16, scale: .0034 }, lift: { base: .14, scale: .0016 }, stun: 18, strength: 'medium', shake: .3, fx: 'white_2' }, arc) },
        air: { id: 'air_slap', animation: 'air_attack', windup: 4, active: 6, recovery: 12, cooldown: 20, landingLag: 8, advance: null,
          hit: { damage: 5.4, shape: 'sphere', range: 2.2, vertical: 1.8, facingDot: -1, close: 0, knockback: { base: .12, scale: .003 }, lift: { base: .06, scale: .0012 }, stun: 15, strength: 'medium', shake: .2, fx: 'white_2' } },
        dodge: { duration: 12, recovery: 8, cooldown: 30, speed: .34 },                              // a quick shoulder roll
        airDodge: { duration: 13, recovery: 6, hover: 6, speed: .28 }
      }
    }),

    /* Q: Shotgun Temper Tantrum — he THROWS a cartoon shotgun at the ground in front of him and it goes off: a short-range spread of pellets from the
       impact point (7 pellets; strongest point-blank, they fade out after ~8 units). */
    ranged: {
      ability: 'volley', id: 'shotgun_tantrum', label: 'shotgun', cooldown: 200, animation: 'wthrow', windup: 16, recovery: 18, kind: 'special',
      startEvent: 'shotgun_throw', fireEvent: 'shotgun_blast', fireAt: [16], perShot: 7, spread: .8, jitter: .08, origin: { forward: 1.7, height: .6, ground: true },
      shot: { visual: 'white_pellet', speed: .62, life: 14, radius: .45, yMin: -.6, yMax: 2.0, gravity: 0, vy: .012, speedJitter: .15,
        hit: { damage: 2.2, knockback: { base: .08, scale: .0016 }, lift: { base: .06, scale: .0006 }, stun: 10, stunCap: 14, strength: 'projectile', fx: 'shotgun',
          shield: sh(2.4, .02), shake: { amount: .08, scope: 'involved', onShield: false } } },
      audio: { cast: null, hit: null }
    },

    /* G: Stink Cloud — a lingering cloud: capped damage ticks, a light slow, and a stink stack per tick (sim.zoneHitHooks.white_stink). */
    special: {
      ability: 'aura_zone', id: 'stink_cloud', label: 'stink', cooldown: 360, animation: 'wstink', windup: 12, fireAt: [12], recovery: 12,
      place: 1.4, radius: 3.4, life: 300, max: 1, every: 30, budget: 9, vertical: 2.4, visual: 'white_stink', placeEvent: 'stink_cloud', onHit: 'white_stink', chip: true,
      slow: { factor: .85, frames: 20 },
      hit: { damage: 1.5, knockback: { base: .02, scale: 0 }, lift: { base: 0, scale: 0 }, stun: 4, strength: 'splash', fx: 'stink' }
    },

    /* V: Poopy Finger Barrage — six quick pokes (an intentional multi-hit), then a powerful final jab (a finisher). */
    special2: {
      ability: 'melee_move', label: 'barrage', cooldown: 220, event: 'finger_barrage', air: false, assist: 2,
      move: LR.moveset.melee({ id: 'finger_barrage', animation: 'wbarrage', windup: 6, active: 26, recovery: 20, advance: { speed: .04, frames: 26 },
        hit: { damage: 1.6, range: 2.4, vertical: 1.8, shape: 'arc', facingDot: .2, close: .6, knockback: { base: .02, scale: .0004 }, lift: { base: .01, scale: 0 }, stun: 9, strength: 'light', shake: .08, fx: 'white_1', multi: { every: 4, max: 6 } },
        finisher: { forward: 1.6, event: 'barrage_jab', hit: { radius: 1.5, vertical: 2.0, damage: 7, knockback: { base: .3, scale: .0048 }, lift: { base: .22, scale: .0024 }, stun: 24, strength: 'heavy', fx: 'poopy_jab', shake: { amount: .4, scope: 'involved', onShield: true } } },
        fire: { ability: 'melee_finisher', at: [33] } })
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
        gain: { hurtBase: 1.0, hurtDmg: .3, heavy: 4, finisher: 3, block: 6 },
        cost: { tackle: 20 },
        decay: { after: 420, perSecond: .8 }                                    // slowly cools off when nothing is happening
      },
      levels: [
        { at: 0, name: 'Relatively Calm', dmg: 0, res: 0 },
        { at: 25, name: 'Getting Pissed', dmg: .05, res: 0 },
        { at: 50, name: 'Table Threat', dmg: .10, res: .05 },
        { at: 75, name: 'Furniture Apocalypse', dmg: .15, res: .10 }
      ],
      stink: { max: 3, frames: 240, atkPer: .04, fx: ['white_1', 'white_2', 'white_3', 'poopy_jab', 'tackle'] },     // STINKY: melee hits stack stink (max 3, 4 s; -4% attack power per stack)
      hygiene: { radius: 2.6, vertical: 2.0, frames: 150, cooldown: 360, disgust: { frames: 150, atk: .08, immune: 240 }, puffEvery: 40, flyEvery: 110 },
      voice: {
        cd: [330, 660], rageCd: [240, 420], rageFrom: 62,
        lines: {
          smashthis: "I'm gonna smash this fucking table!", poopy: 'POOPY FINGERS!',
          tech: "I don't need technology.", whatthe: 'What the hell is that?', dontknow: "I don't know how to use that shit.", hadit: 'That table had it coming.',
          myhands: 'My hands are fine.', disgusting: "That's disgusting.", wheretable: "WHERE'S THE TABLE?!",
          notstrong: "That's not strong enough.", breakmore: "I'll break another one!"
        },
        groups: {
          idle: ['tech', 'whatthe', 'dontknow', 'myhands'], combo: ['poopy', 'myhands'], heavy: ['poopy', 'smashthis'], after: ['hadit', 'breakmore', 'notstrong'],
          rage: ['wheretable', 'smashthis', 'notstrong', 'breakmore'], ko: ['hadit', 'disgusting'], flick: ['poopy'], counter: ['myhands', 'disgusting'],
          hurt: ['notstrong', 'disgusting']
        }
      },
      celebrate: { idleAfter: [330, 700], idleFrames: [90, 160], celebrate: 150 }
    },

    hudMeter: {
      label: 'TABLE RAGE', key: 'rage', max: 100, icon: 'table', color: '#e8e4dc', empowerAt: 75,
      levels: [{ at: 0, name: 'Relatively Calm' }, { at: 25, name: 'Getting Pissed' }, { at: 50, name: 'Table Threat' }, { at: 75, name: 'Furniture Apocalypse' }]
    },

    /* F: The Poopocalypse. Cutscene (sniff, grin, GROW, the fingers swell) then ~7 s of control as a giant inside a spreading stink cloud, then a warned slam. */
    ultimate: {
      ability: 'poopocalypse', name: 'The Poopocalypse', meterMax: 100, chargeMult: 1.25, knockbackBoost: false,
      line: 'POOPY FINGERS!',
      cutscene: {
        frames: 170, title: 'WHITE LLAMA', accent: '#e8e4dc', lights: true, lightsFrom: 60, lightsTheme: 'white',
        dialogue: 'POOPY FINGERS!', typeStart: 132, typeFrames: 26,
        animation: 'poopocalypse', sniffAt: 14, grinAt: 52, growAt: 74, fingersAt: 120,
        camera: { startDist: 5.6, endDist: 7.4, lateral: .5, height: 2.4, zoomFrames: 165, fovFrom: 50, fovTo: 58 }
      },
      poop: {
        giant: 2.3, bodyR: 1.15,                              // cosmetic growth and the collision body while giant
        control: 420, phases: [0, 140, 280],                  // frames of full control (7 s) before the finale; phase changes are cosmetic escalation
        buff: { dmg: .15, res: .3 },                          // on top of the maxed Table Rage level
        cloud: { radius: [4, 9.5], grow: 150, vertical: 3.2, every: 30, budget: 16, slow: { factor: .72, frames: 20 },
          hit: { damage: 2, knockback: { base: .03, scale: 0 }, lift: { base: 0, scale: 0 }, stun: 5, strength: 'splash', fx: 'poop_cloud' } },
        initial: { radius: 5.5, vertical: 3, damage: 7, knockback: { base: .3, scale: .0046 }, lift: { base: .26, scale: .0028 }, stun: 26, strength: 'splash', fx: 'poop_wave', hitstop: 4,
          shield: sh(12, .06), shake: { amount: .6, scope: 'involved', onShield: true } },
        finale: { warn: 60, radius: 7.6, expand: 22, dist: 3.4, damage: 16, knockback: { base: .4, scale: .006 }, lift: { base: .38, scale: .0038 }, stun: 32, strength: 'splash', fx: 'poop_slam', hitstop: 6, vertical: 5.5,
          shield: sh(18, .08, 85), shake: { amount: 1.0, scope: 'involved', onShield: true }, recovery: 70, shrink: 40, endRage: 14, celebrate: 150 }
      },
      audio: { cast: null, dialogue: 'white_ult', music: null }
    },

    /* the GIANT form of the Poopocalypse (sim/util.js forms): longer reach, heavier, tougher, a touch slower */
    forms: {
      giant: { stats: Object.assign({}, NEON.stats, { speed: +(NEON.stats.speed * .9).toFixed(4), accel: { ground: .075, decel: .09, sprint: .04, air: .026, airDecel: .005 }, jumpVelocity: .24, doubleJumpVelocity: .22,
        weight: +(NEON.stats.weight * 1.9).toFixed(3), reach: 1.7, knockbackResistance: .35 }) }
    },

    personality: { sleepAfter: 0 },
    taunt: { frames: 130, animation: 'white_taunt' },
    ai: 'white'
  });
})();
