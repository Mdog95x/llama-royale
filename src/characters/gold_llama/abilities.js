/* ==== characters/gold_llama/abilities.js — Gold Llama's abilities (PURE) ====
   Plain data manipulation only (entities / emitters / cutscene): no meshes, no DOM, no Math.random (seeded m.rng).
     professional_line_waiter  passive: the Queue Meter (0..100), ammo + reload, idle gestures, waiting voice lines
     golden_burst              LMB tap  3-round AK bursts (a `fire` frame hook on his combo / air / run moves)
     (Stock Market Crash       LMB hold is the standard heavy move; the passive's beforeHit adds the Front-of-the-Line power)
     cloud_chaser              Q  vape hit -> an enormous vapour cloud (smoke screen: concealment, see sim.concealed)
     back_of_the_line          G  a queue of impatient NPCs behind retractable barriers (ONE emitter; the segments are ghost entities)
     tactical_retreat          E  rapid slide, also his air recovery (once per airtime)
     pocket_sand               shield TAP  a handful of sand (hook: shield.sand in sim/defense.js)
     the_great_sandstorm       F  ultimate: the signature line, then ~9 s of storm (ONE emitter) ending in a warned finale explosion
   Every number comes from the character's data (characters/gold_llama/character.js).
   NOTE: nothing here (or in Gold's visuals / audio) involves gas or digestive humour. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, U = LR.util;
  const defOf = f => LR.characters.get(f.character);
  const clamp = U.clamp;
  const ri = (m, a, b) => a + Math.floor(m.rng() * (b - a + 1));
  const foesOf = (m, f) => sim.foesOf(m, f);
  const floorAt = (m, x, y, z) => { const v = sim.floorBelow(m, { x, y: y + 1.6, z }); return v === -Infinity ? 0 : v; };
  const levelOf = (P, q) => { let l = 0; for (let i = 0; i < P.levels.length; i++) if (q >= P.levels[i].at) l = i; return l; };

  /* ---------------- voice lines (randomised, with a shared audio cooldown) ---------------- */
  function say(m, f, group, force) {
    const P = defOf(f).passive, p = f.p;
    if (p.lineCd > 0 && !force) return false;
    const ids = P.voice.groups[group]; if (!ids || !ids.length) return false;
    let id = ids[ri(m, 0, ids.length - 1)];
    if (id === p.lastLine) { if (ids.length > 1) id = ids[(ids.indexOf(id) + 1) % ids.length]; else return false; }     // never the same line twice in a row
    p.lastLine = id; p.lineCd = ri(m, P.voice.cd[0], P.voice.cd[1]);
    sim.emit(m, { type: 'gold_line', id: f.id, line: id, text: P.voice.lines[id], group, x: f.x, y: f.y, z: f.z });
    return true;
  }
  function addQueue(m, f, amount, why) {
    const P = defOf(f).passive, p = f.p, before = p.queue || 0;
    p.queue = clamp(before + amount, 0, P.queue.max);
    return p.queue - before;
  }

  /* ---------------- passive: Professional Line Waiter (+ the Queue Meter) ---------------- */
  LR.abilities.register('professional_line_waiter', {
    slots: ['passive'],
    addQueue, say, levelOf,
    tick(m, f, c) {
      const p = f.p, Q = c.queue;
      if (p.queue == null) {
        p.queue = 0; p.lvl = 0; p.full = false; p.ammo = c.ammo.mag; p.rl = 0; p.lastFire = -1e9; p.lastAtk = -1e9;
        p.sandCd = 0; p.lineCd = 90; p.gest = null; p.gestT = 0; p.gestAt = ri(m, c.gesture.after[0], c.gesture.after[1]); p.evT = 0; p.lastLine = '';
      }
      if (p.sandCd > 0) p.sandCd--;
      if (p.lineCd > 0) p.lineCd--;
      if (p.evT > 0) p.evT--;
      const a = f.state === 'attack' && f.act, mv = a && a.move;
      const attacking = (mv && (mv.fire || mv.hit) && mv.id !== 'pocket_sand') || f.state === 'charge';
      if (attacking) p.lastAtk = m.frame;
      /* the Queue Meter: fills while he is NOT attacking (walking, dodging, repositioning and defending all count) */
      if (!attacking && m.frame - p.lastAtk > Q.attackPause && f.state !== 'hitstun') p.queue = Math.min(Q.max, p.queue + Q.gainPerSec / 60);
      const lvl = levelOf(c, p.queue);
      if (lvl !== p.lvl) {
        sim.emit(m, { type: 'queue_level', id: f.id, level: lvl, name: c.levels[lvl].name, up: lvl > p.lvl, x: f.x, y: f.y, z: f.z });
        if (lvl > p.lvl) { if (lvl === 2) say(m, f, 'almost'); else if (lvl === 3) say(m, f, 'front'); }
        p.lvl = lvl;
      }
      p.full = p.queue >= Q.empowerAt;
      f.mod.speed = 0; f.mod.res = 0; f.mod.atk = 0; f.mod.dmg = 0;            // his only gameplay modifiers are the ranged / reload / heavy bonuses below
      tickMoves(m, f, c, a);
      /* reload: out of ammo (or low and idle) -> a visible, interruptible reload window */
      if (f.state === 'neutral' && f.ground && f.down <= 0 && (p.ammo <= 0 || (p.ammo <= c.ammo.mag * c.ammo.lowFrac && m.frame - p.lastFire > c.ammo.idleReload))) startReload(m, f, c);
      { const ra = f.state === 'attack' && f.act && f.act.move.id === 'reload' ? f.act : null; p.rl = ra ? Math.max(0, ra.total - ra.t) : 0; }
      tickGesture(m, f, c);
    },
    /* shape his own outgoing hits: ranged bonus per Queue level, and the Front-of-the-Line heavy (Stock Market Crash) */
    beforeHit(m, f, tgt, h) {
      const c = defOf(f).passive, p = f.p;
      if (h.fx === 'gold_bullet') { const b = c.levels[p.lvl || 0].ranged; return b ? Object.assign({}, h, { damage: h.damage * (1 + b) }) : h; }
      if (h.fx === 'stock') {
        if ((p.queue || 0) >= c.queue.empowerAt) {
          p.queue = Math.max(0, p.queue - c.queue.empowerCost);
          sim.emit(m, { type: 'queue_empower', id: f.id, x: f.x, y: f.y, z: f.z });
          return Object.assign({}, h, { damage: h.damage * (1 + c.empower.damage), knockback: { base: h.knockback.base * (1 + c.empower.knockback), scale: h.knockback.scale * (1 + c.empower.knockback) }, empowered: true });
        }
        return h;
      }
      if (h.fx === 'sand') return Object.assign({}, h, { hadAct: tgt.state === 'attack' || tgt.state === 'charge' || tgt.state === 'grab' });
      return h;
    },
    onDealt(m, f, tgt, h) {
      const c = defOf(f).passive;
      if (h.fx === 'sand' && h.hadAct) { addQueue(m, f, c.queue.interrupt); sim.emit(m, { type: 'sand_interrupt', id: f.id, target: tgt.id, x: tgt.x, y: tgt.y + 1, z: tgt.z }); }
      if (h.fx === 'stock' && h.empowered) say(m, f, 'front');
    },
    onEvent(m, f, ev, c) {
      if (ev.type === 'perfect_dodge' && ev.id === f.id) { addQueue(m, f, c.queue.dodge); sim.emit(m, { type: 'queue_gain', id: f.id, why: 'dodge' }); }
      else if (ev.type === 'hit' && ev.target === f.id && !ev.armored && f.p.queue != null) f.p.queue = Math.max(0, f.p.queue - c.queue.hitLoss);      // getting hit breaks his patience
      else if (ev.type === 'shield_hit' && ev.target === f.id && ev.perfect) addQueue(m, f, c.queue.dodge * .5);
    }
  });

  /* idle gestures: vape / phone / watch / looking into the distance (cosmetic; the renderer reads f.p.gest) */
  function tickGesture(m, f, c) {
    const p = f.p, G = c.gesture;
    if (p.gestT > 0) { p.gestT--; if (f.state !== 'neutral' || !f.ground || f.idleT < 2) { p.gestT = 0; p.gest = null; } else if (p.gestT === 0) p.gest = null; }
    else if (f.state === 'neutral' && f.ground && f.idleT >= p.gestAt && f.tauntT <= 0) {
      const r = m.rng(); let acc = 0, kind = 'stare';
      for (const k in G.weights) { acc += G.weights[k]; if (r < acc) { kind = k; break; } }
      if (f.dmg >= G.irritatedAt && m.rng() < .6) kind = 'irritated';              // a long fight: he is losing patience
      p.gest = kind; p.gestT = G.frames[0] + Math.floor(m.rng() * (G.frames[1] - G.frames[0])); p.gestAt = ri(m, G.after[0], G.after[1]); f.idleT = 0;
      sim.emit(m, { type: 'gold_gesture', id: f.id, kind, x: f.x, y: f.y, z: f.z });
      if (kind === 'vape') say(m, f, 'vape'); else if (kind === 'stare' || kind === 'irritated') say(m, f, 'idle'); else if (kind === 'watch') say(m, f, 'waited');
    }
  }

  /* moves that complete inside the passive tick (like Orange's drink): reload, vape, queue summon, retreat trail */
  function tickMoves(m, f, c, a) {
    if (!a) return;
    const id = a.move.id;
    if (id === 'reload') {
      if (!a.done && a.t >= a.move.windup - 1) { a.done = true; f.p.ammo = c.ammo.mag; sim.emit(m, { type: 'reload_done', id: f.id, x: f.x, y: f.y, z: f.z }); }
      else if (a.t === Math.floor(a.move.windup * .5)) sim.emit(m, { type: 'reload_mid', id: f.id, x: f.x, y: f.y, z: f.z });
    } else if (id === 'cloud_chaser') {
      if (!a.done && a.t >= a.move.windup - 1) { a.done = true; ab('cloud_chaser').release(m, f); }
    } else if (id === 'back_of_the_line') {
      if (!a.done && a.t >= a.move.windup - 1) { a.done = true; ab('back_of_the_line').summon(m, f); }
    } else if (id === 'tactical_retreat') {
      if (a.t % 2 === 0 && a.t <= a.move.windup + a.move.active) sim.emit(m, { type: 'retreat_trail', id: f.id, x: f.x, y: f.y, z: f.z, air: !f.ground });
      /* a retreat that slides out from under an attack feeds the Queue (once per 45 frames) */
      if (f.p.evT <= 0 && a.t <= a.move.windup + a.move.active) {
        let near = false;
        for (const o of m.fighters) if (o !== f && sim.alive(o) && (o.state === 'attack' || o.state === 'grab') && o.act && o.act.t > 0 && Math.hypot(o.x - f.x, o.z - f.z) < 3 && Math.abs(o.y - f.y) < 2.4) { near = true; break; }
        if (!near) for (const e of m.entities) if (e.owner !== f.id && e.hit && !e.zone && Math.hypot(e.x - f.x, e.z - f.z) < 1.8 && Math.abs(e.y - f.y - 1) < 2) { near = true; break; }
        if (near) { f.p.evT = 45; addQueue(m, f, c.queue.evade); sim.emit(m, { type: 'queue_gain', id: f.id, why: 'retreat' }); }
      }
    }
  }
  const ab = id => LR.abilities.get(id);

  function startReload(m, f, c) {
    const lvl = f.p.lvl || 0, frames = Math.round(c.ammo.reloadFrames * c.levels[lvl].reload);
    const mv = { id: 'reload', animation: 'reload', windup: frames, active: 0, recovery: 5, hit: null };
    sim.beginMove(m, f, sim.neutralIntent(), 'reload', mv, { assist: 0 });
    sim.emit(m, { type: 'reload_start', id: f.id, frames, x: f.x, y: f.y, z: f.z });
  }

  /* ---------------- LMB tap: Golden Burst ---------------- */
  LR.abilities.register('golden_burst', {
    slots: [],
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).passive, B = c.burst, p = f.p;
      if (p.ammo <= 0) return;
      p.ammo--; p.lastFire = m.frame;
      /* soft aim assist: a visible target within the cone (smoke-screened ones are not visible) pulls the shot onto them */
      const [t, d] = sim.nearest(m, f);
      if (t && d < B.assistRange) {
        const want = Math.atan2(t.x - f.x, t.z - f.z), diff = U.wrapAngle(want - f.atkAng);
        if (Math.abs(diff) < B.assistCone) { f.atkAng = want; f.faceWant = want; }
      }
      const ang = f.atkAng + (m.rng() - .5) * B.spread, sx = Math.sin(ang), sz = Math.cos(ang);
      const pitch = !f.ground && n && n.aim && n.aim.y != null ? clamp(n.aim.y, -.8, .8) * B.speed * B.pitch : 0;
      sim.spawnEntity(m, {
        type: 'linear', owner: f.id, x: f.x + sx * .9, y: f.y + 1.25, z: f.z + sz * .9, vx: sx * B.speed, vz: sz * B.speed, vy: pitch, yaw: ang, life: B.life,
        shape: { type: 'cylinder', radius: B.radius, yMin: -.4, yMax: 2.1 }, bounds: { type: 'radial', margin: 6 }, despawnOnHit: true,
        visual: { id: 'gold_bullet', i }, hit: sim.makeHit(B.hit, { fx: 'gold_bullet', melee: false, stunCap: B.hit.stunCap, chip: true })
      });
      sim.emit(m, { type: 'burst_shot', id: f.id, i, x: f.x + sx * .9, y: f.y + 1.25, z: f.z + sz * .9, dx: sx, dz: sz, left: p.ammo });
    }
  });

  /* ---------------- shield TAP: Pocket Sand ---------------- */
  LR.abilities.register('pocket_sand', {
    slots: [],
    onTap(m, f, S, n) {
      const p = f.p;
      if (p.sandCd > 0 || p.sandCd == null || f.state !== 'neutral' || !f.ground) return;
      p.sandCd = S.cooldown;
      const mv = { id: 'pocket_sand', animation: 'sand', windup: S.windup, active: 0, recovery: S.recovery, hit: null, fire: { ability: 'pocket_sand', at: [S.windup + 1] } };
      sim.beginMove(m, f, n, 'sand', mv, { assist: 5 });
      sim.emit(m, { type: 'sand_wind', id: f.id, x: f.x, y: f.y, z: f.z });
    },
    fire(m, f, a, mv) {
      const S = defOf(f).shield.sand, fx = Math.sin(f.atkAng), fz = Math.cos(f.atkAng);
      let n = 0;
      for (const o of m.fighters) {
        if (o === f || !sim.alive(o) || o.inv > 0) continue;
        const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz);
        if (d >= S.range || Math.abs(o.y - f.y) >= S.vertical) continue;
        if (!(d < S.close || (dx * fx + dz * fz) / (d || 1) > S.facingDot)) continue;
        const res = sim.resolveHit(m, f, o, {
          damage: S.damage, dir: { x: dx / (d || 1), z: dz / (d || 1) }, knockback: S.knockback, lift: S.lift, stun: S.stun, strength: 'light', fx: 'sand', melee: false,
          shield: { damage: S.damage * 2, push: .04, breakStun: 70, meterGain: 0 }, shake: { amount: .12, scope: 'involved', onShield: false }
        });
        if (res && !res.shielded) { sim.applySlow(o, S.slow, S.slowFrames); n++; sim.emit(m, { type: 'sand_hit', id: f.id, target: o.id, x: o.x, y: o.y + 1.3, z: o.z }); }
      }
      sim.emit(m, { type: 'sand_throw', id: f.id, x: f.x + fx * .9, y: f.y + 1.1, z: f.z + fz * .9, dx: fx, dz: fz, range: S.range, hits: n });
      if (!n) say(m, f, 'sand');
    }
  });

  /* ---------------- Q: Cloud Chaser ---------------- */
  LR.abilities.register('cloud_chaser', {
    slots: ['ranged'],
    canStart(m, f) { return f.state === 'neutral' && f.ground; },
    start(m, f, c, n) {
      const mv = { id: 'cloud_chaser', animation: 'vape', windup: c.windup, active: 0, recovery: c.recovery, hit: null };
      sim.beginMove(m, f, n, 'vape', mv, { assist: 0 });
      sim.emit(m, { type: 'vape_inhale', id: f.id, x: f.x, y: f.y, z: f.z, frames: c.windup });
    },
    release(m, f) {
      const c = defOf(f).ranged, fx = Math.sin(f.atkAng), fz = Math.cos(f.atkAng);
      let cx = f.x + fx * c.forward, cz = f.z + fz * c.forward;
      const r = Math.hypot(cx, cz), R = m.arena.radius - 1.5; if (r > R) { cx *= R / r; cz *= R / r; }
      const cy = floorAt(m, cx, f.y, cz);
      sim.spawnZone(m, f.id, cx, cy, cz, { kind: 'vapor', radius: c.radius, noSlip: true }, c.life, 1, { id: 'vapor_cloud', radius: c.radius, life: c.life });
      sim.emit(m, { type: 'vapor_release', id: f.id, x: cx, y: cy, z: cz, radius: c.radius, life: c.life, fx: fx, fz: fz });
      say(m, f, 'vape');
    }
  });

  /* ---------------- G: Back of the Line ---------------- */
  LR.abilities.register('back_of_the_line', {
    slots: ['special'],
    canStart(m, f) { return f.state === 'neutral' && f.ground; },
    start(m, f, c, n) {
      const mv = { id: 'back_of_the_line', animation: 'summon', windup: c.windup, active: 0, recovery: c.recovery, hit: null };
      sim.beginMove(m, f, n, 'summon', mv, { assist: 6 });
      sim.emit(m, { type: 'queue_summon_start', id: f.id, x: f.x, y: f.y, z: f.z });
    },
    summon(m, f) {
      const c = defOf(f).special, ang = f.atkAng, dx = Math.sin(ang), dz = Math.cos(ang);
      for (const e of m.emitters) if (e.owner === f.id && e.ability === 'back_of_the_line') e.t = 1e9;       // a new queue replaces the old one
      let cx = f.x + dx * c.distance, cz = f.z + dz * c.distance;
      const r = Math.hypot(cx, cz), R = m.arena.radius - 1.2; if (r > R) { cx *= R / r; cz *= R / r; }
      const cy = floorAt(m, cx, f.y, cz);
      const em = { id: m.nextId++, ability: 'back_of_the_line', owner: f.id, t: 0, cx, cy, cz, dx, dz, px: dz, pz: -dx, segs: [], hitT: {}, hitN: {}, angry: false,
        cutAt: m.rng() < c.cutChance ? ri(m, c.cutFrom, c.cutTo) : -1 };
      /* segments spawn from the middle outwards ("rapidly extends"); rank 0 = nearest the centre */
      const half = c.segments / 2;
      for (let i = 0; i < c.segments; i++) {
        const off = (i - (c.segments - 1) / 2) * c.segLen, rank = Math.floor(Math.abs(i - (c.segments - 1) / 2));
        em.segs.push({ off, rank, at: rank * c.extendEvery, eid: -1, i });
      }
      m.emitters.push(em);
      sim.emit(m, { type: 'queue_summon', id: f.id, x: cx, y: cy, z: cz, dx, dz, len: c.segments * c.segLen });
      say(m, f, 'back');
    },
    tickEmitter(m, em) {
      const f = m.fighters[em.owner], c = defOf(f).special;
      const kill = () => { for (const s of em.segs) { const e = m.entities.find(x => x.id === s.eid); if (e) e.life = 1; } };
      if (!sim.alive(f) || em.t >= c.life) { kill(); sim.emit(m, { type: 'queue_end', id: f.id, x: em.cx, z: em.cz }); return true; }
      em.t++;
      for (const s of em.segs) {
        if (s.eid < 0 && em.t >= s.at) {
          const x = em.cx + em.px * s.off, z = em.cz + em.pz * s.off;
          if (Math.hypot(x, z) > m.arena.radius - .6) { s.eid = -2; continue; }                           // off the stage: this segment is never built
          const y = floorAt(m, x, em.cy, z);
          const e = sim.spawnEntity(m, { type: 'linear', owner: f.id, x, y, z, vx: 0, vz: 0, yaw: Math.atan2(em.dx, em.dz), life: c.life + 6, shape: null, bounds: { type: 'none' }, despawnOnHit: false,
            visual: { id: 'queue_seg', i: s.i, k: 0, t: 0, angry: 0, cutter: -1 } });
          s.eid = e.id; s.x = x; s.z = z; s.y = y;
        }
      }
      /* the line cutter: one NPC jumps the queue and the whole line gets angry (slightly stronger hits, shaking visuals) */
      if (em.cutAt >= 0 && em.t === em.cutAt) {
        const live = em.segs.filter(s => s.eid > 0), s = live[ri(m, 0, live.length - 1)];
        if (s) { em.angry = true; em.cutSeg = s.i; sim.emit(m, { type: 'queue_cut', id: f.id, x: s.x, y: s.y, z: s.z }); say(m, f, 'cut', true); }
      }
      const left = c.life - em.t;
      for (const s of em.segs) {
        if (s.eid < 0) continue;
        const e = m.entities.find(x => x.id === s.eid); if (!e) continue;
        const v = e.visual; v.t = em.t - s.at; v.k = Math.min(1, v.t / c.extendFrames) * Math.min(1, left / c.retractFrames); v.angry = em.angry ? 1 : 0; v.cutter = em.cutSeg == null ? -1 : em.cutSeg;
      }
      /* collision: opponents touching a built segment take minor damage + a shove, and are slowed; jump over it or dodge through it */
      for (const o of m.fighters) {
        if (o === f || !sim.alive(o) || o.inv > 0 || (em.hitT[o.id] || 0) > em.t || (em.hitN[o.id] || 0) >= c.maxHits) continue;
        for (const s of em.segs) {
          if (s.eid < 0) continue;
          const e = m.entities.find(x => x.id === s.eid); if (!e || e.visual.k < .55) continue;
          const rx = o.x - s.x, rz = o.z - s.z, u = rx * em.px + rz * em.pz, v = rx * em.dx + rz * em.dz;
          if (Math.abs(u) > c.segLen / 2 + .35 || Math.abs(v) > c.depth || o.y > s.y + c.height || o.y < s.y - 1.2) continue;
          const side = v >= 0 ? 1 : -1, m1 = em.angry ? c.angry : 1;
          em.hitT[o.id] = em.t + c.hitGap; em.hitN[o.id] = (em.hitN[o.id] || 0) + 1;
          const res = sim.resolveHit(m, f, o, {
            damage: c.hit.damage * m1, dir: { x: em.dx * side, z: em.dz * side }, knockback: { base: c.hit.knockback.base * m1, scale: c.hit.knockback.scale * m1 }, lift: c.hit.lift, stun: c.hit.stun,
            strength: 'light', fx: 'queue', melee: false, shield: { damage: c.hit.damage * 2.5, push: .05, breakStun: 70, meterGain: 0 }, shake: { amount: .16, scope: 'involved', onShield: false }
          });
          sim.applySlow(o, c.slow, c.slowFrames);
          sim.emit(m, { type: 'queue_bump', id: f.id, target: o.id, x: o.x, y: o.y + 1, z: o.z, angry: em.angry });
          break;
        }
      }
      return false;
    }
  });

  /* ---------------- E: Tactical Retreat ---------------- */
  LR.abilities.register('tactical_retreat', {
    slots: ['splash'],
    canStart(m, f) { return f.state === 'neutral' && (f.ground || !f.airAbil); },                                   // one air retreat per airtime
    start(m, f, c, n) {
      const air = !f.ground, T = air ? c.air : c.ground;
      let intent = n;
      const stick = Math.hypot(n.mx, n.mz) > .2;
      if (air) f.airAbil = true;
      if (!stick) {                                                                                                // no stick: slide AWAY from the nearest foe (home, if recovering)
        const r = Math.hypot(f.x, f.z), [t, d] = sim.nearest(m, f);
        if (air && (r > m.arena.radius * .8 || f.y < -1)) intent = Object.assign({}, n, { mx: -f.x / (r || 1), mz: -f.z / (r || 1) });
        else if (t) intent = Object.assign({}, n, { mx: -(t.x - f.x) / (d || 1), mz: -(t.z - f.z) / (d || 1) });
        else intent = Object.assign({}, n, { mx: -Math.sin(f.ang), mz: -Math.cos(f.ang) });
      }
      const total = T.windup + T.active;
      const mv = { id: 'tactical_retreat', animation: 'retreat', windup: T.windup, active: T.active, recovery: T.recovery, landingLag: c.landingLag,
        advance: { speed: T.speed, frames: total }, float: air ? { frames: total, vy: T.floatVy } : null, hit: null, steer: c.steer };
      sim.beginMove(m, f, intent, 'slide', mv, { assist: 0 });
      f.inv = Math.max(f.inv, c.inv);
      sim.emit(m, { type: 'retreat', id: f.id, air, x: f.x, y: f.y, z: f.z, dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) });
    }
  });

  /* ======================= F: The Great Sandstorm ======================= */
  const GIANT_R = 3.3;

  LR.abilities.register('the_great_sandstorm', {
    slots: ['ultimate'],
    canStart(m, f) { return !m.emitters.some(e => e.owner === f.id && e.ability === 'the_great_sandstorm'); },
    start(m, f, c) {
      m.cutscene = { owner: f.id, t: 0, frames: c.cutscene.frames };
      f.hitCount = {};
      sim.emit(m, { type: 'cutscene_start', owner: f.id, character: f.character });
    },
    /* scripted beats of the cutscene. The signature line fires on EVERY activation, exactly once, before the storm erupts. */
    cutsceneTick(m, f, c, t) {
      const S = c.cutscene;
      if (t === S.hushAt) sim.emit(m, { type: 'storm_hush', owner: f.id });
      else if (t === S.vapeAt) sim.emit(m, { type: 'vape_final', owner: f.id, x: f.x, y: f.y, z: f.z });
      else if (t === S.lineAt) sim.emit(m, { type: 'ult_line', owner: f.id, id: 'how_many_kids', text: c.line, x: f.x, y: f.y, z: f.z });
    },
    cutsceneEnd(m, f, c) {
      const fl = sim.floorBelow(m, f);
      if (fl > -Infinity) { f.y = fl; f.ground = true; f.vy = 0; }
      f.vx = f.vz = f.kx = f.kz = 0;
      sim.enter(m, f, 'neutral', null, true);
      f.ult = 0; f.inv = 0;
      const S = c.storm;
      const em = { id: m.nextId++, ability: 'the_great_sandstorm', owner: f.id, t: 0, w0: m.rng() * Math.PI * 2, torn: [], spawned: 0, strikes: [], nextLight: S.lightning.start, nextDebris: 30,
        giant: null, gather: null, warned: false, exploded: false, ox: f.x, oz: f.z };
      m.emitters.push(em);
      sim.emit(m, { type: 'cutscene_end', owner: f.id });
      sim.emit(m, { type: 'storm_start', owner: f.id, x: f.x, y: f.y, z: f.z, frames: S.frames });
    },
    tickEmitter(m, em) {
      m.ultCtx = em.owner;                                           // everything the storm spawns is tagged as an ultimate entity (sim/meter.js)
      const done = tickStorm(m, em);
      m.ultCtx = null;
      return done;
    }
  });

  function stormHit(S, k, extra) {
    return Object.assign({ vertical: 4.6, strength: 'splash', mn: S.mn, hitstop: 2, shake: { amount: .2, scope: 'involved', onShield: false },
      shield: { damage: k.damage * 2.4, push: .05, breakStun: 70, meterGain: 0 } }, k, extra || {});
  }
  function spawnTornado(m, f, em, S, big) {
    const T = S.tornado, a = m.rng() * Math.PI * 2, r = m.arena.radius - 2.5 - m.rng() * 1.5;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    const e = sim.spawnEntity(m, { type: 'linear', owner: f.id, x, y: 0, z, vx: 0, vz: 0, yaw: 0, life: T.life + 40, shape: null, bounds: { type: 'none' }, despawnOnHit: false,
      visual: { id: 'sand_tornado', radius: T.radius, k: 0, t: 0, big: false, warn: 0 } });
    const tn = { eid: e.id, x, z, ang: Math.atan2(-x, -z), wp: null, wpT: 0, age: 0, dead: false, merge: false };
    em.torn.push(tn);
    sim.emit(m, { type: 'tornado_spawn', id: f.id, x, y: 0, z });
    return tn;
  }
  function pickWaypoint(m, f, tn, S) {
    const foes = foesOf(m, f);
    if (foes.length && m.rng() < S.tornado.hunt) { const o = foes[ri(m, 0, foes.length - 1)]; tn.wp = { x: o.x, z: o.z }; }
    else { const a = m.rng() * Math.PI * 2, r = m.rng() * (m.arena.radius - 4); tn.wp = { x: Math.sin(a) * r, z: Math.cos(a) * r }; }
    tn.wpT = ri(m, S.tornado.wpFrames[0], S.tornado.wpFrames[1]);
  }

  function tickStorm(m, em) {
    const f = m.fighters[em.owner], C = defOf(f).ultimate, S = C.storm;
    const killAll = () => {
      for (const t of em.torn) { const e = m.entities.find(x => x.id === t.eid); if (e) e.life = 1; }
      if (em.giant) { const e = m.entities.find(x => x.id === em.giant.eid); if (e) e.life = 1; }
    };
    if (!sim.alive(f) || !f.ultActive) { killAll(); return true; }                      // Gold eliminated / lost the life: the storm is gone at once
    em.t++;
    const t = em.t, foes = foesOf(m, f);
    const fade = t > S.explodeAt ? Math.max(0, 1 - (t - S.explodeAt) / S.dissipate) : 1;
    const k = Math.min(1, t / S.ramp) * fade;                                           // storm intensity 0..1
    const ARENA = m.arena.radius;

    /* ---- wind: a slowly rotating gale (with gusts) pushes every opponent; slows ground speed a little ---- */
    const gustPhase = t % S.wind.gustEvery, gust = gustPhase < S.wind.gustLen ? S.wind.gustMult : 1;
    const wa = em.w0 + t * S.wind.rotate, wx = Math.sin(wa), wz = Math.cos(wa);
    if (k > .02) for (const o of foes) {
      if (o.state === 'hitstun' || o.state === 'grabbed' || o.hitstop > 0) continue;
      const a = (o.ground ? S.wind.ground : S.wind.air) * k * gust;
      o.kx += wx * a; o.kz += wz * a;
      const sp = Math.hypot(o.kx, o.kz); if (sp > S.wind.cap) { o.kx *= S.wind.cap / sp; o.kz *= S.wind.cap / sp; }
      if (k > .3) sim.applySlow(o, S.slow, 4);
    }
    if (t % 6 === 0 && k > .1) sim.emit(m, { type: 'storm_wind', id: f.id, wx, wz, k, t });
    if (t % 45 === 0 && k > .3 && fade === 1) sim.emit(m, { type: 'shake', amount: S.rumble, scope: 'global', ids: [f.id] });          // controlled rumble

    /* ---- tornadoes wander the arena ---- */
    if (em.spawned < S.tornado.spawnAt.length && t >= S.tornado.spawnAt[em.spawned]) { em.spawned++; pickWaypoint(m, f, spawnTornado(m, f, em, S), S); }
    const TH = stormHit(S, { radius: S.tornado.radius + .2, damage: S.tornado.damage, knockback: S.tornado.knockback, lift: S.tornado.lift, stun: S.tornado.stun, fx: 'tornado' });
    for (const tn of em.torn) {
      const e = m.entities.find(x => x.id === tn.eid);
      if (!e) { tn.dead = true; continue; }
      tn.age++;
      const v = e.visual;
      if (!tn.merge) {
        if (--tn.wpT <= 0 || !tn.wp || Math.hypot(tn.wp.x - tn.x, tn.wp.z - tn.z) < 1.2) pickWaypoint(m, f, tn, S);
        const want = Math.atan2(tn.wp.x - tn.x, tn.wp.z - tn.z);
        tn.ang += clamp(U.wrapAngle(want - tn.ang), -S.tornado.turn, S.tornado.turn);
        const sp = S.tornado.speed * (.8 + .4 * Math.sin(tn.age * .05 + e.id));
        tn.x += Math.sin(tn.ang) * sp; tn.z += Math.cos(tn.ang) * sp;
        const r = Math.hypot(tn.x, tn.z), R = ARENA - 1.6; if (r > R) { tn.x *= R / r; tn.z *= R / r; tn.ang += .4; }
      } else if (em.giantAt) {                                                         // finale: every tornado converges on the gathering point
        const dx = em.giantAt.x - tn.x, dz = em.giantAt.z - tn.z, d = Math.hypot(dx, dz);
        if (d < 1.3) { e.life = 1; tn.dead = true; continue; }
        const sp = Math.min(d, S.finale.mergeSpeed); tn.x += dx / d * sp; tn.z += dz / d * sp;
      }
      e.x = tn.x; e.z = tn.z; e.y = floorAt(m, tn.x, 0, tn.z); v.t = tn.age; v.k = Math.max(0, Math.min(1, tn.age / 40) * (tn.merge ? 1 : Math.min(1, (S.tornado.life - tn.age) / 30)) * fade);
      if (tn.age > S.tornado.life && !tn.merge) { e.life = 1; tn.dead = true; continue; }
      if (t % S.tornado.every === 0 && v.k > .5) sim.areaHit(m, f, tn.x, e.y + 1.8, tn.z, TH, { x: Math.sin(tn.ang), z: Math.cos(tn.ang) });
    }
    em.torn = em.torn.filter(x => !x.dead);

    /* ---- flying debris: periodic light damage along the wind (jump it or step aside) ---- */
    if (t >= em.nextDebris && k > .3 && fade === 1 && t < S.gatherAt) {
      em.nextDebris = t + S.debris.every + ri(m, 0, 8);
      const live = m.entities.reduce((n, e) => n + (e.visual && e.visual.id === 'debris' ? 1 : 0), 0);
      if (live < S.debris.max) {
        let tx = 0, tz = 0;
        if (foes.length && m.rng() < S.debris.aimed) { const o = foes[ri(m, 0, foes.length - 1)]; tx = o.x; tz = o.z; } else { const a = m.rng() * Math.PI * 2, r = m.rng() * (ARENA - 3); tx = Math.sin(a) * r; tz = Math.cos(a) * r; }
        const sx = tx - wx * S.debris.back, sz = tz - wz * S.debris.back, y = floorAt(m, tx, 0, tz) + S.debris.height;
        sim.spawnEntity(m, { type: 'linear', owner: f.id, x: sx, y, z: sz, vx: wx * S.debris.speed, vz: wz * S.debris.speed, yaw: wa, life: S.debris.life,
          shape: { type: 'cylinder', radius: S.debris.radius, yMin: -.2, yMax: 1.7 }, bounds: { type: 'none' }, despawnOnHit: true, mn: S.mn,
          visual: { id: 'debris', kind: ri(m, 0, 3), spin: .2 + m.rng() * .3 },
          hit: sim.makeHit(S.debris.hit, { fx: 'debris', melee: false, strength: 'light', mn: S.mn }) });
      }
    }

    /* ---- golden lightning: warned ring, then a strike ---- */
    if (t >= em.nextLight && k > .5 && fade === 1 && t < S.gatherAt - 10) {
      em.nextLight = t + S.lightning.every + ri(m, 0, 20);
      let tx, tz;
      if (foes.length && m.rng() < S.lightning.aimed) { const o = foes[ri(m, 0, foes.length - 1)]; tx = o.x; tz = o.z; } else { const a = m.rng() * Math.PI * 2, r = m.rng() * (ARENA - 3); tx = Math.sin(a) * r; tz = Math.cos(a) * r; }
      const ty = floorAt(m, tx, 0, tz);
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x: tx, y: ty, z: tz, vx: 0, vz: 0, yaw: 0, life: S.lightning.warn + 4, shape: null, bounds: { type: 'none' }, despawnOnHit: false,
        visual: { id: 'strike_warn', radius: S.lightning.radius, frames: S.lightning.warn, kind: 'bolt' } });
      em.strikes.push({ at: t + S.lightning.warn, x: tx, y: ty, z: tz });
      sim.emit(m, { type: 'lightning_warn', id: f.id, x: tx, y: ty, z: tz, radius: S.lightning.radius, frames: S.lightning.warn });
    }
    for (let i = em.strikes.length - 1; i >= 0; i--) {
      const s = em.strikes[i]; if (t < s.at) continue;
      em.strikes.splice(i, 1);
      sim.emit(m, { type: 'lightning_strike', id: f.id, x: s.x, y: s.y, z: s.z, radius: S.lightning.radius });
      sim.emit(m, { type: 'shake', amount: S.lightning.shake, scope: 'global', ids: [f.id] });
      sim.areaHit(m, f, s.x, s.y + 1.5, s.z, stormHit(S, { radius: S.lightning.radius, vertical: 4, damage: S.lightning.damage, knockback: S.lightning.knockback, lift: S.lightning.lift, stun: S.lightning.stun, fx: 'lightning', shake: { amount: .3, scope: 'involved', onShield: false } }), { x: 0, z: 1 });
    }

    /* ---- finale: tornadoes merge into one enormous tornado, it travels, a warning ring, then the explosion ---- */
    if (t === S.gatherAt) {
      let gx = 0, gz = 0, n = 0; for (const o of foes) { gx += o.x; gz += o.z; n++; }
      if (n) { gx /= n; gz /= n; }
      { const oa = m.rng() * Math.PI * 2, orr = S.finale.offset * (.4 + .6 * m.rng()); gx += Math.sin(oa) * orr; gz += Math.cos(oa) * orr; }          // never exactly on top of the target: the blast centre is a little off
      const r = Math.hypot(gx, gz), R = ARENA - S.finale.radius * .45; if (r > R) { gx *= R / r; gz *= R / r; }
      em.giantAt = { x: gx, z: gz };                                                    // where the explosion will be (fixed now, so it can be read and avoided)
      const a = m.rng() * Math.PI * 2, sx = gx + Math.sin(a) * S.finale.travel, sz = gz + Math.cos(a) * S.finale.travel;
      const rr = Math.hypot(sx, sz), RR = ARENA - 2; em.giantFrom = rr > RR ? { x: sx * RR / rr, z: sz * RR / rr } : { x: sx, z: sz };
      for (const tn of em.torn) tn.merge = true;
      sim.emit(m, { type: 'storm_gather', id: f.id, x: gx, z: gz });
    }
    if (em.giantAt && !em.giant && t >= S.gatherAt + S.finale.formFrames) {
      const e = sim.spawnEntity(m, { type: 'linear', owner: f.id, x: em.giantFrom.x, y: 0, z: em.giantFrom.z, vx: 0, vz: 0, yaw: 0, life: 400, shape: null, bounds: { type: 'none' }, despawnOnHit: false,
        visual: { id: 'sand_tornado', radius: GIANT_R, k: 0, t: 0, big: true, warn: 0 } });
      em.giant = { eid: e.id, x: em.giantFrom.x, z: em.giantFrom.z, born: t };
      for (const tn of em.torn) { const e2 = m.entities.find(x => x.id === tn.eid); if (e2) e2.life = 1; tn.dead = true; }          // the merging tornadoes become the giant
      sim.emit(m, { type: 'giant_form', id: f.id, x: em.giantFrom.x, z: em.giantFrom.z });
    }
    if (em.giant) {
      const g = em.giant, e = m.entities.find(x => x.id === g.eid), warnAt = S.explodeAt - S.finale.warnFrames;
      if (e) {
        const travelEnd = warnAt; const u = clamp((t - g.born) / Math.max(1, travelEnd - g.born), 0, 1);
        g.x = em.giantFrom.x + (em.giantAt.x - em.giantFrom.x) * u; g.z = em.giantFrom.z + (em.giantAt.z - em.giantFrom.z) * u;
        e.x = g.x; e.z = g.z; e.y = floorAt(m, g.x, 0, g.z);
        const v = e.visual; v.t = t; v.k = Math.min(1, (t - g.born) / 30) * (em.exploded ? 0 : 1); v.warn = t >= warnAt ? 1 : 0;
        if (!em.exploded && t % S.tornado.every === 0 && v.k > .5) sim.areaHit(m, f, g.x, e.y + 1.8, g.z, stormHit(S, { radius: GIANT_R + .3, damage: S.tornado.damage * 1.2, knockback: S.tornado.knockback, lift: S.tornado.lift, stun: S.tornado.stun, fx: 'tornado' }), { x: 0, z: 1 });
      }
      if (!em.warned && t >= warnAt) {
        em.warned = true;
        sim.spawnEntity(m, { type: 'linear', owner: f.id, x: em.giantAt.x, y: floorAt(m, em.giantAt.x, 0, em.giantAt.z), z: em.giantAt.z, vx: 0, vz: 0, yaw: 0, life: S.finale.warnFrames + 3, shape: null, bounds: { type: 'none' }, despawnOnHit: false,
          visual: { id: 'strike_warn', radius: S.finale.radius, frames: S.finale.warnFrames, kind: 'blast' } });
        sim.emit(m, { type: 'storm_warn', id: f.id, x: em.giantAt.x, z: em.giantAt.z, radius: S.finale.radius, frames: S.finale.warnFrames });
      }
    }
    if (!em.exploded && t >= S.explodeAt) {
      em.exploded = true;
      const gx = em.giantAt ? em.giantAt.x : em.ox, gz = em.giantAt ? em.giantAt.z : em.oz, gy = floorAt(m, gx, 0, gz);
      sim.emit(m, { type: 'storm_explosion', id: f.id, x: gx, y: gy, z: gz, radius: S.finale.radius });
      sim.emit(m, { type: 'shake', amount: S.finale.shake, scope: 'global', ids: [f.id] });
      sim.areaHit(m, f, gx, gy + 1.5, gz, { radius: S.finale.radius, vertical: 6, damage: S.finale.damage, knockback: S.finale.knockback, lift: S.finale.lift, stun: S.finale.stun, strength: 'ultimate', fx: 'sand_blast', hitstop: 6,
        shield: { damage: S.finale.damage * 2.6, push: .08, breakStun: 90, meterGain: 0 }, shake: { amount: .9, scope: 'involved', onShield: true } }, { x: 0, z: 1 });
      if (em.giant) { const e = m.entities.find(x => x.id === em.giant.eid); if (e) e.life = 1; }
      for (const tn of em.torn) { const e = m.entities.find(x => x.id === tn.eid); if (e) e.life = 1; tn.dead = true; }
      /* temporary sand piles (cosmetic zones: they never hold the ultimate open) */
      for (let i = 0; i < S.piles.count; i++) {
        const a = m.rng() * Math.PI * 2, r = Math.sqrt(m.rng()) * (ARENA - 2.5), x = i < 2 && em.giantAt ? em.giantAt.x + (m.rng() - .5) * 4 : Math.sin(a) * r, z = i < 2 && em.giantAt ? em.giantAt.z + (m.rng() - .5) * 4 : Math.cos(a) * r;
        if (Math.hypot(x, z) > ARENA - 1) continue;
        const fl = sim.floorBelow(m, { x, y: 2, z }); if (fl === -Infinity) continue;
        sim.spawnEntity(m, { type: 'linear', owner: f.id, x, y: fl, z, vx: 0, vz: 0, yaw: m.rng() * 6.28, life: S.piles.life, shape: null, bounds: { type: 'none' }, despawnOnHit: false,
          zone: { kind: 'pile', radius: .9, noSlip: true }, visual: { id: 'sand_pile', radius: .8 + m.rng() * .6, life: S.piles.life } });
      }
    }
    if (t >= S.frames) {
      killAll();
      f.p.gest = 'vape'; f.p.gestT = 110; f.p.gestAt = 400; f.idleT = 10;           // he casually takes another hit as though nothing happened
      sim.emit(m, { type: 'storm_end', owner: f.id, x: f.x, y: f.y, z: f.z });
      sim.emit(m, { type: 'gold_gesture', id: f.id, kind: 'vape', x: f.x, y: f.y, z: f.z });
      return true;
    }
    return false;
  }

  /* ---------------- AI profile: spacing shooter ---------------- */
  LR.aiProfiles.register('gold', Object.freeze(Object.assign({}, LR.aiProfiles.get('default'), {
    meleeRange: 3.4, closeSlow: 1.6, heavyW: .28, comboW: .4, grabW: .06, backoffW: .22, dodgeAwayW: .14, heavyHold: [8, 20],
    keep: 4.5, shoot: [2.8, 12.5], shootProb: .65, tapChance: .6, decideCd: [12, 26],
    splashRange: 2.8, splashProb: .08, rangedMin: 3, rangedMax: 9, rangedProb: .02,
    specialProb: .02, specialWhen: (f, d) => d > 4 && d < 12,
    ultRange: 14, ultProb: .08
  })));
})();
