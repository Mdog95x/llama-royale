/* ==== config/pacing.js — match pacing, lives and ultimate-charge tuning (PURE) ====
   EVERY pacing number lives here so playtesting only ever edits this file:
     LR.pacing.base       respawn delay / invulnerability, time limit, sudden death
     LR.pacing.meter      ultimate-charge sources, comeback bonus, cooldown, charge kept on death
     LR.pacing.options    the menu choices (lives, duration, ultimate frequency, damage & knockback)
     LR.pacing.presets    named bundles of options
     LR.pacing.resolve(s) turns a (possibly untrusted / saved) settings object into the plain-data `cfg` a match runs with.
   Characters never re-implement charge: they may only scale it with `ultimate.chargeMult` (default 1). */
(function () {
  const LR = globalThis.LR, SEC = 60;
  const base = {
    respawnDelay: 2 * SEC,            // frames a fallen fighter is off the stage
    respawnInvulnerability: 2.5 * SEC,
    spawnInvulnerability: 60,         // at match start
    knockbackBase: .4,                // baseline on a hit's flat knockback (what a 0% target gets); the 'Standard' power option multiplies both
    knockbackGrowth: .13,             // baseline on the part that grows with the victim's damage % — the main match-length knob
    knockbackScale: 1,
    ultKnockbackBase: 1,              // hits dealt while the attacker is running an ultimate use at least these (they stay launchers at low %)
    ultKnockbackGrowth: .3,               // global baseline on every hit's knockback (the 'Standard' power option multiplies THIS) — the main knob for match length
    unlimitedStocks: 999,
    suddenDeathDamage: 300,           // tied leaders restart on 1 life at this %
    suddenDeathCap: 90 * SEC          // safety: a sudden death that nobody ends is called after this long
  };
  const meter = {
    /* charge points (of 100) per unit; all multiplied by the ultimate-frequency option, the character's chargeMult and the comeback bonus */
    dealt: .19,                       // per damage point dealt
    taken: .085,                       // per damage point received (less than dealt: aggression is rewarded)
    ko: 8,                            // eliminating (stock-taking) an opponent
    perfectShield: 4,                 // a perfectly timed block
    perfectDodge: 2.3,                  // dodging through an attack
    passivePerSec: .16,               // trickle while on stage and not in an ultimate
    keepOnLoss: .75,                  // charge retained when a life is lost
    cooldown: 30 * SEC,               // minimum time between the end of one ultimate and the next activation
    evadeGap: 90,                     // frames before another dodge can score
    comeback: [0, .10, .20]           // bonus generation for 0 / 1 / 2+ lives behind the leader
  };
  const options = {
    farmChaos: { off: 0, low: 1, normal: 2, high: 3 },       // Kahler Farms hazard frequency (match setting; off by default)
    arenaSize: ['auto', 'standard', 'compact'],
    lives: [1, 2, 3, 4, 5, 7, 10, 'unlimited'],
    minutes: [3, 5, 6, 8, 10, 15, 0],   // 0 = unlimited
    ultFreq: { disabled: 0, rare: .5, standard: 1, frequent: 1.5, chaos: 2.5 },
    power: { low: .75, standard: 1, high: 1.25, extreme: 1.5 },
    /* menu match rules (config/menu.js renders them): percentages and seconds are plain numbers so saved JSON stays portable */
    damagePct: { min: 50, max: 200, step: 10, value: 100 },
    knockbackPct: { min: 50, max: 200, step: 10, value: 100 },
    respawnSeconds: { min: 1, max: 5, step: .5, value: 2 },
    respawnInvSeconds: { min: 0, max: 5, step: .5, value: 2.5 },
    keepMeterPct: { min: 0, max: 100, step: 25, value: 75 }
  };
  const mk = (name, lives, minutes, ultFreq, power, startDamage) => ({ name, lives, minutes, ultFreq, power, startDamage: startDamage || 0 });
  const presets = {
    competitive: mk('Competitive', 3, 6, 'standard', 'standard'),
    quick: mk('Quick Battle', 2, 3, 'frequent', 'standard'),
    royale: mk('Llama Royale', 5, 10, 'frequent', 'standard'),
    chaos: mk('Absolute Chaos', 7, 10, 'chaos', 'extreme'),
    sudden: mk('Sudden Death', 1, 6, 'disabled', 'standard', 200)
  };
  const DEFAULT_PRESET = 'competitive';

  /* Normalises anything (saved JSON included) into a safe, frozen-shape cfg. */
  function resolve(s) {
    s = s || {};
    const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), isPreset = own(presets, s.preset);
    const src = isPreset ? presets[s.preset] : Object.assign({}, presets[DEFAULT_PRESET], typeof s === 'object' ? s : {});
    /* a named preset may use values the menu does not list (Quick Battle = 2 lives); custom values must come from the menu */
    const okLives = isPreset ? (src.lives === 'unlimited' || (Number.isInteger(src.lives) && src.lives >= 1 && src.lives <= 99)) : options.lives.indexOf(src.lives) >= 0;
    const lives = okLives ? src.lives : 3;
    const minutes = options.minutes.indexOf(src.minutes) >= 0 ? src.minutes : 6;
    const ultKey = own(options.ultFreq, src.ultFreq) ? src.ultFreq : 'standard', powKey = own(options.power, src.power) ? src.power : 'standard';
    const sd = Math.max(0, Math.min(300, +src.startDamage || 0));
    const cfg = {
      preset: isPreset ? s.preset : 'custom',
      lives, unlimitedLives: lives === 'unlimited', stocks: lives === 'unlimited' ? base.unlimitedStocks : lives,
      minutes, timeFrames: minutes * 60 * SEC,
      ultFreq: ultKey, ultMult: options.ultFreq[ultKey], power: powKey, powerMult: options.power[powKey], knockbackBase: base.knockbackBase * base.knockbackScale, knockbackGrowth: base.knockbackGrowth * base.knockbackScale, startDamage: sd,
      respawnDelay: base.respawnDelay, respawnInvulnerability: base.respawnInvulnerability, spawnInvulnerability: base.spawnInvulnerability,
      suddenDeathDamage: base.suddenDeathDamage, suddenDeathCap: base.suddenDeathCap,
      ultKnockbackBase: base.ultKnockbackBase * base.knockbackScale, ultKnockbackGrowth: base.ultKnockbackGrowth * base.knockbackScale
    };
    /* arena options live beside the pacing options but are independent of the preset: Farm Chaos hazards (OFF by default) and arena size */
    cfg.farmChaos = own(options.farmChaos, s.farmChaos) ? s.farmChaos : 'off';
    cfg.arenaSize = options.arenaSize.indexOf(s.arenaSize) >= 0 ? s.arenaSize : 'auto';
    /* ---- menu match rules (all optional; defaults reproduce the original behaviour exactly) ---- */
    const num = (k, o) => { const v = +s[k]; return typeof s[k] === 'number' && isFinite(v) ? Math.max(o.min, Math.min(o.max, v)) : o.value; };
    const flag = (k, d) => typeof s[k] === 'boolean' ? s[k] : d;
    cfg.damagePct = num('damagePct', options.damagePct); cfg.knockbackPct = num('knockbackPct', options.knockbackPct);
    cfg.damageMult = cfg.damagePct / 100; cfg.knockbackMult = cfg.knockbackPct / 100;
    { const kd = cfg.knockbackMult / cfg.damageMult;                    // knockback = attack power x base: dividing by damageMult keeps the two sliders independent
      cfg.knockbackBase *= kd; cfg.knockbackGrowth *= kd; cfg.ultKnockbackBase *= kd; cfg.ultKnockbackGrowth *= kd; }
    cfg.respawnDelay = Math.round(num('respawnSeconds', options.respawnSeconds) * SEC);
    cfg.respawnInvulnerability = Math.round(num('respawnInvSeconds', options.respawnInvSeconds) * SEC);
    cfg.keepOnLoss = num('keepMeterPct', options.keepMeterPct) / 100;
    cfg.suddenDeath = flag('suddenDeath', true);          // false: a tie on time is a draw
    cfg.props = flag('props', true);                      // destructible scenery
    cfg.comeback = flag('comeback', true);                // extra ultimate charge for fighters behind on lives
    cfg.friendlyFire = flag('friendlyFire', false);       // team matches only
    cfg.instantUlt = flag('instantUlt', false);           // training: human fighters always have a full meter and no ultimate cooldown
    /* dev / test override: `match.tuning` may replace any numeric cfg field (e.g. {knockbackBase: 1, knockbackGrowth: 1} for unit tests calibrated at 1x) */
    if (s.tuning && typeof s.tuning === 'object') for (const k of Object.keys(s.tuning)) if (typeof cfg[k] === 'number' && typeof s.tuning[k] === 'number') cfg[k] = s.tuning[k];
    return cfg;
  }
  LR.pacing = { base, meter, options, presets, DEFAULT_PRESET, resolve };
})();
