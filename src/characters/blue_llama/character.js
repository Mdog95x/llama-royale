/* ==== characters/blue_llama/character.js — Blue Llama, "Officer Overconfident" (PURE data) ====
   Police officer, 6'0", 180 lb, white male with brown hair. Close-range grappler / zoner: short baton reach, a grabbing
   heavy, a frontal riot shield, slippery bean puddles for area control, and a passive that trades defence for speed.
   Ratings (1..10): speed 7, attack power 8, attack speed 6, defense 8, range 5, recovery 7, crowd control 9, difficulty 5.
   Relative to Neon Llama (the reference): speed 107%, weight 106% (180 lb vs 170 lb), melee reach 92%, shield durability 112%. */
(function () {
  const LR = globalThis.LR, ms = LR.ms, U = LR.util;
  const NEON = LR.characters.get('neon_llama');
  const rel = { speed: .98, weight: 1.11, reach: .92, shield: 1.12 };           // roster overhaul: slower than before (was 1.07), very durable
  const POLICE = 0x1f4fd8, BEAN = '#d97a1e';
  const STD = LR.moveset.standard({ damage: 7 });

  /* bean explosions share one shape; each user overrides the numbers that matter */
  const puddle = (o) => Object.assign({ kind: 'bean', radius: 2.4, accel: .15, decel: .06, life: ms(7000), cap: 3 }, o || {});

  LR.defineCharacter({
    id: 'blue_llama',
    name: 'Blue Llama',
    title: 'Officer Overconfident',
    archetype: 'Grappling zone controller',
    abilityText: [
      { name: 'Police Brutality (click)', text: 'Three baton strikes; the overhead finisher launches.' },
      { name: 'Excessive Force (hold)', text: 'A charged overhead baton strike: damage and knockback climb with the charge.' },
      { name: 'Resisting Arrest (R)', text: 'A grab: spin and throw, steered with the move keys. A miss leaves you open.' },
      { name: 'Bean Grenade (Q)', text: 'A lobbed can of beans. The puddle makes opponents slip.' },
      { name: 'Officer Down (E)', text: 'A tackle that is also the recovery in the air (once per airtime).' },
      { name: 'Riot Shield (Shield)', text: 'Only covers the front and does not last forever.' },
      { name: 'Indecent Exposure (passive)', text: 'Take damage and the uniform comes off: faster, but easier to launch.' }
    ],
    ultimateText: 'A bean cannon aimed with the mouse; pitch sets the range.',
    description: 'A police officer with no shame and a limitless supply of beans. Grabs, baton launches, a frontal riot shield and slippery bean puddles; loses the uniform when hurt (faster, but easier to launch).',
    color: POLICE,
    accent: 0x2f8bff,
    portrait: { src: null, accent: '#2f8bff' },
    body: { heightIn: 72, weightLb: 180 },
    tips: ['Hold attack, then release: Excessive Force (charged overhead baton). R: Resisting Arrest (grab, spin, throw; steer the throw with your move keys). A miss leaves you open.', 'Q Bean Grenade: look up = longer lob, look down = shorter. Puddles make foes slip (not you).', 'E Officer Down: tackle. In the air it is also your recovery (once per airtime).', 'Hold shield: the Riot Shield only covers your front and doesn\'t last forever.', 'Take damage and the uniform comes off: faster and quicker, but easier to launch.', 'F Beans of Mass Destruction: aim the cannon with the mouse (pitch sets range).'],
    combat: { sound: 'baton' },
    profile: {
      weapon: 'Police baton + riot shield',
      strengths: ['Very durable', 'Strong close-range control (grab, puddles, tackle)', 'Frontal riot shield'],
      weaknesses: ['Below-average speed', 'Short reach', 'Shield only covers the front'],
      stats: { melee: 8, ranged: 6, speed: 5, knockback: 8, durability: 9 },
      moves: [
        { cat: 'melee', name: 'Police Brutality', input: 'attack', text: 'Three baton strikes ending in a launcher.' },
        { cat: 'charged', name: 'Excessive Force', input: 'heavy', text: 'Charged overhead baton: up to 2.3x knockback.' },
        { cat: 'melee', name: 'Resisting Arrest', input: 'grab', text: 'Grab, spin and throw (steer the throw).' },
        { cat: 'ranged', name: 'Bean Grenade', input: 'ranged', text: 'Lobbed can; the bean puddle makes foes slip.' },
        { cat: 'special', name: 'Officer Down', input: 'splash', text: 'Rushing tackle; air recovery once per airtime.' },
        { cat: 'special', name: 'Riot Shield', input: 'shield', text: 'Front-only shield; perfect blocks stagger.' },
        { cat: 'special', name: 'Indecent Exposure', input: 'passive', text: 'Badly hurt: the uniform comes off (faster, lighter).' }
      ]
    },
    ratings: { speed: 7, power: 8, attackSpeed: 6, defense: 8, range: 5, recovery: 7, crowdControl: 9, difficulty: 5 },

    appearance: {
      model: 'humanoid', scale: 1.02, widthMul: .92,          // tall, moderately athletic
      hair: 0x5a3a1e, beard: false, tattoo: false, faceTexture: null, glow: null, props: [],
      held: 'baton', shieldColor: 0x5fb4ff
    },

    stats: {
      speed: +(NEON.stats.speed * rel.speed).toFixed(4),
      weight: +(NEON.stats.weight * rel.weight).toFixed(3),
      reach: rel.reach, knockbackResistance: 0
    },

    /* Riot shield: only blocks the FRONT (frontal), cannot be held forever (maxHold), perfect block staggers the attacker. */
    shield: { max: +(NEON.shield.max * rel.shield).toFixed(1), drain: .5, regen: .24, breakStun: 78, moveMult: .42, frontal: .18, maxHold: 190, holdLock: 28, counterStun: 38 },

    /* LEFT CLICK: Police Brutality — horizontal swing, reverse strike, overhead launcher. HOLD: Resisting Arrest (grab + spin + throw). */
    moves: LR.moveset.standard({
      damage: 7,
      combo: [
        { id: 'baton_h', animation: 'baton_h', windup: 4, active: 4, recovery: 11, hit: { damage: 4.6, fx: 'baton' } },
        { id: 'baton_rev', animation: 'baton_rev', windup: 4, active: 4, recovery: 12, hit: { damage: 5.4, fx: 'baton' } },
        { id: 'baton_overhead', animation: 'baton_overhead', windup: 10, active: 4, recovery: 26, advance: { speed: .08, frames: 8 },
          hit: { damage: 10.5, knockback: { base: .2, scale: .0036 }, lift: { base: .46, scale: .0028 }, stun: 26, strength: 'finisher', shake: .55, fx: 'baton_heavy', range: 2.7 } }
      ],
      override: {
        /* HOLD: Excessive Force — a charged overhead baton strike (stays planted: a little slower to charge, a big spike of power at MAX) */
        heavy: { id: 'excessive_force', animation: 'baton_overhead', windup: 9, active: 5, recovery: 28, advance: { speed: .06, frames: 6 },
          charge: { kb: [[0, 1], [.33, 1.4], [.66, 1.85], [1, 2.3]], damageBonus: .55 },
          hit: { damage: 15, knockback: { base: .2, scale: .0038 }, lift: { base: .34, scale: .0026 }, stun: 24, strength: 'heavy', shake: .55, fx: 'baton_heavy', range: 2.7 } },
        /* R: Resisting Arrest — the grab spins the suspect and throws them (steer the throw) */
        grab: U.merge(STD.grab, {
            range: 2.2, vertical: 1.5, windup: 8, active: 4, missRecovery: 38, holdMax: 130, struggle: 5,
            throwWindup: 7, throwRecovery: 20, releaseLag: 16, immunity: 90, fracBonus: .35,
            spin: { rate: .34, minFrames: 16, frames: 56 },
            throw: { damage: 12, knockback: { base: .34, scale: .0049 }, lift: { base: .22, scale: .0022 }, stun: 28, strength: 'throw', shake: .55, fx: 'baton_heavy' }
          }),
        run: { id: 'run_attack', animation: 'baton_charge', windup: 5, active: 6, recovery: 22, advance: { speed: .28, frames: 11 }, hit: { damage: 8.5, fx: 'baton_heavy' } },
        air: { id: 'air_attack', animation: 'baton_air', windup: 4, active: 8, recovery: 12, hit: { damage: 6.5, range: 2.5, fx: 'baton' } },
        slam: { id: 'slam', animation: 'slam', shock: { radius: 3.4, fx: 'bean', damage: 9 } }
      }
    }),

    /* E: Officer Down — diving tackle. Air version: once per airtime, long horizontal burst that keeps its height (recovery). */
    splash: {
      ability: 'officer_down', label: 'officer down', animation: 'tackle', recovery: true,
      cooldown: 130, animFrames: 0, landingLag: 12,
      ground: { windup: 5, active: 14, recovery: 20, speed: .3 },
      air: { windup: 3, active: 15, recovery: 12, speed: .29, floatVy: .035 },
      hit: {
        damage: 8.5, range: 2.8, vertical: 2.1, facingDot: -.1, close: 1.2, shape: 'arc',
        knockback: { base: .22, scale: .004 }, lift: { base: .16, scale: .002 }, stun: 22, strength: 'heavy', shake: .5, fx: 'tackle'
      },
      audio: { cast: 'blue_tackle', hit: null }
    },

    /* Q: Bean Grenade — lobbed can; range by look pitch (humans) / target distance (bots) */
    ranged: {
      ability: 'bean_grenade', label: 'bean grenade',
      cooldown: 150, range: [3.5, 19], flight: 34, gravity: .006, spawnForward: .7, spawnHeight: 1.45,
      shape: { type: 'cylinder', radius: .8, yMin: -.3, yMax: 2.1 },
      explosion: {
        radius: 2.7, vertical: 2.6, damage: 7, knockback: { base: .17, scale: .0032 }, lift: { base: .16, scale: .0016 }, stun: 18,
        meterGain: 12, strength: 'splash', fx: 'bean', hitstop: 5,
        shield: { damage: 18, push: .07, breakStun: 70, meterGain: 0 },
        shake: { amount: .3, scope: 'global', onShield: true },
        puddle: puddle({ radius: 2.5 })
      },
      audio: { cast: 'blue_throw', hit: null }
    },

    /* PASSIVE: Indecent Exposure */
    passive: { ability: 'indecent_exposure', threshold: 45, duration: ms(9000), speed: .15, attackSpeed: .10, resistance: .15 },

    /* F: Beans of Mass Destruction */
    ultimate: {
      ability: 'beans_of_mass_destruction', name: 'Beans of Mass Destruction', meterMax: 100, chargeMult: 1.25,   // his ultimate is the longest and he deals the least damage per second, so he charges a little faster
      armor: .45,                                     // takes 45% damage while mounted, can't be knocked out of the move (but can be damaged)
      exposureFrames: ms(10000),
      cutscene: {
        frames: 240, title: 'BLUE LLAMA', accent: '#2f8bff', lights: true,
        dialogue: 'It\'s bean time!', typeStart: 70, typeFrames: 40,
        animation: 'rip_and_raise', ripAt: 70, cannonAt: 130,
        camera: { startDist: 6.2, endDist: 5.0, lateral: .6, height: 1.6, zoomFrames: 70, fovFrom: 60, fovTo: 48 }
      },
      cannon: {
        frames: 330, sinkFrames: 40, startDelay: 18, fireEvery: 8, flight: 34, gravity: .006, barrelHeight: 2.9, barrelLength: 2.6,
        turnRate: .03, rangeRate: .14, range: [4, 19], spread: .11, warnFrames: 50,
        shell: {
          puddleEvery: 3,
          shape: { type: 'cylinder', radius: 1.0, yMin: -.3, yMax: 2.1 },
          explosion: {
            radius: 2.4, vertical: 2.6, damage: 5.5, knockback: { base: .2, scale: .0036 }, lift: { base: .16, scale: .0016 }, stun: 18,
            meterGain: 0, strength: 'splash', fx: 'bean', hitstop: 4, cap: { key: 'shell', max: 3 },
            shield: { damage: 12, push: .06, breakStun: 70, meterGain: 0 },
            shake: { amount: .18, scope: 'global', onShield: false }
          },
          puddle: puddle({ kind: 'bean_ult', radius: 1.9, life: ms(6000), cap: 9 })
        },
        canStart: 44, canEvery: 36, canMax: 7,
        can: {
          fallFrames: 66, fallSpeed: .4, aimedChance: .6, jitter: 2.2,
          shape: { type: 'cylinder', radius: 1.5, yMin: -.5, yMax: 2.8 },
          explosion: {
            radius: 3.4, vertical: 3.2, damage: 8, knockback: { base: .24, scale: .0042 }, lift: { base: .24, scale: .0022 }, stun: 24,
            meterGain: 0, strength: 'heavy', fx: 'bean_big', hitstop: 6, cap: { key: 'can', max: 2 },
            shield: { damage: 30, push: .08, breakStun: 80, meterGain: 0 },
            shake: { amount: .35, scope: 'global', onShield: true },
            puddle: puddle({ kind: 'bean_ult', radius: 2.7, life: ms(6000), cap: 9 })
          }
        },
        finale: {
          radius: 8, vertical: 4.5, damage: 11, knockback: { base: .36, scale: .0052 }, lift: { base: .34, scale: .0022 }, stun: 34,
          meterGain: 0, strength: 'ultimate', fx: 'bean_finale', hitstop: 8,
          shield: { damage: 45, push: .1, breakStun: 90, meterGain: 0 },
          shake: { amount: .9, scope: 'global', onShield: true },
          puddles: 5, puddle: puddle({ kind: 'bean_ult', radius: 2.3, life: ms(6000), cap: 9 })
        }
      },
      eat: { frames: 170 },
      audio: { cast: null, dialogue: 'blue_ult', music: null }
    },

    /* personality (cosmetic) */
    personality: { sleepAfter: 0 },
    taunt: { frames: 150, animation: 'pants_pose' },
    ai: 'brawler'
  });
})();
