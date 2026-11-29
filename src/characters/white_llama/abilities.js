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
  const ult = f => defOf(f).ultimate.poop;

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
  /* STINKY: a stink stack on a foe (max stacks, refreshed duration); each stack is a small attack-power cut. Bounded: it never stacks past the cap,
     it fades on its own, and a foe who lost a life starts clean. */
  function addStink(m, f, o, n) {
    const S = LR.characters.get('white_llama').passive.stink; if (!o || o.stocks <= 0 || o.character === 'white_llama') return 0;
    const before = o.stinkN || 0; o.stinkN = Math.min(S.max, before + (n || 1)); o.stinkT = S.frames;
    o.disgustF = Math.max(o.disgustT > 0 ? o.disgustF : 0, S.atkPer * o.stinkN); o.disgustT = Math.max(o.disgustT || 0, S.frames); o.disgustImm = 0;
    sim.emit(m, { type: 'stink_stack', id: f.id, target: o.id, n: o.stinkN, max: S.max, x: o.x, y: o.y + 1.2, z: o.z });
    return o.stinkN - before;
  }
  sim.zoneHitHooks = sim.zoneHitHooks || {};
  sim.zoneHitHooks.white_stink = (m, f, o) => addStink(m, f, o, 1);

  /* ---------------- passive: Questionable Hygiene (+ Table Rage) ---------------- */
  LR.abilities.register('questionable_hygiene', {
    slots: ['passive'],
    addRage, say, levelOf,
    tick(m, f, c) {
      const p = f.p, R = c.rage, H = c.hygiene;
      if (p.near == null) {
        p.rage = p.rage == null ? R.start : p.rage; p.lvl = 0; p.lineCd = 180; p.rageCd = 300; p.lastLine = ''; p.counterT = 0; p.counterCd = 0; p.quiet = 0;
        p.gest = null; p.gestT = 0; p.gestAt = ri(m, c.celebrate.idleAfter[0], c.celebrate.idleAfter[1]); p.celT = 0; p.near = {}; p.hygCd = {}; p.ultOn = false; p.ultPh = 0;
        p.smashEmp = false; p.tackEmp = false; p.lastPiece = ''; p.inspectT = 0; p.maxShake = 0;
      }
      for (const k of ['lineCd', 'rageCd', 'counterCd', 'celT', 'inspectT']) if (p[k] > 0) p[k]--;
      for (const o of m.fighters) if (o.stinkT > 0 && --o.stinkT <= 0) { o.stinkN = 0; sim.emit(m, { type: 'stink_clear', id: f.id, target: o.id }); }   /* stink fades */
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
      f.mod.res = L.res + (UB ? UB.res : 0);
      /* Don't Touch Me: a window that expires unused is a shrug */
      if (p.counterT > 0) { p.counterT--; if (p.counterT === 0 && f.state === 'attack' && f.act && f.act.move.id === 'dont_touch_me') sim.emit(m, { type: 'dtm_fizzle', id: f.id, x: f.x, y: f.y, z: f.z }); }
      const a = f.state === 'attack' && f.act, mv = a && a.move;
      if (mv && mv.id === 'poopy_jab' && a.t === 1) { sim.emit(m, { type: 'jab_windup', id: f.id, frames: mv.windup, x: f.x, y: f.y, z: f.z, dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) }); say(m, f, 'heavy'); }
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
    /* Table Tackle: the empowered version hits harder */
    beforeHit(m, f, tgt, h) {
      const p = f.p;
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
      const P = defOf(f).passive, R = P.rage, fx = h.fx || '';
      if (h.strength === 'heavy' || h.strength === 'devastating') addRage(m, f, R.gain.heavy);
      if (fx === 'white_3') { addRage(m, f, R.gain.finisher); say(m, f, 'combo'); sim.emit(m, { type: 'combo_end', id: f.id, x: f.x, y: f.y, z: f.z }); }
      if (h.melee !== false && P.stink.fx.indexOf(fx) >= 0) addStink(m, f, tgt, fx === 'poopy_jab' && (h.charge || 0) >= .99 ? 2 : 1);     /* STINKY: melee hits stack stink */
      if (fx === 'poopy_jab' && (h.charge || 0) >= .99) sim.emit(m, { type: 'jab_full', id: f.id, target: tgt.id, x: tgt.x, y: tgt.y + 1, z: tgt.z, dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) });   /* the exaggerated full-charge jab */
    },
    onEvent(m, f, ev, c) {
      const p = f.p; if (p.rage == null) return;
      if (ev.type === 'hit' && ev.target === f.id && ev.attacker !== f.id) { addRage(m, f, c.rage.gain.hurtBase + (ev.damage || 0) * c.rage.gain.hurtDmg); if (!p.ultOn && m.rng() < .18) say(m, f, 'hurt'); }
      else if (ev.type === 'shield_hit' && ev.target === f.id && !ev.broke && (ev.strength === 'heavy' || ev.strength === 'finisher' || ev.strength === 'slam' || ev.strength === 'throw' || ev.strength === 'ultimate' || ev.strength === 'splash')) addRage(m, f, c.rage.gain.block);
      else if (ev.type === 'ko' && ev.by === f.id && ev.id !== f.id) { say(m, f, 'ko', true); p.celT = 60; }
      if ((ev.type === 'ko' || ev.type === 'respawn') && m.fighters[ev.id]) { const o = m.fighters[ev.id]; o.stinkN = 0; o.stinkT = 0; }   /* a fresh life starts clean */
    }
  });

  /* idle gestures (cosmetic; the renderer reads f.p.gest): drink / inspect fingers / wipe hands at low Rage; fists and looking for something to smash at high Rage */
  function tickGesture(m, f, c) {
    const p = f.p, G = c.celebrate;
    if (p.gestT > 0) { p.gestT--; if (f.state !== 'neutral' || !f.ground || f.idleT < 2) { p.gestT = 0; p.gest = null; } else if (p.gestT === 0) p.gest = null; }
    else if (f.state === 'neutral' && f.ground && f.idleT >= p.gestAt && f.tauntT <= 0 && !p.ultOn) {
      const K = [['fingers', 'wipe', 'fingers'], ['fingers', 'wipe', 'look'], ['fists', 'fingers', 'look'], ['fists', 'look']][p.lvl || 0], kind = K[ri(m, 0, K.length - 1)];   /* no drinking */
      p.gest = kind; p.gestT = ri(m, G.idleFrames[0], G.idleFrames[1]); p.gestAt = ri(m, G.idleAfter[0], G.idleAfter[1]); f.idleT = 0;
      sim.emit(m, { type: 'white_gesture', id: f.id, kind, x: f.x, y: f.y, z: f.z });
      if (kind === 'fingers' || kind === 'wipe') say(m, f, 'idle'); else say(m, f, 'rage');
    }
  }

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
  /* ---------------- F: The Poopocalypse ----------------
     cutscene: he sniffs a finger, grins, and GROWS (cosmetic f.p.giant; a bigger collision body f.bodyR); his poopy fingers swell.
     control (~7 s): full control as a GIANT (stronger, tougher, a long reach on every melee hit); a STINK CLOUD centred on him spreads to a large part of the
     arena: damage ticks with a per-victim gap and a hard budget, a movement slow, and stink stacks. Then the finale: a clearly WARNED poopy-finger slam
     (a brown and green shockwave that launches), and he shrinks back. Nothing here is unavoidable: run out of the cloud, dodge the slam. */
  LR.abilities.register('poopocalypse', {
    slots: ['ultimate'],
    canStart(m, f) { return !m.emitters.some(e => e.owner === f.id && e.ability === 'poopocalypse'); },
    start(m, f, c) { m.cutscene = { owner: f.id, t: 0, frames: c.cutscene.frames }; f.hitCount = {}; sim.emit(m, { type: 'cutscene_start', owner: f.id, character: f.character }); },
    cutsceneTick(m, f, c, t) {
      const C = c.cutscene, P = c.poop, ev = (type, extra) => sim.emit(m, Object.assign({ type, id: f.id, owner: f.id, x: f.x, y: f.y, z: f.z }, extra || {}));
      if (t === 1) sim.emit(m, { type: 'ult_line', id: 'poopocalypse', text: c.line });
      if (t === C.sniffAt) ev('poop_sniff');
      if (t === C.grinAt) { ev('poop_grin'); f.p.rage = defOf(f).passive.rage.max; f.p.quiet = 0; }
      if (t >= C.growAt) f.p.giant = 1 + (P.giant - 1) * clamp((t - C.growAt) / (C.fingersAt - C.growAt), 0, 1);       // he GROWS (cosmetic scale)
      if (t === C.growAt) ev('poop_grow');
      if (t === C.fingersAt) ev('poop_fingers');
      if (t === C.lightsFrom) ev('ult_lights');
      if (t === C.typeStart) say(m, f, 'combo', true);
    },
    cutsceneEnd(m, f, c) {
      const fl = sim.floorBelow(m, f); if (fl > -Infinity) { f.y = fl; f.ground = true; f.vy = 0; }
      f.vx = f.vz = f.kx = f.kz = 0; sim.enter(m, f, 'neutral', null, true); f.ult = 0; f.inv = 0;
      const P = c.poop, p = f.p;
      p.ultOn = true; p.ultPh = 1; p.rage = defOf(f).passive.rage.max; p.quiet = 0; p.giant = P.giant; f.form = 'giant'; f.bodyR = P.bodyR;   /* the giant form: longer reach, heavier, tougher */
      sim.emit(m, { type: 'poop_shock', owner: f.id, id: f.id, x: f.x, y: f.y, z: f.z, radius: P.initial.radius });
      sim.emit(m, { type: 'shake', amount: .8, scope: 'global', ids: [f.id] });
      sim.areaHit(m, f, f.x, f.y + 1, f.z, P.initial, { x: -Math.sin(f.ang), z: -Math.cos(f.ang) });
      m.emitters.push({ id: m.nextId++, ability: 'poopocalypse', owner: f.id, t: 0, fin: null, hitT: {}, bud: {} });
      sayId(m, f, 'poopy');
      sim.emit(m, { type: 'cutscene_end', owner: f.id });
    },
    tickEmitter(m, em) { m.ultCtx = em.owner; const done = poopTick(m, em); m.ultCtx = null; return done; },
    onOwnerKO(m, f) { endPoop(m, f, true); }
  });
  function endPoop(m, f, ko) { const p = f.p; p.ultOn = false; p.ultPh = 0; p.giant = 1; if (f.form === 'giant') sim.endForm(m, f, ko ? 'ko' : 'end'); f.bodyR = 0; sim.emit(m, { type: 'poop_end', id: f.id, ko: !!ko, x: f.x, y: f.y, z: f.z }); }
  function poopTick(m, em) {
    const f = m.fighters[em.owner], c = defOf(f).ultimate, P = c.poop, p = f.p, F = P.finale, CL = P.cloud;
    if (!sim.alive(f) || !f.ultActive) { endPoop(m, f, true); return true; }
    em.t++; p.quiet = 0; p.rage = defOf(f).passive.rage.max; if (!em.fin || em.fin.t < F.warn) p.giant = P.giant; f.bodyR = P.bodyR;
    if (!em.fin) {
      const k = clamp(em.t / CL.grow, 0, 1), R = CL.radius[0] + (CL.radius[1] - CL.radius[0]) * k;                       // the cloud spreads over the first few seconds
      p.cloudR = R; if (em.t % 6 === 0) sim.emit(m, { type: 'poop_cloud', id: f.id, x: f.x, y: f.y, z: f.z, radius: R, k });
      if (em.t === 1 || em.t === P.phases[1] || em.t === P.phases[2]) { p.ultPh = em.t === 1 ? 1 : em.t === P.phases[1] ? 2 : 3; sim.emit(m, { type: 'ult_phase', id: f.id, ph: p.ultPh, x: f.x, y: f.y, z: f.z }); }
      for (const o of m.fighters) {
        if (o === f || !sim.alive(o) || o.inv > 0 || (sim.sameTeam && sim.sameTeam(f, o) && !m.cfg.friendlyFire)) continue;
        const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz); if (d > R || Math.abs(o.y - f.y) > CL.vertical) continue;
        sim.applySlow(o, CL.slow.factor, CL.slow.frames);
        if ((em.hitT[o.id] || 0) <= em.t && (em.bud[o.id] || 0) < CL.budget) {
          em.hitT[o.id] = em.t + CL.every; em.bud[o.id] = (em.bud[o.id] || 0) + CL.hit.damage;
          sim.resolveHit(m, f, o, sim.makeHit(CL.hit, { dir: { x: dx / (d || 1), z: dz / (d || 1) }, melee: false, chip: true, fx: 'poop_cloud' }));
          addStink(m, f, o, 1);
        }
      }
      if (em.t >= P.control) {                                                                                           // the finale: a WARNED poopy-finger slam
        const Rm = m.arena.radius - 1.5; let tx = f.x + Math.sin(f.ang) * F.dist, tz = f.z + Math.cos(f.ang) * F.dist; const r = Math.hypot(tx, tz); if (r > Rm) { tx *= Rm / r; tz *= Rm / r; }
        em.fin = { t: 0, x: tx, y: floorAt(m, tx, f.y, tz), z: tz }; p.ultPh = 4;
        if (f.state === 'neutral' && f.ground) { sim.beginMove(m, f, { mx: 0, mz: 0, aim: null }, 'hof', { id: 'poop_slam', animation: 'hof', windup: F.warn, active: 0, recovery: F.recovery, hit: null, armorRank: 4, armorDmg: .8 }, { assist: 0 }); f.atkAng = Math.atan2(tx - f.x, tz - f.z); }
        sim.emit(m, { type: 'poop_warn', id: f.id, x: em.fin.x, y: em.fin.y, z: em.fin.z, radius: F.radius, frames: F.warn });
      }
      return false;
    }
    const fin = em.fin; fin.t++;
    if (fin.t === F.warn) {
      sim.emit(m, { type: 'poop_slam', id: f.id, x: fin.x, y: fin.y, z: fin.z, radius: F.radius, expand: F.expand });
      sim.emit(m, { type: 'shake', amount: F.shake.amount, scope: 'global', ids: [f.id] });
      sim.areaHit(m, f, fin.x, fin.y + .5, fin.z, F, { x: Math.sin(f.ang), z: Math.cos(f.ang) });
      for (const o of m.fighters) if (o !== f && sim.alive(o) && Math.hypot(o.x - fin.x, o.z - fin.z) < F.radius) addStink(m, f, o, 1);
      sayId(m, f, 'hadit', 'ult');
    }
    if (fin.t > F.warn) p.giant = 1 + (P.giant - 1) * clamp(1 - (fin.t - F.warn) / F.shrink, 0, 1);                  // shrinks back
    if (fin.t >= F.warn + F.recovery) { endPoop(m, f, false); p.rage = F.endRage; p.quiet = 0; p.celT = F.celebrate; sim.emit(m, { type: 'poop_celebrate', id: f.id, x: f.x, y: f.y, z: f.z }); return true; }
    return false;
  }

  /* ---------------- AI profile: close-range bruiser ---------------- */
  LR.aiProfiles.register('white', Object.freeze(Object.assign({}, LR.aiProfiles.get('default'), {
    meleeRange: 2.4, closeSlow: 1.3, heavyW: .3, comboW: .55, grabW: .05, backoffW: .03, dodgeAwayW: .07, heavyHold: [14, 40],
    keep: 0, shoot: [3, 9], shootProb: .0, tapChance: .5, decideCd: [10, 24],
    splashRange: 8, splashProb: .03, rangedMin: 2.5, rangedMax: 8, rangedProb: .05,                       /* Shotgun Temper Tantrum: mid range */
    specialProb: .03, specialWhen: (f, d) => d < 4.5,                                                   /* Stink Cloud: drop it on top of a nearby foe */
    special2Prob: .05, special2When: (f, d) => d < 2.8,                                                /* Poopy Finger Barrage: up close */
    ultRange: 9, ultProb: .08
  })));
})();
