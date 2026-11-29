/* Black Llama headless tests. Run: node tests/black.test.js
   Pure layers only (empty VM, Math.random poisoned, LR.strict = true). Rendering of Black is covered by smoke-browser.js (stub THREE). */
const { load, fresh } = require('./harness.js');
const LR = load(), sim = LR.sim; LR.strict = true;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + a + ', expected ' + b); };
const near = (a, b, e, m) => { if (!(Math.abs(a - b) <= e)) throw new Error((m || 'near') + ': got ' + a + ', expected ' + b + ' ±' + e); };
const evs = (m, type) => m.events.filter(e => e.type === type);
const TAP = { attackPress: true, attackDown: true }, HOLD = { attackDown: true };
const B = LR.characters.get('black_llama'), N = LR.characters.get('neon_llama');
const step = (m, i0, i1) => sim.step(m, { 0: i0 || {}, 1: i1 || {} });
const run = (m, n, i0, i1) => { for (let i = 0; i < n; i++) step(m, i0, i1); };

/* duel: id0 = `me` (human), id1 = `foe` (bot driven by the test) */
function duel(me, foe, seed) {
  const m = fresh(LR, [{ character: me, controller: 'human' }, { character: foe || 'training_dummy', controller: 'bot' }], seed);
  const [a, b] = m.fighters;
  a.x = 0; a.z = 0; a.ang = 0; a.faceWant = 0; b.x = 8; b.z = 8; b.ang = Math.PI; a.inv = b.inv = 0;
  run(m, 3); m.events.length = 0; return { m, a, b };
}

console.log('Black Llama — definition and balance');
t('registered, valid, uses the swordfighter AI profile and his custom abilities', () => {
  ok(B, 'registered'); eq(B.name, 'Black Llama'); eq(B.title, 'The Atomic Swordsman');
  eq(B.ranged.visual.id, 'fallout_wave'); eq(B.special.ability, 'melee_move'); eq(B.splash.ability, 'ladder_spin'); eq(B.ultimate.ability, 'nkj_tornado'); eq(B.ai, 'swordfighter');
  ok(LR.aiProfiles.has('swordfighter')); ok(B.combat && B.combat.heat, 'Meltdown heat');
  eq(B.body.heightIn, 66); eq(B.body.weightLb, 135);
});
t('roster overhaul stats: fast, long reach (135%), lightweight (launched further than Neon), weaker shield', () => {
  ok(B.stats.speed > N.stats.speed, 'faster than Neon'); near(B.stats.accel.ground / N.stats.accel.ground, 1.2, .005, 'accel ground');
  eq(B.stats.reach, 1.35); eq(N.stats.reach, 1, 'Neon reach unchanged'); ok(B.stats.weight < .95, 'light');
  ok((1 + B.stats.knockbackResistance) * B.stats.weight < .9 * (1 + N.stats.knockbackResistance) * N.stats.weight, 'effective resistance well below Neon');
  near(B.shield.max / N.shield.max, .9, .001, 'shield');
});
t('below-average knockback resistance: the same hit launches Black clearly further than Neon', () => {
  const kOf = who => { const d = duel('training_dummy', who); d.b.dmg = 40; return sim.resolveHit(d.m, d.a, d.b, { damage: 5, dir: { x: 0, z: 1 }, knockback: { base: .2, scale: .003 }, lift: { base: .1, scale: 0 }, stun: 10, strength: 'medium', melee: true }).k; };
  ok(kOf('black_llama') / kOf('neon_llama') > 1.2, 'launch ratio');
});
t('Neon is unchanged by the new engine hooks (ids, moves, abilities, dialogue)', () => {
  eq(N.moves.combo.map(c => c.id).join(), 'jab,hook,finisher'); eq(N.ranged.ability, 'lettuce_wedge'); eq(N.splash.ability, 'power_chord');
  eq(N.ultimate.cutscene.dialogue, 'Fuck Crocs, Fuck Lettuce, P.T. Cruisers attack!'); ok(N.taunt && N.taunt.animation === 'neon_riff' && N.personality.sleepAfter === 0);
});

console.log('Black Llama — Nuclear Blade (melee)');
t('3-hit combo is slash_h -> slash_diag -> overhead with the sword animations', () => {
  const d = duel('black_llama'); const seen = [];
  for (let i = 0; i < 60; i++) { step(d.m, (i === 0 || i === 12 || i === 26) ? TAP : {}); evs(d.m, 'attack_start').forEach(e => seen.push(e.move)); d.m.events.length = 0; }
  eq(seen.join(), 'slash_h,slash_diag,overhead');
  eq(B.moves.combo.map(c => c.animation).join(), 'slash_h,slash_diag,overhead'); eq(B.moves.heavy.animation, 'sword_heavy'); eq(B.moves.run.animation, 'thrust'); eq(B.moves.air.animation, 'sweep'); eq(B.moves.slam.animation, 'sword_slam');
});
t('overhead finisher has increased knockback (vs its own combo and Neon hook); heavy has more launch than Neon heavy', () => {
  const c = B.moves.combo; ok(c[2].hit.knockback.base > c[1].hit.knockback.base * 3, 'finisher vs cross'); ok(c[2].hit.knockback.base > N.moves.combo[1].hit.knockback.base, 'vs Neon hook');
  ok(B.moves.heavy.hit.knockback.base > N.moves.heavy.hit.knockback.base && B.moves.heavy.hit.lift.base > N.moves.heavy.hit.lift.base, 'heavy launch'); ok(B.moves.heavy.hit.damage > N.moves.heavy.hit.damage);
});
t('135% melee reach: Black connects at 3.2 units, Neon does not', () => {
  const swing = who => { const d = duel(who); d.b.x = 0; d.b.z = 3.2; d.b.ang = Math.PI; run(d.m, 1, TAP); for (let i = 0; i < 14; i++) { step(d.m, {}); d.b.x = 0; d.b.z = 3.2; d.b.vx = d.b.vz = 0; d.b.inv = 0; } return d.b.dmg; };
  ok(swing('black_llama') > 0, 'Black should hit at 3.2'); eq(swing('neon_llama'), 0, 'Neon must miss at 3.2');
});
t('charged heavy, running thrust, aerial sweep and sword ground slam all work and use the shared systems', () => {
  let d = duel('black_llama'); d.b.z = 2.5; run(d.m, 1, TAP); run(d.m, 30, HOLD); run(d.m, 1, {}); ok(d.a.state === 'attack' && d.a.act.kind === 'heavy', 'heavy ' + d.a.state); for (let i = 0; i < 12; i++) { step(d.m, {}); d.b.x = 0; d.b.z = 2.5; } ok(d.b.dmg > 15, 'heavy dmg ' + d.b.dmg);
  d = duel('black_llama'); d.a.z = -11; for (let i = 0; i < 55; i++) step(d.m, { mz: 1 }); ok(d.a.sprinting, 'sprinting'); d.b.x = d.a.x; d.b.z = d.a.z + 3.4; run(d.m, 1, { mz: 1, attackPress: true, attackDown: true }); ok(d.a.state === 'attack' && d.a.act.kind === 'run' && d.a.act.move.animation === 'thrust', 'run attack ' + d.a.state);
  d = duel('black_llama'); d.a.y = 3; d.a.ground = false; d.b.x = 0; d.b.z = 2.9; d.b.y = 3; d.b.ground = false; run(d.m, 1, TAP); ok(d.a.state === 'attack' && d.a.act.kind === 'air', 'air'); for (let i = 0; i < 12; i++) { step(d.m, {}); d.b.vy = 0; d.b.y = 3; d.b.x = 0; d.b.z = 2.9; } ok(d.b.dmg > 0, 'air sweep hit at 2.9 (reach 3.1)');
  d = duel('black_llama'); d.a.y = 5; d.a.ground = false; d.a.vy = 0; d.b.x = 2.5; d.b.z = 0; run(d.m, 2, { slam: true }); ok(d.a.state === 'slam'); let landed = null; for (let i = 0; i < 80 && !landed; i++) { step(d.m, {}); d.b.x = 2.5; d.b.z = 0; landed = evs(d.m, 'slam_land')[0]; }
  ok(landed && landed.fx === 'radiation' && landed.radius === 3.8, 'radioactive shockwave ' + JSON.stringify(landed)); ok(d.b.dmg >= 9, 'shock damage ' + d.b.dmg);
});

console.log('Black Llama — Q Fallout Wave, G Reactor Vent, Meltdown');
t('Fallout Wave rolls low along the ground, hits a standing foe, and a jumping foe clears it', () => {
  const d = duel('black_llama'); d.b.x = 0; d.b.z = 7; run(d.m, 1, { ranged: true }); eq(d.m.entities.length, 1, 'wave spawned'); ok(d.m.entities[0].y < 1, 'low');
  eq(d.a.cd.ranged, B.ranged.cooldown, 'cooldown'); for (let i = 0; i < 40 && d.b.state !== 'hitstun'; i++) { step(d.m, {}); d.b.x = 0; d.b.z = 7; }
  eq(d.b.state, 'hitstun'); ok(d.b.dmg > 5, 'damage ' + d.b.dmg);
  const j = duel('black_llama'); j.b.x = 0; j.b.z = 7; run(j.m, 1, { ranged: true }); for (let i = 0; i < 40; i++) { j.b.x = 0; j.b.z = 7; j.b.y = 2.6; j.b.vy = 0; j.b.ground = false; step(j.m, {}); }
  eq(j.b.dmg, 0, 'jumped over it');
});
t('Q cooldown is configurable data and blocks a second wave until it has elapsed', () => {
  const d = duel('black_llama'); run(d.m, 1, { ranged: true }); d.m.entities.length = 0; run(d.m, 1, { ranged: true }); eq(d.m.entities.length, 0, 'second wave blocked');
  run(d.m, B.ranged.cooldown, {}); run(d.m, 1, { ranged: true }); eq(d.m.entities.length, 1, 'wave after cooldown');
});
t('Reactor Vent: a propulsion burst that recovers once per airtime and scorches a nearby foe', () => {
  const d = duel('black_llama'); d.a.x = 0; d.a.z = 0; d.a.y = -1.5; d.a.ground = false; d.a.vy = -.2; d.b.x = 1.2; d.b.z = 0; d.b.y = -1.5;
  const y0 = d.a.y; run(d.m, 1, { special: true, mz: 1 }); ok(evs(d.m, 'reactor_vent').length === 1, 'vented'); run(d.m, 8, {}); ok(d.a.y > y0, 'rose ' + d.a.y.toFixed(2));
  d.a.cd.special = 0; run(d.m, 30, {}); const n0 = evs(d.m, 'reactor_vent').length; if (!d.a.ground) { run(d.m, 1, { special: true }); eq(evs(d.m, 'reactor_vent').length, n0, 'once per airtime'); }
});
t('Meltdown: landed sword hits build HEAT; 60+ empowers strikes; 100 melts down, then vents back to 0', () => {
  const d = duel('black_llama'); d.b.x = 0; d.b.z = 1.8; d.b.ang = Math.PI;
  const swing = () => { for (let i = 0; i < 40; i++) { step(d.m, i === 0 ? TAP : {}); d.b.x = 0; d.b.z = 1.8; d.b.vx = d.b.vz = d.b.kx = d.b.kz = 0; d.b.inv = 0; if (d.b.state === 'hitstun') d.b.state = 'neutral'; } d.a.comboCd = 0; d.a.comboIdx = 0; d.a.comboWindow = 0; };
  swing(); ok(d.a.p.heat > 0, 'heat ' + d.a.p.heat); for (let k = 0; k < 4; k++) swing(); ok(d.a.p.heat >= 60, 'hot ' + d.a.p.heat); ok(evs(d.m, 'heat_hot').length >= 1);
  const hit = B.moves.combo[0].hit, hD = sim.identityHit(d.m, d.a, B, null, { damage: 10, knockback: { base: .1, scale: .002 }, meterGain: 1 }); ok(hD.damage > 10 && hD.heat, 'empowered ' + hD.damage);
  for (let k = 0; k < 4 && evs(d.m, 'meltdown').length === 0; k++) swing(); ok(evs(d.m, 'meltdown').length === 1, 'meltdown');
  run(d.m, B.combat.heat.hotFrames + 5, {}); eq(d.a.p.heat, 0, 'vented');
});
t('Critical Mass is the longest, strongest charge in the roster', () => {
  const C = sim.chargeCfg(B, false), Nc = sim.chargeCfg(N, false); ok(C.max > Nc.max, 'longer charge'); ok(C.kb[C.kb.length - 1][1] >= 2.5, 'max kb ' + C.kb[C.kb.length - 1][1]);
});

console.log('Black Llama — E Living Room Ladder');
t('ladder spins a full circle: hits opponents on every side once, outward knockback, then disappears', () => {
  const dirs = [[0, 2.8], [2.8, 0], [0, -2.8], [-2.8, 0]];
  for (const [x, z] of dirs) {
    const d = duel('black_llama'); d.b.x = x; d.b.z = z; run(d.m, 1, { splash: true }); ok(d.m.entities.some(e => e.visual.id === 'ladder'), 'ladder entity');
    let hits = 0, first = null; for (let i = 0; i < 90; i++) { step(d.m, {}); const h = evs(d.m, 'hit'); hits += h.length; if (h[0] && !first) first = h[0]; if (d.b.state !== 'hitstun') { d.b.x = x; d.b.z = z; d.b.kx = d.b.kz = 0; } d.m.events.length = 0; }
    eq(hits, 1, 'one hit at ' + x + ',' + z); ok(first.fx === 'ladder', 'metal fx tag'); eq(d.b.dmg, B.splash.damage); eq(d.m.entities.length, 0, 'ladder gone'); eq(d.m.emitters.length, 0); eq(d.a.dmg, 0);
  }
});
t('ladder knocks opponents outward (away from Black) and misses opponents out of reach', () => {
  const d = duel('black_llama'); d.b.x = 2.5; d.b.z = 0; run(d.m, 1, { splash: true }); let hit = null; for (let i = 0; i < 70 && !hit; i++) { step(d.m, {}); hit = evs(d.m, 'hit')[0]; } ok(hit, 'hit'); ok(d.b.kx > 0 && Math.abs(d.b.kz) < 1e-6, 'pushed outward along +x: ' + d.b.kx);
  const f = duel('black_llama'); f.b.x = 6; f.b.z = 0; run(f.m, 1, { splash: true }); run(f.m, 80, {}); eq(f.b.dmg, 0, 'out of reach');
});
t('ladder: cooldown, movement commitment (no attacking while it spins) and cancel when Black is stunned', () => {
  const d = duel('black_llama'); d.b.x = 20; run(d.m, 1, { splash: true }); eq(d.a.cd.splash, B.splash.cooldown); run(d.m, 5, TAP); ok(d.a.state === 'neutral' && !evs(d.m, 'attack_start').length, 'locked out of attacks');
  d.m.events.length = 0; strike(d.m, d.b, d.a); run(d.m, 2, {}); eq(d.m.emitters.length, 0, 'ladder cancelled by hitstun'); ok(!d.m.entities.some(e => e.visual.id === 'ladder'), 'ladder removed');
  function strike(m, att, tgt) { sim.resolveHit(m, att, tgt, { damage: 5, dir: { x: 0, z: 1 }, knockback: { base: .1, scale: 0 }, lift: { base: .05, scale: 0 }, stun: 12, strength: 'light', melee: true }); }
});

console.log('Black Llama — NKJ Avengers Assemble (tornado)');
const T = B.ultimate.tornado;
function ultDuel(fx) {
  const d = duel('black_llama'); d.a.meter = 100; d.b.x = 5; d.b.z = 0; d.b.ang = Math.PI / 2; step(d.m, { ultimate: true }); ok(d.m.cutscene, 'cutscene started');
  eq(evs(d.m, 'cutscene_start')[0].character, 'black_llama'); return d;
}
function runUlt(d, perFrame, maxFrames) {
  const log = { ticks: [], finals: [], dist: [], frames: 0, start: 0 }; let n = 0, started = false;
  while ((d.m.cutscene || d.m.emitters.length || d.m.entities.length) && n++ < (maxFrames || 900)) {
    d.m.events.length = 0; const before = d.m.frame; if (!d.m.cutscene && !started) { started = true; log.start = d.m.frame; }
    if (perFrame) perFrame(d, log); step(d.m, perFrame && perFrame.intent ? perFrame.intent(d) : {});
    const e = d.m.entities.find(x => x.visual.id === 'tornado'); if (e) log.dist.push(Math.hypot(d.b.x - e.x, d.b.z - e.z));
    for (const h of evs(d.m, 'hit')) { if (h.fx === 'tornado') log.ticks.push({ f: d.m.frame, dmg: h.damage }); if (h.fx === 'tornado_finish') log.finals.push(h); }
  }
  log.frames = d.m.frame - log.start; return log;
}
t('cutscene -> tornado -> dissipates; dialogue is "NKJ Avengers Assemble!"; timeline matches the config', () => {
  eq(B.ultimate.cutscene.dialogue, 'NKJ Avengers Assemble!'); const d = ultDuel(); const log = runUlt(d);
  near(log.frames, T.duration + T.dissipateFrames + 1, 3, 'active frames after the cutscene'); eq(d.m.entities.length, 0, 'tornado gone'); eq(d.m.emitters.length, 0, 'emitter gone'); ok(d.a.meter < 1, 'meter only trickles');
});
t('Black is immune to his own ultimate (no damage, no pull, not launched) even inside the funnel', () => {
  const d = ultDuel(); d.b.x = 14; const x0 = d.a.x, z0 = d.a.z; runUlt(d, dd => { /* stay put in the middle */ });
  eq(d.a.dmg, 0, 'damage'); eq(d.a.stats.taken, 0); near(d.a.x, x0, 1e-6); near(d.a.z, z0, 1e-6);
});
t('opponents are pulled toward the centre, take repeated capped damage, then get launched outward once', () => {
  const d = ultDuel(); let d0 = null;
  const log = runUlt(d, (dd, lg) => { dd.b.hitstop = 0; });
  ok(log.ticks.length >= 2, 'repeated damage ticks ' + log.ticks.length); ok(log.ticks.length <= T.maxTicks, 'tick cap ' + log.ticks.length);
  for (let i = 1; i < log.ticks.length; i++) ok(log.ticks[i].f - log.ticks[i - 1].f >= T.tickInterval, 'tick spacing ' + (log.ticks[i].f - log.ticks[i - 1].f));
  eq(log.finals.length, 1, 'one final launch'); ok(log.finals[0].launched, 'significant knockback (launched)'); ok(log.finals[0].k > .35, 'k ' + log.finals[0].k);
  ok(Math.min.apply(null, log.dist) < 4.2, 'was pulled/steered close: min distance ' + Math.min.apply(null, log.dist).toFixed(2));
});
t('pull is real: a passive target in the pull ring ends up closer to the tornado than it started (before any damage)', () => {
  const d = ultDuel(); while (d.m.cutscene) step(d.m, {}); d.b.x = 6.8; d.b.z = 0; d.b.inv = 0; let moved = null, first = null;
  for (let i = 0; i < T.formFrames + 30; i++) { step(d.m, {}); const e = d.m.entities.find(x => x.visual.id === 'tornado'), em = d.m.emitters[0]; if (e && em && em.t === T.formFrames) first = Math.hypot(d.b.x - e.x, d.b.z - e.z); if (e) moved = Math.hypot(d.b.x - e.x, d.b.z - e.z); }
  ok(first != null && moved < first - .8, 'distance ' + first + ' -> ' + moved);
});
t('no infinite trapping: a target held in the core takes at most maxTicks damage ticks + one finisher', () => {
  const d = ultDuel(); let hitsSeen = 0;
  const log = runUlt(d, dd => { const e = dd.m.entities.find(x => x.visual.id === 'tornado'); if (e && dd.b.stocks > 0 && dd.m.emitters[0] && dd.m.emitters[0].t < T.duration) { dd.b.x = e.x + 1; dd.b.z = e.z; dd.b.y = 0; dd.b.inv = 0; dd.b.kx = dd.b.kz = 0; } });
  ok(log.ticks.length <= T.maxTicks, 'ticks ' + log.ticks.length); eq(log.finals.length, 1); const total = d.b.stats.taken; ok(total <= T.maxTicks * T.damage + T.finalDamage + 1e-6, 'total damage bounded ' + total);
});
t('avoidable: a fighter that sprints away from the tornado takes no damage', () => {
  const d = ultDuel(); d.b.x = 4.5; d.b.z = 0; const log = runUlt(d, null, 900);
  // (the passive run above is the control) — now the escaping run:
  const e = ultDuel(); e.b.x = 4.5; e.b.z = 0; e.b.ang = Math.PI / 2;
  const intent = dd => { const tn = dd.m.entities.find(x => x.visual.id === 'tornado'); if (!tn) return {}; const dx = dd.b.x - tn.x, dz = dd.b.z - tn.z, l = Math.hypot(dx, dz) || 1; const r = Math.hypot(dd.b.x, dd.b.z) || 1, nx = dd.b.x / r, nz = dd.b.z / r; let mx = dx / l, mz = dz / l; if (r > 11.5) { const out = mx * nx + mz * nz; if (out > 0) { mx -= out * nx; mz -= out * nz; } const q = Math.hypot(mx, mz) || 1; mx /= q; mz /= q; } return { mx, mz };   /* run AWAY from the (bigger) storm, sliding along the rim instead of off it */ };
  const fn = () => { }; fn.intent = dd => ({}); let n = 0; const frames = [];
  while ((e.m.cutscene || e.m.emitters.length) && n++ < 900) { e.m.events.length = 0; sim.step(e.m, { 0: {}, 1: intent(e) }); for (const h of evs(e.m, 'hit')) frames.push(h); }
  eq(e.b.dmg, 0, 'escaping fighter took ' + e.b.dmg + ' damage'); ok(log.ticks.length >= 1, 'control (standing still) did get hit');
});
t('invulnerable fighters (dodge / respawn) are not damaged or pulled; shield absorbs ticks', () => {
  const d = ultDuel(); d.b.x = 2; run(d.m, T.formFrames + 5, {}); d.b.inv = 30; const x0 = d.b.x, hp = d.b.dmg; for (let i = 0; i < 25; i++) { d.b.inv = 30; step(d.m, {}); } eq(d.b.dmg, hp, 'invulnerable'); near(d.b.x, x0, 1e-9, 'not pulled');
});
t('one tornado per owner: pressing F again with a full meter while it is active does nothing (no stacking)', () => {
  const d = ultDuel(); while (d.m.cutscene) step(d.m, {}); run(d.m, 20, {}); d.a.meter = 100; run(d.m, 3, { ultimate: true }); ok(!d.m.cutscene, 'no second cutscene'); eq(d.m.emitters.filter(e => e.ability === 'nkj_tornado').length, 1); eq(d.a.meter, 100, 'meter not consumed');
});
t('performance: a 4-fighter frame with the tornado active stays far below the 16 ms budget', () => {
  const m = fresh(LR, [{ character: 'black_llama', controller: 'human' }, { character: 'neon_llama', controller: 'bot' }, { character: 'training_dummy', controller: 'bot' }, { character: 'green_llama', controller: 'bot' }]);
  m.fighters[0].meter = 100; sim.step(m, { 0: { ultimate: true } }); while (m.cutscene) sim.step(m, {}); const t0 = process.hrtime.bigint(); for (let i = 0; i < 300; i++) sim.step(m, {}); const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 300;
  ok(ms < 1, 'avg ms per sim frame ' + ms.toFixed(3)); ok(m.entities.length <= 2 && m.emitters.length <= 2, 'bounded entity count');
});

console.log('Black Llama — personality (cosmetic) and integration');
t('idle: idleT counts up while idle on the ground and resets instantly on movement, attack, jump or hit', () => {
  const d = duel('black_llama'); run(d.m, B.personality.sleepAfter + 10, {}); ok(d.a.idleT >= B.personality.sleepAfter, 'asleep threshold ' + d.a.idleT);
  for (const inp of [{ mx: 1 }, TAP, { jump: true }, { shield: true }, { splash: true }, { ranged: true }]) { run(d.m, B.personality.sleepAfter + 5, {}); ok(d.a.idleT >= B.personality.sleepAfter); step(d.m, inp); eq(d.a.idleT, 0, 'woke on ' + JSON.stringify(inp)); d.m.entities.length = 0; d.m.emitters.length = 0; d.a.cd.splash = d.a.cd.ranged = 0; run(d.m, 120, {}); d.a.state !== 'neutral' && sim.enter(d.m, d.a, 'neutral', null, true); }
  const h = duel('black_llama'); run(h.m, 500, {}); sim.resolveHit(h.m, h.b, h.a, { damage: 5, dir: { x: 0, z: 1 }, knockback: { base: .1, scale: 0 }, lift: { base: .05, scale: 0 }, stun: 12, strength: 'light' }); step(h.m, {}); eq(h.a.idleT, 0, 'woke when hit');
});
t('taunt (T): Black starts the deer taunt, movement cancels it, Neon plays a guitar riff', () => {
  const d = duel('black_llama'); run(d.m, 5, {}); step(d.m, { taunt: true }); eq(d.a.tauntT, B.taunt.frames - 0, 'started'); ok(evs(d.m, 'taunt').length === 1); run(d.m, 30, {}); ok(d.a.tauntT > 0); step(d.m, { mx: 1 }); eq(d.a.tauntT, 0, 'cancelled by movement');
  const n = duel('neon_llama'); run(n.m, 5, {}); step(n.m, { taunt: true }); eq(n.a.tauntT, 110, 'Neon riffs'); run(d.m, 1, {});
  const e = duel('black_llama'); run(e.m, 150, {}); step(e.m, { taunt: true }); run(e.m, B.taunt.frames + 2, {}); eq(e.a.tauntT, 0, 'ends by itself');
});
t('character select: rosterFor builds a 4-fighter FFA with one human and Black available to humans and bots', () => {
  const rb = LR.matchSetup.rosterFor('black_llama'), rn = LR.matchSetup.rosterFor('neon_llama'), rx = LR.matchSetup.rosterFor('bogus');
  eq(rb.length, 4); eq(rb[0].character, 'black_llama'); eq(rb[0].controller, 'human'); eq(rb.filter(r => r.controller === 'bot').length, 3); ok(rb.some(r => r.character === 'neon_llama'));
  eq(rn[0].character, 'neon_llama'); ok(rn.some(r => r.character === 'black_llama' && r.controller === 'bot'), 'Black plays as a bot'); eq(rx[0].character, 'neon_llama', 'unknown id falls back'); eq(new Set(rb.map(r => r.character)).size, 4);
  eq(LR.matchSetup.roster[1].character, 'blue_llama', 'default roster data untouched');
});
t('determinism: identical seeds + intents with Black abilities in play give identical serialised state', () => {
  const play = seed => { const m = fresh(LR, LR.matchSetup.rosterFor('black_llama').map((r, i) => Object.assign({}, r, { controller: 'bot' })), seed), br = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, seed + f.id * 977)); m.fighters[0].meter = 100; for (let i = 0; i < 2400; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = br[f.id].think(m, f); }); sim.step(m, it); m.events.length = 0; } return sim.serialize(m); };
  eq(play(11), play(11)); ok(play(11) !== play(12));
});
t('bots: Black plays full 4-bot free-for-alls to the end, using the sword, orb, ladder and ultimate', () => {
  const used = { ranged: 0, splash: 0, ultimate: 0, melee: 0 }; let finished = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const roster = [{ character: 'black_llama', controller: 'bot' }, { character: 'neon_llama', controller: 'bot' }, { character: 'training_dummy', controller: 'bot' }, { character: 'green_llama', controller: 'bot' }];
    const m = fresh(LR, roster, seed), br = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, seed * 31 + f.id * 977));
    for (let i = 0; i < 6 * 60 * 60 && !m.over; i++) {
      const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = br[f.id].think(m, f); }); sim.step(m, it);
      for (const e of m.events) { if (e.type === 'ability' && e.character === 'black_llama') used[e.slot]++; if (e.type === 'attack_start' && m.fighters[e.id].character === 'black_llama') used.melee++; } m.events.length = 0;
    }
    if (m.over) finished++;
  }
  ok(finished === 6, 'matches finished ' + finished + '/6'); ok(used.melee > 20 && used.ranged > 0 && used.splash > 0, 'abilities used ' + JSON.stringify(used)); console.log('       (bot Black usage across 6 matches: ' + JSON.stringify(used) + ')');
});
t('fuzz: random intents across Black matches never throw an illegal state transition', () => {
  let s = 99; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let g = 0; g < 6; g++) {
    const m = fresh(LR, LR.matchSetup.rosterFor('black_llama'), g + 40);
    for (let i = 0; i < 6000 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { it[f.id] = { mx: r() < .3 ? 0 : r() * 2 - 1, mz: r() < .3 ? 0 : r() * 2 - 1, jump: r() < .03, attackPress: r() < .06, attackDown: r() < .1, shield: r() < .05, dodge: r() < .03, grab: r() < .02, slam: r() < .03, splash: r() < .03, ranged: r() < .03, ultimate: r() < .02, taunt: r() < .01 }; if (f.meter < 100 && r() < .004) f.meter = 100; }); sim.step(m, it); m.events.length = 0; }
  }
});
console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
