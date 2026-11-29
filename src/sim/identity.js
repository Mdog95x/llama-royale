/* ==== sim/identity.js — character-specific combat mechanics, all driven by def.combat (PURE) ====
   One place for the per-llama twists on the shared melee system. Each block is optional:

     combat: {
       sound:    'fist' | 'baton' | 'blade' | 'axe' | 'guitar' | ...   impact-sound profile (audio layer reads it)
       charge:   false                      heavy does not charge: holding attack fires it at once (no charge glow / tiers)
       momentum: { dmg, kb, min }           Green: attacks started at speed hit harder (speed fraction of max sprint, from `min`)
       heat:     { perHit, heavyHit, max, hotAt, hold, decay, hotFrames, dmg, kb }
                                            Black's Meltdown: landed sword hits build HEAT; at hotAt the blade is EMPOWERED;
                                            reaching max vents a Meltdown (empowered for hotFrames, then heat resets)
       streak:   { key, at, dmg, kb, spend } Neon: a forward heavy spends `spend` of the passive meter f.p[key] (if >= at) for power
       tick:     { window, skip, max, dmg, kb, keep }
     Moves may also carry hit.slow = { factor, frames } (a brief, non-stacking slow on a landed melee hit).
                                            Clear's Tick Manipulation: chaining a combo hit within `window` frames of the earliest
                                            chain frame (pressed in time, not buffered early, no mashing during the hit) skips `skip` windup frames and stacks Calculated Risk (+dmg/+kb per stack,
                                            up to max). A whiffed combo hit or `keep` frames without a perfect tick drops the stacks.
     }
   State lives in f.p (serialised with the match, so online play stays in sync). Nothing here uses randomness. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, U = LR.util;
  const C = def => def.combat || {};

  /* called by moves.begin(): remember how fast the fighter was moving when the attack started */
  sim.identityStart = function (m, f, def, act) {
    const M = C(def).momentum;
    if (!M) return;
    const top = def.stats.speed * (def.stats.sprintMult || 1.5), sp = Math.hypot(f.vx, f.vz);
    act.mom = U.clamp((sp / top - M.min) / (1 - M.min), 0, 1);
  };

  /* called for every landed melee hit description before it is resolved: scale damage / knockback */
  sim.identityHit = function (m, f, def, a, out) {
    const K = C(def), p = f.p;
    let dm = 1, km = 1;
    if (K.momentum && a && a.mom > 0) {
      dm *= 1 + K.momentum.dmg * a.mom; km *= 1 + K.momentum.kb * a.mom;
      out.momentum = a.mom;
      if (a.mom > .6 && !a.momFx) { a.momFx = true; sim.emit(m, { type: 'momentum_strike', id: f.id, k: a.mom, x: f.x, y: f.y + 1, z: f.z }); }
    }
    if (K.heat && p.hot > 0) { dm *= 1 + K.heat.dmg; km *= 1 + K.heat.kb; out.heat = true; }
    if (K.streak && a && a.streak) { dm *= 1 + K.streak.dmg; km *= 1 + K.streak.kb; out.streak = true; }
    if (K.tick && p.tickN > 0) { dm *= 1 + K.tick.dmg * p.tickN; km *= 1 + K.tick.kb * p.tickN; out.tickN = p.tickN; }
    if (dm !== 1 || km !== 1) {
      out.damage *= dm; out.meterGain *= dm;
      out.knockback = { base: out.knockback.base * km, scale: out.knockback.scale * km };
      if (out.shield) out.shield = Object.assign({}, out.shield, { damage: out.shield.damage * dm });
    }
    return out;
  };

  /* called when a heavy is released: Neon spends Momentum for an empowered heavy */
  sim.identityHeavy = function (m, f, def, act) {
    const S = C(def).streak, p = f.p;
    if (!S || act.dir !== 'forward' || !(p[S.key] >= S.at)) return;
    p[S.key] = Math.max(0, p[S.key] - S.spend); act.streak = true;
    sim.emit(m, { type: 'streak_spend', id: f.id, key: S.key, x: f.x, y: f.y + 1, z: f.z });
  };

  /* called after a melee hit resolved (res from sim.resolveHit) */
  sim.identityLanded = function (m, f, def, a, res, tgt) {
    const H = C(def).heat, p = f.p, SL = a.move.hit && a.move.hit.slow;
    if (SL && tgt && res && !res.shielded) { sim.applySlow(tgt, SL.factor, SL.frames); sim.emit(m, { type: 'tangle', id: f.id, target: tgt.id, fx: a.move.hit.fx, x: tgt.x, y: tgt.y + 1, z: tgt.z }); }   // hit.slow: a brief tangle / slow (Red's yarn)
    if (!H || !res || res.shielded) return;
    if (p.heat == null) p.heat = 0;
    if (p.vent > 0) return;                                   // venting: the blade is already at its hottest
    p.heat = Math.min(H.max, p.heat + (a.kind === 'heavy' ? H.heavyHit : H.perHit)); p.heatT = H.hold;
    if (p.heat >= H.hotAt && !(p.hot > 0)) sim.emit(m, { type: 'heat_hot', id: f.id, x: f.x, y: f.y + 1, z: f.z });
    if (p.heat >= H.hotAt) p.hot = Math.max(p.hot || 0, H.hold);
    if (p.heat >= H.max) { p.hot = H.hotFrames; p.vent = H.hotFrames; sim.emit(m, { type: 'meltdown', id: f.id, x: f.x, y: f.y + 1, z: f.z }); }
    p.lvl = p.heat >= H.max ? 3 : p.heat >= H.hotAt ? 2 : p.heat >= H.hotAt / 2 ? 1 : 0;
  };

  /* combo chaining: a perfectly timed press (Clear's Tick Manipulation). Returns the windup frames to skip. */
  sim.identityChain = function (m, f, def, a, age) {
    const T = C(def).tick, p = f.p;
    if (!T) return 0;
    const pressT = a.t - (age || 0);                                                           // the frame the button was actually pressed
    if (!a.early && pressT >= a.move.chainFrom - 1 && pressT - a.move.chainFrom <= T.window) {
      p.tickN = Math.min(T.max, (p.tickN || 0) + 1); p.tickT = T.keep;
      sim.emit(m, { type: 'tick_perfect', id: f.id, n: p.tickN, x: f.x, y: f.y + 1.6, z: f.z });
      return T.skip;
    }
    return 0;
  };

  /* a move ended: a whiffed combo hit drops Calculated Risk */
  sim.identityEnd = function (m, f, def, a) {
    const T = C(def).tick, p = f.p;
    if (T && a.kind === 'combo' && !a.connected && p.tickN > 0) { p.tickN = 0; sim.emit(m, { type: 'tick_lost', id: f.id }); }
  };

  /* every frame */
  sim.identityTick = function (m, f, def) {
    const K = C(def), p = f.p;
    if (K.heat) {
      if (p.heat == null) { p.heat = 0; p.lvl = 0; }
      if (p.hot > 0) p.hot--;
      if (p.vent > 0 && --p.vent === 0) { p.heat = 0; p.hot = 0; p.lvl = 0; sim.emit(m, { type: 'heat_vented', id: f.id }); }
      if (p.heatT > 0) p.heatT--;
      else if (p.heat > 0 && !(p.vent > 0)) { p.heat = Math.max(0, p.heat - K.heat.decay); p.lvl = p.heat >= K.heat.hotAt ? 2 : p.heat >= K.heat.hotAt / 2 ? 1 : 0; }
    }
    if (K.tick && p.tickT > 0 && --p.tickT === 0 && p.tickN > 0) { p.tickN = 0; sim.emit(m, { type: 'tick_lost', id: f.id }); }
    if (f.state === 'hitstun' && p.tickN > 0) { p.tickN = 0; p.tickT = 0; }                // getting hit breaks your rhythm
  };

  /* generic special-slot melee move (V / G / E): `move` is a full move (see LR.moveset.melee) */
  LR.abilities.register('melee_move', {
    slots: ['special', 'special2', 'splash'],
    canStart(m, f, c) { return f.state === 'neutral' && (f.ground || c.air !== false) && !(c.air === 'once' && f.airAbil && !f.ground); },
    start(m, f, c, n) {
      if (c.air === 'once' && (!f.ground || c.boost)) f.airAbil = true;                     // a launch (Gas Boost, Reactor Vent) uses the airtime's one use even from the ground
      sim.beginMove(m, f, n, c.kind || 'special', c.move, { assist: c.assist != null ? c.assist : 2.8 });
      if (c.boost && f.act && f.act.move === c.move) {                               // a propulsion move (Reactor Vent): a burst in the held / facing direction
        const B = c.boost, a = B.home ? sim.homeAngle(m, f, f.atkAng) : f.atkAng; if (B.home) { f.atkAng = a; f.ang = a; f.faceWant = a; } f.vx = Math.sin(a) * B.h; f.vz = Math.cos(a) * B.h; f.vy = Math.max(f.vy, B.v); f.ground = false;
      }
      sim.emit(m, { type: c.event || 'melee_special', id: f.id, move: c.move.id, x: f.x, y: f.y, z: f.z });
    }
  });
})();
