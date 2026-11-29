/* ==== characters/neon_llama/abilities.js — Neon Llama's abilities (PURE) ====
   Plain data manipulation only (entities / emitters / cutscene): no meshes, no DOM, no Math.random (seeded m.rng).
     power_chord_momentum  passive: Built Different (extra Momentum for combos; the 8% knockback resistance is in his stats) + the MOMENTUM meter (levels, gains with per-source gaps, decay, voice)
     power_chord           E  a readable windup, then a neon SOUNDWAVE travels toward the target and bursts on impact (hits several fighters); EMPOWERED at 75+ and then spends Momentum
     lettuce_wedge         Q  an iceberg wedge: aimable, throwable in the air, a short cooldown, an occasional disgusted look
     croc_toss             G  a Croc that bounces off the floor and platforms (visible disgust); a short disruption
     guitar_boost          V  the guitar points the other way and a chord blasts him in the held direction (recovery: once per airtime, a lock, a trail, minor damage nearby)
     pt_cruiser_swarm      F  cutscene (the mandatory line) -> 23 cars in three WARNED phases under full control -> THE KING CRUISER off a ramp onto a marked target (24 vehicles)
   Neon is never hit by his own vehicles (entities and areas never hit their owner). Every vehicle hit goes through the summoned-attacker limiter (`mn`): no stun-locks.
   Flatulence is Green's and corn-vomiting is Red's: neither is here. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, U = LR.util;
  const defOf = f => sim.defOf(f);
  const clamp = U.clamp;
  const ri = (m, a, b) => a + Math.floor(m.rng() * (b - a + 1));
  const floorTop = (m, x, z) => { const v = sim.floorBelow(m, { x, y: 7, z }); return v === -Infinity ? 0 : v; };
  const evAt = (m, f, type, extra) => sim.emit(m, Object.assign({ type, id: f.id, x: f.x, y: f.y, z: f.z }, extra || {}));
  const dirOf = (f, n) => (n && n.aim && (n.aim.x || n.aim.z)) ? (() => { const l = Math.hypot(n.aim.x, n.aim.z); return { x: n.aim.x / l, z: n.aim.z / l }; })() : { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) };
  const foesOf = (m, f) => sim.foesOf(m, f);
  const levelOf = (P, v) => { let l = 0; for (let i = 0; i < P.levels.length; i++) if (v >= P.levels[i].at) l = i; return l; };
  const empowered = f => f.p.mom != null && f.p.mom >= defOf(f).passive.mom.empowerAt;

  /* ---------------- voice: a shared cooldown, never the same line twice in a row ---------------- */
  function say(m, f, group, force) {
    const V = defOf(f).passive.voice, p = f.p;
    if (!force && p.lineCd > 0) return false;
    const ids = V.groups[group]; if (!ids || !ids.length) return false;
    let id = ids[ri(m, 0, ids.length - 1)];
    if (id === p.lastLine) { if (ids.length > 1) id = ids[(ids.indexOf(id) + 1) % ids.length]; else if (!force) return false; }
    p.lastLine = id; p.lineCd = ri(m, V.cd[0], V.cd[1]);
    sim.emit(m, { type: 'neon_line', id: f.id, line: id, text: V.lines[id], group, x: f.x, y: f.y, z: f.z });
    return true;
  }

  /* ---------------- the Momentum meter ---------------- */
  function addMom(m, f, amount) {
    const M = defOf(f).passive.mom, p = f.p, before = p.mom || 0;
    p.mom = clamp(before + amount, 0, M.max); if (amount > 0) p.quiet = 0; return p.mom - before;
  }
  /* a gain from a named source: a per-source gap (anti-farming) */
  function gain(m, f, src, amount) {
    const M = defOf(f).passive.mom, p = f.p; if (p.mom == null) return 0;
    if (p.gcd[src] > 0) return 0;
    p.gcd[src] = M.gap[src] || 0;
    const g = addMom(m, f, amount != null ? amount : M.gain[src]); p.combatT = M.combatFrames;
    if (g > 0) sim.emit(m, { type: 'mom_gain', id: f.id, src, amount: g, mom: p.mom, x: f.x, y: f.y + 1.2, z: f.z });
    return g;
  }
  const GAINS = { neon_1: 'jab', neon_2: 'hook', neon_3: 'finisher', neon_chord: 'guitar', neon_boost: 'guitar', neon_lettuce: 'lettuce', neon_croc: 'croc' };

  LR.abilities.register('power_chord_momentum', {
    slots: ['passive'],
    addMom, say, levelOf, empowered,
    tick(m, f, c) {
      const p = f.p, M = c.mom;
      if (!p.init) {
        p.init = true; p.mom = p.mom != null ? p.mom : M.start; p.lvl = levelOf(c, p.mom); p.gcd = {}; p.combatT = 0; p.quiet = 0; p.lineCd = 240; p.lastLine = '';
        p.perfCd = 0; p.boostLock = 0; p.ultOn = false; p.chordAim = null; p.gestAt = ri(m, c.cosmetic.gestureAfter[0], c.cosmetic.gestureAfter[1]);
      }
      for (const k of ['lineCd', 'combatT', 'perfCd', 'boostLock']) if (p[k] > 0) p[k]--;
      for (const k in p.gcd) if (p.gcd[k] > 0) p.gcd[k]--;
      /* quiet decay: hiding is never rewarded */
      const [near, nd] = sim.nearest(m, f);
      if (near && nd < 8 && p.combatT > 0) p.quiet = 0; else p.quiet++;
      if (p.quiet > M.decay.after && p.mom > 0 && !p.ultOn) p.mom = Math.max(0, p.mom - M.decay.perSecond / 60);
      const lvl = levelOf(c, p.mom);
      if (lvl !== p.lvl) { sim.emit(m, { type: 'mom_level', id: f.id, level: lvl, name: c.levels[lvl].name, up: lvl > p.lvl, x: f.x, y: f.y, z: f.z }); p.lvl = lvl; }
      /* move bookkeeping: cosmetic cues for the renderer */
      const a = f.state === 'attack' && f.act, mv = a && a.move;
      if (mv && a.t === 1) {
        if (mv.id === 'power_chord') { evAt(m, f, 'chord_pull', { frames: mv.windup, emp: empowered(f), lvl }); if (m.rng() < .35) say(m, f, 'chord'); }
        else if (mv.id === 'croc_toss') evAt(m, f, 'croc_pull', { frames: mv.windup });
        else if (mv.id === 'guitar_boost') evAt(m, f, 'boost_pull', { frames: mv.windup, air: !f.ground });
      }
      if (f.state === 'neutral' && f.ground && f.idleT >= p.gestAt && f.tauntT <= 0 && !p.ultOn) { say(m, f, 'idle'); p.gestAt = f.idleT + ri(m, c.cosmetic.gestureAfter[0], c.cosmetic.gestureAfter[1]); }
    },
    onDealt(m, f, tgt, h) {
      const M = defOf(f).passive.mom, p = f.p; if (p.mom == null) return;
      p.combatT = M.combatFrames;
      const src = GAINS[h.fx];
      if (src) {
        gain(m, f, src);
        if (src === 'hook' || src === 'finisher') gain(m, f, 'chain');                                  // Built Different: a successful COMBINATION is worth extra
      } else if (h.melee && h.strength !== 'ultimate') gain(m, f, 'move');
    },
    beforeTaken(m, f, att, h) { const p = f.p; if (p && p.mom != null) { p.combatT = defOf(f).passive.mom.combatFrames; p.quiet = 0; } },
    onEvent(m, f, ev, c) {
      const p = f.p; if (p.mom == null) return;
      if (ev.type === 'shield_hit' && ev.target === f.id) {
        gain(m, f, 'block');
        if (ev.perfect) {                                                                              // a perfectly timed block: more Momentum and a small musical shockwave (on a cooldown)
          gain(m, f, 'perfect');
          if (p.perfCd <= 0) {
            p.perfCd = c.mom.perfect.cooldown; evAt(m, f, 'neon_wave', { radius: c.mom.perfect.radius });
            sim.areaHit(m, f, f.x, f.y + 1, f.z, c.mom.perfect, { x: Math.sin(f.ang), z: Math.cos(f.ang) });
          }
        }
      } else if (ev.type === 'ko' && ev.by === f.id && ev.id !== f.id) { gain(m, f, 'ko'); say(m, f, 'ko', true); }
    }
  });

  /* ---------------- E: Power Chord ---------------- */
  LR.abilities.register('power_chord', {
    slots: ['splash'],
    canStart(m, f) { return f.state === 'neutral'; },
    start(m, f, c, n) {
      const mv = { id: 'power_chord', animation: c.animation, windup: c.windup, active: 0, recovery: c.endLag, hit: null, fire: { ability: 'power_chord', at: [c.fireAt] } };
      f.p.chordAim = dirOf(f, n);
      sim.beginMove(m, f, n, 'chord', mv, { assist: 2 });
      f.atkAng = Math.atan2(f.p.chordAim.x, f.p.chordAim.z); f.faceWant = f.atkAng;
    },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).splash, P = defOf(f).passive, p = f.p, L = P.levels[p.lvl || 0], E = P.mom.emp, W = c.wave;
      const emp = empowered(f), d = p.chordAim || dirOf(f, n);
      const dmgMul = 1 + L.guitar, kbMul = 1 + (emp ? E.knockback : 0), rMul = 1 + (emp ? E.radius : 0);
      const burst = Object.assign({}, c.burst, { damage: c.burst.damage * dmgMul, radius: c.burst.radius * rMul, knockback: { base: c.burst.knockback.base * kbMul, scale: c.burst.knockback.scale * kbMul }, onExpire: false });
      if (emp) { p.mom = Math.max(0, p.mom - P.mom.spend.chord); evAt(m, f, 'mom_spend', { amount: P.mom.spend.chord }); }                  // an EMPOWERED chord spends some Momentum
      const life = Math.round(W.life * (1 + L.range));
      const e = sim.spawnEntity(m, { type: 'linear', owner: f.id, x: f.x + d.x * W.spawnForward, y: f.y + W.spawnHeight, z: f.z + d.z * W.spawnForward, vx: d.x * W.speed, vz: d.z * W.speed, yaw: Math.atan2(d.x, d.z), life,
        shape: { type: 'cylinder', radius: W.radius, yMin: W.yMin, yMax: W.yMax }, hit: null, bounds: { type: 'radial', margin: 6 }, despawnOnHit: false, explode: burst, visual: { id: 'neon_wave', lvl: p.lvl || 0, emp, life } });
      evAt(m, f, 'chord_fire', { dx: d.x, dz: d.z, lvl: p.lvl || 0, emp });
      return e;
    }
  });

  /* ---------------- Q: Lettuce Wedge ---------------- */
  LR.abilities.register('lettuce_wedge', {
    slots: ['ranged'],
    start(m, f, c, n) {
      const d = dirOf(f, n); f.ang = Math.atan2(d.x, d.z);
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x: f.x + d.x * c.spawnForward, y: f.y + c.spawnHeight, z: f.z + d.z * c.spawnForward, vx: d.x * c.speed, vz: d.z * c.speed, yaw: f.ang, life: c.life,
        shape: c.shape, bounds: { type: 'radial', margin: 10 }, despawnOnHit: true, visual: { id: c.visual.id, kind: 'iceberg', spin: c.visual.spin || null },
        hit: sim.makeHit(c, { fx: c.fx, melee: false }) });
      evAt(m, f, 'lettuce_throw', { dx: d.x, dz: d.z, air: !f.ground });
      if (m.rng() < c.disgustChance) evAt(m, f, 'neon_disgust', { what: 'lettuce' });                    // he looks disgusted holding it, now and then
      if (m.rng() < .22) say(m, f, 'lettuce');
    }
  });

  /* ---------------- G: Croc Toss ---------------- */
  LR.abilities.register('croc_toss', {
    slots: ['special'],
    canStart(m, f) { return f.state === 'neutral'; },
    start(m, f, c, n) {
      const mv = { id: 'croc_toss', animation: c.animation, windup: c.windup, active: 0, recovery: c.endLag, hit: null, fire: { ability: 'croc_toss', at: [c.fireAt] } };
      f.p.crocAim = dirOf(f, n); sim.beginMove(m, f, n, 'croc', mv, { assist: 1.5 });
      f.atkAng = Math.atan2(f.p.crocAim.x, f.p.crocAim.z); f.faceWant = f.atkAng;
      evAt(m, f, 'neon_disgust', { what: 'croc' });                                                      // he is visibly disgusted whenever he touches the Croc
    },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).special, K = c.croc, d = f.p.crocAim || dirOf(f, n);
      const hit = sim.makeHit(K, { fx: K.fx, melee: false });
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x: f.x + d.x * .9, y: f.y + 1.3, z: f.z + d.z * .9, vx: d.x * K.speed, vz: d.z * K.speed, vy: K.vy, gravity: K.gravity, yaw: Math.atan2(d.x, d.z), life: K.life,
        bounds: { type: 'radial', margin: 8 }, despawnOnHit: true, shape: { type: 'cylinder', radius: K.radius, yMin: -.6, yMax: 1.4 }, hit,
        bounce: { max: K.bounces, e: .78, keep: K.keep, ev: 'croc_bounce', endEv: 'croc_end' }, visual: { id: 'croc', variant: ri(m, 0, 5) } });
      evAt(m, f, 'croc_throw', { dx: d.x, dz: d.z });
      if (m.rng() < .5) say(m, f, 'croc');
    }
  });

  /* ---------------- V: Guitar Boost ---------------- */
  function launchDir(m, f, n) {
    const R = m.arena.radius, air = !f.ground, r = Math.hypot(f.x, f.z);
    let d, up = n && n.aim && n.aim.y != null ? clamp(n.aim.y, 0, 1) : 0;
    if (n && Math.hypot(n.mx, n.mz) > .2) { d = { x: n.mx, z: n.mz }; if (air && (r > R * .9 || f.y < -2)) up = Math.max(up, .5); }
    else if (air && (r > R * .75 || f.y < -1)) { d = { x: -f.x / (r || 1), z: -f.z / (r || 1) }; up = Math.max(up, .6); }       // no stick while recovering: head home, and up
    else d = { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) };
    const L = Math.hypot(d.x, d.z) || 1; return { x: d.x / L, z: d.z / L, up };
  }
  LR.abilities.register('guitar_boost', {
    slots: ['special2'],
    canStart(m, f) { return f.state === 'neutral' && !(f.p.boostLock > 0) && (f.ground || !f.airAbil); },                   // once per airtime (the shared recovery rule)
    start(m, f, c, n) {
      if (!f.ground) f.airAbil = true;
      const d = launchDir(m, f, n); f.p.boost = d; f.atkAng = Math.atan2(d.x, d.z); f.p.boostLock = c.lock + c.windup + c.frames;
      const at = []; for (let k = 0; k < c.frames; k++) at.push(c.windup + k);
      const mv = { id: 'guitar_boost', animation: c.animation, windup: c.windup, active: 0, recovery: Math.max(c.lock, c.frames), landingLag: c.landingLag, hit: null, fire: { ability: 'guitar_boost', at } };
      sim.beginMove(m, f, n, 'boost', mv, { assist: 0 });
      f.atkAng = Math.atan2(d.x, d.z); f.faceWant = f.atkAng;
    },
    fire(m, f, a, mv, i) {
      const c = defOf(f).special2, p = f.p, d = p.boost || { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng), up: 0 };
      if (i === 0) {
        f.inv = Math.max(f.inv, c.inv); evAt(m, f, 'boost_launch', { dx: d.x, dz: d.z, up: d.up });
        sim.areaHit(m, f, f.x - d.x * .8, f.y + 1, f.z - d.z * .8, c.push, { x: -d.x, z: -d.z });                       // the chord's blast behind him: minor damage to anyone close
        if (m.rng() < .3) say(m, f, 'chord');
      }
      f.vx = d.x * c.speed; f.vz = d.z * c.speed; f.vy = c.up * (.4 + d.up); f.noGrav = true; f.ground = false;
      if (i % 2 === 0) evAt(m, f, 'boost_trail', { dx: d.x, dz: d.z });                                                // a neon soundwave trail
      if (i === c.frames - 1) { f.vx *= .3; f.vz *= .3; f.noGrav = false; }                                          // the boost ends: no endless drift
    }
  });

  /* ======================= F: P.T. Cruisers Attack! ======================= */
  const ult = f => defOf(f).ultimate;
  const ultEnts = (m, f) => m.entities.filter(e => e.ultOf === f.id);

  /* the whole schedule is planned once, from the seeded rng: when each car spawns, from where and what it looks like */
  function planSwarm(m, f, S) {
    const bag = []; const shuffle = () => { const a = []; for (let i = 0; i < S.variants; i++) a.push(i); for (let i = a.length - 1; i > 0; i--) { const j = ri(m, 0, i); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    const plan = []; let vi = 0, pool = shuffle();
    const nextVariant = () => { if (vi >= pool.length) { pool = shuffle(); vi = 0; } return pool[vi++]; };
    S.phases.forEach((P, pi) => {
      const platIdx = {}; if (sim.majorPlatforms(m).length) for (let k = 0; k < P.platformCars; k++) platIdx[Math.floor(P.count * (k + 1) / (P.platformCars + 1))] = true;
      for (let k = 0; k < P.count; k++) {
        let ang;
        if (P.pairs) { const axis = Math.floor(k / 2) % 2; const sgn = k % 2 ? -1 : 1; ang = axis ? (sgn > 0 ? 0 : Math.PI) : (sgn > 0 ? Math.PI / 2 : -Math.PI / 2); }       // the first cars enter from OPPOSITE sides
        else ang = ri(m, 0, P.dirs - 1) * (Math.PI * 2 / P.dirs);
        const at = P.from + (P.pairs ? Math.floor(k / 2) * 2 * P.every : k * P.every);
        plan.push({ at, phase: pi, ang, variant: nextVariant(), platform: !!platIdx[k], hop: P.hop, mirror: P.pairs && k % 2 === 1, geo: null, warned: false, done: false });
      }
    });
    plan.sort((a, b) => a.at - b.at);
    return plan;
  }
  /* the lane (warned on the floor 36 frames before the car spawns): aimed at a fighter most of the time */
  function laneOf(m, f, S, it, prev) {
    const R = m.arena.radius, foes = foesOf(m, f);
    if (it.platform) {
      const q = sim.majorPlatforms(m)[ri(m, 0, sim.majorPlatforms(m).length - 1)], alongX = m.rng() < .5, sgn = m.rng() < .5 ? 1 : -1;
      const dx = alongX ? sgn : 0, dz = alongX ? 0 : sgn, half = alongX ? q.hw : q.hd, side = alongX ? q.hd : q.hw, s = (m.rng() * 2 - 1) * Math.max(0, side - 1.7);
      const len = half * 2 + 3;
      return { x0: q.x - dx * (half + 1.2) + (alongX ? 0 : s), z0: q.z - dz * (half + 1.2) + (alongX ? s : 0), y: q.top, dx, dz, len, speed: S.platformSpeed, platform: true, life: Math.ceil(len / S.platformSpeed) + 4 };
    }
    const dx = Math.sin(it.ang), dz = Math.cos(it.ang), px = -dz, pz = dx, L = R + S.spawnMargin;
    let s;
    if (it.mirror && prev != null) s = -prev;
    else if (foes.length && m.rng() < S.aimChance) { const o = foes[ri(m, 0, foes.length - 1)]; s = clamp(o.x * px + o.z * pz, -S.laneWidth / 2, S.laneWidth / 2); }
    else s = (m.rng() - .5) * S.laneWidth;
    return { x0: -dx * L + px * s, z0: -dz * L + pz * s, y: 0, dx, dz, len: L * 2, speed: S.speed, platform: false, life: null, s };
  }
  function spawnCar(m, e, it) {
    const S = e.params, g = it.geo, f = m.fighters[e.owner];
    const car = sim.spawnEntity(m, { type: 'linear', owner: e.owner, emitter: e.id, x: g.x0, y: g.y, z: g.z0, vx: g.dx * g.speed, vz: g.dz * g.speed, yaw: Math.atan2(g.dx, g.dz), life: g.life,
      shape: S.shape, bounds: g.platform ? { type: 'none' } : { type: 'box', margin: S.boundsMargin }, despawnOnHit: false,
      visual: { id: S.visual.id, variant: it.variant, hop: !!it.hop, platform: g.platform }, hit: sim.makeHit(S.hit, { strength: 'ultimate', fx: S.hit.fx }) });
    car.mn = S.hit.mn; car.ultOf = f.id;
    sim.emit(m, { type: 'car_spawn', id: car.id, owner: e.owner, x: g.x0, y: g.y, z: g.z0, dx: g.dx, dz: g.dz, variant: it.variant, platform: g.platform, hop: !!it.hop });
  }

  /* the King Cruiser: a ramp, a marked target, a launch, a crash */
  function kingTarget(m, f, F) {
    const R = m.arena.radius, foes = foesOf(m, f); let tx = 0, tz = 0;
    if (foes.length) { const o = foes[ri(m, 0, foes.length - 1)]; tx = o.x; tz = o.z; } else { tx = f.x; tz = f.z; }
    const r = Math.hypot(tx, tz), lim = R - 1.5; if (r > lim) { tx *= lim / r; tz *= lim / r; }
    return { x: tx, z: tz, y: floorTop(m, tx, tz) };
  }
  function launchKing(m, f, e) {
    const F = e.fin, T = F.target, r = Math.hypot(T.x, T.z), ux = r > 1 ? T.x / r : Math.sin(f.ang + Math.PI), uz = r > 1 ? T.z / r : Math.cos(f.ang + Math.PI);
    const R = m.arena.radius, sx = -ux * (R + F.rampDist), sz = -uz * (R + F.rampDist), sy = F.rampHeight, TT = F.fall;
    const vy = (T.y - sy) / TT + F.gravity * (TT + 1) / 2;
    const ex = Object.assign({}, F, { onExpire: false });
    const k = sim.spawnEntity(m, { type: 'linear', owner: f.id, emitter: e.id, x: sx, y: sy, z: sz, vx: (T.x - sx) / TT, vz: (T.z - sz) / TT, vy, gravity: F.gravity, yaw: Math.atan2(T.x - sx, T.z - sz), life: TT + 60,
      shape: { type: 'cylinder', radius: .05, yMin: -.05, yMax: .05 }, hit: null, bounds: { type: 'none' }, despawnOnHit: false, explode: ex, visual: { id: 'neon_king', flight: TT } });
    k.ultOf = f.id; e.kingId = k.id; e.launched = true;
    evAt(m, f, 'neon_final_chord', { x: f.x, z: f.z });
  }

  LR.abilities.register('pt_cruiser_swarm', {
    slots: ['ultimate'],
    start(m, f, c) {
      f.p.ultOn = true;
      m.cutscene = { owner: f.id, t: 0, frames: c.cutscene.frames };
      sim.emit(m, { type: 'cutscene_start', owner: f.id, character: f.character });
    },
    cutsceneTick(m, f, c, t) {
      const S = c.cutscene;
      if (t === 1) evAt(m, f, 'ult_duck');                                       // the normal battlefield music fades
      if (t === S.lightsFrom) evAt(m, f, 'neon_lights');                         // neon-green lighting surrounds him
      if (t === S.fistsAt) evAt(m, f, 'neon_fists');                             // he raises his fists
      if (t === S.feedbackAt) evAt(m, f, 'neon_feedback');                       // guitar feedback builds
      if (t === S.lineAt) sim.emit(m, { type: 'ult_line', owner: f.id, id: 'neon_ult', text: S.dialogue, x: f.x, y: f.y, z: f.z });      // the MANDATORY line, exact
    },
    cutsceneEnd(m, f, c) {
      if (!sim.alive(f) && f.stocks <= 0) return;
      const S = c.swarm;
      m.emitters.push({ id: m.nextId++, ability: 'pt_cruiser_swarm', owner: f.id, t: 0, n: 0, params: S, fin: Object.assign({}, c.finale), plan: planSwarm(m, f, S), ph: -1, horn: 0, launched: false, kingId: null, impactT: -1 });
      sim.emit(m, { type: 'ult_music', on: true, beat: c.music.beat, bpm: c.music.bpm, owner: f.id });
      sim.emit(m, { type: 'cutscene_end', owner: f.id });
    },
    tickEmitter(m, e) {
      const f = m.fighters[e.owner], S = e.params, F = e.fin, t = e.t++;
      if (!f || f.stocks <= 0) { for (const x of ultEnts(m, f || { id: e.owner })) x.life = 1; return true; }
      /* phases */
      let ph = -1; S.phases.forEach((P, i) => { if (t >= P.from) ph = i; });
      if (ph !== e.ph) { e.ph = ph; sim.emit(m, { type: 'ult_phase', id: f.id, ph: ph + 1, name: S.phases[ph].name, x: f.x, y: f.y, z: f.z }); }
      /* warn, then spawn, every planned car */
      let lastS = null;
      for (const it of e.plan) {
        if (it.done) continue;
        if (!it.warned && t >= it.at - S.warn) {
          it.warned = true;
          const prev = e.plan.find(o => o !== it && o.geo && o.at === it.at && !o.platform);
          it.geo = laneOf(m, f, S, it, prev && prev.geo ? prev.geo.s : null);
          sim.emit(m, { type: 'car_warn', owner: f.id, x: it.geo.x0, y: it.geo.y, z: it.geo.z0, dx: it.geo.dx, dz: it.geo.dz, len: it.geo.len, half: S.shape.hx + .3, frames: Math.max(1, it.at - t), platform: it.geo.platform, variant: it.variant });
        }
        if (it.warned && t >= it.at) { it.done = true; spawnCar(m, e, it); e.n++; }
      }
      /* the horns (cosmetic cue; seeded) */
      if (t % S.hornEvery === 0 && ultEnts(m, f).some(x => x.visual && x.visual.id === S.visual.id) && m.rng() < S.hornChance * 3) sim.emit(m, { type: 'car_horn', owner: f.id });
      /* THE KING CRUISER */
      if (t === F.warnAt) {
        F.target = kingTarget(m, f, F); const T = F.target;
        sim.emit(m, { type: 'king_target', owner: f.id, x: T.x, y: T.y, z: T.z, radius: F.radius, frames: F.warn });
        const r = Math.hypot(T.x, T.z), ux = r > 1 ? T.x / r : Math.sin(f.ang + Math.PI), uz = r > 1 ? T.z / r : Math.cos(f.ang + Math.PI), R = m.arena.radius;
        const ramp = sim.spawnEntity(m, { type: 'linear', owner: f.id, emitter: e.id, x: -ux * (R + F.rampDist), y: F.rampHeight - 2, z: -uz * (R + F.rampDist), vx: 0, vz: 0, yaw: Math.atan2(ux, uz), life: F.warn + 80, shape: null, hit: null, bounds: { type: 'none' }, despawnOnHit: false, visual: { id: 'neon_ramp' } });
        ramp.ultOf = f.id;
      }
      if (t === F.warnAt + F.warn - F.fall && !e.launched) launchKing(m, f, e);
      if (e.launched && e.impactT < 0 && !m.entities.some(x => x.id === e.kingId)) { e.impactT = t; sim.emit(m, { type: 'king_impact', owner: f.id, x: F.target.x, y: F.target.y, z: F.target.z, radius: F.radius }); }
      if (e.impactT >= 0) {
        const a = t - e.impactT;
        if (a === F.shirtAt) evAt(m, f, 'neon_shirt');                              // he casually adjusts his shirt and holds up the guitar
        if (a === F.musicOutAt) sim.emit(m, { type: 'ult_music', on: false, owner: f.id });
        if (a >= F.tail && !m.entities.some(x => x.emitter === e.id)) { f.p.ultOn = false; sim.emit(m, { type: 'ult_restore', id: f.id }); return true; }
      }
      return false;
    },
    onOwnerKO(m, f) {
      m.emitters = m.emitters.filter(e => !(e.owner === f.id && e.ability === 'pt_cruiser_swarm'));
      for (const x of ultEnts(m, f)) x.life = 1;
      f.p.ultOn = false;
      sim.emit(m, { type: 'ult_music', on: false, owner: f.id, ko: true });
      sim.emit(m, { type: 'ult_restore', id: f.id, ko: true });
    }
  });

  /* ---------------- AI: a confident brawler (combos, lettuce at range, Croc now and then, the chord at mid range, the boost to get home) ---------------- */
  LR.aiProfiles.register('neon', Object.freeze(Object.assign({}, LR.aiProfiles.get('default'), {
    meleeRange: 2.4, shoot: [3, 10], shootProb: .04, rangedMin: 3.5, rangedMax: 11, rangedProb: .04,
    splashRange: 9, splashProb: .03, specialProb: .012, specialWhen: (f, d) => d > 3 && d < 9, special2Prob: 0,
    ultRange: 14, ultProb: .08, decoyFool: 0
  })));
})();
