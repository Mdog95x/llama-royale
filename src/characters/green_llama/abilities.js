/* ==== characters/green_llama/abilities.js — Green Llama's abilities (PURE) ====
   Plain data manipulation only (entities / emitters / cutscene): no meshes, no DOM, no Math.random (seeded m.rng).
     natural_speed       passive: the GAS METER (internal key `rage`: builds while he moves fast and fights), levels, momentum, gestures, voice
     beerless_breakdown  hold LMB: Turbo Smash's shockwave event (damage / knockback scaling by Gas is in the passive's beforeHit)
     emergency_beer      G  Liquid Fuel: chug for +Gas, a speed boost and toughness, then throw the can (Beer Bullet)
     crop_duster         Q  a fast dash that drops gas clouds (an emitter with cheap sphere checks, never per-particle damage)
     fart_propulsion     E  a rocket dash (aim up in the air to recover; once per airtime, shared with Crop Duster)
     gas_counter         shield tap: a counter window that cancels the incoming hit and blasts everyone nearby
     goy_blast           F  ultimate: a chugged beer, a rumble, metal, then ROCKET RUNS across the arena (steerable, rams foes, bounces off the edge), a warned explosion
   Flatulence is a cartoon gimmick and is exclusive to this character. NO randomised inputs: random rolls pick WHAT is said / WHERE a cloud
   decorates the arena, never where Green goes or whether his controls respond. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, U = LR.util;
  const defOf = f => LR.characters.get(f.character);
  const clamp = U.clamp, lerp = (a, b, k) => a + (b - a) * k;
  const ri = (m, a, b) => a + Math.floor(m.rng() * (b - a + 1));
  const floorAt = (m, x, y, z) => { const v = sim.floorBelow(m, { x, y: y + 1.6, z }); return v === -Infinity ? 0 : v; };
  const foesOf = (m, f) => sim.foesOf(m, f);
  const levelOf = (P, r) => { let l = 0; for (let i = 0; i < P.levels.length; i++) if (r >= P.levels[i].at) l = i; return l; };
  const ease = q => q * q * (3 - 2 * q);

  /* ---------------- voice lines (never the same twice in a row, shared cooldown) ---------------- */
  function say(m, f, group, force) {
    const P = defOf(f).passive, p = f.p, V = P.voice, hi = group === 'rage';
    if (!force && ((hi ? p.rageCd : p.lineCd) > 0 || (!hi && p.lineCd > 0))) return false;
    const ids = V.groups[group]; if (!ids || !ids.length) return false;
    let id = ids[ri(m, 0, ids.length - 1)];
    if (id === p.lastLine) { if (ids.length > 1) id = ids[(ids.indexOf(id) + 1) % ids.length]; else if (!force) return false; }
    p.lastLine = id; if (hi) p.rageCd = ri(m, V.rageCd[0], V.rageCd[1]); else p.lineCd = ri(m, V.cd[0], V.cd[1]);
    sim.emit(m, { type: 'green_line', id: f.id, line: id, text: V.lines[id], group, x: f.x, y: f.y, z: f.z });
    return true;
  }
  const sayId = (m, f, id) => sim.emit(m, { type: 'green_line', id: f.id, line: id, text: defOf(f).passive.voice.lines[id], group: 'ult', x: f.x, y: f.y, z: f.z });
  function addRage(m, f, amount) {
    const R = defOf(f).passive.rage, p = f.p, before = p.rage || 0;
    p.rage = clamp(before + amount, 0, R.max); return p.rage - before;
  }

  /* ---------------- passive: Natural Speed (+ the Rage Meter) ---------------- */
  LR.abilities.register('natural_speed', {
    slots: ['passive'],
    addRage, say, levelOf,
    tick(m, f, c) {
      const p = f.p, R = c.rage, B = defOf(f).special;
      if (p.rage == null) {
        p.rage = R.start; p.lvl = 0; p.lineCd = 150; p.rageCd = 300; p.lastLine = ''; p.momT = 0; p.drinkT = 0; p.relaxT = 0; p.counterT = 0; p.counterCd = 0;
        p.gest = null; p.gestT = 0; p.gestAt = ri(m, c.celebrate.idleAfter[0], c.celebrate.idleAfter[1]); p.celT = 0; p.musicOn = false; p.shake = 0;
      }
      for (const k of ['lineCd', 'rageCd', 'momT', 'drinkT', 'relaxT', 'counterCd', 'celT']) if (p[k] > 0) p[k]--;
      /* the GAS meter (internal key: rage) builds while he moves fast and fights; a beer (Liquid Fuel) makes it build faster; standing around lets it settle */
      const spd = Math.hypot(f.vx || 0, f.vz || 0), top = defOf(f).stats.speed;
      if (f.state !== 'ult') { if (spd > top * R.moveFrac) addRage(m, f, R.perSecond / 60 * (p.drinkT > 0 ? B.rateMult : 1)); else if (f.state === 'neutral' && spd < .02) addRage(m, f, -R.idleDecay / 60); }
      const lvl = levelOf(c, p.rage);
      if (lvl !== p.lvl) { sim.emit(m, { type: 'rage_level', id: f.id, level: lvl, name: c.levels[lvl].name, up: lvl > p.lvl, x: f.x, y: f.y, z: f.z }); p.lvl = lvl; }
      p.shake = 0;                                              // kept for save/replay compatibility: Green Llama no longer trembles
      const L = c.levels[lvl];
      f.mod.dmg = L.dmg; f.mod.atk = L.atk; { const fuel = p.drinkT > 0 ? (defOf(f).special.fuelSpeed || 0) : 0; f.mod.speed = Math.min(R.speedCap + fuel, L.speed + (p.momT > 0 ? R.momentum.speed : 0) + fuel); }   // Liquid Fuel: a beer is also a brief speed boost
      f.mod.res = L.res + (p.drinkT > 0 ? B.res : 0);
      /* Gas Counter window bookkeeping: a window that expires unused is a small disappointing fart */
      if (p.counterT > 0) { p.counterT--; if (p.counterT === 0 && f.state === 'attack' && f.act && f.act.move.id === 'gas_counter') sim.emit(m, { type: 'counter_fizzle', id: f.id, x: f.x, y: f.y, z: f.z }); }
      /* Fart Propulsion exhaust trail */
      const a = f.state === 'attack' && f.act, mv = a && a.move;
      if (mv && mv.id === 'fart_propulsion' && a.t > mv.windup && a.t <= mv.windup + mv.active && a.t % 2 === 0) sim.emit(m, { type: 'prop_trail', id: f.id, x: f.x, y: f.y, z: f.z, air: !f.ground, dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) });
      if (mv && mv.id === 'beerless_breakdown' && a.t === 1) { sim.emit(m, { type: 'breakdown_windup', id: f.id, frames: mv.windup, rage: p.rage, x: f.x, y: f.y, z: f.z }); if (p.rage >= 60) say(m, f, 'rage', true); else say(m, f, 'heavy'); }
      tickGesture(m, f, c);
      if (p.rage >= c.voice.rageFrom && f.state !== 'ult' && p.rageCd <= 0 && (f.state === 'attack' || f.idleT > 40)) say(m, f, 'rage');
      if (p.musicOn && !f.ultActive && !(m.cutscene && m.cutscene.owner === f.id)) { p.musicOn = false; sim.emit(m, { type: 'ult_music', on: false, owner: f.id }); }
    },
    /* Beerless Breakdown: more damage / knockback with Rage; Gas Counter / beer buff are in beforeTaken below */
    beforeHit(m, f, tgt, h) {
      if (h.fx !== 'breakdown') return h;
      const B = defOf(f).passive.breakdown, r = f.p.rage || 0;
      return Object.assign({}, h, { damage: h.damage * (1 + r * B.dmgPerRage), knockback: { base: h.knockback.base * (1 + r * B.kbPerRage), scale: h.knockback.scale * (1 + r * B.kbPerRage) } });
    },
    /* an INCOMING hit: the Gas Counter cancels it; a recent beer takes the edge off */
    beforeTaken(m, f, att, h) {
      const p = f.p; if (!p || p.rage == null || h.grab) return;
      if (p.counterT > 0 && f.state === 'attack' && f.act && f.act.move.id === 'gas_counter' && att && att !== f) { counterBlast(m, f, att); return false; }
      if (p.drinkT > 0 && h.damage) return Object.assign({}, h, { damage: h.damage * defOf(f).special.dmgTaken });
    },
    onDealt(m, f, tgt, h) {
      const P = defOf(f).passive, R = P.rage, p = f.p, fx = h.fx || '';
      if (fx === 'green_4') { addRage(m, f, R.gain.comboEnd); sim.emit(m, { type: 'combo_end', id: f.id, x: f.x, y: f.y, z: f.z }); say(m, f, 'combo'); }
      else if (fx === 'rush' || fx === 'propulsion') { p.momT = R.momentum.frames; sim.emit(m, { type: 'momentum', id: f.id, x: f.x, y: f.y, z: f.z }); }
    },
    onEvent(m, f, ev, c) {
      const p = f.p; if (p.rage == null) return;
      if (ev.type === 'perfect_dodge' && ev.id === f.id) { addRage(m, f, c.rage.gain.dodge); sim.emit(m, { type: 'rage_gain', id: f.id, why: 'dodge' }); }
      else if (ev.type === 'hit' && ev.target === f.id && !ev.armored) addRage(m, f, c.rage.gain.hurt);
      else if (ev.type === 'ko' && ev.by === f.id && ev.id !== f.id) { addRage(m, f, c.rage.gain.ko); say(m, f, 'ko', true); p.celT = 60; }
    }
  });

  /* idle gestures: casual beer, laughter, accidental toots, pocket checks, raised fists (cosmetic; the renderer reads f.p.gest) */
  function tickGesture(m, f, c) {
    const p = f.p, G = c.celebrate;
    if (p.gestT > 0) { p.gestT--; if (f.state !== 'neutral' || !f.ground || f.idleT < 2) { p.gestT = 0; p.gest = null; } else if (p.gestT === 0) p.gest = null; }
    else if (f.state === 'neutral' && f.ground && f.idleT >= p.gestAt && f.tauntT <= 0) {
      const K = [['beer', 'laugh', 'toot'], ['beer', 'laugh', 'toot'], ['beer', 'toot', 'laugh'], ['toot', 'laugh', 'beer']][p.lvl || 0], kind = K[ri(m, 0, K.length - 1)];   // laid-back gestures only
      p.gest = kind; p.gestT = ri(m, G.idleFrames[0], G.idleFrames[1]); p.gestAt = ri(m, G.idleAfter[0], G.idleAfter[1]); f.idleT = 0;
      sim.emit(m, { type: 'green_gesture', id: f.id, kind, x: f.x, y: f.y, z: f.z });
      if (kind === 'toot') { sim.emit(m, { type: 'toot', id: f.id, x: f.x, y: f.y, z: f.z }); say(m, f, 'toot'); } else if (kind === 'beer') say(m, f, 'beer'); else say(m, f, kind === 'rage' || kind === 'shake' ? 'rage' : 'idle');
    }
  }

  /* ---------------- Beerless Breakdown: the shockwave (cosmetic expanding ring; the strike itself is the move's melee hit) ---------------- */
  LR.abilities.register('beerless_breakdown', {
    slots: [],
    fire(m, f) { sim.emit(m, { type: 'breakdown_wave', id: f.id, x: f.x + Math.sin(f.atkAng) * 1.2, y: f.y, z: f.z + Math.cos(f.atkAng) * 1.2, rage: f.p.rage || 0, dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) }); }
  });

  /* ---------------- G: Emergency Beer ---------------- */
  LR.abilities.register('emergency_beer', {
    slots: ['special'],
    canStart(m, f) { return f.state === 'neutral' && f.ground; },
    start(m, f, c, n) {
      const mv = { id: 'emergency_beer', animation: c.animation, windup: c.windup, active: 0, recovery: c.recovery, hit: null, armorRank: c.armorRank, armorDmg: c.armorDmg, fire: { ability: 'emergency_beer', at: [c.fireAt] } };
      sim.beginMove(m, f, n, 'beer', mv, { assist: 0 });
      sim.emit(m, { type: 'beer_open', id: f.id, frames: c.windup, x: f.x, y: f.y, z: f.z });
    },
    fire(m, f) {
      const c = defOf(f).special, p = f.p, before = p.rage || 0;
      const dropped = -addRage(m, f, c.gain);                                                          // Liquid Fuel: a beer ADDS gas
      p.drinkT = c.buffFrames; p.relaxT = c.relaxFrames;
      sim.emit(m, { type: 'beer_drunk', id: f.id, from: before, to: p.rage, dropped, x: f.x, y: f.y, z: f.z });
      const sx = Math.sin(f.atkAng), sz = Math.cos(f.atkAng), C = c.can;
      sim.spawnEntity(m, { type: 'linear', owner: f.id, x: f.x + sx * .8, y: f.y + 1.4, z: f.z + sz * .8, vx: sx * C.speed, vz: sz * C.speed, vy: C.vy, gravity: C.gravity, yaw: f.atkAng, life: C.life,
        shape: { type: 'cylinder', radius: C.radius, yMin: -.5, yMax: 2 }, bounds: { type: 'radial', margin: 6 }, despawnOnHit: true, visual: { id: 'green_can' }, hit: sim.makeHit(C.hit, { fx: 'can', melee: false }) });
      say(m, f, 'beer', true);
    }
  });

  /* ---------------- Q: Crop Duster ---------------- */
  LR.abilities.register('crop_duster', {
    slots: ['ranged'],
    canStart(m, f) { return f.state === 'neutral' && (f.ground || !f.airAbil); },
    start(m, f, c, n) {
      const air = !f.ground; if (air) f.airAbil = true;
      let intent = n;
      if (Math.hypot(n.mx, n.mz) <= .2) intent = Object.assign({}, n, { mx: Math.sin(f.ang), mz: Math.cos(f.ang) });
      const total = c.windup + c.active, at = []; for (let k = c.windup + 1; k <= total; k += c.cloudEvery) at.push(k);
      const mv = { id: 'crop_duster', animation: c.animation, windup: c.windup, active: c.active, recovery: c.recovery, landingLag: c.landingLag, advance: { speed: c.speed, frames: total },
        float: air ? { frames: total, vy: c.floatVy } : null, steer: c.steer, hit: null, fire: { ability: 'crop_duster', at } };
      sim.beginMove(m, f, intent, 'duster', mv, { assist: 0 });
      sim.emit(m, { type: 'duster_start', id: f.id, x: f.x, y: f.y, z: f.z, air });
    },
    fire(m, f, a, mv, i) {
      const c = defOf(f).ranged;
      let em = m.emitters.find(e => e.owner === f.id && e.ability === 'crop_duster' && e.open);
      if (!em || i === 0) { if (em) em.open = false; em = { id: m.nextId++, ability: 'crop_duster', owner: f.id, t: 0, clouds: [], hitT: {}, hitN: {}, open: true }; m.emitters.push(em); }
      const x = f.x - Math.sin(f.atkAng) * .5, z = f.z - Math.cos(f.atkAng) * .5, y = f.ground ? floorAt(m, x, f.y, z) : f.y;
      em.clouds.push({ x, y, z, t: em.t });
      sim.spawnZone(m, f.id, x, y, z, { kind: 'gas', radius: c.cloudRadius, noSlip: true }, c.cloudLife, c.maxClouds, { id: 'green_gas', radius: c.cloudRadius, life: c.cloudLife, big: false });
      sim.emit(m, { type: 'duster_cloud', id: f.id, x, y, z, i, dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) });
    },
    /* the clouds hurt through ONE emitter: sphere checks against the (few) clouds, per-victim gap and cap (never per particle) */
    tickEmitter(m, em) {
      const f = m.fighters[em.owner], c = defOf(f).ranged;
      em.t++;
      if (em.t >= c.cloudLife + 30 || !sim.alive(f)) return true;
      if (em.t % c.tickEvery !== 0) return false;
      for (const o of m.fighters) {
        if (o === f || !sim.alive(o) || o.inv > 0 || (em.hitT[o.id] || 0) > em.t || (em.hitN[o.id] || 0) >= c.maxHitsPerVictim) continue;
        for (const q of em.clouds) {
          if (em.t - q.t > c.cloudLife) continue;
          const dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz);
          if (d > c.cloudRadius + .3 || o.y > q.y + c.vertical || o.y < q.y - 1.2) continue;               // jump over it (or dodge through it)
          em.hitT[o.id] = em.t + c.hitGap; em.hitN[o.id] = (em.hitN[o.id] || 0) + 1;
          sim.resolveHit(m, f, o, Object.assign({}, c.hit, { dir: d > .05 ? { x: dx / d, z: dz / d } : { x: 0, z: 1 }, melee: false, chip: true }));
          sim.emit(m, { type: 'gas_hit', id: f.id, target: o.id, x: o.x, y: o.y + 1, z: o.z });
          break;
        }
      }
      return false;
    }
  });

  /* ---------------- E: Fart Propulsion ---------------- */
  LR.abilities.register('fart_propulsion', {
    slots: ['splash'],
    canStart(m, f) { return f.state === 'neutral' && (f.ground || !f.airAbil); },                             // one air use per airtime (shared with Crop Duster)
    start(m, f, c, n) {
      const air = !f.ground, T = air ? c.air : c.ground;
      let intent = n, up = air && n.aim && n.aim.y != null ? clamp(n.aim.y, 0, 1) : 0;
      if (air) f.airAbil = true;
      if (Math.hypot(n.mx, n.mz) <= .2) {                                                                  // no stick: forward on the ground; toward home (and up) when recovering
        const r = Math.hypot(f.x, f.z);
        if (air && (r > m.arena.radius * .75 || f.y < -1)) { intent = Object.assign({}, n, { mx: -f.x / (r || 1), mz: -f.z / (r || 1) }); up = Math.max(up, .6); }
        else intent = Object.assign({}, n, { mx: Math.sin(f.ang), mz: Math.cos(f.ang) });
      } else if (air && (Math.hypot(f.x, f.z) > m.arena.radius * .9 || f.y < -2)) up = Math.max(up, .5);
      const total = T.windup + T.active;
      const mv = { id: 'fart_propulsion', animation: c.animation, windup: T.windup, active: T.active, recovery: T.recovery, landingLag: c.landingLag, advance: { speed: T.speed * (1 - .35 * up), frames: total },
        float: air ? { frames: total, vy: T.floatVy + up * T.up } : null, steer: c.steer, hit: null, up, fire: { ability: 'fart_propulsion', at: [T.windup + 1] } };
      sim.beginMove(m, f, intent, 'propel', mv, { assist: 0 });
      f.inv = Math.max(f.inv, c.inv || 0);
      sim.emit(m, { type: 'prop_start', id: f.id, air, up, x: f.x, y: f.y, z: f.z });
    },
    fire(m, f) {                                                                                           // the concentrated blast: opponents caught BEHIND him
      const B = defOf(f).splash.blast, bx = f.x - Math.sin(f.atkAng) * B.behind, bz = f.z - Math.cos(f.atkAng) * B.behind;
      sim.emit(m, { type: 'prop_blast', id: f.id, x: bx, y: f.y + .8, z: bz, dx: -Math.sin(f.atkAng), dz: -Math.cos(f.atkAng) });
      sim.areaHit(m, f, bx, f.y + 1, bz, B, { x: -Math.sin(f.atkAng), z: -Math.cos(f.atkAng) });
      say(m, f, 'prop');
    }
  });

  /* ---------------- shield tap: Gas Counter ---------------- */
  function counterBlast(m, f, att) {
    const C = defOf(f).shield.tapMove, p = f.p;
    p.counterT = 0; f.inv = Math.max(f.inv, C.guard);
    sim.emit(m, { type: 'counter_blast', id: f.id, attacker: att.id, x: f.x, y: f.y + .8, z: f.z, radius: C.blast.radius });
    sim.enter(m, f, 'neutral', null, true); f.comboIdx = 0; f.comboWindow = 0;
    sim.areaHit(m, f, f.x, f.y + 1, f.z, C.blast, { x: -Math.sin(f.ang), z: -Math.cos(f.ang) });
    say(m, f, 'counter', true);
  }
  LR.abilities.register('gas_counter', {
    slots: [],
    onTap(m, f, C, n) {
      const p = f.p;
      if (p.counterCd == null || p.counterCd > 0 || f.state !== 'neutral' || !f.ground) return;
      p.counterCd = C.cooldown; p.counterT = C.window;
      const mv = { id: 'gas_counter', animation: 'brace', windup: C.window, active: 0, recovery: C.fizzleRecovery, hit: null };
      sim.beginMove(m, f, n, 'counter', mv, { assist: 0 });
      sim.emit(m, { type: 'counter_start', id: f.id, frames: C.window, x: f.x, y: f.y, z: f.z });
    }
  });

  /* ======================= F: Goy Blast ======================= */
  const ramp = (arr, ph, t, frames) => { const ph0 = ph[0], last = arr.length - 1; let i = 0; for (let k = 0; k < ph.length; k++) if (t >= ph[k]) i = k; const s = ph[i], e = i < last ? ph[i + 1] : frames; return lerp(arr[i], i < last ? arr[i + 1] : arr[i], ease(clamp((t - s) / (e - s), 0, 1))); };
  const phaseOf = (ph, t) => { let i = 0; for (let k = 0; k < ph.length; k++) if (t >= ph[k]) i = k; return i; };

  LR.abilities.register('goy_blast', {
    slots: ['ultimate'],
    canStart(m, f) { return !m.emitters.some(e => e.owner === f.id && e.ability === 'goy_blast'); },
    start(m, f, c) {
      m.cutscene = { owner: f.id, t: 0, frames: c.cutscene.frames };
      f.hitCount = {};
      sim.emit(m, { type: 'cutscene_start', owner: f.id, character: f.character });
    },
    cutsceneTick(m, f, c, t) {
      const S = c.cutscene, pos = { owner: f.id, x: f.x, y: f.y, z: f.z };
      if (t === S.pauseAt) sim.emit(m, Object.assign({ type: 'goy_pause' }, pos));
      if (t === S.chugAt) { sim.emit(m, Object.assign({ type: 'goy_chug' }, pos)); sayId(m, f, 'cheers'); }                 // cracks a cold one and chugs it
      if (t === S.crushAt) sim.emit(m, Object.assign({ type: 'goy_crush' }, pos));                                         // crushes the can, grins
      if (t === S.rumbleAt) { f.p.rage = defOf(f).passive.rage.max; sim.emit(m, Object.assign({ type: 'goy_rumble' }, pos)); }   // the gas tank is FULL
      if (t === S.hushAt) sim.emit(m, Object.assign({ type: 'goy_hush' }, pos));                                 // the arena goes silent
      if (t === S.turnAt) sim.emit(m, Object.assign({ type: 'goy_turn' }, pos));
      if (t === S.bendAt) sim.emit(m, Object.assign({ type: 'goy_bend' }, pos));
      if (t === S.musicAt) { f.p.musicOn = true; sim.emit(m, Object.assign({ type: 'ult_duck' }, pos)); sim.emit(m, Object.assign({ type: 'ult_music', on: true, beat: c.music.beat, bpm: c.music.bpm }, pos)); }
      if (t === S.typeStart) sim.emit(m, Object.assign({ type: 'ult_line', id: 'goy_blast', text: c.line }, pos));       // mandatory: spoken on every activation
      if (t >= S.turnAt && (t - S.turnAt) % 14 === 0) { const a = m.rng() * Math.PI * 2, d = 2.2 + m.rng() * 3.2; sim.emit(m, { type: 'goy_bolt', owner: f.id, x: f.x + Math.sin(a) * d, y: f.y, z: f.z + Math.cos(a) * d }); }
      if (t >= c.music.startAt && (t - c.music.startAt) % c.music.beat === 0) sim.emit(m, { type: 'ult_beat', owner: f.id, i: Math.round((t - c.music.startAt) / c.music.beat), cut: true });
    },
    cutsceneEnd(m, f, c) {
      const Bl = c.blast, fl = sim.floorBelow(m, f);
      if (fl > -Infinity) { f.y = fl; f.ground = true; f.vy = 0; }
      f.vx = f.vz = f.kx = f.kz = 0;
      sim.enter(m, f, 'ult', null, true);
      f.ult = Bl.frames + c.relief + c.finale.warn; f.inv = 0;
      const [foe] = sim.nearest(m, f), p = f.p;
      p.gAng = foe ? Math.atan2(foe.x - f.x, foe.z - f.z) : f.ang; p.gT = 0; p.pvx = p.pvz = 0; p.hitT = {}; p.bud = {}; p.ramRun = {}; p.rams = {}; p.run = -1; p.celT = 0; p.warned = false; p.rage = defOf(f).passive.rage.max;
      f.ang = p.gAng; f.faceWant = f.ang; f.atkAng = p.gAng;
      sim.emit(m, { type: 'cutscene_end', owner: f.id });
      sim.emit(m, { type: 'goy_start', id: f.id, x: f.x, y: f.y, z: f.z, frames: Bl.frames, dx: Math.sin(p.gAng), dz: Math.cos(p.gAng) });
      sayId(m, f, 'goy');
    },
    /* every frame of the blast: IGNITION (hover, pressure builds), then ROCKET RUNS: he launches at extreme speed in the aimed direction,
       steers a little, rams foes (one heavy directional hit per foe per run, a hard cap per foe), bounces off the arena edge (never leaves the
       stage), pauses briefly to re-aim (the counterplay window), and his exhaust trail chips anyone behind him. */
    tickState(m, f, c, n) {
      const Bl = c.blast, RN = Bl.run, p = f.p, total = Bl.frames + c.relief + c.finale.warn, t = total - f.ult, st = defOf(f).stats, R = m.arena.radius;
      p.gT = t;
      if (t < Bl.frames) {
        const ph = phaseOf(Bl.phases, t), k = t / Bl.frames, len = ramp(Bl.len, Bl.phases, t, Bl.frames), w = ramp(Bl.halfW, Bl.phases, t, Bl.frames);
        const [foe] = sim.nearest(m, f);
        const aimAng = () => { let ax = 0, az = 0; if (n.aim && (n.aim.x || n.aim.z)) { ax = n.aim.x; az = n.aim.z; } else if (n.mx || n.mz) { ax = n.mx; az = n.mz; } else if (foe) { ax = foe.x - f.x; az = foe.z - f.z; } else return p.gAng; return Math.atan2(ax, az); };
        const steer = lim => { p.gAng = U.wrapAngle(p.gAng + clamp(U.wrapAngle(aimAng() - p.gAng), -lim, lim)); };
        let vx = 0, vz = 0, running = false;
        if (ph === 0) {                                                                                             // IGNITION: hovering, the pressure builds
          steer(.08); const sp = st.speed * Bl.moveMult; vx = n.mx * sp; vz = n.mz * sp;
          if (t % 6 === 0) sim.emit(m, { type: 'goy_charge', id: f.id, x: f.x, y: f.y, z: f.z, k: t / Bl.phases[1] });
        } else {
          const rt = t - Bl.phases[1], cyc = RN.frames + RN.pause, run = Math.floor(rt / cyc), ct = rt % cyc;
          if (ct >= RN.frames) { steer(.25); if (ct === RN.frames) sim.emit(m, { type: 'goy_reaim', id: f.id, x: f.x, y: f.y, z: f.z }); }   // re-aim pause: everyone gets a beat to move
          else {
            running = true;
            if (ct === 0) { p.run = run; steer(Math.PI); sim.emit(m, { type: 'goy_launch', id: f.id, x: f.x, y: f.y, z: f.z, dx: Math.sin(p.gAng), dz: Math.cos(p.gAng), ph, n: run }); }
            else steer(RN.turn);
            const spd = RN.speed[ph] * Math.min(1, (ct + 1) / 6);                                              // a short spool-up so the launch reads
            let dx = Math.sin(p.gAng), dz = Math.cos(p.gAng);
            const r = Math.hypot(f.x, f.z);
            if (r > R - RN.edge) {                                                                              // the rim: BOUNCE back inward (never off the stage)
              const nx = f.x / (r || 1), nz = f.z / (r || 1), out = dx * nx + dz * nz;
              if (out > 0) { dx -= 2 * out * nx; dz -= 2 * out * nz; p.gAng = Math.atan2(dx, dz); sim.emit(m, { type: 'goy_bounce', id: f.id, x: f.x, y: f.y, z: f.z }); sim.emit(m, { type: 'shake', amount: RN.bounceShake, scope: 'global', ids: [f.id] }); }
            }
            vx = dx * spd; vz = dz * spd;
            /* the RAM: a swept test along this frame's path (no tunnelling at speed); one hit per foe per run, a hard cap per foe */
            const L2 = vx * vx + vz * vz;
            for (const o of m.fighters) {
              if (o === f || !sim.alive(o) || o.inv > 0 || Math.abs(o.y - f.y) > Bl.vertical || p.ramRun[o.id] === run || (p.rams[o.id] || 0) >= RN.maxPerFoe) continue;
              const ox = o.x - f.x, oz = o.z - f.z, q = L2 > 0 ? clamp((ox * vx + oz * vz) / L2, 0, 1) : 0, ex = ox - vx * q, ez = oz - vz * q;
              if (Math.hypot(ex, ez) > RN.radius + (o.bodyR || .5)) continue;
              p.ramRun[o.id] = run; p.rams[o.id] = (p.rams[o.id] || 0) + 1;
              const side = (ox * dz - oz * dx) >= 0 ? 1 : -1, lx = dx + side * dz * RN.side, lz = dz - side * dx * RN.side, ll = Math.hypot(lx, lz) || 1;
              const dmg = RN.damage[ph];
              sim.resolveHit(m, f, o, { damage: dmg, dir: { x: lx / ll, z: lz / ll }, knockback: RN.knockback, lift: RN.lift, stun: RN.stun, strength: ph >= 2 ? 'finisher' : 'heavy', fx: 'goy_ram', melee: true,
                shield: { damage: dmg * 2, push: .12, breakStun: 70, meterGain: 0 }, shake: { amount: .35, scope: 'involved', onShield: true } });
              sim.emit(m, { type: 'goy_ram', id: f.id, target: o.id, x: o.x, y: o.y + 1, z: o.z, dx: lx / ll, dz: lz / ll, ph });
            }
          }
        }
        f.ang = p.gAng; f.faceWant = f.ang; f.atkAng = p.gAng;                                                    // he faces where he flies; the exhaust points behind him
        f.vx = vx; f.vz = vz;
        const bx = -Math.sin(p.gAng), bz = -Math.cos(p.gAng);                                                     // exhaust direction (behind him)
        if (t % 2 === 0) sim.emit(m, { type: 'goy_stream', id: f.id, x: f.x, y: f.y, z: f.z, dx: bx, dz: bz, len: running ? len : len * .5, w, k, ph, t, run: running });
        if (t % Bl.beatFrames === 0 && t > 0) sim.emit(m, { type: 'ult_beat', owner: f.id, i: Math.round((t + c.cutscene.frames - c.music.startAt) / Bl.beatFrames) });
        if (t === Bl.phases[1]) sayId(m, f, 'more'); else if (t === Bl.phases[2]) sayId(m, f, 'notdone');
        if (t % 12 === 0) sim.emit(m, { type: 'shake', amount: ramp(Bl.shake, Bl.phases, t, Bl.frames) * (running ? 1 : .5), scope: 'global', ids: [f.id] });
        if (ph === 2 && t % Bl.pulse === 0) sim.emit(m, { type: 'goy_pulse', id: f.id, x: f.x, y: f.y, z: f.z, radius: w * 3.2 });
        if (t > 0 && t % Bl.clouds.every === 0) {                                                                // gas spreads through the arena (decoration: no damage)
          const a = m.rng() * Math.PI * 2, d = m.rng() * (R - 3), x = Math.sin(a) * d, z = Math.cos(a) * d, y = floorAt(m, x, f.y, z);
          sim.spawnZone(m, f.id, x, y, z, { kind: 'goygas', radius: Bl.clouds.radius, noSlip: true }, Bl.clouds.life, Bl.clouds.max, { id: 'green_gas', radius: Bl.clouds.radius, life: Bl.clouds.life, big: true });
        }
        /* the exhaust trail: a capsule behind him, ticked, with a per-victim gap and a hard per-victim damage budget (chip only) */
        if (t % Bl.every === 0) {
          const dmg = ramp(Bl.dmg, Bl.phases, t, Bl.frames), kb = ramp(Bl.kb, Bl.phases, t, Bl.frames), L = running ? len : len * .5;
          for (const o of m.fighters) {
            if (o === f || !sim.alive(o) || o.inv > 0 || (p.hitT[o.id] || 0) > t || (p.bud[o.id] || 0) >= Bl.budget) continue;
            const dx = o.x - f.x, dz = o.z - f.z, u = dx * bx + dz * bz, v = dx * bz - dz * bx;
            if (u < -.4 || u > L || Math.abs(v) > w + .4 || Math.abs(o.y - f.y) > Bl.vertical) continue;
            p.hitT[o.id] = t + Bl.hitGap; p.bud[o.id] = (p.bud[o.id] || 0) + dmg;
            sim.resolveHit(m, f, o, { damage: dmg, dir: { x: bx, z: bz }, knockback: { base: kb, scale: Bl.kbScale }, lift: { base: Bl.lift, scale: 0 }, stun: Bl.stun, strength: 'projectile', fx: 'goy', melee: false, chip: true,
              shield: { damage: dmg * 2.2, push: .03, breakStun: 70, meterGain: 0 }, shake: { amount: .05, scope: 'involved', onShield: false } });
            sim.emit(m, { type: 'goy_hit', id: f.id, target: o.id, x: o.x, y: o.y + 1, z: o.z });
          }
        }
      } else {                                                                                                   // relief, the squeak, the warning
        f.vx = f.vz = 0;
        const rt = t - Bl.frames;
        if (rt === 0) { p.musicOn = false; sim.emit(m, { type: 'ult_music', on: false, owner: f.id }); sim.emit(m, { type: 'goy_end', id: f.id, x: f.x, y: f.y, z: f.z }); }
        if (rt === Math.floor(c.relief / 3)) { const [foe] = sim.nearest(m, f); if (foe) { p.gAng = Math.atan2(foe.x - f.x, foe.z - f.z); f.ang = p.gAng; f.faceWant = f.ang; } sim.emit(m, { type: 'look_around', id: f.id, x: f.x, y: f.y, z: f.z }); }
        if (rt === c.relief) {
          p.warned = true;
          sim.emit(m, { type: 'goy_squeak', id: f.id, x: f.x, y: f.y, z: f.z });
          sim.emit(m, { type: 'goy_warn', id: f.id, x: f.x, y: f.y, z: f.z, radius: c.finale.radius, frames: f.ult, expand: c.finale.expand });
        }
      }
    },
    /* the delayed green explosion, then the relieved beer */
    finish(m, f, c) {
      const F = c.finale, em = { id: m.nextId++, ability: 'goy_blast', owner: f.id, t: 0, x: f.x, y: f.y, z: f.z, hit: {} };
      m.emitters.push(em);
      sim.emit(m, { type: 'goy_explosion', id: f.id, x: f.x, y: f.y, z: f.z, radius: F.radius, expand: F.expand });
      sim.emit(m, { type: 'shake', amount: F.shake, scope: 'global', ids: [f.id] });
      f.p.rage = F.endRage; f.p.celT = F.celebrate; f.p.relaxT = F.celebrate + 60;
      sim.emit(m, { type: 'beer_celebrate', id: f.id, x: f.x, y: f.y, z: f.z });
    },
    /* the owner was knocked out / eliminated mid-ultimate: stop the music and the sustained fart (the engine wipes f.p on a KO) */
    onOwnerKO(m, f) { sim.emit(m, { type: 'ult_music', on: false, owner: f.id, ko: true }); sim.emit(m, { type: 'goy_end', id: f.id, ko: true, x: f.x, y: f.y, z: f.z }); },
    tickEmitter(m, em) {
      const f = m.fighters[em.owner], F = defOf(f).ultimate.finale;
      m.ultCtx = em.owner;
      em.t++;
      const r = lerp(1.5, F.radius, Math.min(1, em.t / F.expand));
      if (em.t % 2 === 0) sim.emit(m, { type: 'goy_wave', id: f.id, x: em.x, y: em.y, z: em.z, radius: r, k: em.t / F.expand });
      for (const o of m.fighters) {
        if (o === f || !sim.alive(o) || o.inv > 0 || em.hit[o.id]) continue;
        const dx = o.x - em.x, dz = o.z - em.z, d = Math.hypot(dx, dz);
        if (d > r + .3 || Math.abs(o.y + 1 - (em.y + 1.5)) > F.vertical) continue;
        em.hit[o.id] = 1;
        sim.resolveHit(m, f, o, { damage: F.damage, dir: d > .05 ? { x: dx / d, z: dz / d } : { x: 0, z: 1 }, knockback: F.knockback, lift: F.lift, stun: F.stun, strength: 'ultimate', fx: 'goy_boom', melee: false, hitstop: 6,
          shield: { damage: F.damage * 2.6, push: .08, breakStun: 90, meterGain: 0 }, shake: { amount: .9, scope: 'involved', onShield: true } });
      }
      m.ultCtx = null;
      return !sim.alive(f) || em.t >= F.expand + 6;
    }
  });

  /* ---------------- AI profile: a close-range rusher ---------------- */
  LR.aiProfiles.register('green', Object.freeze(Object.assign({}, LR.aiProfiles.get('default'), {
    meleeRange: 2.5, closeSlow: 1.1, heavyW: .14, comboW: .75, grabW: .08, backoffW: .06, dodgeAwayW: .1, heavyHold: [2, 5],
    keep: 0, shoot: [3, 9], shootProb: .0, tapChance: .5, decideCd: [8, 20],
    splashRange: 4, splashProb: .05, rangedMin: 3, rangedMax: 8, rangedProb: .04,
    specialProb: .03, specialWhen: f => (f.p && f.p.rage || 0) < 50,   /* Liquid Fuel when the tank is low */
    ultRange: 14, ultProb: .08
  })));
})();
