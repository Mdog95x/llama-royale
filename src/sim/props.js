/* ==== sim/props.js — limited destructible scenery (PURE) ====
   Fence sections, crates, barrels, loose bales, scarecrows, signs, pallets. Breaking is mostly visual (a `prop_break` event the
   renderer turns into debris), with ONE gameplay effect: a destructible prop that is also a low platform (m.arena.platforms entry
   with the same id) disappears with it. Nothing destructible is ever part of an essential route, spawn or recovery path (the Kahler
   validator removes every destructible platform and re-checks), and the barn, silo and shed are not props at all.
   Triggers: heavy / finisher / slam / throw / ultimate hits near the prop, explosions, slam landings, large area ultimates,
   hard-launched fighters crashing into it, and moving box-shaped vehicle entities.
   Unreal: each prop is a BP_DestructibleFarmProp (Chaos Physics geometry collection); this module is the gameplay-side rule. */
(function () {
  const LR = globalThis.LR, sim = LR.sim;
  const STRONG = { heavy: 1, finisher: 1, slam: 1, throw: 1, ultimate: 2 };
  const CRASH_SPEED = sim.CRASH_SPEED || .55;   // launched-fighter speed (m/frame) that breaks scenery (shared with sim.pushOutSolids)
  const PROP_R = p => Math.max(p.hw, p.hd);

  sim.initProps = function (m) {
    const A = m.arena;
    m.props = (m.cfg.props === false ? [] : A.props || []).map(p => ({ id: p.id, kind: p.kind, x: p.x, z: p.z, hw: p.hw, hd: p.hd, hp: p.hp, platform: p.platform || null, broken: false }));
    m.propsBroken = 0;
  };

  sim.breakProp = function (m, p, cause) {
    if (p.broken) return false;
    p.broken = true; m.propsBroken++;
    if (p.platform) {                            // collision goes with it (this match's private copy of the platform list)
      const i = m.arena.platforms.findIndex(q => q.id === p.platform);
      if (i >= 0) m.arena.platforms.splice(i, 1);
      fixStanding(m, p);
    }
    sim.emit(m, { type: 'prop_break', id: p.id, kind: p.kind, x: p.x, z: p.z, cause: cause || 'hit' });
    return true;
  };
  /* anybody standing on a vanished platform simply falls: floorBelow is recomputed next tick (grounded flag cleared) */
  function fixStanding(m, p) {
    for (const f of m.fighters) if (f.ground && Math.abs(f.x - p.x) < p.hw + .5 && Math.abs(f.z - p.z) < p.hd + .5 && f.y > 0.05) { f.ground = false; f.coyote = 0; }
  }

  /* damage props within `r` of (x,z). power: 1 normal, 2 big. */
  sim.damageProps = function (m, x, z, r, power, cause) {
    let n = 0;
    for (const p of m.props) {
      if (p.broken) continue;
      if (Math.hypot(p.x - x, p.z - z) > r + PROP_R(p)) continue;
      p.hp -= power;
      if (p.hp <= 0 && sim.breakProp(m, p, cause)) n++;
    }
    return n;
  };

  /* once per simulated frame; `from` is the index of the first event this frame produced */
  sim.tickProps = function (m, from) {
    if (!m.props || !m.props.length) return;
    for (let i = from; i < m.events.length; i++) {
      const e = m.events[i];
      if (e.type === 'hit' && STRONG[e.strength] && !e.shielded) sim.damageProps(m, e.x, e.z, 1.4, STRONG[e.strength], 'hit');
      else if (e.type === 'explosion') sim.damageProps(m, e.x, e.z, Math.min(e.radius || 3, 9), 2, 'explosion');
      else if (e.type === 'slam_land') sim.damageProps(m, e.x, e.z, Math.min(e.radius || 3, 6), 1, 'slam');
    }
    for (const f of m.fighters) {                // a launched fighter crashing into scenery
      if (!sim.alive(f) || !f.launched) continue;
      const sp = Math.hypot(f.vx + f.kx, f.vz + f.kz);
      if (sp > CRASH_SPEED) for (const p of m.props) if (!p.broken && f.y < 2.2 && Math.abs(f.x - p.x) < p.hw + .7 && Math.abs(f.z - p.z) < p.hd + .7) { p.hp -= 1; if (p.hp <= 0) sim.breakProp(m, p, 'crash'); }
    }
    for (const e of m.entities) {                // vehicles (box-shaped, moving) plough through scenery
      if (!e.shape || e.shape.type !== 'box' || Math.hypot(e.vx, e.vz) < .2) continue;
      for (const p of m.props) if (!p.broken && Math.abs(e.x - p.x) < (e.shape.hx || 1) + p.hw && Math.abs(e.z - p.z) < (e.shape.hz || 1) + p.hd) { p.hp -= 1; if (p.hp <= 0) sim.breakProp(m, p, 'vehicle'); }
    }
  };
})();
