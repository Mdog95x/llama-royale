/* ==== characters/red_llama/abilities.js — Red Llama's abilities (PURE) ====
   Plain data manipulation only (entities / emitters / cutscene): no meshes, no DOM, no Math.random (seeded m.rng).
     sports_fanatic      passive: the Yarn Meter (0..100) + level bonuses, celebrations, voice lines, the Yarn Shield burst
     yarn_assault        LMB x3 / run / air / HOLD: yarn projectiles (a `fire` frame hook on his moves); the hold is Yarn Your Turnips
     turnip_toss         Q  four bouncing turnips, the last one huge
     sports_center       G  one random sport per use, announced by an icon before the attack
     dui_express         E  a steerable cartoon bumper-car dash (also his air recovery, once per airtime)
     (Yarn Shield        hold shield: sim/defense.js lock + the burst in this passive's onEvent)
     higher_than_corn    F  ultimate: speaker, beer, aimable corn barrage (armoured 'ult' state), then the Cornpocalypse
   NOTHING here involves gas or digestive-gas humour; the corn is cartoon-comedic and exclusive to the ultimate.
   NO randomised inputs: every random roll below picks WHAT happens (which sport, which voice line), never where Red goes. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, U = LR.util;
  const defOf = f => LR.characters.get(f.character);
  const clamp = U.clamp, ab = id => LR.abilities.get(id);
  const ri = (m, a, b) => a + Math.floor(m.rng() * (b - a + 1));
  const lerp = (a, b, k) => a + (b - a) * k;
  const foesOf = (m, f) => sim.foesOf(m, f);
  const floorAt = (m, x, y, z) => { const v = sim.floorBelow(m, { x, y: y + 1.6, z }); return v === -Infinity ? 0 : v; };
  const levelOf = (P, y) => { let l = 0; for (let i = 0; i < P.levels.length; i++) if (y >= P.levels[i].at) l = i; return l; };
  const SPORTS = ['football', 'basketball', 'baseball', 'hockey', 'soccer'];

  /* ---------------- voice lines (random, never the same line twice in a row, shared cooldown) ---------------- */
  function say(m, f, group, force) {
    const P = defOf(f).passive, p = f.p, V = P.voice;
    if (p.lineCd > 0 && !force) return false;
    const ids = V.groups[group]; if (!ids || !ids.length) return false;
    let id = ids[ri(m, 0, ids.length - 1)];
    if (id === p.lastLine) { if (ids.length > 1) id = ids[(ids.indexOf(id) + 1) % ids.length]; else if (!force) return false; }
    p.lastLine = id; p.lineCd = ri(m, V.cd[0], V.cd[1]);
    sim.emit(m, { type: 'red_line', id: f.id, line: id, text: V.lines[id], group, x: f.x, y: f.y, z: f.z });
    return true;
  }
  /* the catchphrase is EVERY activation of Yarn Your Turnips (and the taunt). `muted` only means the audio cooldown is still running. */
  function catchphrase(m, f, why) {
    const V = defOf(f).passive.voice.catchphrase, p = f.p, muted = p.catchCd > 0;
    p.catchCd = V.cd;
    sim.emit(m, { type: 'red_catch', id: f.id, text: V.text, why, muted, x: f.x, y: f.y, z: f.z });
    return !muted;
  }
  function addYarn(m, f, amount) {
    const P = defOf(f).passive, p = f.p, before = p.yarn || 0;
    p.yarn = clamp(before + amount, 0, P.yarn.max);
    return p.yarn - before;
  }

  /* ---------------- passive: Sports Fanatic (+ the Yarn Meter) ---------------- */
  LR.abilities.register('sports_fanatic', {
    slots: ['passive'],
    addYarn, say, levelOf, catchphrase,
    tick(m, f, c) {
      const p = f.p, Y = c.yarn;
      if (p.yarn == null) {
        p.yarn = 0; p.lvl = 0; p.full = false; p.lastCombat = -1e9; p.lineCd = 120; p.catchCd = 0; p.lastLine = ''; p.wrapT = 0; p.burstCd = 0; p.lastSport = ''; p.sport = '';
        p.pumpT = 0; p.celT = 0; p.cel = ''; p.gest = null; p.gestT = 0; p.gestAt = ri(m, c.celebrate.idleAfter[0], c.celebrate.idleAfter[1]); p.musicOn = false; p.hurt = false; p.evT = 0;
      }
      for (const k of ['lineCd', 'catchCd', 'burstCd', 'wrapT', 'pumpT', 'celT', 'evT']) if (p[k] > 0) p[k]--;
      const a = f.state === 'attack' && f.act, mv = a && a.move;
      if ((mv && (mv.fire || mv.hit)) || f.state === 'charge' || f.state === 'ult') p.lastCombat = m.frame;
      /* Yarn Momentum: active combat feeds it (a foe near, recently attacking); a long lull lets it slowly unravel */
      if (f.state !== 'ult') {
        let near = false; for (const o of m.fighters) if (o !== f && sim.alive(o) && Math.hypot(o.x - f.x, o.z - f.z) < Y.trickleRange) { near = true; break; }
        if (near && m.frame - p.lastCombat < Y.activeWindow) addYarn(m, f, Y.gain.trickle / 60);
        else if (m.frame - p.lastCombat > Y.decayAfter) addYarn(m, f, Y.gain.decay / 60);
      }
      const lvl = levelOf(c, p.yarn);
      if (lvl !== p.lvl) {
        sim.emit(m, { type: 'yarn_level', id: f.id, level: lvl, name: c.levels[lvl].name, up: lvl > p.lvl, x: f.x, y: f.y, z: f.z });
        p.lvl = lvl;
      }
      p.full = p.yarn >= Y.empowerAt;
      f.mod.speed = 0; f.mod.atk = 0; f.mod.dmg = 0;
      f.mod.res = p.wrapT > 0 ? defOf(f).shield.yarn.wrapRes : 0;               // Yarn Shield: the yarn still clings for a moment (less knockback)
      p.hurt = f.dmg >= c.celebrate.hurtAt;                                     // cosmetic: the nauseated idle
      tickMoves(m, f, c, a);
      tickGesture(m, f, c);
      if (p.musicOn && !f.ultActive && !(m.cutscene && m.cutscene.owner === f.id)) { p.musicOn = false; sim.emit(m, { type: 'ult_music', on: false, owner: f.id }); }
    },
    /* shape his own outgoing hits: the Yarn Meter's damage bonus applies to yarn only */
    beforeHit(m, f, tgt, h) {
      const P = defOf(f).passive, p = f.p;
      if (h.fx && h.fx.indexOf('yarn_') === 0 && h.fx !== 'yarn_burst') {
        const b = P.levels[h.lvl != null ? h.lvl : (p.lvl || 0)].yarn;               // the level when it was THROWN (an empowered heavy spends meter first)
        return b ? Object.assign({}, h, { damage: h.damage * (1 + b) }) : h;
      }
      return h;
    },
    onDealt(m, f, tgt, h) {
      const P = defOf(f).passive, G = P.yarn.gain, p = f.p, fx = h.fx || '';
      if (fx.indexOf('yarn_') === 0 && fx !== 'yarn_burst') {
        addYarn(m, f, fx === 'yarn_big' ? G.heavy : G.yarnHit);
        if (fx === 'yarn_3') { addYarn(m, f, G.comboEnd); p.pumpT = P.celebrate.pump; sim.emit(m, { type: 'fist_pump', id: f.id, x: f.x, y: f.y, z: f.z }); say(m, f, 'combo'); }
        if (fx === 'yarn_big') {
          const T = P.assault[3].tangle; sim.applySlow(tgt, T.factor, T.frames + (h.empowered ? P.assault[3].empowered.frames : 0));
          sim.emit(m, { type: 'yarn_tangle', id: f.id, target: tgt.id, x: tgt.x, y: tgt.y + 1, z: tgt.z });
        } else if (P.levels[p.lvl || 0].slow) sim.applySlow(tgt, P.slow.factor, P.slow.frames);       // Master of Yarn: a brief slowdown
        sim.emit(m, { type: 'yarn_hit', id: f.id, target: tgt.id, fx, x: tgt.x, y: tgt.y + 1, z: tgt.z });
      } else if (fx === 'turnip') { addYarn(m, f, G.turnip); if (h.wrapped) sim.applySlow(tgt, h.wrapped.slow, h.wrapped.frames); }
      else if (fx === 'turnip_big') addYarn(m, f, G.turnipBig);
      else if (fx === 'sport') { addYarn(m, f, G.sport); sim.emit(m, { type: 'sport_hit', id: f.id, sport: h.sport, target: tgt.id, x: tgt.x, y: tgt.y + 1, z: tgt.z }); }
      else if (fx === 'dui') addYarn(m, f, G.dui);
    },
    onEvent(m, f, ev, c) {
      const G = c.yarn.gain, p = f.p;
      if (p.yarn == null) return;
      if (ev.type === 'perfect_dodge' && ev.id === f.id) { addYarn(m, f, G.dodge); sim.emit(m, { type: 'yarn_gain', id: f.id, why: 'dodge' }); say(m, f, 'dodge'); }
      else if (ev.type === 'hit' && ev.target === f.id && !ev.armored) { addYarn(m, f, G.hurt); if (f.dmg > c.celebrate.hurtAt && m.rng() < .12) say(m, f, 'hurt'); }
      else if (ev.type === 'ko' && ev.by === f.id && ev.id !== f.id) {                      // Sports Fanatic: a touchdown celebration (cosmetic, never locks controls) + extra Yarn Momentum
        addYarn(m, f, G.ko); p.celT = c.celebrate.touchdown;
        sim.emit(m, { type: 'touchdown', id: f.id, x: f.x, y: f.y, z: f.z }); say(m, f, 'ko', true);
      } else if (ev.type === 'shield_hit' && ev.target === f.id && ev.attacker != null && p.burstCd <= 0) yarnBurst(m, f, ev);
    }
  });

  /* Yarn Shield burst: blocking a CLOSE melee hit makes the yarn burst and shoves everyone nearby a little (cooldown; light damage; no stun-lock) */
  function yarnBurst(m, f, ev) {
    const Y = defOf(f).shield.yarn, att = m.fighters[ev.attacker];
    if (!att || Math.hypot(att.x - f.x, att.z - f.z) > Y.meleeRange) return;
    f.p.burstCd = Y.cooldown;
    sim.emit(m, { type: 'yarn_burst', id: f.id, x: f.x, y: f.y + 1, z: f.z, radius: Y.burst.radius });
    const n = sim.areaHit(m, f, f.x, f.y + 1, f.z, Y.burst, { x: -Math.sin(f.ang), z: -Math.cos(f.ang) });
    addYarn(m, f, Y.gain);
    return n;
  }

  /* idle gestures: nursing a beer, yarn tricks, pretend sports watching (cosmetic; the renderer reads f.p.gest) */
  function tickGesture(m, f, c) {
    const p = f.p, G = c.celebrate;
    if (p.gestT > 0) { p.gestT--; if (f.state !== 'neutral' || !f.ground || f.idleT < 2) { p.gestT = 0; p.gest = null; } else if (p.gestT === 0) p.gest = null; }
    else if (f.state === 'neutral' && f.ground && f.idleT >= p.gestAt && f.tauntT <= 0) {
      const kinds = ['beer', 'yarn', 'sports'], kind = kinds[ri(m, 0, kinds.length - 1)];
      p.gest = kind; p.gestT = ri(m, G.idleFrames[0], G.idleFrames[1]); p.gestAt = ri(m, G.idleAfter[0], G.idleAfter[1]); f.idleT = 0;
      sim.emit(m, { type: 'red_gesture', id: f.id, kind, x: f.x, y: f.y, z: f.z });
      say(m, f, 'idle');
    }
  }

  /* moves that need frame hooks: the catchphrase on Yarn Your Turnips, the sports icon, the DUI car trail and its break-up */
  function tickMoves(m, f, c, a) {
    if (!a) return;
    const id = a.move.id;
    if (id === 'yarn_your_turnips') {
      if (a.t === 1) { catchphrase(m, f, 'heavy'); sim.emit(m, { type: 'turnips_windup', id: f.id, frames: a.move.windup, x: f.x, y: f.y, z: f.z, empowered: f.p.yarn >= c.yarn.empowerAt }); }
    } else if (id === 'dui_express') {
      const T = a.move;
      if (a.t === 1) { sim.emit(m, { type: 'dui_start', id: f.id, air: !f.ground, x: f.x, y: f.y, z: f.z }); say(m, f, 'dui'); }
      if (a.t > T.windup && a.t <= T.windup + T.active && a.t % 2 === 0) sim.emit(m, { type: 'dui_trail', id: f.id, x: f.x, y: f.y, z: f.z, air: !f.ground, dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng) });
      if (!a.done && a.t >= T.windup + T.active) { a.done = true; sim.emit(m, { type: 'dui_end', id: f.id, x: f.x, y: f.y, z: f.z, air: !f.ground }); }
      /* sliding out from under an attack feeds the meter (once per 45 frames) */
      if (f.p.evT <= 0 && a.t <= T.windup + T.active) {
        let near = false;
        for (const o of m.fighters) if (o !== f && sim.alive(o) && (o.state === 'attack' || o.state === 'grab') && o.act && o.act.t > 0 && Math.hypot(o.x - f.x, o.z - f.z) < 3 && Math.abs(o.y - f.y) < 2.4) { near = true; break; }
        if (near) { f.p.evT = 45; addYarn(m, f, c.yarn.gain.evade); sim.emit(m, { type: 'yarn_gain', id: f.id, why: 'dui' }); }
      }
    }
  }

  /* ---------------- LMB x3 / HOLD: Yarn Assault ---------------- */
  LR.abilities.register('yarn_assault', {
    slots: [],
    fire(m, f, a, mv, i, n) {
      const P = defOf(f).passive, p = f.p, A = P.assault[mv.yarn], lv = P.levels[p.lvl || 0], heavy = mv.yarn === 3;
      /* soft aim assist onto a visible target inside the cone (smoke-screened ones are not visible) */
      const [t, d] = sim.nearest(m, f);
      if (t && d < P.assist.range) {
        const want = Math.atan2(t.x - f.x, t.z - f.z), diff = U.wrapAngle(want - f.atkAng);
        if (Math.abs(diff) < P.assist.cone) { f.atkAng = want; f.faceWant = want; }
      }
      const ang = f.atkAng + (m.rng() - .5) * P.spread, sx = Math.sin(ang), sz = Math.cos(ang);
      const aimY = n && n.aim && n.aim.y != null ? clamp(n.aim.y, -.8, .8) : 0;
      const pitch = aimY * A.speed * (f.ground ? P.pitchMul : P.airPitchMul);
      let hit = Object.assign({}, A.hit), radius = A.radius, emp = false;
      if (heavy && p.yarn >= P.yarn.empowerAt) {                                     // Master of Yarn: the empowered heavy spends part of the meter
        const E = A.empowered; emp = true; p.yarn = Math.max(0, p.yarn - P.yarn.empowerCost);
        hit.damage *= 1 + E.damage; radius *= E.radius;
        sim.emit(m, { type: 'yarn_empower', id: f.id, x: f.x, y: f.y, z: f.z });
      }
      const life = Math.max(8, Math.round(A.life * (1 + lv.range)));
      const e = sim.spawnEntity(m, {
        type: 'linear', owner: f.id, x: f.x + sx * 1.0, y: f.y + 1.55, z: f.z + sz * 1.0, vx: sx * A.speed, vz: sz * A.speed, vy: (A.vy || 0) + pitch, yaw: ang, life,
        gravity: A.grav || undefined, bounce: A.bounce ? Object.assign({}, A.bounce) : undefined,
        shape: { type: 'cylinder', radius, yMin: heavy ? -.9 : -.4, yMax: heavy ? 2.7 : 2.1 }, bounds: { type: 'radial', margin: 6 }, despawnOnHit: true,
        visual: { id: 'yarn_ball', v: mv.yarn, size: radius, emp, spin: .25 + .1 * mv.yarn, lvl: p.lvl || 0 },
        hit: sim.makeHit(hit, { fx: hit.fx, melee: false, stunCap: hit.stunCap, chip: mv.yarn < 2, empowered: emp, lvl: p.lvl || 0 })
      });
      sim.emit(m, { type: 'yarn_throw', id: f.id, v: mv.yarn, heavy, emp, x: e.x, y: e.y, z: e.z, dx: sx, dz: sz, lvl: p.lvl || 0 });
    }
  });

  /* ---------------- Q: Turnip Toss ---------------- */
  LR.abilities.register('turnip_toss', {
    slots: ['ranged'],
    canStart(m, f) { return f.state === 'neutral' && f.ground; },
    start(m, f, c, n) {
      const at = []; for (let i = 0; i < c.count; i++) at.push(c.windup + 1 + i * c.spacing);
      const mv = { id: 'turnip_toss', animation: c.animation, windup: c.windup, active: (c.count - 1) * c.spacing, recovery: c.recovery, hit: null, moveMult: .4, fire: { ability: 'turnip_toss', at } };
      sim.beginMove(m, f, n, 'toss', mv, { assist: 6 });
      sim.emit(m, { type: 'turnip_start', id: f.id, x: f.x, y: f.y, z: f.z });
    },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).ranged, P = defOf(f).passive, p = f.p, big = i === c.count - 1, lv = p.lvl || 0;
      const spread = big ? 0 : (i - (c.count - 2) / 2) * c.fan, ang = f.atkAng + spread, sx = Math.sin(ang), sz = Math.cos(ang);
      const wrapped = !big && m.rng() < c.wrapChance * (lv >= c.wrapLevel ? 1.6 : 1);
      const hit = Object.assign({}, big ? c.big : c.hit);
      if (wrapped) hit.damage *= 1 + c.wrap.damage;
      const sp = c.speed * (big ? .9 : 1), pitch = n && n.aim && n.aim.y != null ? clamp(n.aim.y, -.8, .8) * .06 : 0, rad = big ? c.bigRadius : c.radius;
      const e = sim.spawnEntity(m, {
        type: 'linear', owner: f.id, x: f.x + sx * .9, y: f.y + 1.5, z: f.z + sz * .9, vx: sx * sp, vz: sz * sp, vy: c.lob + pitch, gravity: c.gravity, yaw: ang, life: c.life,
        bounce: Object.assign({}, c.bounce), shape: { type: 'cylinder', radius: rad, yMin: -.5, yMax: 2.1 }, bounds: { type: 'radial', margin: 6 }, despawnOnHit: true,
        visual: { id: 'turnip', big, wrapped, i, spin: .3 + m.rng() * .2 },
        hit: sim.makeHit(hit, { fx: hit.fx, melee: false, wrapped: wrapped ? c.wrap : null })
      });
      sim.emit(m, { type: 'turnip_throw', id: f.id, i, big, wrapped, x: e.x, y: e.y, z: e.z, dx: sx, dz: sz });
    }
  });

  /* ---------------- G: Sports Center ---------------- */
  LR.abilities.register('sports_center', {
    slots: ['special'],
    canStart(m, f) { return f.state === 'neutral' && f.ground; },
    start(m, f, c, n) {
      const p = f.p;
      let sport = SPORTS[ri(m, 0, SPORTS.length - 1)];
      if (sport === p.lastSport) sport = SPORTS[(SPORTS.indexOf(sport) + 1 + ri(m, 0, SPORTS.length - 2)) % SPORTS.length];      // never the same sport twice running
      p.sport = p.lastSport = sport;
      const mv = { id: 'sports_center', animation: c.animation, sport, windup: c.windup, active: 0, recovery: c.recovery, hit: null, moveMult: .25, fire: { ability: 'sports_center', at: [c.windup + 1] } };
      sim.beginMove(m, f, n, 'sports', mv, { assist: 6 });
      sim.emit(m, { type: 'sport_icon', id: f.id, sport, frames: c.windup, x: f.x, y: f.y, z: f.z });         // the anticipation tell
    },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).special, sport = mv.sport, S = c.sports[sport], p = f.p;
      const [t, d] = sim.nearest(m, f);
      if (t && d < 14) { const want = Math.atan2(t.x - f.x, t.z - f.z); if (Math.abs(U.wrapAngle(want - f.atkAng)) < .35) { f.atkAng = want; f.faceWant = want; } }
      const ang = f.atkAng, sx = Math.sin(ang), sz = Math.cos(ang), y0 = f.y + 1.2;
      const hit = Object.assign({ shield: c.shield, shake: { amount: .2, scope: 'involved', onShield: false } }, S.hit, { fx: 'sport' });
      const em = { id: m.nextId++, ability: 'sports_center', owner: f.id, t: 0, items: [] };
      const ent = (extra) => sim.spawnEntity(m, Object.assign({
        type: 'linear', owner: f.id, x: f.x + sx * 1.0, y: y0, z: f.z + sz * 1.0, vx: sx * S.speed, vz: sz * S.speed, vy: 0, yaw: ang, life: S.life,
        shape: { type: 'cylinder', radius: S.radius, yMin: -.5, yMax: 2.0 }, bounds: { type: 'radial', margin: 6 }, despawnOnHit: true,
        visual: { id: 'sport_ball', sport, size: S.radius, t: 0 }, hit: sim.makeHit(hit, { fx: 'sport', sport, melee: false })
      }, extra));
      if (sport === 'football') {                                                              // spiralling: the emitter steers it along a helix
        const e = ent({}); em.items.push({ kind: 'football', eid: e.id, ang, k: 0 });
      } else if (sport === 'baseball') {                                                       // a pitch drifts in, then the bat launches it
        const e = ent({ vx: 0, vz: 0, hit: null, life: S.pitchFrames + S.life + 6, x: f.x + sx * 1.5, y: f.y + 1.6, z: f.z + sz * 1.5 });
        em.items.push({ kind: 'baseball', eid: e.id, ang, k: 0 });
      } else if (sport === 'hockey') {                                                         // a low puck that follows the floor: jump it
        const e = ent({ y: floorAt(m, f.x + sx, f.y, f.z + sz) + .25, shape: { type: 'cylinder', radius: S.radius, yMin: -.25, yMax: 1.1 } });
        em.items.push({ kind: 'hockey', eid: e.id, ang, k: 0 });
      } else if (sport === 'basketball') ent({ vy: S.vy, gravity: S.gravity, bounce: Object.assign({}, S.bounce) });
      else ent({ vy: S.vy, gravity: S.gravity, bounce: Object.assign({}, S.bounce), y: f.y + .9 });        // soccer: a powerful kick
      if (em.items.length) m.emitters.push(em);
      sim.emit(m, { type: 'sport_launch', id: f.id, sport, x: f.x + sx, y: y0, z: f.z + sz, dx: sx, dz: sz });
      say(m, f, 'sport');
    },
    tickEmitter(m, em) {
      const f = m.fighters[em.owner], S = defOf(f).special.sports;
      em.t++;
      let live = 0;
      for (const it of em.items) {
        const e = m.entities.find(x => x.id === it.eid);
        if (!e) { it.dead = true; continue; }
        live++; it.k++;
        const A = S[it.kind], sx = Math.sin(it.ang), sz = Math.cos(it.ang);
        if (it.kind === 'football') {
          const w = A.spiral.freq, amp = A.spiral.amp;
          e.vx = sx * A.speed + sz * amp * w * Math.cos(it.k * w) * .5; e.vz = sz * A.speed - sx * amp * w * Math.cos(it.k * w) * .5;
          e.visual.t = it.k;
        } else if (it.kind === 'hockey') {
          e.y = floorAt(m, e.x, e.y, e.z) + .25; e.visual.t = it.k;
        } else if (it.kind === 'baseball') {
          e.visual.t = it.k;
          if (it.k === A.pitchFrames) {
            e.vx = sx * A.speed; e.vz = sz * A.speed; e.y = m.fighters[em.owner].y + 1.4; e.life = A.life;
            e.hit = sim.makeHit(Object.assign({ shield: defOf(f).special.shield, shake: { amount: .3, scope: 'involved', onShield: false } }, A.hit, { fx: 'sport' }), { fx: 'sport', sport: 'baseball', melee: false });
            sim.emit(m, { type: 'bat_swing', id: f.id, x: e.x, y: e.y, z: e.z, dx: sx, dz: sz });
          }
        }
      }
      return live === 0;
    }
  });

  /* ---------------- E: DUI Express ---------------- */
  LR.abilities.register('dui_express', {
    slots: ['splash'],
    canStart(m, f) { return f.state === 'neutral' && (f.ground || !f.airAbil); },                              // one air use per airtime
    start(m, f, c, n) {
      const air = !f.ground, T = air ? c.air : c.ground;
      let intent = n;
      if (air) f.airAbil = true;
      if (Math.hypot(n.mx, n.mz) <= .2) {                                                                   // no stick: forward on the ground; toward home when recovering
        const r = Math.hypot(f.x, f.z);
        if (air && (r > m.arena.radius * .75 || f.y < -1)) intent = Object.assign({}, n, { mx: -f.x / (r || 1), mz: -f.z / (r || 1) });
        else intent = Object.assign({}, n, { mx: Math.sin(f.ang), mz: Math.cos(f.ang) });
      }
      const total = T.windup + T.active;
      const mv = { id: 'dui_express', animation: c.animation, windup: T.windup, active: T.active, recovery: T.recovery, landingLag: c.landingLag, advance: { speed: T.speed, frames: total },
        float: air ? { frames: total, vy: T.floatVy } : null, hit: Object.assign({}, c.hit), steer: c.steer };
      sim.beginMove(m, f, intent, 'dui', mv, { assist: 0 });
      f.inv = Math.max(f.inv, c.inv || 0);
    }
  });

  /* ======================= F: Higher Than Corn ======================= */
  const kernelHit = (K, extra) => Object.assign({}, K.hit, extra || {});
  const corn = (m, f, spec, ang, extra) => {                       // one real, damaging corn projectile (kind = 'volley' | 'cob')
    const sx = Math.sin(ang), sz = Math.cos(ang);
    return sim.spawnEntity(m, Object.assign({
      type: 'linear', owner: f.id, x: f.x + sx * .8, y: f.y + 1.7, z: f.z + sz * .8, vx: sx * spec.speed, vz: sz * spec.speed, vy: spec.vy, gravity: spec.gravity, yaw: ang, life: spec.life,
      bounce: Object.assign({}, spec.bounce), shape: { type: 'cylinder', radius: spec.radius, yMin: -.6, yMax: 2.3 }, bounds: { type: 'radial', margin: 6 }, despawnOnHit: true
    }, extra));
  };
  function pileAt(m, f, x, z, life, radius) {
    const y = sim.floorBelow(m, { x, y: 2, z }); if (y === -Infinity || Math.hypot(x, z) > m.arena.radius - 1) return null;
    return sim.spawnEntity(m, { type: 'linear', owner: f.id, x, y, z, vx: 0, vz: 0, yaw: m.rng() * 6.28, life, shape: null, bounds: { type: 'none' }, despawnOnHit: false,
      zone: { kind: 'corn', radius, accel: .35, decel: .12 }, visual: { id: 'corn_pile', radius, life } });             // a zone SLIPS everyone but its owner: "less ground traction"
  }

  LR.abilities.register('higher_than_corn', {
    slots: ['ultimate'],
    canStart(m, f) { return !m.emitters.some(e => e.owner === f.id && e.ability === 'higher_than_corn'); },
    start(m, f, c) {
      m.cutscene = { owner: f.id, t: 0, frames: c.cutscene.frames };
      f.hitCount = {};
      sim.emit(m, { type: 'cutscene_start', owner: f.id, character: f.character });
    },
    /* scripted beats of the cutscene (frames are beat-aligned to the music grid) */
    cutsceneTick(m, f, c, t) {
      const S = c.cutscene, pos = { owner: f.id, x: f.x, y: f.y, z: f.z };
      if (t === 1) sim.emit(m, Object.assign({ type: 'ult_duck' }, pos));
      if (t === S.speakerAt) { f.p.musicOn = true; sim.emit(m, Object.assign({ type: 'ult_music', on: true, beat: c.music.beat, bpm: c.music.bpm }, pos)); sim.emit(m, Object.assign({ type: 'speaker_up' }, pos)); say(m, f, 'idle', true); }
      else if (t === S.beerAt) sim.emit(m, Object.assign({ type: 'beer_up' }, pos));
      else if (t === S.chugEnd) sim.emit(m, Object.assign({ type: 'chug_end' }, pos));
      else if (t === S.cheeksAt) sim.emit(m, Object.assign({ type: 'cheeks' }, pos));
      else if (t === S.eyesAt) sim.emit(m, Object.assign({ type: 'eyes' }, pos));
      if (t === S.typeStart) sim.emit(m, Object.assign({ type: 'ult_line', id: 'corn_time', text: c.line }, pos));     // mandatory: spoken on every activation
      if (t % c.music.beat === c.music.startAt % c.music.beat && t >= c.music.startAt) sim.emit(m, { type: 'ult_beat', owner: f.id, i: Math.round((t - c.music.startAt) / c.music.beat), cut: true });
    },
    cutsceneEnd(m, f, c) {
      const K = c.corn, fl = sim.floorBelow(m, f);
      if (fl > -Infinity) { f.y = fl; f.ground = true; f.vy = 0; }
      f.vx = f.vz = f.kx = f.kz = 0;
      sim.enter(m, f, 'ult', null, true);
      f.ult = K.frames + K.breath; f.inv = 0;
      const p = f.p; p.cAng = f.ang; p.cT = 0; p.lastVolley = 0; p.cobN = 0; p.nextPile = 30; p.celT = 0; p.warned = false;
      sim.emit(m, { type: 'cutscene_end', owner: f.id });
      sim.emit(m, { type: 'corn_start', id: f.id, x: f.x, y: f.y, z: f.z, frames: K.frames });
    },
    /* every frame of the barrage: aim (turn-rate limited), limited movement, kernels, cobs, piles, beats, the breath */
    tickState(m, f, c, n) {
      const K = c.corn, p = f.p, total = K.frames + K.breath, t = total - f.ult, st = defOf(f).stats;
      p.cT = t;
      const [foe] = sim.nearest(m, f);
      let ax = 0, az = 0;
      if (n.aim && (n.aim.x || n.aim.z)) { ax = n.aim.x; az = n.aim.z; } else if (foe) { ax = foe.x - f.x; az = foe.z - f.z; } else { ax = Math.sin(p.cAng); az = Math.cos(p.cAng); }
      p.cAng = U.wrapAngle(p.cAng + clamp(U.wrapAngle(Math.atan2(ax, az) - p.cAng), -K.turn, K.turn));       // the stream swings: foes can run out of the line
      f.ang = p.cAng; f.faceWant = p.cAng; f.atkAng = p.cAng;
      /* limited, responsive movement (he never gets stuck, and cannot walk off the stage: his steps are clipped at the rim) */
      { const sp = st.speed * K.moveMult; let vx = n.mx * sp, vz = n.mz * sp; const nx = f.x + vx, nz = f.z + vz, R = m.arena.radius - 1;
        if (Math.hypot(nx, nz) > R && Math.hypot(nx, nz) > Math.hypot(f.x, f.z)) { vx = 0; vz = 0; } f.vx = vx; f.vz = vz; }
      const mouth = { x: f.x + Math.sin(p.cAng) * .75, y: f.y + 1.75, z: f.z + Math.cos(p.cAng) * .75 };
      if (t % K.beatFrames === 0 && t > 0) sim.emit(m, { type: 'ult_beat', owner: f.id, i: Math.round((t + c.cutscene.frames - c.music.startAt) / K.beatFrames) });
      if (t < K.frames) {
        const k = t / K.frames;
        if (t % 2 === 0) sim.emit(m, { type: 'corn_stream', id: f.id, x: mouth.x, y: mouth.y, z: mouth.z, dx: Math.sin(p.cAng), dz: Math.cos(p.cAng), n: Math.round(lerp(K.particles.from, K.particles.to, k * k)), k, t });
        const every = Math.round(lerp(K.volley.every[0], K.volley.every[1], k));
        if (t - p.lastVolley >= every && m.entities.reduce((q, e) => q + (e.visual && e.visual.id === 'corn_kernel' ? 1 : 0), 0) < K.maxLive) {
          p.lastVolley = t;
          const a = p.cAng + (m.rng() - .5) * K.volley.spread, V = K.volley;
          corn(m, f, V, a, { mn: K.mn, vy: V.vy * (.6 + m.rng() * .8), visual: { id: 'corn_kernel', spin: .3 + m.rng() * .4 }, hit: sim.makeHit(V.hit, { fx: 'corn', melee: false, stunCap: V.hit.stunCap, chip: true, mn: K.mn }) });
        }
        if (t >= K.cobFirst && (t - K.cobFirst) % K.cobEvery === 0 && p.cobN < K.cobMax) {                 // a giant cob on each bar
          p.cobN++;
          const C = K.cob, a = p.cAng + (m.rng() - .5) * .1;
          corn(m, f, C, a, { mn: K.mn, visual: { id: 'corn_cob', spin: .12 }, hit: sim.makeHit(C.hit, { fx: 'cob', melee: false, mn: K.mn }) });
          sim.emit(m, { type: 'cob_launch', id: f.id, x: mouth.x, y: mouth.y, z: mouth.z, dx: Math.sin(a), dz: Math.cos(a) });
          say(m, f, 'corn', true);
        }
        if (t >= p.nextPile) {                                                                                // temporary piles (the traction loss) near the opponents
          p.nextPile = t + K.piles.every;
          const live = m.entities.reduce((q, e) => q + (e.zone && e.zone.kind === 'corn' && e.owner === f.id ? 1 : 0), 0);
          if (live < K.piles.count) {
            const foes = foesOf(m, f), o = foes.length ? foes[ri(m, 0, foes.length - 1)] : null, a = m.rng() * 6.28, r = 1 + m.rng() * 3;
            const e = pileAt(m, f, (o ? o.x : f.x) + Math.sin(a) * r, (o ? o.z : f.z) + Math.cos(a) * r, K.piles.life, K.piles.radius);
            if (e) sim.emit(m, { type: 'corn_pile', id: f.id, x: e.x, y: e.y, z: e.z });
          }
        }
        if (t === Math.round(K.frames * .72)) say(m, f, 'hurt', true);
      } else {
        if (t === K.frames) sim.emit(m, { type: 'corn_stop', id: f.id, x: f.x, y: f.y, z: f.z });                // the vomiting stops
        if (t === K.frames + 14) sim.emit(m, { type: 'look_around', id: f.id, x: f.x, y: f.y, z: f.z });
        if (t === K.frames + 28) sim.emit(m, { type: 'deep_breath', id: f.id, x: f.x, y: f.y, z: f.z });
        const F = c.finale;
        if (!p.warned && f.ult <= F.warn) {
          p.warned = true;
          sim.emit(m, { type: 'cornpocalypse_warn', id: f.id, x: f.x, y: f.y, z: f.z, radius: F.radius, frames: f.ult, expand: F.expand });
        }
      }
    },
    /* the Cornpocalypse: one expanding blast, giant cobs fly across the arena, the platforms are covered in piles */
    finish(m, f, c) {
      const F = c.finale, em = { id: m.nextId++, ability: 'higher_than_corn', owner: f.id, t: 0, x: f.x, y: f.y, z: f.z, hit: {} };
      m.emitters.push(em);
      sim.emit(m, { type: 'cornpocalypse', id: f.id, x: f.x, y: f.y, z: f.z, radius: F.radius, expand: F.expand, slowmo: F.slowmo });
      sim.emit(m, { type: 'shake', amount: F.shake, scope: 'global', ids: [f.id] });
      const K = c.corn;
      for (let i = 0; i < F.cobs; i++) {                                                   // giant cobs fly outwards across the arena
        const a = (i / F.cobs) * Math.PI * 2 + m.rng() * .4, C = K.cob;
        corn(m, f, { speed: F.cobSpeed, vy: .22, gravity: C.gravity, life: F.cobLife, radius: C.radius, bounce: C.bounce }, a,
          { mn: K.mn, visual: { id: 'corn_cob', spin: .2 }, hit: sim.makeHit(Object.assign({}, C.hit, { damage: F.cobDamage }), { fx: 'cob', melee: false, mn: K.mn }) });
      }
      for (let i = 0; i < F.piles; i++) {                                                  // platforms (and the floor) end up covered in temporary corn piles
        const q = sim.majorPlatforms(m).length ? sim.majorPlatforms(m)[i % sim.majorPlatforms(m).length] : null;
        const x = i % 2 === 0 && q ? q.x + (m.rng() - .5) * q.hw : Math.sin(i * 2.4) * (m.arena.radius - 3) * m.rng(), z = i % 2 === 0 && q ? q.z + (m.rng() - .5) * q.hd : Math.cos(i * 2.4) * (m.arena.radius - 3) * m.rng();
        pileAt(m, f, x, z, F.pileLife, K.piles.radius);
      }
      f.p.celT = F.celebrate;
      sim.emit(m, { type: 'red_celebrate', id: f.id, kind: 'ult', x: f.x, y: f.y, z: f.z });         // wipes his mouth, raises another beer: cosmetic only (controls are never locked)
    },
    /* the owner was knocked out / eliminated mid-ultimate: stop the music (the engine wipes f.p on a KO, so nothing else would) */
    onOwnerKO(m, f) { sim.emit(m, { type: 'ult_music', on: false, owner: f.id, ko: true }); },
    tickEmitter(m, em) {
      const f = m.fighters[em.owner], F = defOf(f).ultimate.finale;
      m.ultCtx = em.owner;
      em.t++;
      const r = lerp(1.5, F.radius, Math.min(1, em.t / F.expand));
      if (em.t % 2 === 0) sim.emit(m, { type: 'corn_wave', id: f.id, x: em.x, y: em.y, z: em.z, radius: r, k: em.t / F.expand });
      for (const o of m.fighters) {
        if (o === f || !sim.alive(o) || o.inv > 0 || em.hit[o.id]) continue;
        const dx = o.x - em.x, dz = o.z - em.z, d = Math.hypot(dx, dz);
        if (d > r + .3 || Math.abs(o.y + 1 - (em.y + 1.5)) > F.vertical) continue;
        em.hit[o.id] = 1;
        sim.resolveHit(m, f, o, {
          damage: F.damage, dir: d > .05 ? { x: dx / d, z: dz / d } : { x: 0, z: 1 }, knockback: F.knockback, lift: F.lift, stun: F.stun, strength: 'ultimate', fx: 'cornpocalypse', melee: false, hitstop: 6,
          shield: { damage: F.damage * 2.6, push: .08, breakStun: 90, meterGain: 0 }, shake: { amount: .9, scope: 'involved', onShield: true }
        });
      }
      m.ultCtx = null;
      return !sim.alive(f) || em.t >= F.expand + 6;
    }
  });

  /* ---------------- AI profile: a spacing trickster who throws things ---------------- */
  LR.aiProfiles.register('red', Object.freeze(Object.assign({}, LR.aiProfiles.get('default'), {
    meleeRange: 3.4, closeSlow: 1.6, heavyW: .2, comboW: .5, grabW: .06, backoffW: .2, dodgeAwayW: .14, heavyHold: [2, 6],
    keep: 4.2, shoot: [2.4, 13], shootProb: .7, tapChance: .6, decideCd: [12, 26],
    splashRange: 3.2, splashProb: .05, rangedMin: 3, rangedMax: 11, rangedProb: .035,
    specialProb: .035, specialWhen: (f, d) => d > 3.5 && d < 12,
    ultRange: 13, ultProb: .08
  })));
})();
