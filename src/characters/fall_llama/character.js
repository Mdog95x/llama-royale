/* ==== characters/fall_llama/character.js — Fall Llama, the 13th (and final initial) main (PURE data) ====
   An authoritarian battlefield controller: a bossy, always-right self-appointed cabin dictator. The comedy is AT HIS EXPENSE. Entirely fictional aesthetic (no real-world insignia, salutes, songs or slogans).
     * AUTHORITY METER (f.p.auth, 0-100, separate from the ultimate meter): earned by cameras DETECTING foes (capped, so hiding behind cameras never maxes it), landing command attacks, hitting foes inside his
       zones, counters, interrupting enemy attacks and enforcing cabin regulations. Levels: Nobody's Listening / Cabin Supervisor (+5%, better cameras) / Self-Appointed Leader (+10%, 5% faster cooldowns,
       stronger commands) / Supreme Llama (+15%, +10% knockback resistance, EMPOWERED surveillance + commands which SPEND some Authority). It only decays when he is passive.
     * LMB Because I Said So (point+punch / clipboard strike / megaphone swing launcher); HOLD = I'm Right (megaphone soundwave); Q FORE! (a chargeable golf swing; balls bounce and ricochet). Surveillance cameras now only appear in his ultimate. (Was: a destructible camera that scans, MARKS and
       feeds Authority; max 3); G Cabin Regulations (a destructible rule sign = a temporary zone with ONE predictable effect; max 2); V Mandatory Meeting (cabin committee marches to a marked spot);
       E Executive Escort (two guards carry him: recovery, once per airtime); tap shield = Actually, You're Wrong (counter window, a red X).
     * F The Fourth Llama Reich: security-monitor cutscene -> ~11 s of FULL control in the `reich` form (+20% attack, +20% knockback resistance) while marching groups (WARNED lanes), cameras and signs fill the
       arena in 3 phases (the last adds a parade float) -> The Final Decree (a warned stamp) -> everything disappears. Nothing is ever unavoidable and nothing permanently immobilises anyone.
     * Reusable rivalry system (sim/rivalry.js): event-triggered cosmetic shouts toward Blue / Clear / Ice Llama; never a combat bonus.
   Every number below is provisional until Unreal playtesting. */
(function () {
  const LR = globalThis.LR;
  const NEON = LR.characters.get('neon_llama');
  const ORANGE = 0xd9742b, BROWN = 0x4a2c17, BURG = 0x7a1f2e;
  const arc = { shape: 'arc', vertical: 1.9, facingDot: .15, close: .8 };
  const wide = { shape: 'arc', vertical: 2.2, facingDot: -.35, close: 1.4 };
  const sph = { shape: 'sphere', facingDot: -1, close: 0 };
  const sh = (damage, push, breakStun) => ({ damage, push, breakStun: breakStun || 75, meterGain: 0 });
  const SP = +(NEON.stats.speed * .99).toFixed(4);
  const burst = (r, dmg, kb, ks, stun, fx, extra) => Object.assign({ radius: r, vertical: 3.0, damage: dmg, knockback: { base: kb, scale: ks }, lift: { base: kb * .5, scale: ks * .5 }, stun, strength: 'heavy', fx, hitstop: 4, shield: sh(dmg * .9, .08, 80), shake: { amount: .3, scope: 'involved', onShield: true } }, extra || {});

  /* ---- the Reich form's kit ---- */
  const reichMoves = LR.moveset.standard({
    damage: 6.5,
    override: {
      combo: [
        { id: 'supreme_command', animation: 'fcommand', windup: 10, active: 3, recovery: 16, advance: null, cooldown: 0,
          fire: { ability: 'reich_command', at: [10] },
          hit: Object.assign({ damage: 4.4, range: 2.6, knockback: { base: .12, scale: .0030 }, lift: { base: .06, scale: .0006 }, stun: 14, strength: 'medium', shake: .25, fx: 'fall_2' }, arc) }
      ],
      heavy: { id: 'absolute_authority', animation: 'fshout', windup: 24, active: 5, recovery: 24, advance: null, armorRank: 0, missRecovery: 20,
        fire: { ability: 'reich_shout', at: [24] },
        hit: Object.assign({ damage: 13, range: 4.8, knockback: { base: .32, scale: .0054 }, lift: { base: .16, scale: .0018 }, stun: 28, strength: 'heavy', shake: .8, fx: 'fall_shout' }, wide) },
      run: { id: 'quick_march', animation: 'run_attack', windup: 5, active: 7, recovery: 18, cooldown: 56, advance: { speed: .26, frames: 10 },
        hit: Object.assign({ damage: 6, range: 2.8, knockback: { base: .17, scale: .0034 }, lift: { base: .12, scale: .0014 }, stun: 17, strength: 'medium', shake: .3, fx: 'fall_2' }, arc) },
      air: { id: 'airborne_order', animation: 'air_attack', windup: 4, active: 5, recovery: 9, cooldown: 12, landingLag: 7, advance: null,
        hit: Object.assign({ damage: 5, range: 2.8, vertical: 2.4, knockback: { base: .12, scale: .003 }, lift: { base: .08, scale: .0012 }, stun: 15, strength: 'medium', shake: .22, fx: 'fall_2' }, sph) },
      dodge: { duration: 12, recovery: 8, cooldown: 24, speed: .3 },
      airDodge: { duration: 13, recovery: 6, hover: 5, speed: .27 }
    }
  });

  const RULES = [
    { id: 'no_running',    text: 'NO RUNNING.',                kind: 'slow', slow: .82, desc: 'Slowed (-18% speed)' },
    { id: 'no_music',      text: 'NO LOUD MUSIC.',             kind: 'dot',  dmg: 1.0, every: 60, desc: 'Small periodic damage' },
    { id: 'no_shoes',      text: 'NO SHOES INSIDE.',           kind: 'slow', slow: .88, desc: 'Slightly slowed (-12%)' },
    { id: 'no_thermostat', text: 'NO TOUCHING THE THERMOSTAT.',kind: 'dot',  dmg: .8, every: 45, desc: 'Small periodic damage' },
    { id: 'no_nudity',     text: 'NO NUDITY.',                 kind: 'mark', every: 90, desc: 'Marked on camera (Fall’s next hit is stronger)' },
    { id: 'no_furniture',  text: 'NO MOVING THE FURNITURE.',   kind: 'vuln', mult: 1.3, desc: 'Takes +30% knockback from Fall Llama' },
    { id: 'no_arguing',    text: 'NO ARGUING WITH FALL LLAMA.',kind: 'mark', every: 90, desc: 'Marked on camera (Fall’s next hit is stronger)' },
    /* Cabin Security (roster overhaul): a defensive post. Intruders get shoved out every 1.5 s; Fall takes less damage + knockback while standing in it. Expires / breakable like every sign. */
    { id: 'no_trespassing', text: 'NO TRESPASSING. CABIN SECURITY.', kind: 'push', guard: .3, desc: 'Cabin Security: intruders are shoved out; Fall takes 30% less inside',
      push: { damage: 1.5, knockback: { base: .34, scale: .0016 }, lift: { base: .06, scale: .0004 }, stun: 8, shield: { damage: 2, push: .06, breakStun: 40, meterGain: 0 } } }
  ];

  LR.defineCharacter({
    id: 'fall_llama',
    name: 'Fall Llama',
    title: 'The Fourth Llama Reich',
    description: 'A self-appointed dictator who monitors every inch of his parents’ cabin, enforces ridiculous rules, and has never been wrong in his entire life. At least according to him.',
    archetype: 'Authoritarian battlefield controller',
    color: ORANGE,
    accent: BURG,
    tips: ['Q FORE!: tap for a quick chip, hold to charge a full drive (aim while winding up). Bank shots off barn walls and the arena edge.', 'Signs only pay off if you fight: Authority comes from landing hits in your zones.', 'Opponents can break cameras and signs; keep them where you can defend them.',
      'Executive Escort is your recovery (once per airtime). Actually, You’re Wrong is a read, not a habit: a miss leaves you open.', 'During The Fourth Llama Reich every marching lane and the final stamp are WARNED on the floor: dodge them.'],
    combat: { sound: 'authority' },
    profile: {
      weapon: 'Megaphone, clipboard, golf club and signs',
      strengths: ['Controls territory with rule zones', 'Charged golf drives hit hard from range', 'Strong directional knockback'],
      weaknesses: ['Deployables can be destroyed (and cost him Authority)', 'Average mobility', 'Slow, readable heavy'],
      stats: { melee: 6, ranged: 9, speed: 5, knockback: 7, durability: 7 },
      moves: [
        { cat: 'melee', name: 'Executive Order (Because I Said So)', input: 'attack', text: 'Point and punch, clipboard strike, megaphone launcher.' },
        { cat: 'charged', name: 'Get Off My Property (I\u2019m Right)', input: 'heavy', text: 'Charged megaphone blast: everyone in front is pushed hard in one direction.' },
        { cat: 'ranged', name: 'FORE!', input: 'ranged', text: 'Golf swing: tap for a quick chip, HOLD to charge a fast, hard-hitting drive. Aim while winding up; the ball bounces and ricochets.' },
        { cat: 'special', name: 'Restricted Area (Cabin Regulations)', input: 'special', text: 'A rule sign makes a temporary zone with one effect (signs rotate in order).' },
        { cat: 'special', name: 'Cabin Security', input: 'special', text: 'The NO TRESPASSING sign: shoves intruders out; Fall takes 30% less damage inside.' },
        { cat: 'special', name: 'Mandatory Meeting', input: 'special2', text: 'The cabin committee marches through and pushes foes.' },
        { cat: 'special', name: 'Executive Escort', input: 'splash', text: 'Two guards carry him: recovery once per airtime.' },
        { cat: 'special', name: 'Actually, You\u2019re Wrong', input: 'shield', text: 'Tap shield: a counter.' }
      ]
    },
    ratings: { speed: 7, power: 7, attackSpeed: 7, defense: 8, range: 8, recovery: 7, crowdControl: 10, battlefieldControl: 10, unpredictability: 8, difficulty: 8 },
    abilityText: [
      { name: 'Because I Said So (click)', text: 'Point and punch, a clipboard strike, then a megaphone swing that launches.' },
      { name: 'I’m Right (hold)', text: 'A megaphone soundwave that hits everyone in front; stronger with Authority; readable windup.' },
      { name: 'FORE! (Q)', text: 'Swings a golf club. Tap Q for a quick, weak chip shot; hold Q to charge (aim while you wind up) and release for a fast drive with much more damage and knockback. Golf balls bounce and ricochet off walls and the arena edge.' },
      { name: 'Cabin Regulations (G)', text: 'A rule sign creates a temporary zone with one clear effect (slow, small damage, extra knockback or marking). Max 2, destructible.' },
      { name: 'Mandatory Meeting (V)', text: 'The cabin committee marches to a marked spot with clipboards and rulebooks, pushing foes away.' },
      { name: 'Executive Escort (E)', text: 'Two guards carry you in the held direction: recovery, works in the air (once per airtime), pushes foes aside.' },
      { name: 'Actually, You’re Wrong (tap shield)', text: 'A counter window: hit him and he points, counters and plants a red X. Miss: “Nope. Still right.”' }
    ],
    ultimateText: 'A security monitor shows someone running naked (cartoon-censored) around his parents’ cabin. He loses it, slams his clipboard, and a ridiculous fictional parade marches in: loyalists in waves along clearly warned lanes, cameras and giant rule signs everywhere, then a parade float with a statue of himself. You keep full control and are immune to your own followers. It ends with The Final Decree: a giant RULE VIOLATION stamp on a clearly marked area.',
    appearance: {
      model: 'humanoid', scale: 1.0, widthMul: 1.04,
      hair: 0x3a2412, beard: false, tattoo: false, faceTexture: null, glow: null, props: ['fall_clipboard', 'fall_megaphone', 'fall_monitor', 'fall_pointer', 'fall_club'],
      held: null, shieldColor: BURG
    },
    stats: {
      speed: SP,
      accel: { ground: .075, decel: .1, sprint: .038, air: .042, airDecel: .012 },
      jumpVelocity: NEON.stats.jumpVelocity, doubleJumpVelocity: NEON.stats.doubleJumpVelocity, gravityScale: 1,
      weight: +(NEON.stats.weight * 1.05).toFixed(3), reach: 1.06, knockbackResistance: .04
    },

    /* tap shield = Actually, You're Wrong (the generic `tapMove` hook) */
    shield: Object.assign({}, NEON.shield, {
      tapMove: { tap: 10, ability: 'actually_wrong', cooldown: 270, window: 34, perfect: 16, fizzleRecovery: 24, armorDmg: .45, counterLock: 180, auth: { counter: 18 },
        counter: burst(2.9, 8.8, .28, .0048, 24, 'fall_counter', { vertical: 2.3, hitstop: 4, shield: sh(9, .06) }) }
    }),

    /* LEFT CLICK x3: Because I Said So. HOLD: I'm Right. */
    moves: LR.moveset.standard({
      damage: 5.2,
      override: {
        combo: [
          { id: 'point_punch', animation: 'fpoint', windup: 6, active: 2, recovery: 10, chainFrom: 8, advance: { speed: .06, frames: 3 },
            hit: Object.assign({ damage: 3.6, range: 2.4, knockback: { base: .05, scale: .0016 }, lift: { base: .04, scale: 0 }, stun: 12, strength: 'light', shake: .1, fx: 'fall_1' }, arc) },
          { id: 'clipboard_strike', animation: 'fclip', windup: 9, active: 3, recovery: 12, chainFrom: 11, advance: { speed: .05, frames: 3 },
            hit: Object.assign({ damage: 5.2, range: 2.5, knockback: { base: .1, scale: .0028 }, lift: { base: .06, scale: .0006 }, stun: 16, strength: 'medium', shake: .22, fx: 'fall_2' }, arc) },
          { id: 'megaphone_swing', animation: 'fmega', windup: 12, active: 4, recovery: 24, advance: { speed: .08, frames: 5 },
            hit: Object.assign({ damage: 8.2, range: 2.9, knockback: { base: .24, scale: .0042 }, lift: { base: .3, scale: .003 }, stun: 25, strength: 'finisher', shake: .55, fx: 'fall_3' }, arc) }
        ],
        heavy: { id: 'im_right', animation: 'fshout', windup: 28, active: 5, recovery: 28, advance: null, armorRank: 0, missRecovery: 24,
          hit: Object.assign({ damage: 11.6, range: 4.6, knockback: { base: .29, scale: .005 }, lift: { base: .14, scale: .0016 }, stun: 26, strength: 'heavy', shake: .6, fx: 'fall_shout' }, wide) },
        run: { id: 'rule_rush', animation: 'run_attack', windup: 5, active: 6, recovery: 18, cooldown: 52, advance: { speed: .26, frames: 10 },
          hit: Object.assign({ damage: 5.4, range: 2.6, knockback: { base: .16, scale: .0034 }, lift: { base: .14, scale: .0016 }, stun: 17, strength: 'medium', shake: .28, fx: 'fall_2' }, arc) },
        air: { id: 'airborne_citation', animation: 'air_attack', windup: 4, active: 5, recovery: 9, cooldown: 10, landingLag: 7, advance: null,
          hit: Object.assign({ damage: 4.6, range: 2.7, vertical: 2.2, knockback: { base: .11, scale: .0028 }, lift: { base: .08, scale: .0012 }, stun: 14, strength: 'medium', shake: .22, fx: 'fall_2' }, sph) },
        dodge: { duration: 12, recovery: 8, cooldown: 24, speed: .3 },
        airDodge: { duration: 13, recovery: 6, hover: 5, speed: .27 }
      }
    }),

    /* Q: FORE! A golf swing (character revisions, Nov 29 2026). TAP Q: a quick chip shot. HOLD Q to charge (up to 1 s; aim while you wind up), release:
       the ball is faster, harder-hitting and knocks back much further. Balls bounce on the ground and ricochet off walls and the arena rim.
       (`camera` stays here: the passive and the ultimate's surveillance cameras still read it.) */
    ranged: {
      ability: 'charged_shot', label: 'fore', cooldown: 70, id: 'fore', chargeAnimation: 'fgolf_back', animation: 'fgolf', kind: 'ranged',
      maxCharge: 60, minCharge: 6, chargeMove: .12, swingWindup: 5, recovery: [12, 22],
      ball: { visual: 'golf_ball', forward: 1.0, height: 1.0, radius: .45, life: 120, gravity: .012, vy: [.1, .07], speed: [.48, 1.15],
        bounce: { max: 3, e: .55, keep: .88, ev: 'golf_bounce', endEv: 'golf_stop' }, ricochet: { max: 2, margin: .9, ev: 'golf_ricochet', endEv: 'golf_stop' },
        hit: { damage: [4, 12.5], knockback: { base: [.08, .32], scale: [.0018, .0052] }, lift: { base: .1, scale: .0012 }, stun: [10, 24], fx: 'golf',
          shield: { damage: 6, push: .05, breakStun: 70, meterGain: 0 }, shake: { amount: .15, scope: 'involved', onShield: false } } },
      camera: { life: 720, max: 3, place: 3.6, radius: 5.2, detectEvery: 180, markFrames: 360, markBonus: .2, penalty: { auth: 5, cooldown: 90 },
        shot: { every: 100, speed: .3, life: 40, hit: { damage: 3, knockback: { base: .07, scale: .0016 }, lift: { base: .05, scale: 0 }, stun: 10, strength: 'projectile', shield: { damage: 4, push: .02, breakStun: 70, meterGain: 0 } } } },
      emp: { radius: 6.8, markFrames: 480, markBonus: .3, spend: 25 },
      audio: { cast: 'fall_cam', hit: null }
    },

    /* G: Cabin Regulations. A rule sign (a temporary zone; ONE predictable effect; fixed rule order, the NEXT is shown). Never disables movement, jumps or recovery. */
    special: {
      ability: 'cabin_regulations', label: 'sign', cooldown: 420, animation: 'fsign', windup: 20, fireAt: 20, endLag: 16,
      sign: { life: 600, max: 2, place: 4.5, radius: 3.4, enterWarn: 90, auth: { enforce: 1.2 } },
      rules: RULES, emp: { radiusBonus: .9, effectBonus: .25, spend: 25 },
      audio: { cast: 'fall_sign', hit: null }
    },

    /* V: Mandatory Meeting. A committee marches to a marked spot (warned); contact damage + push; Authority on hits. */
    special2: {
      ability: 'mandatory_meeting', label: 'meeting', cooldown: 600, animation: 'fmeeting', windup: 26, fireAt: 26, endLag: 18,
      members: { base: 3, leader: 4, empowered: 5, spacing: 1.3 }, dist: { min: 5, max: 9 }, speed: .2, mn: 40, warn: 36, hold: 12,
      member: { radius: .85, damage: 4.4, knockback: { base: .15, scale: .0034 }, lift: { base: .06, scale: .0008 }, stun: 15, fx: 'fall_member', shield: sh(5, .06, 60), shake: { amount: .12, scope: 'involved', onShield: false } },
      emp: { damage: .25, spend: 25 },
      audio: { cast: 'fall_meeting', hit: null }
    },

    /* E: Executive Escort. Two guards carry him: validated, directional, once per airtime, pushes nearby foes. */
    splash: {
      ability: 'executive_escort', label: 'escort', recovery: true, cooldown: 260, animation: 'fescort', animFrames: 0, windup: 6, frames: 18, speed: .46, up: .15, inv: 6, lock: 24, landingLag: 6,
      push: { radius: 2.6, vertical: 2.2, damage: 3.8, knockback: { base: .22, scale: .0040 }, lift: { base: .06, scale: .0008 }, stun: 14, strength: 'medium', fx: 'fall_escort', hitstop: 0, shield: sh(4, .07, 60), shake: { amount: .15, scope: 'involved', onShield: false } },
      audio: { cast: 'fall_escort', hit: null }
    },

    /* PASSIVE: Supreme Cabin Authority */
    passive: {
      ability: 'supreme_cabin_authority',
      auth: {
        max: 100, start: 0, empowerAt: 75, combatFrames: 300, detectCap: 45,
        gain: { detect: 4, cmd: 3, zone: 2.2, counter: 18, interrupt: 8, enforce: 1.2, hit: 1.2 },
        gap: { detect: 60, cmd: 14, zone: 20, counter: 60, interrupt: 90, enforce: 50, hit: 10 },
        decay: { after: 420, perSecond: 3.0 }, after: 40,
        zoneBonus: .15                                                                   // a hit inside his own camera / sign zone: a bit more damage (never stacks with itself)
      },
      levels: [
        { at: 0,  name: 'Nobody’s Listening',   atk: 0,   cdr: 0,   cam: 0,   cmd: 0,   res: 0 },
        { at: 25, name: 'Cabin Supervisor',      atk: .05, cdr: 0,   cam: .15, cmd: 0,   res: 0 },
        { at: 50, name: 'Self-Appointed Leader', atk: .10, cdr: .05, cam: .15, cmd: .15, res: 0 },
        { at: 75, name: 'Supreme Llama',         atk: .15, cdr: .05, cam: .15, cmd: .15, res: .10 }
      ],
      notices: ['RULE VIOLATION DETECTED.', 'UNAUTHORIZED ACTIVITY.', 'CABIN POLICY VIOLATION.', 'FALL LLAMA HAS DETERMINED YOU ARE WRONG.'],
      cosmetic: { fidgetAfter: [420, 900] }, fidgets: ['clipboard', 'monitor', 'megaphone', 'rules'],
      voice: {
        cd: [900, 1500],
        lines: {
          right: 'I’m right.', wrong: 'You’re wrong.', notsaid: 'That’s not what I said.', ISaid: 'Because I said so.', told: 'I already told you.', rules: 'That’s against the rules.', cams: 'I checked the cameras.',
          saw: 'I saw everything.', notallowed: 'That’s not allowed.', cabin: 'It’s my parents’ cabin.', listen: 'Everybody needs to listen.', notdoing: 'That’s not how we’re doing it.', who: 'Who said you could do that?',
          nobody: 'Nobody asked you.', seeTold: 'See? I told you.', camsaw: 'I saw that on the camera.', imright: 'I’M RIGHT!', youwrong: 'YOU’RE WRONG!', notwork: 'THAT’S NOT HOW IT WORKS!', nope: 'Nope. Still right.',
          u1: 'EVERYBODY LISTEN TO ME!', u2: 'CABIN LOCKDOWN!', u3: 'FOLLOW THE FUCKING RULES!', u4: 'EVERYTHING IS ON CAMERA!', u5: 'PUT YOUR CLOTHES ON!', u6: 'NO EXCEPTIONS!', u7: 'I MAKE THE RULES!', u8: 'I WAS RIGHT THE ENTIRE FUCKING TIME!',
          d1: 'That shouldn’t count.', d2: 'The rules weren’t clear.', d3: 'That’s not fair.', d4: 'I’m still right.', d5: 'I’m checking the footage.'
        },
        groups: {
          idle: ['right', 'wrong', 'notsaid', 'told', 'rules', 'cams', 'saw', 'notallowed', 'cabin', 'listen', 'notdoing', 'who', 'nobody', 'seeTold'],
          combo: ['ISaid'], heavy: ['imright', 'youwrong', 'notwork'], camera: ['camsaw', 'cams', 'saw'], sign: ['rules', 'notallowed'], meeting: ['listen', 'who'],
          counter: ['wrong', 'right'], fail: ['nope'], hurt: ['notsaid', 'nobody'], ko: ['d1', 'd2', 'd3', 'd4', 'd5'], rage: ['u2', 'u3', 'u4', 'u5', 'u6', 'u7'], rageFirst: ['u1'], decree: ['u8'], post: ['seeTold']
        }
      }
    },

    hudMeter: {
      label: 'AUTHORITY', key: 'auth', max: 100, icon: 'panel', color: '#d9742b', empowerAt: 75,
      levels: [{ at: 0, name: 'Nobody’s Listening' }, { at: 25, name: 'Cabin Supervisor' }, { at: 50, name: 'Self-Appointed Leader' }, { at: 75, name: 'Supreme Llama' }],
      extra: [{ key: 'camN', icon: '📷' }, { key: 'signN', icon: '📋' }],                  // security-camera and active-regulation indicators
      alt: { when: 'reich', key: 'ultPct', label: 'FOURTH LLAMA REICH', color: '#7a1f2e' }                    // a separate ultimate duration indicator while the Reich form is on
    },

    /* reusable character rivalries (sim/rivalry.js): cosmetic only, never a combat bonus */
    rivalries: [
      { id: 'blue_clothes', with: 'blue_llama', on: { types: ['exposure_on', 'cutscene_start'], cooldown: 420 },
        lines: ['PUT YOUR FUCKING CLOTHES ON!', 'YOU’RE ON CAMERA!', 'NOT AT MY PARENTS’ CABIN!', 'I’M CHECKING THE FOOTAGE!'], reply: { text: 'Relax.', delay: 80 } },
      { id: 'blank_shelves', with: 'blank_llama', on: { types: ['cutscene_start'], cooldown: 600 },
        lines: ['WHO AUTHORIZED THAT?', 'YOU CAN’T JUST TAKE THOSE DOWN!', 'THAT’S AGAINST THE RULES!'], reply: { text: 'It’s in the spreadsheet.', delay: 90 } },
      { id: 'ice_noshow', with: 'ice_llama', on: { types: ['noshow_done'], cooldown: 420 }, lines: ['Of course he didn’t show up.'] }
    ],

    /* THE REICH FORM (applied by the ultimate through f.form = 'reich'): command abilities. Full, reliable control. */
    forms: {
      reich: {
        ratings: { speed: 7, power: 8, attackSpeed: 7, defense: 9, range: 9, recovery: 8, crowdControl: 10, battlefieldControl: 10 },
        stats: Object.assign({}, NEON.stats, {
          speed: SP, accel: { ground: .075, decel: .1, sprint: .038, air: .042, airDecel: .012 }, jumpVelocity: NEON.stats.jumpVelocity, doubleJumpVelocity: NEON.stats.doubleJumpVelocity, gravityScale: 1,
          weight: +(NEON.stats.weight * 1.05).toFixed(3), reach: 1.06, knockbackResistance: .24
        }),
        moves: reichMoves,
        /* Q: Total Surveillance: two extra cameras + up to two WARNED follow-up citations on marked foes */
        ranged: {
          ability: 'total_surveillance', label: 'surveil', cooldown: 220, animation: 'fcamera', windup: 14, endLag: 14, moveMult: .3, cams: 2, camRadius: 6.4, strikes: 2, strikeWarn: 50,
          strike: burst(2.6, 6.4, .2, .0040, 20, 'fall_citation', { vertical: 2.6, hitstop: 2 }),
          audio: { cast: 'fall_cam', hit: null }
        },
        /* G: Cabin Lockdown: several enormous signs across the arena; modest slow or a periodic small push; never blocks anything */
        special: {
          ability: 'cabin_lockdown', label: 'lockdown', cooldown: 360, animation: 'fsign', windup: 18, fireAt: 18, endLag: 16, count: 3, life: 420, radius: 4.2, max: 4, pushEvery: 90,
          signs: [{ text: 'OBEY THE CABIN RULES.', kind: 'slow', slow: .85 }, { text: 'NO NUDITY.', kind: 'push' }, { text: 'EVERYTHING IS ON CAMERA.', kind: 'slow', slow: .88 }, { text: 'FALL LLAMA IS ALWAYS RIGHT.', kind: 'push' }, { text: 'NO EXCEPTIONS.', kind: 'slow', slow: .85 }],
          push: { damage: 1.0, knockback: { base: .08, scale: .0012 }, lift: { base: .03, scale: .0004 }, stun: 6, strength: 'light', fx: 'fall_sign', hitstop: 0, shield: sh(1, .04, 30) },
          audio: { cast: 'fall_sign', hit: null }
        },
        special2: null,
        /* E: Supreme Leader Escort */
        splash: {
          ability: 'executive_escort', label: 'escort', recovery: true, cooldown: 220, animation: 'fescort', animFrames: 0, windup: 5, frames: 22, speed: .56, up: .17, inv: 8, lock: 22, landingLag: 6,
          push: { radius: 3.0, vertical: 2.4, damage: 4.4, knockback: { base: .28, scale: .0046 }, lift: { base: .08, scale: .001 }, stun: 15, strength: 'medium', fx: 'fall_escort', hitstop: 0, shield: sh(5, .08, 60), shake: { amount: .2, scope: 'involved', onShield: false } },
          audio: { cast: 'fall_escort', hit: null }
        },
        /* tap shield = Personal Security Detail: guards soak a share of damage for a limited time, then disperse */
        shield: Object.assign({}, NEON.shield, { tapMove: { tap: 10, ability: 'personal_detail', cooldown: 360, hp: 26, absorb: .6, frames: 300, windup: 12, recovery: 8 } })
      }
    },

    /* F: The Fourth Llama Reich. Cutscene (security monitor, intruder, alarms, the slam, the uniform, the podium, banners, loyalists) -> ~11 s of Reich -> The Final Decree. */
    ultimate: {
      ability: 'fourth_llama_reich', name: 'The Fourth Llama Reich', meterMax: 100, chargeMult: 1.15, knockbackBoost: false, armor: .5,
      line: 'WHO THE FUCK IS NAKED AT MY PARENTS’ CABIN?!', line2: 'THAT’S IT! EVERYBODY’S FOLLOWING MY RULES NOW!',
      music: { beat: 24, bpm: 120 },
      cutscene: {
        frames: 330, title: 'FALL LLAMA', accent: '#d9742b', lights: true, lightsFrom: 150, lightsTheme: 'fall',
        dialogue: 'WHO THE FUCK IS NAKED AT MY PARENTS’ CABIN?!', typeStart: 96, typeFrames: 50,
        animation: 'fall_ult', monitorAt: 10, intruderAt: 30, furiousAt: 80, screensAt: 130, alarmAt: 150, announceAt: 156, slamAt: 200, line2At: 206, transformAt: 232, podiumAt: 258, bannersAt: 270, loyalistsAt: 296,
        camera: { startDist: 6.0, endDist: 4.4, lateral: .35, height: 1.6, zoomFrames: 320, fovFrom: 54, fovTo: 44 }
      },
      reich: {
        frames: 660, phases: [0, 200, 440], atk: .20, res: .20, vocal: { every: [170, 300] },
        caps: { groups: 7, members: 30, cams: 5, signs: 4 },
        march: {
          speed: .2, half: 1.6, warn: 45, radiusBody: 1.5, mn: 40, memberCount: 4,
          hit: { damage: 5.4, knockback: { base: .2, scale: .0040 }, lift: { base: .08, scale: .001 }, stun: 18, strength: 'medium', fx: 'fall_march', shield: sh(6, .08, 60), shake: { amount: .15, scope: 'involved', onShield: false } },
          /* the plan: lanes cross the arena along x or z at a fixed offset; synchronised patterns in phase 2 */
          waves: [
            { at: 50, lane: 'x', off: -4.5, dir: 1, n: 4 }, { at: 120, lane: 'z', off: 4, dir: -1, n: 4 },
            { at: 230, lane: 'x', off: 0, dir: 1, n: 4 }, { at: 230, lane: 'x', off: 5.5, dir: -1, n: 4 }, { at: 300, lane: 'z', off: -3, dir: 1, n: 4 }, { at: 300, lane: 'z', off: 3, dir: -1, n: 4 },
            { at: 380, lane: 'x', off: -4, dir: -1, n: 4 }, { at: 380, lane: 'x', off: 4, dir: 1, n: 4 }
          ],
          float: { at: 470, lane: 'x', off: -1, dir: 1, speed: .1, half: 3.3, damage: 9, knockback: { base: .3, scale: .0050 }, lift: { base: .12, scale: .0014 }, stun: 24, retinue: 4, warn: 70 }
        },
        command: { cooldown: 80, n: 3, life: 70, speed: .2, half: 1.3, warn: 10 },
        cams: { phase1: 1, phase2: 3, radius: 6.0, life: 520 },
        signs: { phase2: 2, radius: 4.0, life: 400, texts: ['OBEY THE CABIN RULES.', 'NO NUDITY.', 'EVERYTHING IS ON CAMERA.', 'FALL LLAMA IS ALWAYS RIGHT.', 'NO EXCEPTIONS.'] },
        shout: { empowerRadius: 9, frames: 90, mult: 1.25, shock: burst(5.2, 9, .3, .0050, 24, 'fall_shock', { vertical: 3.0 }) },
        entry: burst(6, 6, .3, .0046, 22, 'fall_transform', { vertical: 3.0 }),
        orders: ['EVERYBODY LISTEN TO ME!', 'NO EXCEPTIONS!', 'MARCH IN STEP!', 'THE RULES ARE THE RULES!', 'WRITE THAT DOWN!']
      },
      finale: {
        total: 260, podiumAt: 0, declareAt: 30, stampAt: 80, warnAt: 70, radius: 9.5, vertical: 4.6, damage: 16.5, knockback: { base: .48, scale: .006 }, lift: { base: .34, scale: .003 }, stun: 40, shake: 1.2,
        after: { monitorAt: 20, lineAt: 54, musicOutAt: 30, done: 120 }
      },
      audio: { cast: null, dialogue: 'fall_ult', music: 'fall_ult' }
    },

    taunt: { frames: 120, animation: 'fall_taunt' },
    personality: { sleepAfter: 0 },
    ai: 'fall'
  });
})();
