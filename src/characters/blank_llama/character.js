/* ==== characters/blank_llama/character.js — Clear Llama, the 12th main (PURE data) ====
   A precision-based tactical fighter who has calculated every outcome... until the Heineken and a crooked floating shelf.  Provisional numbers (the first real playtest is after the Unreal migration).
     * OPTIMIZATION METER (f.p.opt, 0-100, separate from the ultimate meter): gained by consecutive hits, defensive counters, projectiles that land, mixing abilities in a combination, dodging
       and finishing spreadsheet casts.  Levels: Unorganized / Spreadsheet Created (+5% attack) / Formulas Applied (+10%, 5% faster cooldowns, aim indicators) / Fully Optimized (+15%, 10% faster
       cooldowns, EMPOWERED special attacks which SPEND some Optimization, floating formulas).  Waiting does nothing for him: it only slowly decays.
     * LMB Calculated Assault (punch / calculator strike / laptop swing that launches); HOLD = Critical Hit (an original oversized fantasy sword sweep that can hit several foes);
       Q Spreadsheet Warfare (a row of spreadsheet-cell projectiles); G Grand Exchange (fictional RPG items, always in the same order, the NEXT one is shown before use);
       V Heineken Break (+20% Optimization, a short attack and knockback-resistance bonus, the empty bottle is thrown; the beverage is a configurable asset);
       E Teleport Tablet (a short validated teleport, aimable, once per airtime = his recovery); tap shield = Perfectly Calculated (a counter window; #ERROR! when it fails).
     * F The Shelving Incident: a cutscene (he sits at a desk, a perfect spreadsheet, four bottles, errors, the laptop slams shut) -> ~11 s of FULL control as the DRUNK FORM with a bathroom-destruction
       moveset (+25% attack, +15% speed, +20% knockback resistance; the drunkenness is cosmetic: no reversed controls) in three phases -> The Final Shelf (a measuring tape, a WARNED collapse)
       -> "Bathroom Damage Assessment".  The bathroom is all non-solid props: it can never trap anyone or block a recovery route.  A reusable rivalry hook gives Red Llama his cosmetic lines.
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
  const BEER = '{beer}';                                                                  // the beverage name is substituted at presentation time (configurable brand, see `beverage`)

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
    description: 'A meticulous spreadsheet enthusiast and RuneScape fanatic who calculates every possible outcome. Give him enough Heineken and a poorly installed floating shelf, however, and all calculations go out the bathroom window.',
    archetype: 'Precision-based tactical fighter',
    color: 0xc7ccd1,                                                                      // neutral placeholder until the colour is finalised
    accent: 0xe8ecef,
    /* Tick Manipulation + Calculated Risk: press the next combo hit within 5 frames of the chain opening (no mashing) for a PERFECT TICK:
       it skips 3 windup frames and stacks Calculated Risk (+7% damage / +8% knockback per stack, max 3). A whiffed combo hit, getting hit,
       or 2.5 s without a perfect tick drops the stacks. */
    combat: { sound: 'rune', tick: { window: 5, skip: 3, max: 3, dmg: .07, kb: .08, keep: 150 } },
    profile: {
      weapon: 'Rune scimitar, fantasy greatsword, laptop + calculator',
      strengths: ['Fastest blade combo in the roster', 'Perfect timing makes every hit faster and stronger', 'Huge sweet spot on Critical Calculation', 'Versatile ranged kit'],
      weaknesses: ['Rewards precision: mashing gets nothing extra', 'Average weight and power without stacks', 'Failed counters leave him wide open'],
      stats: { melee: 7, ranged: 7, speed: 7, knockback: 6, durability: 6 },
      moves: [
        { cat: 'melee', name: 'Rune Scimitar', input: 'attack', text: 'Two lightning-fast slashes, a calculator strike, then a laptop launcher.' },
        { cat: 'charged', name: 'Critical Calculation', input: 'heavy', text: 'Charged fantasy greatsword: the blade TIP is a precise, much stronger sweet spot.' },
        { cat: 'ranged', name: 'Spreadsheet Error', input: 'ranged', text: 'A row of spreadsheet cells; more cells when optimized.' },
        { cat: 'ranged', name: 'Grand Exchange', input: 'special', text: 'Launches a fictional RPG item; the next one is always shown.' },
        { cat: 'special', name: 'Tick Manipulation', input: 'passive', text: 'Time the next combo hit right as it opens: a PERFECT TICK skips windup.' },
        { cat: 'special', name: 'Calculated Risk', input: 'passive', text: 'Perfect ticks stack up to +21% damage / +24% knockback; a whiff or a hit resets it.' },
        { cat: 'special', name: 'Heineken Break', input: 'special2', text: '+Optimization and a brief power bonus, then the bottle is thrown.' },
        { cat: 'special', name: 'Teleport Tablet', input: 'splash', text: 'Short aimable teleport; air recovery once per airtime.' },
        { cat: 'special', name: 'Perfectly Calculated', input: 'shield', text: 'Tap shield: a counter. A wrong read shows #ERROR!' }
      ]
    },
    tips: ['Rune Scimitar: press the next hit right as the previous one can chain (not before). A PERFECT TICK is faster and stacks Calculated Risk.', 'Critical Calculation: hit with the TIP of the greatsword for a much stronger sweet spot.', 'Landing different abilities in one combination, countering and dodging build Optimization quickly; waiting does not.', 'At Fully Optimized (75%+) his specials are empowered and spend some Optimization.',
      'A failed Perfectly Calculated shows #ERROR! and leaves him open: use it as a read, not a habit.', 'During The Shelving Incident the final collapse is always WARNED: get out of the marked circle.'],
    ratings: { speed: 7, power: 7, attackSpeed: 8, defense: 7, range: 8, recovery: 8, crowdControl: 8, unpredictability: 9, difficulty: 7 },
    abilityText: [
      { name: 'Rune Scimitar (click)', text: 'Two fast scimitar slashes, a calculator strike, then a laptop swing that launches. Time each press for a PERFECT TICK.' },
      { name: 'Critical Calculation (hold)', text: 'A charged fantasy greatsword sweep. The blade TIP is a precise sweet spot. Stronger with Optimization.' },
      { name: 'Spreadsheet Error (Q)', text: 'Opens the laptop and launches a row of spreadsheet cells. More cells and knockback when optimized.' },
      { name: 'Grand Exchange (G)', text: 'Launches a fictional RPG item. The next item is always shown: rune, sword, rod, coins, potion, lobster.' },
      { name: 'Heineken Break (V)', text: '+20% Optimization, a brief attack and knockback-resistance bonus, then the empty bottle is thrown.' },
      { name: 'Teleport Tablet (E)', text: 'A short aimable teleport (recovery, once per airtime) that leaves glowing symbols behind.' },
      { name: 'Perfectly Calculated (tap shield)', text: 'A counter window: a perfect read deflects the hit and counters; otherwise #ERROR!' }
    ],
    ultimateText: 'The Shelving Incident: he sits at a desk with a perfect spreadsheet… and a few Heineken. The formulas break, the laptop slams shut, and a section of Red Llama’s parents’ bathroom appears. Shelves are torn off the wall, accessories fly, a vanity is thrown, and one last crooked shelf ends it all in a warned, spectacular collapse. Then he starts a new spreadsheet.',
    appearance: {
      model: 'humanoid', scale: 1.0, widthMul: 1.02,
      hair: 0x5b4a3a, beard: false, tattoo: false, faceTexture: null, glow: null, props: ['blank_laptop', 'blank_sword', 'blank_scim', 'blank_bottle_held', 'blank_calc', 'blank_tablet', 'blank_shelfhold'],
      held: null, shieldColor: GREY
    },
    beverage: { id: 'heineken', name: 'Heineken', fictional: { id: 'green_lager', name: 'Green Lager' }, useFictional: false },    // swap in a fictional green-bottle beer for a commercial release

    stats: {
      speed: SP,
      accel: { ground: .075, decel: .095, sprint: .038, air: .04, airDecel: .01 },
      jumpVelocity: NEON.stats.jumpVelocity, doubleJumpVelocity: NEON.stats.doubleJumpVelocity, gravityScale: 1,
      weight: +(NEON.stats.weight * .97).toFixed(3), reach: 1.04, knockbackResistance: 0
    },

    /* tap shield = Perfectly Calculated (the generic `tapMove` hook); hold shield is a normal shield */
    shield: Object.assign({}, NEON.shield, {
      tapMove: { tap: 10, ability: 'perfectly_calculated', cooldown: 270, window: 36, perfect: 14, fizzleRecovery: 22, armorDmg: .45, opt: { counter: 18, calc: 3 }, counterLock: 180,
        counter: { radius: 2.9, vertical: 2.3, damage: 8.6, knockback: { base: .28, scale: .0048 }, lift: { base: .16, scale: .0018 }, stun: 24, strength: 'heavy', fx: 'blank_counter', hitstop: 4, shield: sh(9, .06), shake: { amount: .35, scope: 'involved', onShield: true } } }
    }),

    /* LEFT CLICK x3: Calculated Assault. HOLD: Critical Hit (an original fantasy sword). */
    moves: LR.moveset.standard({
      damage: 5.2,
      override: {
        combo: [
          /* Rune Scimitar: two fast slashes (the quickest blade in the roster), then the original calculator strike and laptop launcher */
          { id: 'rune_slash', animation: 'bslash1', windup: 4, active: 3, recovery: 8, chainFrom: 6, advance: { speed: .07, frames: 3 },
            hit: Object.assign({ damage: 3.2, range: 2.7, knockback: { base: .05, scale: .0014 }, lift: { base: .04, scale: 0 }, stun: 12, strength: 'light', shake: .1, fx: 'blank_slash' }, arc) },
          { id: 'rune_slash_2', animation: 'bslash2', windup: 4, active: 3, recovery: 9, chainFrom: 7, advance: { speed: .07, frames: 3 },
            hit: Object.assign({ damage: 3.4, range: 2.7, knockback: { base: .06, scale: .0016 }, lift: { base: .04, scale: 0 }, stun: 12, strength: 'light', shake: .12, fx: 'blank_slash' }, arc) },
          { id: 'calculator_strike', animation: 'bcalc', windup: 8, active: 3, recovery: 12, chainFrom: 10, advance: { speed: .05, frames: 3 },
            hit: Object.assign({ damage: 5.0, range: 2.4, knockback: { base: .1, scale: .0028 }, lift: { base: .06, scale: .0006 }, stun: 16, strength: 'medium', shake: .22, fx: 'blank_2' }, arc) },
          { id: 'laptop_swing', animation: 'blaptop', windup: 11, active: 4, recovery: 23, advance: { speed: .08, frames: 5 },
            hit: Object.assign({ damage: 8.4, range: 2.8, knockback: { base: .24, scale: .0042 }, lift: { base: .3, scale: .003 }, stun: 25, strength: 'finisher', shake: .55, fx: 'blank_3' }, arc) }
        ],
        heavy: {
          id: 'critical_hit', animation: 'bsword', windup: 26, active: 6, recovery: 26, advance: null, armorRank: 0, missRecovery: 24,
          /* Critical Calculation: the blade TIP is a precise sweet spot (much stronger); too close is a sour hit */
          hit: Object.assign({ damage: 11.4, range: 3.9, knockback: { base: .27, scale: .0048 }, lift: { base: .14, scale: .0016 }, stun: 26, strength: 'heavy', shake: .6, fx: 'blank_sword', sweet: { tip: true, within: .22, dmg: 1.3, kb: 1.45 } }, wide)
        },
        run: { id: 'quick_calc', animation: 'run_attack', windup: 5, active: 6, recovery: 18, cooldown: 52, advance: { speed: .26, frames: 10 },
          hit: Object.assign({ damage: 5.4, range: 2.6, knockback: { base: .16, scale: .0034 }, lift: { base: .14, scale: .0016 }, stun: 17, strength: 'medium', shake: .28, fx: 'blank_2' }, arc) },
        air: { id: 'aerial_audit', animation: 'air_attack', windup: 4, active: 5, recovery: 9, cooldown: 10, landingLag: 7, advance: null,
          hit: Object.assign({ damage: 4.6, range: 2.7, vertical: 2.2, knockback: { base: .11, scale: .0028 }, lift: { base: .08, scale: .0012 }, stun: 14, strength: 'medium', shake: .22, fx: 'blank_2' }, sph) },
        dodge: { duration: 12, recovery: 8, cooldown: 24, speed: .3 },
        airDodge: { duration: 13, recovery: 6, hover: 5, speed: .27 }
      }
    }),

    /* Q: Spreadsheet Warfare. The laptop opens (a readable windup), a floating sheet appears, and a ROW of cells (side by side) is launched one after another. */
    ranged: {
      ability: 'spreadsheet_warfare', label: 'sheet', cooldown: 170, animation: 'bsheet', windup: 20, gap: 3, endLag: 16, moveMult: .3,
      cells: { base: 3, optimized: 4, empowered: 5, spacing: .85 },
      cell: { speed: .5, life: 44, radius: .6, damage: 2.7, knockback: { base: .07, scale: .0018 }, lift: { base: .03, scale: 0 }, stun: 9, fx: 'blank_cell', shield: sh(3, .04, 60), shake: { amount: .05, scope: 'involved', onShield: false } },
      emp: { knockback: .6, damage: .2, spend: 25 },
      formulas: ['=DAMAGE()', '=KNOCKBACK()', '=SUM(PAIN)', '=IF(HIT,VICTORY,RETRY)'], complainChance: .22,
      audio: { cast: 'blank_type', hit: null }
    },

    /* G: Grand Exchange. A fictional trading window; the item order is fixed and the NEXT item is shown before use (no randomness). */
    special: {
      ability: 'grand_exchange', label: 'exchange', cooldown: 300, animation: 'bexchange', windup: 18, fireAt: 18, endLag: 14,
      order: ['rune', 'sword', 'rod', 'coins', 'potion', 'lobster'],
      items: {
        rune: { label: 'Magic Rune', kind: 'direct', speed: .6, life: 60, radius: .7, damage: 7.2, knockback: { base: .14, scale: .0030 }, lift: { base: .05, scale: 0 }, stun: 16, fx: 'blank_rune' },
        sword: { label: 'Steel Sword', kind: 'knock', speed: .5, life: 60, radius: .8, damage: 6, knockback: { base: .24, scale: .0052 }, lift: { base: .12, scale: .0014 }, stun: 20, fx: 'blank_item' },
        rod: { label: 'Fishing Rod', kind: 'bounce', speed: .36, vy: .1, gravity: .012, life: 140, radius: .7, bounces: 3, damage: 4.2, knockback: { base: .1, scale: .0024 }, lift: { base: .08, scale: .0006 }, stun: 14, fx: 'blank_item' },
        coins: { label: 'Gold Coins', kind: 'spread', n: 3, spread: .2, speed: .46, life: 50, radius: .55, damage: 3.2, knockback: { base: .08, scale: .0020 }, lift: { base: .03, scale: 0 }, stun: 10, fx: 'blank_coin' },
        potion: { label: 'Fantasy Potion', kind: 'area', speed: .34, vy: .16, gravity: .014, life: 90, radius: .7, burst: { radius: 2.8, vertical: 2.4, damage: 7.4, knockback: { base: .2, scale: .0040 }, lift: { base: .14, scale: .0014 }, stun: 20, strength: 'heavy', fx: 'blank_potion', hitstop: 3, shield: sh(9, .05), shake: { amount: .25, scope: 'involved', onShield: true } } },
        lobster: { label: 'Giant Lobster', kind: 'heavy', speed: .3, vy: .1, gravity: .01, life: 110, radius: 1.1, bounces: 1, damage: 9, knockback: { base: .24, scale: .0048 }, lift: { base: .2, scale: .0022 }, stun: 24, fx: 'blank_lobster' }
      },
      shield: sh(8, .06, 60), shake: { amount: .15, scope: 'involved', onShield: false },
      emp: { damage: .25, knockback: .25, spend: 25 },
      audio: { cast: 'blank_type', hit: null }
    },

    /* V: Heineken Break. A relaxed, deliberate drink: +20% Optimization, a short bonus, then the empty bottle is thrown. */
    special2: {
      ability: 'heineken_break', label: 'drink', cooldown: 600, animation: 'bdrink', windup: 38, fireAt: 38, endLag: 16, armorRank: 1, armorDmg: 1, optGain: 20,
      buff: { frames: 280, atk: .1, res: .06 },
      bottle: { speed: .34, vy: .05, gravity: .006, life: 80, radius: .7, bounces: 2, damage: 3.4, knockback: { base: .1, scale: .0024 }, lift: { base: .05, scale: .0006 }, stun: 12, fx: 'blank_bottle', shield: sh(4, .03, 60) },
      audio: { cast: 'blank_drink', hit: null }
    },

    /* E: Teleport Tablet. A short validated teleport (never through the rim, never inside a fighter); once per airtime; a lock so it can never chain. */
    splash: {
      ability: 'teleport_tablet', label: 'tablet', recovery: true, cooldown: 280, animation: 'btablet', animFrames: 0, windup: 7, tail: 10, landingLag: 6, dist: 7.2, up: .55, upH: 4.2, inv: 8, lock: 24,
      audio: { cast: 'blank_tablet', hit: null }
    },

    /* PASSIVE: Extremely Particular (the Optimization meter, cosmetic fidgets, voice, the rivalry hook) */
    passive: {
      ability: 'extremely_particular',
      opt: {
        max: 100, start: 0, empowerAt: 75, combatFrames: 300,
        gain: { hit: 1.6, chain: 3.2, mix: 4.0, proj: 3.0, calc: 4.0, counter: 18, dodge: 8, heineken: 20, cast: 3.0 },
        gap: { hit: 8, chain: 20, mix: 45, proj: 14, calc: 40, counter: 60, dodge: 120, cast: 30 },
        mixWindow: 150,                                                                   // two different abilities landing within this many frames count as a combination
        decay: { after: 420, perSecond: 3.0 },
        after: 40                                                                         // the Optimization he returns to after the ultimate ("a moderate level")
      },
      levels: [
        { at: 0,  name: 'Unorganized',        atk: 0,   cdr: 0 },
        { at: 25, name: 'Spreadsheet Created', atk: .05, cdr: 0 },
        { at: 50, name: 'Formulas Applied',    atk: .10, cdr: .05 },
        { at: 75, name: 'Fully Optimized',     atk: .15, cdr: .10 }
      ],
      critMsg: { chance: .3, texts: ['Critical Hit!', 'Maximum Efficiency!', 'Attack Level Increased!'] },
      cosmetic: { fidgetAfter: [420, 900] },
      fidgets: ['straighten', 'equipment', 'laptop', 'format', 'align'],
      voice: {
        cd: [900, 1500],
        lines: {
          notright: 'That’s not right.', calc: 'Hold on, let me calculate that.', already: 'I already made a spreadsheet.', inthe: 'It’s in the spreadsheet.', addup: 'That doesn’t add up.',
          ineff: 'That’s inefficient.', symm: 'It’s not symmetrical.', mm: 'That’s one millimeter off.', optim: 'I can optimize that.', anybody: 'Anybody got a ' + BEER + '?', xp: 'I’m gaining XP.',
          waste: 'That’s a waste of resources.', another: 'Let me make another spreadsheet.',
          u1: 'WHO PUT THESE FUCKING SHELVES HERE?', u2: 'THESE AREN’T EVEN LEVEL!', u3: 'I’M TAKING THESE DOWN!', u4: 'WHO INSTALLED THIS SHIT?', u5: 'THIS DOESN’T MAKE ANY SENSE!', u6: 'FUCK THESE SHELVES!', u7: 'THAT’S NOT EVEN CENTERED!',
          p1: 'I’ll put it in the spreadsheet.', p2: 'How much were those shelves?', p3: 'I can calculate the damages.', p4: 'That was inefficient.', p5: 'Anybody got another ' + BEER + '?'
        },
        groups: {
          idle: ['notright', 'calc', 'already', 'inthe', 'addup', 'ineff', 'symm', 'mm', 'optim', 'anybody', 'xp', 'waste', 'another'],
          sheet: ['calc', 'inthe', 'optim'], hit: ['xp', 'optim'], counter: ['inthe', 'already'], hurt: ['notright', 'addup', 'ineff'], ko: ['waste', 'another', 'ineff'], drink: ['anybody'],
          rage: ['u2', 'u3', 'u4', 'u5', 'u6', 'u7'], rageFirst: ['u1'], post: ['p1', 'p2', 'p3', 'p4', 'p5']
        }
      }
    },

    hudMeter: {
      label: 'OPTIMIZATION', key: 'opt', max: 100, icon: 'sheet', color: '#3fd16a', empowerAt: 75,
      levels: [{ at: 0, name: 'Unorganized' }, { at: 25, name: 'Spreadsheet Created' }, { at: 50, name: 'Formulas Applied' }, { at: 75, name: 'Fully Optimized' }],
      alt: { when: 'drunk', key: 'ultPct', label: 'SHELVING INCIDENT', color: '#e0313a' }                  // a separate ultimate duration indicator while the drunk form is on
    },

    /* a reusable character rivalry (see sim/rivalry.js): cosmetic only, never a damage bonus */
    rivalries: [
      { id: 'parents_bathroom', with: 'red_llama', when: 'ultimate', every: [260, 460], first: 150,
        lines: ['THAT’S MY PARENTS’ BATHROOM!', 'WHAT THE FUCK ARE YOU DOING?'],
        hit: { fx: ['blank_shelf', 'blank_shelf_slam', 'blank_shelf_heavy', 'blank_vanity'], text: 'Property Damage +1', cooldown: 30 } }
    ],

    /* THE DRUNK FORM (applied by the ultimate through f.form = 'drunk'): a bathroom-destruction moveset. The drunkenness is COSMETIC. Full, reliable control. */
    forms: {
      drunk: {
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

    /* F: The Shelving Incident. Cutscene (desk, spreadsheet, drinks, errors, slam, the bathroom, the first shelf) -> ~11 s as the drunk form -> The Final Shelf -> the assessment. */
    ultimate: {
      ability: 'shelving_incident', name: 'The Shelving Incident', meterMax: 100, chargeMult: 1.15, knockbackBoost: false, armor: .5,
      line: 'WHO PUT THESE FUCKING SHELVES HERE?',
      music: { beat: 24, bpm: 150 },
      cutscene: {
        frames: 330, title: 'CLEAR LLAMA', accent: '#cfd8dc', lights: true, lightsFrom: 200, lightsTheme: 'blank',
        dialogue: 'WHO PUT THESE FUCKING SHELVES HERE?', typeStart: 264, typeFrames: 40,
        animation: 'blank_ult', deskAt: 4, sheetAt: 22, satisfiedAt: 62, bottlesAt: 84, drinks: [110, 138, 166, 194], errorsAt: 214, slamAt: 250, rageAt: 258, bathAt: 268, stareAt: 292, ripAt: 320,
        camera: { startDist: 6.2, endDist: 4.2, lateral: .35, height: 1.6, zoomFrames: 320, fovFrom: 54, fovTo: 44 }
      },
      drunk: {
        frames: 660, phases: [0, 200, 440], atk: .25, vocal: { every: [170, 300] }, replaceEvery: 140, maxShelves: 6, debrisCap: 40,
        shock: { radius: 6.0, vertical: 3.0, damage: 6.0, knockback: { base: .3, scale: .0046 }, lift: { base: .12, scale: .0012 }, stun: 22, strength: 'heavy', fx: 'blank_transform', hitstop: 4, shield: sh(8, .08), shake: { amount: .7, scope: 'global', onShield: true } },
        breakShock: { radius: 2.8, vertical: 2.6, damage: 3.6, knockback: { base: .16, scale: .0030 }, lift: { base: .1, scale: .0010 }, stun: 14, strength: 'medium', fx: 'blank_break', hitstop: 2, shield: sh(4, .06, 60), shake: { amount: .2, scope: 'involved', onShield: false }, gap: 24 },
        reach: 3.6
      },
      bath: {
        wallDist: 6.5, halfSpan: 7.5, margin: 1.2,
        shelves: [-6.5, -4, -1.6, 1.6, 4, 6.5], shelfY: [2.3, 3.4, 2.6, 3.0, 2.2, 3.5],
        pieces: [{ kind: 'vanity', u: -.2, hp: 1 }, { kind: 'mirror', u: -.2, hp: 1 }, { kind: 'toilet', u: 3.6, hp: 1 }, { kind: 'towels', u: -3.4, hp: 1 }, { kind: 'accessories', u: 5.4, hp: 1 }],
        acc: ['toilet_paper', 'shampoo', 'soap', 'basket', 'towel', 'brush_holder'], ambient: { count: 10, from: 200 },
        plumbing: { from: 200, every: 36 }
      },
      finale: {
        total: 260, tapeAt: 0, measureAt: 36, look1: 78, look2: 104, look3: 130, loseAt: 150, warnAt: 70, radius: 9.0, vertical: 4.6, damage: 16.5,
        knockback: { base: .48, scale: .006 }, lift: { base: .34, scale: .003 }, stun: 40, shake: 1.2, forward: 3.2,
        after: { sheetAt: 22, lineAt: 56, musicOutAt: 30, done: 120 }
      },
      audio: { cast: null, dialogue: 'blank_ult', music: 'blank_ult' }
    },

    taunt: { frames: 120, animation: 'blank_taunt' },
    personality: { sleepAfter: 0 },
    ai: 'blank'
  });

})();
