/* ==== characters/white_llama/abilities.js — White Llama's abilities (PURE) ====
   Plain data manipulation only (entities / emitters / cutscene): no meshes, no DOM, no Math.random (seeded m.rng).
     questionable_hygiene  passive: TABLE RAGE (levels, gains, decay), the hygiene Disgust build-up, idle gestures, the voice, Don't-Touch-Me bookkeeping
     table_smasher         hold LMB: the table breaking (rage gain, empowered cost, and — in the ultimate — smashing summoned furniture)
     triple_ipa            G   chug: +25 Table Rage, a knockback-resistance buff, throws the empty can
     finger_flick          Q   a dodgeable glob; a hit applies Disgusted (non-stacking, see sim.applyDisgust)
     furniture_throw       V   a random piece of furniture (six kinds, six trajectories); empowered at 75+ Rage
     table_tackle          E   a charge behind a table; once per airtime in the air (recovery); open if it misses
     dont_touch_me         shield tap: a counter window that grabs and throws the attacker; otherwise a shrug
     ipa_meltdown          F   ultimate: chug, crush, smash; ~7.5 s of FULL CONTROL while furniture rains in; the warned Hand of Filth
   Flatulence is exclusive to Green and corn-vomiting to Red: neither appears here. NO randomised inputs: random rolls choose WHICH furniture / WHERE it
   lands / WHAT he says, never whether his controls respond. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, U = LR.util;
  const defOf = f => LR.characters.get(f.character);
  const clamp = U.clamp;
  const ri = (m, a, b) => a + Math.floor(m.rng() * (b - a + 1));
  const floorAt = (m, x, y, z) => { const v = sim.floorBelow(m, { x, y: y + 1.6, z }); return v === -Infinity ? 0 : v; };
  const foesOf = (m, f) => sim.foesOf(m, f);
  const levelOf = (P, r) => { let l = 0; for (let i = 0; i < P.levels.length; i++) if (r >= P.levels[i].at) l = i; return l; };
  const phaseOf = (ph, t) => { let i = 0; for (let k = 0; k < ph.length; k++) if (t >= ph[k]) i = k; return i; };
  const ult = f => defOf(f).ultimate.meltdown;
  const furnOf = (m, f) => m.entities.filter(e => e.owner === f.id && e.visual && e.visual.id === 'white_furn');

  /* ---------------- voice lines (never the same twice in a row, shared cooldown) ---------------- */
  function say(m, f, group, force) {
    const P = defOf(f).passive, p = f.p, V = P.voice, hi = group === 'rage';
    if (!force && (hi ? p.rageCd > 0 : p.lineCd > 0)) return false;
    const ids = V.groups[group]; if (!ids || !ids.length) return false;
    let id = ids[ri(m, 0, ids.length - 1)];
    if (id === p.lastLine) { if (ids.length > 1) id = ids[(ids.indexOf(id) + 1) % ids.length]; else if (!force) return false; }
    p.lastLine = id; if (hi) p.rageCd = ri(m, V.rageCd[0], V.rageCd[1]); else p.lineCd = ri(m, V.cd[0], V.cd[1]);
    sim.emit(m, { type: 'white_line', id: f.id, line: id, text: V.lines[id], group, x: f.x, y: f.y, z: f.z });
    return true;
  }
  const sayId = (m, f, id, group) => sim.emit(m, { type: 'white_line', id: f.id, line: id, text: defOf(f).passive.voice.lines[id], group: group || 'ult', x: f.x, y: f.y, z: f.z });
  function addRage(m, f, amount) {
    const R = defOf(f).passive.rage, p = f.p, before = p.rage || 0;
    p.rage = clamp(before + amount, 0, R.max); if (amount > 0) p.quiet = 0; return p.rage - before;
  }
  const empowered = (f) => { const R = defOf(f).passive.rage; return (f.p.rage || 0) >= R.empowerAt; };

  /* ---------------- passive: Questionable Hygiene (+ Table Rage) ---------------- */
  LR.abilities.register('questionable_hygiene', {
    slots: ['passive'],
    addRage, say, levelOf,
    tick(m, f, c) {
      const p = f.p, R = c.rage, B = defOf(f).special, H = c.hygiene;
      if (p.near == null) {
        p.rage = p.rage == null ? R.start : p.rage; p.lvl = 0; p.lineCd = 180; p.rageCd = 300; p.lastLine = ''; p.drinkT = 0; p.counterT = 0; p.counterCd = 0; p.quiet = 0;
        p.gest = null; p.gestT = 0; p.gestAt = ri(m, c.celebrate.idleAfter[0], c.celebrate.idleAfter[1]); p.celT = 0; p.near = {}; p.hygCd = {}; p.ultOn = false; p.ultPh = 0;
        p.smashEmp = false; p.tackEmp = false; p.lastPiece = ''; p.inspectT = 0; p.maxShake = 0;
      }
      for (const k of ['lineCd', 'rageCd', 'drinkT', 'counterCd', 'celT', 'inspectT']) if (p[k] > 0) p[k]--;
      p.quiet++;
      if (p.quiet > R.decay.after && !p.ultOn && p.rage > 0) p.rage = Math.max(0, p.rage - R.decay.perSecond / 60);       // a slow cool-off when nothing is happening
      const lvl = levelOf(c, p.rage);
      if (lvl !== p.lvl) {
        sim.emit(m, { type: 'rage_level', id: f.id, level: lvl, name: c.levels[lvl].name, up: lvl > p.lvl, x: f.x, y: f.y, z: f.z });
        if (lvl === 3 && p.lvl < 3 && p.rage >= R.max) sim.emit(m, { type: 'rage_full', id: f.id });
        p.lvl = lvl;
      }
      const L = c.levels[lvl], UB = p.ultOn ? ult(f).buff : null;
      f.mod.dmg = L.dmg + (UB ? UB.dmg : 0); f.mod.atk = 0; f.mod.speed = 0;                                                          // Rage never touches movement or attack speed
      f.mod.res = L.res + (p.drinkT > 0 ? B.res : 0) + (UB ? UB.res : 0);
      /* Don't Touch Me: a window that expires unused is a shrug */
      if (p.counterT > 0) { p.counterT--; if (p.counterT === 0 && f.state === 'attack' && f.act && f.act.move.id === 'dont_touch_me') sim.emit(m, { type: 'dtm_fizzle', id: f.id, x: f.x, y: f.y, z: f.z }); }
      const a = f.state === 'attack' && f.act, mv = a && a.move;
      if (mv && mv.id === 'table_smasher' && a.t === 1) {
        p.smashEmp = empowered(f); sim.emit(m, { type: 'table_summon', id: f.id, frames: mv.windup, emp: p.smashEmp, rage: p.rage, x: f.x + Math.sin(f.atkAng) * 1.7, y: f.y, z: f.z + Math.cos(f.atkAng) * 1.7, dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) });
        if (p.rage >= 60) say(m, f, 'rage', true); else say(m, f, 'heavy');
      }
      if (mv && mv.id === 'table_tackle' && a.t === 1) { sim.emit(m, { type: 'tackle_start', id: f.id, air: !f.ground, emp: p.tackEmp, x: f.x, y: f.y, z: f.z, dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) }); }
      if (mv && mv.id === 'table_tackle' && a.t > mv.windup && a.t <= mv.windup + mv.active && a.t % 3 === 0) sim.emit(m, { type: 'tackle_dust', id: f.id, x: f.x, y: f.y, z: f.z, dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) });
      /* Questionable Hygiene: cartoon dirt and flies, and a slow Disgust build-up on opponents who stay very close (never immobilising, never damaging) */
      if (f.state !== 'dead') {
        if (m.frame % H.puffEvery === 0) sim.emit(m, { type: 'dirt_puff', id: f.id, x: f.x, y: f.y, z: f.z });
        if (m.frame % H.flyEvery === 0) sim.emit(m, { type: 'fly_swarm', id: f.id, x: f.x, y: f.y + 1, z: f.z });
        for (const o of foesOf(m, f)) {
          const d = Math.hypot(o.x - f.x, o.z - f.z), close = d < H.radius && Math.abs(o.y - f.y) < H.vertical;
          p.near[o.id] = clamp((p.near[o.id] || 0) + (close ? 1 : -2), 0, H.frames + 5);
          if (p.hygCd[o.id] > 0) p.hygCd[o.id]--;
          if (p.near[o.id] >= H.frames && !(p.hygCd[o.id] > 0)) {
            p.near[o.id] = 0; p.hygCd[o.id] = H.cooldown;
            if (sim.applyDisgust(m, o, H.disgust)) sim.emit(m, { type: 'hyg_disgust', id: f.id, target: o.id, x: o.x, y: o.y + 1, z: o.z });
          }
        }
      }
      tickGesture(m, f, c);
      if (p.rage >= c.voice.rageFrom && !p.ultOn && p.rageCd <= 0 && (f.state === 'attack' || f.idleT > 40)) say(m, f, 'rage');
    },
    /* Table Smasher / Table Tackle: empowered versions hit harder */
    beforeHit(m, f, tgt, h) {
      const P = defOf(f).passive, p = f.p;
      if (h.fx === 'table_smash' && p.smashEmp) return Object.assign({}, h, { damage: h.damage * (1 + P.smash.empowerDmg), knockback: { base: h.knockback.base * (1 + P.smash.empowerKb), scale: h.knockback.scale * (1 + P.smash.empowerKb) } });
      if (h.fx === 'tackle' && p.tackEmp) return Object.assign({}, h, { damage: h.damage * (1 + defOf(f).splash.empowerDmg) });
      return h;
    },
    /* an INCOMING hit: Don't Touch Me catches a melee attacker in the window */
    beforeTaken(m, f, att, h) {
      const p = f.p; if (!p || p.rage == null || h.grab) return;
      const C = defOf(f).shield.tapMove;
      if (p.counterT > 0 && f.state === 'attack' && f.act && f.act.move.id === 'dont_touch_me' && att && att !== f && h.melee !== false && Math.hypot(att.x - f.x, att.z - f.z) <= C.range) { dontTouch(m, f, att); return false; }
    },
    onDealt(m, f, tgt, h) {
      const P = defOf(f).passive, R = P.rage, p = f.p, fx = h.fx || '', U_ = defOf(f).ultimate.meltdown;
      if (h.strength === 'heavy' && fx !== 'furn_wave') { addRage(m, f, R.gain.heavy); }
      if (fx === 'white_3') { addRage(m, f, R.gain.finisher); say(m, f, 'combo'); sim.emit(m, { type: 'combo_end', id: f.id, x: f.x, y: f.y, z: f.z }); }
      if (fx === 'flick') { const dg = defOf(f).ranged.disgust; if (sim.applyDisgust(m, tgt, dg)) sim.emit(m, { type: 'flick_hit', id: f.id, target: tgt.id, x: tgt.x, y: tgt.y + 1, z: tgt.z }); else sim.emit(m, { type: 'flick_hit', id: f.id, target: tgt.id, x: tgt.x, y: tgt.y + 1, z: tgt.z, nodebuff: true }); }
      if (p.ultPh === 3 && (fx === 'white_2' || fx === 'white_3' || fx === 'table_smash' || fx === 'tackle')) {          // Poopy Finger Overload: melee hits ripple outward (capped, so it never stun-locks)
        sim.emit(m, { type: 'overload_wave', id: f.id, x: tgt.x, y: tgt.y, z: tgt.z, radius: U_.overload.radius });
        const dx = tgt.x - f.x, dz = tgt.z - f.z, d = Math.hypot(dx, dz) || 1;
        sim.areaHit(m, f, tgt.x, tgt.y + 1, tgt.z, U_.overload, { x: dx / d, z: dz / d });
      }
    },
    onEvent(m, f, ev, c) {
      const p = f.p; if (p.rage == null) return;
      if (ev.type === 'hit' && ev.target === f.id && ev.attacker !== f.id) { addRage(m, f, c.rage.gain.hurtBase + (ev.damage || 0) * c.rage.gain.hurtDmg); if (!p.ultOn && m.rng() < .18) say(m, f, 'hurt'); }
      else if (ev.type === 'shield_hit' && ev.target === f.id && !ev.broke && (ev.strength === 'heavy' || ev.strength === 'finisher' || ev.strength === 'slam' || ev.strength === 'throw' || ev.strength === 'ultimate' || ev.strength === 'splash')) addRage(m, f, c.rage.gain.block);
      else if (ev.type === 'ko' && ev.by === f.id && ev.id !== f.id) { say(m, f, 'ko', true); p.celT = 60; }
    }
  });

  /* idle gestures (cosmetic; the renderer reads f.p.gest): drink / inspect fingers / wipe hands at low Rage; fists and looking for something to smash at high Rage */
  function tickGesture(m, f, c) {
    const p = f.p, G = c.celebrate;
    if (p.gestT > 0) { p.gestT--; if (f.state !== 'neutral' || !f.ground || f.idleT < 2) { p.gestT = 0; p.gest = null; } else if (p.gestT === 0) p.gest = null; }
    else if (f.state === 'neutral' && f.ground && f.idleT >= p.gestAt && f.tauntT <= 0 && !p.ultOn) {
      const K = [['drink', 'fingers', 'wipe'], ['fingers', 'wipe', 'drink'], ['fists', 'fingers', 'look'], ['fists', 'look']][p.lvl || 0], kind = K[ri(m, 0, K.length - 1)];
      p.gest = kind; p.gestT = ri(m, G.idleFrames[0], G.idleFrames[1]); p.gestAt = ri(m, G.idleAfter[0], G.idleAfter[1]); f.idleT = 0;
      sim.emit(m, { type: 'white_gesture', id: f.id, kind, x: f.x, y: f.y, z: f.z });
      if (kind === 'drink') say(m, f, 'ipa'); else if (kind === 'fingers' || kind === 'wipe') say(m, f, 'idle'); else say(m, f, 'rage');
    }
  }

  /* ---------------- hold LMB: Table Smasher (the move's own sphere hit is the shockwave; this is the table breaking) ---------------- */
  function smashFurniture(m, f, em) {
    const U_ = ult(f), S = U_.smash, ph = Math.max(0, (f.p.ultPh || 1) - 1); let n = 0;
    for (const e of furnOf(m, f)) {
      if (e.life <= 2 || Math.hypot(e.x - f.x, e.z - f.z) > S.reach) continue;
      e.life = 1; n++;
      const dx = e.x - f.x, dz = e.z - f.z, d = Math.hypot(dx, dz) || 1;
      sim.emit(m, { type: 'furn_smash', id: f.id, kind: e.visual.kind, x: e.x, y: e.y, z: e.z, radius: S.radius[ph], ph });
      sim.areaHit(m, f, e.x, e.y + 1, e.z, Object.assign({}, S, { radius: S.radius[ph] }), { x: dx / d, z: dz / d });
    }
    return n;
  }
  LR.abilities.register('table_smasher', {
    slots: [],
    fire(m, f, a) {
      const p = f.p, P = defOf(f).passive, emp = p.smashEmp;
      if (emp && !p.ultOn) addRage(m, f, -P.rage.cost.smash);
      addRage(m, f, P.rage.gain.smash);
      sim.emit(m, { type: 'table_break', id: f.id, emp, rage: p.rage, x: f.x + Math.sin(f.atkAng) * 1.7, y: f.y, z: f.z + Math.cos(f.atkAng) * 1.7, dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) });
      if (emp) sim.emit(m, { type: 'rage_spend', id: f.id, cost: p.ultOn ? 0 : P.rage.cost.smash });
      let n = 0; if (p.ultOn) n = smashFurniture(m, f);
      if (n > 0 || m.rng() < .4) say(m, f, 'after');
    }
  });

  /* ---------------- G: Triple IPA ---------------- */
  LR.abilities.register('triple_ipa', {
    slots: ['special'],
    canStart(m, f) { return f.state === 'neutral' && f.ground; },
    start(m, f, c, n) {
      const mv = { id: 'triple_ipa', animation: c.animation, windup: c.windup, active: 0, recovery: c.recovery, hit: null, armorRank: c.armorRank, armorDmg: c.armorDmg, fire: { ability: 'triple_ipa', at: [c.fireAt] } };
      sim.beginMove(m, f, n, 'ipa', mv, { assist: 0 });
      sim.emit(m, { type: 'ipa_open', id: f.id, frames: c.windup, x: f.x, y: f.y, z: f.z });
    },
    fire(m, f) {
      const c = defOf(f).special, p = f.p, before = p.rage || 0;
      const gained = addRage(m, f, c.rage);
      p.drinkT = c.buffFrames;
      sim.emit(m, { type: 'ipa_drunk', id: f.id, from: before, to: p.rage, gained, x: f.x, y: f.y, z: f.z });
      const sx = Math.sin(f.atkAng), sz = Math.cos(f.atkAng), C = c.can;
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x: f.x + sx * .8, y: f.y + 1.4, z: f.z + sz * .8, vx: sx * C.speed, vz: sz * C.speed, vy: C.vy, gravity: C.gravity, yaw: f.atkAng, life: C.life,
        shape: { type: 'cylinder', radius: C.radius, yMin: -.5, yMax: 2 }, bounds: { type: 'radial', margin: 6 }, despawnOnHit: true, visual: { id: 'white_can' }, hit: sim.makeHit(C.hit, { fx: 'can', melee: false }) });
      if (m.rng() < c.inspectChance) { p.inspectT = 70; sim.emit(m, { type: 'can_inspect', id: f.id, x: f.x, y: f.y, z: f.z }); }
      say(m, f, 'ipa', true);
    }
  });

  /* ---------------- Q: Poopy Finger Flick ---------------- */
  LR.abilities.register('finger_flick', {
    slots: ['ranged'],
    canStart(m, f) { return f.state === 'neutral'; },
    start(m, f, c, n) {
      const mv = { id: 'finger_flick', animation: c.animation, windup: c.windup, active: 0, recovery: c.recovery, landingLag: 4, hit: null, fire: { ability: 'finger_flick', at: [c.fireAt] } };
      sim.beginMove(m, f, n, 'flick', mv, { assist: 0 });
      sim.emit(m, { type: 'flick_start', id: f.id, frames: c.windup, x: f.x, y: f.y, z: f.z });
    },
    fire(m, f) {
      const c = defOf(f).ranged, C = c.glob, sx = Math.sin(f.atkAng), sz = Math.cos(f.atkAng);
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x: f.x + sx * .9, y: f.y + 1.25, z: f.z + sz * .9, vx: sx * C.speed, vz: sz * C.speed, vy: C.vy, gravity: C.gravity, yaw: f.atkAng, life: C.life,
        shape: { type: 'cylinder', radius: C.radius, yMin: -.7, yMax: 1.6 }, bounds: { type: 'radial', margin: 6 }, despawnOnHit: true, visual: { id: 'white_glob', size: C.radius }, hit: sim.makeHit(C.hit, { fx: 'flick', melee: false }) });
      sim.emit(m, { type: 'flick_throw', id: f.id, x: f.x + sx * .9, y: f.y + 1.25, z: f.z + sz * .9, dx: sx, dz: sz });
      say(m, f, 'flick');
    }
  });

  /* ---------------- V: Furniture Throw ---------------- */
  LR.abilities.register('furniture_throw', {
    slots: ['special2'],
    canStart(m, f) { return f.state === 'neutral' && f.ground; },
    detonated(m, e) { sim.emit(m, { type: 'furn_break', owner: e.owner, kind: e.visual.kind, emp: !!e.visual.big, x: e.x, y: e.y, z: e.z, vx: e.vx, vz: e.vz }); },
    start(m, f, c, n) {
      const kinds = Object.keys(c.pieces); let kind = kinds[ri(m, 0, kinds.length - 1)];
      if (kind === f.p.lastPiece) kind = kinds[(kinds.indexOf(kind) + 1 + ri(m, 0, kinds.length - 2)) % kinds.length];
      f.p.lastPiece = kind; f.p.throwKind = kind; f.p.throwEmp = empowered(f);
      const mv = { id: 'furniture_throw', animation: c.animation, windup: c.windup, active: 0, recovery: c.recovery, landingLag: 4, hit: null, fire: { ability: 'furniture_throw', at: [c.fireAt] } };
      sim.beginMove(m, f, n, 'throw', mv, { assist: 0 });
      sim.emit(m, { type: 'furn_summon', id: f.id, kind, emp: f.p.throwEmp, frames: c.windup, x: f.x, y: f.y, z: f.z });
    },
    fire(m, f) {
      const c = defOf(f).special2, p = f.p, T = c.pieces[p.throwKind || 'chair'], emp = p.throwEmp, P = defOf(f).passive;
      if (emp && !p.ultOn) addRage(m, f, -P.rage.cost.throw);
      const sx = Math.sin(f.atkAng), sz = Math.cos(f.atkAng), B = c.boom;
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x: f.x + sx * .9, y: f.y + 1.2, z: f.z + sz * .9, vx: sx * T.speed, vz: sz * T.speed, vy: T.vy, gravity: T.gravity, yaw: f.atkAng, life: 80,
        shape: { type: 'cylinder', radius: T.radius, yMin: -.8, yMax: 1.8 }, bounds: { type: 'radial', margin: 8 }, despawnOnHit: false,
        explode: { radius: T.boom * (emp ? 1.2 : 1), vertical: B.vertical, damage: T.damage * (emp ? 1 + c.empowerDmg : 1), knockback: B.knockback, lift: B.lift, stun: B.stun, strength: B.strength, fx: B.fx, hitstop: B.hitstop, shield: B.shield, shake: B.shake, after: 'furniture_throw' },
        visual: { id: 'white_furn', kind: p.throwKind, spin: T.spin, big: emp, thrown: true } });
      sim.emit(m, { type: 'furn_throw', id: f.id, kind: p.throwKind, emp, x: f.x + sx * .9, y: f.y + 1.2, z: f.z + sz * .9, dx: sx, dz: sz });
      if (emp) sim.emit(m, { type: 'rage_spend', id: f.id, cost: p.ultOn ? 0 : P.rage.cost.throw });
      say(m, f, 'heavy');
    }
  });

  /* ---------------- E: Table Tackle ---------------- */
  LR.abilities.register('table_tackle', {
    slots: ['splash'],
    canStart(m, f) { return f.state === 'neutral' && (f.ground || !f.airAbil); },                             // one air use per airtime (recovery)
    start(m, f, c, n) {
      const air = !f.ground, T = air ? c.air : c.ground;
      let intent = n, up = air && n.aim && n.aim.y != null ? clamp(n.aim.y, 0, 1) : 0;
      if (air) f.airAbil = true;
      if (Math.hypot(n.mx, n.mz) <= .2) {                                                                  // no stick: forward on the ground; toward home (and up) when recovering
        const r = Math.hypot(f.x, f.z);
        if (air && (r > m.arena.radius * .75 || f.y < -1)) { intent = Object.assign({}, n, { mx: -f.x / (r || 1), mz: -f.z / (r || 1) }); up = Math.max(up, .6); }
        else intent = Object.assign({}, n, { mx: Math.sin(f.ang), mz: Math.cos(f.ang) });
      } else if (air && (Math.hypot(f.x, f.z) > m.arena.radius * .9 || f.y < -2)) up = Math.max(up, .5);
      f.p.tackEmp = empowered(f);
      const total = T.windup + T.active;
      const mv = { id: 'table_tackle', animation: c.animation, windup: T.windup, active: T.active, recovery: T.recovery, landingLag: c.landingLag, advance: { speed: T.speed * (1 - .3 * up), frames: total },
        float: air ? { frames: total, vy: T.floatVy + up * T.up } : null, steer: c.steer, armorRank: c.armorRank, armorDmg: c.armorDmg, hit: Object.assign({}, c.hit), missRecovery: T.missRecovery, up, fire: { ability: 'table_tackle', at: [total] } };
      sim.beginMove(m, f, intent, 'tackle', mv, { assist: 0 });
      f.inv = Math.max(f.inv, c.inv || 0);
    },
    fire(m, f, a) {                                                                                         // the table breaks; a miss leaves him open
      const c = defOf(f).splash, p = f.p, T = f.ground ? c.ground : c.air;
      if (p.tackEmp && !p.ultOn) addRage(m, f, -defOf(f).passive.rage.cost.tackle);
      sim.emit(m, { type: 'tackle_break', id: f.id, hit: !!(a && a.connected), emp: p.tackEmp, x: f.x + Math.sin(f.atkAng) * 1.2, y: f.y + .6, z: f.z + Math.cos(f.atkAng) * 1.2, dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) });
      if (a && !a.connected) a.total += T.missRecovery;
      if (p.tackEmp) sim.emit(m, { type: 'rage_spend', id: f.id, cost: p.ultOn ? 0 : defOf(f).passive.rage.cost.tackle });
    }
  });

  /* ---------------- shield tap: Don't Touch Me ---------------- */
  function dontTouch(m, f, att) {
    const C = defOf(f).shield.tapMove, p = f.p;
    p.counterT = 0; f.inv = Math.max(f.inv, C.guard);
    sim.emit(m, { type: 'dtm_catch', id: f.id, attacker: att.id, x: f.x, y: f.y + .8, z: f.z });
    sim.enter(m, f, 'neutral', null, true); f.comboIdx = 0; f.comboWindow = 0;
    const dx = att.x - f.x, dz = att.z - f.z, d = Math.hypot(dx, dz), dir = d > .05 ? { x: dx / d, z: dz / d } : { x: Math.sin(f.ang), z: Math.cos(f.ang) };
    sim.resolveHit(m, f, att, sim.makeHit(C.hit, { dir, melee: true, grab: false, hitstop: 5 }));
    if (sim.applyDisgust(m, att, C.disgust)) sim.emit(m, { type: 'hyg_disgust', id: f.id, target: att.id, x: att.x, y: att.y + 1, z: att.z });
    addRage(m, f, defOf(f).passive.rage.gain.block);
    say(m, f, 'counter', true);
  }
  LR.abilities.register('dont_touch_me', {
    slots: [],
    onTap(m, f, C, n) {
      const p = f.p;
      if (p.counterCd == null || p.counterCd > 0 || f.state !== 'neutral' || !f.ground) return;
      p.counterCd = C.cooldown; p.counterT = C.window;
      const mv = { id: 'dont_touch_me', animation: 'dtm', windup: C.window, active: 0, recovery: C.fizzleRecovery, hit: null };
      sim.beginMove(m, f, n, 'counter', mv, { assist: 0 });
      sim.emit(m, { type: 'dtm_start', id: f.id, frames: C.window, x: f.x, y: f.y, z: f.z });
    }
  });

  /* ======================= F: The Triple IPA Meltdown ======================= */
  function spawnFurniture(m, f, em, n) {
    const F = ult(f).furniture, R = m.arena.radius;
    for (let i = 0; i < n; i++) {
      if (furnOf(m, f).length >= F.max) break;
      const kind = F.kinds[ri(m, 0, F.kinds.length - 1)], a = m.rng() * Math.PI * 2, d = F.ring[0] + m.rng() * (F.ring[1] - F.ring[0]);
      let x = f.x + Math.sin(a) * d, z = f.z + Math.cos(a) * d; const r = Math.hypot(x, z), lim = R - F.edge; if (r > lim) { x *= lim / r; z *= lim / r; }
      const y = floorAt(m, x, f.y, z);
      const e = sim.spawnEntity(m, { type: 'linear', owner: f.id, x, y, z, vx: 0, vz: 0, yaw: m.rng() * 6.28, life: F.life + F.drop, shape: null, bounds: { type: 'none' }, despawnOnHit: false, hit: null,
        visual: { id: 'white_furn', kind, drop: F.drop, fixed: true, born: m.frame } });
      em.born[e.id] = em.t;
      sim.emit(m, { type: 'furn_appear', id: f.id, kind, x, y, z, drop: F.drop });
    }
  }
  function cleanFurniture(m, f, quiet) { for (const e of furnOf(m, f)) { if (e.life > 2 && !quiet) sim.emit(m, { type: 'furn_fade', id: f.id, kind: e.visual.kind, x: e.x, y: e.y, z: e.z }); e.life = 1; } }

  LR.abilities.register('ipa_meltdown', {
    slots: ['ultimate'],
    canStart(m, f) { return !m.emitters.some(e => e.owner === f.id && e.ability === 'ipa_meltdown'); },
    start(m, f, c) {
      m.cutscene = { owner: f.id, t: 0, frames: c.cutscene.frames };
      f.hitCount = {};
      sim.emit(m, { type: 'cutscene_start', owner: f.id, character: f.character });
    },
    cutsceneTick(m, f, c, t) {
      const C = c.cutscene, ev = (type, extra) => sim.emit(m, Object.assign({ type, id: f.id, owner: f.id, x: f.x, y: f.y, z: f.z }, extra || {}));
      if (t === 1) sim.emit(m, { type: 'ult_line', id: 'ipa_meltdown', text: c.line });
      if (t === C.beerAt) ev('ipa_pull');
      if (t === C.chugEnd) ev('ipa_chug_end');
      if (t === C.crushAt) ev('ipa_crush');
      if (t === C.rageMaxAt) { f.p.rage = defOf(f).passive.rage.max; f.p.quiet = 0; ev('rage_max'); }
      if (t === C.tableAt) ev('ult_table', { dx: Math.sin(f.ang), dz: Math.cos(f.ang) });
      if (t === C.raiseAt) ev('ult_raise');
      if (t === C.smashAt) ev('ult_smash', { dx: Math.sin(f.ang), dz: Math.cos(f.ang) });
      if (t === C.lightsFrom) ev('ult_lights');
      if (t === C.typeStart) say(m, f, 'heavy', true);
    },
    /* the cutscene is over: he is back in control; the initial shockwave, then the emitter drives the furniture, the buffs and the finale */
    cutsceneEnd(m, f, c) {
      const fl = sim.floorBelow(m, f);
      if (fl > -Infinity) { f.y = fl; f.ground = true; f.vy = 0; }
      f.vx = f.vz = f.kx = f.kz = 0;
      sim.enter(m, f, 'neutral', null, true);
      f.ult = 0; f.inv = 0;
      const M_ = c.meltdown, p = f.p;
      p.ultOn = true; p.ultPh = 0; p.rage = defOf(f).passive.rage.max; p.quiet = 0;
      sim.emit(m, { type: 'ult_shock', owner: f.id, x: f.x, y: f.y, z: f.z, radius: M_.initial.radius });
      sim.emit(m, { type: 'shake', amount: .9, scope: 'global', ids: [f.id] });
      sim.areaHit(m, f, f.x, f.y + 1, f.z, M_.initial, { x: -Math.sin(f.ang), z: -Math.cos(f.ang) });
      const em = { id: m.nextId++, ability: 'ipa_meltdown', owner: f.id, t: 0, born: {}, fin: null, nextSpawn: M_.furniture.every[0] };
      m.emitters.push(em);
      spawnFurniture(m, f, em, M_.furniture.first);
      sayId(m, f, 'wheretable');
      sim.emit(m, { type: 'cutscene_end', owner: f.id });
    },
    tickEmitter(m, em) {
      m.ultCtx = em.owner;                                               // furniture it spawns is tagged as ultimate entities (sim/meter.js)
      const done = tick(m, em);
      m.ultCtx = null;
      return done;
    },
    onOwnerKO(m, f) { cleanFurniture(m, f, true); f.p.ultOn = false; sim.emit(m, { type: 'ipa_end', id: f.id, ko: true, x: f.x, y: f.y, z: f.z }); }
  });
  function tick(m, em) {
    const f = m.fighters[em.owner], c = defOf(f).ultimate, M_ = c.meltdown, p = f.p, F = M_.finale;
    if (!sim.alive(f) || !f.ultActive) { cleanFurniture(m, f, true); p.ultOn = false; return true; }
    em.t++; p.quiet = 0; p.rage = defOf(f).passive.rage.max;
    if (!em.fin) {
      const ph = phaseOf(M_.phases, em.t); if (p.ultPh !== ph + 1) { p.ultPh = ph + 1; sim.emit(m, { type: 'ult_phase', id: f.id, ph: ph + 1, x: f.x, y: f.y, z: f.z }); if (ph === 1) sayId(m, f, 'breakmore'); if (ph === 2) sayId(m, f, 'poopy'); }
      if (em.t >= em.nextSpawn && em.t < M_.control - 40) { spawnFurniture(m, f, em, 1 + (ph >= 2 ? 1 : 0)); em.nextSpawn = em.t + M_.furniture.every[ph]; }
      for (const e of furnOf(m, f)) if (e.life > 2 && em.t - (em.born[e.id] || 0) >= M_.furniture.life + M_.furniture.drop) { e.life = 1; sim.emit(m, { type: 'furn_fade', id: f.id, kind: e.visual.kind, x: e.x, y: e.y, z: e.z }); }
      if (em.t >= M_.control) {                                                 // the Hand of Filth: a reinforced table appears in front of him, with a clear warning
        cleanFurniture(m, f, false);
        const R = m.arena.radius - 1.5; let tx = f.x + Math.sin(f.ang) * F.dist, tz = f.z + Math.cos(f.ang) * F.dist; const r = Math.hypot(tx, tz); if (r > R) { tx *= R / r; tz *= R / r; }
        const ty = floorAt(m, tx, f.y, tz);
        em.fin = { t: 0, x: tx, y: ty, z: tz, boom: false };
        p.ultPh = 4;
        sim.emit(m, { type: 'hof_table', id: f.id, x: tx, y: ty, z: tz, frames: F.warn, radius: F.radius });
        if (f.state === 'neutral' && f.ground) {
          sim.beginMove(m, f, { mx: 0, mz: 0, aim: null }, 'hof', { id: 'hand_of_filth', animation: 'hof', windup: F.warn, active: 0, recovery: F.recovery, hit: null, armorRank: 4, armorDmg: .8 }, { assist: 0 });
          f.atkAng = Math.atan2(tx - f.x, tz - f.z);
        }
        sim.emit(m, { type: 'hof_warn', id: f.id, x: tx, y: ty, z: tz, radius: F.radius, frames: F.warn });
      }
      return false;
    }
    const fin = em.fin; fin.t++;
    if (fin.t === F.warn) {
      fin.boom = true;
      sim.emit(m, { type: 'hof_explosion', id: f.id, x: fin.x, y: fin.y, z: fin.z, radius: F.radius, expand: F.expand });
      sim.emit(m, { type: 'shake', amount: F.shake.amount, scope: 'global', ids: [f.id] });
      sim.areaHit(m, f, fin.x, fin.y + .5, fin.z, F, { x: Math.sin(f.ang), z: Math.cos(f.ang) });
      sayId(m, f, 'hadit', 'ult');
    }
    if (fin.t === F.warn + 14) sim.emit(m, { type: 'white_relief', id: f.id, x: f.x, y: f.y, z: f.z });                // examines his fingers, wipes them on his shirt, opens another beer
    if (fin.t >= F.warn + F.recovery) {
      p.ultOn = false; p.ultPh = 0; p.rage = F.endRage; p.quiet = 0; p.celT = F.celebrate; p.drinkT = 0;
      sim.emit(m, { type: 'ipa_end', id: f.id, x: f.x, y: f.y, z: f.z });
      sim.emit(m, { type: 'ipa_celebrate', id: f.id, x: f.x, y: f.y, z: f.z });
      return true;
    }
    return false;
  }

  /* ---------------- AI profile: close-range bruiser ---------------- */
  LR.aiProfiles.register('white', Object.freeze(Object.assign({}, LR.aiProfiles.get('default'), {
    meleeRange: 2.4, closeSlow: 1.3, heavyW: .3, comboW: .55, grabW: .05, backoffW: .03, dodgeAwayW: .07, heavyHold: [14, 26],
    keep: 0, shoot: [3, 9], shootProb: .0, tapChance: .5, decideCd: [10, 24],
    splashRange: 8, splashProb: .03, rangedMin: 3.5, rangedMax: 10, rangedProb: .04,
    specialProb: .03, specialWhen: f => (f.p && f.p.rage || 0) < 70,
    special2Prob: .035, special2When: (f, d) => d > 3 && d < 10,
    ultRange: 14, ultProb: .08
  })));
})();
