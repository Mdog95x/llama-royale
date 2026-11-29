/* ==== characters/red_llama/character.js — Red Llama (PURE data) ====
   A tall, lanky sports fanatic in a red jersey, athletic shorts and sneakers. A loud, ridiculous, unpredictable RANGED TRICKSTER:
   yarn projectiles, bouncing turnips, a random sport per Sports Center, an absurd cartoon bumper car and an ultimate that is mostly corn.
   Interests: sports, yarn, turnips, corn, Creed.   Catchphrase: "I'm gonna yarn your turnips!"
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
    description: 'A lanky sports fanatic armed with an endless supply of yarn, a sports ball for every occasion, and an unhealthy amount of corn. When Creed starts playing, everyone knows something terrible is about to happen.',
    archetype: 'Unpredictable disruption fighter',
    color: RED,
    accent: 0xffd24a,
    portrait: { src: null, accent: '#d8262e' },
    body: { heightIn: 82, weightLb: 158 },
    tips: [
      'Click x3: Yarn Assault. A quick ball, then a bouncing ball, then a spinning ball with real knockback. Every yarn hit tangles (a brief slow).',
      'Hold click: Yarn Your Turnips. He swings an oversized ball of yarn like a flail and shouts the catchphrase; charging adds damage, REACH and knockback. Hold + JUMP / SLAM: overhead / a 360 sweep.',
      'Tangled Up: every successful yarn attack slows the opponent for a moment (stronger at Master of Yarn). The Yarn Meter fills as you land yarn and sports hits.',
      'Q Sports Ball Roulette: a random ball every throw (football, basketball, baseball, soccer, bowling, tennis, volleyball), each with its own flight. The icon shows which one is coming.',
      'G Corn Vomit: a barrage of corn, many small hits in a row. V Football Tackle: a shoulder charge that launches. Sprint + click: Yarn Whip.',
      'E Yarn Grapple: yarn pulls him upward, and back toward the stage when he is off it. Once per airtime.',
      'Hold shield: Yarn Shield. Blocking a close melee hit bursts the yarn and shoves nearby opponents back.',
      'F Higher Than Corn: put Creed on. Rise. Then a tidal wave of corn.'
    ],
    ratings: { speed: 8, power: 7, attackSpeed: 8, defense: 5, range: 8, recovery: 8, crowdControl: 8, unpredictability: 9, difficulty: 6 },
    abilityText: [
      { name: 'Yarn Assault (click)', text: 'Three yarn throws: a quick ball, a larger bouncing ball, a powerful spinning ball. Aimable, usable running and in the air.' },
      { name: 'Yarn Your Turnips (hold)', text: 'Swings an oversized ball of yarn like a flail, with the catchphrase. Charging raises damage, reach and knockback; hits tangle.' },
      { name: 'Sports Ball Roulette (Q)', text: 'A random ball each throw: a spiralling football, a bouncing basketball, a fast baseball, a ricocheting soccer ball, a rolling bowling ball, a jittery tennis ball or a high-arcing volleyball.' },
      { name: 'Corn Vomit (G)', text: 'A barrage of corn kernels: many quick, small consecutive hits in front of him.' },
      { name: 'Football Tackle (V)', text: 'A powerful running shoulder tackle that launches opponents.' },
      { name: 'Yarn Grapple (E)', text: 'Yarn pulls him upward and toward the stage when he is off it: his recovery, once per airtime.' },
      { name: 'Yarn Shield (hold shield)', text: 'Wraps him in yarn. Reduced damage and knockback; blocking a melee hit up close bursts the yarn outward.' },
      { name: 'Tangled Up (passive)', text: 'Every successful yarn attack briefly reduces the opponent\u2019s movement speed (never stacks). The Yarn Meter rewards yarn and sports hits.' }
    ],
    ultimateText: 'He hoists an enormous speaker overhead and Creed starts. Then he RISES, higher and higher, cheeks inflating, and an impossible amount of corn rains down: an aimable barrage from the sky, giant cobs, slippery piles, and a colossal TIDAL WAVE of corn that rolls across the arena. A deep breath, a warned Cornpocalypse blast, and everyone goes flying.',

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
        /* HOLD: Yarn Your Turnips — an oversized ball of yarn swung like a flail (character revisions). Charging adds damage, knockback AND reach (charge.rangeBonus). */
        heavy: {
          id: 'yarn_your_turnips', animation: 'flail', windup: 12, active: 6, recovery: 24, missRecovery: 14, advance: { speed: .06, frames: 6 }, armorRank: 0,
          charge: { rangeBonus: .6 },
          hit: { damage: 10, range: 3.1, vertical: 2.2, shape: 'arc', facingDot: -.1, close: 1.2, knockback: { base: .24, scale: .0044 }, lift: { base: .18, scale: .002 }, stun: 22, strength: 'heavy', shake: .45, fx: 'yarn_flail', sweet: { tip: true } }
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

    /* G: Corn Vomit — a barrage of corn: a stream of kernels over ~0.5 s, many small consecutive hits (a victim can be re-hit every 6 frames, capped). */
    special: {
      ability: 'volley', id: 'corn_vomit', label: 'corn', cooldown: 260, animation: 'sports', windup: 10, recovery: 16, moveMult: .2, track: .06, jitter: .35, fireEvent: 'corn_vomit',
      fireAt: [10, 13, 16, 19, 22, 25, 28, 31, 34, 37], origin: { forward: .7, height: 1.6 },
      shot: { visual: 'corn_kernel', spin: .5, speed: .46, life: 28, radius: .7, yMin: -.6, yMax: 2.4, gravity: .01, vy: .06, vyJitter: .08, speedJitter: .25,     /* every kernel can hit (10 kernels = the cap, ~14 damage max); yMax 2.4: kernels leave his mouth at head height and must still hit a standing foe */
        hit: { damage: 1.4, knockback: { base: .02, scale: .0006 }, lift: { base: .01, scale: 0 }, stun: 8, stunCap: 10, strength: 'projectile', fx: 'corn_vomit', chip: true,
          shield: { damage: 1.6, push: .02, breakStun: 70, meterGain: 0 }, shake: { amount: .03, scope: 'involved', onShield: false } } },
      audio: { cast: 'red_sports', hit: null }
    },

    /* V: Football Tackle — a powerful running shoulder tackle that launches. */
    special2: {
      ability: 'melee_move', label: 'tackle', cooldown: 180, event: 'football_tackle', air: false, assist: 2,
      move: LR.moveset.melee({ id: 'football_tackle', animation: 'run_attack', windup: 8, active: 12, recovery: 22, advance: { speed: .38, frames: 18 },
        hit: { damage: 9.5, shape: 'sphere', range: 1.9, vertical: 2.2, facingDot: .1, close: 0, knockback: { base: .3, scale: .005 }, lift: { base: .3, scale: .003 }, angle: 35, stun: 24, strength: 'heavy', shake: .5, fx: 'tackle' } })
    },

    /* E: Yarn Grapple — a line of yarn pulls him up (and toward the stage when he is off it). His recovery, once per airtime. */
    splash: {
      ability: 'melee_move', label: 'grapple', recovery: true, cooldown: 170, air: 'once', event: 'yarn_grapple', assist: 0,
      boost: { h: .3, v: .42, home: true },
      move: LR.moveset.melee({ id: 'yarn_grapple', animation: 'yarn_air', windup: 4, active: 6, recovery: 10, landingLag: 6,
        hit: { damage: 4, shape: 'sphere', range: 1.6, vertical: 2, facingDot: -1, close: 0, knockback: { base: .14, scale: .0026 }, lift: { base: .12, scale: .001 }, stun: 14, strength: 'medium', shake: .2, fx: 'yarn' } })
    },

    combat: { sound: 'yarn' },
    profile: {
      weapon: 'Endless yarn, a sports bag and a lot of corn',
      strengths: ['Disrupts movement: every yarn hit slows', 'Long flail reach when charged', 'Seven different sports balls'],
      weaknesses: ['Modest direct damage', 'Light-ish: easy to launch', 'The ball roulette is random'],
      stats: { melee: 6, ranged: 8, speed: 6, knockback: 5, durability: 6 },
      moves: [
        { cat: 'ranged', name: 'Yarn Assault', input: 'attack', text: 'Three aimable yarn balls; the last one spins hard.' },
        { cat: 'charged', name: 'Yarn Your Turnips', input: 'heavy', text: 'Hold: swing an oversized yarn ball like a flail; charge adds damage, reach and knockback.' },
        { cat: 'melee', name: 'Yarn Whip', input: 'run', text: 'Running attack: a sweeping lash of yarn that tangles.' },
        { cat: 'ranged', name: 'Sports Ball Roulette', input: 'ranged', text: 'A random ball each throw: football, basketball, baseball, soccer, bowling, tennis or volleyball.' },
        { cat: 'special', name: 'Corn Vomit', input: 'special', text: 'A barrage of corn: many small consecutive hits.' },
        { cat: 'special', name: 'Football Tackle', input: 'special2', text: 'A powerful shoulder tackle that launches.' },
        { cat: 'special', name: 'Yarn Grapple', input: 'splash', text: 'Pulls him up / back to the stage: his recovery.' },
        { cat: 'special', name: 'Tangled Up', input: 'passive', text: 'Every yarn hit briefly slows the opponent.' },
        { cat: 'special', name: 'Yarn Shield', input: 'shield', text: 'Blocking a close hit bursts the yarn outward.' }
      ]
    },

    /* Q: Sports Ball Roulette — one random ball per throw (never the same twice running); the ball's icon is shown during the short windup.
       football: a fast spiral, strong directional knockback | basketball: bounces several times | baseball: pitched, then batted: the fastest, direct
       soccer: kicked, RICOCHETS off walls and the rim | bowling: heavy, ROLLS along the floor (jump it), big knockback | tennis: quick, lively jittery bounces
       volleyball: a high arc that drops onto foes */
    ranged: {
      ability: 'sports_center', label: 'sports', cooldown: 120, animation: 'sports', windup: 12, recovery: 14,
      sports: {
        football: { speed: .62, life: 44, radius: .85, spiral: { amp: .9, freq: .34 }, hit: { damage: 7.5, knockback: { base: .3, scale: .005 }, lift: { base: .1, scale: .0014 }, stun: 20, strength: 'medium' } },
        basketball: { speed: .36, vy: .14, gravity: .024, life: 120, radius: 1.0, bounce: { max: 4, e: .85, keep: .95, ev: 'ball_bounce', endEv: 'ball_pop' }, hit: { damage: 6, knockback: { base: .18, scale: .0036 }, lift: { base: .2, scale: .002 }, stun: 16, strength: 'medium' } },
        baseball: { pitchFrames: 12, speed: .95, life: 26, radius: .6, visual: .75, hit: { damage: 8, knockback: { base: .24, scale: .0042 }, lift: { base: .08, scale: .0012 }, stun: 18, strength: 'medium' } },
        soccer: { speed: .5, vy: .06, gravity: .012, life: 100, radius: 1.1, bounce: { max: 3, e: .6, keep: .92, ev: 'ball_bounce', endEv: 'ball_pop' }, ricochet: { max: 3, margin: 1, ev: 'ball_ricochet', endEv: 'ball_pop' }, hit: { damage: 7, knockback: { base: .22, scale: .0042 }, lift: { base: .16, scale: .0018 }, stun: 18, strength: 'medium' } },
        bowling: { speed: .3, life: 110, radius: 1.0, roll: { accel: .004, max: .44, margin: 1, ev: 'bowl_wall' }, hit: { damage: 11, knockback: { base: .4, scale: .0056 }, lift: { base: .14, scale: .0016 }, stun: 26, strength: 'heavy' } },
        tennis: { speed: .34, vy: .12, gravity: .034, life: 90, radius: .6, visual: .5, bounce: { max: 7, e: .6, keep: .9, jitter: 1.1, ev: 'ball_bounce', endEv: 'ball_pop' }, hit: { damage: 4, knockback: { base: .1, scale: .0024 }, lift: { base: .1, scale: .001 }, stun: 12, strength: 'projectile' } },
        volleyball: { speed: .3, vy: .42, gravity: .02, life: 110, radius: 1.2, bounce: { max: 1, e: .5, keep: .8, ev: 'ball_bounce', endEv: 'ball_pop' }, hit: { damage: 8.5, knockback: { base: .2, scale: .004 }, lift: { base: -.1, scale: 0 }, angle: -30, stun: 20, strength: 'medium' } }
      },
      shield: { damage: 8, push: .05, breakStun: 70, meterGain: 0 },
      audio: { cast: 'red_sports', hit: null }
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
      slow: { factor: .85, strong: .75, frames: 45 },      // Tangled Up: EVERY yarn hit slows briefly (non-stacking); stronger at Master of Yarn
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
          letsgo: "Let's go, baby!", touchdown: "That's a touchdown!", creed: 'Put Creed on!', corntime: "It's corn time!", sportscenter: "That's going on SportsCenter!",
          gotthis: "I've got this!", notwell: "I don't feel so good.", morecorn: "There's more corn!", yarned: 'You just got yarned!', whatgame: 'What a game!', hellplay: 'That was a hell of a play!'
        },
        groups: { combo: ['letsgo', 'yarned', 'hellplay'], ko: ['touchdown', 'whatgame', 'hellplay'], idle: ['creed', 'letsgo', 'sportscenter'], sport: ['sportscenter', 'letsgo'], dui: ['gotthis', 'letsgo'], hurt: ['notwell'], ult: ['corntime'], corn: ['morecorn'], dodge: ['gotthis'], hit: ['yarned'] },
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
      armor: .55, lift: 3.4,                                 // 'Higher': he hovers ~3.4 m up during the barrage (cosmetic; gameplay stays on the floor)                                           // takes 55% damage during the barrage, cannot be knocked out of it (he can be hurt)
      line: "It's corn time!",
      music: { beat: 28, bpm: 128.6, startAt: 28 },
      cutscene: {
        frames: 252, title: 'RED LLAMA', accent: '#d8262e', lights: true, lightsFrom: 28, lightsTheme: 'red',
        dialogue: "IT'S CORN TIME!", typeStart: 196, typeFrames: 24,
        animation: 'higher_than_corn', speakerAt: 28, ascendAt: 84, hoverAt: 168, cheeksAt: 196, eyesAt: 224,
        camera: { startDist: 7.0, endDist: 4.6, lateral: .5, height: 1.8, zoomFrames: 200, fovFrom: 62, fovTo: 44 }
      },
      corn: {
        frames: 560, breath: 112, mn: 10, cap: 16, maxLive: 16, turn: .05, moveMult: .3,
        beatFrames: 28, cobEvery: 112, cobFirst: 112, cobMax: 4,
        volley: { every: [7, 4], speed: .5, spread: .2, vy: .12, gravity: .012, radius: .8, life: 70, bounce: { max: 2, e: .6, keep: .86, ev: 'corn_bounce', endEv: 'corn_pop' },
          hit: { damage: 1.9, knockback: { base: .06, scale: .0018 }, lift: { base: .05, scale: 0 }, stun: 8, stunCap: 10, strength: 'projectile', fx: 'corn',
            shield: { damage: 2.4, push: .02, breakStun: 70, meterGain: 0 }, shake: { amount: .04, scope: 'involved', onShield: false } } },
        cob: { speed: .38, vy: .2, gravity: .014, radius: 2.1, life: 120, bounce: { max: 1, e: .5, keep: .85, ev: 'cob_bounce', endEv: 'cob_pop' },
          hit: { damage: 6.5, knockback: { base: .3, scale: .0052 }, lift: { base: .2, scale: .0026 }, stun: 22, strength: 'medium', fx: 'cob',
            shield: { damage: 10, push: .06, breakStun: 70, meterGain: 0 }, shake: { amount: .25, scope: 'involved', onShield: false } } },
        particles: { from: 6, to: 46 },                        // cosmetic kernels per event: it gets increasingly ridiculous
        piles: { every: 70, count: 10, life: 520, radius: 1.8 },
        /* the colossal TIDAL WAVE of corn: a ~19 m wide wall that rolls across the arena (each victim hit once, strong directional knockback) */
        wave: { at: 300, segments: 9, spacing: 2.1, radius: 1.5, height: 3.4, start: 2, speed: .34, life: 70, mn: 90,
          hit: { damage: 9, knockback: { base: .36, scale: .0052 }, lift: { base: .26, scale: .0024 }, stun: 26, strength: 'ultimate',
            shield: { damage: 20, push: .1, breakStun: 80, meterGain: 0 }, shake: { amount: .4, scope: 'involved', onShield: true } } }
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
