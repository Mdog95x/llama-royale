/* ==== characters/ice_llama/abilities.js — Ice Llama's abilities (PURE) ====
   Plain data manipulation only (entities / emitters / cutscene): no meshes, no DOM, no Math.random (seeded m.rng).
     never_around            passive: the ATTENDANCE METER (levels, gains, anti-hiding drain), attack power / medical effectiveness, evasion credit, cosmetic messages, voice
     experimental_injection  hold LMB: a readable windup, then a lunge with a giant cartoon syringe (Experimental Treatment: a small non-stacking slow)
     questionable_prescription  Q   a thrown capsule; the NEXT colour is always known (red damage / blue slow / yellow knockback / purple small blast)
     emergency_surgery       G   a cartoon table and an oversized instrument: a short-range disrupting swing, a surgical light that gently slows approachers
     no_show                 V   vanish, leave a cardboard decoy, reappear a validated short distance away in the held direction
     called_into_work        E   a pager, a shrug, a long aimable validated teleport (strong recovery, once per airtime)
     second_opinion          shield tap: absorbs ONE hit in the window, a decoy takes it, he reappears behind the attacker and counters
     doctor_is_out           F   ultimate: cutscene -> ~9 s of full control as a ghost in a hospital that runs amok (marked hazards) -> a warned arrival and a huge syringe slam
   Teleports use the generic sim.safeSpot / sim.teleport (sim/tactics.js): never random, never outside the rim, never inside a fighter. Slows use sim.applyStatus (one shared,
   non-stacking channel). Flatulence is exclusive to Green and corn-vomiting to Red: neither appears here. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, U = LR.util;
  const defOf = f => LR.characters.get(f.character);
  const clamp = U.clamp;
  const ri = (m, a, b) => a + Math.floor(m.rng() * (b - a + 1));
  const floorAt = (m, x, y, z) => { const v = sim.floorBelow(m, { x, y: y + 1.6, z }); return v === -Infinity ? 0 : v; };
  const floorTop = (m, x, z) => { const v = sim.floorBelow(m, { x, y: 7, z }); return v === -Infinity ? 0 : v; };
  const phaseOf = (ph, t) => { let i = 0; for (let k = 0; k < ph.length; k++) if (t >= ph[k]) i = k; return i; };
  const levelOf = (P, a) => { let l = 0; for (let i = 0; i < P.levels.length; i++) if (a >= P.levels[i].at) l = i; return l; };
  const ult = f => defOf(f).ultimate;
  const evAt = (m, f, type, extra) => sim.emit(m, Object.assign({ type, id: f.id, x: f.x, y: f.y, z: f.z }, extra || {}));
  const dirOf = (f, n) => (n && n.aim && (n.aim.x || n.aim.z)) ? { x: n.aim.x, z: n.aim.z } : { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) };
  const foesOf = (m, f) => sim.foesOf(m, f);
  const ultEnts = (m, f) => m.entities.filter(e => e.ultOf === f.id);

  /* ---------------- voice lines (never the same twice in a row, shared cooldown) ---------------- */
  function say(m, f, group, force) {
    const V = defOf(f).passive.voice, p = f.p, hi = group === 'hi';
    if (!force && (hi ? p.hiCd > 0 : p.lineCd > 0)) return false;
    const ids = V.groups[group]; if (!ids || !ids.length) return false;
    let id = ids[ri(m, 0, ids.length - 1)];
    if (id === p.lastLine) { if (ids.length > 1) id = ids[(ids.indexOf(id) + 1) % ids.length]; else if (!force) return false; }
    p.lastLine = id; if (hi) p.hiCd = ri(m, V.hiCd[0], V.hiCd[1]); else p.lineCd = ri(m, V.cd[0], V.cd[1]);
    sim.emit(m, { type: 'ice_line', id: f.id, line: id, text: V.lines[id], group, x: f.x, y: f.y, z: f.z });
    return true;
  }
  const sayId = (m, f, id, group) => sim.emit(m, { type: 'ice_line', id: f.id, line: id, text: defOf(f).passive.voice.lines[id], group: group || 'ult', x: f.x, y: f.y, z: f.z });

  /* ---------------- the Attendance Meter ---------------- */
  const empowered = f => !f.p.ultOn && (f.p.att || 0) >= defOf(f).passive.att.empowerAt;
  function addAtt(m, f, amount) {
    const A = defOf(f).passive.att, p = f.p, before = p.att || 0;
    p.att = clamp(before + amount, 0, A.max); if (amount > 0) p.quiet = 0; return p.att - before;
  }
  /* a gain from a named source: a per-source gap; never during the ultimate */
  function gain(m, f, src, opt) {
    const A = defOf(f).passive.att, p = f.p; if (p.att == null || p.ultOn) return 0;
    if (p.gcd[src] > 0) return 0;
    p.gcd[src] = (opt && opt.gap != null) ? opt.gap : (A.gap[src] || 0);
    const g = addAtt(m, f, (opt && opt.amount != null) ? opt.amount : A.gain[src]);
    p.combatT = A.combatFrames;
    if (g > 0) sim.emit(m, { type: 'att_gain', id: f.id, src, amount: g, att: p.att, x: f.x, y: f.y + 1.2, z: f.z });
    return g;
  }
  function spend(m, f, key) {
    const A = defOf(f).passive.att, p = f.p, before = p.att;
    p.att = clamp(before - A.cost[key], 0, A.max);
    sim.emit(m, { type: 'att_spend', id: f.id, cost: before - p.att, from: before, to: p.att, key, x: f.x, y: f.y, z: f.z });
  }
  /* the medical effectiveness multiplier: level bonus + the short evasion bonus */
  const medMul = f => { const P = defOf(f).passive, p = f.p; return 1 + P.levels[levelOf(P, p.att || 0)].med + (p.medT > 0 ? P.evade.buff : 0); };
  const MED_FX = { ice_inject: 1, ice_cap_red: 1, ice_cap_blue: 1, ice_cap_yellow: 1, ice_cap_purple: 1, ice_surgery: 1, ice_counter: 1 };

  /* ---------------- evasive teleports: credit, cosmetic messages ---------------- */
  /* did a real attack just miss him? (a foe in the active part of a move, or a hitting entity, close to where he WAS) */
  function evadedAttack(m, f, range) {
    for (const o of m.fighters) {
      if (o.id === f.id || !sim.alive(o)) continue;
      if (o.state === 'attack' && o.act && o.act.move && o.act.t >= o.act.move.windup - 3 && o.act.t <= o.act.move.windup + (o.act.move.active || 1) + 3 && Math.hypot(o.x - f.x, o.z - f.z) < range && Math.abs(o.y - f.y) < 2.5) return true;
      if (o.state === 'ult' || o.state === 'slam') if (Math.hypot(o.x - f.x, o.z - f.z) < range) return true;
    }
    for (const e of m.entities) {
      if (e.owner === f.id || e.zone || e.decoy || !(e.hit || e.explode) || e.ultOf === f.id) continue;
      if (Math.hypot(e.x - f.x, e.z - f.z) < 2.8 && Math.abs(e.y - f.y - 1) < 2.2) return true;
    }
    return false;
  }
  function neverMsg(m, f, force) {
    const N = defOf(f).passive.never, p = f.p; if (!force && (p.neverCd > 0 || m.rng() > N.chance)) return;
    p.neverCd = N.cd; const msg = N.msgs[ri(m, 0, N.msgs.length - 1)];
    evAt(m, f, 'never_around', { msg });
  }
  /* called when he teleports: credits a real evasion (attendance + the short medical bonus) and may leave a message */
  function creditEvade(m, f, range, ox, oz) {
    const P = defOf(f).passive, p = f.p, at = { x: f.x, y: f.y, z: f.z };
    if (ox != null) { at.x = ox; at.z = oz; }
    const ghost = { x: at.x, y: f.y, z: at.z, id: f.id };
    const evaded = evadedAttack(m, ghost, range) || evadedAttack(m, Object.assign({}, f, { x: at.x, z: at.z }), range);
    if (evaded) {
      p.medT = P.evade.frames; gain(m, f, 'evade'); evAt(m, f, 'ice_evade'); neverMsg(m, f, true);
    } else neverMsg(m, f, false);
    return evaded;
  }

  /* ---------------- passive: Never Around ---------------- */
  LR.abilities.register('never_around', {
    slots: ['passive'],
    addAtt, say, levelOf, empowered, medMul,
    tick(m, f, c) {
      const p = f.p, A = c.att, D = defOf(f);
      if (!p.init) {
        p.init = true; p.att = p.att != null ? p.att : A.start; p.lvl = levelOf(c, p.att); p.lineCd = 200; p.hiCd = 320; p.lastLine = ''; p.combatT = 0; p.quiet = 0; p.gcd = {}; p.tpLock = 0; p.counterT = 0; p.counterCd = 0; p.medT = 0;
        p.punish = {}; p.neverCd = 0; p.ultOn = false; p.ghost = false; p.celT = 0; p.gest = null; p.gestT = 0; p.gestAt = ri(m, c.cosmetic.gestureAfter[0], c.cosmetic.gestureAfter[1]); p.cdAcc = 0;
        p.bag = []; p.nextCap = null; p.injEmp = false; p.surgEmp = false; p.capEmp = false; p.finDone = false; p.ph = 0;
        nextCapType(m, f, true);
      }
      for (const k of ['lineCd', 'hiCd', 'combatT', 'tpLock', 'counterCd', 'medT', 'neverCd', 'celT']) if (p[k] > 0) p[k]--;
      for (const k in p.gcd) if (p.gcd[k] > 0) p.gcd[k]--;
      for (const k in p.punish) if (p.punish[k] > 0) p.punish[k]--;
      if (p.ultOn) { f.mod.speed = D.ultimate.out.speedUp; f.mod.airAccel = 0; f.mod.res = 0; f.mod.dmg = c.levels[3].dmg; f.mod.atk = 0; p.quiet = 0; p.att = A.max; return; }
      /* Attendance: being in the fight adds a little (capped), hiding drains it */
      const [near, nd] = sim.nearest(m, f);
      if (near && nd < A.presence.range && p.combatT > 0 && p.att < A.presence.cap) addAtt(m, f, A.presence.perSecond / 60);
      p.quiet++;
      if (p.quiet > A.decay.after && p.att > 0) p.att = Math.max(0, p.att - A.decay.perSecond / 60);
      const lvl = levelOf(c, p.att);
      if (lvl !== p.lvl) { sim.emit(m, { type: 'att_level', id: f.id, level: lvl, name: c.levels[lvl].name, up: lvl > p.lvl, x: f.x, y: f.y, z: f.z }); p.lvl = lvl; }
      const L = c.levels[lvl];
      f.mod.speed = 0; f.mod.airAccel = 0; f.mod.res = 0; f.mod.dmg = L.dmg; f.mod.atk = 0;
      /* "Missing Again": teleports and the counter come back 10% faster */
      if (L.tpCd) { p.cdAcc += L.tpCd; while (p.cdAcc >= 1) { p.cdAcc -= 1; if (f.cd.special2 > 0) f.cd.special2--; if (f.cd.splash > 0) f.cd.splash--; if (p.counterCd > 0) p.counterCd--; } }
      /* his surgical light: opponents who walk into it are briefly (and non-stackingly) disrupted */
      for (const e of m.entities) {
        if (!e.zone || e.zone.kind !== 'icelamp' || e.owner !== f.id || e.life <= 1) continue;
        for (const o of foesOf(m, f)) if (Math.abs(o.y - e.y) < D.special.lamp.vertical && Math.hypot(o.x - e.x, o.z - e.z) < e.zone.radius) sim.applyStatus(m, o, 'ice_slow', D.special.lamp.slow);
      }
      /* move bookkeeping (cosmetic cues for the renderer) */
      const a = f.state === 'attack' && f.act, mv = a && a.move;
      if (mv && a.t === 1) {
        if (mv.id === 'experimental_injection') evAt(m, f, 'inj_pull', { frames: mv.windup, emp: empowered(f) });
        else if (mv.id === 'questionable_prescription') evAt(m, f, 'cap_pull', { frames: mv.windup, kind: p.nextCap, emp: empowered(f) });
        else if (mv.id === 'emergency_surgery') evAt(m, f, 'surg_pull', { frames: mv.windup, emp: empowered(f) });
        else if (mv.id === 'no_show') evAt(m, f, 'noshow_pull', { frames: mv.windup });
        else if (mv.id === 'called_into_work') evAt(m, f, 'pager_buzz', { frames: mv.windup, air: !f.ground });
      }
      if (p.counterT > 0) { p.counterT--; if (p.counterT === 0 && f.state === 'attack' && f.act && f.act.move.id === 'second_opinion') evAt(m, f, 'so_fizzle'); }
      tickGesture(m, f, c);
      if (p.att >= c.voice.hiFrom && p.hiCd <= 0 && f.state === 'attack') say(m, f, 'hi');
    },
    /* his hits: the punishment for attacking a decoy, the experimental injection's empowerment, medical effectiveness */
    beforeHit(m, f, tgt, h) {
      const P = defOf(f).passive, p = f.p; if (p.att == null) return h;
      let out = h; const fx = h.fx || '';
      if (p.punish[tgt.id] > 0) out = Object.assign({}, out, { damage: out.damage * (1 + P.punish.mul) });
      if (MED_FX[fx]) {
        let k = medMul(f), kb = 1;
        if (fx === 'ice_inject' && p.injEmp) { k *= 1 + defOf(f).ranged.empowerDmg; kb = 1.1; }
        out = Object.assign({}, out, { damage: out.damage * k }, kb !== 1 && out.knockback ? { knockback: { base: out.knockback.base * kb, scale: out.knockback.scale * kb } } : {});
      }
      return out;
    },
    /* an INCOMING hit: Second Opinion absorbs it in the window; the ultimate's ghost takes reduced damage (never zero) */
    beforeTaken(m, f, att, h) {
      const p = f.p; if (!p || p.att == null || h.grab) return;
      p.combatT = defOf(f).passive.att.combatFrames; p.quiet = 0;
      const C = defOf(f).shield.tapMove;
      if (p.counterT > 0 && f.state === 'attack' && f.act && f.act.move.id === 'second_opinion' && att && att !== f) {
        if (h.melee !== false && Math.hypot(att.x - f.x, att.z - f.z) > C.range) return;
        secondOpinion(m, f, att); return false;
      }
      if (p.ultOn && f.state !== 'ult') return Object.assign({}, h, { damage: h.damage * (1 - defOf(f).ultimate.out.resist) });
    },
    onDealt(m, f, tgt, h) {
      const P = defOf(f).passive, A = P.att, p = f.p, fx = h.fx || ''; if (p.att == null || p.ultOn) return;
      p.combatT = A.combatFrames;
      if (fx === 'ice_inject') { gain(m, f, 'hit', { amount: A.gain.heavy, gap: 0 }); treat(m, f, tgt, P.treat); }
      else if (fx === 'ice_cap_blue') { gain(m, f, 'capsule'); const T = defOf(f).ranged.cap.types.blue.slow, k = medMul(f); sim.applyStatus(m, tgt, 'ice_slow', { slow: Math.max(.6, 1 - (1 - T.slow) * k), frames: Math.min(150, T.frames * k), immune: T.immune }); }
      else if (fx.indexOf('ice_cap_') === 0) gain(m, f, 'capsule');
      else if (fx === 'ice_surgery') gain(m, f, 'surgery');
      else if (fx === 'ice_counter') { /* credited in secondOpinion */ }
      else if (h.melee) gain(m, f, 'hit', { amount: fx === 'ice_3' ? A.gain.hit + A.gain.finisher : A.gain.hit });
    },
    onEvent(m, f, ev, c) {
      const p = f.p; if (p.att == null) return;
      if (ev.type === 'hit' && (ev.target === f.id || ev.attacker === f.id) && ev.attacker !== ev.target) {
        p.combatT = c.att.combatFrames; if (ev.target === f.id) { p.quiet = 0; if (!p.ultOn && m.rng() < .16) say(m, f, 'hurt'); }
      } else if (ev.type === 'double_jump' && ev.id === f.id && !p.ultOn) evAt(m, f, 'ice_djump');
      else if (ev.type === 'dodge' && ev.id === f.id && !p.ultOn) evAt(m, f, 'ice_vanish', { air: !!ev.air, dx: ev.dx || 0, dz: ev.dz || 0 });
      else if (ev.type === 'ko' && ev.by === f.id && ev.id !== f.id) { say(m, f, 'ko', true); p.celT = 60; }
    }
  });
  /* Experimental Treatment: a small, brief, NON-STACKING slow (scaled by his medical effectiveness; capped) */
  function treat(m, f, tgt, T) {
    const k = medMul(f);
    sim.applyStatus(m, tgt, 'ice_slow', { slow: Math.max(.78, 1 - (1 - T.slow) * k), frames: Math.min(190, Math.round(T.frames * k)), immune: T.immune });
  }

  function tickGesture(m, f, c) {
    const p = f.p, G = c.cosmetic;
    if (p.gestT > 0) { p.gestT--; if (f.state !== 'neutral' || !f.ground || f.idleT < 2) { p.gestT = 0; p.gest = null; } else if (p.gestT === 0) p.gest = null; }
    else if (f.state === 'neutral' && f.ground && f.idleT >= p.gestAt && f.tauntT <= 0 && !p.ultOn) {
      const lvl = levelOf(c, p.att), kinds = lvl === 0 ? ['pager', 'pager', 'clipboard'] : lvl >= 2 ? ['prep', 'prep', 'laugh'] : ['clipboard', 'pager', 'laugh'], kind = kinds[ri(m, 0, kinds.length - 1)];
      p.gest = kind; p.gestT = ri(m, G.gestureFrames[0], G.gestureFrames[1]); p.gestAt = ri(m, G.gestureAfter[0], G.gestureAfter[1]); f.idleT = 0;
      evAt(m, f, 'ice_gesture', { kind, lvl });
      if (kind === 'laugh') evAt(m, f, 'ice_laugh', { n: ri(m, 0, 3) });
      say(m, f, 'idle');
    }
  }

  /* ---------------- experimental injection ---------------- */
  LR.abilities.register('experimental_injection', {
    slots: [],
    fire(m, f) {
      const p = f.p; if (p.att == null) return;
      p.injEmp = empowered(f); if (p.injEmp) spend(m, f, 'injection');
      f.kx += Math.sin(f.atkAng) * .30; f.kz += Math.cos(f.atkAng) * .30;                                // the lunge
      evAt(m, f, 'inj_lunge', { dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng), emp: p.injEmp });
      say(m, f, 'inject', true);
    }
  });

  /* ---------------- Q: Questionable Prescription ---------------- */
  const CAP_ORDER = ['red', 'blue', 'yellow', 'purple'];
  /* a shuffled bag, so the next colour is KNOWN but not a fixed pattern (the shuffle uses the seeded rng) */
  function nextCapType(m, f, peekOnly) {
    const p = f.p; if (!p.bag.length) { const b = CAP_ORDER.slice(); for (let i = b.length - 1; i > 0; i--) { const j = ri(m, 0, i); const t = b[i]; b[i] = b[j]; b[j] = t; } p.bag = b; }
    if (!peekOnly) { const t = p.bag.shift(); if (!p.bag.length) { const b = CAP_ORDER.slice(); for (let i = b.length - 1; i > 0; i--) { const j = ri(m, 0, i); const t2 = b[i]; b[i] = b[j]; b[j] = t2; } if (b[0] === t) { const x = b[0]; b[0] = b[1]; b[1] = x; } p.bag = b; } p.nextCap = p.bag[0]; return t; }
    p.nextCap = p.bag[0]; return p.bag[0];
  }
  function makeCap(m, f, o) {
    const C = defOf(f).ranged, T = C.cap, S = T.types[o.type], k = (o.dmgMul || 1) * (o.ult ? 1 : 1);
    const hit = sim.makeHit({ damage: S.damage * k, knockback: S.knockback, lift: S.lift, stun: S.stun, shield: T.shield, shake: T.shake, strength: 'projectile' }, { fx: 'ice_cap_' + o.type, melee: false });
    const base = { type: 'linear', owner: f.id, x: o.x, y: o.y, z: o.z, vx: o.dx * T.speed, vz: o.dz * T.speed, vy: T.vy + (o.loft || 0) * .08, gravity: T.gravity, yaw: Math.atan2(o.dx, o.dz), life: T.life,
      bounds: { type: 'none' }, despawnOnHit: true, visual: { id: 'ice_cap', type: o.type, color: S.color, emp: !!o.emp } };
    if (o.type === 'purple') {                                                                              // a small area blast on contact (or when it lands)
      return sim.spawnEntity(m, Object.assign(base, { shape: { type: 'cylinder', radius: T.radius, yMin: -.4, yMax: 1.8 }, hit: null,
        explode: { radius: S.radius * (o.emp ? 1.15 : 1), vertical: S.vertical, damage: S.damage * k, knockback: S.knockback, lift: S.lift, stun: S.stun, strength: 'splash', fx: 'ice_cap_purple', hitstop: 3, shield: T.shield, shake: T.shake } }));
    }
    return sim.spawnEntity(m, Object.assign(base, { shape: { type: 'cylinder', radius: T.radius, yMin: -.4, yMax: 1.8 }, hit }));
  }
  LR.abilities.register('questionable_prescription', {
    slots: ['ranged'],
    canStart(m, f) { return f.state === 'neutral'; },
    start(m, f, c, n) {
      const mv = { id: 'questionable_prescription', animation: c.animation, windup: c.windup, active: 0, recovery: c.recovery, landingLag: 4, hit: null, fire: { ability: 'questionable_prescription', at: [c.fireAt] } };
      sim.beginMove(m, f, n, 'cap', mv, { assist: 0 });
    },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).ranged, p = f.p, d = dirOf(f, n), emp = empowered(f), loft = n && n.aim && n.aim.y != null ? clamp(n.aim.y, -.3, 1) : 0;
      const live = m.entities.filter(e => e.owner === f.id && e.visual && e.visual.id === 'ice_cap' && !e.visual.ult && e.life > 1);
      for (let k = 0; k <= live.length - c.max; k++) live[k].life = 1;                                         // never more than `max` capsules
      const type = nextCapType(m, f, false); if (emp) spend(m, f, 'capsule');
      const y = f.y + 1.3, shots = emp ? [-c.fan, 0, c.fan] : [0];
      for (const off of shots) {
        const ang = Math.atan2(d.x, d.z) + off, dx = Math.sin(ang), dz = Math.cos(ang);
        makeCap(m, f, { type, x: f.x + dx * 1.0, y, z: f.z + dz * 1.0, dx, dz, loft, emp, dmgMul: emp ? (1 + c.empowerDmg) / (shots.length > 1 ? 1.15 : 1) : 1 });
      }
      evAt(m, f, 'cap_throw', { kind: type, dx: d.x, dz: d.z, emp, next: p.nextCap });
      evAt(m, f, 'cap_next', { kind: p.nextCap });
      say(m, f, 'cap');
    }
  });

  /* ---------------- G: Emergency Surgery ---------------- */
  LR.abilities.register('emergency_surgery', {
    slots: ['special'],
    canStart(m, f) { return f.state === 'neutral' && f.ground; },
    start(m, f, c, n) {
      const mv = { id: 'emergency_surgery', animation: c.animation, windup: c.windup, active: 0, recovery: c.recovery, hit: null, fire: { ability: 'emergency_surgery', at: [c.fireAt] } };
      sim.beginMove(m, f, n, 'surg', mv, { assist: 0 });
    },
    fire(m, f, a) {
      const c = defOf(f).special, p = f.p, dx = Math.sin(f.atkAng), dz = Math.cos(f.atkAng), x = f.x + dx * c.dist, z = f.z + dz * c.dist, emp = empowered(f);
      if (emp) spend(m, f, 'surgery');
      if (c.selfHeal && f.dmg > 0) { const h = Math.min(f.dmg, c.selfHeal); f.dmg -= h; evAt(m, f, 'self_heal', { amount: h }); }   // Emergency Treatment
      const y = floorAt(m, x, f.y, z);
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x, y, z, vx: 0, vz: 0, yaw: f.atkAng, life: c.tableLife, shape: null, bounds: { type: 'none' }, despawnOnHit: false, hit: null, visual: { id: 'ice_table', life: c.tableLife, yaw: f.atkAng } });
      sim.spawnZone(m, f.id, x, y, z, { kind: 'icelamp', radius: c.lamp.radius, noSlip: true }, c.lamp.life, c.lamp.max, { id: 'ice_lamp', radius: c.lamp.radius, life: c.lamp.life });
      const H = Object.assign({}, c.hit); if (emp) { H.damage *= 1 + c.empowerDmg; H.radius *= 1 + c.empowerRadius; }
      evAt(m, f, 'surg_swing', { x, y, z, dx, dz, emp, radius: H.radius });
      const n = sim.areaHit(m, f, x, y + 1, z, H, { x: dx, z: dz });
      if (n) evAt(m, f, 'surg_hit', { n }); else if (a) a.total += c.missRecovery;                              // a miss leaves him open
      say(m, f, 'surgery');
    }
  });

  /* ---------------- V: No-Show ---------------- */
  /* the held direction (stick) or, without one, where he faces */
  const holdDir = (f, n) => (n && Math.hypot(n.mx, n.mz) > .2) ? { x: n.mx, z: n.mz } : { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) };
  LR.abilities.register('no_show', {
    slots: ['special2'],
    canStart(m, f) { return f.state === 'neutral' && f.p.tpLock <= 0 && (f.ground || !f.airAbil); },
    start(m, f, c, n) {
      if (!f.ground) f.airAbil = true;
      const mv = { id: 'no_show', animation: c.animation, windup: c.windup, active: 0, recovery: c.recovery, hit: null, float: { frames: c.windup, vy: 0 }, fire: { ability: 'no_show', at: [c.fireAt] } };
      sim.beginMove(m, f, n, 'noshow', mv, { assist: 0 });
    },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).special2, P = defOf(f).passive, p = f.p, d = holdDir(f, n), L = P.levels[levelOf(P, p.att)];
      const ox = f.x, oy = f.y, oz = f.z, sign = c.decoy.signs[ri(m, 0, c.decoy.signs.length - 1)];
      creditEvade(m, f, c.evadeRange);
      sim.spawnDecoy(m, f.id, ox, oy, oz, { ability: 'no_show', sign, life: Math.round(c.decoy.life * (1 + L.decoy)), yaw: f.ang, max: c.decoy.max });
      const dest = sim.safeSpot(m, f, d.x, d.z, c.dist, { upH: c.upH, gap: 1.1 });
      sim.teleport(m, f, dest, { kind: 'noshow', vy: dest.ground ? 0 : .02 });
      f.inv = Math.max(f.inv, 6); p.tpLock = c.lock; f.ang = Math.atan2(d.x, d.z); f.faceWant = f.ang;
      evAt(m, f, 'noshow_done', { ox, oy, oz, dx: d.x, dz: d.z });
      say(m, f, 'noshow');
    },
    /* a decoy was struck: the attacker is marked (his next hits on them are stronger) and he fills a little */
    decoyBroken(m, e, att) {
      const f = m.fighters[e.owner]; if (!f || !f.p || f.p.att == null || e.decoy.ult) return;
      const P = defOf(f).passive;
      if (att && att !== f) { f.p.punish[att.id] = P.punish.frames; sim.emit(m, { type: 'decoy_punish', id: f.id, target: att.id, x: att.x, y: att.y, z: att.z }); }
      gain(m, f, 'decoy');
    }
  });

  /* ---------------- E: Called Into Work ---------------- */
  LR.abilities.register('called_into_work', {
    slots: ['splash'],
    canStart(m, f) { return f.state === 'neutral' && f.p.tpLock <= 0 && (f.ground || !f.airAbil); },                 // once per airtime (recovery)
    start(m, f, c, n) {
      if (!f.ground) f.airAbil = true;
      const mv = { id: 'called_into_work', animation: c.animation, windup: c.windup, active: 0, recovery: c.tail, landingLag: c.landingLag, float: { frames: c.windup, vy: 0 }, hit: null, fire: { ability: 'called_into_work', at: [c.windup] } };
      sim.beginMove(m, f, n, 'work', mv, { assist: 0 });
    },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).splash, p = f.p, R = m.arena.radius, air = !f.ground, r = Math.hypot(f.x, f.z);
      let d, up = n && n.aim && n.aim.y != null ? clamp(n.aim.y, 0, 1) : 0;
      if (n && Math.hypot(n.mx, n.mz) > .2) { d = { x: n.mx, z: n.mz }; if (air && (r > R * .9 || f.y < -2)) up = Math.max(up, c.up * .6); }
      else if (air && (r > R * .75 || f.y < -1)) { d = { x: -f.x / (r || 1), z: -f.z / (r || 1) }; up = Math.max(up, c.up); }            // no stick while recovering: home, and up
      else d = { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) };
      const ox = f.x, oy = f.y, oz = f.z;
      creditEvade(m, f, c.evadeRange);
      const dest = sim.safeSpot(m, f, d.x, d.z, c.dist, { up, upH: c.upH, gap: 1.1 });
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x: ox, y: oy, z: oz, vx: 0, vz: 0, yaw: f.ang, life: c.after.life, shape: null, bounds: { type: 'none' }, despawnOnHit: false, hit: null, visual: { id: 'ice_after', life: c.after.life, yaw: f.ang } });
      sim.teleport(m, f, dest, { kind: 'work', vy: dest.ground ? 0 : (up > .2 ? .13 : .04) });
      f.inv = Math.max(f.inv, c.inv); p.tpLock = c.lock; f.ang = Math.atan2(d.x, d.z); f.faceWant = f.ang; f.atkAng = f.ang;
      evAt(m, f, 'work_done', { ox, oy, oz, dx: d.x, dz: d.z, up });
      if (m.rng() < c.lineChance) sayId(m, f, 'gottawork', 'tp'); else say(m, f, 'tp');
    }
  });

  /* ---------------- shield tap: Second Opinion ---------------- */
  function secondOpinion(m, f, att) {
    const C = defOf(f).shield.tapMove, p = f.p;
    p.counterT = 0; f.inv = Math.max(f.inv, C.guard);
    sim.enter(m, f, 'neutral', null, true); f.comboIdx = 0; f.comboWindow = 0;
    evAt(m, f, 'so_absorb', { attacker: att.id });                                                          // the decoy takes the hit
    const bx = att.x - Math.sin(att.ang) * C.behind, bz = att.z - Math.cos(att.ang) * C.behind, ox = f.x, oz = f.z;
    const dist = Math.min(Math.hypot(bx - f.x, bz - f.z), 8), dest = sim.safeSpot(m, f, bx - f.x, bz - f.z, dist, { gap: 1.2 });
    creditEvade(m, f, 4.2);
    sim.teleport(m, f, dest, { kind: 'second', vy: dest.ground ? 0 : .02 });
    f.ang = Math.atan2(att.x - f.x, att.z - f.z); f.faceWant = f.ang; f.atkAng = f.ang; p.tpLock = 12;
    evAt(m, f, 'so_counter', { attacker: att.id, ox, oz });
    sim.areaHit(m, f, f.x, f.y + 1, f.z, C.counter, { x: Math.sin(f.ang), z: Math.cos(f.ang) });
    gain(m, f, 'counter');
    say(m, f, 'counter', true);
  }
  LR.abilities.register('second_opinion', {
    slots: [],
    onTap(m, f, C, n) {
      const p = f.p;
      if (p.counterCd == null || p.counterCd > 0 || f.state !== 'neutral' || !f.ground) return;
      p.counterCd = C.cooldown; p.counterT = C.window;
      const mv = { id: 'second_opinion', animation: 'icesecond', windup: C.window, active: 0, recovery: C.fizzleRecovery, hit: null };
      sim.beginMove(m, f, n, 'counter', mv, { assist: 0 });
      evAt(m, f, 'so_start', { frames: C.window });
    }
  });

  /* ======================= F: The Doctor Is Out ======================= */
  function cleanUlt(m, f) { for (const e of ultEnts(m, f)) e.life = 1; }
  const randSpot = m => {                                                                                    // somewhere on the floor or on top of a platform
    const R = m.arena.radius - 2;
    if (m.rng() < .4) { const q = sim.majorPlatforms(m)[ri(m, 0, sim.majorPlatforms(m).length - 1)]; return { x: q.x + (m.rng() * 2 - 1) * (q.hw - .6), z: q.z + (m.rng() * 2 - 1) * (q.hd - .6), y: q.top }; }
    const a = m.rng() * Math.PI * 2, r = Math.sqrt(m.rng()) * R, x = Math.cos(a) * r, z = Math.sin(a) * r; return { x, z, y: floorTop(m, x, z) };
  };
  const DEV_KINDS = ['monitor', 'iv', 'bed', 'scanner', 'cart', 'lamp'];
  /* ultimate hazards share ONE per-victim budget key, so the whole ultimate can never stack unlimited damage */
  const hz = (f, def) => Object.assign({}, def, { cap: { key: 'icu', max: ult(f).out.budget } });

  LR.abilities.register('doctor_is_out', {
    slots: ['ultimate'],
    canStart(m, f) { return !m.emitters.some(e => e.owner === f.id && e.ability === 'doctor_is_out') && !ultEnts(m, f).length; },
    start(m, f) {
      const c = ult(f), C = c.cutscene;
      m.cutscene = { owner: f.id, t: 0, frames: C.frames };
      f.hitCount = {};
      f.p.sx = f.x + Math.sin(f.ang) * 1.7; f.p.sz = f.z + Math.cos(f.ang) * 1.7;
      sim.emit(m, { type: 'cutscene_start', owner: f.id, character: f.character });
    },
    cutsceneTick(m, f, c, t) {
      const C = c.cutscene, p = f.p, ev = (type, extra) => sim.emit(m, Object.assign({ type, id: f.id, owner: f.id, x: f.x, y: f.y, z: f.z }, extra || {}));
      if (t === C.clipAt) ev('clip_pull');
      if (t === C.alarmAt) ev('ult_alarm', { on: true });
      if (t === C.lineAt) sim.emit(m, { type: 'ult_line', id: 'doctor_is_out', text: c.line });
      if (t === C.signAt) ev('doc_sign', { sx: p.sx, sz: p.sz, sy: floorAt(m, p.sx, f.y, p.sz) });
      if (t === C.vanishAt) ev('ice_vanish_big');
      if (t === C.lightsFrom) ev('ult_lights');
      if (t === c.music.startAt) { ev('ult_duck'); sim.emit(m, { type: 'ult_music', on: true, beat: c.music.beat, bpm: c.music.bpm, owner: f.id }); }
      if (t >= c.music.startAt && (t - c.music.startAt) % c.music.beat === 0) sim.emit(m, { type: 'ult_beat', owner: f.id, i: Math.round((t - c.music.startAt) / c.music.beat), cut: true });
    },
    /* he is a ghost under full control; the emitter runs the hospital */
    cutsceneEnd(m, f, c) {
      const p = f.p, fl = sim.floorBelow(m, f);
      if (fl > -Infinity) { f.y = fl; f.ground = true; f.vy = 0; }
      f.vx = f.vz = f.kx = f.kz = 0;
      sim.enter(m, f, 'neutral', null, true);
      f.ult = 0; f.inv = 0;
      p.ultOn = true; p.ghost = true; p.att = defOf(f).passive.att.max; p.quiet = 0; p.finDone = false; p.ph = -1; p.counterT = 0;
      m.emitters.push({ id: m.nextId++, ability: 'doctor_is_out', owner: f.id, t: 0, devs: [], pend: [], nextDev: c.out.devices.every[0], nextDec: c.out.decoys.every[0], nextSyr: 9999, nextTbl: 9999, nextCap: 9999, nextDecAtk: 9999, fin: null, after: 0, said: 0 });
      sim.emit(m, { type: 'ult_arena', id: f.id, on: true });
      sim.emit(m, { type: 'cutscene_end', owner: f.id });
    },
    tickEmitter(m, em) {
      const f = m.fighters[em.owner]; m.ultCtx = em.owner;
      const done = tickHospital(m, f, em);
      m.ultCtx = null; return done;
    },
    /* the arrival: a controlled, armoured descent onto the marked spot */
    tickState(m, f, c) {
      const F = c.finale, p = f.p, u = F.fall - f.ult, k = clamp(u / F.fall, 0, 1);
      f.x = p.tx; f.z = p.tz; f.y = p.ty + F.hang * (1 - k * k);
      if (u % 6 === 0) evAt(m, f, 'doc_fall', { k });
    },
    finish(m, f, c) {
      const F = c.finale, p = f.p;
      f.x = p.tx; f.z = p.tz; f.y = p.ty; f.vy = 0; f.ground = true; f.vx = f.vz = f.kx = f.kz = 0;
      const H = { radius: F.radius, vertical: F.vertical, damage: F.damage, knockback: F.knockback, lift: F.lift, stun: F.stun, strength: 'ultimate', fx: 'ice_slam', hitstop: 6,
        shield: { damage: F.damage * 2.4, push: .08, breakStun: 90, meterGain: 0 }, shake: { amount: .9, scope: 'involved', onShield: true } };
      sim.emit(m, { type: 'doc_impact', id: f.id, x: p.tx, y: p.ty, z: p.tz, radius: F.radius });
      sim.emit(m, { type: 'shake', amount: F.shake, scope: 'global', ids: [f.id] });
      sim.areaHit(m, f, p.tx, p.ty + .5, p.tz, H, { x: 0, z: 1 });
      cleanUlt(m, f);                                                                                       // every decoy, device and prop goes
      sim.emit(m, { type: 'ult_restore', id: f.id });
      p.ultOn = false; p.ghost = false; p.att = F.endAtt; p.quiet = 0; p.celT = F.celebrate; p.combatT = 0; p.finDone = true; p.counterT = 0;
    },
    onOwnerKO(m, f) {
      cleanUlt(m, f);
      sim.emit(m, { type: 'ult_music', on: false, owner: f.id, ko: true });
      sim.emit(m, { type: 'ult_alarm', on: false, id: f.id });
      sim.emit(m, { type: 'ult_restore', id: f.id, ko: true });
    }
  });

  /* one frame of the hospital. Returns true when the whole ultimate is over. */
  function tickHospital(m, f, em) {
    const c = ult(f), O = c.out, F = c.finale, p = f.p, R = m.arena.radius;
    if (!sim.alive(f) || !f.ultActive) { cleanUlt(m, f); p.ultOn = false; p.ghost = false; return true; }
    em.t++; const t = em.t;
    /* ---- after the impact: the line, the music out, then done ---- */
    if (p.finDone) {
      em.after++;
      if (em.after === 22) { sayId(m, f, 'missed', 'ult'); evAt(m, f, 'ice_missed'); }
      if (em.after === 40) sim.emit(m, { type: 'ult_music', on: false, owner: f.id });
      return em.after >= 60;
    }
    const impactAt = O.frames + F.fall, fighting = t < O.frames;
    if (t % c.music.beat === 0) sim.emit(m, { type: 'ult_beat', owner: f.id, i: Math.round((t + c.cutscene.frames - c.music.startAt) / c.music.beat) });
    if (fighting) {
      const ph = phaseOf(O.phases, t);
      if (ph !== p.ph) { p.ph = ph; sim.emit(m, { type: 'ult_phase', id: f.id, ph: ph + 1, x: f.x, y: f.y, z: f.z }); if (ph === 1) sayId(m, f, 'interest', 'ult'); if (ph === 2) sayId(m, f, 'exper', 'ult'); }
      p.quiet = 0;
      /* equipment: dressing at first, malfunctioning later (always warned) */
      if (t >= em.nextDev) {
        const live = em.devs.filter(d => d.alive).length;
        if (live < O.devices.max[ph]) {
          const s = randSpot(m), kind = DEV_KINDS[ri(m, 0, DEV_KINDS.length - 1)], zapAt = ph >= 1 ? t + (ph >= 2 ? 50 : 90) + ri(m, 0, ph >= 2 ? 70 : 120) : null;
          const e = sim.spawnEntity(m, { type: 'linear', owner: f.id, x: s.x, y: s.y, z: s.z, vx: 0, vz: 0, yaw: m.rng() * 6.28, life: O.devices.life, shape: null, bounds: { type: 'none' }, despawnOnHit: false, hit: null, visual: { id: 'ice_device', kind } });
          em.devs.push({ e, x: s.x, y: s.y, z: s.z, zapAt, alive: true, warned: false });
          sim.emit(m, { type: 'dev_spawn', id: f.id, kind, x: s.x, y: s.y, z: s.z });
        }
        em.nextDev = t + O.devices.every[ph];
      }
      for (const d of em.devs) {
        if (!d.alive) continue;
        if (d.e.life <= 1) { d.alive = false; continue; }
        if (d.zapAt != null && !d.warned && t >= d.zapAt - O.devices.warn) { d.warned = true; sim.emit(m, { type: 'dev_warn', id: f.id, x: d.x, y: d.y, z: d.z, radius: O.devices.radius, frames: O.devices.warn }); }
        if (d.zapAt != null && t >= d.zapAt) { d.alive = false; d.e.life = 1; sim.emit(m, { type: 'dev_zap', id: f.id, x: d.x, y: d.y, z: d.z, radius: O.devices.radius }); sim.areaHit(m, f, d.x, d.y + 1, d.z, hz(f, Object.assign({ radius: O.devices.radius, vertical: O.devices.vertical, strength: 'splash', fx: 'ice_zap', hitstop: 3, shield: { damage: 6, push: .04, breakStun: 70, meterGain: 0 }, shake: { amount: .3, scope: 'involved', onShield: false } }, { damage: O.devices.damage, knockback: O.devices.knockback, lift: O.devices.lift, stun: O.devices.stun })), { x: 0, z: 1 }); }
      }
      /* cardboard decoys (and, from phase 2, they occasionally slap) */
      if (t >= em.nextDec) {
        const live = ultEnts(m, f).filter(e => e.decoy && !e.decoy.broken && e.life > 1);
        if (live.length < O.decoys.max[ph]) { const s = randSpot(m); sim.spawnDecoy(m, f.id, s.x, s.y, s.z, { ability: null, sign: defOf(f).special2.decoy.signs[0], life: O.decoys.life, yaw: m.rng() * 6.28, ult: true }); }
        em.nextDec = t + O.decoys.every[ph];
        if (ph >= 1 && em.nextDecAtk === 9999) em.nextDecAtk = t + 40;
      }
      if (ph >= 1 && t >= em.nextDecAtk) {
        const live = ultEnts(m, f).filter(e => e.decoy && !e.decoy.broken && e.life > 1);
        if (live.length) { const e = live[ri(m, 0, live.length - 1)]; em.pend.push({ at: t + O.decoys.warn, kind: 'dec', e, x: e.x, y: e.y, z: e.z }); sim.emit(m, { type: 'dec_warn', id: f.id, x: e.x, y: e.y, z: e.z, radius: O.decoys.radius, frames: O.decoys.warn }); }
        em.nextDecAtk = t + O.decoys.attackEvery[ph];
      }
      /* syringes drop on MARKED spots */
      if (ph >= 1 && em.nextSyr === 9999) em.nextSyr = t;
      if (ph >= 1 && t >= em.nextSyr) {
        const foes = foesOf(m, f), tgt = foes.length ? foes[ri(m, 0, foes.length - 1)] : null;
        let x, z, y; if (tgt && m.rng() < O.syringes.aim) { x = tgt.x + (m.rng() - .5) * 3; z = tgt.z + (m.rng() - .5) * 3; y = floorAt(m, x, tgt.y + .5, z); } else { const s = randSpot(m); x = s.x; z = s.z; y = s.y; }
        const r = Math.hypot(x, z), lim = R - 1.5; if (r > lim) { x *= lim / r; z *= lim / r; y = floorAt(m, x, y, z); }
        em.pend.push({ at: t + O.syringes.warn, kind: 'syr', x, y, z });
        sim.spawnEntity(m, { type: 'linear', owner: f.id, x, y: y + 12, z, vx: 0, vz: 0, vy: -12 / O.syringes.warn, yaw: 0, life: O.syringes.warn + 2, shape: null, bounds: { type: 'none' }, despawnOnHit: false, hit: null, visual: { id: 'ice_syringe', fall: O.syringes.warn } });
        sim.emit(m, { type: 'syr_warn', id: f.id, x, y, z, radius: O.syringes.radius, frames: O.syringes.warn });
        em.nextSyr = t + O.syringes.every[ph];
      }
      /* operating tables slide across (floor or a platform) after a marked lane */
      if (ph >= 1 && em.nextTbl === 9999) em.nextTbl = t + 20;
      if (O.tables.every[ph] > 0 && t >= em.nextTbl) {
        const live = ultEnts(m, f).filter(e => e.visual && e.visual.id === 'ice_slider' && e.life > 1).length;
        if (live < O.tables.max) {
          let sx, sz, dx, dz, y, len;
          if (m.rng() < .45) { const q = sim.majorPlatforms(m)[ri(m, 0, sim.majorPlatforms(m).length - 1)], ax = m.rng() < .5; y = q.top; sx = ax ? q.x - q.hw - 4 : q.x; sz = ax ? q.z : q.z - q.hd - 4; dx = ax ? 1 : 0; dz = ax ? 0 : 1; len = 2 * (ax ? q.hw : q.hd) + 8; }
          else { const a = m.rng() * 6.283, tx = (m.rng() - .5) * 6, tz = (m.rng() - .5) * 6; sx = Math.cos(a) * (R - 1.5); sz = Math.sin(a) * (R - 1.5); const L = Math.hypot(tx - sx, tz - sz); dx = (tx - sx) / L; dz = (tz - sz) / L; y = 0; len = 2 * (R - 1.5); }
          em.pend.push({ at: t + O.tables.warn, kind: 'tbl', sx, sz, y, dx, dz, len });
          sim.emit(m, { type: 'tbl_warn', id: f.id, x: sx, y, z: sz, dx, dz, len, frames: O.tables.warn });
        }
        em.nextTbl = t + O.tables.every[ph];
      }
      /* medical capsules bounce around (a short blinking fuse, a small blast) */
      if (ph >= 1 && em.nextCap === 9999) em.nextCap = t + 30;
      if (O.capsules.every[ph] > 0 && t >= em.nextCap) {
        const live = ultEnts(m, f).filter(e => e.visual && e.visual.id === 'ice_cap' && e.life > 1).length;
        if (live < O.capsules.max) {
          const s = randSpot(m), a = m.rng() * 6.283, type = CAP_ORDER[ri(m, 0, 3)], K = O.capsules, ex = hz(f, { radius: K.radius, vertical: 2.2, damage: K.damage, knockback: K.knockback, lift: K.lift, stun: K.stun, strength: 'splash', fx: 'ice_cap_ult', hitstop: 3, shield: { damage: 5, push: .03, breakStun: 70, meterGain: 0 }, shake: { amount: .2, scope: 'involved', onShield: false } });
          sim.spawnEntity(m, { type: 'linear', owner: f.id, x: s.x, y: s.y + 6, z: s.z, vx: Math.cos(a) * K.speed, vz: Math.sin(a) * K.speed, vy: K.vy, gravity: K.gravity, yaw: a, life: K.life + 20, shape: null, bounds: { type: 'none' }, despawnOnHit: false, hit: null, fuse: K.life,
            bounce: { max: K.bounces, e: .62, keep: .9, rest: .9, ev: 'cap_bounce' }, explode: ex, visual: { id: 'ice_cap', type, color: defOf(f).ranged.cap.types[type].color, ult: true, fuse: K.life } });
          sim.emit(m, { type: 'cap_ult_spawn', id: f.id, x: s.x, y: s.y + 6, z: s.z, kind: type });
        }
        em.nextCap = t + O.capsules.every[ph];
      }
      /* the huge device begins to descend toward the marked arrival area (a clear, long warning) */
      if (t === O.frames + F.fall - F.warn && !em.fin) {
        const [fo] = sim.nearest(m, f), lim = R - 2.4; let tx = fo ? fo.x : -f.x * .5, tz = fo ? fo.z : -f.z * .5; const r = Math.hypot(tx, tz); if (r > lim) { tx *= lim / r; tz *= lim / r; }
        p.tx = tx; p.tz = tz; p.ty = floorTop(m, tx, tz);
        em.fin = true;
        sim.spawnEntity(m, { type: 'linear', owner: f.id, x: tx, y: p.ty + 26, z: tz, vx: 0, vz: 0, vy: -(26 - 11) / (F.warn - F.fall), yaw: 0, life: F.warn - F.fall + 4, shape: null, bounds: { type: 'none' }, despawnOnHit: false, hit: null, visual: { id: 'ice_giant', fall: F.warn - F.fall } });
        sim.emit(m, { type: 'doc_target', id: f.id, x: tx, y: p.ty, z: tz, radius: F.radius, frames: F.warn });
        sayId(m, f, 'out', 'ult');
      }
    }
    /* scheduled things (marked hazards that were warned earlier) */
    for (let i = em.pend.length - 1; i >= 0; i--) {
      const q = em.pend[i]; if (t < q.at) continue; em.pend.splice(i, 1);
      if (q.kind === 'syr') {
        sim.emit(m, { type: 'syr_hit', id: f.id, x: q.x, y: q.y, z: q.z, radius: O.syringes.radius });
        sim.areaHit(m, f, q.x, q.y + 1, q.z, hz(f, { radius: O.syringes.radius, vertical: O.syringes.vertical, damage: O.syringes.damage, knockback: O.syringes.knockback, lift: O.syringes.lift, stun: O.syringes.stun, strength: 'heavy', fx: 'ice_syringe', hitstop: 4, shield: { damage: 9, push: .05, breakStun: 75, meterGain: 0 }, shake: { amount: .35, scope: 'involved', onShield: true } }), { x: 0, z: 1 });
      } else if (q.kind === 'dec') {
        if (q.e.life > 1 && !q.e.decoy.broken) { sim.emit(m, { type: 'dec_slap', id: f.id, x: q.e.x, y: q.e.y, z: q.e.z, radius: O.decoys.radius }); sim.areaHit(m, f, q.e.x, q.e.y + 1, q.e.z, hz(f, { radius: O.decoys.radius, vertical: 2.2, damage: O.decoys.damage, knockback: O.decoys.knockback, lift: O.decoys.lift, stun: O.decoys.stun, strength: 'medium', fx: 'ice_slap', hitstop: 3, noDecoy: true, shield: { damage: 4, push: .03, breakStun: 70, meterGain: 0 }, shake: { amount: .15, scope: 'involved', onShield: false } }), { x: 0, z: 1 }); }
      } else if (q.kind === 'tbl') {
        const T = O.tables, sp = T.speed, hit = sim.makeHit({ damage: T.damage, knockback: T.knockback, lift: T.lift, stun: T.stun, shield: { damage: 6, push: .04, breakStun: 70, meterGain: 0 }, shake: { amount: .2, scope: 'involved', onShield: false }, strength: 'medium' }, { fx: 'ice_table', melee: false });
        sim.spawnEntity(m, { type: 'linear', owner: f.id, x: q.sx, y: q.y, z: q.sz, vx: q.dx * sp, vz: q.dz * sp, yaw: Math.atan2(q.dx, q.dz), life: Math.ceil(q.len / sp) + 4, shape: { type: 'cylinder', radius: 1.5, yMin: -.3, yMax: 1.8 }, bounds: { type: 'none' }, despawnOnHit: false, hit, mn: T.mn, visual: { id: 'ice_slider', yaw: Math.atan2(q.dx, q.dz) } });
        sim.emit(m, { type: 'tbl_spawn', id: f.id, x: q.sx, y: q.y, z: q.sz });
      }
    }
    /* ---- the arrival ---- */
    if (t === O.frames && !p.finDone) {
      if (p.tx == null) { p.tx = 0; p.tz = 0; p.ty = 0; }
      sim.emit(m, { type: 'ult_alarm', id: f.id, on: false });
      sim.emit(m, { type: 'ice_arrive', id: f.id, x: p.tx, y: p.ty, z: p.tz, frames: F.fall });
      sim.emit(m, { type: 'tp_out', id: f.id, kind: 'arrive', x: f.x, y: f.y, z: f.z, tx: p.tx, tz: p.tz });
      p.ghost = false; f.x = p.tx; f.z = p.tz; f.y = p.ty + F.hang; f.vx = f.vz = f.kx = f.kz = 0; f.vy = 0; f.ground = false;
      sim.emit(m, { type: 'tp_in', id: f.id, kind: 'arrive', x: f.x, y: f.y, z: f.z });
      sim.enter(m, f, 'ult', null, true); f.ult = F.fall; f.inv = 0;
      cleanHazards(m, f, em);
    }
    return false;
  }
  /* on arrival the loose hazards stop (decoys and props stay until the slam removes them) */
  function cleanHazards(m, f, em) {
    for (const e of ultEnts(m, f)) if (e.visual && (e.visual.id === 'ice_slider' || e.visual.id === 'ice_syringe' || (e.visual.id === 'ice_cap' && e.visual.ult))) e.life = 1;
    em.pend.length = 0;
  }

  /* ---------------- AI profile: a hit-and-run harasser ---------------- */
  LR.aiProfiles.register('ice', Object.freeze(Object.assign({}, LR.aiProfiles.get('default'), {
    meleeRange: 2.6, closeSlow: 1.3, heavyW: .22, comboW: .6, grabW: .04, backoffW: .1, dodgeAwayW: .09, heavyHold: [2, 6],
    keep: 0, shoot: [3, 9], shootProb: .0, tapChance: .3, decideCd: [10, 24],
    airAttackProb: .12, jumpProb: .01, hopUpProb: .07, hopUpHeight: 1.3,
    splashRange: 0, splashProb: 0, rangedMin: 3.2, rangedMax: 11, rangedProb: .04,
    specialProb: .014, specialWhen: (f, d) => d < 3.6,
    special2Prob: .02, special2When: (f, d) => d > 2 && d < 9,
    ultRange: 14, ultProb: .08, decoyFool: .5
  })));
})();
