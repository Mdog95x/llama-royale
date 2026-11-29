/* ==== characters/gold_llama/character.js — Gold Llama (PURE data) ====
   Lean, relaxed man in a gold tactical jacket with black-and-gold gear, vape in one pocket, AK-47 slung on the shoulder.
   A tactical RANGED fighter: mid-range bursts, smoke screens, a queue of angry NPCs and a catastrophic sandstorm.
   Impatient about everything except waiting in unnecessarily long queues. Inexplicably obsessed with sand.
   Ratings (1..10): speed 7, attack power 7, attack speed 8, defense 6, range 9, recovery 7, crowd control 9, difficulty 6.
   Relative to Neon Llama (the reference): speed 100% (same as the rest of the roster), weight 96% (a touch lighter), reach 100%.
   DESIGN RULES: carrying the gun / vape never slows him; the ranged advantage is paid for with ammo + reload windows + cooldowns,
   never with movement restrictions. Every number the Queue Meter uses is in `passive.queue` / `passive.levels` below.
   NOTHING here involves gas or digestive humour (reserved for a future character). */
(function () {
  const LR = globalThis.LR;
  const NEON = LR.characters.get('neon_llama');
  const rel = { speed: 1.0, weight: .96, reach: 1.0, shield: .95 };
  const GOLD = 0xf2b632;
  const FIRE = { ability: 'golden_burst', at: [5, 8, 11] };      // three rounds per burst, at these move frames

  LR.defineCharacter({
    id: 'gold_llama',
    name: 'Gold Llama',
    title: 'Front of the Line',
    description: 'A tactical fighter with an unhealthy appreciation for long queues, an endless supply of vape clouds, and a mysterious connection to the desert. Nobody understands his obsession with sand, but everyone learns to fear the storm.',
    archetype: 'Tactical ranged fighter',
    color: GOLD,
    accent: 0xffd24a,
    portrait: { src: null, accent: '#f2b632' },
    body: { heightIn: 71, weightLb: 172 },
    tips: [
      'Click: Golden Burst, three rounds per click (30 in the magazine). Empty = a reload window: stay out of reach.',
      'Hold click: Stock Market Crash, a rifle-butt club swing. At Front of the Line it hits harder and costs part of the Queue.',
      'Queue Meter: fills while you are NOT attacking (walk, dodge, defend). More Queue = more ranged damage, then faster reloads and a stronger heavy. Getting hit costs Queue.',
      'Tap shield: Pocket Sand. Time it as an attacker winds up to interrupt them. Hold shield for a normal shield.',
      'Q Cloud Chaser: a vape cloud. Anyone inside is hard to target from afar. Use it to reposition or escape.',
      'G Back of the Line: a wall of angry NPCs. Jump it or dodge through it. Sometimes somebody cuts in line...',
      'E Tactical Retreat: a slide that also recovers you in the air (once per airtime).',
      'F The Great Sandstorm: he says one line. Then everybody learns to fear the storm.'
    ],
    combat: { sound: 'gun', charge: false },                 // no charged melee: his depth is positioning, bursts, reloads and disruption
    profile: {
      weapon: 'Arcade AK + pocket sand + vape',
      strengths: ['Strongest ranged pressure in the game', 'Disruption (Pocket Sand, the queue, smoke)', 'Fires while strafing'],
      weaknesses: ['Weak melee', 'Must manage ammo and reloads', 'No charged attacks'],
      stats: { melee: 4, ranged: 10, speed: 6, knockback: 6, durability: 5 },
      moves: [
        { cat: 'ranged', name: 'Desert Barrage', input: 'attack', text: 'Aimable AK bursts with limited ammo and reloads; usable in the air.' },
        { cat: 'melee', name: 'Stock Market Crash', input: 'heavy', text: 'Quick rifle-butt swing at close range (no charge).' },
        { cat: 'ranged', name: 'Cloud Chaser', input: 'ranged', text: 'Vape cloud that hides fighters from distant targeting.' },
        { cat: 'special', name: 'Back of the Line', input: 'special', text: 'A queue of NPCs that blocks and slows foes (Gold walks through).' },
        { cat: 'special', name: 'Tactical Retreat', input: 'splash', text: 'Fast escape slide; air recovery.' },
        { cat: 'special', name: 'Pocket Sand', input: 'shield', text: 'Tap shield: sand interrupts a mistimed attacker.' },
        { cat: 'special', name: 'Professional Line Waiter', input: 'passive', text: 'The Queue Meter fills while he waits.' }
      ]
    },
    ratings: { speed: 7, power: 7, attackSpeed: 8, defense: 6, range: 9, recovery: 7, crowdControl: 9, difficulty: 6 },
    abilityText: [
      { name: 'Golden Burst (click)', text: 'Short AK bursts, aimable, usable in the air. Limited ammo, periodic reloads.' },
      { name: 'Stock Market Crash (hold)', text: 'Swings the rifle like a club: big close-range damage and knockback. Wide open on a miss.' },
      { name: 'Cloud Chaser (Q)', text: 'A huge vape hit: a smoke screen that hides fighters inside it from distant targeting.' },
      { name: 'Back of the Line (G)', text: 'A queue of impatient NPCs behind barriers. Bumping it hurts and slows. Gold walks right through.' },
      { name: 'Tactical Retreat (E)', text: 'A rapid slide with a sand-and-vapor trail. Escapes close attacks and recovers in the air.' },
      { name: 'Pocket Sand (tap shield)', text: 'A handful of sand that interrupts a mistimed attacker. Balanced cooldown.' },
      { name: 'Professional Line Waiter (passive)', text: 'The Queue Meter fills while he waits (not attacking). Dodges and well-timed escapes add more.' }
    ],
    ultimateText: 'Looks to the sky, takes one last hit from the vape, and asks a question nobody wants to answer. Then a golden sandstorm (winds, sand tornadoes, debris, golden lightning) sweeps the arena for about 9 seconds and ends with one enormous, clearly-warned explosion.',

    appearance: {
      model: 'humanoid', scale: 1.0, widthMul: .86,
      hair: 0x24201c, beard: false, tattoo: false, faceTexture: null, glow: null, props: [],
      held: 'ak47', shieldColor: 0xf2b632
    },

    stats: {
      speed: +(NEON.stats.speed * rel.speed).toFixed(4),
      weight: +(NEON.stats.weight * rel.weight).toFixed(3),
      reach: rel.reach, knockbackResistance: 0
    },

    /* Pocket Sand lives on the shield button: a quick TAP (<= `tap` frames) throws sand (when off cooldown); holding is a normal shield. */
    shield: Object.assign({}, NEON.shield, {
      max: +(NEON.shield.max * rel.shield).toFixed(1),
      sand: {
        ability: 'pocket_sand', tap: 10, cooldown: 150, windup: 6, recovery: 16,
        range: 4.2, vertical: 2.2, close: 1.3, facingDot: .3, damage: 2.4, stun: 18, slow: .72, slowFrames: 60,
        knockback: { base: .05, scale: .001 }, lift: { base: .05, scale: 0 }
      }
    }),

    /* LEFT CLICK: Golden Burst (also while sprinting and in the air). HOLD: Stock Market Crash. The burst is a `fire` move: no melee hit,
       three bullet entities at the listed frames; `moveMult` lets him strafe at half speed while firing. */
    moves: LR.moveset.standard({
      damage: 7,
      override: {
        combo: [{ id: 'golden_burst', animation: 'burst', windup: 4, active: 8, recovery: 10, chainFrom: 999, moveMult: .5, advance: null, hit: null, fire: FIRE }],
        heavy: {
          id: 'stock_market_crash', animation: 'stock', windup: 11, active: 4, recovery: 22, missRecovery: 24, advance: { speed: .08, frames: 6 },
          hit: { damage: 12, knockback: { base: .3, scale: .0052 }, lift: { base: .26, scale: .0026 }, stun: 28, strength: 'heavy', shake: .8, fx: 'stock', range: 2.9 }
        },
        run: { id: 'run_burst', animation: 'burst_run', windup: 4, active: 8, recovery: 12, cooldown: 50, advance: { speed: .12, frames: 12 }, hit: null, fire: FIRE },
        air: { id: 'air_burst', animation: 'burst_air', windup: 4, active: 8, recovery: 12, cooldown: 26, landingLag: 10, advance: null, hit: null, fire: FIRE }
      }
    }),

    /* Q: Cloud Chaser */
    ranged: {
      ability: 'cloud_chaser', label: 'cloud', cooldown: 420,
      windup: 26, recovery: 14, radius: 4.6, life: 330, forward: 1.8,                // `radius` of the smoke screen, `life` 5.5 s
      audio: { cast: 'gold_vape', hit: null }
    },

    /* G: Back of the Line */
    special: {
      ability: 'back_of_the_line', label: 'queue', cooldown: 560,
      windup: 16, recovery: 14, distance: 3.4, segments: 6, segLen: 2.1, depth: .95, height: 1.55,
      extendEvery: 3, extendFrames: 10, retractFrames: 16, life: 270,                    // 4.5 s, then the barriers retract
      hitGap: 55, maxHits: 3, slow: .55, slowFrames: 36, angry: 1.3, cutChance: .55, cutFrom: 70, cutTo: 160,
      hit: { damage: 3, knockback: { base: .16, scale: .0024 }, lift: { base: .05, scale: .001 }, stun: 14 },
      audio: { cast: 'gold_queue', hit: null }
    },

    /* E: Tactical Retreat */
    splash: {
      ability: 'tactical_retreat', label: 'retreat', animation: 'retreat', recovery: true,
      cooldown: 150, animFrames: 0, landingLag: 10, steer: .08, inv: 5,
      ground: { windup: 1, active: 14, recovery: 12, speed: .32 },
      air: { windup: 1, active: 15, recovery: 10, speed: .3, floatVy: .03 },
      audio: { cast: 'gold_retreat', hit: null }
    },

    /* PASSIVE: Professional Line Waiter (+ the Queue Meter and the ammo) */
    passive: {
      ability: 'professional_line_waiter',
      queue: { max: 100, gainPerSec: 4.2, attackPause: 50, hitLoss: 7, dodge: 8, evade: 6, interrupt: 7, empowerAt: 75, empowerCost: 45 },
      /* level table: `ranged` = bonus damage on Golden Burst bullets, `reload` = reload-time multiplier */
      levels: [
        { at: 0, name: 'Just Arrived', ranged: 0, reload: 1 },
        { at: 25, name: 'Moving Slowly', ranged: .05, reload: 1 },
        { at: 50, name: 'Almost There', ranged: .10, reload: .8 },
        { at: 75, name: 'Front of the Line', ranged: .15, reload: .8 }
      ],
      empower: { damage: .15, knockback: .4 },                                              // the Front-of-the-Line Stock Market Crash
      ammo: { mag: 30, reloadFrames: 52, lowFrac: .34, idleReload: 100 },
      burst: {
        speed: .55, life: 27, radius: .9, spread: .05, assistRange: 13, assistCone: .3, pitch: .3,
        hit: { damage: 2.0, knockback: { base: .035, scale: .0006 }, lift: { base: .02, scale: 0 }, stun: 5, stunCap: 7, meterGain: 0, strength: 'projectile',
          shield: { damage: 1.6, push: .02, breakStun: 70, meterGain: 0 }, shake: { amount: .04, scope: 'involved', onShield: false } }
      },
      gesture: { after: [300, 560], frames: [90, 140], weights: { vape: .34, phone: .26, watch: .2, stare: .2 }, irritatedAt: 110 },
      voice: {
        cd: [420, 780],                                                                       // frames between waiting lines (shared audio cooldown)
        lines: {
          long: 'How long is this line?', waited: "I've waited longer than this.", back: 'Back of the line.', right: 'Is this the right queue?', vape: 'Anybody got a vape?',
          sand: 'I fucking love sand.', worth: 'Worth the wait.', cut: "Don't cut the line.", almost: "We're almost there.", notbad: "This line isn't even that bad."
        },
        groups: { idle: ['long', 'right', 'notbad'], waited: ['waited'], vape: ['vape'], back: ['back'], cut: ['cut'], almost: ['almost'], front: ['worth'], sand: ['sand'] }
      }
    },

    hudMeter: {
      label: 'QUEUE', key: 'queue', max: 100, icon: 'queue', color: '#f2b632', empowerAt: 75,
      levels: [{ at: 0, name: 'Just Arrived' }, { at: 25, name: 'Moving Slowly' }, { at: 50, name: 'Almost There' }, { at: 75, name: 'Front of the Line' }],
      ammo: { key: 'ammo', max: 30, reload: 'rl' }
    },

    /* F: The Great Sandstorm */
    ultimate: {
      ability: 'the_great_sandstorm', name: 'The Great Sandstorm', meterMax: 100, chargeMult: 1.4, knockbackBoost: false,
      line: 'How many kids you got, bitch?',                                                // MANDATORY: spoken on every activation (event `ult_line`)
      cutscene: {
        frames: 196, title: 'GOLD LLAMA', accent: '#f2b632', lights: true, lightsFrom: 24, lightsTheme: 'gold',
        dialogue: 'How many kids you got, bitch?', typeStart: 92, typeFrames: 14,
        animation: 'sandstorm', hushAt: 26, swirlAt: 34, vapeAt: 54, lineAt: 92,
        camera: { startDist: 6.8, endDist: 4.8, lateral: .6, height: 1.7, zoomFrames: 130, fovFrom: 60, fovTo: 46 }
      },
      storm: {
        frames: 600, ramp: 60, explodeAt: 530, dissipate: 70, gatherAt: 410, mn: 36, rumble: .07,
        wind: { ground: .007, air: .004, cap: .05, rotate: .011, gustEvery: 190, gustLen: 50, gustMult: 1.6 },
        slow: .88,                                                                           // opponents: -12% ground speed
        tornado: { spawnAt: [24, 130, 240], life: 330, radius: 1.9, speed: .05, turn: .028, hunt: .55, wpFrames: [70, 130], every: 4,
          damage: 3.8, knockback: { base: .4, scale: .0055 }, lift: { base: .3, scale: .003 }, stun: 20 },
        debris: { every: 22, speed: .24, life: 70, back: 9, height: 1.0, radius: .8, max: 8, aimed: .6,
          hit: { damage: 2.2, knockback: { base: .06, scale: .0015 }, lift: { base: .03, scale: 0 }, stun: 8, meterGain: 0, shield: { damage: 3, push: .03, breakStun: 70, meterGain: 0 }, shake: { amount: .08, scope: 'involved', onShield: false } } },
        lightning: { start: 84, every: 92, warn: 46, radius: 2.1, aimed: .7, damage: 5.2, knockback: { base: .28, scale: .004 }, lift: { base: .3, scale: .0026 }, stun: 22, shake: .4 },
        finale: { radius: 5.6, damage: 10.5, knockback: { base: .36, scale: .0058 }, lift: { base: .36, scale: .004 }, stun: 34, offset: 2.4, warnFrames: 56, formFrames: 24, travel: 8.5, mergeSpeed: .16, shake: .9 },
        piles: { count: 7, life: 480 }
      },
      audio: { cast: null, dialogue: 'gold_ult', music: 'gold_ult' }
    },

    personality: { sleepAfter: 0 },
    taunt: { frames: 150, animation: 'queue_taunt' },
    ai: 'gold'
  });
})();
