/* ==== characters/ice_llama/character.js — Ice Llama (PURE data) ====
   An eccentric, evasive doctor who is never around: an EVASIVE TACTICAL DOCTOR. Cartoon medicine, cardboard decoys and short validated teleports.
   Ratings (1..10): speed 7, power 7, attack speed 8, defense 6, range 8, recovery 9, crowd control 9, EVASIVENESS 10, unpredictability 10, difficulty 8.
   Relative to Neon Llama: ground speed 104% (competitive; well behind Green and Black, level with the roster average, never above Aqua's air), normal jump / double jump,
   good air control, weight 96%. His mobility is TELEPORTATION: short, aimable and validated (sim.safeSpot): never random, never outside the rim.
   DESIGN RULES
   * ATTENDANCE (0..100) means "how present he has been": landing attacks / medical projectiles / counters / fooling people with decoys fill it, a little for simply being in
     the fight (capped), and it DRAINS when he avoids combat, so hiding is never rewarded. Empowered Experimental Injection / Prescription / Surgery spend part of it at 75+.
   * Teleports are limited by cooldowns, a shared lock and the once-per-airtime rule; invulnerability is only the few frames of vanishing. Nothing here is graphic or realistic:
     syringes are giant cartoon props, capsules are fictional colours, surgery is an exaggerated cartoon swing on a cartoon table.
   * Slows share ONE channel (sim.applyStatus 'ice_slow'): strongest wins, never stacks, and the target is immune for a while afterwards.
   * No flatulence (Green), no corn vomiting (Red). Every number is in this file. */
(function () {
  const LR = globalThis.LR;
  const NEON = LR.characters.get('neon_llama');
  const ICE = 0x7fd8ff;
  const arc = { shape: 'arc', vertical: 1.8, facingDot: .15, close: .7 };
  const sph = { shape: 'sphere', facingDot: -1, close: 0 };
  const sh = (damage, push, breakStun) => ({ damage, push, breakStun: breakStun || 75, meterGain: 0 });
  LR.defineCharacter({
    id: 'ice_llama',
    name: 'Ice Llama',
    title: 'The Doctor Is Out',
    description: 'An eccentric doctor with questionable medical experiments and an even more questionable attendance record. Nobody knows whether he’ll actually show up, but when he finally does, everyone becomes a patient.',
    archetype: 'Evasive tactical doctor',
    color: ICE,
    accent: 0xcff3ff,
    portrait: { src: null, accent: '#7fd8ff' },
    body: { heightIn: 72, weightLb: 172 },
    tips: [
      'Click x3: Medical Malpractice. A reflex hammer, a stethoscope whip with extra reach, then a medical bag swing that launches. There are running and airborne versions too.',
      'Attendance: landing hits, medicine, counters and fooling people with decoys fill it; simply being in the fight adds a little. It DRAINS when you hide. 25 Might Show Up, 50 Actually Here (+5% power, better medicine and decoys), 75 Rare Appearance (+10%, EMPOWERED experimental attacks that spend some).',
      'Hold click: Experimental Injection. A readable windup, then a lunge with a giant cartoon syringe: big knockback and a small slow (Experimental Treatment). Dodge it and he is wide open.',
      'Q Questionable Prescription: throw a capsule. The colour of the NEXT one is shown on his hand: red = damage, blue = slow, yellow = knockback, purple = a small blast. G Emergency Surgery: a table, an oversized instrument and a short-range disrupting swing.',
      'V No-Show: vanish, leave a cardboard decoy that says "Couldn’t Make It", and reappear a few steps away in the direction you hold. Bots can be fooled. Attack a decoy and he punishes you.',
      'E Called Into Work: a pager buzzes, he shrugs and teleports in the direction you hold (up, too). The best escape in the game, once per airtime. Tap shield: Second Opinion. Be hit in the window and the decoy takes it while he counters from behind.',
      'F The Doctor Is Out: he leaves and the arena becomes an absurd hospital for about 9 seconds while you still move as a ghost: syringes drop on marked spots, tables slide, decoys act up. Then he finally arrives with a huge syringe on a marked spot: leave it.'
    ],
    combat: { sound: 'medical' },
    profile: {
      weapon: 'Reflex hammer, giant syringe, questionable pills',
      strengths: ['Status effects: slows and disruption', 'Evasive teleports and decoys', 'Clever counters'],
      weaknesses: ['Modest raw damage', 'Light: launched early', 'Needs good positioning'],
      stats: { melee: 5, ranged: 8, speed: 7, knockback: 5, durability: 5 },
      moves: [
        { cat: 'melee', name: 'Malpractice', input: 'attack', text: 'Reflex hammer, stethoscope whip, medical-bag launcher.' },
        { cat: 'charged', name: 'Experimental Injection', input: 'heavy', text: 'Charged syringe lunge: a brief, non-stacking slow.' },
        { cat: 'melee', name: 'Reflex Test', input: 'heavyUp', text: 'Charge + JUMP: an oversized reflex hammer that launches straight up.' },
        { cat: 'ranged', name: 'Questionable Prescription', input: 'ranged', text: 'Colour-coded capsules (blue slows); the next colour is shown.' },
        { cat: 'special', name: 'Emergency Treatment', input: 'special', text: 'Emergency Surgery: an area swing that also heals Ice 5%.' },
        { cat: 'special', name: 'Missing in Action (No-Show)', input: 'special2', text: 'Vanishes, leaves a cardboard decoy, reappears nearby.' },
        { cat: 'special', name: 'Called Into Work', input: 'splash', text: 'Aimed teleport; recovery once per airtime.' },
        { cat: 'special', name: 'Second Opinion', input: 'shield', text: 'Tap shield: decoy counter.' }
      ]
    },
    ratings: { speed: 7, power: 7, attackSpeed: 8, defense: 6, range: 8, recovery: 9, crowdControl: 9, evasiveness: 10, unpredictability: 10, difficulty: 8 },
    abilityText: [
      { name: 'Medical Malpractice (click)', text: 'A three-hit medical combination: a quick reflex hammer strike, an oversized stethoscope whip with extra reach, and a powerful medical bag swing that launches opponents. Directional, running and airborne versions.' },
      { name: 'Experimental Injection (hold)', text: 'Pulls out an enormous cartoon syringe of glowing ice-blue liquid and lunges. Substantial damage and knockback, and the fictional Experimental Treatment: a small, brief slow that never stacks. Stronger with Attendance. A readable windup: dodge or interrupt it.' },
      { name: 'Questionable Prescription (Q)', text: 'Throws oversized cartoon capsules: red (more damage), blue (a brief slowdown), yellow (more knockback) or purple (a small blast). The next colour is always shown before he throws it. All fictional substances, all about equally effective.' },
      { name: 'Emergency Surgery (G)', text: 'Summons a cartoon operating table under exaggerated surgical lights and swings an oversized instrument: a short-range area attack with moderate damage and knockback that disrupts anyone approaching. Landing it adds Attendance. The table vanishes shortly after.' },
      { name: 'No-Show (V)', text: 'Disappears in a burst of ice-blue particles, leaving a cardboard cutout with a sign that reads “Couldn’t Make It”, and reappears a short distance away in the direction held. The decoy attracts attention (bots can be fooled; people can see it is flat). Hitting it makes it collapse, and he punishes whoever did.' },
      { name: 'Called Into Work (E)', text: 'An exaggerated pager buzzes, he looks at it, shrugs and teleports in the direction you aim: strong horizontal and vertical recovery, usable in the air once per airtime, leaving an ice-blue afterimage. Validated: he can never land outside the arena. “Sorry, I’ve gotta work.”' },
      { name: 'Second Opinion (tap shield)', text: 'Prepares an experimental device. If someone attacks in the window, he vanishes, a decoy absorbs the hit, he reappears behind them and delivers a quick medical counter. If nobody does, he looks at the device and shakes his head, and he is open for a moment.' },
      { name: 'Never Around (passive)', text: 'Successful evasive teleports leave cardboard cutouts, appointment notices and messages (mostly cosmetic) and briefly improve his medical attacks. His Attendance Meter: the more he participates, the harder he hits.' }
    ],
    ultimateText: 'He examines an oversized clipboard under a dramatic hospital alarm, says “Sorry, boys. I can’t make it,” sets down a sign reading THE DOCTOR IS OUT and vanishes in a burst of ice-blue particles. The arena becomes an absurd temporary hospital for about 9 seconds: you stay in control as a translucent ghost with damage resistance (not invulnerable) while cartoon syringes strike marked areas, tables slide across the platforms, capsules bounce and cardboard decoys appear and sometimes attack. A huge device descends toward a marked spot. Then the alarms stop, a message reads ICE LLAMA HAS ARRIVED, and he lands with an enormous syringe for a big ice-blue shockwave: leave the marked area. “What’d I miss?”',

    appearance: {
      model: 'humanoid', scale: 1.0, widthMul: 1.0,
      hair: 0xe9f6ff, beard: false, tattoo: false, faceTexture: null, glow: null, props: [],
      held: null, shieldColor: ICE
    },

    stats: {
      speed: +(NEON.stats.speed * 1.04).toFixed(4),
      accel: { ground: .08, decel: .1, sprint: .04, air: .052, airDecel: .014 },               // responsive: quick starts and stops, good air control
      jumpVelocity: NEON.stats.jumpVelocity, doubleJumpVelocity: NEON.stats.doubleJumpVelocity, gravityScale: 1,
      weight: +(NEON.stats.weight * .93).toFixed(3),                                         // roster overhaul: durability 5
      reach: 1.04, knockbackResistance: 0
    },

    /* tap shield = Second Opinion (the generic `tapMove` hook); hold shield is a normal shield */
    shield: Object.assign({}, NEON.shield, {
      tapMove: { tap: 10, ability: 'second_opinion', cooldown: 260, window: 20, fizzleRecovery: 26, guard: 10, range: 3.8, behind: 1.9, att: 12,
        counter: { radius: 2.5, vertical: 2.4, damage: 6.5, knockback: { base: .24, scale: .0040 }, lift: { base: .14, scale: .0016 }, stun: 20, strength: 'heavy', fx: 'ice_counter', hitstop: 4, shield: sh(8, .05), shake: { amount: .32, scope: 'involved', onShield: true } } }
    }),

    /* LEFT CLICK x3: Medical Malpractice. HOLD: Experimental Injection (a lunging syringe). */
    moves: LR.moveset.standard({
      damage: 5.0,
      override: {
        combo: [
          { id: 'reflex_hammer', animation: 'ice1', windup: 4, active: 2, recovery: 8, chainFrom: 6, advance: { speed: .06, frames: 3 },
            hit: Object.assign({ damage: 2.8, range: 2.3, knockback: { base: .04, scale: .0014 }, lift: { base: .04, scale: 0 }, stun: 11, strength: 'light', shake: .1, fx: 'ice_1' }, arc) },
          { id: 'stethoscope_whip', animation: 'ice2', windup: 6, active: 3, recovery: 11, chainFrom: 8, advance: { speed: .05, frames: 3 },
            hit: Object.assign({ damage: 3.7, range: 3.1, knockback: { base: .08, scale: .0022 }, lift: { base: .05, scale: .0006 }, stun: 14, strength: 'medium', shake: .2, fx: 'ice_2' }, arc) },
          { id: 'medical_bag', animation: 'ice3', windup: 9, active: 4, recovery: 22, advance: { speed: .08, frames: 5 },
            hit: Object.assign({ damage: 7.6, range: 2.7, knockback: { base: .26, scale: .0044 }, lift: { base: .19, scale: .0024 }, stun: 24, strength: 'finisher', shake: .55, fx: 'ice_3' }, arc) }
        ],
        heavy: {
          id: 'experimental_injection', animation: 'iceinj', windup: 24, active: 5, recovery: 22, advance: null, armorRank: 0,
          fire: { ability: 'experimental_injection', at: [24] },                                       // the lunge goes off when the windup ends
          hit: Object.assign({ damage: 9.4, range: 3.1, knockback: { base: .22, scale: .0043 }, lift: { base: .12, scale: .0016 }, stun: 24, strength: 'heavy', shake: .5, fx: 'ice_inject' }, arc)
        },
        /* charge + JUMP: Reflex Test — the oversized reflex hammer, straight up */
        heavyUp: { id: 'reflex_test', animation: 'ice1', windup: 9, active: 5, recovery: 24,
          hit: { damage: 8.5, shape: 'sphere', range: 2.3, vertical: 1, above: 3.6, knockback: { base: .2, scale: .004 }, lift: { base: .2, scale: .0024 }, angle: 88, stun: 22, strength: 'heavy', shake: .45, fx: 'ice_hammer', sweet: { within: .4, dmg: 1.2, kb: 1.3 } } },
        run: { id: 'gurney_slide', animation: 'run_attack', windup: 5, active: 6, recovery: 18, cooldown: 50, advance: { speed: .27, frames: 10 },
          hit: Object.assign({ damage: 5.2, range: 2.5, knockback: { base: .15, scale: .0034 }, lift: { base: .14, scale: .0016 }, stun: 17, strength: 'medium', shake: .28, fx: 'ice_2' }, arc) },
        air: { id: 'bag_air', animation: 'ice_air', windup: 3, active: 5, recovery: 9, cooldown: 9, landingLag: 6, advance: null,
          hit: Object.assign({ damage: 4.4, range: 2.6, vertical: 2.2, knockback: { base: .11, scale: .0028 }, lift: { base: .07, scale: .0012 }, stun: 14, strength: 'medium', shake: .22, fx: 'ice_air' }, sph) },
        dodge: { duration: 13, recovery: 7, cooldown: 26, speed: .36 },                              // a rapid disappearance and reappearance (cosmetic)
        airDodge: { duration: 13, recovery: 5, hover: 5, speed: .32 }
      }
    }),

    /* Q: Questionable Prescription. A thrown capsule: the NEXT colour is visible beforehand. Four colours of about equal worth. */
    ranged: {
      ability: 'questionable_prescription', label: 'capsule', cooldown: 120, animation: 'icecap', windup: 10, fireAt: 10, recovery: 12, max: 6, empowerCost: 15, empowerDmg: .2, fan: .22,
      cap: { speed: .36, vy: .02, gravity: .003, life: 70, radius: .85,
        types: {
          red:    { damage: 8.4, knockback: { base: .19, scale: .0038 }, lift: { base: .11, scale: .0014 }, stun: 20, color: '#ff4d5e' },
          blue:   { damage: 5.2, knockback: { base: .15, scale: .0030 }, lift: { base: .09, scale: .0012 }, stun: 16, color: '#4da3ff', slow: { slow: .72, frames: 80, immune: 150 } },
          yellow: { damage: 5.6, knockback: { base: .31, scale: .0056 }, lift: { base: .17, scale: .0020 }, stun: 18, color: '#ffd84d' },
          purple: { damage: 6.4, knockback: { base: .20, scale: .0036 }, lift: { base: .12, scale: .0014 }, stun: 20, color: '#b66bff', radius: 2.3, vertical: 2.2 }
        },
        shield: sh(7, .04), shake: { amount: .2, scope: 'involved', onShield: false } },
      audio: { cast: 'ice_cap', hit: null }
    },

    /* G: Emergency Surgery. A table and an oversized instrument: a short-range area swing. */
    special: {
      ability: 'emergency_surgery', label: 'surgery', cooldown: 400, selfHeal: 5, /* Emergency Treatment: each operation patches Ice up by 5% (cooldown-limited) */ animation: 'icesurg', windup: 18, fireAt: 18, recovery: 22, missRecovery: 16, dist: 1.7, tableLife: 36, empowerCost: 20, empowerDmg: .2, empowerRadius: .15,
      hit: { radius: 2.7, vertical: 2.4, damage: 9, knockback: { base: .24, scale: .0042 }, lift: { base: .16, scale: .0020 }, stun: 22, strength: 'heavy', fx: 'ice_surgery', hitstop: 4, shield: sh(9, .05), shake: { amount: .4, scope: 'involved', onShield: true } },
      lamp: { life: 60, radius: 3.1, vertical: 2.2, slow: { slow: .86, frames: 40, immune: 160 }, max: 1 },     // the surgical light: approaching opponents are briefly disrupted (a small, non-stacking slow)
      audio: { cast: 'ice_surgery', hit: null }
    },

    /* V: No-Show. A decoy stays, he reappears a short validated distance away in the held direction. */
    special2: {
      ability: 'no_show', label: 'no-show', cooldown: 420, animation: 'icenoshow', windup: 6, fireAt: 6, recovery: 10, dist: 5.0, upH: 2.6, lock: 20, evadeRange: 4.2,
      decoy: { life: 300, max: 2, signs: ['Couldn’t Make It.'], bonusLife: .25 },
      audio: { cast: 'ice_noshow', hit: null }
    },

    /* E: Called Into Work. A pager, a shrug, a long aimable teleport (strong recovery, once per airtime). */
    splash: {
      ability: 'called_into_work', label: 'work', animation: 'icepager', recovery: true, cooldown: 300, animFrames: 0, landingLag: 6, windup: 12, tail: 10, dist: 10.5, up: .9, upH: 6.0, inv: 8, lock: 20,
      after: { life: 44 }, lineChance: .5, evadeRange: 4.2,
      audio: { cast: 'ice_pager', hit: null }
    },

    /* PASSIVE: Never Around (+ the Attendance Meter, cosmetics, voice) */
    passive: {
      ability: 'never_around',
      att: {
        max: 100, start: 20, empowerAt: 75, combatFrames: 300,
        gain: { hit: 2.4, heavy: 5, finisher: 3, capsule: 5, surgery: 8, counter: 12, decoy: 8, evade: 6 },
        gap: { hit: 6, capsule: 10, surgery: 30, counter: 60, decoy: 60, evade: 90 },
        presence: { range: 7, perSecond: 2.2, cap: 60 },                                            // being in the fight adds a little, never beyond Actually Here
        decay: { after: 240, perSecond: 4 },                                                          // hiding drains it
        cost: { injection: 25, capsule: 15, surgery: 20 }
      },
      levels: [
        { at: 0,  name: 'Missing Again',   dmg: 0,   med: 0,   tpCd: .10, decoy: 0 },
        { at: 25, name: 'Might Show Up',   dmg: 0,   med: 0,   tpCd: 0,   decoy: 0 },
        { at: 50, name: 'Actually Here',   dmg: .05, med: .06, tpCd: 0,   decoy: .25 },
        { at: 75, name: 'Rare Appearance', dmg: .10, med: .10, tpCd: 0,   decoy: .25 }
      ],
      evade: { window: 30, buff: .10, frames: 150, att: 6 },                                           // an evasive teleport past a real attack: a short medical-effectiveness bonus
      punish: { frames: 110, mul: .15 },                                                               // whoever attacked a decoy takes extra from his next hits for a moment
      treat: { slow: .88, frames: 130, immune: 130 },                                                  // Experimental Treatment (scaled by the medical effectiveness)
      never: { cd: 150, chance: .7, msgs: ['Couldn’t Make It.', 'Working Tonight.', 'Maybe Next Time.', 'On Call.', 'Something Came Up.', 'Sorry, Boys.'] },
      cosmetic: { gestureAfter: [300, 620], gestureFrames: [90, 150], laughChance: .3 },
      voice: {
        cd: [330, 660], hiCd: [240, 420], hiFrom: 70,
        lines: {
          sorry: "Sorry, boys. I can't make it.", work: "I've gotta work.", call: "I'm on call.", next: 'Maybe next time.', cameup: 'Something came up.', missed: "What'd I miss?",
          trust: "Trust me, I'm a doctor.", exper: 'This is experimental.', normal: "That's probably normal.", symp: 'Interesting symptoms.', second: "Let's get a second opinion.",
          never: "I haven't seen that before.", out: 'The doctor is out!', pressure: 'You might feel a little pressure.', nextyear: "I'll be there next year.",
          made: 'I actually made it this time!', interest: 'This should be interesting.', gottawork: "Sorry, I've gotta work."
        },
        groups: {
          idle: ['normal', 'symp', 'never', 'interest', 'exper'], tp: ['work', 'call', 'next', 'cameup'], inject: ['trust', 'pressure', 'exper'], cap: ['trust', 'exper', 'normal'],
          surgery: ['pressure', 'symp', 'interest'], noshow: ['next', 'cameup', 'nextyear', 'call'], counter: ['second', 'never', 'interest'], hurt: ['never', 'symp'],
          ko: ['made', 'missed', 'symp'], hi: ['interest', 'exper', 'trust', 'made']
        }
      },
      celebrate: { frames: 150 }
    },

    hudMeter: {
      label: 'ATTENDANCE', key: 'att', max: 100, icon: 'calendar', color: '#7fd8ff', empowerAt: 75,
      levels: [{ at: 0, name: 'Missing Again' }, { at: 25, name: 'Might Show Up' }, { at: 50, name: 'Actually Here' }, { at: 75, name: 'Rare Appearance' }]
    },

    /* F: The Doctor Is Out. Cutscene (clipboard, alarm, the line, the sign, the vanishing) -> ~9.3 s of FULL CONTROL as a ghost while a hospital runs amok (three phases,
       every hazard MARKED first) -> alarms stop, "ICE LLAMA HAS ARRIVED", a warned descent and a huge syringe slam. Damage resistance during it, never invulnerable;
       every hazard is capped per victim (no stun-lock, no guaranteed KO). */
    ultimate: {
      ability: 'doctor_is_out', name: 'The Doctor Is Out', meterMax: 100, chargeMult: 1.25, knockbackBoost: false, armor: .6,
      line: "Sorry, boys. I can't make it.",
      music: { beat: 22, bpm: 164, startAt: 70 },
      cutscene: {
        frames: 190, title: 'ICE LLAMA', accent: '#7fd8ff', lights: true, lightsFrom: 100, lightsTheme: 'ice',
        dialogue: "SORRY, BOYS. I CAN'T MAKE IT.", typeStart: 58, typeFrames: 34,
        animation: 'doctor_is_out', clipAt: 4, alarmAt: 24, lineAt: 58, signAt: 112, vanishAt: 154,
        camera: { startDist: 6.0, endDist: 4.6, lateral: .5, height: 1.6, zoomFrames: 185, fovFrom: 56, fovTo: 44 }
      },
      out: {
        frames: 560, phases: [0, 190, 390], resist: .35, speedUp: .04,
        devices: { every: [46, 60, 44], max: [4, 7, 10], life: 330, malfunctionFrom: 390, warn: 36, radius: 2.3, vertical: 2.2, damage: 5.2, knockback: { base: .18, scale: .0034 }, lift: { base: .12, scale: .0014 }, stun: 18, cap: 3 },
        decoys: { every: [70, 80, 54], max: [2, 3, 5], life: 240, attackEvery: [0, 140, 90], warn: 30, radius: 2.0, damage: 3.4, knockback: { base: .14, scale: .0030 }, lift: { base: .10, scale: .0012 }, stun: 14, cap: 4 },
        syringes: { every: [0, 92, 62], warn: 50, radius: 2.2, vertical: 2.4, damage: 9.2, knockback: { base: .24, scale: .0042 }, lift: { base: .18, scale: .0020 }, stun: 22, cap: 3, aim: .8 },
        tables: { every: [0, 150, 120], max: 2, speed: .17, life: 150, warn: 40, halfW: 1.5, halfL: 1.1, damage: 5.6, knockback: { base: .20, scale: .0036 }, lift: { base: .10, scale: .0014 }, stun: 18, mn: 24 },
        capsules: { every: [0, 120, 80], max: 4, damage: 4.6, radius: 1.8, speed: .22, vy: .15, gravity: .011, bounces: 3, life: 140, knockback: { base: .17, scale: .0032 }, lift: { base: .12, scale: .0014 }, stun: 16, cap: 3 },
        budget: 9                                                                                         // at most this many ultimate hazard hits on one victim in total
      },
      finale: {
        arrive: 40, fall: 44, warn: 90, radius: 7.4, vertical: 3.6, damage: 15.5, knockback: { base: .42, scale: .0056 }, lift: { base: .34, scale: .0030 }, stun: 36, shake: 1.0, endAtt: 45, celebrate: 130, hang: 11
      },
      audio: { cast: null, dialogue: 'ice_ult', music: 'ice_ult' }
    },

    taunt: { frames: 130, animation: 'ice_taunt' },
    personality: { sleepAfter: 0 },
    ai: 'ice'
  });

})();
