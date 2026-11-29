/* ==== characters/grey_llama/abilities.js — Grey Llama's abilities (PURE) ====
   Plain data manipulation only (entities / emitters / cutscene): no meshes, no DOM, no Math.random (seeded m.rng).
     man_of_few_words   passive: the IRRITATION METER (levels, gains with per-source gaps, presence / decay), milk + streak + perfect-dodge buffs, voice
     fire_hose          Q  an aimable stream: pulses every 6 frames, a push, minor damage; capped pulses per victim per use, then immunity (it can never pin anyone)
     got_milk           G  a long drink (-30 Irritation, brief defence), then the empty jug is thrown
     half_off_socks     V  a low slide (passes under high projectiles), minor damage, flows into the elbow of the combo
     emergency_response E  hose-jet recovery in the held direction (once per airtime), pushes opponents
     fireproof          shield tap: a braced, armoured window; a perfect block cancels the hit and counters; blocking heavy attacks adds Irritation
     --- the transformed kit (form `rage`, see character.js forms.rage; sim.defOf swaps these in) ---
     rage_clap / fire_truck_throw (once per transformation) / rage_leap (once per airtime, landing shockwave) / enough (brace + roar)
     misophonia         F  cutscene (chewing NPCs) -> rage form under full control -> Final Straw -> a WARNED leap and The Last Crunch -> he shrinks, milk, "I'm tired."
   The transformation is the generic FORM system (f.form, f.bodyR, sim.formDef): this file only flips it on and off. Flatulence is Green's and corn-vomiting is Red's: neither is here. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, U = LR.util;
  const defOf = f => sim.defOf(f);
  const clamp = U.clamp;
  const ri = (m, a, b) => a + Math.floor(m.rng() * (b - a + 1));
  const floorAt = (m, x, y, z) => { const v = sim.floorBelow(m, { x, y: y + 1.6, z }); return v === -Infinity ? 0 : v; };
  const floorTop = (m, x, z) => { const v = sim.floorBelow(m, { x, y: 7, z }); return v === -Infinity ? 0 : v; };
  const phaseOf = (ph, t) => { let i = 0; for (let k = 0; k < ph.length; k++) if (t >= ph[k]) i = k; return i; };
  const levelOf = (P, a) => { let l = 0; for (let i = 0; i < P.levels.length; i++) if (a >= P.levels[i].at) l = i; return l; };
  const ult = f => defOf(f).ultimate;
  const evAt = (m, f, type, extra) => sim.emit(m, Object.assign({ type, id: f.id, x: f.x, y: f.y, z: f.z }, extra || {}));
  const dirOf = (f, n) => (n && n.aim && (n.aim.x || n.aim.z)) ? { x: n.aim.x, z: n.aim.z } : { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) };
  const holdDir = (f, n) => (n && Math.hypot(n.mx, n.mz) > .2) ? { x: n.mx, z: n.mz } : { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) };
  const foesOf = (m, f) => sim.foesOf(m, f);
  const ultEnts = (m, f) => m.entities.filter(e => e.ultOf === f.id);
  const FOODS = ['chips', 'gum', 'popcorn', 'apple', 'cereal', 'crackers', 'carrot', 'chips'];
  const HEAVY = { heavy: 1, finisher: 1, slam: 1, ultimate: 1, throw: 1 };

  /* ---------------- voice (never the same twice in a row, shared cooldown; the loud lines exist ONLY in the transformed group) ---------------- */
  function say(m, f, group, force) {
    const V = defOf(f).passive.voice, p = f.p, hi = group === 'hi';
    if (!force && (hi ? p.hiCd > 0 : p.lineCd > 0)) return false;
    const ids = V.groups[group]; if (!ids || !ids.length) return false;
    let id = ids[ri(m, 0, ids.length - 1)];
    if (id === p.lastLine) { if (ids.length > 1) id = ids[(ids.indexOf(id) + 1) % ids.length]; else if (!force) return false; }
    p.lastLine = id; if (hi) p.hiCd = ri(m, V.hiCd[0], V.hiCd[1]); else p.lineCd = ri(m, V.cd[0], V.cd[1]);
    sim.emit(m, { type: 'grey_line', id: f.id, line: id, text: V.lines[id], group, loud: group === 'rage', x: f.x, y: f.y, z: f.z });
    return true;
  }
  const sayId = (m, f, id, group) => sim.emit(m, { type: 'grey_line', id: f.id, line: id, text: defOf(f).passive.voice.lines[id], group: group || 'ult', loud: group === 'rage', x: f.x, y: f.y, z: f.z });

  /* ---------------- the Irritation meter ---------------- */
  const rageOn = f => !!(f.p && f.p.rage);
  const empowered = f => !rageOn(f) && (f.p.irr || 0) >= defOf(f).passive.irr.empowerAt;
  function addIrr(m, f, amount, keepQuiet) {
    const I = defOf(f).passive.irr, p = f.p, before = p.irr || 0;
    p.irr = clamp(before + amount, 0, I.max); if (amount > 0 && !keepQuiet) p.quiet = 0; return p.irr - before;
  }
  /* a gain from a named source: a per-source gap (anti-farming); never while transformed or inside the ultimate */
  function gain(m, f, src, opt) {
    const I = defOf(f).passive.irr, p = f.p; if (p.irr == null || p.ultOn || p.rage) return 0;
    if (p.gcd[src] > 0) return 0;
    p.gcd[src] = (opt && opt.gap != null) ? opt.gap : (I.gap[src] || 0);
    const g = addIrr(m, f, (opt && opt.amount != null) ? opt.amount : I.gain[src]);
    p.combatT = I.combatFrames;
    if (g > 0) sim.emit(m, { type: 'irr_gain', id: f.id, src, amount: g, irr: p.irr, x: f.x, y: f.y + 1.2, z: f.z });
    return g;
  }

  /* ---------------- passive: Man of Few Words ---------------- */
  LR.abilities.register('man_of_few_words', {
    slots: ['passive'],
    addIrr, say, levelOf, empowered,
    tick(m, f, c) {
      const p = f.p, I = c.irr, U2 = ult(f);
      if (!p.init) {
        p.init = true; p.irr = p.irr != null ? p.irr : I.start; p.lvl = levelOf(c, p.irr); p.lineCd = 240; p.hiCd = 360; p.lastLine = ''; p.combatT = 0; p.quiet = 0; p.gcd = {};
        p.streakN = 0; p.streakT = 0; p.pdT = 0; p.milkT = 0; p.chewCd = ri(m, c.chew.cd[0], c.chew.cd[1]); p.rage = false; p.ultOn = false; p.xfPct = 0; p.truckUsed = false;
        p.counterCd = 0; p.guard = null; p.hoseImm = {}; p.hoseN = {}; p.hoseVy = 0; p.jetLock = 0; p.sockLook = 0; p.celT = 0; p.leapAir = false; p.leapT = 0; p.finDone = false; p.gestAt = ri(m, c.cosmetic.gestureAfter[0], c.cosmetic.gestureAfter[1]);
      }
      for (const k of ['lineCd', 'hiCd', 'combatT', 'counterCd', 'streakT', 'pdT', 'milkT', 'jetLock', 'celT', 'leapT']) if (p[k] > 0) p[k]--;
      for (const k in p.gcd) if (p.gcd[k] > 0) p.gcd[k]--;
      if (p.streakT === 0 && p.streakN) p.streakN = 0;
      f.mod.speed = 0; f.mod.airAccel = 0; f.mod.res = 0; f.mod.dmg = 0; f.mod.atk = 0;
      if (p.guard && !(f.state === 'attack' && f.act && f.act.move.id === p.guard.kind)) p.guard = null; else if (p.guard) p.guard.t++;
      /* ---- transformed: +35% attack (the form's own stats carry speed / jump / knockback resistance); irritation stays full; he never gains from anything ---- */
      if (p.rage) { f.mod.dmg = U2.rage.atk; p.irr = I.max; p.lvl = c.levels.length - 1; p.quiet = 0; leapLanding(m, f); return; }
      /* ---- normal: presence gain (capped) and slow cooling off ---- */
      const [near, nd] = sim.nearest(m, f);
      if (!p.ultOn) {
        const inFight = near && nd < I.presence.range && p.combatT > 0;
        if (inFight && p.irr < I.presence.cap) addIrr(m, f, Math.min(I.presence.perSecond / 60, I.presence.cap - p.irr), true);
        if (inFight) p.quiet = 0; else p.quiet++;
        if (p.quiet > I.decay.after && p.irr > 0) p.irr = Math.max(0, p.irr - I.decay.perSecond / 60);
      }
      const lvl = levelOf(c, p.irr);
      if (lvl !== p.lvl) { sim.emit(m, { type: 'irr_level', id: f.id, level: lvl, name: c.levels[lvl].name, up: lvl > p.lvl, x: f.x, y: f.y, z: f.z }); p.lvl = lvl; }
      const L = c.levels[lvl];
      f.mod.dmg = L.dmg; f.mod.res = L.res;
      if (p.milkT > 0) f.mod.res += defOf(f).special.buff.res;
      if (p.streakT > 0 && p.streakN >= 2) f.mod.res += c.streak.res * (Math.min(p.streakN, c.streak.max) - 1) / (c.streak.max - 1);
      if (p.pdT > 0) f.mod.res += c.pdodge.res;
      /* quiet, fictional chewing sounds as it rises (more often when higher) */
      if (!p.ultOn && p.irr >= c.chew.from) {
        if (--p.chewCd <= 0) { evAt(m, f, 'grey_chew', { level: lvl, vol: p.irr / I.max, food: FOODS[ri(m, 0, FOODS.length - 1)] }); p.chewCd = Math.round(ri(m, c.chew.cd[0], c.chew.cd[1]) * (1 - .6 * p.irr / I.max)); }
      }
      /* move bookkeeping (cosmetic cues for the renderer) */
      const a = f.state === 'attack' && f.act, mv = a && a.move;
      if (mv && a.t === 1) {
        if (mv.id === 'firefighters_axe') { evAt(m, f, 'axe_pull', { frames: mv.windup, emp: empowered(f) }); if (m.rng() < .25) say(m, f, 'axe'); }
        else if (mv.id === 'fire_hose') evAt(m, f, 'hose_pull', { frames: mv.windup });
        else if (mv.id === 'got_milk') evAt(m, f, 'milk_pull', { frames: mv.windup });
        else if (mv.id === 'half_off_socks') { evAt(m, f, 'sock_pull', { frames: mv.windup }); p.sockLook = a.total + 14; }
        else if (mv.id === 'emergency_response') evAt(m, f, 'jet_pull', { frames: mv.windup, air: !f.ground });
      }
      if (mv && mv.id === 'half_off_socks' && a.t % 3 === 0 && a.t <= mv.advance.frames) evAt(m, f, 'grey_trail', { dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) });
      if (p.sockLook > 0) { p.sockLook--; if (p.sockLook === 0 && f.state === 'neutral' && f.ground) evAt(m, f, 'sock_look'); }   // he looks at his socks and decides not to fix them
      /* idle chatter */
      if (f.state === 'neutral' && f.ground && f.idleT >= p.gestAt && f.tauntT <= 0 && !p.ultOn) { say(m, f, 'idle'); p.gestAt = f.idleT + ri(m, c.cosmetic.gestureAfter[0], c.cosmetic.gestureAfter[1]); }
      if (p.irr >= c.voice.hiFrom && p.hiCd <= 0 && f.state === 'attack') say(m, f, 'hi');
    },
    /* his own hits: the Firefighter's Axe is empowered at "Internally Screaming" */
    beforeHit(m, f, tgt, h) {
      const p = f.p; if (p.irr == null || p.rage) return h;
      if (h.fx === 'grey_axe' && empowered(f)) { const E = defOf(f).passive.irr.heavyEmp; return Object.assign({}, h, { damage: h.damage * (1 + E.dmg), knockback: { base: h.knockback.base * (1 + E.kb), scale: h.knockback.scale * (1 + E.kb) }, emp: true }); }
      return h;
    },
    /* an INCOMING hit: Fireproof / Enough, the irritation from being hit, the milk and perfect-dodge defence */
    beforeTaken(m, f, att, h) {
      const p = f.p; if (!p || p.irr == null || h.grab) return;
      p.combatT = defOf(f).passive.irr.combatFrames; p.quiet = 0;
      const g = p.guard;
      if (g && f.state === 'attack' && f.act && f.act.move.id === g.kind) {
        const C = defOf(f).shield.tapMove;
        if (g.t <= C.perfect) { guardCounter(m, f, att, C, g.kind); return false; }                       // a perfect block: the hit is cancelled, the counter is delivered
        if (!p.rage) { gain(m, f, HEAVY[h.strength] ? 'heavyBlock' : 'block', { amount: HEAVY[h.strength] ? C.irr.heavy : C.irr.block, gap: 8 }); p.streakN++; p.streakT = defOf(f).passive.streak.frames; evAt(m, f, 'fp_block', { heavy: !!HEAVY[h.strength] }); }
        return;                                                                                              // the move's armour does the rest (less damage, no knockback)
      }
      if (f.state !== 'shield' && !p.rage && !p.ultOn) gain(m, f, h.melee === false ? 'proj' : 'hit');
      let k = 1;
      if (p.milkT > 0 && !p.rage) k *= defOf(f).special.buff.takenMul;
      if (p.pdT > 0 && !p.rage) k *= defOf(f).passive.pdodge.takenMul;
      if (k !== 1) return Object.assign({}, h, { damage: h.damage * k });
    },
    onDealt(m, f, tgt, h) {
      const I = defOf(f).passive.irr, p = f.p; if (p.irr == null || p.ultOn || p.rage) return;
      p.combatT = I.combatFrames;
      if (h.melee && (h.fx === 'grey_2' || h.fx === 'grey_3')) gain(m, f, 'chain', { gap: 20 });
    },
    onEvent(m, f, ev, c) {
      const p = f.p; if (p.irr == null) return;
      if (ev.type === 'hit' && (ev.target === f.id || ev.attacker === f.id) && ev.attacker !== ev.target) {
        p.combatT = c.irr.combatFrames; if (ev.target === f.id) { p.quiet = 0; if (!p.ultOn && m.rng() < .14) say(m, f, 'hurt'); }
      } else if (ev.type === 'shield_hit' && ev.target === f.id && !p.rage) {
        gain(m, f, 'block'); p.streakN++; p.streakT = c.streak.frames;
        if (ev.perfect) gain(m, f, 'counter', { amount: c.irr.gain.counter * .5 });
      } else if (ev.type === 'perfect_dodge' && ev.id === f.id && !p.rage) { p.pdT = c.pdodge.frames; evAt(m, f, 'grey_pdodge'); }
      else if (ev.type === 'form_end' && ev.id === f.id) { p.rage = false; p.leapAir = false; p.guard = null; p.ultOn = false; for (const e of ultEnts(m, f)) e.life = 1; sim.emit(m, { type: 'ult_music', on: false, owner: f.id, ko: true }); }
            else if (ev.type === 'ko' && ev.by === f.id && ev.id !== f.id && !p.rage) { say(m, f, 'ko', true); p.celT = 60; }
    }
  });

  /* ---------------- Fireproof (normal) / Enough (transformed): the shield tap ---------------- */
  function guardTap(m, f, C, n, kind, anim) {
    const p = f.p;
    if (p.counterCd == null || p.counterCd > 0 || f.state !== 'neutral' || !f.ground) return;
    p.counterCd = C.cooldown; p.guard = { kind, t: 0 };
    const mv = { id: kind, animation: anim, windup: C.window, active: 0, recovery: C.fizzleRecovery, armorRank: kind === 'enough' ? 4 : 3, armorDmg: C.armorDmg, hit: null };
    sim.beginMove(m, f, n, 'guard', mv, { assist: 0 });
    evAt(m, f, kind === 'enough' ? 'enough_start' : 'fp_start', { frames: C.window, perfect: C.perfect });
  }
  function guardCounter(m, f, att, C, kind) {
    const p = f.p; p.guard = null; f.inv = Math.max(f.inv, 6);
    sim.enter(m, f, 'neutral', null, true); f.comboIdx = 0; f.comboWindow = 0;
    if (att && att !== f) { f.ang = Math.atan2(att.x - f.x, att.z - f.z); f.faceWant = f.ang; f.atkAng = f.ang; }
    evAt(m, f, kind === 'enough' ? 'enough_roar' : 'fp_perfect', { attacker: att ? att.id : null, radius: C.counter.radius });
    sim.areaHit(m, f, f.x, f.y + 1, f.z, C.counter, { x: Math.sin(f.ang), z: Math.cos(f.ang) });
    if (kind === 'enough') { sim.emit(m, { type: 'shake', amount: .6, scope: 'global', ids: [f.id] }); say(m, f, 'rage', true); }
    else { gain(m, f, 'counter', { amount: C.irr.counter, gap: 0 }); say(m, f, 'counter', true); }
  }
  LR.abilities.register('fireproof', { slots: [], onTap(m, f, C, n) { guardTap(m, f, C, n, 'fireproof', 'greyguard'); } });
  LR.abilities.register('enough', { slots: [], onTap(m, f, C, n) { guardTap(m, f, C, n, 'enough', 'renough'); } });

  /* ---------------- Q: Fire Hose ---------------- */
  LR.abilities.register('fire_hose', {
    slots: ['ranged'],
    canStart(m, f) { return f.state === 'neutral'; },
    start(m, f, c, n) {
      const p = f.p; p.hoseN = {}; p.hoseVy = n && n.aim && n.aim.y != null ? clamp(n.aim.y, -.3, 1) : 0;
      const at = []; for (let k = 0; k < c.pulses; k++) at.push(c.windup + k * c.every);
      const mv = { id: 'fire_hose', animation: c.animation, windup: c.windup, active: c.pulses * c.every, recovery: c.recovery, moveMult: c.moveMult, steer: c.steer, landingLag: 4, hit: null, fire: { ability: 'fire_hose', at } };
      sim.beginMove(m, f, n, 'hose', mv, { assist: 0 });
    },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).ranged, p = f.p, d = dirOf(f, n);
      if (n && n.aim && n.aim.y != null) p.hoseVy = clamp(n.aim.y, -.3, 1);
      evAt(m, f, 'hose_pulse', { dx: d.x, dz: d.z, vy: p.hoseVy, range: c.range, first: i === 0, last: i === c.pulses - 1 });
      const y0 = f.y + 1.2;
      for (const o of foesOf(m, f)) {
        if (o.inv > 0 || (p.hoseImm[o.id] || 0) > m.frame) continue;
        const rx = o.x - f.x, rz = o.z - f.z, along = rx * d.x + rz * d.z, perp = Math.abs(rx * d.z - rz * d.x), br = o.bodyR || 0;
        if (along < .6 - br || along > c.range + br) continue;
        if (perp > c.half.near + (c.half.far - c.half.near) * clamp(along / c.range, 0, 1) + br) continue;
        if (Math.abs(o.y + 1 - (y0 + p.hoseVy * Math.max(along, 0) * .9)) > c.vertical) continue;
        const k = (p.hoseN[o.id] || 0) + 1; p.hoseN[o.id] = k;
        const r = sim.resolveHit(m, f, o, sim.makeHit(c.hit, { dir: { x: d.x, z: d.z }, melee: false, strength: 'light', fx: 'grey_hose', hitstop: 0 }));
        if (!(r && r.shielded)) { o.kx += d.x * c.push; o.kz += d.z * c.push; }
        if (k >= c.maxPulses) { p.hoseImm[o.id] = m.frame + c.immune; evAt(m, o, 'hose_spent'); }            // pushed enough: nobody is ever pinned
      }
    }
  });

  /* ---------------- G: Got Milk? ---------------- */
  LR.abilities.register('got_milk', {
    slots: ['special'],
    canStart(m, f) { return f.state === 'neutral' && f.ground; },
    start(m, f, c, n) {
      const mv = { id: 'got_milk', animation: c.animation, windup: c.windup, active: 0, recovery: c.recovery, armorRank: c.armorRank, armorDmg: c.armorDmg, hit: null, fire: { ability: 'got_milk', at: [c.fireAt] } };
      sim.beginMove(m, f, n, 'milk', mv, { assist: 0 });
    },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).special, p = f.p, d = dirOf(f, n), J = c.jug;
      const before = p.irr || 0; p.irr = clamp(before - c.drop, 0, defOf(f).passive.irr.max); p.milkT = c.buff.frames; p.quiet = 0;
      evAt(m, f, 'milk_drink', { drop: before - p.irr, irr: p.irr });
      const hit = sim.makeHit({ damage: J.damage, knockback: J.knockback, lift: J.lift, stun: J.stun, shield: J.shield, shake: { amount: .1, scope: 'involved', onShield: false }, strength: 'projectile' }, { fx: 'grey_jug', melee: false });
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x: f.x + d.x * 1.0, y: f.y + 1.5, z: f.z + d.z * 1.0, vx: d.x * J.speed, vz: d.z * J.speed, vy: J.vy, gravity: J.gravity, yaw: Math.atan2(d.x, d.z), life: J.life,
        bounds: { type: 'none' }, despawnOnHit: true, shape: { type: 'cylinder', radius: J.radius, yMin: -.5, yMax: 1.6 }, hit, visual: { id: 'grey_jug' } });
      if (m.rng() < c.lineChance) sayId(m, f, c.line, 'milk'); else say(m, f, 'milk');
    }
  });

  /* ---------------- V: Half-Off Socks ---------------- */
  LR.abilities.register('half_off_socks', {
    slots: ['special2'],
    canStart(m, f) { return f.state === 'neutral' && f.ground; },
    start(m, f, c, n) {
      const mv = { id: 'half_off_socks', animation: c.animation, windup: c.windup, active: c.active, recovery: c.recovery, advance: c.advance, hit: c.hit, chainCombo: { from: c.chain.from, idx: c.chain.idx } };
      sim.beginMove(m, f, n, 'socks', mv, { assist: 2.4 });
      f.lowT = c.low;                                                                                     // the slide passes UNDER high projectiles
    }
  });

  /* ---------------- E: Emergency Response / Rage Leap ---------------- */
  function launchDir(m, f, n) {
    const R = m.arena.radius, air = !f.ground, r = Math.hypot(f.x, f.z);
    let d, up = n && n.aim && n.aim.y != null ? clamp(n.aim.y, 0, 1) : 0;
    if (n && Math.hypot(n.mx, n.mz) > .2) { d = { x: n.mx, z: n.mz }; if (air && (r > R * .9 || f.y < -2)) up = Math.max(up, .5); }
    else if (air && (r > R * .75 || f.y < -1)) { d = { x: -f.x / (r || 1), z: -f.z / (r || 1) }; up = Math.max(up, .6); }       // no stick while recovering: head home, and up
    else d = { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) };
    const L = Math.hypot(d.x, d.z) || 1; return { x: d.x / L, z: d.z / L, up };
  }
  function jetMove(c, id, ab, anim) {
    const at = []; for (let k = 0; k < c.frames; k++) at.push(c.windup + k);
    return { id, animation: anim, windup: c.windup, active: 0, recovery: Math.max(c.lock, c.frames), landingLag: c.landingLag, hit: null, fire: { ability: ab, at } };
  }
  LR.abilities.register('emergency_response', {
    slots: ['splash'],
    canStart(m, f) { return f.state === 'neutral' && f.p.jetLock <= 0 && (f.ground || !f.airAbil); },                       // once per airtime (the shared recovery rule)
    start(m, f, c, n) {
      if (!f.ground) f.airAbil = true;
      const d = launchDir(m, f, n); f.p.jet = d; f.atkAng = Math.atan2(d.x, d.z); f.p.jetLock = c.lock + c.windup + c.frames;
      sim.beginMove(m, f, n, 'jet', jetMove(c, 'emergency_response', 'emergency_response', c.animation), { assist: 0 });
      f.atkAng = Math.atan2(d.x, d.z); f.faceWant = f.atkAng;
    },
    fire(m, f, a, mv, i) {
      const c = defOf(f).splash, p = f.p, d = p.jet || { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng), up: 0 };
      if (i === 0) {
        f.inv = Math.max(f.inv, c.inv); evAt(m, f, 'jet_launch', { dx: d.x, dz: d.z, up: d.up });
        sim.areaHit(m, f, f.x, f.y + 1, f.z, c.push, { x: -d.x, z: -d.z }); if (m.rng() < .2) say(m, f, 'idle');
      }
      f.vx = d.x * c.speed; f.vz = d.z * c.speed; f.vy = c.up * (.4 + d.up); f.noGrav = true; f.ground = false;
      if (i % 3 === 0) evAt(m, f, 'jet_trail', { dx: d.x, dz: d.z });
      if (i === c.frames - 1) { f.vx *= .3; f.vz *= .3; f.noGrav = false; }                            // the jet ends: no endless drift
    }
  });
  LR.abilities.register('rage_leap', {
    slots: ['splash'],
    canStart(m, f) { return f.state === 'neutral' && f.p.jetLock <= 0 && (f.ground || !f.airAbil); },
    start(m, f, c, n) {
      f.airAbil = true;                                                                                     // one leap per airtime: it can never keep him airborne
      const d = launchDir(m, f, n); f.p.jet = d; f.p.jetLock = c.lock + c.windup + c.frames;
      sim.beginMove(m, f, n, 'leap', jetMove(c, 'rage_leap', 'rage_leap', c.animation), { assist: 0 });
      f.atkAng = Math.atan2(d.x, d.z); f.faceWant = f.atkAng;
    },
    fire(m, f, a, mv, i) {
      const c = defOf(f).splash, p = f.p, d = p.jet || { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng), up: 0 };
      if (i === 0) { f.inv = Math.max(f.inv, c.inv); f.vy = c.up * (.8 + .5 * d.up); f.ground = false; p.leapAir = true; p.leapT = 140; evAt(m, f, 'leap_launch', { dx: d.x, dz: d.z }); }
      f.vx = d.x * c.speed; f.vz = d.z * c.speed;
      if (i === c.frames - 1) { f.vx *= .35; f.vz *= .35; }                                               // the leap's push ends: gravity brings him down, no endless drift
    }
  });
  /* the leap's shockwave on landing (called every frame while transformed) */
  function leapLanding(m, f) {
    const p = f.p; if (!p.leapAir) return;
    if (p.leapT <= 0) { p.leapAir = false; return; }
    if (f.ground && f.stateT > 2) {
      p.leapAir = false; const c = defOf(f).splash;
      if (f.state === 'hitstun' || f.state === 'grabbed') return;
      evAt(m, f, 'leap_land', { radius: c.land.radius });
      sim.areaHit(m, f, f.x, f.y + 1, f.z, c.land, { x: Math.sin(f.ang), z: Math.cos(f.ang) });
    }
  }

  /* ---------------- G (transformed): Rage Clap ---------------- */
  LR.abilities.register('rage_clap', {
    slots: ['special'],
    canStart(m, f) { return f.state === 'neutral' && f.ground; },
    start(m, f, c, n) {
      const mv = { id: 'rage_clap', animation: c.animation, windup: c.windup, active: 0, recovery: c.recovery, hit: null, fire: { ability: 'rage_clap', at: [c.fireAt] } };
      sim.beginMove(m, f, n, 'clap', mv, { assist: 3 }); evAt(m, f, 'clap_pull', { frames: c.windup });
    },
    fire(m, f) {
      const c = defOf(f).special, dx = Math.sin(f.atkAng), dz = Math.cos(f.atkAng), x = f.x + dx * c.dist, z = f.z + dz * c.dist;
      evAt(m, f, 'rage_clap_wave', { x, z, dx, dz, radius: c.hit.radius });
      sim.areaHit(m, f, x, f.y + 1, z, c.hit, { x: dx, z: dz });
    }
  });

  /* ---------------- V (transformed): Fire Truck Throw (ONCE per transformation; the landing is marked) ---------------- */
  LR.abilities.register('fire_truck_throw', {
    slots: ['special2'],
    canStart(m, f) { return f.state === 'neutral' && f.ground && !f.p.truckUsed; },
    start(m, f, c, n) {
      f.p.truckUsed = true;
      const mv = { id: 'fire_truck_throw', animation: c.animation, windup: c.windup, active: 0, recovery: c.recovery, hit: null, fire: { ability: 'fire_truck_throw', at: [c.fireAt] } };
      sim.beginMove(m, f, n, 'truck', mv, { assist: 3 }); evAt(m, f, 'truck_pull', { frames: c.windup });
    },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).special2, R = m.arena.radius, [foe, fd] = sim.nearest(m, f);
      let d = { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) }, dist = (c.minDist + c.maxDist) / 2;
      if (foe && fd > .1) { d = { x: (foe.x - f.x) / fd, z: (foe.z - f.z) / fd }; dist = clamp(fd, c.minDist, c.maxDist); }
      let tx = f.x + d.x * dist, tz = f.z + d.z * dist; const r = Math.hypot(tx, tz), lim = R - 1.5; if (r > lim) { tx *= lim / r; tz *= lim / r; }
      const ty = floorTop(m, tx, tz), sx = f.x + d.x * 1.2, sz = f.z + d.z * 1.2, sy = f.y + 3.2, T = c.flight;
      const vy = (ty - sy) / T + c.gravity * (T + 1) / 2;
      const ex = Object.assign({}, c.hit, { onExpire: false });
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x: sx, y: sy, z: sz, vx: (tx - sx) / T, vz: (tz - sz) / T, vy, gravity: c.gravity, yaw: Math.atan2(d.x, d.z), life: T + 40, shape: { type: 'cylinder', radius: .05, yMin: -.05, yMax: .05 }, hit: null,
        bounds: { type: 'none' }, despawnOnHit: false, explode: ex, visual: { id: 'grey_truck', flight: T } });
      evAt(m, f, 'truck_warn', { x: tx, y: ty, z: tz, radius: c.hit.radius, frames: T });
      sayId(m, f, 'r2', 'rage');
    }
  });

  module_ult(LR, sim, { defOf, ult, clamp, ri, floorAt, floorTop, phaseOf, evAt, foesOf, ultEnts, say, sayId, FOODS });

  /* ---------------- AI profile: a patient defender (counter-puncher, hose and milk) ---------------- */
  LR.aiProfiles.register('grey', Object.freeze(Object.assign({}, LR.aiProfiles.get('default'), {
    meleeRange: 2.5, closeSlow: 1.3, heavyW: .16, comboW: .62, grabW: .05, backoffW: .12, dodgeAwayW: .1, heavyHold: [2, 5],
    keep: 0, shoot: [3, 9], shootProb: .0, tapChance: .3, decideCd: [10, 26],
    airAttackProb: .12, jumpProb: .01, hopUpProb: .06, hopUpHeight: 1.3,
    splashRange: 0, splashProb: 0, rangedMin: 2.2, rangedMax: 7, rangedProb: .035,
    specialProb: .02, specialWhen: (f, d) => (f.p && f.p.rage) ? d < 4.8 : (d < 9 && f.p && (f.p.irr || 0) >= 45),
    special2Prob: .02, special2When: (f, d) => (f.p && f.p.rage) ? (d > 4 && d < 10) : (d > 2.5 && d < 7),
    ultRange: 12, ultProb: .08, decoyFool: 0
  })));

  /* ======================= F: Misophonia (kept in a second function so the file reads top-down) ======================= */
  function module_ult(LR, sim, H) {
    const { defOf, ult, clamp, ri, floorAt, floorTop, phaseOf, evAt, foesOf, ultEnts, say, sayId, FOODS } = H;

    function cleanNpcs(m, f) { for (const e of ultEnts(m, f)) e.life = 1; }
    /* the rage form: swap the definition, grow the collision body, validate the fit (inside the rim, never inside a platform slab, a clear spot) */
    function enterForm(m, f, c) {
      const F = sim.formDef(f.character, 'rage'), B = F.body, p = f.p;
      f.form = 'rage'; f.bodyR = B.radius;
      const R = m.arena.radius, lim = R - .6 - B.radius, r = Math.hypot(f.x, f.z);
      let moved = false;
      if (r > lim) { f.x *= lim / r; f.z *= lim / r; moved = true; }
      for (const q of m.arena.platforms) if (Math.abs(f.x - q.x) < q.hw && Math.abs(f.z - q.z) < q.hd && f.y >= q.top - .6 && f.y < q.top) { f.y = q.top; moved = true; }
      const fl = sim.floorBelow(m, { x: f.x, y: f.y + .02, z: f.z }); if (fl > -Infinity && f.y < fl) { f.y = fl; moved = true; }
      evAt(m, f, 'form_fit', { form: 'rage', radius: B.radius, height: B.height, scale: B.scale, moved });
      p.rage = true; p.irr = defOf(f).passive.irr.max; p.truckUsed = false; p.counterCd = 0; p.counterT = 0; p.guard = null; p.jetLock = 0; p.leapAir = false;
      for (const k of ['ranged', 'special', 'special2', 'splash']) f.cd[k] = 0;
      f.dodgeCd = 0; f.comboIdx = 0; f.comboWindow = 0;
    }
    function leaveForm(m, f) { f.form = null; f.bodyR = 0; f.p.rage = false; f.p.leapAir = false; f.p.guard = null; for (const k of ['ranged', 'special', 'special2', 'splash']) f.cd[k] = 0; }

    LR.abilities.register('misophonia', {
      slots: ['ultimate'],
      canStart(m, f) { return !m.emitters.some(e => e.owner === f.id && e.ability === 'misophonia') && !ultEnts(m, f).length && !f.p.rage; },
      start(m, f) {
        const c = ult(f), C = c.cutscene;
        m.cutscene = { owner: f.id, t: 0, frames: C.frames };
        f.hitCount = {}; f.p.npcN = 0;
        sim.emit(m, { type: 'cutscene_start', owner: f.id, character: f.character });
      },
      cutsceneTick(m, f, c, t) {
        const C = c.cutscene, p = f.p, ev = (type, extra) => sim.emit(m, Object.assign({ type, id: f.id, owner: f.id, x: f.x, y: f.y, z: f.z }, extra || {}));
        if (t === 1) ev('grey_still');
        if (t === C.fadeAt) { ev('ult_duck'); ev('grey_battle_fade'); }                                            // the battlefield music fades
        /* 6-8 cosmetic NPCs, one by one, right beside his ears (they never touch gameplay) */
        if (t >= C.npcsAt && (t - C.npcsAt) % C.npcEvery === 0 && p.npcN < C.npcCount) {
          const i = p.npcN++, side = i % 2 ? 1 : -1, ring = i < 2 ? .85 : 1.35 + (i % 3) * .28, ang = f.ang + side * (i < 2 ? Math.PI / 2 : (.7 + .3 * ((i >> 1) % 3))) + (i >= 2 ? side * .15 * i : 0);
          const x = f.x + Math.sin(ang) * ring, z = f.z + Math.cos(ang) * ring, y = floorAt(m, x, f.y, z), food = FOODS[i % FOODS.length];
          const e = sim.spawnEntity(m, { type: 'linear', owner: f.id, x, y, z, vx: 0, vz: 0, yaw: Math.atan2(f.x - x, f.z - z), life: C.frames + 400, shape: null, hit: null, bounds: { type: 'none' }, despawnOnHit: false, visual: { id: 'grey_npc', i, food, flee: false, ang } });
          e.ultOf = f.id;
          ev('npc_in', { i, food, nx: x, nz: z });
        }
        if (t >= C.npcsAt && t < C.silenceAt && (t - C.npcsAt) % 6 === 0) ev('chew_tick', { level: t < C.line1At ? 1 : t < C.loudAt ? 2 : 3, n: p.npcN });   // the chewing bed (audio and visuals follow these; the event IS the warning-safe cue for the reduced-chewing option)
        if (t === C.npcsAt) ev('chew_level', { level: 1 });
        if (t === C.line1At) { sim.emit(m, { type: 'ult_line', id: 'grey_stop', text: c.line }); ev('chew_level', { level: 2 }); }
        if (t === C.twitchAt) ev('grey_twitch');
        if (t === C.clenchAt) { ev('grey_clench'); p.irr = defOf(f).passive.irr.max; ev('irr_set', { irr: p.irr }); }
        if (t === C.loudAt) { ev('chew_loud'); ev('chew_level', { level: 3 }); }
        if (t === C.lightsFrom) ev('ult_lights');
        if (t === C.line2At) sim.emit(m, { type: 'ult_line', id: 'grey_serious', text: 'Seriously.' });
        if (t === C.silenceAt) { ev('chew_silence'); ev('chew_level', { level: 0 }); ev('ult_duck'); }              // silence...
        if (t === C.transformAt) { ev('grey_scream'); ev('grey_transform_start', { frames: 18 }); sim.emit(m, { type: 'ult_music', on: true, beat: c.music.beat, bpm: c.music.bpm, owner: f.id }); }   // ...then metal
        if (t >= c.music.startAt && (t - c.music.startAt) % c.music.beat === 0) sim.emit(m, { type: 'ult_beat', owner: f.id, i: Math.round((t - c.music.startAt) / c.music.beat), cut: true });
      },
      /* he is enormous, under full control; the emitter runs the phases and the finale */
      cutsceneEnd(m, f, c) {
        const p = f.p;
        if (!f.ultActive || !sim.alive(f)) { cleanNpcs(m, f); sim.emit(m, { type: 'ult_music', on: false, owner: f.id, ko: true }); sim.emit(m, { type: 'cutscene_end', owner: f.id }); return; }      // knocked out during the cutscene: nothing to transform
        const fl = sim.floorBelow(m, f);
        if (fl > -Infinity) { f.y = fl; f.ground = true; f.vy = 0; }
        f.vx = f.vz = f.kx = f.kz = 0;
        sim.enter(m, f, 'neutral', null, true); f.ult = 0; f.inv = 0;
        p.ultOn = true; p.finDone = false; p.quiet = 0;
        enterForm(m, f, c);
        const S = c.rage.shock;
        evAt(m, f, 'grey_transform', { radius: S.radius });
        sim.emit(m, { type: 'shake', amount: S.shake.amount, scope: 'global', ids: [f.id] });
        sim.areaHit(m, f, f.x, f.y + 1, f.z, S, { x: Math.sin(f.ang), z: Math.cos(f.ang) });                     // the expanding shockwave
        for (const e of ultEnts(m, f)) {                                                                          // the NPCs scatter
          const dx = e.x - f.x, dz = e.z - f.z, L = Math.hypot(dx, dz) || 1;
          e.vx = dx / L * .3; e.vz = dz / L * .3; e.vy = .14; e.gravity = .012; e.life = c.rage.flee; if (e.visual) e.visual.flee = true;
        }
        m.emitters.push({ id: m.nextId++, ability: 'misophonia', owner: f.id, t: 0, ph: -1, nextVocal: ri(m, c.rage.vocal.every[0], c.rage.vocal.every[1]), after: 0, fin: false, said: false });
        sim.emit(m, { type: 'ult_arena', id: f.id, on: true });
        sim.emit(m, { type: 'cutscene_end', owner: f.id });
      },
      tickEmitter(m, em) {
        const f = m.fighters[em.owner]; m.ultCtx = em.owner;
        const done = tickRage(m, f, em);
        m.ultCtx = null; return done;
      },
      /* the Final Straw -> a warned, controlled leap onto the marked spot */
      tickState(m, f, c) {
        const F = c.finale, p = f.p, u = F.total - f.ult, R = m.arena.radius;
        f.vx = f.vz = 0;
        if (u === F.warnAt) {
          const [foe] = sim.nearest(m, f), lim = R - 2.4; let tx = foe ? foe.x : -f.x * .5, tz = foe ? foe.z : -f.z * .5; const r = Math.hypot(tx, tz); if (r > lim) { tx *= lim / r; tz *= lim / r; }
          p.tx = tx; p.tz = tz; p.ty = floorTop(m, tx, tz); p.sx = f.x; p.sz = f.z; p.sy = f.y;
          evAt(m, f, 'grey_target', { x: tx, y: p.ty, z: tz, radius: F.radius, frames: F.total - F.warnAt });
          evAt(m, f, 'ult_finale');                                                                                // the metal breakdown cue
        }
        if (u === F.glowAt) evAt(m, f, 'grey_glow');
        if (u === F.leapAt) evAt(m, f, 'grey_leap_up', { frames: F.total - F.leapAt });
        if (u >= F.leapAt && p.tx != null) {
          const L = F.total - F.leapAt, s = clamp((u - F.leapAt) / L, 0, 1), e = s * s * (3 - 2 * s), ex = 1 / (1 + F.hang / 12);
          f.x = p.sx + (p.tx - p.sx) * e; f.z = p.sz + (p.tz - p.sz) * e;
          f.y = p.sy + (p.ty - p.sy) * e + F.peak * Math.pow(Math.sin(Math.PI * s), ex);
          if ((u - F.leapAt) % 6 === 0) evAt(m, f, 'grey_fall', { k: s });
        }
      },
      finish(m, f, c) {
        const F = c.finale, p = f.p; if (p.tx == null) { p.tx = f.x; p.tz = f.z; p.ty = f.y; }
        f.x = p.tx; f.z = p.tz; f.y = p.ty; f.vy = 0; f.ground = true; f.vx = f.vz = f.kx = f.kz = 0;
        const H2 = { radius: F.radius, vertical: F.vertical, damage: F.damage, knockback: F.knockback, lift: F.lift, stun: F.stun, strength: 'ultimate', fx: 'grey_slam_final', hitstop: 7,
          shield: { damage: F.damage * 2.4, push: .08, breakStun: 90, meterGain: 0 }, shake: { amount: .9, scope: 'involved', onShield: true } };
        evAt(m, f, 'grey_impact', { x: p.tx, y: p.ty, z: p.tz, radius: F.radius });
        sim.emit(m, { type: 'shake', amount: F.shake, scope: 'global', ids: [f.id] });
        sim.areaHit(m, f, p.tx, p.ty + .5, p.tz, H2, { x: 0, z: 1 });                                            // The Last Crunch
        cleanNpcs(m, f);
        leaveForm(m, f);                                                                                          // he shrinks back: the normal kit, size and stats return
        p.irr = F.endIrr; p.quiet = 0; p.finDone = true; p.celT = 120; p.combatT = 0; p.tx = null;
        evAt(m, f, 'grey_shrink', { frames: F.shrink });
        sim.emit(m, { type: 'ult_restore', id: f.id });
      },
      onOwnerKO(m, f) {
        cleanNpcs(m, f);
        sim.emit(m, { type: 'ult_music', on: false, owner: f.id, ko: true });
        sim.emit(m, { type: 'ult_restore', id: f.id, ko: true });
      }
    });

    /* one frame of the transformed state. Returns true when the whole ultimate is over. */
    function tickRage(m, f, em) {
      const c = ult(f), Rg = c.rage, F = c.finale, p = f.p;
      if (!sim.alive(f) || !f.ultActive) { cleanNpcs(m, f); p.ultOn = false; p.rage = false; if (f.form) leaveForm(m, f); return true; }
      em.t++; const t = em.t, total = Rg.frames + F.total;
      /* ---- after the slam: milk, "I'm tired.", the music out, then done ---- */
      if (p.finDone) {
        em.after++;
        if (em.after === F.after.milkAt) evAt(m, f, 'grey_after_milk');
        if (em.after === F.after.musicOutAt) sim.emit(m, { type: 'ult_music', on: false, owner: f.id });
        if (em.after === F.after.lineAt) { sayId(m, f, 'tired', 'ult'); evAt(m, f, 'sock_look'); }
        if (em.after >= F.after.done) { p.ultOn = false; return true; }
        return false;
      }
      p.xfPct = Math.max(0, Math.round(100 * (1 - t / total))); p.quiet = 0;
      if (t % c.music.beat === 0) sim.emit(m, { type: 'ult_beat', owner: f.id, i: Math.round((t + c.cutscene.frames - c.music.startAt) / c.music.beat) });
      if (t <= Rg.frames) {
        const ph = phaseOf(Rg.phases, t);
        if (ph !== p.ph) { p.ph = ph; sim.emit(m, { type: 'ult_phase', id: f.id, ph: ph + 1, x: f.x, y: f.y, z: f.z }); }
        if (t >= em.nextVocal && f.state !== 'hitstun') { say(m, f, 'rage', true); em.nextVocal = t + ri(m, Rg.vocal.every[0], Rg.vocal.every[1]); }
        if (t === Rg.frames && f.state !== 'ult') {                                                                // the Final Straw: one more crunch
          sim.emit(m, { type: 'ult_phase', id: f.id, ph: 3, x: f.x, y: f.y, z: f.z });
          const ang = f.ang + 2.2, x = f.x + Math.sin(ang) * 3.4, z = f.z + Math.cos(ang) * 3.4, y = floorAt(m, x, f.y, z);
          const e = sim.spawnEntity(m, { type: 'linear', owner: f.id, x, y, z, vx: 0, vz: 0, yaw: Math.atan2(f.x - x, f.z - z), life: F.total + 4, shape: null, hit: null, bounds: { type: 'none' }, despawnOnHit: false, visual: { id: 'grey_npc', i: 9, food: 'chips', straw: true, flee: false, ang } });
          e.ultOf = f.id;
          evAt(m, f, 'grey_straw', { x, z });
          sim.enter(m, f, 'ult', null, true); f.ult = F.total; f.inv = 0; f.vx = f.vz = f.kx = f.kz = 0;
          p.ph = 2;
        }
      }
      if (f.state === 'ult') { const u = F.total - f.ult; if (u === F.pauseAt && !em.paused) { em.paused = true; sim.emit(m, { type: 'ult_pause', owner: f.id, id: f.id }); } }
      return false;
    }
  }
})();
