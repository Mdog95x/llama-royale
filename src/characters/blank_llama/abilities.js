/* ==== characters/blank_llama/abilities.js — Clear Llama's abilities (PURE) ====
   Plain data manipulation only (entities / emitters / cutscene): no meshes, no DOM, no Math.random (seeded m.rng).
     efficiency            passive: EFFICIENCY (landing a DIFFERENT attack than the last one -> faster cooldown recovery, capped), Shelf Smash's full-charge shatter,
                           crit messages, cosmetic fidgets, voice, the rivalry hook
     home_teleport         E  a RuneScape-style teleport in the held direction (recovery, once per airtime) leaving a rune circle
     perfectly_calculated  shield tap: a counter window; "Calculation Complete." on a read, "#ERROR!" otherwise
     (Spreadsheet Toss = kit `volley`, RuneScape Summon = kit `summon`, Tactical Planning = kit `aura_zone`: configured in character.js)
     --- the ultimate's rampage form (character.js forms.drunk; sim.defOf swaps these in) ---
     bathroom_barrage / vanity_destruction (once per ultimate, warned) / drunken_charge (recovery) / shelf_shield (a broken shelf soaks damage, then splinters)
     shelving_incident     F  cutscene (one Heineken chug) -> the rampage under FULL control (3 phases, a large non-solid bathroom, torn shelves)
                              -> The Final Shelf (a chain-reaction collapse, then a WARNED impact) -> "Bathroom Damage Assessment"
   The bathroom is entities with no collision at all (they can never trap anyone or block a recovery route) and everything is removed when the ultimate ends or its owner is KO'd.
   Flatulence is Green's and corn-vomiting is Red's: neither is here. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, U = LR.util;
  const defOf = f => sim.defOf(f);
  const base = f => LR.characters.get(f.character);
  const clamp = U.clamp;
  const ri = (m, a, b) => a + Math.floor(m.rng() * (b - a + 1));
  const floorAt = (m, x, y, z) => { const v = sim.floorBelow(m, { x, y: y + 1.6, z }); return v === -Infinity ? 0 : v; };
  const floorTop = (m, x, z) => { const v = sim.floorBelow(m, { x, y: 7, z }); return v === -Infinity ? 0 : v; };
  const phaseOf = (ph, t) => { let i = 0; for (let k = 0; k < ph.length; k++) if (t >= ph[k]) i = k; return i; };
  const levelOf = (P, v) => { let l = 0; for (let i = 0; i < P.levels.length; i++) if (v >= P.levels[i].at) l = i; return l; };
  const ult = f => base(f).ultimate;
  const evAt = (m, f, type, extra) => sim.emit(m, Object.assign({ type, id: f.id, x: f.x, y: f.y, z: f.z }, extra || {}));
  const dirOf = (f, n) => (n && n.aim && (n.aim.x || n.aim.z)) ? (() => { const l = Math.hypot(n.aim.x, n.aim.z); return { x: n.aim.x / l, z: n.aim.z / l }; })() : { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) };
  const foesOf = (m, f) => sim.foesOf(m, f);
  const ultEnts = (m, f) => m.entities.filter(e => e.ultOf === f.id);
  const CDS = ['ranged', 'special', 'special2', 'splash'];

  /* ---------------- voice: a shared cooldown, never the same line twice in a row ---------------- */
  function say(m, f, group, force) {
    const V = base(f).passive.voice, p = f.p;
    if (!force && p.lineCd > 0) return false;
    const ids = V.groups[group]; if (!ids || !ids.length) return false;
    let id = ids[ri(m, 0, ids.length - 1)];
    if (id === p.lastLine) { if (ids.length > 1) id = ids[(ids.indexOf(id) + 1) % ids.length]; else if (!force) return false; }
    p.lastLine = id; p.lineCd = ri(m, V.cd[0], V.cd[1]);
    sim.emit(m, { type: 'blank_line', id: f.id, line: id, text: V.lines[id], group, loud: group === 'rage' || group === 'rageFirst', x: f.x, y: f.y, z: f.z });
    return true;
  }
  const sayId = (m, f, id, group) => sim.emit(m, { type: 'blank_line', id: f.id, line: id, text: base(f).passive.voice.lines[id], group: group || 'ult', loud: group === 'rage' || group === 'rageFirst', x: f.x, y: f.y, z: f.z });

  /* ---------------- Efficiency: alternate what lands -> faster cooldown recovery (capped) ---------------- */
  function effGain(m, f, grp) {
    const P = base(f).passive, E = P.eff, p = f.p; if (p.eff == null || p.ultOn || p.drunk) return 0;
    const fresh = p.lastGroup && p.lastGroup !== grp && m.frame - p.lastGroupT <= E.window;
    p.lastGroup = grp; p.lastGroupT = m.frame;
    if (!fresh || p.effGap > 0 || p.eff >= E.max) return 0;
    const b = p.eff; p.eff = Math.min(E.max, p.eff + E.per); p.effGap = E.gap; p.effIdle = 0;
    sim.emit(m, { type: 'eff_gain', id: f.id, src: grp, amount: p.eff - b, eff: p.eff, max: E.max, x: f.x, y: f.y + 1.2, z: f.z });
    return p.eff - b;
  }

  /* ---------------- the rampage form helpers ---------------- */
  function enterForm(m, f) {
    f.form = 'rampage'; f.bodyR = 0;
    const p = f.p; p.drunk = true; p.vanityUsed = false; p.guard = null; p.counterCd = 0; p.tpLock = 0; p.chargeLock = 0; p.barrageN = 0; p.shockCd = 0; p.ph = -1; p.ultPct = 100;
    for (const k of CDS) f.cd[k] = 0;
    f.dodgeCd = 0; f.comboIdx = 0; f.comboWindow = 0;
    evAt(m, f, 'form_fit', { form: 'rampage', radius: 0, height: 0, scale: 1, moved: false });
  }
  function leaveForm(m, f) { f.form = null; f.bodyR = 0; f.p.drunk = false; f.p.guard = null; for (const k of CDS) f.cd[k] = 0; }
  function cleanProps(m, f, how) { for (const e of ultEnts(m, f)) { if (e.prop && e.life > 1 && how) evAt(m, f, 'prop_break', { kind: e.prop.kind, i: e.prop.i, x: e.x, y: e.y, z: e.z, how }); e.life = 1; } }

  /* ---------------- passive: Efficiency ---------------- */
  LR.abilities.register('efficiency', {
    slots: ['passive'],
    effGain, say, levelOf,
    tick(m, f, c) {
      const p = f.p, E = c.eff;
      if (!p.init) {
        p.init = true; p.eff = p.eff != null ? p.eff : 0; p.lvl = levelOf(c, p.eff); p.lineCd = 240; p.lastLine = ''; p.effGap = 0; p.effIdle = 0; p.cdAcc = 0; p.msgCd = 0; p.fidgetAt = ri(m, c.cosmetic.fidgetAfter[0], c.cosmetic.fidgetAfter[1]);
        p.tpLock = 0; p.counterCd = 0; p.guard = null; p.drunk = false; p.ultOn = false; p.ultPct = 0; p.lastGroup = ''; p.lastGroupT = -999; p.vanityUsed = false; p.chargeLock = 0; p.shockCd = 0; p.barrageN = 0; p.finDone = false; p.shatterF = -1;
      }
      for (const k of ['lineCd', 'counterCd', 'msgCd', 'tpLock', 'chargeLock', 'shockCd', 'effGap']) if (p[k] > 0) p[k]--;
      f.mod.speed = 0; f.mod.airAccel = 0; f.mod.res = 0; f.mod.dmg = 0; f.mod.atk = 0;
      /* a guard that ended without a perfect read: "#ERROR!" (the recovery that follows is his weakness) */
      if (p.guard && !(f.state === 'attack' && f.act && f.act.move.id === p.guard.kind)) { if (p.guard.kind === 'perfectly_calculated' && !p.guard.done) evAt(m, f, 'calc_error'); p.guard = null; }
      else if (p.guard) p.guard.t++;
      if (p.drunk) {                                                                                  // ---- the rampage: +25% attack (speed and knockback resistance come from the form's stats); Efficiency is frozen
        f.mod.dmg = ult(f).drunk.atk; p.lvl = c.levels.length - 1; propBreaking(m, f, ult(f));
        return;
      }
      /* ---- Efficiency drains when he stops alternating; faster cooldown recovery while it lasts (a fractional accumulator, deterministic) ---- */
      if (p.eff > 0 && !p.ultOn && ++p.effIdle > E.decay.after && (p.effIdle - E.decay.after) % E.decay.every === 0) { p.eff = Math.max(0, p.eff - E.per); sim.emit(m, { type: 'eff_drop', id: f.id, eff: p.eff, x: f.x, y: f.y, z: f.z }); }
      if (p.eff > 0 && !p.ultOn) { p.cdAcc += p.eff / 100; while (p.cdAcc >= 1) { p.cdAcc -= 1; for (const k of CDS) if (f.cd[k] > 0) f.cd[k]--; } }
      const lvl = levelOf(c, p.eff);
      if (lvl !== p.lvl) { sim.emit(m, { type: 'eff_level', id: f.id, level: lvl, name: c.levels[lvl].name, up: lvl > p.lvl, x: f.x, y: f.y, z: f.z }); p.lvl = lvl; }
      /* move bookkeeping: cosmetic cues for the renderer */
      const a = f.state === 'attack' && f.act, mv = a && a.move;
      if (mv && a.t === 1) {
        if (mv.id === 'shelf_smash') { evAt(m, f, 'shelf_pull', { frames: mv.windup, full: (a.frac || 0) >= base(f).shatter.full, frac: a.frac || 0 }); if (m.rng() < .2) say(m, f, 'hit'); }
        else if (mv.id === 'spreadsheet_toss' && m.rng() < .3) say(m, f, 'sheet');
        else if (mv.id === 'home_teleport') evAt(m, f, 'home_pull', { frames: mv.windup, air: !f.ground });
      }
      /* cosmetic fidgets: they NEVER interrupt movement or combat (only an idle, grounded, calm fighter fidgets, and the renderer drops them on any input) */
      if (f.state === 'neutral' && f.ground && f.idleT >= p.fidgetAt && f.tauntT <= 0 && !p.ultOn) {
        evAt(m, f, 'blank_fidget', { kind: c.fidgets[ri(m, 0, c.fidgets.length - 1)] }); say(m, f, 'idle'); p.fidgetAt = f.idleT + ri(m, c.cosmetic.fidgetAfter[0], c.cosmetic.fidgetAfter[1]);
      }
    },
    /* Shelf Smash: a FULL charge shatters the shelf on impact (more knockback and damage, its own impact) */
    beforeHit(m, f, tgt, h) {
      const p = f.p, SH = base(f).shatter; if (!p || p.drunk || h.fx !== 'blank_shelf_smash' || (h.charge || 0) < SH.full) return h;
      if (p.shatterF !== m.frame) { p.shatterF = m.frame; evAt(m, f, 'shelf_shatter', { tx: tgt.x, ty: tgt.y + 1, tz: tgt.z, dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) }); }
      return Object.assign({}, h, { fx: SH.fx, damage: h.damage * SH.dmg, knockback: { base: h.knockback.base * SH.kb, scale: h.knockback.scale * SH.kb }, hitstop: Math.max(h.hitstop || 0, 6) });
    },
    beforeTaken(m, f, att, h) {
      const p = f.p; if (!p || p.eff == null || h.grab) return;
      const g = p.guard;
      if (g && f.state === 'attack' && f.act && f.act.move.id === g.kind) {
        const C = defOf(f).shield.tapMove;
        if (g.kind === 'perfectly_calculated') { if (g.t <= C.perfect) { g.done = true; calcCounter(m, f, att, C); return false; } return; }       // a perfect read: the hit is cancelled and countered; later it is only a brace
        if (g.kind === 'shelf_shield') return shelfBlock(m, f, att, h, C);
      }
      if (!p.drunk && m.rng() < .06) say(m, f, 'hurt');
    },
    onDealt(m, f, tgt, h) {
      const P = base(f).passive, p = f.p; if (p.eff == null) return;
      if (p.ultOn) { sim.rivalry.onHit(m, f, tgt, h); return; }
      const grp = P.groups[h.fx]; if (!grp) return;
      effGain(m, f, grp);
      if (grp === 'shelf' && p.msgCd <= 0 && m.rng() < P.critMsg.chance) { const T = P.critMsg.texts; p.msgCd = 90; sim.emit(m, { type: 'blank_msg', id: f.id, text: T[ri(m, 0, T.length - 1)], x: tgt.x, y: tgt.y + 2.4, z: tgt.z }); }
    },
    onEvent(m, f, ev) {
      const p = f.p; if (p.eff == null) return;
      if (ev.type === 'ko' && ev.by === f.id && ev.id !== f.id) { say(m, f, 'ko', true); }
      else if (ev.type === 'form_end' && ev.id === f.id) { p.drunk = false; p.guard = null; p.ultOn = false; cleanProps(m, f); sim.emit(m, { type: 'ult_music', on: false, owner: f.id, ko: true }); }
    }
  });

  /* ---------------- shield taps ---------------- */
  function guardTap(m, f, C, n, kind, anim, armorRank) {
    const p = f.p;
    if (p.counterCd == null || p.counterCd > 0 || f.state !== 'neutral' || !f.ground) return;
    p.counterCd = C.cooldown; p.guard = { kind, t: 0, hp: C.hp || 0, done: false, blockCd: 0 };
    const mv = { id: kind, animation: anim, windup: C.window, active: 0, recovery: C.fizzleRecovery, armorRank, armorDmg: C.armorDmg, hit: null };
    sim.beginMove(m, f, n, 'guard', mv, { assist: 0 });
    evAt(m, f, kind === 'shelf_shield' ? 'shelf_start' : 'calc_start', { frames: C.window, perfect: C.perfect });
  }
  function calcCounter(m, f, att, C) {
    const p = f.p; p.guard = null; f.inv = Math.max(f.inv, 6); p.counterCd = Math.max(p.counterCd, C.counterLock);       // a successful read cannot be chained into repeated invulnerability
    sim.enter(m, f, 'neutral', null, true); f.comboIdx = 0; f.comboWindow = 0;
    if (att && att !== f) { f.ang = Math.atan2(att.x - f.x, att.z - f.z); f.faceWant = f.ang; f.atkAng = f.ang; }
    evAt(m, f, 'calc_done', { attacker: att ? att.id : null, radius: C.counter.radius });
    sim.areaHit(m, f, f.x, f.y + 1, f.z, C.counter, { x: Math.sin(f.ang), z: Math.cos(f.ang) });
    say(m, f, 'counter', true);
  }
  function shelfBlock(m, f, att, h, C) {
    const g = f.p.guard, soak = h.damage * C.absorb; g.hp -= soak;
    evAt(m, f, 'shelf_block', { hp: Math.max(0, g.hp), max: C.hp });
    if (g.blockCd <= 0) { g.blockCd = 24; sim.areaHit(m, f, f.x, f.y + 1, f.z, C.counter, { x: Math.sin(f.ang), z: Math.cos(f.ang) }); }      // a small wooden debris shockwave
    if (g.hp <= 0) { evAt(m, f, 'shelf_break'); f.p.guard = null; sim.enter(m, f, 'neutral', null, true); }
    return Object.assign({}, h, { damage: h.damage - soak });
  }
  LR.abilities.register('perfectly_calculated', { slots: [], onTap(m, f, C, n) { guardTap(m, f, C, n, 'perfectly_calculated', 'bcalc_guard', 3); } });
  LR.abilities.register('shelf_shield', { slots: [], onTap(m, f, C, n) { guardTap(m, f, C, n, 'shelf_shield', 'bshield', 3); } });

  /* ---------------- E: Home Teleport ---------------- */
  function launchDir(m, f, n) {
    const R = m.arena.radius, air = !f.ground, r = Math.hypot(f.x, f.z);
    let d, up = n && n.aim && n.aim.y != null ? clamp(n.aim.y, 0, 1) : 0;
    if (n && Math.hypot(n.mx, n.mz) > .2) { d = { x: n.mx, z: n.mz }; if (air && (r > R * .9 || f.y < -2)) up = Math.max(up, .5); }
    else if (air && (r > R * .75 || f.y < -1)) { d = { x: -f.x / (r || 1), z: -f.z / (r || 1) }; up = Math.max(up, .6); }       // no stick while recovering: head home, and up
    else d = { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) };
    const L = Math.hypot(d.x, d.z) || 1; return { x: d.x / L, z: d.z / L, up };
  }
  LR.abilities.register('home_teleport', {
    slots: ['splash'],
    canStart(m, f) { return f.state === 'neutral' && !(f.p.tpLock > 0) && (f.ground || !f.airAbil); },                     // once per airtime (the shared recovery rule)
    start(m, f, c, n) {
      if (!f.ground) f.airAbil = true;
      const d = launchDir(m, f, n); f.p.tp = d; f.p.tpLock = c.lock + c.windup + c.tail;
      const mv = { id: 'home_teleport', animation: c.animation, windup: c.windup, active: 0, recovery: c.tail, landingLag: c.landingLag, float: { frames: c.windup, vy: 0 }, hit: null, fire: { ability: 'home_teleport', at: [c.windup] } };
      sim.beginMove(m, f, n, 'home', mv, { assist: 0 }); f.atkAng = Math.atan2(d.x, d.z); f.faceWant = f.atkAng;
    },
    fire(m, f) {
      const c = defOf(f).splash, p = f.p, d = p.tp || { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng), up: 0 }, ox = f.x, oy = f.y, oz = f.z;
      const dest = sim.safeSpot(m, f, d.x, d.z, c.dist, { up: d.up, upH: c.upH, gap: 1.1 });                              // never through the rim, never inside a fighter or a platform
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x: ox, y: oy, z: oz, vx: 0, vz: 0, yaw: f.ang, life: 70, shape: null, bounds: { type: 'none' }, despawnOnHit: false, hit: null, visual: { id: 'blank_glyph', life: 70 } });
      sim.teleport(m, f, dest, { kind: 'home', vy: dest.ground ? 0 : (d.up > .2 ? .13 : .04) });
      f.inv = Math.max(f.inv, c.inv); f.ang = Math.atan2(d.x, d.z); f.faceWant = f.ang; f.atkAng = f.ang;
      evAt(m, f, 'home_done', { ox, oy, oz, dx: d.x, dz: d.z, up: d.up });
    }
  });
  LR.abilities.register('drunken_charge', {
    slots: ['splash'],
    canStart(m, f) { return f.state === 'neutral' && !(f.p.chargeLock > 0) && (f.ground || !f.airAbil); },
    start(m, f, c, n) {
      if (!f.ground) f.airAbil = true;
      const d = launchDir(m, f, n); f.p.charge = d; f.p.chargeHit = {}; f.p.chargeLock = c.lock + c.windup + c.frames;
      const at = []; for (let k = 0; k < c.frames; k++) at.push(c.windup + k);
      const mv = { id: 'drunken_charge', animation: c.animation, windup: c.windup, active: 0, recovery: Math.max(c.lock, c.frames), landingLag: c.landingLag, hit: null, fire: { ability: 'drunken_charge', at } };
      sim.beginMove(m, f, n, 'charge', mv, { assist: 0 }); f.atkAng = Math.atan2(d.x, d.z); f.faceWant = f.atkAng;
      evAt(m, f, 'charge_pull', { frames: c.windup, air: !f.ground });
    },
    fire(m, f, a, mv, i) {
      const c = defOf(f).splash, p = f.p, d = p.charge || { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng), up: 0 };
      if (i === 0) { f.inv = Math.max(f.inv, c.inv); f.vy = c.up * (.8 + .5 * d.up); f.ground = false; evAt(m, f, 'charge_launch', { dx: d.x, dz: d.z }); }
      f.vx = d.x * c.speed; f.vz = d.z * c.speed;
      if (i % 3 === 0) evAt(m, f, 'charge_debris', { dx: d.x, dz: d.z });                                                      // flying wooden debris
      for (const o of foesOf(m, f)) {                                                                                           // knocks opponents aside: every victim at most once per charge
        if (p.chargeHit[o.id] || o.inv > 0) continue;
        const rx = o.x - f.x, rz = o.z - f.z; if (Math.hypot(rx, rz) > c.push.radius || Math.abs(o.y - f.y) > c.push.vertical) continue;
        p.chargeHit[o.id] = 1; sim.resolveHit(m, f, o, sim.makeHit(c.push, { dir: { x: d.x, z: d.z }, melee: true, strength: 'medium', fx: c.push.fx, hitstop: 0 }));
      }
      if (i === c.frames - 1) { f.vx *= .3; f.vz *= .3; }                                                                       // no endless drift
    }
  });

  /* ---------------- (drunk) Q: Bathroom Barrage, G: Vanity Destruction ---------------- */
  LR.abilities.register('bathroom_barrage', {
    slots: ['ranged'],
    canStart(m, f) { return f.state === 'neutral'; },
    start(m, f, c, n) {
      f.p.shotAim = dirOf(f, n);
      const mv = { id: 'bathroom_barrage', animation: c.animation, windup: c.windup, active: 0, recovery: c.endLag, moveMult: c.moveMult, hit: null, fire: { ability: 'bathroom_barrage', at: [c.windup] } };
      sim.beginMove(m, f, n, 'barrage', mv, { assist: 1.5 }); f.atkAng = Math.atan2(f.p.shotAim.x, f.p.shotAim.z); f.faceWant = f.atkAng;
    },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).ranged, p = f.p, d = p.shotAim || dirOf(f, n), S = c.shot, kind = c.order[p.barrageN++ % c.order.length];                    // a fixed order of cosmetic shapes, one predictable behaviour
      const hit = sim.makeHit(S, { fx: S.fx, melee: false });
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x: f.x + d.x * .9, y: f.y + 1.4, z: f.z + d.z * .9, vx: d.x * S.speed, vz: d.z * S.speed, vy: S.vy, gravity: S.gravity, yaw: Math.atan2(d.x, d.z), life: S.life,
        shape: { type: 'cylinder', radius: S.radius, yMin: -.6, yMax: 1.2 }, bounds: { type: 'radial', margin: 8 }, despawnOnHit: true, hit, visual: { id: 'bath_acc', kind } });
      evAt(m, f, 'barrage_throw', { kind, dx: d.x, dz: d.z });
    }
  });
  LR.abilities.register('vanity_destruction', {
    slots: ['special'],
    canStart(m, f) { return f.state === 'neutral' && f.ground && !f.p.vanityUsed; },
    start(m, f, c, n) {
      f.p.vanityUsed = true;
      const mv = { id: 'vanity_destruction', animation: c.animation, windup: c.windup, active: 0, recovery: c.endLag, hit: null, fire: { ability: 'vanity_destruction', at: [c.fireAt] } };
      sim.beginMove(m, f, n, 'vanity', mv, { assist: 3 }); evAt(m, f, 'vanity_pull', { frames: c.windup });
    },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).special, R = m.arena.radius, [foe, fd] = sim.nearest(m, f);
      let d = { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) }, dist = (c.minDist + c.maxDist) / 2;
      if (foe && fd > .1) { d = { x: (foe.x - f.x) / fd, z: (foe.z - f.z) / fd }; dist = clamp(fd, c.minDist, c.maxDist); }
      let tx = f.x + d.x * dist, tz = f.z + d.z * dist; const r = Math.hypot(tx, tz), lim = R - 1.5; if (r > lim) { tx *= lim / r; tz *= lim / r; }
      const ty = floorTop(m, tx, tz), sx = f.x + d.x * 1.2, sz = f.z + d.z * 1.2, sy = f.y + 3.0, T = c.flight;
      const vy = (ty - sy) / T + c.gravity * (T + 1) / 2;
      for (const e of ultEnts(m, f)) if (e.prop && e.prop.kind === 'vanity' && e.life > 1) breakProp(m, f, e, 'torn', true);      // he tears it away from its mounting
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x: sx, y: sy, z: sz, vx: (tx - sx) / T, vz: (tz - sz) / T, vy, gravity: c.gravity, yaw: Math.atan2(d.x, d.z), life: T + 40, shape: { type: 'cylinder', radius: .05, yMin: -.05, yMax: .05 }, hit: null,
        bounds: { type: 'none' }, despawnOnHit: false, explode: Object.assign({}, c.hit, { onExpire: false }), visual: { id: 'bath_prop', kind: 'vanity', flying: true, flight: T } });
      evAt(m, f, 'vanity_target', { x: tx, y: ty, z: tz, radius: c.hit.radius, frames: T });                                   // a clear impact warning
      sayId(m, f, 'u3', 'rage');
    }
  });

  /* ---------------- the bathroom: non-solid props, destructible ---------------- */
  function propEnt(m, f, kind, i, x, z, yOff, hp, life, extra) {
    const y = floorTop(m, x, z) + yOff;
    const e = sim.spawnEntity(m, { type: 'linear', owner: f.id, x, y, z, vx: 0, vz: 0, yaw: extra && extra.yaw || 0, life, shape: null, hit: null, bounds: { type: 'none' }, despawnOnHit: false, prop: { kind, i, hp }, visual: { id: 'bath_prop', kind, i, crooked: !!(extra && extra.crooked), scale: (extra && extra.scale) || 1, span: extra && extra.span } });
    e.ultOf = f.id; return e;
  }
  function bathAt(m, f, B, u) {
    const R = m.arena.radius, lim = R - B.margin; let x = f.p.bath.wx + f.p.bath.rx * u, z = f.p.bath.wz + f.p.bath.rz * u; const r = Math.hypot(x, z); if (r > lim) { x *= lim / r; z *= lim / r; } return { x, z };
  }
  function buildBath(m, f, c) {
    const B = c.bath, p = f.p, fx = Math.sin(f.ang), fz = Math.cos(f.ang), R = m.arena.radius;
    let wx = f.x + fx * B.wallDist, wz = f.z + fz * B.wallDist; const r = Math.hypot(wx, wz), lim = R - B.margin - 1; if (r > lim) { wx *= lim / r; wz *= lim / r; }
    p.bath = { wx, wz, rx: fz, rz: -fx, fx, fz }; const life = c.cutscene.frames + c.drunk.frames + c.finale.total + 900;
    const yaw = Math.atan2(p.bath.fx, p.bath.fz), sc = B.scale || 1;
    /* the large-scale set dressing first (never breakable by swings; it goes down in the final chain reaction): a tiled floor over most of the arena and the tiled wall */
    const fl = propEnt(m, f, 'floor', 0, 0, 0, .04, 1, life, { yaw, span: R * B.floor.radius }); fl.prop.locked = true; fl.prop.decor = true;
    const wl = propEnt(m, f, 'wall', 0, wx, wz, 0, 1, life, { yaw, span: B.halfSpan, scale: sc }); wl.prop.locked = true; wl.prop.decor = true;
    B.shelves.forEach((u, i) => { const q = bathAt(m, f, B, u); propEnt(m, f, 'shelf', i, q.x, q.z, B.shelfY[i], 1, life, { yaw, scale: sc }); });
    B.pieces.forEach((pc, i) => { const q = bathAt(m, f, B, pc.u); propEnt(m, f, pc.kind, i, q.x, q.z, pc.kind === 'mirror' ? 2.6 : 0, pc.hp, life, { yaw, scale: sc }); });
    sim.emit(m, { type: 'bath_build', id: f.id, owner: f.id, x: wx, y: floorTop(m, wx, wz), z: wz, fx: p.bath.fx, fz: p.bath.fz });
  }
  function breakProp(m, f, e, how, quiet) {
    if (!e.prop || e.life <= 1 || e.prop.decor) return false;
    e.prop.hp = 0; e.life = 1;
    evAt(m, f, 'prop_break', { kind: e.prop.kind, i: e.prop.i, x: e.x, y: e.y, z: e.z, how });
    if (e.prop.kind === 'shelf') { const em = m.emitters.find(q => q.owner === f.id && q.ability === 'shelving_incident'); if (em && f.p.ph !== 2) em.queue.push({ at: em.t + ult(f).drunk.replaceEvery, i: e.prop.i }); }
    if (!quiet && f.p.shockCd <= 0) { f.p.shockCd = ult(f).drunk.breakShock.gap; sim.areaHit(m, f, e.x, e.y + .6, e.z, ult(f).drunk.breakShock, { x: Math.sin(f.ang), z: Math.cos(f.ang) }); }
    return true;
  }
  /* his swings and the heavy's tearing hit the temporary furniture (a prop breaks at most once; a shockwave at most every 24 frames) */
  function propBreaking(m, f, UL) {
    const a = f.state === 'attack' && f.act, mv = a && a.move; if (!mv) return;
    const reach = UL.drunk.reach;
    if (mv.id === 'shelf_removal' && a.t === mv.windup) {                                                                       // the heavy: tear the nearest shelf off the wall
      let best = null, bd = 7.5; for (const e of ultEnts(m, f)) if (e.prop && e.prop.kind === 'shelf' && e.life > 1 && !e.prop.locked) { const d = Math.hypot(e.x - f.x, e.z - f.z); if (d < bd) { bd = d; best = e; } }
      evAt(m, f, 'shelf_rip', { found: !!best, x: best ? best.x : f.x, y: best ? best.y : f.y + 1.6, z: best ? best.z : f.z });
      if (best) breakProp(m, f, best, 'torn', true);
    }
    if (a.t > mv.windup && a.t <= mv.windup + (mv.active || 0) + 1 && mv.hit) {
      for (const e of ultEnts(m, f)) {
        if (!e.prop || e.life <= 1 || e.prop.locked) continue;
        const dx = e.x - f.x, dz = e.z - f.z, d = Math.hypot(dx, dz); if (d > reach + 1.2 || Math.abs(e.y - (f.y + 1)) > 3.6) continue;
        if (d > .8 && (dx * Math.sin(f.atkAng) + dz * Math.cos(f.atkAng)) / d < -.1) continue;
        breakProp(m, f, e, 'smashed');
      }
    }
  }

  /* ======================= F: The Shelving Incident ======================= */
  function lastShelf(m, f, c) {                                                                                                  // phase 3: ONE remaining, crooked shelf in front of him; the others are gone
    const p = f.p, F = c.finale, B = c.bath, R = m.arena.radius;
    /* every missing shelf goes back up (the whole wall, ready for the chain reaction) */
    const have = {}; for (const e of ultEnts(m, f)) if (e.prop && e.prop.kind === 'shelf' && e.life > 1) have[e.prop.i] = 1;
    if (p.bath) B.shelves.forEach((u, i) => { if (have[i]) return; const q = bathAt(m, f, B, u); const e = propEnt(m, f, 'shelf', i, q.x, q.z, B.shelfY[i], 1, F.total + c.drunk.frames + 400, { yaw: Math.atan2(p.bath.fx, p.bath.fz), scale: B.scale || 1 }); evAt(m, f, 'shelf_new', { i, x: e.x, y: e.y, z: e.z }); });
    let x = f.x + Math.sin(f.ang) * F.forward, z = f.z + Math.cos(f.ang) * F.forward; const r = Math.hypot(x, z), lim = R - 2.2; if (r > lim) { x *= lim / r; z *= lim / r; }
    const e = propEnt(m, f, 'shelf', 99, x, z, 2.6, 999, F.total + 900, { crooked: true, yaw: Math.atan2(x - f.x, z - f.z) }); e.prop.locked = true;
    p.finalShelf = { x, y: e.y, z }; evAt(m, f, 'last_shelf', { x, y: e.y, z, crooked: true });
  }
  function module_ult() {
    LR.abilities.register('shelving_incident', {
      slots: ['ultimate'],
      canStart(m, f) { return !m.emitters.some(e => e.owner === f.id && e.ability === 'shelving_incident') && !ultEnts(m, f).length && !f.p.drunk; },
      start(m, f) { const c = ult(f); m.cutscene = { owner: f.id, t: 0, frames: c.cutscene.frames }; f.hitCount = {}; sim.emit(m, { type: 'cutscene_start', owner: f.id, character: f.character }); },
      cutsceneTick(m, f, c, t) {
        const C = c.cutscene, p = f.p, ev = (type, extra) => sim.emit(m, Object.assign({ type, id: f.id, owner: f.id, x: f.x, y: f.y, z: f.z }, extra || {}));
        if (t === 1) { p.ultOn = true; ev('blank_still'); }
        if (t === 2) sim.emit(m, { type: 'ult_music', on: true, beat: c.music.beat, bpm: c.music.bpm, owner: f.id });                // the relaxed, medieval-fantasy RPG-inspired start
        if (t === 4) { ev('ult_duck'); }
        if (t === C.deskAt) ev('blank_desk');
        if (t === C.sheetAt) ev('sheet_perfect');
        if (t === C.satisfiedAt) ev('blank_satisfied');
        if (t === C.bottlesAt) ev('bottles_appear', { n: C.drinks.length });
        C.drinks.forEach((dt, k) => { if (t === dt) { ev('blank_drink', { n: k + 1, of: C.drinks.length }); ev('sheet_decay', { level: k + 1 }); ev('ult_stage', { stage: k + 1 }); } });
        if (t === C.errorsAt) ev('sheet_errors', { errors: ['#ERROR!', '#REF!', '#VALUE!', '#DIV/0!'] });
        if (t === C.lightsFrom) ev('ult_lights');
        if (t === C.slamAt) { ev('laptop_slam'); ev('ult_duck'); }
        if (t === C.rageAt) { ev('blank_rage'); ev('ult_stage', { stage: 5 }); }
        if (t === C.bathAt) buildBath(m, f, c);
        if (t === C.typeStart) sim.emit(m, { type: 'ult_line', id: 'blank_ult', text: c.line });
        if (t === C.stareAt) ev('blank_stare');
        if (t === C.ripAt) {                                                                                                     // he grabs the first shelf and rips it off the wall
          let best = null, bd = 99; for (const e of ultEnts(m, f)) if (e.prop && e.prop.kind === 'shelf' && e.life > 1) { const d = Math.hypot(e.x - f.x, e.z - f.z); if (d < bd) { bd = d; best = e; } }
          if (best) { evAt(m, f, 'shelf_rip', { found: true, x: best.x, y: best.y, z: best.z, first: true }); best.prop.hp = 0; best.life = 1; p.firstShelf = best.prop.i; }
        }
      },
      cutsceneEnd(m, f, c) {
        const p = f.p;
        if (!f.ultActive || !sim.alive(f)) { cleanProps(m, f); p.ultOn = false; sim.emit(m, { type: 'ult_music', on: false, owner: f.id, ko: true }); sim.emit(m, { type: 'cutscene_end', owner: f.id }); return; }
        const fl = sim.floorBelow(m, f); if (fl > -Infinity) { f.y = fl; f.ground = true; f.vy = 0; }
        f.vx = f.vz = f.kx = f.kz = 0; sim.enter(m, f, 'neutral', null, true); f.ult = 0; f.inv = 0;
        p.ultOn = true; p.finDone = false; p.quiet = 0; p.finalShelf = null;
        enterForm(m, f);
        const S = c.drunk.shock; evAt(m, f, 'blank_drunk', { radius: S.radius });
        sim.emit(m, { type: 'shake', amount: S.shake.amount, scope: 'global', ids: [f.id] });
        sim.areaHit(m, f, f.x, f.y + 1, f.z, S, { x: Math.sin(f.ang), z: Math.cos(f.ang) });
        const em = { id: m.nextId++, ability: 'shelving_incident', owner: f.id, t: 0, ph: -1, nextVocal: ri(m, c.drunk.vocal.every[0], c.drunk.vocal.every[1]), after: 0, queue: [], accN: 0 };
        if (p.firstShelf != null) em.queue.push({ at: c.drunk.replaceEvery, i: p.firstShelf });
        m.emitters.push(em);
        sim.emit(m, { type: 'ult_arena', id: f.id, on: true });
        sim.emit(m, { type: 'cutscene_end', owner: f.id });
      },
      tickEmitter(m, em) { const f = m.fighters[em.owner]; m.ultCtx = em.owner; const done = tickDrunk(m, f, em); m.ultCtx = null; return done; },
      /* The Final Shelf: a measuring tape, "one millimetre", the looks, a WARNED collapse */
      tickState(m, f, c) {
        const F = c.finale, p = f.p, u = F.total - f.ult; f.vx = f.vz = 0;
        if (u === Math.max(1, F.tapeAt)) evAt(m, f, 'tape_out');
        if (u === F.measureAt) evAt(m, f, 'tape_measure', { mm: 1 });
        if (u === F.look1) evAt(m, f, 'finale_look', { k: 1 }); if (u === F.look2) evAt(m, f, 'finale_look', { k: 2 }); if (u === F.look3) evAt(m, f, 'finale_look', { k: 3 });
        if (u === F.loseAt) { evAt(m, f, 'finale_lose'); sayId(m, f, 'u6', 'rage'); sim.emit(m, { type: 'ult_stage', id: f.id, stage: 7 }); }
        if (u === F.warnAt) {
          const s = p.finalShelf || { x: f.x, y: f.y, z: f.z }; p.tx = s.x; p.tz = s.z; p.ty = floorTop(m, s.x, s.z);
          evAt(m, f, 'bath_target', { x: p.tx, y: p.ty, z: p.tz, radius: F.radius, frames: F.total - F.warnAt });
          evAt(m, f, 'ult_finale');                                                                                              // the dramatic buildup cue
        }
        /* THE CHAIN REACTION: every remaining shelf and fixture collapses in turn, from the far ends towards the final shelf, then the set dressing */
        const CH = F.chain;
        if (u === CH.from) {
          const s = p.finalShelf || f, list = ultEnts(m, f).filter(e => e.prop && e.life > 1 && e.prop.i !== 99 && !e.prop.decor).sort((a, b) => Math.hypot(b.x - s.x, b.z - s.z) - Math.hypot(a.x - s.x, a.z - s.z) || a.id - b.id);
          p.chain = { ids: list.map(e => e.id), k: 0 }; evAt(m, f, 'chain_start', { n: list.length, x: s.x, y: s.y || f.y, z: s.z });
        }
        if (p.chain && u > CH.from && (u - CH.from) % CH.every === 0) {
          const ch = p.chain; let e = null; while (ch.k < ch.ids.length && !e) { const id = ch.ids[ch.k++]; e = m.entities.find(q => q.id === id && q.life > 1) || null; }
          if (e) {
            e.prop.hp = 0; e.life = 1; const n = ch.k;
            evAt(m, f, 'prop_break', { kind: e.prop.kind, i: e.prop.i, x: e.x, y: e.y, z: e.z, how: 'chain' });
            evAt(m, f, 'chain_break', { kind: e.prop.kind, x: e.x, y: e.y, z: e.z, n, of: ch.ids.length });
            if (n % CH.hitEvery === 0) sim.areaHit(m, f, e.x, floorTop(m, e.x, e.z) + .6, e.z, CH.hit, { x: Math.sin(f.ang), z: Math.cos(f.ang) });
          } else if (!ch.decor) { ch.decor = true; for (const q of ultEnts(m, f)) if (q.prop && q.prop.decor && q.life > 1) evAt(m, f, 'prop_break', { kind: q.prop.kind, i: q.prop.i, x: q.x, y: q.y, z: q.z, how: 'chain' }); }
        }
        if (u === F.total - 16) evAt(m, f, 'shelf_final_rip');
      },
      finish(m, f, c) {
        const F = c.finale, p = f.p; if (p.tx == null) { const s = p.finalShelf || f; p.tx = s.x; p.tz = s.z; p.ty = floorTop(m, s.x, s.z); }
        f.vx = f.vz = f.kx = f.kz = 0;
        const H2 = { radius: F.radius, vertical: F.vertical, damage: F.damage, knockback: F.knockback, lift: F.lift, stun: F.stun, strength: 'ultimate', fx: 'blank_collapse', hitstop: 7,
          shield: { damage: F.damage * 2.4, push: .08, breakStun: 90, meterGain: 0 }, shake: { amount: .9, scope: 'involved', onShield: true } };
        evAt(m, f, 'bath_collapse', { x: p.tx, y: p.ty, z: p.tz, radius: F.radius });
        sim.emit(m, { type: 'shake', amount: F.shake, scope: 'global', ids: [f.id] });
        sim.areaHit(m, f, p.tx, p.ty + .5, p.tz, H2, { x: 0, z: 1 });                                                           // the spectacular, WARNED collapse
        cleanProps(m, f, 'collapse');
        leaveForm(m, f);
        p.eff = base(f).passive.eff.after; p.effIdle = 0; p.lastGroup = ''; p.finDone = true; p.tx = null; p.finalShelf = null; p.chain = null;
        sim.emit(m, { type: 'ult_restore', id: f.id });
      },
      onOwnerKO(m, f) { cleanProps(m, f); f.p.ultOn = false; f.p.drunk = false; sim.emit(m, { type: 'ult_music', on: false, owner: f.id, ko: true }); sim.emit(m, { type: 'ult_restore', id: f.id, ko: true }); }
    });

    /* one frame of the drunk state. Returns true when the whole ultimate is over. */
    function tickDrunk(m, f, em) {
      const c = ult(f), D = c.drunk, F = c.finale, B = c.bath, p = f.p;
      if (!sim.alive(f) || !f.ultActive) { cleanProps(m, f); p.ultOn = false; p.drunk = false; if (f.form) leaveForm(m, f); return true; }
      em.t++; const t = em.t, total = D.frames + F.total;
      /* ---- after the collapse: "Bathroom Damage Assessment", a post-ultimate line, the music out ---- */
      if (p.finDone) {
        em.after++;
        if (em.after === F.after.sheetAt) evAt(m, f, 'assessment', { title: 'Bathroom Damage Assessment' });
        if (em.after === F.after.musicOutAt) sim.emit(m, { type: 'ult_music', on: false, owner: f.id });
        if (em.after === F.after.lineAt) say(m, f, 'post', true);
        if (em.after >= F.after.done) { p.ultOn = false; return true; }
        return false;
      }
      p.ultPct = Math.max(0, Math.round(100 * (1 - t / total))); p.quiet = 0;
      sim.rivalry.tick(m, f);                                                                                                    // the reusable rivalry hook (Red Llama's shouts); presentation only
      if (t <= D.frames) {
        const ph = phaseOf(D.phases, t);
        if (ph !== em.ph) {
          em.ph = ph; p.ph = ph; sim.emit(m, { type: 'ult_phase', id: f.id, ph: ph + 1, name: ['The First Shelf', 'Complete Bathroom Chaos', 'Structural Disagreement'][ph], x: f.x, y: f.y, z: f.z });
          if (ph === 2) { lastShelf(m, f, c); em.queue.length = 0; sim.emit(m, { type: 'ult_stage', id: f.id, stage: 6 }); em.straighten = t + 60; }
        }
        /* replacement shelves appear throughout (never in the last phase) */
        for (let k = em.queue.length - 1; k >= 0; k--) if (em.queue[k].at <= t && ph < 2) {
          const it = em.queue.splice(k, 1)[0], n = ultEnts(m, f).filter(e => e.prop && e.prop.kind === 'shelf' && e.life > 1).length;
          if (n < D.maxShelves) { const q = bathAt(m, f, B, B.shelves[it.i]); const e = propEnt(m, f, 'shelf', it.i, q.x, q.z, B.shelfY[it.i], 1, F.total + D.frames + 400, { yaw: Math.atan2(p.bath.fx, p.bath.fz), scale: B.scale || 1 }); evAt(m, f, 'shelf_new', { i: it.i, x: e.x, y: e.y, z: e.z }); }
        }
        /* phase 2: accessories fly across the arena (cosmetic only), the plumbing sprays (cosmetic only) */
        if (ph >= 1 && t % 30 === 0 && ultEnts(m, f).filter(e => e.visual && e.visual.id === 'bath_acc' && !e.hit).length < B.ambient.count) {
          const kind = B.acc[em.accN++ % B.acc.length], sgn = em.accN % 2 ? 1 : -1, R = m.arena.radius, ang = (em.accN * 1.7) % 6.283, x = Math.sin(ang) * R * .9, z = Math.cos(ang) * R * .9;
          const e = sim.spawnEntity(m, { type: 'linear', owner: f.id, x, y: floorTop(m, x, z) + 5, z, vx: -x / 70 * sgn * .9, vz: -z / 70 * sgn * .9, vy: .05, gravity: .003, yaw: ang, life: 90, shape: null, hit: null, bounds: { type: 'none' }, despawnOnHit: false, visual: { id: 'bath_acc', kind, ambient: true } }); e.ultOf = f.id;
        }
        if (ph >= 1 && t % B.plumbing.every === 0 && p.bath) evAt(m, f, 'plumbing_spray', { x: p.bath.wx, z: p.bath.wz, y: floorTop(m, p.bath.wx, p.bath.wz), t });
        if (ph === 2 && em.straighten != null) {                                                                                 // he tries to straighten the crooked shelf; it stays crooked
          if (t === em.straighten) evAt(m, f, 'shelf_straighten', { x: p.finalShelf.x, y: p.finalShelf.y, z: p.finalShelf.z });
          if (t === em.straighten + 30) evAt(m, f, 'shelf_crooked', { x: p.finalShelf.x, y: p.finalShelf.y, z: p.finalShelf.z });
        }
        if (t >= em.nextVocal && f.state !== 'hitstun') { if (!em.vfirst) { em.vfirst = true; say(m, f, 'rage', true); } else say(m, f, 'rage', true); em.nextVocal = t + ri(m, D.vocal.every[0], D.vocal.every[1]); }
        if (t === D.frames && f.state !== 'ult') {                                                                               // The Final Shelf
          sim.enter(m, f, 'ult', null, true); f.ult = F.total; f.inv = 0; f.vx = f.vz = f.kx = f.kz = 0; p.guard = null;
          sim.emit(m, { type: 'ult_phase', id: f.id, ph: 4, name: 'The Final Shelf', x: f.x, y: f.y, z: f.z });
        }
      }
      return false;
    }
  }
  module_ult();

  /* ---------------- AI profile: a calculating mid-range fighter that mixes its attacks (Efficiency rewards it) ---------------- */
  LR.aiProfiles.register('blank', Object.freeze(Object.assign({}, LR.aiProfiles.get('default'), {
    meleeRange: 2.6, closeSlow: 1.2, heavyW: .22, comboW: .55, grabW: .05, backoffW: .1, dodgeAwayW: .12, heavyHold: [18, 100],
    keep: 0, shoot: [3, 9], shootProb: .0, tapChance: .3, decideCd: [10, 24],
    airAttackProb: .12, jumpProb: .015, hopUpProb: .06, hopUpHeight: 1.3,
    splashRange: 0, splashProb: 0, rangedMin: 3.5, rangedMax: 11, rangedProb: .06,                         /* Spreadsheet Toss: mid range */
    specialProb: .03, specialWhen: (f, d) => (f.p && f.p.drunk) ? (!f.p.vanityUsed && d > 4 && d < 10) : d < 12,                 /* the golem: whenever a foe is around */
    special2Prob: .03, special2When: (f, d) => !(f.p && f.p.drunk) && d > 2 && d < 6.5,                                         /* the grid: where they are about to stand */
    ultRange: 12, ultProb: .08, decoyFool: 0
  })));
})();
