/* ==== characters/blank_llama/character.js — Clear Llama, the 12th main (PURE data) ====
   A precision-based tactical fighter who has calculated every outcome... until the Heineken and a crooked floating shelf.  Provisional numbers.
     * EFFICIENCY (f.p.eff, 0-30 = % faster cooldown recovery): landing a DIFFERENT kind of attack than the last one you landed (scimitar combo, Shelf Smash,
       Spreadsheet Toss, the golem, the grid, the counter) adds +6%; repeating the same attack adds nothing. Capped at 30%; it drains if you stop alternating.
     * LMB Rune Scimitar combo (Tick Manipulation / Calculated Risk); HOLD = Shelf Smash (a floating shelf swung like a club; a FULL charge shatters it on impact for big knockback);
       Q Spreadsheet Toss (three spinning spreadsheets, aim-tracked); G RuneScape Summon (a crystalline golem that walks to the nearest foe and punches with a readable windup);
       V Tactical Planning (a spreadsheet grid on the floor: slows, and chips anyone inside); E Home Teleport (a RuneScape-style teleport in the held direction, recovery once per airtime);
       tap shield = Perfectly Calculated (a counter window; #ERROR! when it fails).
     * F The Shelving Incident: a cutscene (desk, a perfect spreadsheet, ONE Heineken chugged, errors, the laptop slams shut) -> a large recreation of Red Llama's parents' bathroom across
       the arena and ~11 s of FULL control tearing it apart -> The Final Shelf: a chain-reaction collapse of every shelf and fixture -> a WARNED, devastating impact.
       The chug in this cutscene is the only drinking in his kit. The bathroom is all non-solid props: it can never trap anyone or block a recovery route.
   No flatulence (Green's) and no corn vomiting (Red's) here.  Every number below is provisional. */
(function () {
  const LR = globalThis.LR;
  const NEON = LR.characters.get('neon_llama');
  const GREY = 0xcfd8dc;
  const arc = { shape: 'arc', vertical: 1.9, facingDot: .15, close: .8 };
  const wide = { shape: 'arc', vertical: 2.2, facingDot: -.35, close: 1.4 };
  const sph = { shape: 'sphere', facingDot: -1, close: 0 };
  const sh = (damage, push, breakStun) => ({ damage, push, breakStun: breakStun || 75, meterGain: 0 });
  const SP = +(NEON.stats.speed * .98).toFixed(4);

  /* ---- the drunk form's kit (FORM `drunk`) ---- */
  const drunkMoves = LR.moveset.standard({
    damage: 7,
    override: {
      combo: [
        { id: 'shelf_swing', animation: 'bswing', windup: 8, active: 3, recovery: 12, chainFrom: 10, advance: { speed: .07, frames: 4 },
          hit: Object.assign({ damage: 5.4, range: 3.2, knockback: { base: .1, scale: .0028 }, lift: { base: .05, scale: .0006 }, stun: 15, strength: 'medium', shake: .3, fx: 'blank_shelf' }, wide) },
        { id: 'shelf_uppercut', animation: 'bupper', windup: 9, active: 3, recovery: 13, chainFrom: 11, advance: { speed: .06, frames: 4 },
          hit: Object.assign({ damage: 6.8, range: 3.2, vertical: 2.6, knockback: { base: .14, scale: .0034 }, lift: { base: .18, scale: .0020 }, stun: 18, strength: 'medium', shake: .4, fx: 'blank_shelf' }, arc) },
        { id: 'shelf_slam', animation: 'bslam', windup: 12, active: 4, recovery: 24, advance: null,
          hit: Object.assign({ damage: 9.4, range: 3.4, vertical: 1.8, knockback: { base: .26, scale: .0046 }, lift: { base: .2, scale: .0024 }, stun: 26, strength: 'finisher', shake: .7, fx: 'blank_shelf_slam' }, sph) }
      ],
      heavy: { id: 'shelf_removal', animation: 'brip', windup: 24, active: 5, recovery: 26, advance: null, armorRank: 0, missRecovery: 22,
        hit: Object.assign({ damage: 12.4, range: 4.0, knockback: { base: .3, scale: .0052 }, lift: { base: .16, scale: .0018 }, stun: 28, strength: 'heavy', shake: .8, fx: 'blank_shelf_heavy' }, wide) },
      run: { id: 'shelf_rush', animation: 'run_attack', windup: 4, active: 8, recovery: 20, cooldown: 60, advance: { speed: .3, frames: 11 },
        hit: Object.assign({ damage: 6.4, range: 3.0, knockback: { base: .2, scale: .0038 }, lift: { base: .12, scale: .0012 }, stun: 18, strength: 'medium', shake: .35, fx: 'blank_shelf' }, arc) },
      air: { id: 'shelf_air', animation: 'air_attack', windup: 4, active: 6, recovery: 10, cooldown: 12, landingLag: 8, advance: null,
        hit: Object.assign({ damage: 5.2, range: 3.2, vertical: 2.6, knockback: { base: .14, scale: .003 }, lift: { base: .08, scale: .0012 }, stun: 16, strength: 'medium', shake: .25, fx: 'blank_shelf' }, sph) },
      dodge: { duration: 12, recovery: 8, cooldown: 24, speed: .3 },
      airDodge: { duration: 13, recovery: 6, hover: 5, speed: .27 }
    }
  });

  LR.defineCharacter({
    id: 'blank_llama',
    name: 'Clear Llama',
    title: 'The Shelving Incident',
    description: 'A meticulous spreadsheet enthusiast and RuneScape fanatic who calculates every possible outcome. He swings floating shelves, throws spreadsheets, summons a crystal golem and plans the battlefield on a grid. Give him one Heineken and a poorly installed floating shelf, however, and all calculations go out the bathroom window.',
    archetype: 'Precision-based tactical fighter',
    color: 0xc7ccd1,                                                                      // neutral placeholder until the colour is finalised
    accent: 0xe8ecef,
    /* Tick Manipulation + Calculated Risk: press the next combo hit within 5 frames of the chain opening (no mashing) for a PERFECT TICK:
       it skips 3 windup frames and stacks Calculated Risk (+7% damage / +8% knockback per stack, max 3). A whiffed combo hit, getting hit,
       or 2.5 s without a perfect tick drops the stacks. */
    combat: { sound: 'rune', tick: { window: 5, skip: 3, max: 3, dmg: .07, kb: .08, keep: 150 } },
    profile: {
      weapon: 'Rune scimitar, a floating shelf, spreadsheets, a crystal golem',
      strengths: ['Fastest blade combo in the roster', 'Shelf Smash shatters for huge knockback at full charge', 'Zoning tools: golem, grid and spreadsheets', 'Mixing attacks speeds every cooldown up'],
      weaknesses: ['Rewards precision: mashing gets nothing extra', 'Average weight and power', 'Failed counters leave him wide open', 'Shelf Smash is slow to charge'],
      stats: { melee: 7, ranged: 7, speed: 7, knockback: 7, durability: 6 },
      moves: [
        { cat: 'melee', name: 'Rune Scimitar', input: 'attack', text: 'Two lightning-fast slashes, a calculator strike, then a laptop launcher.' },
        { cat: 'charged', name: 'Shelf Smash', input: 'heavy', text: 'Swings a floating shelf. Full charge: the shelf shatters on impact for huge knockback.' },
        { cat: 'ranged', name: 'Spreadsheet Toss', input: 'ranged', text: 'Three spinning spreadsheets that follow your aim.' },
        { cat: 'special', name: 'RuneScape Summon', input: 'special', text: 'A crystalline golem that hunts the nearest foe for a few seconds.' },
        { cat: 'special', name: 'Tactical Planning', input: 'special2', text: 'A spreadsheet grid on the floor: slows and chips anyone in it.' },
        { cat: 'special', name: 'Efficiency', input: 'passive', text: 'Land different attacks in turn: cooldowns recover up to 30% faster.' },
        { cat: 'special', name: 'Tick Manipulation', input: 'passive', text: 'Time the next combo hit right as it opens: a PERFECT TICK skips windup.' },
        { cat: 'special', name: 'Home Teleport', input: 'splash', text: 'A rune-circle teleport in the held direction; air recovery once per airtime.' },
        { cat: 'special', name: 'Perfectly Calculated', input: 'shield', text: 'Tap shield: a counter. A wrong read shows #ERROR!' }
      ]
    },
    tips: ['Rune Scimitar: press the next hit right as the previous one can chain (not before). A PERFECT TICK is faster and stacks Calculated Risk.', 'Shelf Smash: hold to full charge (the shelf glows) and it SHATTERS on impact for massive knockback.',
      'Efficiency only grows when the attack that lands is DIFFERENT from the last one: scimitar, shelf, spreadsheets, golem, grid, counter. Mix them up.', 'Drop the Tactical Planning grid where they want to stand, then send the golem in.',
      'A failed Perfectly Calculated shows #ERROR! and leaves him open: use it as a read, not a habit.', 'During The Shelving Incident the final collapse is always WARNED: get out of the marked circle.'],
    ratings: { speed: 7, power: 7, attackSpeed: 8, defense: 7, range: 8, recovery: 8, crowdControl: 8, unpredictability: 8, difficulty: 7 },
    abilityText: [
      { name: 'Rune Scimitar (click)', text: 'Two fast scimitar slashes, a calculator strike, then a laptop swing that launches. Time each press for a PERFECT TICK.' },
      { name: 'Shelf Smash (hold)', text: 'Swings a floating shelf like a club. Charging adds damage, reach and knockback; a FULL charge shatters the shelf on impact for massive knockback.' },
      { name: 'Spreadsheet Toss (Q)', text: 'Flicks three spinning spreadsheets in quick succession. They follow your aim a little.' },
      { name: 'RuneScape Summon (G)', text: 'A crystalline golem rises from a rune circle, walks to the nearest opponent and punches with a readable windup for about 7 seconds.' },
      { name: 'Tactical Planning (V)', text: 'Lays a glowing spreadsheet grid on the floor ahead. Opponents inside are slowed and take steady chip damage.' },
      { name: 'Efficiency (passive)', text: 'Landing a different kind of attack than the last one adds +6% cooldown recovery, up to 30%. It drains if you stop alternating.' },
      { name: 'Home Teleport (E)', text: 'A short RuneScape-style teleport in the held direction (recovery, once per airtime) that leaves a rune circle behind.' },
      { name: 'Perfectly Calculated (tap shield)', text: 'A counter window: a perfect read deflects the hit and counters; otherwise #ERROR!' }
    ],
    ultimateText: 'The Shelving Incident: he sits at a desk with a perfect spreadsheet… and chugs a Heineken. The formulas break, the laptop slams shut, and Red Llama’s parents’ bathroom appears across the arena. He rips the floating shelves off the wall, smashes the fixtures, and when the last crooked shelf is one millimetre off, the whole bathroom goes down in a chain reaction that ends in a warned, devastating impact. Then he starts a new spreadsheet.',
    appearance: {
      model: 'humanoid', scale: 1.0, widthMul: 1.02,
      hair: 0x5b4a3a, beard: false, tattoo: false, faceTexture: null, glow: null, props: ['blank_laptop', 'blank_scim', 'blank_bottle_held', 'blank_calc', 'blank_tablet', 'blank_shelfhold', 'blank_sheethold'],
      held: null, shieldColor: GREY
    },
    beverage: { id: 'heineken', name: 'Heineken', fictional: { id: 'green_lager', name: 'Green Lager' }, useFictional: false },    // the ultimate's one chug (cosmetic; a fictional green-bottle beer for a commercial release)

    stats: {
      speed: SP,
      accel: { ground: .075, decel: .095, sprint: .038, air: .04, airDecel: .01 },
      jumpVelocity: NEON.stats.jumpVelocity, doubleJumpVelocity: NEON.stats.doubleJumpVelocity, gravityScale: 1,
      weight: +(NEON.stats.weight * .97).toFixed(3), reach: 1.04, knockbackResistance: 0
    },

    /* tap shield = Perfectly Calculated (the generic `tapMove` hook); hold shield is a normal shield */
    shield: Object.assign({}, NEON.shield, {
      tapMove: { tap: 10, ability: 'perfectly_calculated', cooldown: 270, window: 36, perfect: 14, fizzleRecovery: 22, armorDmg: .45, counterLock: 180,
        counter: { radius: 2.9, vertical: 2.3, damage: 8.6, knockback: { base: .28, scale: .0048 }, lift: { base: .16, scale: .0018 }, stun: 24, strength: 'heavy', fx: 'blank_counter', hitstop: 4, shield: sh(9, .06), shake: { amount: .35, scope: 'involved', onShield: true } } }
    }),

    /* LEFT CLICK x4: Rune Scimitar. HOLD: Shelf Smash. */
    moves: LR.moveset.standard({
      damage: 5.2,
      override: {
        combo: [
          /* Rune Scimitar: two fast slashes (the quickest blade in the roster), then the calculator strike and laptop launcher */
          { id: 'rune_slash', animation: 'bslash1', windup: 4, active: 3, recovery: 8, chainFrom: 6, advance: { speed: .07, frames: 3 },
            hit: Object.assign({ damage: 3.2, range: 2.7, knockback: { base: .05, scale: .0014 }, lift: { base: .04, scale: 0 }, stun: 12, strength: 'light', shake: .1, fx: 'blank_slash' }, arc) },
          { id: 'rune_slash_2', animation: 'bslash2', windup: 4, active: 3, recovery: 9, chainFrom: 7, advance: { speed: .07, frames: 3 },
            hit: Object.assign({ damage: 3.4, range: 2.7, knockback: { base: .06, scale: .0016 }, lift: { base: .04, scale: 0 }, stun: 12, strength: 'light', shake: .12, fx: 'blank_slash' }, arc) },
          { id: 'calculator_strike', animation: 'bcalc', windup: 8, active: 3, recovery: 12, chainFrom: 10, advance: { speed: .05, frames: 3 },
            hit: Object.assign({ damage: 5.0, range: 2.4, knockback: { base: .1, scale: .0028 }, lift: { base: .06, scale: .0006 }, stun: 16, strength: 'medium', shake: .22, fx: 'blank_2' }, arc) },
          { id: 'laptop_swing', animation: 'blaptop', windup: 11, active: 4, recovery: 23, advance: { speed: .08, frames: 5 },
            hit: Object.assign({ damage: 8.4, range: 2.8, knockback: { base: .24, scale: .0042 }, lift: { base: .3, scale: .003 }, stun: 25, strength: 'finisher', shake: .55, fx: 'blank_3' }, arc) }
        ],
        /* Shelf Smash: a floating shelf swung in a wide arc. Charge adds reach; a FULL charge shatters the shelf on impact (abilities.js: +45% knockback, +15% damage, 'shelf_shatter') */
        heavy: {
          id: 'shelf_smash', animation: 'bshelfsmash', windup: 18, active: 5, recovery: 24, advance: { speed: .06, frames: 4 }, armorRank: 0, missRecovery: 22, charge: { rangeBonus: .35 },
          hit: Object.assign({ damage: 10.2, range: 3.4, knockback: { base: .25, scale: .0046 }, lift: { base: .14, scale: .0016 }, stun: 24, strength: 'heavy', shake: .55, fx: 'blank_shelf_smash' }, wide)
        },
        run: { id: 'quick_calc', animation: 'run_attack', windup: 5, active: 6, recovery: 18, cooldown: 52, advance: { speed: .26, frames: 10 },
          hit: Object.assign({ damage: 5.4, range: 2.6, knockback: { base: .16, scale: .0034 }, lift: { base: .14, scale: .0016 }, stun: 17, strength: 'medium', shake: .28, fx: 'blank_2' }, arc) },
        air: { id: 'aerial_audit', animation: 'air_attack', windup: 4, active: 5, recovery: 9, cooldown: 10, landingLag: 7, advance: null,
          hit: Object.assign({ damage: 4.6, range: 2.7, vertical: 2.2, knockback: { base: .11, scale: .0028 }, lift: { base: .08, scale: .0012 }, stun: 14, strength: 'medium', shake: .22, fx: 'blank_2' }, sph) },
        dodge: { duration: 12, recovery: 8, cooldown: 24, speed: .3 },
        airDodge: { duration: 13, recovery: 6, hover: 5, speed: .27 }
      }
    }),
    shatter: { full: .99, kb: 1.45, dmg: 1.15, fx: 'blank_shelf_shatter' },

    /* Q: Spreadsheet Toss. Three spinning spreadsheets, one after another; each follows the aim a little. */
    ranged: {
      ability: 'volley', id: 'spreadsheet_toss', label: 'spreadsheets', cooldown: 110, animation: 'btoss', windup: 10, recovery: 14, moveMult: .35, kind: 'ranged', track: .1, jitter: .06,
      startEvent: 'sheet_open', fireEvent: 'sheet_toss', fireAt: [10, 16, 22], perShot: 1, origin: { forward: 1.0, height: 1.2 },
      shot: { visual: 'blank_sheet', spin: .5, speed: .52, life: 44, radius: .62, yMin: -.8, yMax: 1.7, gravity: 0, vy: 0,
        hit: { damage: 3.3, knockback: { base: .08, scale: .0019 }, lift: { base: .04, scale: 0 }, stun: 10, strength: 'projectile', fx: 'blank_cell', shield: sh(3, .04, 60), shake: { amount: .05, scope: 'involved', onShield: false } } },
      audio: { cast: null, hit: null }
    },

    /* G: RuneScape Summon. A crystalline golem (one at a time) that walks to the nearest foe and punches with a readable windup. */
    special: {
      ability: 'summon', id: 'rune_golem', label: 'golem', cooldown: 540, animation: 'bsummon', windup: 20, fireAt: [20], recovery: 14, kind: 'special',
      place: 2.4, life: 420, visual: 'blank_golem', seek: 16, firstAttack: 24, reach: 2.6, speed: .09, turn: .14, every: 72,
      spawnEvent: 'golem_spawn', windupEvent: 'golem_windup', strikeEvent: 'golem_strike', endEvent: 'golem_end',
      hit: { radius: 1.9, vertical: 2.4, damage: 6.4, knockback: { base: .22, scale: .0040 }, lift: { base: .16, scale: .0016 }, stun: 20, strength: 'heavy', fx: 'blank_golem', hitstop: 3, shield: sh(6, .06), shake: { amount: .25, scope: 'involved', onShield: true } },
      audio: { cast: null, hit: null }
    },

    /* V: Tactical Planning. A spreadsheet grid on the ground ahead: a strong slow and capped chip damage while inside. */
    special2: {
      ability: 'aura_zone', id: 'tactical_planning', label: 'grid', cooldown: 420, animation: 'bplan', windup: 14, fireAt: [14], recovery: 12, kind: 'special',
      place: 3.2, radius: 3.6, life: 330, max: 1, every: 34, budget: 10, vertical: 2.4, visual: 'blank_grid', placeEvent: 'grid_place', chip: true, armFrames: 8,
      slow: { factor: .7, frames: 24 },
      hit: { damage: 2.0, knockback: { base: .02, scale: 0 }, lift: { base: 0, scale: 0 }, stun: 5, strength: 'splash', fx: 'blank_grid' },
      audio: { cast: null, hit: null }
    },

    /* E: Home Teleport. A short validated teleport (never through the rim, never inside a fighter); once per airtime; a lock so it can never chain. */
    splash: {
      ability: 'home_teleport', label: 'home tele', recovery: true, cooldown: 280, animation: 'bhome', animFrames: 0, windup: 9, tail: 10, landingLag: 6, dist: 7.4, up: .55, upH: 4.2, inv: 8, lock: 24,
      audio: { cast: null, hit: null }
    },

    /* PASSIVE: Efficiency (alternating attacks -> faster cooldowns), cosmetic fidgets, voice, the rivalry hook */
    passive: {
      ability: 'efficiency',
      eff: { per: 6, max: 30, gap: 10, window: 240, decay: { after: 300, every: 40 }, after: 12 },
      groups: { blank_slash: 'scimitar', blank_1: 'scimitar', blank_2: 'scimitar', blank_3: 'scimitar', blank_shelf_smash: 'shelf', blank_shelf_shatter: 'shelf', blank_cell: 'sheet', blank_golem: 'golem', blank_grid: 'grid', blank_counter: 'counter' },
      levels: [
        { at: 0,  name: 'Unorganized' },
        { at: 12, name: 'Spreadsheet Created' },
        { at: 24, name: 'Formulas Applied' },
        { at: 30, name: 'Fully Optimized' }
      ],
      critMsg: { chance: .3, texts: ['Critical Hit!', 'Maximum Efficiency!', 'Attack Level Increased!'] },
      cosmetic: { fidgetAfter: [420, 900] },
      fidgets: ['straighten', 'equipment', 'laptop', 'format', 'align'],
      voice: {
        cd: [900, 1500],
        lines: {
          notright: 'That’s not right.', calc: 'Hold on, let me calculate that.', already: 'I already made a spreadsheet.', inthe: 'It’s in the spreadsheet.', addup: 'That doesn’t add up.',
          ineff: 'That’s inefficient.', symm: 'It’s not symmetrical.', mm: 'That’s one millimeter off.', optim: 'I can optimize that.', xp: 'I’m gaining XP.',
          waste: 'That’s a waste of resources.', another: 'Let me make another spreadsheet.',
          u1: 'WHO PUT THESE FUCKING SHELVES HERE?', u2: 'THESE AREN’T EVEN LEVEL!', u3: 'I’M TAKING THESE DOWN!', u4: 'WHO INSTALLED THIS SHIT?', u5: 'THIS DOESN’T MAKE ANY SENSE!', u6: 'FUCK THESE SHELVES!', u7: 'THAT’S NOT EVEN CENTERED!',
          p1: 'I’ll put it in the spreadsheet.', p2: 'How much were those shelves?', p3: 'I can calculate the damages.', p4: 'That was inefficient.'
        },
        groups: {
          idle: ['notright', 'calc', 'already', 'inthe', 'addup', 'ineff', 'symm', 'mm', 'optim', 'xp', 'waste', 'another'],
          sheet: ['calc', 'inthe', 'optim'], hit: ['xp', 'optim'], counter: ['inthe', 'already'], hurt: ['notright', 'addup', 'ineff'], ko: ['waste', 'another', 'ineff'],
          rage: ['u2', 'u3', 'u4', 'u5', 'u6', 'u7'], rageFirst: ['u1'], post: ['p1', 'p2', 'p3', 'p4']
        }
      }
    },

    hudMeter: {
      label: 'EFFICIENCY', key: 'eff', max: 30, icon: 'sheet', color: '#3fd16a',
      levels: [{ at: 0, name: 'Unorganized' }, { at: 12, name: 'Spreadsheet Created' }, { at: 24, name: 'Formulas Applied' }, { at: 30, name: 'Fully Optimized' }],
      alt: { when: 'drunk', key: 'ultPct', label: 'SHELVING INCIDENT', color: '#e0313a' }                  // a separate ultimate duration indicator during the rampage
    },

    /* a reusable character rivalry (see sim/rivalry.js): cosmetic only, never a damage bonus */
    rivalries: [
      { id: 'parents_bathroom', with: 'red_llama', when: 'ultimate', every: [260, 460], first: 150,
        lines: ['THAT’S MY PARENTS’ BATHROOM!', 'WHAT THE FUCK ARE YOU DOING?'],
        hit: { fx: ['blank_shelf', 'blank_shelf_slam', 'blank_shelf_heavy', 'blank_vanity'], text: 'Property Damage +1', cooldown: 30 } }
    ],

    /* THE RAMPAGE FORM (applied by the ultimate through f.form = 'rampage'; internally the p.drunk flag): a bathroom-destruction moveset. The drunkenness is COSMETIC. Full, reliable control. */
    forms: {
      rampage: {
        ratings: { speed: 8, power: 9, attackSpeed: 7, defense: 8, range: 8, recovery: 8, crowdControl: 9 },
        stats: Object.assign({}, NEON.stats, {
          speed: +(SP * 1.15).toFixed(4), accel: { ground: .08, decel: .095, sprint: .04, air: .042, airDecel: .01 },
          jumpVelocity: NEON.stats.jumpVelocity, doubleJumpVelocity: NEON.stats.doubleJumpVelocity, gravityScale: 1,
          weight: +(NEON.stats.weight * .97).toFixed(3), reach: 1.04, knockbackResistance: .2
        }),
        moves: drunkMoves,
        /* Q: Bathroom Barrage: six cosmetic accessories in a FIXED order, one predictable behaviour */
        ranged: {
          ability: 'bathroom_barrage', label: 'barrage', cooldown: 70, animation: 'bthrow', windup: 10, endLag: 14, moveMult: .5,
          order: ['toilet_paper', 'shampoo', 'soap', 'basket', 'towel', 'brush_holder'],
          shot: { speed: .5, vy: .06, gravity: .004, life: 70, radius: .75, damage: 4.6, knockback: { base: .11, scale: .0026 }, lift: { base: .06, scale: .0006 }, stun: 14, fx: 'blank_acc', shield: sh(5, .05, 60), shake: { amount: .1, scope: 'involved', onShield: false } },
          audio: { cast: 'blank_throw', hit: null }
        },
        /* G: Vanity Destruction. ONCE per ultimate; a marked, WARNED landing area */
        special: {
          ability: 'vanity_destruction', label: 'vanity', cooldown: 60, animation: 'bvanity', windup: 34, fireAt: 34, endLag: 26, once: true, minDist: 4, maxDist: 10, flight: 42, gravity: .012, warn: 42,
          hit: { radius: 4.2, vertical: 3.0, damage: 14.5, knockback: { base: .4, scale: .0058 }, lift: { base: .28, scale: .0028 }, stun: 34, strength: 'ultimate', fx: 'blank_vanity', hitstop: 6, shield: sh(18, .1, 90), shake: { amount: .75, scope: 'involved', onShield: true } },
          audio: { cast: 'blank_throw', hit: null }
        },
        special2: null,
        /* E: Drunken Charge. Rapid, directional, aerial recovery (once per airtime); knocks opponents aside; every victim is pushed once per charge. */
        splash: {
          ability: 'drunken_charge', label: 'charge', recovery: true, cooldown: 200, animation: 'bcharge', animFrames: 0, windup: 6, frames: 20, speed: .5, up: .16, inv: 6, lock: 22, landingLag: 6,
          push: { radius: 2.4, vertical: 2.2, damage: 3.8, knockback: { base: .22, scale: .0040 }, lift: { base: .06, scale: .0008 }, stun: 14, strength: 'medium', fx: 'blank_shelf', hitstop: 0, shield: sh(4, .07, 60), shake: { amount: .15, scope: 'involved', onShield: false } },
          audio: { cast: 'blank_charge', hit: null }
        },
        /* tap shield = Shelf Shield: a broken shelf held in front; it soaks a limited amount of damage, then splinters (a small debris shockwave on every block) */
        shield: Object.assign({}, NEON.shield, {
          tapMove: { tap: 10, ability: 'shelf_shield', cooldown: 150, window: 40, perfect: 0, fizzleRecovery: 14, armorDmg: .35, hp: 24, absorb: .7, opt: { counter: 0, calc: 0 }, counterLock: 0,
            counter: { radius: 2.4, vertical: 2.2, damage: 3.4, knockback: { base: .2, scale: .0038 }, lift: { base: .06, scale: .0008 }, stun: 14, strength: 'medium', fx: 'blank_shelf', hitstop: 2, shield: sh(4, .06), shake: { amount: .2, scope: 'involved', onShield: true } } }
        })
      }
    },

    /* F: The Shelving Incident. Cutscene (desk, spreadsheet, ONE Heineken chug, errors, slam, the bathroom, the first shelf) -> ~11 s rampage -> The Final Shelf (a chain-reaction collapse) -> the assessment. */
    ultimate: {
      ability: 'shelving_incident', name: 'The Shelving Incident', meterMax: 100, chargeMult: 1.15, knockbackBoost: false, armor: .5,
      line: 'WHO PUT THESE FUCKING SHELVES HERE?',
      music: { beat: 24, bpm: 150 },
      cutscene: {
        frames: 300, title: 'CLEAR LLAMA', accent: '#cfd8dc', lights: true, lightsFrom: 170, lightsTheme: 'blank',
        dialogue: 'WHO PUT THESE FUCKING SHELVES HERE?', typeStart: 236, typeFrames: 40,
        /* drinks: the ONE Heineken, chugged in a single long pull (chug frames) */
        animation: 'blank_ult', deskAt: 4, sheetAt: 22, satisfiedAt: 62, bottlesAt: 84, drinks: [104], chug: 54, errorsAt: 176, slamAt: 214, rageAt: 222, bathAt: 232, stareAt: 262, ripAt: 290,
        camera: { startDist: 6.2, endDist: 4.2, lateral: .35, height: 1.6, zoomFrames: 290, fovFrom: 54, fovTo: 44 }
      },
      drunk: {
        frames: 660, phases: [0, 200, 440], atk: .25, vocal: { every: [170, 300] }, replaceEvery: 120, maxShelves: 10, debrisCap: 40,
        shock: { radius: 6.0, vertical: 3.0, damage: 6.0, knockback: { base: .3, scale: .0046 }, lift: { base: .12, scale: .0012 }, stun: 22, strength: 'heavy', fx: 'blank_transform', hitstop: 4, shield: sh(8, .08), shake: { amount: .7, scope: 'global', onShield: true } },
        breakShock: { radius: 2.8, vertical: 2.6, damage: 3.6, knockback: { base: .16, scale: .0030 }, lift: { base: .1, scale: .0010 }, stun: 14, strength: 'medium', fx: 'blank_break', hitstop: 2, shield: sh(4, .06, 60), shake: { amount: .2, scope: 'involved', onShield: false }, gap: 24 },
        reach: 3.6
      },
      /* a LARGE recreation: a tiled floor over most of the arena, a tiled wall line with ten floating shelves, and the fixtures (all non-solid) */
      bath: {
        wallDist: 6.5, halfSpan: 11, margin: 1.2, scale: 1.35, floor: { radius: .82 },
        shelves: [-10.5, -8.2, -5.9, -3.6, -1.2, 1.2, 3.6, 5.9, 8.2, 10.5], shelfY: [2.4, 3.6, 2.7, 3.9, 2.5, 3.4, 2.6, 3.8, 2.4, 3.3],
        pieces: [{ kind: 'vanity', u: -.6, hp: 1 }, { kind: 'mirror', u: -.6, hp: 1 }, { kind: 'toilet', u: 4.6, hp: 1 }, { kind: 'tub', u: -6.4, hp: 1 }, { kind: 'towels', u: -3.2, hp: 1 },
          { kind: 'towels', u: 7.4, hp: 1 }, { kind: 'accessories', u: 2.4, hp: 1 }, { kind: 'accessories', u: 9.6, hp: 1 }, { kind: 'mirror', u: 4.6, hp: 1 }],
        acc: ['toilet_paper', 'shampoo', 'soap', 'basket', 'towel', 'brush_holder'], ambient: { count: 10, from: 200 },
        plumbing: { from: 200, every: 36 }
      },
      finale: {
        total: 260, tapeAt: 0, measureAt: 36, look1: 78, look2: 104, look3: 130, loseAt: 150, warnAt: 70, radius: 10.0, vertical: 5.0, damage: 17.5,
        knockback: { base: .52, scale: .0064 }, lift: { base: .36, scale: .0032 }, stun: 40, shake: 1.3, forward: 3.2,
        /* the CHAIN REACTION: from loseAt, every remaining shelf and fixture collapses in turn (outermost first, towards the final shelf); a small debris hit every few links */
        chain: { from: 150, every: 5, hitEvery: 3, hit: { radius: 2.6, vertical: 2.6, damage: 2.2, knockback: { base: .12, scale: .0022 }, lift: { base: .1, scale: .001 }, stun: 12, strength: 'medium', fx: 'blank_break', hitstop: 1, shield: sh(3, .04, 60), shake: { amount: .2, scope: 'involved', onShield: false } } },
        after: { sheetAt: 22, lineAt: 56, musicOutAt: 30, done: 120 }
      },
      audio: { cast: null, dialogue: 'blank_ult', music: 'blank_ult' }
    },

    taunt: { frames: 120, animation: 'blank_taunt' },
    personality: { sleepAfter: 0 },
    ai: 'blank'
  });

})();
