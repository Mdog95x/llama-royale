/* ==== characters/blank_llama/abilities.js — Clear Llama's abilities (PURE) ====
   Plain data manipulation only (entities / emitters / cutscene): no meshes, no DOM, no Math.random (seeded m.rng).
     extremely_particular  passive: the OPTIMIZATION METER (levels, gains with per-source gaps, decay, cooldown recovery), crit messages, cosmetic fidgets, voice, the rivalry hook
     spreadsheet_warfare   Q  laptop opens, a ROW of spreadsheet cells is launched (more cells / knockback when optimized)
     grand_exchange        G  a fictional RPG item from a FIXED order (the next one is announced): direct / knockback / bouncing / spread / area / heavy
     heineken_break        V  +20% Optimization, a brief attack and knockback-resistance bonus, then the empty bottle is thrown
     teleport_tablet       E  a short validated teleport (recovery, once per airtime) leaving glowing symbols
     perfectly_calculated  shield tap: a counter window; "Calculation Complete." on a read, "#ERROR!" otherwise
     --- the drunk form (character.js forms.drunk; sim.defOf swaps these in) ---
     bathroom_barrage / vanity_destruction (once per ultimate, warned) / drunken_charge (recovery) / shelf_shield (a broken shelf soaks damage, then splinters)
     shelving_incident     F  cutscene -> drunk form under FULL control (3 phases, a non-solid bathroom, torn shelves) -> The Final Shelf (a WARNED collapse) -> "Bathroom Damage Assessment"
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
  const SRC = { blank_slash: 'melee', blank_1: 'melee', blank_2: 'melee', blank_3: 'melee', blank_sword: 'sword', blank_cell: 'sheet', blank_rune: 'exchange', blank_item: 'exchange', blank_coin: 'exchange', blank_potion: 'exchange', blank_lobster: 'exchange', blank_bottle: 'bottle', blank_counter: 'counter' };
  const PROJ = { blank_cell: 1, blank_rune: 1, blank_item: 1, blank_coin: 1, blank_potion: 1, blank_lobster: 1, blank_bottle: 1 };
  const drunk = f => !!(f.p && f.p.drunk);
  const empowered = f => !drunk(f) && !f.p.ultOn && (f.p.opt || 0) >= base(f).passive.opt.empowerAt;

  /* ---------------- voice: a shared cooldown, never the same line twice in a row ({beer} is substituted at presentation time) ---------------- */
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

  /* ---------------- the Optimization meter ---------------- */
  function addOpt(m, f, amount, keepQuiet) {
    const O = base(f).passive.opt, p = f.p, before = p.opt || 0;
    p.opt = clamp(before + amount, 0, O.max); if (amount > 0 && !keepQuiet) p.quiet = 0; return p.opt - before;
  }
  /* a gain from a named source: a per-source gap (anti-farming); never inside the ultimate */
  function gain(m, f, src, opt) {
    const O = base(f).passive.opt, p = f.p; if (p.opt == null || p.ultOn || p.drunk) return 0;
    if (p.gcd[src] > 0) return 0;
    p.gcd[src] = (opt && opt.gap != null) ? opt.gap : (O.gap[src] || 0);
    const g = addOpt(m, f, (opt && opt.amount != null) ? opt.amount : O.gain[src]);
    p.combatT = O.combatFrames;
    if (g > 0) sim.emit(m, { type: 'opt_gain', id: f.id, src, amount: g, opt: p.opt, x: f.x, y: f.y + 1.2, z: f.z });
    return g;
  }
  function spend(m, f, amount) { const p = f.p, b = p.opt; p.opt = Math.max(0, p.opt - amount); evAt(m, f, 'opt_spend', { amount: b - p.opt, opt: p.opt }); }

  /* ---------------- the drunk form helpers ---------------- */
  function enterForm(m, f) {
    f.form = 'drunk'; f.bodyR = 0;
    const p = f.p; p.drunk = true; p.vanityUsed = false; p.guard = null; p.counterCd = 0; p.tpLock = 0; p.chargeLock = 0; p.barrageN = 0; p.shockCd = 0; p.ph = -1; p.ultPct = 100;
    for (const k of ['ranged', 'special', 'special2', 'splash']) f.cd[k] = 0;
    f.dodgeCd = 0; f.comboIdx = 0; f.comboWindow = 0;
    evAt(m, f, 'form_fit', { form: 'drunk', radius: 0, height: 0, scale: 1, moved: false });
  }
  function leaveForm(m, f) { f.form = null; f.bodyR = 0; f.p.drunk = false; f.p.guard = null; for (const k of ['ranged', 'special', 'special2', 'splash']) f.cd[k] = 0; }
  function cleanProps(m, f, how) { for (const e of ultEnts(m, f)) { if (e.prop && e.life > 1 && how) evAt(m, f, 'prop_break', { kind: e.prop.kind, i: e.prop.i, x: e.x, y: e.y, z: e.z, how }); e.life = 1; } }

  /* ---------------- passive: Extremely Particular ---------------- */
  LR.abilities.register('extremely_particular', {
    slots: ['passive'],
    addOpt, say, levelOf, empowered,
    tick(m, f, c) {
      const p = f.p, O = c.opt, UL = ult(f);
      if (!p.init) {
        p.init = true; p.opt = p.opt != null ? p.opt : O.start; p.lvl = levelOf(c, p.opt); p.lineCd = 240; p.lastLine = ''; p.combatT = 0; p.quiet = 0; p.gcd = {}; p.heinT = 0; p.cdAcc = 0; p.msgCd = 0; p.fidgetAt = ri(m, c.cosmetic.fidgetAfter[0], c.cosmetic.fidgetAfter[1]);
        p.geIdx = 0; p.tpLock = 0; p.counterCd = 0; p.guard = null; p.drunk = false; p.ultOn = false; p.ultPct = 0; p.lastGroup = ''; p.lastGroupT = -999; p.swordEmp = false; p.vanityUsed = false; p.chargeLock = 0; p.shockCd = 0; p.barrageN = 0; p.finDone = false; p.sheetN = 0;
      }
      for (const k of ['lineCd', 'combatT', 'counterCd', 'heinT', 'msgCd', 'tpLock', 'chargeLock', 'shockCd']) if (p[k] > 0) p[k]--;
      for (const k in p.gcd) if (p.gcd[k] > 0) p.gcd[k]--;
      f.mod.speed = 0; f.mod.airAccel = 0; f.mod.res = 0; f.mod.dmg = 0; f.mod.atk = 0;
      /* a guard that ended without a perfect read: "#ERROR!" (the recovery that follows is his weakness) */
      if (p.guard && !(f.state === 'attack' && f.act && f.act.move.id === p.guard.kind)) { if (p.guard.kind === 'perfectly_calculated' && !p.guard.done) evAt(m, f, 'calc_error'); p.guard = null; }
      else if (p.guard) p.guard.t++;
      if (p.drunk) {                                                                                  // ---- the drunk form: +25% attack (speed and knockback resistance come from the form's stats); the meter is frozen
        f.mod.dmg = UL.drunk.atk; p.quiet = 0; p.lvl = c.levels.length - 1; propBreaking(m, f, UL);
        return;
      }
      /* ---- normal: slow decay (waiting is never rewarded), levels, the buffs ---- */
      const [near, nd] = sim.nearest(m, f);
      if (near && nd < 9 && p.combatT > 0) p.quiet = 0; else p.quiet++;
      if (p.quiet > O.decay.after && p.opt > 0 && !p.ultOn) p.opt = Math.max(0, p.opt - O.decay.perSecond / 60);
      const lvl = levelOf(c, p.opt);
      if (lvl !== p.lvl) {
        sim.emit(m, { type: 'opt_level', id: f.id, level: lvl, name: c.levels[lvl].name, up: lvl > p.lvl, x: f.x, y: f.y, z: f.z }); p.lvl = lvl;
        if (lvl > (p.lvlMax || 0) || lvl >= 1) if (m.rng() < .5) sim.emit(m, { type: 'blank_msg', id: f.id, text: lvl === 3 ? 'Maximum Efficiency!' : 'Attack Level Increased!', x: f.x, y: f.y + 2.3, z: f.z });
      }
      const L = c.levels[lvl];
      f.mod.dmg = L.atk + (p.heinT > 0 ? defOf(f).special2.buff.atk : 0); f.mod.res = p.heinT > 0 ? defOf(f).special2.buff.res : 0;
      /* faster cooldown recovery at Formulas Applied / Fully Optimized (a fractional accumulator, deterministic) */
      if (L.cdr > 0 && !p.ultOn) { p.cdAcc += L.cdr; if (p.cdAcc >= 1) { p.cdAcc -= 1; for (const k of ['ranged', 'special', 'special2', 'splash']) if (f.cd[k] > 0) f.cd[k]--; } }
      /* move bookkeeping: cosmetic cues for the renderer, the empowered sword */
      const a = f.state === 'attack' && f.act, mv = a && a.move;
      if (mv && a.t === 1) {
        if (mv.id === 'critical_hit') { p.swordEmp = empowered(f); if (p.swordEmp) spend(m, f, 25); evAt(m, f, 'sword_pull', { frames: mv.windup, emp: p.swordEmp, lvl }); if (m.rng() < .25) say(m, f, 'hit'); }
        else if (mv.id === 'spreadsheet_warfare') evAt(m, f, 'sheet_pull', { frames: mv.windup, lvl });
        else if (mv.id === 'grand_exchange') evAt(m, f, 'ge_open', { item: p.geItem, frames: mv.windup });
        else if (mv.id === 'heineken_break') evAt(m, f, 'drink_pull', { frames: mv.windup });
        else if (mv.id === 'teleport_tablet') evAt(m, f, 'tablet_pull', { frames: mv.windup, air: !f.ground });
      }
      if (!(mv && mv.id === 'critical_hit')) p.swordEmp = false;
      /* cosmetic fidgets: straighten, adjust, reposition, reformat, align: they NEVER interrupt movement or combat (only an idle, grounded, calm fighter fidgets, and the renderer drops them on any input) */
      if (f.state === 'neutral' && f.ground && f.idleT >= p.fidgetAt && f.tauntT <= 0 && !p.ultOn) {
        evAt(m, f, 'blank_fidget', { kind: c.fidgets[ri(m, 0, c.fidgets.length - 1)] }); say(m, f, 'idle'); p.fidgetAt = f.idleT + ri(m, c.cosmetic.fidgetAfter[0], c.cosmetic.fidgetAfter[1]);
      }
    },
    /* his own hits: the sword is stronger when the meter is spent on it */
    beforeHit(m, f, tgt, h) {
      const p = f.p; if (p.opt == null || p.drunk) return h;
      if (h.fx === 'blank_sword' && p.swordEmp) return Object.assign({}, h, { damage: h.damage * 1.2, knockback: { base: h.knockback.base * 1.15, scale: h.knockback.scale * 1.15 } });
      return h;
    },
    beforeTaken(m, f, att, h) {
      const p = f.p; if (!p || p.opt == null || h.grab) return;
      p.combatT = base(f).passive.opt.combatFrames; p.quiet = 0;
      const g = p.guard;
      if (g && f.state === 'attack' && f.act && f.act.move.id === g.kind) {
        const C = defOf(f).shield.tapMove;
        if (g.kind === 'perfectly_calculated') { if (g.t <= C.perfect) { g.done = true; calcCounter(m, f, att, C); return false; } return; }       // a perfect read: the hit is cancelled and countered; later it is only a brace
        if (g.kind === 'shelf_shield') return shelfBlock(m, f, att, h, C);
      }
      if (!p.drunk && m.rng() < .06) say(m, f, 'hurt');
    },
    onDealt(m, f, tgt, h) {
      const O = base(f).passive.opt, p = f.p; if (p.opt == null) return;
      p.combatT = O.combatFrames;
      if (p.ultOn) { sim.rivalry.onHit(m, f, tgt, h); return; }
      const grp = SRC[h.fx];
      if (!grp) return;
      /* landing different abilities inside one combination is worth extra */
      if (p.lastGroup && p.lastGroup !== grp && m.frame - p.lastGroupT <= O.mixWindow) gain(m, f, 'mix');
      p.lastGroup = grp; p.lastGroupT = m.frame;
      if (PROJ[h.fx]) gain(m, f, 'proj'); else gain(m, f, 'hit');
      if (h.fx === 'blank_2' || h.fx === 'blank_3') gain(m, f, 'chain');                           // Extremely Particular: a precise attack combination
      if (h.fx === 'blank_sword' && p.msgCd <= 0 && m.rng() < base(f).passive.critMsg.chance) { const T = base(f).passive.critMsg.texts; p.msgCd = 90; sim.emit(m, { type: 'blank_msg', id: f.id, text: T[ri(m, 0, T.length - 1)], x: tgt.x, y: tgt.y + 2.4, z: tgt.z }); }
    },
    onEvent(m, f, ev, c) {
      const p = f.p; if (p.opt == null) return;
      if (ev.type === 'perfect_dodge' && ev.id === f.id && !p.drunk) gain(m, f, 'dodge');
      else if (ev.type === 'ko' && ev.by === f.id && ev.id !== f.id) { say(m, f, 'ko', true); }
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
    gain(m, f, 'counter', { amount: C.opt.counter, gap: 0 }); say(m, f, 'counter', true);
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

  /* ---------------- Q: Spreadsheet Warfare ---------------- */
  LR.abilities.register('spreadsheet_warfare', {
    slots: ['ranged'],
    canStart(m, f) { return f.state === 'neutral'; },
    start(m, f, c, n) {
      const p = f.p, K = c.cells, emp = empowered(f), lvl = p.lvl || 0;
      const N = emp ? K.empowered : lvl >= 2 ? K.optimized : K.base;
      p.sheet = { d: dirOf(f, n), N, emp, wrong: m.rng() < c.complainChance, k: p.sheetN++ };
      if (emp) spend(m, f, c.emp.spend);
      const at = []; for (let k = 0; k < N; k++) at.push(c.windup + k * c.gap);
      const mv = { id: 'spreadsheet_warfare', animation: c.animation, windup: c.windup, active: N * c.gap, recovery: c.endLag, moveMult: c.moveMult, hit: null, fire: { ability: 'spreadsheet_warfare', at } };
      sim.beginMove(m, f, n, 'sheet', mv, { assist: 1.5 });
      f.atkAng = Math.atan2(p.sheet.d.x, p.sheet.d.z); f.faceWant = f.atkAng;
      evAt(m, f, 'sheet_open', { dx: p.sheet.d.x, dz: p.sheet.d.z, lvl, emp, n: N });
      if (lvl >= 2) evAt(m, f, 'sheet_aim', { dx: p.sheet.d.x, dz: p.sheet.d.z, range: c.cell.speed * c.cell.life });             // the accuracy indicator (Formulas Applied and up)
      if (p.sheet.wrong) evAt(m, f, 'sheet_wrong', { wrong: '=DAMGE()', right: '=DAMAGE()', frames: 18 });                    // "that formula is incorrect" ... and immediately corrected
      if (m.rng() < .3) say(m, f, 'sheet');
    },
    fire(m, f, a, mv, i) {
      const c = defOf(f).ranged, p = f.p, S = p.sheet; if (!S) return;
      const d = S.d, K = c.cell, side = { x: d.z, z: -d.x }, off = (i - (S.N - 1) / 2) * c.cells.spacing;
      const mul = S.emp ? 1 + c.emp.damage : 1, kb = S.emp ? 1 + c.emp.knockback : 1;
      const hit = sim.makeHit({ damage: K.damage * mul, knockback: { base: K.knockback.base * kb, scale: K.knockback.scale * kb }, lift: K.lift, stun: K.stun, shield: K.shield, shake: K.shake }, { fx: K.fx, melee: false });
      const text = c.formulas[(S.k + i) % c.formulas.length];
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x: f.x + d.x * 1.0 + side.x * off, y: f.y + 1.25, z: f.z + d.z * 1.0 + side.z * off, vx: d.x * K.speed, vz: d.z * K.speed, yaw: Math.atan2(d.x, d.z), life: K.life,
        shape: { type: 'cylinder', radius: K.radius, yMin: -.7, yMax: .9 }, bounds: { type: 'radial', margin: 8 }, despawnOnHit: true, hit, visual: { id: 'blank_cell', text, i, emp: S.emp } });
      if (i === S.N - 1) { gain(m, f, 'cast'); evAt(m, f, 'sheet_done'); }                                                       // completing the calculation
    }
  });

  /* ---------------- G: Grand Exchange ---------------- */
  LR.abilities.register('grand_exchange', {
    slots: ['special'],
    canStart(m, f) { return f.state === 'neutral'; },
    start(m, f, c, n) {
      const p = f.p, id = c.order[p.geIdx % c.order.length]; p.geAim = dirOf(f, n); p.geItem = id; p.geEmp = empowered(f);
      if (p.geEmp) spend(m, f, c.emp.spend);
      p.geIdx++; evAt(m, f, 'ge_next', { item: c.order[p.geIdx % c.order.length], label: c.items[c.order[p.geIdx % c.order.length]].label });          // the NEXT item is announced before it can be used
      const mv = { id: 'grand_exchange', animation: c.animation, windup: c.windup, active: 0, recovery: c.endLag, hit: null, fire: { ability: 'grand_exchange', at: [c.fireAt] } };
      sim.beginMove(m, f, n, 'exchange', mv, { assist: 1.5 });
      f.atkAng = Math.atan2(p.geAim.x, p.geAim.z); f.faceWant = f.atkAng;
    },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).special, p = f.p, id = p.geItem, I = c.items[id], d = p.geAim || dirOf(f, n), emp = p.geEmp;
      const mul = emp ? 1 + c.emp.damage : 1, kbm = emp ? 1 + c.emp.knockback : 1, x0 = f.x + d.x * .9, y0 = f.y + 1.3, z0 = f.z + d.z * .9;
      const mk = (o) => sim.makeHit({ damage: (o.damage) * mul, knockback: { base: o.knockback.base * kbm, scale: o.knockback.scale * kbm }, lift: o.lift, stun: o.stun, shield: c.shield, shake: c.shake }, { fx: o.fx, melee: false });
      const base0 = { type: 'linear', owner: f.id, x: x0, y: y0, z: z0, yaw: Math.atan2(d.x, d.z), bounds: { type: 'radial', margin: 8 }, despawnOnHit: true };
      const shape = r => ({ type: 'cylinder', radius: r, yMin: -.6, yMax: 1.3 });
      evAt(m, f, 'ge_launch', { item: id, dx: d.x, dz: d.z, emp });
      if (I.kind === 'direct' || I.kind === 'knock') sim.spawnEntity(m, Object.assign(base0, { vx: d.x * I.speed, vz: d.z * I.speed, life: I.life, shape: shape(I.radius), hit: mk(I), visual: { id: 'blank_item', item: id, emp } }));
      else if (I.kind === 'bounce' || I.kind === 'heavy') sim.spawnEntity(m, Object.assign(base0, { vx: d.x * I.speed, vz: d.z * I.speed, vy: I.vy, gravity: I.gravity, life: I.life, shape: shape(I.radius), hit: mk(I),
        bounce: { max: I.bounces, e: .75, keep: .92, ev: 'ge_bounce', endEv: 'ge_end' }, visual: { id: 'blank_item', item: id, emp } }));
      else if (I.kind === 'spread') for (let k = 0; k < I.n; k++) { const ang = Math.atan2(d.x, d.z) + (k - (I.n - 1) / 2) * I.spread; sim.spawnEntity(m, Object.assign({}, base0, { vx: Math.sin(ang) * I.speed, vz: Math.cos(ang) * I.speed, yaw: ang, life: I.life, shape: shape(I.radius), hit: mk(I), visual: { id: 'blank_item', item: id, k, emp } })); }
      else if (I.kind === 'area') sim.spawnEntity(m, Object.assign(base0, { vx: d.x * I.speed, vz: d.z * I.speed, vy: I.vy, gravity: I.gravity, life: I.life, shape: shape(I.radius), hit: null, despawnOnHit: false,
        explode: Object.assign({}, I.burst, { damage: I.burst.damage * mul, knockback: { base: I.burst.knockback.base * kbm, scale: I.burst.knockback.scale * kbm }, onExpire: false }), visual: { id: 'blank_item', item: id, emp } }));
      if (m.rng() < .3) say(m, f, 'sheet');
    }
  });

  /* ---------------- V: Heineken Break ---------------- */
  LR.abilities.register('heineken_break', {
    slots: ['special2'],
    canStart(m, f) { return f.state === 'neutral' && f.ground; },
    start(m, f, c, n) {
      const mv = { id: 'heineken_break', animation: c.animation, windup: c.windup, active: 0, recovery: c.endLag, armorRank: c.armorRank, armorDmg: c.armorDmg, hit: null, fire: { ability: 'heineken_break', at: [c.fireAt] } };
      f.p.hbAim = dirOf(f, n); sim.beginMove(m, f, n, 'drink', mv, { assist: 0 });
    },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).special2, p = f.p, d = p.hbAim || dirOf(f, n), B = c.bottle;
      const g = addOpt(m, f, c.optGain); p.heinT = c.buff.frames; p.combatT = base(f).passive.opt.combatFrames; evAt(m, f, 'drink_done', { opt: p.opt, gained: g });
      const hit = sim.makeHit(B, { fx: B.fx, melee: false });
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x: f.x + d.x * .9, y: f.y + 1.5, z: f.z + d.z * .9, vx: d.x * B.speed, vz: d.z * B.speed, vy: B.vy, gravity: B.gravity, yaw: Math.atan2(d.x, d.z), life: B.life,
        shape: { type: 'cylinder', radius: B.radius, yMin: -.5, yMax: 1.4 }, bounds: { type: 'radial', margin: 8 }, despawnOnHit: true, hit, bounce: { max: B.bounces, e: .6, keep: .85, ev: 'bottle_bounce', endEv: 'bottle_end' }, visual: { id: 'blank_bottle' } });
      say(m, f, 'drink');
    }
  });

  /* ---------------- E: Teleport Tablet / (drunk) Drunken Charge ---------------- */
  function launchDir(m, f, n) {
    const R = m.arena.radius, air = !f.ground, r = Math.hypot(f.x, f.z);
    let d, up = n && n.aim && n.aim.y != null ? clamp(n.aim.y, 0, 1) : 0;
    if (n && Math.hypot(n.mx, n.mz) > .2) { d = { x: n.mx, z: n.mz }; if (air && (r > R * .9 || f.y < -2)) up = Math.max(up, .5); }
    else if (air && (r > R * .75 || f.y < -1)) { d = { x: -f.x / (r || 1), z: -f.z / (r || 1) }; up = Math.max(up, .6); }       // no stick while recovering: head home, and up
    else d = { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) };
    const L = Math.hypot(d.x, d.z) || 1; return { x: d.x / L, z: d.z / L, up };
  }
  LR.abilities.register('teleport_tablet', {
    slots: ['splash'],
    canStart(m, f) { return f.state === 'neutral' && !(f.p.tpLock > 0) && (f.ground || !f.airAbil); },                     // once per airtime (the shared recovery rule)
    start(m, f, c, n) {
      if (!f.ground) f.airAbil = true;
      const d = launchDir(m, f, n); f.p.tp = d; f.p.tpLock = c.lock + c.windup + c.tail;
      const mv = { id: 'teleport_tablet', animation: c.animation, windup: c.windup, active: 0, recovery: c.tail, landingLag: c.landingLag, float: { frames: c.windup, vy: 0 }, hit: null, fire: { ability: 'teleport_tablet', at: [c.windup] } };
      sim.beginMove(m, f, n, 'tablet', mv, { assist: 0 }); f.atkAng = Math.atan2(d.x, d.z); f.faceWant = f.atkAng;
    },
    fire(m, f) {
      const c = defOf(f).splash, p = f.p, d = p.tp || { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng), up: 0 }, ox = f.x, oy = f.y, oz = f.z;
      const dest = sim.safeSpot(m, f, d.x, d.z, c.dist, { up: d.up, upH: c.upH, gap: 1.1 });                              // never through the rim, never inside a fighter or a platform
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x: ox, y: oy, z: oz, vx: 0, vz: 0, yaw: f.ang, life: 70, shape: null, bounds: { type: 'none' }, despawnOnHit: false, hit: null, visual: { id: 'blank_glyph', life: 70 } });
      sim.teleport(m, f, dest, { kind: 'tablet', vy: dest.ground ? 0 : (d.up > .2 ? .13 : .04) });
      f.inv = Math.max(f.inv, c.inv); f.ang = Math.atan2(d.x, d.z); f.faceWant = f.ang; f.atkAng = f.ang;
      evAt(m, f, 'tablet_done', { ox, oy, oz, dx: d.x, dz: d.z, up: d.up });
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
    const e = sim.spawnEntity(m, { type: 'linear', owner: f.id, x, y, z, vx: 0, vz: 0, yaw: extra && extra.yaw || 0, life, shape: null, hit: null, bounds: { type: 'none' }, despawnOnHit: false, prop: { kind, i, hp }, visual: { id: 'bath_prop', kind, i, crooked: !!(extra && extra.crooked) } });
    e.ultOf = f.id; return e;
  }
  function bathAt(m, f, B, u) {
    const R = m.arena.radius, lim = R - B.margin; let x = f.p.bath.wx + f.p.bath.rx * u, z = f.p.bath.wz + f.p.bath.rz * u; const r = Math.hypot(x, z); if (r > lim) { x *= lim / r; z *= lim / r; } return { x, z };
  }
  function buildBath(m, f, c) {
    const B = c.bath, p = f.p, fx = Math.sin(f.ang), fz = Math.cos(f.ang), R = m.arena.radius;
    let wx = f.x + fx * B.wallDist, wz = f.z + fz * B.wallDist; const r = Math.hypot(wx, wz), lim = R - B.margin - 1; if (r > lim) { wx *= lim / r; wz *= lim / r; }
    p.bath = { wx, wz, rx: fz, rz: -fx, fx, fz }; const life = c.cutscene.frames + c.drunk.frames + c.finale.total + 900;
    B.shelves.forEach((u, i) => { const q = bathAt(m, f, B, u); propEnt(m, f, 'shelf', i, q.x, q.z, B.shelfY[i], 1, life, { yaw: Math.atan2(p.bath.fx, p.bath.fz) }); });
    B.pieces.forEach((pc, i) => { const q = bathAt(m, f, B, pc.u); propEnt(m, f, pc.kind, i, q.x, q.z, pc.kind === 'mirror' ? 2.2 : 0, pc.hp, life, { yaw: Math.atan2(p.bath.fx, p.bath.fz) }); });
    sim.emit(m, { type: 'bath_build', id: f.id, owner: f.id, x: wx, y: floorTop(m, wx, wz), z: wz, fx: p.bath.fx, fz: p.bath.fz });
  }
  function breakProp(m, f, e, how, quiet) {
    if (!e.prop || e.life <= 1) return false;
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
    const p = f.p, F = c.finale, R = m.arena.radius;
    for (const e of ultEnts(m, f)) if (e.prop && e.prop.kind === 'shelf') { if (e.life > 1) evAt(m, f, 'prop_break', { kind: 'shelf', i: e.prop.i, x: e.x, y: e.y, z: e.z, how: 'collapse' }); e.life = 1; }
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
        p.opt = c.passive ? 0 : base(f).passive.opt.after; p.quiet = 0; p.finDone = true; p.tx = null; p.finalShelf = null; p.combatT = 0;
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
          if (n < D.maxShelves) { const q = bathAt(m, f, B, B.shelves[it.i]); const e = propEnt(m, f, 'shelf', it.i, q.x, q.z, B.shelfY[it.i], 1, F.total + D.frames + 400, { yaw: Math.atan2(p.bath.fx, p.bath.fz) }); evAt(m, f, 'shelf_new', { i: it.i, x: e.x, y: e.y, z: e.z }); }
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

  /* ---------------- AI profile: a calculating mid-range fighter ---------------- */
  LR.aiProfiles.register('blank', Object.freeze(Object.assign({}, LR.aiProfiles.get('default'), {
    meleeRange: 2.5, closeSlow: 1.2, heavyW: .14, comboW: .6, grabW: .05, backoffW: .1, dodgeAwayW: .12, heavyHold: [2, 5],
    keep: 0, shoot: [3, 9], shootProb: .0, tapChance: .3, decideCd: [10, 24],
    airAttackProb: .12, jumpProb: .015, hopUpProb: .06, hopUpHeight: 1.3,
    splashRange: 0, splashProb: 0, rangedMin: 3, rangedMax: 10, rangedProb: .05,
    specialProb: .02, specialWhen: (f, d) => (f.p && f.p.drunk) ? (!f.p.vanityUsed && d > 4 && d < 10) : (d > 3 && d < 9),
    special2Prob: .015, special2When: (f, d) => !(f.p && f.p.drunk) && d > 4,
    ultRange: 12, ultProb: .08, decoyFool: 0
  })));
})();
