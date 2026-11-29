/* ==== sim/fighter.js — per-fighter simulation step (PURE) ====
   A fighter is plain serialisable data. stepFighter(m, f, intent) advances it one fixed 1/60 s tick:
     1. buffer the intent edges        2. hitstop freeze?      3. tick timers/cooldowns
     4. run the current state handler  5. integrate physics    6. derived flags
   `intent` is the ONLY way input reaches the simulation (keyboard, AI or a network peer all produce it):
     {mx, mz, jump, attackPress, attackDown, shield, dodge, grab, slam, splash, ranged, ultimate, aim}  */
(function () {
  const LR = globalThis.LR, sim = LR.sim, B = LR.balance;
  const ab = id => LR.abilities.get(id);

  sim.createFighter = function (slot, i, count, arena, rules) {
    const def = LR.characters.get(slot.character);
    const sp = sim.spawnFor(arena, count, i), x = sp.x, z = sp.z, ang = sp.ang;
    return {
      id: i, character: def.id, controller: slot.controller || 'bot', team: slot.team > 0 ? slot.team | 0 : 0, difficulty: slot.difficulty || 'normal', behavior: slot.behavior || null, slotName: slot.name || null,
      x, y: 0, z, vx: 0, vz: 0, kx: 0, kz: 0, vy: 0, ang, faceWant: ang, atkAng: ang,
      dmg: 0, stocks: rules.stocks, jumps: def.stats.jumps, ground: false, coyote: 0, airDodge: true, slamUsed: false,
      sprinting: false, runT: 0, djT: 0, noGrav: false,
      state: 'neutral', stateT: 0, act: null, shOn: false,
      comboIdx: 0, comboWindow: 0, comboCd: 0, chargeT: 0, chargeHold: 0, chargeAir: false, chargeDir: null, chargeLatch: null, techBuf: 0, techHeld: false, wallFxT: 0, critT: 0,
      buf: sim.newBuffers(),
      sh: def.shield.max, shieldT: 0, shLow: 99, shRegenWait: 0, perfectOk: false, shieldLock: 0,
      stun: 0, stunMax: 0, chain: 0, chainT: 0, launched: false, punished: false, kbInit: 0, diX: 0, diZ: 0,
      inv: rules.spawnInvulnerability, blink: rules.spawnInvulnerability, hitstop: 0, respawnT: 0,
      dodgeCd: 0, slamCd: 0, runAtkCd: 0, airAtkCd: 0,
      holdTarget: null, heldBy: null, holdT: 0, grabImmune: 0,
      mod: { speed: 0, atk: 0, res: 0, dmg: 0 }, p: {}, holdG: null, holdFrac: 0, spinT: 0, airAbil: false, hitCount: {}, mhitT: 0, atkAcc: 0, slip: null,
      meter: 0, ultReady: false, ult: 0, cd: { splash: 0, ranged: 0, special: 0, special2: 0 }, splashT: 0, rangedT: 0, idleT: 0, tauntT: 0,
      lastHit: null, stats: { kos: 0, falls: 0, dealt: 0, taken: 0, ults: 0, charge: {}, selfFalls: 0, envFalls: 0, maxKb: 0, airFrames: 0, aliveFrames: 0, maxDeficit: 0 }, eliminated: false,
      form: null, bodyR: 0, lowT: 0, down: 0, ultCd: 0, ultActive: false, evadeT: 0, slowT: 0, slowF: 1, disgustT: 0, disgustF: 0, disgustImm: 0
    };
  };

  /* A fighter left the stage: lose a life (unless lives are unlimited), credit the KO, keep part of the ultimate charge,
     then wait `respawnDelay` frames off-stage before sim.spawnIn puts them back with invulnerability. */
  sim.respawn = function (m, f) {
    f.form = null; f.bodyR = 0; f.lowT = 0;                                              // any transformation ends with a life (collision body back to normal)
    const def = sim.defOf(f), cfg = m.cfg;
    sim.releaseGrab(m, f);
    if (!cfg.unlimitedLives) f.stocks--;
    f.stats.falls++;
    const lh = f.lastHit, recent = lh && m.frame - lh.t <= B.kills.creditWindow, by = recent && m.fighters[lh.by] && lh.by !== f.id ? m.fighters[lh.by] : null;
    if (by) { by.stats.kos++; sim.addMeter(m, by, LR.pacing.meter.ko, 'ko'); }
    else if (recent && lh.env) f.stats.envFalls++;                                     // knocked out by the arena (Farm Chaos hazard)
    else f.stats.selfFalls++;                                                          // self-elimination (walked / recovered badly off the stage)
    m.lastKO = { id: f.id, by: by ? by.id : null, env: !by && !!(recent && lh.env), x: f.x, y: f.y, z: f.z, frame: m.frame };
    f.lastHit = null;
    if (f.ultActive) { const ui = LR.abilities.get(def.ultimate.ability); if (ui.onOwnerKO) ui.onOwnerKO(m, f); }   // an ultimate with a music / sound bed stops it when its owner is knocked out
    f.meter *= cfg.keepOnLoss; f.ult = 0; f.ultActive = false; f.dmg = 0; f.ultReady = false;
    const R = sim.pickRespawn(m, f);
    f.x = R.x; f.y = R.y; f.z = R.z; f.vx = f.vz = f.kx = f.kz = f.vy = 0;
    f.stun = 0; f.jumps = def.stats.jumps; f.airDodge = true; f.slamUsed = false; f.coyote = 0;
    f.chain = 0; f.chainT = 0; f.launched = false; f.punished = false; f.hitstop = 0;
    f.comboIdx = 0; f.comboWindow = 0; f.comboCd = 0; f.chargeT = 0; f.sprinting = false; f.runT = 0;
    f.dodgeCd = 0; f.slamCd = 0; f.runAtkCd = 0; f.airAtkCd = 0; f.sh = Math.max(f.sh, def.shield.max * .5);
    f.mod = { speed: 0, atk: 0, res: 0, dmg: 0 }; f.mhitT = 0; f.cd.special = 0; f.cd.special2 = 0; f.p = {}; f.airAbil = false; f.hitCount = {}; f.atkAcc = 0; f.slip = null;
    f.buf = sim.newBuffers(); f.idleT = 0; f.tauntT = 0; f.splashT = 0; f.rangedT = 0; f.slowT = 0; f.slowF = 1; f.disgustT = 0; f.disgustF = 0; f.disgustImm = 0; f.status = null;
    sim.enter(m, f, 'neutral', null, true);
    sim.emit(m, { type: 'ko', id: f.id, stocksLeft: Math.max(0, f.stocks), by: by ? by.id : null, x: f.x, y: f.y, z: f.z });
    { let lead = -1e9; for (const o of m.fighters) lead = Math.max(lead, sim.livesLeft(m, o)); for (const o of m.fighters) if (o.stocks > 0) o.stats.maxDeficit = Math.max(o.stats.maxDeficit || 0, lead - sim.livesLeft(m, o)); }   // comeback tracking
    if (f.stocks <= 0) { f.eliminated = true; f.outAt = m.frame; f.down = 0; sim.emit(m, { type: 'eliminated', id: f.id }); }
    else { f.down = cfg.respawnDelay; f.inv = f.down + cfg.respawnInvulnerability; f.blink = 0; }
  };
  sim.spawnIn = function (m, f) {
    f.down = 0; f.inv = m.cfg.respawnInvulnerability; f.blink = m.cfg.respawnInvulnerability; f.respawnT = 70;
    sim.emit(m, { type: 'respawn', id: f.id, x: f.x, y: f.y, z: f.z });
  };

  function tickTimers(m, f, def) {
    const t = (o, k) => { if (o[k] > 0) o[k]--; };
    t(f, 'inv'); t(f, 'blink'); t(f, 'respawnT'); t(f, 'dodgeCd'); t(f, 'slamCd'); t(f, 'runAtkCd'); t(f, 'airAtkCd');
    t(f, 'comboCd'); t(f, 'grabImmune'); t(f, 'shieldLock'); t(f, 'chainT'); t(f, 'splashT'); t(f, 'rangedT'); t(f, 'djT'); t(f, 'tauntT');
    t(f.cd, 'splash'); t(f.cd, 'ranged'); t(f.cd, 'special'); t(f.cd, 'special2'); t(f, 'mhitT'); if (f.disgustT > 0 && --f.disgustT === 0) { f.disgustF = 0; f.disgustImm = f.disgustImmFrames || 0; sim.emit(m, { type: 'disgust_end', id: f.id }); } t(f, 'disgustImm');
    if (f.status) sim.tickStatus(m, f);
    if (sim.identityTick && def.combat) sim.identityTick(m, f, def);
    if (f.lowT > 0) f.lowT--;
    if (f.slowT > 0 && --f.slowT === 0) f.slowF = 1;
    if (f.comboWindow > 0 && --f.comboWindow === 0 && f.state !== 'attack') f.comboIdx = 0;
    if (f.coyote > 0 && --f.coyote === 0 && !f.ground && f.jumps >= def.stats.jumps) f.jumps = def.stats.jumps - 1;   // ground jump forfeited
    if (f.state !== 'shield') {
      f.shLow = Math.min(999, f.shLow + 1);
      if (f.shRegenWait > 0) f.shRegenWait--;
      else if (f.state !== 'shield_break') f.sh = Math.min(def.shield.max, f.sh + def.shield.regen);
    }
  }

  /* ---------- action tries shared by several states ---------- */
  function tryUltimate(m, f, def) {
    const u = def.ultimate;
    if (!sim.peek(f, 'ultimate')) return false;
    const impl = ab(u.ability);
    if (!sim.ultimateReady(m, f) || f.ult > 0 || (impl.canStart && !impl.canStart(m, f, u))) { sim.take(f, 'ultimate'); return false; }   // abilities may veto a restart while their previous effect is still running
    sim.take(f, 'ultimate'); f.meter = 0; f.chargeT = 0; f.ultReady = false; f.ultActive = true; f.stats.ults++;
    sim.emit(m, { type: 'ability', slot: 'ultimate', owner: f.id, character: def.id, ability: u.ability });
    m.ultCtx = f.id; ab(u.ability).start(m, f, u); m.ultCtx = null;
    return true;
  }

  sim.tryAbilities = function (m, f, def, n) {
    const ev = (slot, c) => sim.emit(m, { type: 'ability', slot, owner: f.id, character: def.id, ability: c.ability });
    /* an ability may veto a press (canStart) without spending its cooldown, e.g. a once-per-airtime move */
    const ok = c => { const i = ab(c.ability); return !i.canStart || i.canStart(m, f, c, n); };
    if (def.ranged && f.cd.ranged <= 0 && sim.take(f, 'ranged')) {
      if (ok(def.ranged)) {
        f.cd.ranged = def.ranged.cooldown; f.rangedT = 12; ev('ranged', def.ranged);
        ab(def.ranged.ability).start(m, f, def.ranged, n);
      }
    }
    if (def.special && f.cd.special <= 0 && f.state === 'neutral' && sim.take(f, 'special')) {
      if (ok(def.special)) {
        f.cd.special = def.special.cooldown; ev('special', def.special);
        ab(def.special.ability).start(m, f, def.special, n);
      }
    }
    if (def.special2 && f.cd.special2 <= 0 && f.state === 'neutral' && sim.take(f, 'special2')) {
      if (ok(def.special2)) {
        f.cd.special2 = def.special2.cooldown; ev('special2', def.special2);
        ab(def.special2.ability).start(m, f, def.special2, n);
      }
    }
    if (def.splash && f.cd.splash <= 0 && f.state === 'neutral' && sim.take(f, 'splash')) {
      if (ok(def.splash)) {
        f.cd.splash = def.splash.cooldown; f.splashT = def.splash.animFrames; ev('splash', def.splash);
        ab(def.splash.ability).start(m, f, def.splash, n);
      }
    }
  };

  /* ---------- state handlers ---------- */
  function neutralState(m, f, def, n) {
    if (tryUltimate(m, f, def)) return;
    sim.tryJump(m, f, def);
    if (sim.tryDodge(m, f, def, n)) return;
    if (f.splashT > 0 && def.splash && def.splash.lock) {      // committed to a long ability animation: move slowly, no new attacks
      if (sim.tryShield(m, f, def, n)) return;
      sim.locomote(f, def, n, { speed: def.splash.lock.moveMult, noSprint: true, face: false });
      return;
    }
    if (sim.tryGrab(m, f, def, n)) return;
    if (sim.tryShield(m, f, def, n)) return;
    if (sim.trySlam(m, f, def, n)) return;
    if (sim.tryAttack(m, f, def, n)) { if (f.state !== 'neutral') return; }
    sim.tryAbilities(m, f, def, n);
    if (f.state !== 'neutral') return;                           // an ability may start a move (e.g. a tackle)
    sim.locomote(f, def, n, {});
  }

  function chargeStateH(m, f, def, n) {
    if (tryUltimate(m, f, def)) return;
    /* directional heavies: while charging ON THE GROUND, a tap of JUMP queues the UP heavy and a tap of the SLAM key queues the DOWN heavy
       (tap the other to switch). In the air, jump still cancels the charge into a jump. */
    if (!f.chargeAir && f.ground && sim.take(f, 'jump')) { f.chargeLatch = f.chargeLatch === 'up' ? null : 'up'; sim.emit(m, { type: 'charge_dir', id: f.id, dir: f.chargeLatch || 'forward' }); }
    else if (sim.peek(f, 'jump')) { sim.enter(m, f, 'neutral'); f.chargeT = 0; f.chargeAir = false; f.chargeLatch = null; sim.tryJump(m, f, def); return; }
    if (!f.chargeAir && sim.take(f, 'slam')) { f.chargeLatch = f.chargeLatch === 'down' ? null : 'down'; sim.emit(m, { type: 'charge_dir', id: f.id, dir: f.chargeLatch || 'forward' }); }
    if (sim.tryDodge(m, f, def, n)) return;
    if (sim.tryGrab(m, f, def, n)) return;
    if (!f.chargeAir && sim.tryShield(m, f, def, n)) { f.chargeT = 0; f.chargeLatch = null; sim.emit(m, { type: 'charge_cancel', id: f.id }); return; }   // (an aerial heavy is charged WITH shield held)
    sim.tryAbilities(m, f, def, n);
    if (f.state !== 'charge') return;
    sim.chargeState(m, f, def, n);
  }

  function hitstunState(m, f, def, n) {
    const K = B.knockback;
    f.stun--;
    if (f.techBuf > 0) f.techBuf--;
    if (n.shield && !f.techHeld && !f.ground) f.techBuf = B.tech.window;           // tech input: a fresh shield press while airborne in hitstun
    f.techHeld = !!n.shield;
    if ((n.mx || n.mz) && !f.punished) {                       // limited directional influence
      const room = K.diMax * f.kbInit - Math.hypot(f.diX, f.diZ);
      if (room > 0) {
        let ax = n.mx * K.diAccel, az = n.mz * K.diAccel; const l = Math.hypot(ax, az);
        if (l > room) { ax *= room / l; az *= room / l; }
        f.kx += ax; f.kz += az; f.diX += ax; f.diZ += az;
      }
    }
    if (f.stun <= 0) { f.punished = false; f.launched = false; f.chainT = B.hitstun.chainWindow; sim.enter(m, f, 'neutral'); }
  }

  function ultState(m, f, def, n) {
    f.ult--; f.vx = f.vz = f.kx = f.kz = 0; f.vy = 0; f.noGrav = true;
    const impl = ab(def.ultimate.ability);
    m.ultCtx = f.id;
    if (impl.tickState && f.ult > 0) impl.tickState(m, f, def.ultimate, n);      // e.g. aiming a cannon
    if (f.ult <= 0) { f.ult = 0; sim.enter(m, f, 'neutral'); impl.finish(m, f, def.ultimate); }
    m.ultCtx = null;
  }

  const HANDLERS = {
    neutral: neutralState, charge: chargeStateH, attack: sim.attackState, slam: sim.slamState,
    dodge: sim.dodgeState, shield: sim.shieldState, shield_break: sim.shieldBreakState,
    grab: sim.grabState, hold: sim.holdState, throw: sim.throwState, grabbed: sim.grabbedState,
    hitstun: hitstunState, ult: ultState
  };

  sim.stepFighter = function (m, f, intent) {
    const def = sim.defOf(f), n = sim.cleanIntent(intent);
    sim.bufferInput(f, n);
    if (f.state !== 'neutral') f.idleT = 0;                              // being hit / acting always wakes a dozing fighter, even mid-hitstop
    if (f.hitstop > 0) { f.hitstop--; f.stateT++; return; }              // hitstop: frozen, but inputs still buffer
    tickTimers(m, f, def);
    if (f.critT > 0) f.critT--;
    if (def.passive) ab(def.passive.ability).tick(m, f, def.passive);     // passive abilities set f.mod / f.p
    f.slip = f.ground ? sim.slipAt(m, f) : null;
    f.stateT++;
    /* cosmetic personality timers: idle (dozing off) and taunt. Any movement / combat input wakes the fighter at once. */
    const busy = n.mx || n.mz || n.jump || n.attackPress || n.attackDown || n.shield || n.dodge || n.grab || n.slam || n.splash || n.ranged || n.special || n.special2 || n.ultimate;
    if (f.state === 'neutral' && f.ground && !busy) f.idleT++; else f.idleT = 0;
    if (f.tauntT > 0 && (busy || f.state !== 'neutral')) f.tauntT = 0;
    if (n.taunt && def.taunt && f.state === 'neutral' && f.ground && !busy && f.tauntT <= 0) { f.tauntT = def.taunt.frames; f.idleT = 0; sim.emit(m, { type: 'taunt', id: f.id, character: def.id }); }
    HANDLERS[f.state](m, f, def, n);
    sim.integrate(m, f, def);
    f.shOn = f.state === 'shield';
    const rdy = sim.ultimateReady(m, f);
    if (!f.ultReady && rdy) { f.ultReady = true; sim.emit(m, { type: 'ultimate_ready', id: f.id }); }
    else if (f.ultReady && !rdy) f.ultReady = false;
  };
})();
