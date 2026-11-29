/* ==== characters/aqua_llama/character.js — Aqua Llama (PURE data) ====
   A laid-back stoner, tire-shop owner and fearless daredevil: an EXPLOSIVE AERIAL DAREDEVIL. Cartoon dynamite, automotive tires and absurd stunts.
   Ratings (1..10): speed 8, AERIAL MOBILITY 10, power 8, attack speed 8, defense 4, range 8, recovery 10, crowd control 8, unpredictability 10, difficulty 8.
   Relative to Neon Llama: ground speed 109% (slightly above the roster average, well behind Green and Black), jump + double jump about 20% higher, the best
   air control in the roster, but weight 88% and knockback resistance -7% (fragile: strong hits send him far).
   DESIGN RULES
   * ADRENALINE (0..100) rewards skilled AERIAL COMBAT: aerial hits, aerial combos, dynamite / tire / Full Send hits, aerial dodges, flip landings and
     dangerous recoveries. EVERY source except a dangerous recovery needs recent combat, so jumping around alone never fills it. It also cools off.
     Empowered Dynamite Delivery / Tire Shop Special / Full Send consume a part of it at 75+. Reset when he loses a life.
   * Flips are COSMETIC: the sim never rotates a hit capsule. Dynamite / tires / smoke are fictional arcade props with fixed rules, never realistic.
   * Light Weight is a short comedic stumble (a brief non-graphic cartoon retch). No corn (Red), no flatulence (Green).
   * Smoke Break is a cartoon cloud: never impairs anyone's controls or vision of the arena, and there is no intoxication mechanic.
   * Highway to Hell: an arcade stunt car you steer, with caps on everything (no stun-lock, no guaranteed elimination). Every number is in this file. */
(function () {
  const LR = globalThis.LR;
  const NEON = LR.characters.get('neon_llama');
  const AQUA = 0x2fd6d0;
  const arc = { shape: 'arc', vertical: 1.8, facingDot: .15, close: .7 };
  const sph = { shape: 'sphere', facingDot: -1, close: 0 };
  const sh = (damage, push, breakStun) => ({ damage, push, breakStun: breakStun || 75, meterGain: 0 });
  LR.defineCharacter({
    id: 'aqua_llama',
    name: 'Aqua Llama',
    title: 'Highway to Hell',
    description: 'A laid-back stoner, tire shop owner, and fearless daredevil who can survive spectacular explosions and impossible automotive stunts but can’t handle a single beer. Armed with dynamite, automotive tires, and absolutely no regard for gravity, Aqua Llama is always ready to send it.',
    archetype: 'Explosive aerial daredevil',
    color: AQUA,
    accent: 0x8afff2,
    portrait: { src: null, accent: '#2fd6d0' },
    body: { heightIn: 70, weightLb: 168 },
    tips: [
      'Click x4: Stunt Combo. A punch, a spinning kick, a backflip kick, then a heel strike that launches. The last two hit while he hops: follow up in the air.',
      'Aerial attacks fast and often: hitting people in the air, chaining 3 aerial hits, air dodges and flip landings all fill the Adrenaline Meter. Jumping around alone does nothing.',
      'Adrenaline: 25 Getting Sendy (+5% aerial damage, better air acceleration), 50 Full Send (+10%, +5% air speed, stronger explosions), 75 Certified Daredevil (+15%, +10% air speed, EMPOWERED explosives that spend some Adrenaline).',
      'Hold click: Dynamite Delivery. A lit stick that arcs, bounces and blows up after a short, blinking fuse. Aim with the camera (look up for more arc). Dodge it, and he is wide open.',
      'Q Tire Shop Special: roll (or throw, in the air) a tire that gains speed and bounces off the rim. G Light Weight: a beer, a retch, and a stumble backward with a short invulnerable hop. V Smoke Break: a puff and a small smoke cloud; stand in it for a bit of defence.',
      'E Full Send: toss dynamite down and ride the blast. Aim it; the best recovery in the game, once per airtime. Tap shield: Tire Bounce. Hit in the window and the tire bounces him away and everyone nearby backward.',
      'F Highway to Hell: you steer an aqua stunt car for about 9 seconds: jump (tap jump twice for a barrel roll), click to throw dynamite. Then the car is launched at a marked spot: leave it before it lands.'
    ],
    combat: { sound: 'explosive' },
    profile: {
      weapon: 'Dynamite, tires and a lot of nerve',
      strengths: ['Best aerial movement in the game', 'Explosives with real physics (bounces, fuses)', 'Huge recovery (Full Send)'],
      weaknesses: ['Light and fragile', 'Explosives are telegraphed', 'Modest grounded melee'],
      stats: { melee: 6, ranged: 9, speed: 9, knockback: 8, durability: 5 },
      moves: [
        { cat: 'melee', name: 'Backflip Kick (Stunt Combo)', input: 'attack', text: 'Punch, spin kick, backflip kick, heel strike: carries into the air.' },
        { cat: 'ranged', name: 'Dynamite Toss', input: 'heavy', text: 'Hold: a bouncing stick of dynamite on a visible fuse.' },
        { cat: 'ranged', name: 'Tire Shop Special', input: 'ranged', text: 'A rolling tire that speeds up and bounces.' },
        { cat: 'special', name: 'Reckless Launch (Full Send)', input: 'splash', text: 'Rides an explosion: aerial attack and huge recovery.' },
        { cat: 'special', name: 'Beer Rejection (Light Weight)', input: 'special', text: 'Swigs, retches, hops back and shoves foes away.' },
        { cat: 'special', name: 'Smoke Break', input: 'special2', text: 'Small smoke screen and a hop back.' },
        { cat: 'special', name: 'Tire Bounce', input: 'shield', text: 'Tap shield: a tire absorbs a hit and bounces him away.' }
      ]
    },
    ratings: { speed: 8, aerial: 10, power: 8, attackSpeed: 8, defense: 4, range: 8, recovery: 10, crowdControl: 8, unpredictability: 10, difficulty: 8 },
    abilityText: [
      { name: 'Stunt Combo (click)', text: 'A four-hit acrobatic combination: a quick punch, a spinning kick, a backflip kick and a powerful heel strike with big knockback. The last hits carry him into the air, so grounded combos flow into aerial ones. Directional, running and airborne attacks too.' },
      { name: 'Dynamite Delivery (hold)', text: 'Pulls out a huge cartoon stick of dynamite, lights the sparkling fuse and lobs it. It bounces briefly, blinks, and explodes after a short telegraphed delay with an aqua blast. More powerful with Adrenaline. Plenty of time to dodge; a miss leaves him a little exposed.' },
      { name: 'Tire Shop Special (Q)', text: 'Pulls out a big tire and rolls it across the battlefield (or throws it from the air). It gains speed, bounces off platforms and the rim, knocks opponents back once each, then vanishes. Faster when empowered.' },
      { name: 'Light Weight (G)', text: 'Takes a few swigs of beer, immediately goes green, retches (briefly, cartoon-style) and stumbles backward in an exaggerated evasive hop that shoves nearby opponents. Short and funny; not a damage move.' },
      { name: 'Smoke Break (V)', text: 'A relaxed puff from a cartoon joint and an exaggerated cloud: a small smoke screen and a little hop back to reposition. Standing in it gives a bit of defence and speed. It never obscures the arena or affects anyone’s controls.' },
      { name: 'Full Send (E)', text: 'Tosses dynamite down and rides the arcade explosion through the air with flips and spins: aimable, huge vertical and horizontal recovery (once per airtime), damages anyone near the blast, leaves an aqua trail and flows into aerial attacks.' },
      { name: 'Tire Bounce (tap shield)', text: 'Holds a big tire in front of himself. If someone attacks in the window, the tire absorbs it and bounces him away, shoving nearby opponents backward, with a chance to follow up in the air. If nobody does, he bounces the tire on the ground.' },
      { name: 'Professional Daredevil (passive)', text: 'Adrenaline Meter: risky aerial moves charge it and it powers up his aerial attacks and explosives. Combos in the air, recovering from below the stage, and air dodges (which also keep his momentum) earn extra. He occasionally flips for fun while moving.' }
    ],
    ultimateText: 'He lights a stick of dynamite, smiles, and tosses it behind himself. The blast reveals an oversized aqua stunt car and he backflips into the driver’s seat as an original rock soundtrack kicks in. For about 9 seconds you steer the car: burnout, full send, no brakes. Jump (and barrel roll), ram opponents, and throw dynamite while tires bounce around the arena. Then he launches the car off a giant ramp toward a clearly marked target, bails out with backflips, and the car explodes in an expanding aqua shockwave. He lands in a hero pose, tries one sip of beer, and shrugs.',

    appearance: {
      model: 'humanoid', scale: 1.0, widthMul: 1.0,
      hair: 0x2a1a10, beard: false, tattoo: false, faceTexture: null, glow: null, props: [],
      held: null, shieldColor: AQUA
    },

    stats: {
      speed: +(NEON.stats.speed * 1.13).toFixed(4),                                         // roster overhaul: speed 9
      accel: { ground: .074, decel: .09, sprint: .038, air: .056, airDecel: .014 },            // the best air control: quick direction changes in midair
      jumpVelocity: .315, doubleJumpVelocity: .315, gravityScale: .96,
      weight: +(NEON.stats.weight * .88).toFixed(3),
      reach: 1.04, knockbackResistance: -.07
    },

    /* tap shield = Tire Bounce (the generic `tapMove` hook); hold shield is a normal (slightly smaller) shield */
    shield: Object.assign({}, NEON.shield, {
      max: +(NEON.shield.max * .92).toFixed(1),
      tapMove: { tap: 10, ability: 'tire_bounce', cooldown: 200, window: 18, fizzleRecovery: 16, guard: 14, range: 3.4, adr: 5,
        bounce: { back: .30, vy: .21 },
        blast: { radius: 3.2, vertical: 2.4, damage: 4.5, knockback: { base: .26, scale: .0038 }, lift: { base: .14, scale: .0016 }, stun: 18, strength: 'splash', fx: 'aqua_bounce', hitstop: 4, shield: sh(7, .05), shake: { amount: .35, scope: 'involved', onShield: true } } }
    }),

    /* LEFT CLICK x4: Stunt Combo. HOLD: Dynamite Delivery (a thrown bomb; the move itself has no hit sphere). */
    moves: LR.moveset.standard({
      damage: 5.0,
      override: {
        combo: [
          { id: 'stunt_punch', animation: 'aq1', windup: 4, active: 2, recovery: 8, chainFrom: 6, advance: { speed: .06, frames: 3 },
            hit: Object.assign({ damage: 2.9, range: 2.3, knockback: { base: .04, scale: .0014 }, lift: { base: .04, scale: 0 }, stun: 11, strength: 'light', shake: .1, fx: 'aq_1' }, arc) },
          { id: 'spin_kick', animation: 'aq2', windup: 6, active: 3, recovery: 10, chainFrom: 8, advance: { speed: .07, frames: 4 },
            hit: Object.assign({ damage: 3.8, range: 2.6, knockback: { base: .08, scale: .0022 }, lift: { base: .05, scale: .0006 }, stun: 14, strength: 'medium', shake: .2, fx: 'aq_2' }, arc) },
          { id: 'backflip_kick', animation: 'aq3', windup: 7, active: 3, recovery: 11, chainFrom: 9, advance: { speed: .04, frames: 3 }, fire: { ability: 'stunt_combo', at: [4] },
            hit: Object.assign({ damage: 4.6, range: 2.5, knockback: { base: .10, scale: .0026 }, lift: { base: .16, scale: .0016 }, stun: 16, strength: 'medium', shake: .25, fx: 'aq_3' }, arc) },
          { id: 'heel_strike', animation: 'aq4', windup: 9, active: 4, recovery: 22, advance: { speed: .08, frames: 5 }, fire: { ability: 'stunt_combo', at: [3] },
            hit: Object.assign({ damage: 8.0, range: 2.6, knockback: { base: .27, scale: .0044 }, lift: { base: .2, scale: .0024 }, stun: 24, strength: 'finisher', shake: .55, fx: 'aq_4' }, arc) }
        ],
        heavy: {
          id: 'dynamite_delivery', animation: 'aqdyn', windup: 26, active: 2, recovery: 22, missRecovery: 0, advance: null, armorRank: 0, hit: null,
          fire: { ability: 'dynamite_delivery', at: [26] }
        },
        run: { id: 'slide_kick', animation: 'run_attack', windup: 5, active: 6, recovery: 18, cooldown: 50, advance: { speed: .27, frames: 10 },
          hit: Object.assign({ damage: 5.4, range: 2.4, knockback: { base: .15, scale: .0034 }, lift: { base: .14, scale: .0016 }, stun: 17, strength: 'medium', shake: .28, fx: 'aq_2' }, arc) },
        air: { id: 'stunt_air_kick', animation: 'aq_air', windup: 3, active: 5, recovery: 9, cooldown: 9, landingLag: 6, advance: null,
          hit: Object.assign({ damage: 4.6, range: 2.5, vertical: 2.2, knockback: { base: .11, scale: .0028 }, lift: { base: .07, scale: .0012 }, stun: 14, strength: 'medium', shake: .22, fx: 'aq_air' }, sph) },
        dodge: { duration: 12, recovery: 7, cooldown: 28, speed: .36 },                                   // a rapid acrobatic roll
        airDodge: { duration: 13, recovery: 5, hover: 6, speed: .34 }
      }
    }),

    /* Q: Tire Shop Special. A rolling tire (a thrown one in the air): gains speed, bounces off platforms and the rim, hits each opponent ONCE, then goes. */
    ranged: {
      ability: 'tire_shop_special', label: 'tire', cooldown: 330, animation: 'aqtire', windup: 12, fireAt: 12, recovery: 14, empowerCost: 20, empowerSpeed: 1.3, empowerDmg: .2, maxTires: 2,
      tire: { speed: .20, max: .42, accel: .006, life: 200, radius: .85, gravity: .011, vy: .0, airVy: .06, bounces: 3, margin: 1.1, mn: 12,
        hit: { damage: 7.0, knockback: { base: .2, scale: .0034 }, lift: { base: .16, scale: .0016 }, stun: 20, strength: 'medium', fx: 'aqua_tire', hitstop: 4,
          shield: sh(8, .04), shake: { amount: .22, scope: 'involved', onShield: false } } },
      audio: { cast: 'aqua_tire', hit: null }
    },

    /* G: Light Weight. A beer, a retch, a stumble backward: a short dodge with a tiny shove; cooldown balanced; NOT an offensive move. */
    special: {
      ability: 'light_weight', label: 'beer', cooldown: 540, animation: 'aqbeer', windup: 34, fireAt: 30, recovery: 16, armorRank: 1, armorDmg: .8, inv: 14, back: .30, hop: .10,
      disrupt: { radius: 2.8, vertical: 2.2, damage: 1.5, knockback: { base: .09, scale: .002 }, lift: { base: .05, scale: 0 }, stun: 12, strength: 'light', fx: 'aqua_puke', hitstop: 2, shield: sh(1, .02), shake: { amount: .08, scope: 'involved', onShield: false } },
      audio: { cast: 'aqua_beer', hit: null }
    },

    /* V: Smoke Break. A puff and a smoke cloud; a small hop to reposition; a bit of defence while standing in it. Nothing is obscured or impaired. */
    special2: {
      ability: 'smoke_break', label: 'smoke', cooldown: 600, animation: 'aqsmoke', windup: 22, fireAt: 20, recovery: 14, back: .14, hop: .06,
      smoke: { radius: 2.5, life: 200, max: 2, res: .15, speed: .06, vertical: 2.2 },
      audio: { cast: 'aqua_smoke', hit: null }
    },

    /* E: Full Send. A dynamite blast under his feet rockets him along the aim (once per airtime): the best recovery in the game. */
    splash: {
      ability: 'full_send', label: 'send', animation: 'aqsend', recovery: true, cooldown: 300, animFrames: 0, landingLag: 8, steer: .05, inv: 0, empowerCost: 20, empowerDmg: .3, empowerBoost: .2,
      ground: { windup: 5, active: 22, recovery: 10, speed: .30, vy: .13, up: .20, missRecovery: 22 },
      air: { windup: 4, active: 24, recovery: 8, speed: .34, vy: .15, up: .22, missRecovery: 16 },
      blast: { radius: 2.9, vertical: 2.4, damage: 7.5, knockback: { base: .22, scale: .0038 }, lift: { base: .18, scale: .002 }, stun: 20, strength: 'heavy', fx: 'aqua_fs', hitstop: 4, shield: sh(9, .05), shake: { amount: .4, scope: 'involved', onShield: true } },
      audio: { cast: 'aqua_send', hit: null }
    },

    /* PASSIVE: Professional Daredevil (+ the Adrenaline Meter, cosmetics, voice) */
    passive: {
      ability: 'professional_daredevil',
      adr: {
        max: 100, start: 0, empowerAt: 75,
        gain: { airHit: 4, airCombo: 7, flipLand: 3, airDodge: 4, dynamite: 6, tire: 5, fullSend: 8, recover: 8, bounce: 5 },
        cost: { dynamite: 25, tire: 20, fullSend: 20 },
        combatFrames: 300,                                    // every source except a dangerous recovery needs a combat in the last 5 s
        flipAirFrames: 28, flipCd: 90, dodgeCd: 90, airChainWindow: 80, airChainNeed: 3, recoverCd: 300, momentumFrames: 40, momentum: .06,
        decay: { after: 420, perSecond: 2.0 }                 // a slow cool-off when nothing is happening
      },
      levels: [
        { at: 0,  name: 'Chilling',            air: 0,   accel: 0,   speed: 0,   boomKb: 0,   boomDmg: 0 },
        { at: 25, name: 'Getting Sendy',       air: .05, accel: .25, speed: 0,   boomKb: 0,   boomDmg: .04 },
        { at: 50, name: 'Full Send',           air: .10, accel: .25, speed: .05, boomKb: .12, boomDmg: .08 },
        { at: 75, name: 'Certified Daredevil', air: .15, accel: .25, speed: .10, boomKb: .20, boomDmg: .14 }
      ],
      airBase: .06,                                           // the air itself is his element: a little extra air speed at every level
      smoke: { res: .15, speed: .06 },
      hop: { vy: .15 },                                       // the backflip kick / heel strike carry him up
      cosmetic: { flipChance: .35, flipAfter: [240, 480], gestureAfter: [360, 700], gestureFrames: [90, 150] },
      voice: {
        cd: [330, 660], hiCd: [240, 420], hiFrom: 62,
        lines: {
          send: 'FULL SEND!', watch: 'Watch this!', land: 'I can land that.', fine: "That's probably fine.", see: "Let's see what happens.", tires: 'Needs new tires.', guy: 'I got a guy for that.',
          goodtire: "That's a good tire.", light: 'Light it up!', beer1: "I shouldn't have had that beer.", beer2: 'One beer was enough.', good: "I'm good, man.", nobrakes: 'No brakes!',
          sick: 'That was sick!', flip: "Let's do another flip!", highway: 'HIGHWAY TO HELL!', sendit: 'Send it!'
        },
        groups: {
          idle: ['fine', 'see', 'tires', 'guy', 'goodtire', 'good'], jump: ['flip', 'sendit', 'watch'], dyn: ['light', 'watch', 'see'], tire: ['goodtire', 'tires', 'guy'],
          fs: ['send', 'sendit', 'land'], beer: ['beer1', 'beer2', 'good'], ko: ['sick', 'land'], hurt: ['fine', 'good'], hi: ['send', 'nobrakes', 'flip', 'sendit'], smoke: ['good', 'fine']
        }
      },
      celebrate: { frames: 150 }
    },

    hudMeter: {
      label: 'ADRENALINE', key: 'adr', max: 100, icon: 'speedo', color: '#2fd6d0', empowerAt: 75,
      levels: [{ at: 0, name: 'Chilling' }, { at: 25, name: 'Getting Sendy' }, { at: 50, name: 'Full Send' }, { at: 75, name: 'Certified Daredevil' }]
    },

    /* F: Highway to Hell. Cutscene (dynamite, car reveal, backflip into the seat) -> ~8.3 s of an ARCADE STUNT CAR you steer (three phases) -> a ramp launch,
       the car flies at a marked target while he bails out -> the car explodes. The car never stun-locks (per-victim gap + budget) and never guarantees a KO. */
    ultimate: {
      ability: 'highway_to_hell', name: 'Highway to Hell', meterMax: 100, chargeMult: 1.25, knockbackBoost: false, armor: .5,
      line: 'HIGHWAY TO HELL!',
      music: { beat: 24, bpm: 150, startAt: 140 },
      cutscene: {
        frames: 200, title: 'AQUA LLAMA', accent: '#2fd6d0', lights: true, lightsFrom: 80, lightsTheme: 'aqua',
        dialogue: 'HIGHWAY TO HELL!', typeStart: 168, typeFrames: 22,
        animation: 'highway_to_hell', pullAt: 10, lightAt: 30, smileAt: 62, throwAt: 86, boomAt: 98, flipAt: 128, seatAt: 160, revAt: 176,
        camera: { startDist: 6.2, endDist: 5.0, lateral: .6, height: 1.7, zoomFrames: 190, fovFrom: 58, fovTo: 46 }
      },
      drive: {
        frames: 420, phases: [0, 130, 280],                                // Burnout / Full Send / No Brakes
        speed: [.30, .38, .46], turn: [.075, .085, .095], accel: .06, jump: .30, gravity: .012, hitR: 2.6, vertical: 2.3, edge: 1.1,
        hit: { damage: [7, 8.5, 10], knockback: { base: [.22, .26, .30], scale: .0036 }, lift: { base: .16, scale: .0016 }, stun: 18, strength: 'heavy', fx: 'aqua_car', shield: sh(10, .05), shake: { amount: .3, scope: 'involved', onShield: true } },
        gap: 36, budget: 36,                                                // per victim: at least 36 frames between car hits and at most 36% from the car in total
        tire: { every: [0, 64, 40], max: 4, speed: .26, rollMax: .40, life: 170, mn: 14 },
        dyn: { cd: 34, auto: [0, 100, 56], max: 5 },                        // manual dynamite (click) + automatic volleys from phase 2
        beat: 24, shake: [.06, .1, .16], burnout: 40
      },
      finale: {
        ramp: 24, fly: 92, radius: 7.6, expand: 22, vertical: 3.4, damage: 15.5, knockback: { base: .42, scale: .0056 }, lift: { base: .34, scale: .003 }, stun: 36, shake: 1.0, endAdr: 16, celebrate: 160, tires: 6,
        tire: { speed: .34, rollMax: .40, life: 120, mn: 14 }
      },
      boom: { radius: 2.7, vertical: 2.4, damage: 8.5, knockback: { base: .2, scale: .0036 }, lift: { base: .16, scale: .002 }, stun: 18, strength: 'splash', fx: 'aqua_boom', hitstop: 3, cap: { key: 'aqd', max: 3 }, shield: sh(8, .04), shake: { amount: .25, scope: 'involved', onShield: false } },
      audio: { cast: null, dialogue: 'aqua_ult', music: 'aqua_ult' }
    },

    /* Dynamite (shared by the heavy, the ultimate and Full Send's toss): a thrown, bouncing, TIMED bomb: it blinks for the last `warn` frames of the fuse */
    dynamite: {
    speed: .30, vy: .115, gravity: .0105, fuse: 56, warn: 26, bounces: 3, e: .42, keep: .72, rest: .8, max: 2,
    boom: { radius: 3.0, vertical: 2.4, damage: 12.5, knockback: { base: .26, scale: .0042 }, lift: { base: .24, scale: .0026 }, stun: 24, strength: 'heavy', fx: 'aqua_boom', hitstop: 4, shield: sh(12, .06), shake: { amount: .5, scope: 'involved', onShield: true } },
    empowerDmg: .25, empowerRadius: .2, ultSpeed: .34
  },

    taunt: { frames: 130, animation: 'aqua_taunt' },
    personality: { sleepAfter: 0 },
    ai: 'aqua'
  });

})();
