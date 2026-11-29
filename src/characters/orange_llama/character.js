/* ==== characters/orange_llama/character.js — Orange Llama (PURE data) ====
   Stocky white male with a full brown beard, dark brown hair, orange T-shirt, dark shorts and sneakers. Goofy, laid-back, usually
   a few beers in. An unpredictable medium-heavy brawler: drunken brawling, beer attacks, strength and multiverse summoning.
   (His name is always "Orange Llama"; "Danny" only ever appears in the ultimate's title: "Into the Dannyverse".)
   Ratings (1..10): speed 7, attack power 8, attack speed 7, defense 8, range 7, recovery 7, crowd control 9, unpredictability 10, difficulty 5.
   Relative to Neon Llama (the reference): speed 100%, weight 112% (medium-heavy), melee reach 100%.
   DESIGN RULE: being drunk is cosmetic. Buzz never randomises, reverses or delays an input; the only gameplay effects are the small
   table in `passive.levels` (speed never below 95%). */
(function () {
  const LR = globalThis.LR, ms = LR.ms, U = LR.util;
  const NEON = LR.characters.get('neon_llama');
  const rel = { speed: .9, weight: 1.2, reach: 1.0, shield: 1.0 };            // roster overhaul: slow, the most durable fighter in the game
  const ORANGE = 0xff8a1f;
  const STD = LR.moveset.standard({ damage: 7 });

  /* the shared per-hit numbers of every summoned variant (so none of them can stun-lock or out-damage the others) */
  const VHIT = { immune: 24, maxStun: 15, hitstop: 2, shake: .1 };

  LR.defineCharacter({
    id: 'orange_llama',
    name: 'Orange Llama',
    title: 'Last Call Legend',
    description: 'A beer-powered brawler whose uncontrollable chuckling and unpredictable fighting style conceal an extraordinary ability to summon himself from alternate realities. Nobody knows how many versions of him exist, but they all seem to enjoy a cold one.',
    archetype: 'Unpredictable medium-heavy brawler',
    color: ORANGE,
    accent: 0xffb347,
    portrait: { src: null, accent: '#ff8a1f' },
    body: { heightIn: 69, weightLb: 215 },
    tips: [
      'G Crack a Cold One: +25% Buzz. Light hits will not interrupt the drink, heavy ones will.',
      'More Buzz = more power and knockback resistance. Speed is never lowered by more than 5%.',
      'Hold shield: Liquid Courage. Absorb a hit in the first moments and your next melee strike hits harder (it has a cooldown).',
      'Q Beer Barrage: cans bounce off the floor. Look up/down to angle them. Works in the air.',
      'E Drunken Stumble: a shoulder tackle that is also your recovery in the air (once per airtime).',
      'F Into the Dannyverse: 8-12 Orange Llamas storm the arena. You stay in control the whole time.'
    ],
    combat: { sound: 'fist', charge: { kb: [[0, 1], [.33, 1.45], [.66, 1.9], [1, 2.4]] } },
    profile: {
      weapon: 'Bare knuckles (and a beer mug)',
      strengths: ['Exceptional melee damage', 'The hardest fighter to launch', 'Liquid Courage absorbs a hit and powers up the next'],
      weaknesses: ['Slow', 'Poor ranged game', 'Wide open after a missed Last Call'],
      stats: { melee: 10, ranged: 4, speed: 3, knockback: 10, durability: 10 },
      moves: [
        { cat: 'melee', name: 'Barroom Brawler', input: 'attack', text: 'Left hook, heavy right, spinning backhand launcher.' },
        { cat: 'charged', name: 'Last Call', input: 'heavy', text: 'Charged beer-mug haymaker: up to 2.4x knockback.' },
        { cat: 'ranged', name: 'Beer Barrage', input: 'ranged', text: 'Five cans that bounce across the arena and burst into foam.' },
        { cat: 'special', name: 'Drunken Stumble', input: 'splash', text: 'Lurching, steerable shoulder charge; also a recovery.' },
        { cat: 'special', name: 'Crack a Cold One', input: 'special', text: '+25% Buzz, armoured against light hits.' },
        { cat: 'special', name: 'Liquid Courage', input: 'shield', text: 'Absorb a hit; your next strike hits 35% harder.' },
        { cat: 'special', name: 'The Chuckle', input: 'passive', text: 'Buzz builds with combos and makes him wilder.' }
      ]
    },
    ratings: { speed: 7, power: 8, attackSpeed: 7, defense: 8, range: 7, recovery: 7, crowdControl: 9, unpredictability: 10, difficulty: 5 },
    abilityText: [
      { name: 'Barroom Brawler', text: 'Left hook, heavy right, spinning backhand launcher. Wilder with more Buzz.' },
      { name: 'Last Call', text: 'Hold attack: a giant beer mug smash. Big damage and knockback; wide open on a miss.' },
      { name: 'Crack a Cold One (G)', text: 'Chug a beer for +25% Buzz. Armoured against light hits. At max Buzz: crush the can and throw it.' },
      { name: 'Beer Barrage (Q)', text: 'Five cans from an imaginary cooler. They bounce and burst into foam.' },
      { name: 'Drunken Stumble (E)', text: 'Lurch, then a powerful shoulder tackle. Doubles as a recovery.' },
      { name: 'Liquid Courage (Shield)', text: 'A quick sip and brace: absorb a hit to power up your next strike.' },
      { name: 'The Chuckle (passive)', text: 'Chuckles after hits, dodges and KOs. Combos build Buzz.' }
    ],
    ultimateText: 'Cracks a glowing orange can and tears open a portal: 8-12 alternate-reality Orange Llamas (firefighter, knight, wizard, janitor ...) storm the arena for about 9 seconds.',

    appearance: {
      model: 'humanoid', scale: 1.0, widthMul: 1.16,           // stocky
      hair: 0x3b2414, beard: true, beardColor: 0x4a2c16, tattoo: false, faceTexture: null, glow: null, props: [],
      held: 'beer', shieldColor: 0xffa733
    },

    stats: {
      speed: +(NEON.stats.speed * rel.speed).toFixed(4),
      weight: +(NEON.stats.weight * rel.weight).toFixed(3),
      reach: rel.reach, knockbackResistance: 0
    },

    /* Liquid Courage: the shield button. For `window` frames after raising it, ANY incoming hit is absorbed (35% damage, no flinch,
       no knockback) and arms the next melee strike (+35% damage, `empowerFrames`). It can only be held `maxHold` frames and then
       has a `cooldown`; grabs go through it. */
    shield: {
      max: +(NEON.shield.max * rel.shield).toFixed(1), drain: .5, regen: .24, breakStun: 78, moveMult: .5, maxHold: 40, holdLock: 20, counterStun: 0,
      brace: { window: 26, dmgMult: .35, empowerFrames: 150, empowerDmg: .35, cooldown: 120 }
    },

    /* LEFT CLICK: Barroom Brawler (wild left hook, heavy right, spinning backhand launcher). HOLD: Last Call (beer mug smash). */
    moves: LR.moveset.standard({
      damage: 7,
      combo: [
        { id: 'brawl1', animation: 'brawl1', windup: 4, active: 3, recovery: 11, advance: { speed: .06, frames: 5 },
          hit: { damage: 4.4, fx: 'brawl', strength: 'light', shake: .12 } },
        { id: 'brawl2', animation: 'brawl2', windup: 5, active: 3, recovery: 12, advance: { speed: .07, frames: 5 },
          hit: { damage: 5.6, fx: 'brawl', strength: 'medium', knockback: { base: .07, scale: .0022 }, shake: .22 } },
        { id: 'brawl3', animation: 'brawl3', windup: 9, active: 4, recovery: 24, advance: { speed: .09, frames: 7 },
          hit: { damage: 9.6, knockback: { base: .2, scale: .0036 }, lift: { base: .3, scale: .0024 }, stun: 24, strength: 'finisher', shake: .55, fx: 'brawl3', range: 2.8 } }
      ],
      override: {
        heavy: {
          id: 'last_call', animation: 'last_call', windup: 14, active: 5, recovery: 22, missRecovery: 22, advance: { speed: .08, frames: 6 },
          hit: { damage: 16, knockback: { base: .3, scale: .0052 }, lift: { base: .26, scale: .0026 }, stun: 30, strength: 'heavy', shake: .8, fx: 'mug', range: 2.9 }
        },
        air: { id: 'air_attack', animation: 'brawl_air', windup: 4, active: 8, recovery: 12, hit: { damage: 6.4, range: 2.5, fx: 'brawl' } },
        slam: { id: 'slam', animation: 'slam', shock: { radius: 3.4, fx: 'brawl', damage: 9 } }
      }
    }),

    /* G: Crack a Cold One */
    special: {
      ability: 'crack_a_cold_one', label: 'cold one', cooldown: 380,
      frames: 38, recovery: 10, armorRank: 2, armorDmg: 1,             // light / medium / projectile / splash hits do not interrupt it; heavy+ do
      buzz: 25,
      can: { speed: .16, vy: .06, gravity: .006, hit: { damage: 2.4, knockback: { base: .06, scale: .0012 }, lift: { base: .05, scale: 0 }, stun: 9, meterGain: 0, strength: 'projectile', shield: { damage: 3, push: .03, breakStun: 70, meterGain: 0 }, shake: { amount: .08, scope: 'involved', onShield: false } } },
      crush: { speed: .3, vy: .03, gravity: .0035, hit: { damage: 6.2, knockback: { base: .16, scale: .0028 }, lift: { base: .12, scale: .0016 }, stun: 18, meterGain: 0, strength: 'projectile', shield: { damage: 9, push: .05, breakStun: 70, meterGain: 0 }, shake: { amount: .2, scope: 'involved', onShield: false } } },
      audio: { cast: 'orange_crack', hit: null }
    },

    /* E: Drunken Stumble */
    splash: {
      ability: 'drunken_stumble', label: 'drunken stumble', animation: 'stumble', recovery: true,
      cooldown: 140, animFrames: 0, landingLag: 12, steer: .07,   // steer: radians per frame the tackle can be turned (he stays fully responsive)
      ground: { windup: 9, active: 13, recovery: 20, speed: .285 },
      air: { windup: 5, active: 15, recovery: 12, speed: .28, floatVy: .035 },
      hit: {
        damage: 9, range: 2.8, vertical: 2.1, facingDot: -.1, close: 1.2, shape: 'arc',
        knockback: { base: .22, scale: .004 }, lift: { base: .16, scale: .002 }, stun: 22, strength: 'heavy', shake: .5, fx: 'shoulder'
      },
      audio: { cast: 'orange_stumble', hit: null }
    },

    /* Q: Beer Barrage */
    ranged: {
      ability: 'beer_barrage', label: 'beer barrage', cooldown: 175,
      cans: 5, every: 4, fan: .5, jitter: .08, speed: .3, vy: .075, pitch: .12, gravity: .0068, life: 120,
      bounce: { max: 2, e: .55, keep: .85 }, knockbackPerLevel: .06,
      hit: { damage: 3.2, knockback: { base: .09, scale: .0022 }, lift: { base: .07, scale: .001 }, stun: 12, meterGain: 0, strength: 'projectile',
        shield: { damage: 5, push: .04, breakStun: 70, meterGain: 0 }, shake: { amount: .1, scope: 'involved', onShield: false } },
      audio: { cast: 'orange_throw', hit: null }
    },

    /* PASSIVE: The Chuckle (+ the Buzz Meter) */
    passive: {
      ability: 'the_chuckle', max: 100, crushAt: 99, decay: .02, decayDelay: 360,              // ~1.2 Buzz per second
      comboBuzz: 4, mugBuzz: 5, canBuzz: 1.2,
      drinkRes: .2, braceRes: .12,
      /* level table: `slow` is a fraction of speed (never more than .05), `power` a damage/knockback bonus, `res` knockback resistance */
      levels: [
        { at: 0, name: 'Sober', slow: 0, power: 0, res: 0 },
        { at: 25, name: 'Buzzed', slow: 0, power: .05, res: 0 },
        { at: 50, name: 'Hammered', slow: .02, power: .10, res: .05 },
        { at: 75, name: 'Absolutely Obliterated', slow: .05, power: .15, res: .10 }
      ],
      chuckleCd: [150, 110, 80, 55],                              // frames between chuckles per level
      idleEvery: [[420, 700], [300, 520], [200, 360], [110, 220]]
    },

    hudMeter: { label: 'BUZZ', key: 'buzz', max: 100, levels: [{ at: 0, name: 'Sober' }, { at: 25, name: 'Buzzed' }, { at: 50, name: 'Hammered' }, { at: 75, name: 'Absolutely Obliterated' }] },

    /* F: Into the Dannyverse */
    ultimate: {
      ability: 'into_the_dannyverse', name: 'Into the Dannyverse', meterMax: 100, chargeMult: 1, knockbackBoost: false,
      cutscene: {
        frames: 150, title: 'ORANGE LLAMA', accent: '#ff8a1f', lights: true,
        dialogue: 'Hold my beer...', typeStart: 50, typeFrames: 40,
        animation: 'dannyverse', canAt: 30, crackAt: 70,
        camera: { startDist: 6.4, endDist: 5.0, lateral: .7, height: 1.5, zoomFrames: 70, fovFrom: 60, fovTo: 48 }
      },
      variants: {
        countMin: 8, countMax: 12, budget: 10, dsMin: .85, dsMax: 1.2,         // damage scale = 10 / count (clamped): a bigger crowd is individually softer
        lifeMin: 480, lifeMax: 540,                                           // 7.5 - 9.5 s each
        enterFrames: 26, leaveFrames: 48, leaveSpeed: .24, spawnStart: 24, spawnEvery: 7, openFrames: 36, collapseFrames: 60,
        portalDist: 4.4, portalRadius: 3.6, maxAttackers: 6, hit: VHIT,
        list: [
        { id: 'firefighter', name: 'Firefighter', speed: 0.07, recover: 22,
          atk: { b: 'cone', windup: 26, cd: 150, dur: 36, every: 12, reach: 6.2, radius: 1.7, keep: 4.2, range: 6.5, dmg: 1.5, kb: [0.1, 0.0012], lift: 0.02, stun: 10, fx: 'v_firefighter' } },
        { id: 'construction', name: 'Construction Worker', speed: 0.07, recover: 26,
          atk: { b: 'melee', windup: 34, cd: 140, active: 3, reach: 2.2, radius: 3.1, dmg: 4.4, kb: [0.15, 0.0027], lift: 0.18, stun: 16, fx: 'v_construction' } },
        { id: 'chef', name: 'Chef', speed: 0.08, recover: 20,
          atk: { b: 'proj', windup: 22, cd: 95, keep: 6.5, range: 9.5, speed: 0.3, life: 40, spin: 0.5, size: 0.7, shot: 'pan', dmg: 3.2, kb: [0.1, 0.002], stun: 12, radius: 0, fx: 'v_chef' } },
        { id: 'doctor', name: 'Doctor', speed: 0.09, recover: 26,
          atk: { b: 'charge', windup: 30, cd: 140, dur: 22, speed: 0.2, reach: 3.4, keep: 3.4, range: 4.6, radius: 1.5, dmg: 3.8, kb: [0.13, 0.0024], lift: 0.08, stun: 14, fx: 'v_doctor' } },
        { id: 'cowboy', name: 'Cowboy', speed: 0.08, recover: 20,
          atk: { b: 'pull', windup: 28, cd: 200, active: 8, keep: 7, range: 10, dmg: 1.2, kb: [0.2, 0.0012], lift: 0, stun: 12, radius: 1.6, fx: 'v_cowboy' } },
        { id: 'astronaut', name: 'Astronaut', speed: 0.06, recover: 26,
          atk: { b: 'charge', windup: 22, cd: 130, dur: 60, speed: 0.115, wobble: { f: .22, a: .5 }, reach: 3.5, keep: 3.5, range: 7, radius: 1.4, dmg: 3, kb: [0.12, 0.0022], lift: 0.06, stun: 12, fx: 'v_astronaut' } },
        { id: 'knight', name: 'Medieval Knight', speed: 0.075, recover: 28,
          atk: { b: 'charge', windup: 32, cd: 150, dur: 28, speed: 0.19, reach: 3.6, keep: 3.6, range: 5.4, radius: 1.6, dmg: 4.4, kb: [0.16, 0.0029], lift: 0.12, stun: 16, fx: 'v_knight' } },
        { id: 'businessman', name: 'Businessman', speed: 0.085, recover: 22,
          atk: { b: 'proj', windup: 24, cd: 125, keep: 6, range: 9, count: 2, spread: 0.3, speed: 0.22, life: 46, spin: 0.4, size: 0.7, shot: 'case', dmg: 3, kb: [0.1, 0.002], stun: 12, radius: 0, fx: 'v_businessman' } },
        { id: 'wrestler', name: 'Professional Wrestler', speed: 0.08, recover: 30,
          atk: { b: 'charge', windup: 28, cd: 150, dur: 20, speed: 0.17, reach: 3.2, keep: 3.2, range: 4.4, radius: 1.7, dmg: 4.4, kb: [0.16, 0.0028], lift: 0.1, stun: 16, fx: 'v_wrestler', finish: { radius: 2.5, dmg: 2.4, kb: [.12, .002], lift: .16 } } },
        { id: 'wizard', name: 'Wizard', speed: 0.075, recover: 22,
          atk: { b: 'proj', windup: 26, cd: 130, keep: 7, range: 10, count: 3, spread: 0.55, random: true, speed: 0.2, life: 55, spin: 0.3, size: 0.75, shot: 'magic', dmg: 2.6, kb: [0.09, 0.0018], stun: 12, radius: 0, fx: 'v_wizard' } },
        { id: 'mechanic', name: 'Mechanic', speed: 0.085, recover: 24,
          atk: { b: 'melee', windup: 28, cd: 115, active: 3, reach: 2.1, radius: 1.9, dmg: 4.2, kb: [0.15, 0.0026], lift: 0.1, stun: 15, fx: 'v_mechanic' } },
        { id: 'caveman', name: 'Caveman', speed: 0.085, recover: 28,
          atk: { b: 'charge', windup: 32, cd: 145, dur: 24, speed: 0.17, reach: 3.3, keep: 3.3, range: 4.8, radius: 1.7, dmg: 4.7, kb: [0.17, 0.003], lift: 0.12, stun: 16, fx: 'v_caveman' } },
        { id: 'pirate', name: 'Pirate', speed: 0.08, recover: 24,
          atk: { b: 'proj', windup: 40, cd: 160, keep: 7, range: 11, speed: 0.2, life: 60, gravity: 0.0015, vy: 0.03, spin: 0.2, size: 0.8, shot: 'ball', explode: 2.1, dmg: 4.2, kb: [0.15, 0.0027], lift: 0.12, stun: 15, radius: 2.1, fx: 'v_pirate' },
          atk2: { under: 3.2, b: 'melee', windup: 22, cd: 95, active: 3, reach: 2.1, radius: 1.8, dmg: 3.4, kb: [0.12, 0.0022], lift: 0.06, stun: 13, fx: 'v_pirate' } },
        { id: 'rockstar', name: 'Rockstar', speed: 0.075, recover: 24,
          atk: { b: 'proj', windup: 26, cd: 140, keep: 6, range: 9, speed: 0.16, life: 48, spin: 0, size: 1.4, shot: 'wave', dmg: 3.4, kb: [0.13, 0.0024], lift: 0.08, stun: 14, radius: 0, fx: 'v_rockstar' } },
        { id: 'cyberpunk', name: 'Cyberpunk', speed: 0.11, recover: 16,
          atk: { b: 'proj', windup: 16, cd: 100, keep: 6, range: 10, speed: 0.34, life: 34, spin: 0, size: 0.6, shot: 'energy', dmg: 2.4, kb: [0.09, 0.0016], stun: 11, radius: 0, fx: 'v_cyberpunk' },
          atk2: { under: 3.6, b: 'charge', windup: 16, cd: 110, dur: 12, speed: 0.3, reach: 2.4, radius: 1.3, dmg: 3.2, kb: [0.12, 0.002], lift: 0.05, stun: 13, fx: 'v_cyberpunk' } },
        { id: 'lifeguard', name: 'Lifeguard', speed: 0.09, recover: 24,
          atk: { b: 'charge', windup: 28, cd: 135, dur: 26, speed: 0.18, reach: 3.4, keep: 3.4, range: 5, radius: 1.8, dmg: 3.6, kb: [0.15, 0.0026], lift: 0.08, stun: 14, fx: 'v_lifeguard' } },
        { id: 'mailman', name: 'Mailman', speed: 0.095, recover: 20,
          atk: { b: 'proj', windup: 14, cd: 120, keep: 6, range: 9, burst: { n: 3, every: 6 }, speed: 0.3, life: 36, spin: 0.6, size: 0.55, shot: 'pkg', dmg: 1.8, kb: [0.07, 0.0014], stun: 9, radius: 0, fx: 'v_mailman' } },
        { id: 'farmer', name: 'Farmer', speed: 0.075, recover: 24,
          atk: { b: 'proj', windup: 24, cd: 115, keep: 6, range: 9, speed: 0.19, vy: 0.07, gravity: 0.004, life: 60, spin: 0.35, size: 0.65, shot: 'veg', dmg: 2.8, kb: [0.1, 0.002], stun: 12, radius: 0, fx: 'v_farmer' },
          atk2: { under: 3, b: 'melee', windup: 24, cd: 105, active: 3, reach: 2, radius: 1.8, dmg: 3.8, kb: [0.13, 0.0024], lift: 0.06, stun: 14, fx: 'v_farmer' } },
        { id: 'janitor', name: 'Janitor', speed: 0.07, recover: 22,
          atk: { b: 'slide', windup: 20, cd: 150, dur: 30, speed: 0.22, reach: 5, keep: 5, range: 7, radius: 1.3, puddleEvery: 8, puddle: { radius: 1.6, accel: .15, decel: .06, life: 240, cap: 5 }, dmg: 2.6, kb: [0.1, 0.0018], stun: 12, fx: 'v_janitor' } },
        { id: 'military', name: 'Military', speed: 0.085, recover: 24,
          atk: { b: 'proj', windup: 30, cd: 150, keep: 7, range: 10, speed: 0.26, life: 50, spin: 0.4, size: 0.8, shot: 'conc', explode: 2, dmg: 3.8, kb: [0.15, 0.0027], lift: 0.1, stun: 15, radius: 2, fx: 'v_military' } }
        ]
      },
      audio: { cast: null, dialogue: 'orange_ult', music: null }
    },

    personality: { sleepAfter: 0 },
    taunt: { frames: 150, animation: 'cheers' },
    ai: 'orange'
  });
})();
