/* ==== characters/red_llama/character.js — Red Llama (PURE data) ====
   A tall, lanky sports fanatic in a red jersey, athletic shorts and sneakers. A loud, ridiculous, unpredictable RANGED TRICKSTER:
   yarn projectiles, bouncing turnips, a random sport per Sports Center, an absurd cartoon bumper car and an ultimate that is mostly corn.
   Interests: sports, beer, yarn, turnips, corn, Creed.   Catchphrase: "I'm gonna yarn your turnips!"
   Ratings (1..10): speed 8, attack power 7, attack speed 8, defense 5, range 8, recovery 8, crowd control 8, unpredictability 9, difficulty 6.
   Relative to Neon Llama (the reference): speed 105%, weight 92% (light: more vulnerable to heavy knockback), reach 100%, shield 90%.
   DESIGN RULES
   * The awkwardness is COSMETIC. There are no randomised inputs, no control impairment, no wobbling that changes where he goes.
     "Unpredictable" means the opponent cannot easily predict WHAT he does (which sport, where a bounce lands), never that HE cannot control it.
   * His tall model uses the same hurt-capsule as every other fighter (the sim has one capsule for all), so he is not easier to hit.
   * DUI Express is an absurd fictional cartoon bumper car (it falls apart into cartoon pieces; Red is unharmed). Not a depiction of real impaired driving.
   * The ultimate's corn is cartoon-comedic and not graphic. NOTHING in his kit involves gas, flatulence or other bodily-gas attacks.
   Every number the Yarn Meter and the abilities use is in this file. */
(function () {
  const LR = globalThis.LR;
  const NEON = LR.characters.get('neon_llama');
  const rel = { speed: 1.05, weight: .92, reach: 1.0, shield: .9 };
  const RED = 0xd8262e;

  /* one yarn move: the projectile itself comes from `passive.assault[variant]`; this is only the frame data */
  const yarnMove = (id, animation, windup, active, recovery, variant, extra) => Object.assign({
    id, animation, windup, active, recovery, chainFrom: windup + active + 1, moveMult: .55, advance: null, hit: null, yarn: variant,
    fire: { ability: 'yarn_assault', at: [windup + 1] }
  }, extra || {});

  LR.defineCharacter({
    id: 'red_llama',
    name: 'Red Llama',
    title: 'Higher Than Corn',
    description: 'A lanky sports fanatic armed with an endless supply of yarn, questionable driving skills, and an unhealthy amount of corn. When Creed starts playing, everyone knows something terrible is about to happen.',
    archetype: 'Unpredictable disruption fighter',
    color: RED,
    accent: 0xffd24a,
    portrait: { src: null, accent: '#d8262e' },
    body: { heightIn: 82, weightLb: 158 },
    tips: [
      'Click x3: Yarn Assault. A quick ball, then a bouncing ball, then a spinning ball with real knockback. Aim with the mouse (also in the air).',
      'Hold click: Yarn Your Turnips. A huge yarn ball and a shout. Big damage, big windup: if it misses, you are wide open.',
      'Yarn Meter: fills as you land yarn, finish combos, dodge, land sports attacks and fight. At 25 / 50 / 75 your yarn hits harder; at 75 yarn also slows, and Yarn Your Turnips is empowered (it spends 40).',
      'Q Turnip Toss: four bouncing turnips, the last one is huge. Some are wrapped in yarn.',
      'G Sports Center: a random sport every time (football, basketball, baseball, hockey, soccer). A sports icon appears before the attack: read it.',
      'V Turnip Tangle: a turnip on a string with huge reach; a hit tangles. Sprint + click: Yarn Whip. Hold click + JUMP / SLAM: Turnip Tangle up / a 360 Yarn Whip.',
      'E DUI Express: a cartoon bumper car. You steer it, it just looks ridiculous. Works in the air too, so it is also your recovery.',
      'Hold shield: Yarn Shield. Blocking a close melee hit bursts the yarn and shoves nearby opponents back.',
      'F Higher Than Corn: put Creed on. Then aim the corn. Then take a deep breath.'
    ],
    ratings: { speed: 8, power: 7, attackSpeed: 8, defense: 5, range: 8, recovery: 8, crowdControl: 8, unpredictability: 9, difficulty: 6 },
    abilityText: [
      { name: 'Yarn Assault (click)', text: 'Three yarn throws: a quick ball, a larger bouncing ball, a powerful spinning ball. Aimable, usable in the air, leaves an unravelling trail.' },
      { name: 'Yarn Your Turnips (hold)', text: 'A huge yarn ball and the catchphrase. Big damage and knockback, a brief tangle and slowdown. Dodgeable and interruptible, with a very exaggerated windup.' },
      { name: 'Turnip Toss (Q)', text: 'Four turnips that bounce off surfaces, occasionally wrapped in yarn. The last one is larger and hits harder.' },
      { name: 'Sports Center (G)', text: 'A random sport each use: spiralling football, bouncing basketball, a baseball launched with a bat, a hockey puck slapshot, a powerful soccer kick. A sports icon warns you first.' },
      { name: 'DUI Express (E)', text: 'A miniature cartoon bumper car: fast horizontal travel, moderate collision damage, usable in the air to recover. It falls apart into cartoon pieces at the end. Red is fine.' },
      { name: 'Yarn Shield (hold shield)', text: 'Wraps him in yarn. Reduced damage and knockback; blocking a melee hit makes the yarn burst and shoves nearby opponents. Balanced cooldown.' },
      { name: 'Sports Fanatic (passive)', text: 'Fist pumps after combos, touchdown celebrations after eliminations (which also feed the Yarn Meter), and a constant stream of sports talk. Celebrations never lock his controls.' }
    ],
    ultimateText: 'He stops, hoists an enormous speaker overhead and Creed starts. He chugs an oversized beer, his cheeks inflate, and an impossible amount of corn comes out for about 9 seconds: aim the stream, kernels bounce, giant cobs fly, piles of corn make the floor slippery. Then he looks around, takes one deep breath, and the Cornpocalypse launches everybody. Then he raises another beer.',

    appearance: {
      model: 'humanoid', scale: 1.1, widthMul: .8,
      hair: 0x3a1c10, beard: false, tattoo: false, faceTexture: null, glow: null, props: [],
      held: null, shieldColor: 0xd8262e
    },

    stats: {
      speed: +(NEON.stats.speed * rel.speed).toFixed(4),
      weight: +(NEON.stats.weight * rel.weight).toFixed(3),
      reach: rel.reach, knockbackResistance: -.04
    },

    /* hold shield: Yarn Shield. `lock` is the short re-raise cooldown after lowering it; `wrapFrames` is how long the yarn keeps clinging
       afterwards (knockback resistance); the BURST fires when a melee hit is blocked (cooldown `cooldown`), shoving nearby opponents. */
    shield: Object.assign({}, NEON.shield, {
      max: +(NEON.shield.max * rel.shield * 1.12).toFixed(1),
      yarn: {
        lock: 30, wrapFrames: 36, wrapRes: .35, cooldown: 140, meleeRange: 3.6,
        burst: { radius: 3.3, vertical: 2.4, damage: 1.6, knockback: { base: .2, scale: .0018 }, lift: { base: .1, scale: 0 }, stun: 10, strength: 'light', fx: 'yarn_burst', hitstop: 2,
          shield: { damage: 3, push: .06, breakStun: 70, meterGain: 0 }, shake: { amount: .12, scope: 'involved', onShield: false } },
        gain: 4
      }
    }),

    /* LEFT CLICK x3: Yarn Assault (also running and in the air). HOLD: Yarn Your Turnips. All of them are `fire` moves (no melee hit);
       `moveMult` lets him strafe while throwing. */
    moves: LR.moveset.standard({
      damage: 7,
      override: {
        combo: [
          yarnMove('yarn_quick', 'yarn1', 4, 2, 8, 0),
          yarnMove('yarn_bounce', 'yarn2', 6, 3, 12, 1),
          yarnMove('yarn_spin', 'yarn3', 9, 3, 22, 2, { moveMult: .35 })
        ],
        heavy: {
          id: 'yarn_your_turnips', animation: 'turnips', windup: 34, active: 3, recovery: 22, missRecovery: 14, advance: null, hit: null, moveMult: .3, yarn: 3,
          armorRank: 0, fire: { ability: 'yarn_assault', at: [35] }
        },
        /* running attack: Yarn Whip — a long sweeping lash of yarn that briefly tangles (roster overhaul: his signature melee) */
        run: { id: 'yarn_whip', animation: 'sweep', windup: 5, active: 7, recovery: 18, cooldown: 45, advance: { speed: .22, frames: 9 },
          hit: { damage: 6.5, range: 3.5, vertical: 1.8, facingDot: -.25, close: 1, shape: 'arc', knockback: { base: .12, scale: .0028 }, lift: { base: .1, scale: .0012 }, stun: 18, strength: 'medium', shake: .25, fx: 'yarn', sweet: { tip: true }, slow: { factor: .6, frames: 45 } } },
        air: yarnMove('air_yarn', 'yarn_air', 4, 4, 12, 0, { cooldown: 16, landingLag: 8, moveMult: 0 }),
        /* charged DOWN heavy: a 360-degree Yarn Whip at ankle height; UP heavy: Turnip Tangle swung overhead */
        heavyDown: { id: 'yarn_whip_spin', animation: 'heavy_down', windup: 10, active: 7, recovery: 28,
          hit: { damage: 9, shape: 'sphere', range: 3.6, vertical: .9, knockback: { base: .17, scale: .0032 }, lift: { base: .08, scale: .001 }, angle: 18, stun: 20, strength: 'heavy', shake: .4, fx: 'yarn', slow: { factor: .6, frames: 50 } } },
        heavyUp: { id: 'turnip_tangle_up', animation: 'heavy_up', windup: 9, active: 5, recovery: 26,
          hit: { damage: 10, shape: 'sphere', range: 2.6, vertical: 1, above: 4, knockback: { base: .17, scale: .0034 }, lift: { base: .16, scale: .002 }, angle: 80, stun: 20, strength: 'heavy', shake: .45, fx: 'yarn' } }
      }
    }),

    /* V: Turnip Tangle — an awkward, very long reach: a turnip on a length of yarn, swung overhead. A hit tangles (brief slow). */
    special2: {
      ability: 'melee_move', label: 'turnip tangle', cooldown: 110, event: 'turnip_tangle', air: true,
      move: LR.moveset.melee({ id: 'turnip_tangle', animation: 'overhead', windup: 9, active: 5, recovery: 20, advance: { speed: .05, frames: 5 },
        hit: { damage: 7.5, range: 4.2, vertical: 2, facingDot: .35, close: 1, knockback: { base: .15, scale: .0032 }, lift: { base: .18, scale: .0018 }, stun: 22, strength: 'medium', shake: .35, fx: 'yarn', sweet: { tip: true }, slow: { factor: .55, frames: 55 } } })
    },
    combat: { sound: 'yarn' },
    profile: {
      weapon: 'Endless yarn + turnips',
      strengths: ['Disrupts movement: tangles and slows', 'Long, awkward reach', 'Lots of ranged options'],
      weaknesses: ['Modest direct damage', 'Light-ish: easy to launch', 'Big windups on his heavy'],
      stats: { melee: 6, ranged: 8, speed: 6, knockback: 5, durability: 6 },
      moves: [
        { cat: 'ranged', name: 'Yarn Assault', input: 'attack', text: 'Three aimable yarn balls; the last one spins hard.' },
        { cat: 'charged', name: 'I\u2019m Gonna Yarn Your Turnips', input: 'heavy', text: 'Hold: a huge yarn ball that tangles. Charge UP: Turnip Tangle overhead; DOWN: a 360 Yarn Whip.' },
        { cat: 'melee', name: 'Turnip Tangle', input: 'special2', text: 'A turnip on a string: very long reach, tangles on hit.' },
        { cat: 'melee', name: 'Yarn Whip', input: 'run', text: 'Running attack: a sweeping lash of yarn that tangles.' },
        { cat: 'ranged', name: 'Turnip Toss', input: 'ranged', text: 'Four bouncing turnips; the last is huge.' },
        { cat: 'ranged', name: 'Sports Center', input: 'special', text: 'A random sport each use, telegraphed by an icon.' },
        { cat: 'special', name: 'Reckless Ride (DUI Express)', input: 'splash', text: 'Bumper-car charge; also his recovery.' },
        { cat: 'special', name: 'Yarn Shield', input: 'shield', text: 'Blocking a close hit bursts the yarn outward.' }
      ]
    },

    /* Q: Turnip Toss. Four turnips thrown across `at` frames; the last is bigger. */
    ranged: {
      ability: 'turnip_toss', label: 'turnips', cooldown: 330, animation: 'toss',
      windup: 12, recovery: 16, spacing: 6, count: 4, fan: .13, speed: .36, lob: .17, gravity: .016, radius: .85, bigRadius: 1.35, life: 150,
      bounce: { max: 3, e: .68, keep: .9, ev: 'turnip_bounce', endEv: 'turnip_pop' },
      wrapChance: .25, wrapLevel: 2,                         // yarn-wrapped turnips: 25% (higher at Turnip Territory), a little extra damage and a brief slow
      wrap: { damage: .12, slow: .9, frames: 30 },
      hit: { damage: 3.2, knockback: { base: .08, scale: .0022 }, lift: { base: .1, scale: .0012 }, stun: 12, strength: 'projectile', fx: 'turnip',
        shield: { damage: 3.6, push: .03, breakStun: 70, meterGain: 0 }, shake: { amount: .06, scope: 'involved', onShield: false } },
      big: { damage: 7, knockback: { base: .3, scale: .0048 }, lift: { base: .2, scale: .0024 }, stun: 22, strength: 'medium', fx: 'turnip_big',
        shield: { damage: 8, push: .05, breakStun: 70, meterGain: 0 }, shake: { amount: .2, scope: 'involved', onShield: false } },
      audio: { cast: 'red_turnip', hit: null }
    },

    /* G: Sports Center. One random sport per use (never the same twice running). The sport icon is shown for the whole windup. */
    special: {
      ability: 'sports_center', label: 'sports', cooldown: 300, animation: 'sports', windup: 26, recovery: 18,
      sports: {
        football: { speed: .5, life: 44, radius: .85, spiral: { amp: .9, freq: .34 }, hit: { damage: 8, knockback: { base: .24, scale: .0044 }, lift: { base: .14, scale: .0018 }, stun: 20, strength: 'medium' } },
        basketball: { speed: .36, vy: .2, gravity: .02, life: 110, radius: 1.0, bounce: { max: 3, e: .85, keep: .94, ev: 'ball_bounce', endEv: 'ball_pop' }, hit: { damage: 7.2, knockback: { base: .22, scale: .004 }, lift: { base: .18, scale: .002 }, stun: 18, strength: 'medium' } },
        baseball: { pitchFrames: 14, speed: .82, life: 26, radius: .75, hit: { damage: 9, knockback: { base: .3, scale: .0048 }, lift: { base: .12, scale: .0016 }, stun: 22, strength: 'heavy' } },
        hockey: { speed: .74, life: 32, radius: .85, low: true, hit: { damage: 8, knockback: { base: .26, scale: .0046 }, lift: { base: .1, scale: .0014 }, stun: 20, strength: 'medium' } },
        soccer: { speed: .5, vy: .06, gravity: .012, life: 70, radius: 1.1, bounce: { max: 2, e: .6, keep: .92, ev: 'ball_bounce', endEv: 'ball_pop' }, hit: { damage: 9.4, knockback: { base: .34, scale: .0054 }, lift: { base: .16, scale: .0022 }, stun: 24, strength: 'heavy' } }
      },
      shield: { damage: 8, push: .05, breakStun: 70, meterGain: 0 },
      audio: { cast: 'red_sports', hit: null }
    },

    /* E: DUI Express. A steerable bumper-car dash (also in the air, once per airtime). No random steering. */
    splash: {
      ability: 'dui_express', label: 'dui', animation: 'dui', recovery: true, cooldown: 230, animFrames: 0, landingLag: 8, steer: .075, inv: 0,
      ground: { windup: 8, active: 30, recovery: 16, speed: .3 },
      air: { windup: 6, active: 28, recovery: 14, speed: .28, floatVy: .02 },
      hit: { damage: 7, shape: 'sphere', range: 2.2, vertical: 2.3, facingDot: -1, close: 0, knockback: { base: .26, scale: .0046 }, lift: { base: .14, scale: .002 }, stun: 22, strength: 'medium', shake: .3, fx: 'dui' },
      audio: { cast: 'red_dui', hit: null }
    },

    /* PASSIVE: Sports Fanatic (+ the Yarn Meter, the yarn projectile numbers and the voice) */
    passive: {
      ability: 'sports_fanatic',
      yarn: {
        max: 100, empowerAt: 75, empowerCost: 40,
        gain: { yarnHit: 3, comboEnd: 7, heavy: 10, turnip: 2, turnipBig: 5, sport: 6, dui: 6, burst: 4, dodge: 9, evade: 6, ko: 25, trickle: 1.5, hurt: -4, decay: -1.2 },
        trickleRange: 11, activeWindow: 180, decayAfter: 360
      },
      levels: [
        { at: 0, name: 'Unraveled', yarn: 0, range: 0, slow: 0 },
        { at: 25, name: 'Getting Tangled', yarn: .05, range: 0, slow: 0 },
        { at: 50, name: 'Turnip Territory', yarn: .10, range: .12, slow: 0 },
        { at: 75, name: 'Master of Yarn', yarn: .15, range: .12, slow: 1 }
      ],
      slow: { factor: .88, frames: 40 },                   // Master of Yarn: yarn hits slow briefly
      /* the four yarn projectiles: [quick, bouncing, spinning, huge (heavy)] */
      assault: [
        { speed: .62, life: 26, radius: .8, grav: 0, hit: { damage: 2.8, knockback: { base: .045, scale: .0016 }, lift: { base: .04, scale: 0 }, stun: 10, stunCap: 12, strength: 'projectile', fx: 'yarn_1',
          shield: { damage: 2.6, push: .02, breakStun: 70, meterGain: 0 }, shake: { amount: .05, scope: 'involved', onShield: false } } },
        { speed: .42, life: 64, radius: 1.05, grav: .014, vy: .13, bounce: { max: 2, e: .62, keep: .9, ev: 'yarn_bounce', endEv: 'yarn_pop' }, hit: { damage: 4.2, knockback: { base: .08, scale: .0024 }, lift: { base: .06, scale: .0008 }, stun: 13, strength: 'projectile', fx: 'yarn_2',
          shield: { damage: 4.4, push: .03, breakStun: 70, meterGain: 0 }, shake: { amount: .08, scope: 'involved', onShield: false } } },
        { speed: .5, life: 36, radius: 1.25, grav: 0, hit: { damage: 6.8, knockback: { base: .22, scale: .0044 }, lift: { base: .14, scale: .002 }, stun: 20, strength: 'medium', fx: 'yarn_3',
          shield: { damage: 7.5, push: .05, breakStun: 70, meterGain: 0 }, shake: { amount: .2, scope: 'involved', onShield: false } } },
        { speed: .3, life: 78, radius: 2.0, grav: 0, hit: { damage: 15.5, knockback: { base: .4, scale: .0058 }, lift: { base: .3, scale: .0028 }, stun: 30, strength: 'heavy', fx: 'yarn_big',
          shield: { damage: 17, push: .07, breakStun: 80, meterGain: 0 }, shake: { amount: .5, scope: 'involved', onShield: true } },
          tangle: { factor: .55, frames: 70 }, empowered: { radius: 1.18, damage: .12, tangle: .1, frames: 30 } }
      ],
      spread: .035, assist: { range: 14, cone: .3 }, pitchMul: .3, airPitchMul: .45,
      voice: {
        cd: [260, 520],
        lines: {
          letsgo: "Let's go, baby!", touchdown: "That's a touchdown!", beer: 'Anybody got a beer?', creed: 'Put Creed on!', corntime: "It's corn time!", sportscenter: "That's going on SportsCenter!",
          gotthis: "I've got this!", notwell: "I don't feel so good.", morecorn: "There's more corn!", yarned: 'You just got yarned!', whatgame: 'What a game!', hellplay: 'That was a hell of a play!'
        },
        groups: { combo: ['letsgo', 'yarned', 'hellplay'], ko: ['touchdown', 'whatgame', 'hellplay'], idle: ['beer', 'creed', 'letsgo'], sport: ['sportscenter', 'letsgo'], dui: ['gotthis', 'letsgo'], hurt: ['notwell'], ult: ['corntime'], corn: ['morecorn'], dodge: ['gotthis'], hit: ['yarned'] },
        catchphrase: { id: 'catch', text: "I'm gonna yarn your turnips!", cd: 70 }
      },
      celebrate: { pump: 36, touchdown: 90, ult: 150, idleAfter: [420, 780], idleFrames: [90, 140], hurtAt: 110 }
    },

    hudMeter: {
      label: 'YARN', key: 'yarn', max: 100, icon: 'yarn', color: '#e0313a', empowerAt: 75,
      levels: [{ at: 0, name: 'Unraveled' }, { at: 25, name: 'Getting Tangled' }, { at: 50, name: 'Turnip Territory' }, { at: 75, name: 'Master of Yarn' }]
    },

    /* F: Higher Than Corn.  Music grid: one beat = `beat` frames. The cutscene is 9 beats, the barrage 20, the breath 4: everything lines up with bars. */
    ultimate: {
      ability: 'higher_than_corn', name: 'Higher Than Corn', meterMax: 100, chargeMult: 1.3, knockbackBoost: false,
      armor: .55,                                           // takes 55% damage during the barrage, cannot be knocked out of it (he can be hurt)
      line: "It's corn time!",
      music: { beat: 28, bpm: 128.6, startAt: 28 },
      cutscene: {
        frames: 252, title: 'RED LLAMA', accent: '#d8262e', lights: true, lightsFrom: 28, lightsTheme: 'red',
        dialogue: "IT'S CORN TIME!", typeStart: 196, typeFrames: 24,
        animation: 'higher_than_corn', speakerAt: 28, beerAt: 84, chugEnd: 168, cheeksAt: 196, eyesAt: 224,
        camera: { startDist: 7.0, endDist: 4.6, lateral: .5, height: 1.8, zoomFrames: 200, fovFrom: 62, fovTo: 44 }
      },
      corn: {
        frames: 560, breath: 112, mn: 10, cap: 16, maxLive: 16, turn: .05, moveMult: .3,
        beatFrames: 28, cobEvery: 112, cobFirst: 112, cobMax: 4,
        volley: { every: [7, 4], speed: .5, spread: .2, vy: .12, gravity: .012, radius: .8, life: 70, bounce: { max: 2, e: .6, keep: .86, ev: 'corn_bounce', endEv: 'corn_pop' },
          hit: { damage: 1.9, knockback: { base: .06, scale: .0018 }, lift: { base: .05, scale: 0 }, stun: 8, stunCap: 10, strength: 'projectile', fx: 'corn',
            shield: { damage: 2.4, push: .02, breakStun: 70, meterGain: 0 }, shake: { amount: .04, scope: 'involved', onShield: false } } },
        cob: { speed: .38, vy: .2, gravity: .014, radius: 1.5, life: 120, bounce: { max: 1, e: .5, keep: .85, ev: 'cob_bounce', endEv: 'cob_pop' },
          hit: { damage: 6.5, knockback: { base: .3, scale: .0052 }, lift: { base: .2, scale: .0026 }, stun: 22, strength: 'medium', fx: 'cob',
            shield: { damage: 10, push: .06, breakStun: 70, meterGain: 0 }, shake: { amount: .25, scope: 'involved', onShield: false } } },
        particles: { from: 6, to: 46 },                        // cosmetic kernels per event: it gets increasingly ridiculous
        piles: { every: 70, count: 10, life: 520, radius: 1.3 }
      },
      finale: {
        warn: 44, radius: 9.2, expand: 26, damage: 11, knockback: { base: .42, scale: .0062 }, lift: { base: .4, scale: .004 }, stun: 36, shake: 1.0, slowmo: 30, vertical: 5.5,
        cobs: 7, cobSpeed: .5, cobDamage: 5, cobLife: 90, piles: 10, pileLife: 520, celebrate: 150
      },
      audio: { cast: null, dialogue: 'red_ult', music: 'red_ult' }
    },

    personality: { sleepAfter: 0 },
    taunt: { frames: 150, animation: 'yarn_taunt' },
    ai: 'red'
  });
})();
