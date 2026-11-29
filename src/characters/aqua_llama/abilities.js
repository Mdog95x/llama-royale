/* ==== characters/aqua_llama/abilities.js — Aqua Llama's abilities (PURE) ====
   Plain data manipulation only (entities / emitters / cutscene): no meshes, no DOM, no Math.random (seeded m.rng).
     professional_daredevil  passive: the ADRENALINE METER (levels, gains, anti-idle gating, decay), aerial / explosive bonuses, momentum, cosmetics, voice
     stunt_combo             the hops carried by the backflip kick and the heel strike
     dynamite_delivery       hold LMB: an arcing, aimable, bouncing, TIMED bomb (also used by Full Send's toss and the ultimate)
     tire_shop_special       Q   a rolling tire (thrown in the air): gains speed, bounces off platforms and the rim, hits each foe once, then goes
     light_weight            G   a beer, a retch, a stumble backward: a short invulnerable hop with a tiny shove (NOT an offensive move)
     smoke_break             V   a puff and a small smoke cloud: a little defence and speed while standing in it (never hides anything / never impairs controls)
     full_send               E   dynamite under his feet, ride the blast: once per airtime (recovery), aimable
     tire_bounce             shield tap: a counter window that absorbs ONE hit, bounces him away and shoves the neighbours; otherwise he bounces the tire
     highway_to_hell         F   ultimate: cutscene -> an aqua stunt car YOU steer (three phases) -> a ramp launch and a warned crash
   Flatulence is exclusive to Green and corn-vomiting to Red: neither appears here. Intoxication is never simulated: no delayed or distorted input, ever.
   Random rolls choose WHICH trick / WHAT he says / WHERE a tire starts, never whether his controls respond. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, U = LR.util;
  const defOf = f => LR.characters.get(f.character);
  const clamp = U.clamp;
  const ri = (m, a, b) => a + Math.floor(m.rng() * (b - a + 1));
  const floorAt = (m, x, y, z) => { const v = sim.floorBelow(m, { x, y: y + 1.6, z }); return v === -Infinity ? 0 : v; };
  const phaseOf = (ph, t) => { let i = 0; for (let k = 0; k < ph.length; k++) if (t >= ph[k]) i = k; return i; };
  const levelOf = (P, a) => { let l = 0; for (let i = 0; i < P.levels.length; i++) if (a >= P.levels[i].at) l = i; return l; };
  const ult = f => defOf(f).ultimate;
  const mine = (m, f, id) => m.entities.filter(e => e.owner === f.id && e.visual && e.visual.id === id);
  const evAt = (m, f, type, extra) => sim.emit(m, Object.assign({ type, id: f.id, x: f.x, y: f.y, z: f.z }, extra || {}));
  const dirOf = (f, n) => (n && n.aim && (n.aim.x || n.aim.z)) ? { x: n.aim.x, z: n.aim.z } : { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) };

  /* ---------------- voice lines (never the same twice in a row, shared cooldown) ---------------- */
  function say(m, f, group, force) {
    const P = defOf(f).passive, p = f.p, V = P.voice, hi = group === 'hi';
    if (!force && (hi ? p.hiCd > 0 : p.lineCd > 0)) return false;
    const ids = V.groups[group]; if (!ids || !ids.length) return false;
    let id = ids[ri(m, 0, ids.length - 1)];
    if (id === p.lastLine) { if (ids.length > 1) id = ids[(ids.indexOf(id) + 1) % ids.length]; else if (!force) return false; }
    p.lastLine = id; if (hi) p.hiCd = ri(m, V.hiCd[0], V.hiCd[1]); else p.lineCd = ri(m, V.cd[0], V.cd[1]);
    sim.emit(m, { type: 'aqua_line', id: f.id, line: id, text: V.lines[id], group, x: f.x, y: f.y, z: f.z });
    return true;
  }
  const sayId = (m, f, id, group) => sim.emit(m, { type: 'aqua_line', id: f.id, line: id, text: defOf(f).passive.voice.lines[id], group: group || 'ult', x: f.x, y: f.y, z: f.z });

  /* ---------------- the Adrenaline Meter ---------------- */
  const empowered = f => !f.p.ultOn && (f.p.adr || 0) >= defOf(f).passive.adr.empowerAt;
  function addAdr(m, f, amount) {
    const A = defOf(f).passive.adr, p = f.p, before = p.adr || 0;
    p.adr = clamp(before + amount, 0, A.max); if (amount > 0) p.quiet = 0; return p.adr - before;
  }
  /* a gain from a named source: needs recent combat (except a dangerous recovery), a per-source gap, and never happens in the ultimate */
  function gain(m, f, src, opt) {
    const P = defOf(f).passive, A = P.adr, p = f.p; if (p.adr == null || p.ultOn) return 0;
    if (!(opt && opt.free) && p.combatT <= 0) return 0;
    if (p.gcd[src] > 0) return 0;
    p.gcd[src] = (opt && opt.gap) || 0;
    const g = addAdr(m, f, (opt && opt.amount != null) ? opt.amount : A.gain[src]);
    if (g > 0) sim.emit(m, { type: 'adr_gain', id: f.id, src, amount: g, adr: p.adr, x: f.x, y: f.y + 1.2, z: f.z });
    return g;
  }
  function spend(m, f, key) {
    const A = defOf(f).passive.adr, p = f.p, before = p.adr;
    p.adr = clamp(before - A.cost[key], 0, A.max);
    sim.emit(m, { type: 'adr_spend', id: f.id, cost: before - p.adr, from: before, to: p.adr, key, x: f.x, y: f.y, z: f.z });
  }

  /* ---------------- passive: Professional Daredevil ---------------- */
  LR.abilities.register('professional_daredevil', {
    slots: ['passive'],
    addAdr, say, levelOf, empowered,
    tick(m, f, c) {
      const p = f.p, A = c.adr, R = m.arena.radius, D = defOf(f);
      if (p.adr == null) {
        p.adr = A.start; p.lvl = 0; p.lineCd = 200; p.hiCd = 320; p.lastLine = ''; p.combatT = 0; p.quiet = 0; p.airT = 0; p.airLast = 0; p.chain = 0; p.chainT = 0; p.danger = false;
        p.gcd = {}; p.momT = 0; p.momX = 0; p.momZ = 0; p.flipT = 0; p.trickCd = 0; p.cosAt = ri(m, c.cosmetic.flipAfter[0], c.cosmetic.flipAfter[1]); p.gest = null; p.gestT = 0;
        p.gestAt = ri(m, c.cosmetic.gestureAfter[0], c.cosmetic.gestureAfter[1]); p.celT = 0; p.counterT = 0; p.counterCd = 0; p.ultOn = false; p.inSmoke = false; p.empD = false; p.empT = false; p.empF = false;
        p.fsOn = false;
      }
      for (const k of ['lineCd', 'hiCd', 'combatT', 'momT', 'flipT', 'trickCd', 'celT', 'counterCd']) if (p[k] > 0) p[k]--;
      for (const k in p.gcd) if (p.gcd[k] > 0) p.gcd[k]--;
      if (p.chainT > 0) { p.chainT--; if (p.chainT === 0) p.chain = 0; }
      if (p.ultOn) { f.mod.speed = 0; f.mod.airAccel = 0; f.mod.res = 0; f.mod.dmg = 0; f.mod.atk = 0; p.quiet = 0; return; }
      /* airtime bookkeeping + dangerous recoveries (back to solid ground after hanging below / beyond the rim) */
      if (f.ground) {
        if (p.airT > 0) p.airLast = p.airT;
        p.airT = 0;
        if (p.danger) { p.danger = false; if (p.gcd.recover > 0) { /* cooling */ } else if (p.combatT > 0 || p.adr < 50) { if (gain(m, f, 'recover', { free: true, gap: A.recoverCd })) evAt(m, f, 'adr_recover'); } }
      } else {
        if (p.airT === 0) p.airLast = 0;
        p.airT++;
        if (f.y < -2.5 || Math.hypot(f.x, f.z) > R + .5) p.danger = true;
      }
      /* slow cool-off when nothing is happening */
      p.quiet++;
      if (p.quiet > A.decay.after && p.adr > 0) p.adr = Math.max(0, p.adr - A.decay.perSecond / 60);
      const lvl = levelOf(c, p.adr);
      if (lvl !== p.lvl) {
        sim.emit(m, { type: 'adr_level', id: f.id, level: lvl, name: c.levels[lvl].name, up: lvl > p.lvl, x: f.x, y: f.y, z: f.z });
        if (lvl === 3 && p.lvl < 3 && p.adr >= A.max - .01) sim.emit(m, { type: 'adr_full', id: f.id });
        p.lvl = lvl;
      }
      const L = c.levels[lvl];
      /* standing in his own smoke cloud: a little defence and speed (never any control impairment) */
      p.inSmoke = false;
      for (const e of m.entities) {
        if (!e.zone || e.zone.kind !== 'aquasmoke' || e.owner !== f.id || e.life <= 1) continue;
        if (Math.abs(f.y - e.y) < D.special2.smoke.vertical && Math.hypot(f.x - e.x, f.z - e.z) < e.zone.radius) { p.inSmoke = true; break; }
      }
      const air = !f.ground;
      f.mod.speed = (air ? c.airBase + L.speed + (p.momT > 0 ? A.momentum : 0) : 0) + (p.inSmoke ? c.smoke.speed : 0);
      f.mod.airAccel = air ? L.accel : 0;
      f.mod.res = p.inSmoke ? c.smoke.res : 0; f.mod.dmg = 0; f.mod.atk = 0;
      /* move bookkeeping (cosmetic cues) */
      const a = f.state === 'attack' && f.act, mv = a && a.move;
      if (mv) {
        if (a.t === 1) {
          if (mv.id === 'dynamite_delivery') evAt(m, f, 'dyn_pull', { frames: mv.windup, emp: empowered(f) });
          else if (mv.id === 'tire_shop_special') evAt(m, f, 'tire_pull', { frames: mv.windup, air: !f.ground, emp: empowered(f) });
          else if (mv.id === 'light_weight') evAt(m, f, 'lw_swig', { frames: mv.windup });
          else if (mv.id === 'smoke_break') evAt(m, f, 'smoke_open', { frames: mv.windup });
          else if (mv.id === 'full_send') { p.fsEmp = empowered(f); evAt(m, f, 'fs_start', { air: !f.ground, emp: p.fsEmp, dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) }); }
        }
        if (mv.id === 'light_weight' && a.t === D.special.fireAt - 9) evAt(m, f, 'lw_retch');
        if (mv.id === 'full_send' && a.t > mv.windup && a.t <= mv.windup + mv.active && a.t % 3 === 0) evAt(m, f, 'fs_trail', { dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng), lvl });
      }
      if (lvl >= 2 && (air || f.sprinting) && m.frame % 4 === 0) evAt(m, f, 'adr_trail', { lvl });                         // Full Send / Daredevil trails
      /* dynamite about to go off: the cue the blinking and the sound follow */
      for (const e of m.entities) if (e.owner === f.id && e.fuse != null && e.visual && e.visual.id === 'aqua_dyn' && e.age === e.fuse - e.visual.warn) sim.emit(m, { type: 'dyn_warn', id: f.id, x: e.x, y: e.y, z: e.z, ult: !!e.visual.ult });
      /* Tire Bounce: a window that expires unused is the tire bouncing on the ground */
      if (p.counterT > 0) { p.counterT--; if (p.counterT === 0 && f.state === 'attack' && f.act && f.act.move.id === 'tire_bounce') evAt(m, f, 'tb_fizzle'); }
      /* cosmetic tricks (never change a hitbox, never touch the controls) */
      if (air && p.airT === 14 && p.trickCd <= 0 && f.state === 'neutral' && m.rng() < c.cosmetic.flipChance + .25) {
        const kinds = ['side', 'spin', 'tuck']; p.trickCd = 70; p.flipT = 40;
        evAt(m, f, 'aqua_trick', { kind: kinds[ri(m, 0, 2)], dir: m.rng() < .5 ? 1 : -1 });
      }
      if (f.ground && f.sprinting && f.state === 'neutral') { p.cosAt--; if (p.cosAt <= 0) { p.cosAt = ri(m, c.cosmetic.flipAfter[0], c.cosmetic.flipAfter[1]); if (m.rng() < c.cosmetic.flipChance + .3) evAt(m, f, 'aqua_trick', { kind: 'ground', dir: 1 }); } }
      tickGesture(m, f, c);
      if (p.adr >= c.voice.hiFrom && p.hiCd <= 0 && (f.state === 'attack' || !f.ground)) say(m, f, 'hi');
    },
    /* aerial attacks hit harder with Adrenaline; his explosions get stronger knockback and damage */
    beforeHit(m, f, tgt, h) {
      const P = defOf(f).passive, p = f.p; if (p.adr == null || p.ultOn) return h;
      p.preId = tgt.id; p.preAir = !tgt.ground;                                                      // was the TARGET airborne before this hit launched it?
      const L = P.levels[levelOf(P, p.adr)], fx = h.fx || '';
      if (h.melee && !f.ground && L.air) return Object.assign({}, h, { damage: h.damage * (1 + L.air) });
      if ((fx === 'aqua_boom' || fx === 'aqua_fs') && (L.boomKb || L.boomDmg) && h.knockback)
        return Object.assign({}, h, { damage: h.damage * (1 + L.boomDmg), knockback: { base: h.knockback.base * (1 + L.boomKb), scale: h.knockback.scale * (1 + L.boomKb) } });
      return h;
    },
    /* an INCOMING hit: Tire Bounce absorbs it in the window */
    beforeTaken(m, f, att, h) {
      const p = f.p; if (!p || p.adr == null || h.grab) return;
      p.combatT = defOf(f).passive.adr.combatFrames;
      const C = defOf(f).shield.tapMove;
      if (p.counterT > 0 && f.state === 'attack' && f.act && f.act.move.id === 'tire_bounce' && att && att !== f) {
        if (h.melee !== false && Math.hypot(att.x - f.x, att.z - f.z) > C.range) return;
        tireBounce(m, f, att); return false;
      }
    },
    onDealt(m, f, tgt, h) {
      const P = defOf(f).passive, A = P.adr, p = f.p, fx = h.fx || ''; if (p.adr == null || p.ultOn) return;
      p.combatT = A.combatFrames;
      const aerial = !f.ground || (p.preId === tgt.id ? p.preAir : !tgt.ground);
      if (h.melee && aerial) {                                                                       // aerial combat: every aerial hit, and a bonus for a chain of three
        gain(m, f, 'airHit', { gap: 4 });
        p.chain++; p.chainT = A.airChainWindow;
        if (p.chain >= A.airChainNeed) { p.chain = 0; if (gain(m, f, 'airCombo', { gap: 20 })) evAt(m, f, 'adr_combo'); }
      }
      if (fx === 'aqua_boom') { gain(m, f, 'dynamite', { gap: 10 }); say(m, f, 'dyn'); }
      else if (fx === 'aqua_tire') gain(m, f, 'tire', { gap: 12 });
      else if (fx === 'aqua_fs') gain(m, f, 'fullSend', { gap: 14 });
      if (fx === 'aq_4') evAt(m, f, 'combo_end');
    },
    onEvent(m, f, ev, c) {
      const p = f.p; if (p.adr == null) return;
      const A = c.adr;
      if (ev.type === 'hit' && (ev.target === f.id || ev.attacker === f.id) && ev.attacker !== ev.target) {
        p.combatT = A.combatFrames; if (ev.target === f.id && !p.ultOn && m.rng() < .16) say(m, f, 'hurt');
      } else if (ev.type === 'land' && ev.id === f.id && !p.ultOn) {
        const air = Math.max(p.airT, p.airLast || 0); p.airT = 0; p.airLast = 0;
        if (air >= A.flipAirFrames && p.combatT > 0 && gain(m, f, 'flipLand', { gap: A.flipCd })) evAt(m, f, 'flip_land', { air });
      } else if (ev.type === 'dodge' && ev.id === f.id && ev.air && !p.ultOn) {
        if (gain(m, f, 'airDodge', { gap: A.dodgeCd })) evAt(m, f, 'adr_dodge');
        p.momT = A.momentumFrames; p.momX = ev.dx || 0; p.momZ = ev.dz || 0;                        // air-dodge momentum: a short speed carry
      } else if ((ev.type === 'jump' || ev.type === 'double_jump') && ev.id === f.id && !p.ultOn) {
        p.flipT = 40; if (m.rng() < .14) say(m, f, 'jump');
      } else if (ev.type === 'ko' && ev.by === f.id && ev.id !== f.id) { say(m, f, 'ko', true); p.celT = 60; }
    }
  });

  /* idle gestures (cosmetic; the renderer reads f.p.gest): a puff, a shrug, checking a tire */
  function tickGesture(m, f, c) {
    const p = f.p, G = c.cosmetic;
    if (p.gestT > 0) { p.gestT--; if (f.state !== 'neutral' || !f.ground || f.idleT < 2) { p.gestT = 0; p.gest = null; } else if (p.gestT === 0) p.gest = null; }
    else if (f.state === 'neutral' && f.ground && f.idleT >= p.gestAt && f.tauntT <= 0 && !p.ultOn) {
      const kinds = ['puff', 'shrug', 'tire', 'stretch'], kind = kinds[ri(m, 0, kinds.length - 1)];
      p.gest = kind; p.gestT = ri(m, G.gestureFrames[0], G.gestureFrames[1]); p.gestAt = ri(m, G.gestureAfter[0], G.gestureAfter[1]); f.idleT = 0;
      evAt(m, f, 'aqua_gesture', { kind });
      say(m, f, 'idle');
    }
  }

  /* ---------------- the Stunt Combo: the backflip kick and the heel strike carry him up ---------------- */
  LR.abilities.register('stunt_combo', {
    slots: [],
    fire(m, f, a, mv) {
      const P = defOf(f).passive; if (f.p.adr == null) return;
      f.vy = Math.max(f.vy, P.hop.vy * (mv.id === 'heel_strike' ? 1.1 : 1)); f.ground = false; f.coyote = 0;
      f.p.flipT = 40;
      evAt(m, f, 'stunt_flip', { kind: mv.id, dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) });
    }
  });

  /* ---------------- dynamite (the heavy; also Full Send's toss and the ultimate's volleys) ---------------- */
  function throwDyn(m, f, o) {
    const D = defOf(f).dynamite, B = o.ult ? ult(f).boom : D.boom;
    const sp = (o.speed || D.speed) * (o.dist != null ? clamp(o.dist / 8, .55, 1.15) : 1);
    const ex = Object.assign({}, B, { after: 'dynamite_delivery' });
    if (o.emp) { ex.damage = B.damage * (1 + D.empowerDmg); ex.radius = B.radius * (1 + D.empowerRadius); }
    const e = sim.spawnEntity(m, { type: 'linear', owner: f.id, x: o.x, y: o.y, z: o.z, vx: o.dx * sp, vz: o.dz * sp, vy: D.vy + (o.loft || 0) * .09, gravity: D.gravity, yaw: Math.atan2(o.dx, o.dz), life: D.fuse + 30,
      shape: null, bounds: { type: 'none' }, despawnOnHit: false, hit: null, fuse: D.fuse,
      bounce: { max: D.bounces, e: D.e, keep: D.keep, rest: D.rest, ev: 'dyn_bounce' }, explode: ex,
      visual: { id: 'aqua_dyn', fuse: D.fuse, warn: D.warn, big: !!o.emp, flair: !!o.flair, ult: !!o.ult } });
    sim.emit(m, { type: 'dyn_throw', id: f.id, x: o.x, y: o.y, z: o.z, dx: o.dx, dz: o.dz, emp: !!o.emp, flair: !!o.flair, ult: !!o.ult, toss: !!o.toss });
    return e;
  }
  const dynAlive = (m, f) => mine(m, f, 'aqua_dyn').filter(e => !e.visual.ult).length;
  LR.abilities.register('dynamite_delivery', {
    slots: [],
    detonated(m, e) {
      const f = m.fighters[e.owner];
      sim.emit(m, { type: 'dyn_boom', owner: e.owner, x: e.x, y: e.y, z: e.z, radius: e.explode.radius, big: !!e.visual.big, ult: !!e.visual.ult, flair: !!e.visual.flair });
      if (f && f.p && f.p.adr != null && !f.p.ultOn) f.p.combatT = Math.max(f.p.combatT || 0, 60);
    },
    fire(m, f, a, mv, i, n) {
      const D = defOf(f).dynamite, p = f.p;
      if (dynAlive(m, f) >= D.max) { evAt(m, f, 'dyn_fizzle'); return; }                          // never stacks: a third stick just sputters
      const d = dirOf(f, n), emp = empowered(f), loft = n && n.aim && n.aim.y != null ? clamp(n.aim.y, -.3, 1) : 0;
      if (emp) spend(m, f, 'dynamite');
      throwDyn(m, f, { x: f.x + d.x * .9, y: f.y + 1.35, z: f.z + d.z * .9, dx: d.x, dz: d.z, loft, dist: n && n.aim ? n.aim.d : null, emp, flair: p.flipT > 0 });
      if (emp) evAt(m, f, 'adr_spend_fx');
      say(m, f, 'dyn', true);
    }
  });

  /* ---------------- Q: Tire Shop Special ---------------- */
  function makeTire(m, f, o) {
    const T = o.T;
    const hit = sim.makeHit(T.hit, { fx: 'aqua_tire', melee: false });
    if (o.dmgMul) hit.damage = hit.damage * o.dmgMul;
    return sim.spawnEntity(m, { type: 'linear', owner: f.id, x: o.x, y: o.y, z: o.z, vx: o.dx * o.speed, vz: o.dz * o.speed, vy: o.vy || 0, gravity: T.gravity, yaw: Math.atan2(o.dx, o.dz), life: o.life || T.life,
      shape: o.ghost ? null : { type: 'cylinder', radius: T.radius, yMin: -.25, yMax: 1.6 }, bounds: { type: 'none' }, despawnOnHit: false, hit: o.ghost ? null : hit, mn: o.mn || 0,
      roll: { accel: T.accel, max: o.max || T.max, margin: T.margin, ev: 'tire_wall' }, bounce: { max: T.bounces, e: .55, keep: .9, rest: 1, ev: 'tire_bounce' },
      visual: { id: 'aqua_tire', emp: !!o.emp, ult: !!o.ult, ghost: !!o.ghost } });
  }
  LR.abilities.register('tire_shop_special', {
    slots: ['ranged'],
    canStart(m, f) { return f.state === 'neutral'; },
    start(m, f, c, n) {
      const mv = { id: 'tire_shop_special', animation: c.animation, windup: c.windup, active: 0, recovery: c.recovery, landingLag: 4, hit: null, fire: { ability: 'tire_shop_special', at: [c.fireAt] } };
      sim.beginMove(m, f, n, 'tire', mv, { assist: 0 });
    },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).ranged, T = c.tire, emp = empowered(f), air = !f.ground, d = dirOf(f, n);
      const alive = mine(m, f, 'aqua_tire').filter(e => !e.visual.ult && e.life > 1);
      for (let k = 0; k <= alive.length - c.maxTires; k++) alive[k].life = 1;                           // at most `maxTires`: the oldest goes
      if (emp) spend(m, f, 'tire');
      const y = air ? f.y + 1.0 : floorAt(m, f.x + d.x, f.y, f.z + d.z) + .45;
      makeTire(m, f, { T, x: f.x + d.x * 1.0, y, z: f.z + d.z * 1.0, dx: d.x, dz: d.z, speed: T.speed * (emp ? c.empowerSpeed : 1), max: T.max * (emp ? c.empowerSpeed : 1), vy: air ? T.airVy : T.vy, emp, dmgMul: emp ? 1 + c.empowerDmg : 1 });
      evAt(m, f, 'tire_throw', { dx: d.x, dz: d.z, air, emp });
      say(m, f, 'tire');
    }
  });

  /* ---------------- G: Light Weight ---------------- */
  LR.abilities.register('light_weight', {
    slots: ['special'],
    canStart(m, f) { return f.state === 'neutral' && f.ground; },
    start(m, f, c, n) {
      const mv = { id: 'light_weight', animation: c.animation, windup: c.windup, active: 0, recovery: c.recovery, hit: null, armorRank: c.armorRank, armorDmg: c.armorDmg, fire: { ability: 'light_weight', at: [c.fireAt] } };
      sim.beginMove(m, f, n, 'beer', mv, { assist: 0 });
      say(m, f, 'beer', true);
    },
    fire(m, f) {
      const c = defOf(f).special, bx = -Math.sin(f.atkAng), bz = -Math.cos(f.atkAng);
      f.kx += bx * c.back; f.kz += bz * c.back; f.vy = Math.max(f.vy, c.hop); f.ground = false; f.coyote = 0; f.inv = Math.max(f.inv, c.inv);
      evAt(m, f, 'lw_stumble', { dx: bx, dz: bz });
      if (sim.areaHit(m, f, f.x, f.y + 1, f.z, c.disrupt, { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) })) evAt(m, f, 'lw_hit');
    }
  });

  /* ---------------- V: Smoke Break ---------------- */
  LR.abilities.register('smoke_break', {
    slots: ['special2'],
    canStart(m, f) { return f.state === 'neutral' && f.ground; },
    start(m, f, c, n) {
      const mv = { id: 'smoke_break', animation: c.animation, windup: c.windup, active: 0, recovery: c.recovery, hit: null, fire: { ability: 'smoke_break', at: [c.fireAt] } };
      sim.beginMove(m, f, n, 'smoke', mv, { assist: 0 });
    },
    fire(m, f) {
      const c = defOf(f).special2, S = c.smoke, bx = -Math.sin(f.atkAng), bz = -Math.cos(f.atkAng);
      sim.spawnZone(m, f.id, f.x + bx * .6, f.y, f.z + bz * .6, { kind: 'aquasmoke', radius: S.radius, noSlip: true }, S.life, S.max, { id: 'aqua_smoke', radius: S.radius, life: S.life });
      f.kx += bx * c.back; f.kz += bz * c.back; f.vy = Math.max(f.vy, c.hop); f.ground = false; f.coyote = 0;
      evAt(m, f, 'smoke_puff', { dx: bx, dz: bz, radius: S.radius });
      say(m, f, 'smoke');
    }
  });

  /* ---------------- E: Full Send ---------------- */
  LR.abilities.register('full_send', {
    slots: ['splash'],
    canStart(m, f) { return f.state === 'neutral' && (f.ground || !f.airAbil); },                       // one air use per airtime (recovery)
    start(m, f, c, n) {
      const air = !f.ground, T = air ? c.air : c.ground;
      let intent = n, up = n.aim && n.aim.y != null ? clamp(n.aim.y, 0, 1) : 0;
      if (air) f.airAbil = true;
      const r = Math.hypot(f.x, f.z);
      if (Math.hypot(n.mx, n.mz) <= .2) {                                                              // no stick: forward on the ground; toward home (and up) when recovering
        if (air && (r > m.arena.radius * .75 || f.y < -1)) { intent = Object.assign({}, n, { mx: -f.x / (r || 1), mz: -f.z / (r || 1) }); up = Math.max(up, .6); }
        else intent = Object.assign({}, n, { mx: Math.sin(f.ang), mz: Math.cos(f.ang) });
      } else if (air && (r > m.arena.radius * .9 || f.y < -2)) up = Math.max(up, .5);
      const emp = empowered(f), B = c.blast, total = T.windup + T.active;
      const ride = { damage: B.damage * .6, range: 2.6, vertical: 2.4, shape: 'sphere', facingDot: -1, close: 0, knockback: { base: B.knockback.base * .7, scale: B.knockback.scale * .7 }, lift: B.lift, stun: 16, strength: 'medium', shake: .3, fx: 'aqua_fs', hitstop: 3 };
      const mv = { id: 'full_send', animation: c.animation, windup: T.windup, active: T.active, recovery: T.recovery, landingLag: c.landingLag, advance: { speed: T.speed * (1 - .3 * up) * (emp ? 1 + c.empowerBoost : 1), frames: total },
        float: { frames: total, vy: T.vy + up * T.up }, steer: c.steer, hit: ride, missRecovery: T.missRecovery, up, fire: { ability: 'full_send', at: [T.windup, total] } };
      f.p.fsEmp = emp;
      sim.beginMove(m, f, intent, 'send', mv, { assist: 0 });
    },
    fire(m, f, a, mv, i) {
      const c = defOf(f).splash, p = f.p, T = f.ground ? c.ground : c.air;
      if (i === 0) {                                                                                    // the toss goes off under his feet
        const emp = p.fsEmp, up = mv.up || 0;
        if (emp) spend(m, f, 'fullSend');
        const B = Object.assign({}, c.blast, emp ? { damage: c.blast.damage * (1 + c.empowerDmg), radius: c.blast.radius * 1.15 } : {});
        if (f.ground) { f.vy = T.vy + up * T.up; f.ground = false; f.coyote = 0; }
        evAt(m, f, 'fs_toss', { emp, dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) });
        evAt(m, f, 'fs_blast', { emp, radius: B.radius, dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) });
        sim.emit(m, { type: 'shake', amount: .35, scope: 'global', ids: [f.id] });
        if (sim.areaHit(m, f, f.x, f.y + .6, f.z, B, { x: -Math.sin(f.atkAng), z: -Math.cos(f.atkAng) })) p.fsHit = true; else p.fsHit = false;
        p.combatT = Math.max(p.combatT || 0, p.fsHit ? defOf(f).passive.adr.combatFrames : 0);
        say(m, f, 'fs', true);
      } else if (a && !a.connected && !p.fsHit) a.total += T.missRecovery;                              // a miss leaves him open
    }
  });

  /* ---------------- shield tap: Tire Bounce ---------------- */
  function tireBounce(m, f, att) {
    const C = defOf(f).shield.tapMove, p = f.p;
    p.counterT = 0; f.inv = Math.max(f.inv, C.guard);
    sim.enter(m, f, 'neutral', null, true); f.comboIdx = 0; f.comboWindow = 0;
    const dx = f.x - att.x, dz = f.z - att.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    f.kx += ux * C.bounce.back; f.kz += uz * C.bounce.back; f.vy = Math.max(f.vy, C.bounce.vy); f.ground = false; f.coyote = 0;
    p.combatT = defOf(f).passive.adr.combatFrames;
    evAt(m, f, 'tb_catch', { attacker: att.id, dx: ux, dz: uz });
    sim.areaHit(m, f, f.x, f.y + 1, f.z, Object.assign({}, C.blast, { fx: 'aqua_bounce' }), { x: -ux, z: -uz });
    gain(m, f, 'bounce', { gap: 20 });
    say(m, f, 'jump', true);
  }
  LR.abilities.register('tire_bounce', {
    slots: [],
    onTap(m, f, C, n) {
      const p = f.p;
      if (p.counterCd == null || p.counterCd > 0 || f.state !== 'neutral' || !f.ground) return;
      p.counterCd = C.cooldown; p.counterT = C.window;
      const mv = { id: 'tire_bounce', animation: 'aqtb', windup: C.window, active: 0, recovery: C.fizzleRecovery, hit: null };
      sim.beginMove(m, f, n, 'counter', mv, { assist: 0 });
      evAt(m, f, 'tb_start', { frames: C.window });
    }
  });

  /* ======================= F: Highway to Hell ======================= */
  const carsOf = (m, f) => m.entities.filter(e => e.ultOf === f.id);
  function cleanUlt(m, f) { for (const e of carsOf(m, f)) e.life = 1; }
  const rampv = (arr, ph, t) => arr[phaseOf(ph, t)];

  LR.abilities.register('highway_to_hell', {
    slots: ['ultimate'],
    canStart(m, f) { return !m.emitters.some(e => e.owner === f.id && e.ability === 'highway_to_hell') && !carsOf(m, f).length; },
    start(m, f, c) {
      m.cutscene = { owner: f.id, t: 0, frames: c.cutscene.frames };
      f.hitCount = {};
      const R = m.arena.radius - 1.6, sx = Math.sin(f.ang), sz = Math.cos(f.ang); let cx = f.x - sx * 3.2, cz = f.z - sz * 3.2; const r = Math.hypot(cx, cz); if (r > R) { cx *= R / r; cz *= R / r; }
      f.p.cx = cx; f.p.cz = cz; f.p.cang = f.ang;
      sim.emit(m, { type: 'cutscene_start', owner: f.id, character: f.character });
    },
    cutsceneTick(m, f, c, t) {
      const C = c.cutscene, p = f.p, ev = (type, extra) => sim.emit(m, Object.assign({ type, id: f.id, owner: f.id, x: f.x, y: f.y, z: f.z }, extra || {}));
      if (t === 1) sim.emit(m, { type: 'ult_line', id: 'highway_to_hell', text: c.line });
      if (t === C.pullAt) ev('dyn_pull', { cut: true });
      if (t === C.lightAt) ev('dyn_light');
      if (t === C.smileAt) ev('aqua_smile');
      if (t === C.throwAt) ev('dyn_throw_back', { dx: -Math.sin(f.ang), dz: -Math.cos(f.ang), tx: p.cx, tz: p.cz });
      if (t === C.boomAt) { ev('car_boom', { x: p.cx, z: p.cz }); ev('car_reveal', { x: p.cx, z: p.cz, ang: p.cang }); }
      if (t === C.flipAt) ev('flip_in', { tx: p.cx, tz: p.cz });
      if (t === C.seatAt) ev('car_seat', { x: p.cx, z: p.cz });
      if (t === C.revAt) ev('car_rev');
      if (t === C.lightsFrom) ev('ult_lights');
      if (t === c.music.startAt) { ev('ult_duck'); sim.emit(m, { type: 'ult_music', on: true, beat: c.music.beat, bpm: c.music.bpm, owner: f.id }); }
      if (t >= c.music.startAt && (t - c.music.startAt) % c.music.beat === 0) sim.emit(m, { type: 'ult_beat', owner: f.id, i: Math.round((t - c.music.startAt) / c.music.beat), cut: true });
      if (t === C.typeStart) sayId(m, f, 'highway');
    },
    /* the cutscene is over: he is in the driver's seat, the car is his body for the next few seconds */
    cutsceneEnd(m, f, c) {
      const D = c.drive, F = c.finale, p = f.p;
      f.x = p.cx; f.z = p.cz; f.y = floorAt(m, f.x, f.y, f.z); f.ground = true; f.vy = 0; f.vx = f.vz = f.kx = f.kz = 0;
      f.ang = p.cang; f.faceWant = f.ang; f.atkAng = f.ang;
      sim.enter(m, f, 'ult', null, true);
      f.ult = D.frames + F.ramp + F.fly; f.inv = 0;
      p.ultOn = true; p.ca = p.cang; p.cs = D.speed[0] * .5; p.cvy = 0; p.hitT = {}; p.bud = {}; p.dynCd = 0; p.tireT = D.tire.every[1] || 60; p.autoT = 0; p.roll = 0; p.rolled = false; p.cph = 0; p.fin = null; p.bail = false; p.carG = true; p.skidT = 0; p.quiet = 0;
      sim.emit(m, { type: 'cutscene_end', owner: f.id });
      sim.emit(m, { type: 'car_start', id: f.id, x: f.x, y: f.y, z: f.z, ang: p.ca, frames: D.frames });
    },
    tickState(m, f, c, n) {
      const D = c.drive, F = c.finale, p = f.p, R = m.arena.radius, total = D.frames + F.ramp + F.fly, t = total - f.ult, G = D.gravity;
      const bot = f.controller === 'bot', [foe, fd] = sim.nearest(m, f);
      let sx = n.mx, sz = n.mz, jumpP = false, dynP = false;
      if (bot) {                                                                                         // a bot's autopilot: chase the nearest foe, hop now and then, throw when close
        if (foe) { const d = fd || 1; sx = (foe.x - f.x) / d; sz = (foe.z - f.z) / d; }
        jumpP = m.rng() < .012; dynP = !!foe && fd < 10 && m.rng() < .03;
      } else { jumpP = sim.peek(f, 'jump'); dynP = sim.peek(f, 'attack'); }
      const driving = t <= D.frames, u = t - D.frames;                                                    // u > 0: the finale
      const ph = driving ? phaseOf(D.phases, t) : 2;
      p.p = ph; p.ct = t;
      if (driving && ph !== p.cph) { p.cph = ph; sim.emit(m, { type: 'car_phase', id: f.id, ph, x: f.x, y: f.y, z: f.z }); if (ph === 1) sayId(m, f, 'send'); if (ph === 2) sayId(m, f, 'nobrakes'); }

      if (!driving && u === 1) {
        const [fo] = sim.nearest(m, f), lim = R - 2.2; let tx = fo ? fo.x : -f.x * .5, tz = fo ? fo.z : -f.z * .5; const r = Math.hypot(tx, tz); if (r > lim) { tx *= lim / r; tz *= lim / r; }
        p.tx = tx; p.tz = tz; p.ty = floorAt(m, tx, 3, tz);
        sim.emit(m, { type: 'car_warn', id: f.id, x: tx, y: p.ty, z: tz, radius: F.radius, frames: F.ramp + F.fly, expand: F.expand });
        sim.emit(m, { type: 'car_ramp', id: f.id, x: f.x, y: f.y, z: f.z, ang: p.ca, tx, tz });
        sayId(m, f, 'sendit');
      }
      /* ---- the car (or, after the bail-out, just him) ---- */
      const bailed = !driving && u > F.ramp;
      if (!bailed) {
        let want = p.ca, active = Math.hypot(sx, sz) > .25;
        if (!driving) { const dx = p.tx - f.x, dz = p.tz - f.z; want = Math.atan2(dx, dz); active = true; }                  // the ramp: straight at the marked spot
        else if (active) want = Math.atan2(sx, sz);
        const turn = driving ? D.turn[ph] : .14;
        if (active) p.ca = U.wrapAngle(p.ca + clamp(U.wrapAngle(want - p.ca), -turn, turn));
        const top = driving ? D.speed[ph] : D.speed[2] * 1.2, tgt = active ? top : top * .6;
        p.cs += (tgt - p.cs) * D.accel;
        let vx = Math.sin(p.ca) * p.cs, vz = Math.cos(p.ca) * p.cs;
        const nx = f.x + vx, nz = f.z + vz, nr = Math.hypot(nx, nz), lim = R - D.edge;
        if (nr > lim) {                                                                                   // the rim: bounce off (the car can never leave the stage)
          const ux = f.x / (Math.hypot(f.x, f.z) || 1), uz = f.z / (Math.hypot(f.x, f.z) || 1), vn = vx * ux + vz * uz;
          if (vn > 0) { vx -= 2 * vn * ux; vz -= 2 * vn * uz; p.ca = Math.atan2(vx, vz); p.cs *= .85; sim.emit(m, { type: 'car_wall', id: f.id, x: f.x, y: f.y, z: f.z }); }
          if (Math.hypot(f.x + vx, f.z + vz) > lim) { vx = -ux * .05; vz = -uz * .05; }
        }
        f.vx = vx; f.vz = vz; f.ang = p.ca; f.faceWant = p.ca; f.atkAng = p.ca;
      } else {                                                                                            // bailed out: some air control, nothing else
        const sp = defOf(f).stats.speed * .8; f.vx = n.mx * sp; f.vz = n.mz * sp;
        const nr = Math.hypot(f.x + f.vx, f.z + f.vz); if (nr > R - 1) { f.vx = 0; f.vz = 0; }
      }
      /* vertical: a jump on the ground, a barrel roll (and a tiny lift) on the second press, own gravity */
      if (f.ground) {
        if (!p.carG && !bailed) sim.emit(m, { type: 'car_land', id: f.id, x: f.x, y: f.y, z: f.z });
        p.cvy = 0; p.rolled = false; p.roll = 0;
        if (jumpP && driving) { if (!bot) sim.take(f, 'jump'); p.cvy = D.jump; f.ground = false; f.coyote = 0; sim.emit(m, { type: 'car_jump', id: f.id, x: f.x, y: f.y, z: f.z }); }
      } else {
        if (jumpP && driving && !p.rolled) { if (!bot) sim.take(f, 'jump'); p.rolled = true; p.roll = 26; p.cvy = Math.max(p.cvy, .1); sim.emit(m, { type: 'car_roll', id: f.id, x: f.x, y: f.y, z: f.z }); }
        p.cvy = Math.max(p.cvy - G, -.5);
        if (p.roll > 0) p.roll--;
      }
      p.carG = f.ground; f.vy = p.cvy;
      if (driving && f.ground && p.cs > .2 && ++p.skidT % 3 === 0) sim.emit(m, { type: 'car_skid', id: f.id, x: f.x, y: f.y, z: f.z, ang: p.ca, ph });

      if (driving || u <= F.ramp) {
        /* ---- ramming: a cylinder against foes, with a per-victim gap and a hard per-victim budget (no stun-lock, no guaranteed KO) ---- */
        const hp = D.hit, k = driving ? ph : 2, vx = Math.sin(p.ca), vz = Math.cos(p.ca);
        if (t % 2 === 0) for (const o of m.fighters) {
          if (o === f || !sim.alive(o) || o.inv > 0 || (p.hitT[o.id] || 0) > t || (p.bud[o.id] || 0) >= D.budget) continue;
          const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz);
          if (d > D.hitR || Math.abs(o.y - f.y) > D.vertical) continue;
          const dmg = hp.damage[k]; p.hitT[o.id] = t + D.gap; p.bud[o.id] = (p.bud[o.id] || 0) + dmg;
          const ux = d > .05 ? dx / d : vx, uz = d > .05 ? dz / d : vz, dir = { x: (vx + ux * .6), z: (vz + uz * .6) }, dl = Math.hypot(dir.x, dir.z) || 1;
          sim.resolveHit(m, f, o, { damage: dmg, dir: { x: dir.x / dl, z: dir.z / dl }, knockback: { base: hp.knockback.base[k], scale: hp.knockback.scale }, lift: hp.lift, stun: hp.stun, strength: hp.strength, fx: hp.fx, melee: false, hitstop: 4, shield: hp.shield, shake: hp.shake });
          sim.emit(m, { type: 'car_hit', id: f.id, target: o.id, x: o.x, y: o.y + 1, z: o.z });
        }
        /* ---- the tires and the dynamite ---- */
        if (driving) {
          const TR = D.tire, ev = TR.every[ph];
          if (ev > 0 && t >= p.tireT) {
            p.tireT = t + ev;
            if (mine(m, f, 'aqua_tire').filter(e => e.visual.ult && e.life > 1).length < TR.max) {
              const a = p.ca + (m.rng() - .5) * .5, T = defOf(f).ranged.tire;
              makeTire(m, f, { T, x: f.x + Math.sin(a) * 1.8, y: f.y + .45, z: f.z + Math.cos(a) * 1.8, dx: Math.sin(a), dz: Math.cos(a), speed: TR.speed, max: TR.rollMax, life: TR.life, mn: TR.mn, ult: true, dmgMul: .8 });
              sim.emit(m, { type: 'tire_throw', id: f.id, x: f.x, y: f.y, z: f.z, dx: Math.sin(a), dz: Math.cos(a), ult: true });
            }
          }
          if (p.dynCd > 0) p.dynCd--;
          const auto = D.dyn.auto[ph];
          const manual = dynP && p.dynCd <= 0, volley = auto > 0 && t >= p.autoT && foe && fd < 14;
          if ((manual || volley) && mine(m, f, 'aqua_dyn').filter(e => e.visual.ult && e.age < e.fuse).length < D.dyn.max) {
            if (manual && !bot) sim.take(f, 'attack');
            let dx = Math.sin(p.ca), dz = Math.cos(p.ca), dist = null;
            if (volley && !manual && foe) { const d = fd || 1; dx = (foe.x - f.x) / d; dz = (foe.z - f.z) / d; dist = d; }
            else if (n.aim && (n.aim.x || n.aim.z)) { dx = n.aim.x; dz = n.aim.z; dist = n.aim.d != null ? n.aim.d : null; }
            p.dynCd = D.dyn.cd; if (volley) p.autoT = t + auto;
            throwDyn(m, f, { x: f.x + dx * 1.2, y: f.y + 1.8, z: f.z + dz * 1.2, dx, dz, loft: .2, dist, speed: defOf(f).dynamite.ultSpeed, ult: true });
          }
        }
        if (driving && t % D.beat === 0) sim.emit(m, { type: 'ult_beat', owner: f.id, i: Math.round((t + c.cutscene.frames - c.music.startAt) / D.beat) });
        if (t % 12 === 0) sim.emit(m, { type: 'shake', amount: D.shake[ph], scope: 'global', ids: [f.id] });
      }

      /* ---- the finale: a marked spot, a ramp launch, a bail-out, then the car lands ---- */
      if (!driving) {
        if (u === F.ramp) {                                                                              // the launch: the car goes, he bails out with backflips
          const fl = F.fly, peak = F.peak || 9, g = 8 * peak / (fl * fl), vy0 = (p.ty - f.y) / fl + g * fl / 2;
          sim.spawnEntity(m, { type: 'linear', owner: f.id, x: f.x, y: f.y + .2, z: f.z, vx: (p.tx - f.x) / fl, vz: (p.tz - f.z) / fl, vy: vy0, gravity: g, yaw: p.ca, life: fl + 4, shape: null, bounds: { type: 'none' }, despawnOnHit: false, hit: null,
            visual: { id: 'aqua_car', fly: fl, roll: true, ang: p.ca } });
          p.cvy = .34; p.bail = true; f.ground = false; f.coyote = 0; f.vy = p.cvy;
          sim.emit(m, { type: 'car_launch', id: f.id, x: f.x, y: f.y, z: f.z, ang: p.ca, tx: p.tx, tz: p.tz, frames: fl });
          sim.emit(m, { type: 'car_bail', id: f.id, x: f.x, y: f.y, z: f.z });
          sim.emit(m, { type: 'shake', amount: .5, scope: 'global', ids: [f.id] });
        }
        if (u === F.ramp + Math.floor(F.fly * .55)) sayId(m, f, 'land');
      }
    },
    /* the car lands on the marked spot: a big aqua shockwave and tires flying; he lands in a hero pose with a beer */
    finish(m, f, c) {
      const F = c.finale, p = f.p, em = { id: m.nextId++, ability: 'highway_to_hell', owner: f.id, t: 0, x: p.tx, y: p.ty, z: p.tz, hit: {} };
      for (const e of m.entities) if (e.ultOf === f.id && e.visual && e.visual.id === 'aqua_car') e.life = 1;
      m.emitters.push(em);
      sim.emit(m, { type: 'car_crash', id: f.id, x: p.tx, y: p.ty, z: p.tz, radius: F.radius, expand: F.expand });
      sim.emit(m, { type: 'shake', amount: F.shake, scope: 'global', ids: [f.id] });
      sim.emit(m, { type: 'ult_music_cue', owner: f.id, cue: 'finale' });
      for (let i = 0; i < F.tires; i++) {                                                                // cosmetic tires fly out (no damage: the shockwave is the hit)
        const a = (i / F.tires) * Math.PI * 2 + m.rng() * .6;
        makeTire(m, f, { T: defOf(f).ranged.tire, x: p.tx, y: p.ty + .6, z: p.tz, dx: Math.sin(a), dz: Math.cos(a), speed: F.tire.speed, max: F.tire.rollMax, vy: .22 + m.rng() * .12, life: F.tire.life, ult: true, ghost: true });
      }
      p.ultOn = false; p.adr = F.endAdr; p.quiet = 0; p.celT = F.celebrate; p.combatT = 0;
      p.counterT = 0; p.cvy = 0;
      sim.emit(m, { type: 'aqua_hero', id: f.id, x: f.x, y: f.y, z: f.z, frames: F.celebrate });
      sayId(m, f, 'sick', 'ult');
    },
    tickEmitter(m, em) {
      const f = m.fighters[em.owner], F = defOf(f).ultimate.finale;
      m.ultCtx = em.owner;
      em.t++;
      const r = 1.5 + (F.radius - 1.5) * Math.min(1, em.t / F.expand);
      if (em.t % 2 === 0) sim.emit(m, { type: 'car_wave', id: f.id, x: em.x, y: em.y, z: em.z, radius: r, k: em.t / F.expand });
      for (const o of m.fighters) {
        if (o === f || !sim.alive(o) || o.inv > 0 || em.hit[o.id]) continue;
        const dx = o.x - em.x, dz = o.z - em.z, d = Math.hypot(dx, dz);
        if (d > r + .3 || Math.abs(o.y + 1 - (em.y + 1.5)) > F.vertical) continue;
        em.hit[o.id] = 1;
        sim.resolveHit(m, f, o, { damage: F.damage, dir: d > .05 ? { x: dx / d, z: dz / d } : { x: 0, z: 1 }, knockback: F.knockback, lift: F.lift, stun: F.stun, strength: 'ultimate', fx: 'aqua_crash', melee: false, hitstop: 6,
          shield: { damage: F.damage * 2.4, push: .08, breakStun: 90, meterGain: 0 }, shake: { amount: .9, scope: 'involved', onShield: true } });
      }
      if (em.t === 46) { sim.emit(m, { type: 'ult_music', on: false, owner: f.id }); }
      m.ultCtx = null;
      return !sim.alive(f) || em.t >= F.expand + 50;
    },
    /* knocked out / eliminated mid-ultimate: the car, the tires and the music all go (the engine wipes f.p on a KO) */
    onOwnerKO(m, f) {
      cleanUlt(m, f);
      sim.emit(m, { type: 'ult_music', on: false, owner: f.id, ko: true });
      sim.emit(m, { type: 'car_end', id: f.id, ko: true, x: f.x, y: f.y, z: f.z });
    }
  });

  /* ---------------- AI profile: an aerial harasser ---------------- */
  LR.aiProfiles.register('aqua', Object.freeze(Object.assign({}, LR.aiProfiles.get('default'), {
    meleeRange: 2.5, closeSlow: 1.2, heavyW: .2, comboW: .6, grabW: .05, backoffW: .06, dodgeAwayW: .09, heavyHold: [2, 6],
    keep: 0, shoot: [3, 9], shootProb: .0, tapChance: .35, decideCd: [9, 22],
    airAttackProb: .22, jumpProb: .018, hopUpProb: .12, hopUpHeight: 1.1,
    splashRange: 6, splashProb: .03, rangedMin: 3.5, rangedMax: 11, rangedProb: .035,
    specialProb: .012, specialWhen: (f, d) => d < 5,
    special2Prob: .015, special2When: (f, d) => d > 3 && d < 9,
    ultRange: 14, ultProb: .08
  })));
})();
