/* ==== characters/neon_llama/character.js — Neon Llama, the flagship (PURE data) ====
   Neon is the roster's REFERENCE character: every other llama is built relative to his ground speed / jump / shield, so those numbers never change.
   What this file adds on top of the original kit (spec: "Neon Llama refinement"):
     * POWER CHORD MOMENTUM (f.p.mom, 0-100, separate from the universal ultimate meter): gained by combo hits, guitar hits, lettuce / Croc hits, blocks and KOs; levels
       Standard / Amped Up (+5% guitar damage) / Overdrive (+10%, longer shockwave) / Maximum Distortion (+15%, empowered shockwave with more knockback; it SPENDS some Momentum).
     * Llama Punch: a quick straight punch, a powerful hook and a heavy LAUNCHING finisher.  Hold = heavy, sprint = running attack, air = aerial (the universal framework).
     * E Power Chord: a visible neon-green soundwave that TRAVELS to the target, a small splash on impact (hits several opponents); a readable windup and a vulnerable recovery.
     * Q Lettuce Wedge (an iceberg wedge, throwable in the air, he looks disgusted now and then); G Croc Toss (a bouncing Croc, he is visibly disgusted); V Guitar Boost (a recovery,
       once per airtime, aimed, a trail, minor damage to anyone nearby).  Neon Shield uses the shared shield: blocks add Momentum, a perfect block pops a small musical shockwave.
     * Passive Built Different: +8% knockback resistance and bonus Momentum for successful combos.
     * F P.T. Cruisers Attack!: a 180-frame cutscene with the mandatory line, then ~8.8 s under FULL control: 23 cars in three phases (The Invasion / Cruiser Chaos / Maximum Cruiser Overload,
       every lane WARNED on the floor first), then THE KING CRUISER off a ramp onto a marked target (24 vehicles in all).  Neon is immune to his own vehicles.
   No flatulence (Green's) and no corn vomiting (Red's) here.  Every number below is provisional: the first real playtest is after the Unreal Engine 5 migration. */
(function () {
  const LR = globalThis.LR;
  const arc = { shape: 'arc', vertical: 1.9, facingDot: .2, close: .8 };
  const sh = (damage, push, breakStun) => ({ damage, push, breakStun: breakStun || 75, meterGain: 0 });
  const LINES = {
    fuck_crocs: 'Fuck Crocs!', fuck_lettuce: 'Fuck lettuce!', ptc: 'That’s a PT Cruiser!', here_lettuce: 'Here comes the lettuce!', turn_up: 'Turn that shit up!', check_this: 'Check this out!',
    power_chord: 'That’s a power chord!', get_out: 'Get that lettuce out of here!', cruisers: 'P.T. Cruisers attack!', lets_go: 'Let’s go!'
  };

  LR.defineCharacter({
    id: 'neon_llama',
    name: 'Neon Llama',
    title: 'P.T. Cruisers Attack!',
    description: 'Armed with an electric guitar, an unreasonable hatred of Crocs and lettuce, and an entire fleet of PT Cruisers, Neon Llama brings distorted power chords and automotive chaos to every battlefield.',
    archetype: 'Balanced offensive bruiser',
    color: 0x39ff14,
    accent: 0xb6ff9a,
    portrait: { src: 'face:neon_face', accent: '#39ff14' },
    body: { heightIn: 67, weightLb: 170 },
    ratings: { speed: 8, power: 8, attackSpeed: 8, defense: 8, range: 7, recovery: 8, crowdControl: 9, unpredictability: 8, difficulty: 4 },
    tips: [
      'Click x3: Llama Punch. A quick straight punch, a powerful hook, then a heavy finisher that launches. Directional, running and airborne versions too. Hold click for the heavy.',
      'Momentum (the amp meter): combo hits, guitar hits, lettuce / Croc hits, blocks and knockouts fill it. 25 Amped Up (+5% guitar damage), 50 Overdrive (+10%, longer shockwave), 75 Maximum Distortion (+15%, an EMPOWERED chord that spends some Momentum).',
      'E Power Chord: a readable windup, then a neon-green soundwave flies toward the target and bursts on impact, hitting everyone close. Miss and you are open.',
      'Q Lettuce Wedge: a big iceberg wedge. Quick cooldown, can be thrown in the air. G Croc Toss: a bouncing Croc that disrupts positioning (he hates touching it).',
      'V Guitar Boost: he points the guitar the other way and blasts himself in the direction you hold, up too: your recovery. Once per airtime.',
      'Shield: Neon Shield (the shared shield): blocking builds Momentum, a perfectly timed block pops a small musical shockwave.',
      'F P.T. Cruisers Attack! (full meter): shout, then 23 cars invade from every side while you keep fighting (lanes are marked on the floor first), then the King Cruiser lands on a marked spot. You are immune to your own cars.'
    ],
    abilityText: [
      { name: 'Llama Punch (click)', text: 'An exaggerated friendly-roughhousing combo: quick straight punch, powerful hook, then a heavy finishing punch that launches. Directional, running and airborne variants. Each connecting hit builds Momentum; successful combos build extra (Built Different).' },
      { name: 'Power Chord (E)', text: 'He pulls out the electric guitar and plays an enormously distorted power chord. A visible neon-green soundwave that bends the air travels toward opponents (aim it), bursting on impact into a small splash that can hit several fighters. Substantial damage and directional knockback, stronger with Momentum; a balanced cooldown and a recovery that punishes a miss.' },
      { name: 'Lettuce Wedge (Q)', text: 'A large wedge of iceberg lettuce thrown as a directional projectile: moderate damage and knockback, exaggerated lettuce fragments, usable in the air, short cooldown. He sometimes looks disgusted holding it.' },
      { name: 'Croc Toss (G)', text: 'He reluctantly pulls out a brightly colored Croc and throws it: a bouncing projectile that can ricochet off the arena, with moderate damage and a short disruption of the target’s position. He visibly hates touching it.' },
      { name: 'Guitar Boost (V)', text: 'He points the guitar opposite to where he wants to go and plays an explosive power chord: a horizontal and vertical boost in the direction you aim, usable in the air once per airtime, a neon soundwave trail, minor damage to anyone nearby.' },
      { name: 'Neon Shield (shield)', text: 'A neon-green energy shield that reduces incoming damage and knockback. Successful blocks generate Momentum and a perfect block creates a small musical shockwave. It uses the shared shield, so it cannot be held forever.' },
      { name: 'Built Different (passive)', text: 'His stocky build gives about 8% more natural knockback resistance than the average fighter, and successful melee combinations generate extra Momentum.' }
    ],
    ultimateText: 'He raises his fists in neon-green light and shouts “Fuck Crocs, Fuck Lettuce, P.T. Cruisers attack!” Then an invasion of 23 PT Cruisers (a dozen colors) pours in from every side in three escalating phases, every lane marked on the floor first, while you keep full control and are immune to your own cars. It ends with the King Cruiser, an enormous neon-green PT Cruiser that launches off a ramp onto a clearly marked target.',

    appearance: {
      model: 'humanoid', scale: .97, widthMul: 1.05,
      hair: 0x241a12, beard: true, tattoo: true,
      faceTexture: {
        id: 'neon_face', canvas: [440, 655], feather: .72,
        uv: { cx: .5, cy: .516, sx: .465, sy: .46 },
        patch: { phiStart: .15, phiLength: .7, scale: [.212, .29, .23], y: 1.62, z: .02 }
      },
      glow: { intensity: .45 },
      props: ['pink_guitar']
    },

    stats: { speed: .14, weight: 1.03, knockbackResistance: .14 },                      // speed / weight / jumps are the roster's reference values; 14% is Built Different (roster overhaul: very durable)                      // speed / weight / jumps are the roster's reference values; the 8% is Built Different

    /* LEFT CLICK: Llama Punch: a quick straight punch -> a powerful hook -> a heavy finisher that launches. */
    moves: LR.moveset.standard({
      damage: 7,
      combo: [
        { id: 'jab', animation: 'jab', hit: { damage: 4, fx: 'neon_1' } },
        { id: 'hook', animation: 'hook', windup: 6, active: 3, recovery: 13, hit: { damage: 6, knockback: { base: .07, scale: .0022 }, stun: 17, strength: 'medium', fx: 'neon_2', shake: .2 } },
        { id: 'finisher', animation: 'neon_finisher', windup: 9, active: 4, recovery: 24, advance: { speed: .08, frames: 6 },
          hit: { damage: 10, range: 2.8, knockback: { base: .24, scale: .0040 }, lift: { base: .28, scale: .0028 }, stun: 24, strength: 'finisher', fx: 'neon_3', shake: .55 } }
      ],
      override: {
        /* HOLD: The Final Riff — a charged guitar swing; electricity builds with the charge. 75+ Momentum empowers it (Heavy Metal Momentum). */
        heavy: { id: 'final_riff', animation: 'guitar_strum', windup: 8, active: 5, recovery: 26, advance: { speed: .08, frames: 6 },
          charge: { kb: [[0, 1], [.33, 1.4], [.66, 1.85], [1, 2.25]] },
          hit: { damage: 15.4, range: 3.0, fx: 'neon_riff', sweet: { tip: true } } },
        /* air + SLAM: Mosh Pit — a descending guitar slam with a wide circular shockwave */
        slam: { id: 'mosh_pit', animation: 'slam', diveSpeed: -.62, landRecovery: 24, shock: { radius: 4.3, damage: 10.5, fx: 'chord', knockback: { base: .2, scale: .0038 }, lift: { base: .28, scale: .0022 } } }
      }
    }),
    combat: { sound: 'guitar', streak: { key: 'mom', at: 75, dmg: .15, kb: .3, spend: 30 } },
    profile: {
      weapon: 'Pink electric guitar + fists',
      strengths: ['Excellent melee damage', 'Very durable (Built Different)', 'Wide Power Chord and Mosh Pit shockwaves', 'Momentum empowers his heavies'],
      weaknesses: ['Weak conventional ranged damage', 'Average speed', 'Committal guitar swings'],
      stats: { melee: 9, ranged: 5, speed: 6, knockback: 9, durability: 9 },
      moves: [
        { cat: 'melee', name: 'Knuckle Breakdown', input: 'attack', text: 'Jab, hook, then a devastating launching right hand.' },
        { cat: 'charged', name: 'The Final Riff', input: 'heavy', text: 'Charged guitar swing: up to 2.25x knockback. With 75+ Momentum it spends 30 for extra power.' },
        { cat: 'special', name: 'Power Chord', input: 'splash', text: 'Aimed sonic shockwave that bursts on impact.' },
        { cat: 'ranged', name: 'Lettuce Wedge', input: 'ranged', text: 'Fast lettuce throw: low damage, interrupts.' },
        { cat: 'ranged', name: 'Croc Toss', input: 'special', text: 'Bouncing Croc that knocks foes off position.' },
        { cat: 'special', name: 'Mosh Pit', input: 'slam', text: 'Descending guitar slam with a wide ground shockwave.' },
        { cat: 'special', name: 'Guitar Boost', input: 'special2', text: 'A chord blast propels him: recovery once per airtime.' },
        { cat: 'special', name: 'Wall of Sound', input: 'shield', text: 'Neon-green shield; blocks build Momentum.' },
        { cat: 'special', name: 'Heavy Metal Momentum', input: 'passive', text: 'Hits build Momentum; 75+ empowers Power Chord and The Final Riff.' }
      ]
    },

    /* E: POWER CHORD. A readable windup, then a soundwave that travels (aimable), bursting on the first thing it touches. */
    splash: {
      ability: 'power_chord', label: 'chord', animation: 'guitar_strum', cooldown: 150, animFrames: 0, windup: 14, endLag: 22, fireAt: 14,
      wave: { speed: .5, life: 34, spawnForward: 1.1, spawnHeight: 1.1, radius: 1.1, yMin: -.9, yMax: 1.9 },
      burst: { radius: 2.7, vertical: 2.6, damage: 9, knockback: { base: .22, scale: .0042 }, lift: { base: .12, scale: .0012 }, stun: 22, strength: 'heavy', fx: 'neon_chord', hitstop: 4,
        shield: { damage: 14, push: .04, breakStun: 80, meterGain: 0 }, shake: { amount: .3, scope: 'global', onShield: true }, meterGain: 8 },
      audio: { cast: 'neon_chord', hit: null }
    },

    /* Q: LETTUCE WEDGE (iceberg). Short cooldown, aimable, usable in the air. */
    ranged: {
      ability: 'lettuce_wedge', label: 'lettuce',
      damage: 6, speed: .45, life: 80, cooldown: 55, spawnForward: .7, spawnHeight: 1.15, disgustChance: .4,
      shape: { type: 'cylinder', radius: .8, yMin: -.2, yMax: 2 },
      knockback: { base: .10, scale: .0025 }, lift: { base: .12, scale: 0 }, stun: 12, meterGain: 8, fx: 'neon_lettuce',
      shield: { damage: 12, push: .09, breakStun: 60, meterGain: 0 },
      shake: { amount: .2, scope: 'global', onShield: true },
      visual: { id: 'lettuce', spin: { x: .35, z: .25 } },
      audio: { cast: null, hit: null }
    },

    /* G: CROC TOSS. A bouncing projectile (it ricochets off the floor and platforms), a short disruption of the target. */
    special: {
      ability: 'croc_toss', label: 'croc', cooldown: 300, animation: 'neon_croc', windup: 16, fireAt: 16, endLag: 14,
      croc: { speed: .34, vy: .14, gravity: .012, life: 150, radius: .75, bounces: 3, rest: .88, keep: .9, damage: 5.4, knockback: { base: .12, scale: .0026 }, lift: { base: .14, scale: .0010 }, stun: 22, meterGain: 6, fx: 'neon_croc',
        shield: sh(8, .06, 60), shake: { amount: .18, scope: 'global', onShield: true } },
      audio: { cast: null, hit: null }
    },

    /* V: GUITAR BOOST. A directed recovery: horizontal and vertical, once per airtime (the shared recovery rule), a short lock so it can never chain. */
    special2: {
      ability: 'guitar_boost', label: 'boost', recovery: true, cooldown: 240, animation: 'neon_boost', windup: 6, frames: 16, speed: .42, up: .22, inv: 4, lock: 22, landingLag: 6,
      push: { radius: 2.8, vertical: 2.2, damage: 2.4, knockback: { base: .12, scale: .0026 }, lift: { base: .06, scale: .0006 }, stun: 12, strength: 'medium', fx: 'neon_boost', hitstop: 0,
        shield: sh(2, .05, 60), shake: { amount: .12, scope: 'involved', onShield: false } },
      audio: { cast: 'neon_chord', hit: null }
    },

    /* PASSIVE: BUILT DIFFERENT + POWER CHORD MOMENTUM */
    passive: {
      ability: 'power_chord_momentum',
      mom: {
        max: 100, start: 0, empowerAt: 75, combatFrames: 300,
        gain: { jab: 2, hook: 3, finisher: 5, move: 2, chain: 3, guitar: 5, lettuce: 5, croc: 4, block: 4, perfect: 8, ko: 20 },
        gap: { jab: 0, hook: 0, finisher: 0, move: 6, chain: 22, guitar: 6, lettuce: 10, croc: 10, block: 14, perfect: 30, ko: 0 },
        decay: { after: 480, perSecond: 3 },
        spend: { chord: 30 },
        emp: { knockback: .25, radius: .25 },                                     // an EMPOWERED chord (Maximum Distortion): more knockback and a bigger burst
        perfect: { cooldown: 120, radius: 3.0, vertical: 2.2, damage: 3.4, knockback: { base: .16, scale: .0030 }, lift: { base: .08, scale: .0008 }, stun: 14, strength: 'medium', fx: 'neon_wave', hitstop: 3,
          shield: sh(3, .06, 60), shake: { amount: .15, scope: 'involved', onShield: false } }
      },
      levels: [
        { at: 0,  name: 'Standard',          guitar: 0,   range: 0 },
        { at: 25, name: 'Amped Up',          guitar: .05, range: 0 },
        { at: 50, name: 'Overdrive',         guitar: .10, range: .12 },
        { at: 75, name: 'Maximum Distortion', guitar: .15, range: .25 }
      ],
      voice: { cd: [600, 1000], lines: LINES, groups: {
        idle: ['ptc', 'turn_up', 'check_this', 'lets_go'], chord: ['power_chord', 'turn_up', 'check_this'], lettuce: ['here_lettuce', 'fuck_lettuce', 'get_out'],
        croc: ['fuck_crocs'], ko: ['lets_go', 'ptc'], ult: ['cruisers'] } },
      cosmetic: { gestureAfter: [420, 900] }
    },

    hudMeter: { label: 'MOMENTUM', key: 'mom', max: 100, icon: 'amp', color: '#39ff14', empowerAt: 75,
      levels: [{ at: 0, name: 'Standard' }, { at: 25, name: 'Amped Up' }, { at: 50, name: 'Overdrive' }, { at: 75, name: 'Maximum Distortion' }] },

    /* F: P.T. CRUISERS ATTACK! */
    ultimate: {
      ability: 'pt_cruiser_swarm', name: 'P.T. Cruisers Attack!', meterMax: 100,
      cutscene: {
        frames: 180, title: 'NEON LLAMA', accent: '#39ff14',
        dialogue: 'Fuck Crocs, Fuck Lettuce, P.T. Cruisers attack!',
        typeStart: 50, typeFrames: 80, lights: true, lightsFrom: 14, lightsTheme: 'neon',
        animation: 'neon_ult', fistsAt: 20, feedbackAt: 30, lineAt: 50,
        camera: { startDist: 6.4, endDist: 2.4, lateral: 1.1, height: 1.7, zoomFrames: 70, fovFrom: 60, fovTo: 34 }
      },
      music: { beat: 22, bpm: 164 },
      swarm: {
        total: 24, variants: 12, speed: .55, laneWidth: 20, spawnMargin: 6, boundsMargin: 8, warn: 36, aimChance: .6, platformSpeed: .3,
        phases: [
          { name: 'The Invasion',           from: 0,   count: 6,  every: 24, pairs: true,  dirs: 4, platformCars: 0, hop: false },
          { name: 'Cruiser Chaos',          from: 150, count: 10, every: 14, pairs: false, dirs: 8, platformCars: 1, hop: false },
          { name: 'Maximum Cruiser Overload', from: 310, count: 7, every: 11, pairs: false, dirs: 8, platformCars: 1, hop: true }
        ],
        hit: { damage: 12, knockback: { base: .3, scale: .005 }, lift: { base: .3, scale: 0 }, stun: 30, strength: 'ultimate', fx: 'neon_car', mn: 36,
          shield: { damage: 25, push: .12, breakStun: 80, meterGain: 0 }, shake: { amount: .5, scope: 'global', onShield: true } },
        shape: { type: 'box', hx: 1.6, hz: 1.6, hy: 1.6 },
        hornEvery: 26, hornChance: .12,
        visual: { id: 'pt_cruiser' }
      },
      finale: {
        warnAt: 380, warn: 90, fall: 44, rampDist: 9, rampHeight: 9, gravity: .014, minDist: 3, radius: 8.5, vertical: 3.4, damage: 17,
        knockback: { base: .44, scale: .0058 }, lift: { base: .34, scale: .0030 }, stun: 38, strength: 'ultimate', fx: 'neon_king', hitstop: 6,
        shield: { damage: 40, push: .16, breakStun: 90, meterGain: 0 }, shake: { amount: 1.1, scope: 'global', onShield: true },
        tail: 70, musicOutAt: 40, shirtAt: 24
      },
      vfx: {},
      audio: { cast: null, dialogue: 'neon_ult', music: 'neon_ult' }
    },

    taunt: { frames: 110, animation: 'neon_riff' },
    personality: { sleepAfter: 0 },
    ai: 'neon'
  });
})();
