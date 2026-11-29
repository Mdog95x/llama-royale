/* Arena 01 — Kahler Farms: validation suite. Run: node tests/kahler.test.js
   Pure layers only (empty VM, Math.random poisoned, LR.strict = true).
   WHAT THIS PROVES: the arena DATA is internally consistent and the REAL simulation behaves correctly on it (spawns, knockouts,
   step-up ramps, platform reach for all 13 characters using the real movement code, destructibles, hazards, all 13 ultimates, cleanup).
   WHAT IT DOES NOT PROVE: balance, movement feel, readability or visual quality — those need hands-on Unreal playtesting. */
const { load } = require('./harness.js');
const LR = load(), sim = LR.sim, AT = LR.arenaTools; LR.strict = true;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 4).join('\n       ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + a + ', expected ' + b); };
const KF = LR.arenas.get('kahler_farms');
const STD = KF.build('standard'), CMP = KF.build('compact');
const PLAYABLE = LR.matchSetup.playable;
const mk = (roster, o) => { o = o || {}; return sim.createMatch({ arena: 'kahler_farms', ruleset: 'ffa', seed: o.seed || 7, roster: roster.map(c => ({ character: c, controller: 'bot' })), match: Object.assign({ preset: 'custom', tuning: { knockbackBase: 1, knockbackGrowth: 1 } }, o.match || {}) }); };
const run = (m, n, intents) => { for (let i = 0; i < n; i++) sim.step(m, typeof intents === 'function' ? intents(i) : intents || {}); };
const finite = m => m.fighters.every(f => [f.x, f.y, f.z, f.vx, f.vy, f.vz, f.dmg].every(Number.isFinite)) && m.entities.every(e => [e.x, e.y, e.z].every(Number.isFinite));

console.log('Arena data');
t('13 playable characters are registered (the roster this arena must support)', () => eq(PLAYABLE.length, 13));
t('Kahler Farms is the only selectable arena; the old stage stays registered but hidden', () => {
  const sel = LR.arenas.ids().filter(id => LR.arenas.get(id).selectable);
  eq(sel.join(','), 'kahler_farms'); ok(LR.arenas.has('default') && !LR.arenas.get('default').selectable);
});
for (const A of [STD, CMP]) {
  t(A.size + ': static validation — reachability (also without destructibles), >= 2 routes, spawns, boundaries, lanes, zones, hazards', () => {
    const r = AT.validate(A); ok(r.ok, r.issues.join('; '));
    ok(r.info.maxTop <= 8, 'highest standard platform within 8 m'); ok(r.info.minSpawnSeparation >= 6);
  });
  t(A.size + ': the data is portable plain JSON in metres (no functions, no NaN)', () => {
    const j = JSON.stringify(A), back = JSON.parse(j); eq(back.units, 'metres'); ok(j.indexOf('NaN') < 0 && j.indexOf('Infinity') < 0);
    eq(back.spawns.length, 8); eq(back.respawns.length, 8); ok(back.platforms.length > 20);
  });
}
t('standard is 56 x 46 m (provisional; 80 x 65 m scale hint documented), compact is smaller and built from the SAME platform/prop definitions', () => {
  eq(STD.rect.hx * 2, 56); eq(STD.rect.hz * 2, 46); ok(CMP.rect.hx < STD.rect.hx && CMP.rect.hz < STD.rect.hz);
  const shared = STD.platforms.filter(p => CMP.platforms.some(q => q.id === p.id)).length; ok(shared >= STD.platforms.length - 8, 'compact reuses the standard assets');
  ok(Math.abs(LR.kahler.scaleHint - 80 / 56) < 1e-9);
});
t('the barn, silo and shed are never destructible and no prop shares their ids', () => {
  for (const p of STD.platforms) if (p.group === 'barn' || p.group === 'silo' || p.group === 'shed') ok(!p.destructible, p.id);
  for (const p of STD.props) ok(!/barn|silo|shed/.test(p.id), p.id);
});
t('the central farmyard has no permanent obstacle and no platform is a spawn', () => {
  for (const A of [STD, CMP]) { const c = A.centralYard; for (const p of A.platforms) ok(!(Math.abs(p.x - c.x) < p.hw + c.hw && Math.abs(p.z - c.z) < p.hd + c.hd), p.id); }
});

console.log('Spawns and player counts');
t('8 spawn points: every count 2..8 gets unique, well-spaced, on-ground, centre-facing spawns; fewer players are spread out', () => {
  let prevMin = Infinity;
  for (const A of [STD, CMP]) for (let n = 2; n <= 8; n++) {
    const pts = []; for (let i = 0; i < n; i++) pts.push(sim.spawnFor(A, n, i));
    const keys = new Set(pts.map(p => p.x + ',' + p.z)); eq(keys.size, n, 'unique spawns for ' + n);
    let mn = Infinity; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) mn = Math.min(mn, Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z));
    ok(mn >= 6, 'min spacing ' + mn.toFixed(1) + ' for ' + n + ' players');
    for (const p of pts) { const a = Math.atan2(-p.x, -p.z); ok(Math.abs(Math.sin(p.ang - a)) < 1e-6, 'faces centre'); }
  }
  const two = [0, 1].map(i => sim.spawnFor(STD, 2, i)); ok(Math.hypot(two[0].x - two[1].x, two[0].z - two[1].z) > 24, '1v1 starts on opposite sides');
});
t('every match size 2..8 starts with nobody inside anyone else, on the farmyard, invulnerable; auto size picks compact for 2-3 players, standard for 4-8', () => {
  for (let n = 2; n <= 8; n++) {
    const m = mk(PLAYABLE.slice(0, n)); eq(m.arena.size, n <= 3 ? 'compact' : 'standard', 'auto size for ' + n);
    for (const f of m.fighters) { ok(f.inv > 0); ok(sim.rimDist(m.arena, f.x, f.z) > 3); }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) ok(Math.hypot(m.fighters[i].x - m.fighters[j].x, m.fighters[i].z - m.fighters[j].z) > 1.5);
  }
  eq(mk(PLAYABLE.slice(0, 2), { match: { arenaSize: 'standard' } }).arena.size, 'standard'); eq(mk(PLAYABLE.slice(0, 6), { match: { arenaSize: 'compact' } }).arena.size, 'compact');
});
t('1v1, 2v2, FFA up to 8, teams, training, Ultimate Mayhem and custom settings all run on the arena without errors', () => {
  const presets = ['competitive', 'quick', 'royale', 'chaos', 'sudden'];
  for (const [k, n] of [['competitive', 2], ['quick', 4], ['royale', 8], ['chaos', 8], ['sudden', 3]]) { const m = mk(PLAYABLE.slice(0, n), { match: { preset: k } }); run(m, 1200, i => { const o = {}; m.fighters.forEach(f => o[f.id] = { mx: Math.sin(i / 17 + f.id), mz: Math.cos(i / 23 + f.id), jump: i % 40 === f.id, attackPress: i % 25 === f.id }); return o; }); ok(finite(m), k); }
  const tr = mk(['neon_llama', 'training_dummy']); run(tr, 600); ok(finite(tr), 'training');
  const um = mk(PLAYABLE.slice(0, 4), { match: { ultFreq: 'chaos' } }); run(um, 1500); ok(finite(um), 'ultimate mayhem');
  ok(presets.length === 5);
});

console.log('Boundaries, knockouts and recovery');
t('knockout boundaries: blast zones on all four sides, above, and below; inside the ground nobody is knocked out', () => {
  for (const A of [STD, CMP]) {
    const spots = [[A.blast.x + 1, 0, 0], [-A.blast.x - 1, 0, 0], [0, 0, A.blast.z + 1], [0, 0, -A.blast.z - 1], [0, A.blast.top + 1, 0], [0, A.killY - 1, 0]];
    for (const [x, y, z] of spots) { const m = mk(['neon_llama', 'black_llama'], { match: { arenaSize: A.size } }); const f = m.fighters[0]; f.x = x; f.y = y; f.z = z; f.vy = 0; f.inv = 0; const s0 = f.stocks; run(m, 2); ok(f.stocks === s0 - 1 || f.down > 0, 'KO at ' + [x, y, z]); }
    const m = mk(['neon_llama', 'black_llama'], { match: { arenaSize: A.size } }); const f = m.fighters[0]; f.x = A.rect.hx - 1; f.z = A.rect.hz - 1; run(m, 30); eq(f.stocks, m.cfg.stocks, 'standing near the corner is safe'); ok(f.ground);
  }
});
t('the ground ends at the rim (rectangle): stepping off falls, the farmland beyond has no floor, decorative fences do not block', () => {
  const m = mk(['neon_llama', 'black_llama']); const f = m.fighters[0]; f.x = STD.rect.hx - 2; f.z = 0; f.y = 0; f.ground = true; f.inv = 0;
  run(m, 20, { 0: { mx: 1 } }); ok(f.x > STD.rect.hx && f.y < -.5, 'walked off the edge and is falling: x=' + f.x.toFixed(1) + ' y=' + f.y.toFixed(1));
  for (const p of STD.props) if (p.kind === 'fence') ok(!STD.platforms.some(q => q.id === p.id), 'fences have no collision');
});
t('a knockout respawns the player at an elevated drop point, loses a stock, and emits ko + respawn events', () => {
  const m = mk(['neon_llama', 'black_llama']); const f = m.fighters[0]; f.x = 60; f.inv = 0; const s = f.stocks; run(m, 2);
  eq(f.stocks, s - 1); ok(m.events.some(e => e.type === 'ko' && e.id === 0)); run(m, m.cfg.respawnDelay + 2); ok(m.events.some(e => e.type === 'respawn' && e.id === 0)); ok(f.y > 0 && sim.rimDist(m.arena, f.x, f.z) > 0 && f.inv > 0);
});
t('respawn drop choice: farthest from living enemies; avoids an active hazard lane', () => {
  const m = mk(PLAYABLE.slice(0, 4), { match: { farmChaos: 'high' } }); const f = m.fighters[0];
  const base = sim.pickRespawn(m, f); const far = m.fighters.slice(1).every(o => Math.hypot(o.x - base.x, o.z - base.z) > 3); ok(far);
  m.hazards.push({ id: 99, kind: 'tractor', phase: 'active', t: 0, hit: {}, x0: -34, z0: base.z, x1: 34, z1: base.z, x: 0, z: base.z, dx: 1, dz: 0, total: 68, travelled: 0, hl: 2.6, hw: 1.7, hh: 2.4, speed: .11 });
  const alt = sim.pickRespawn(m, f); ok(Math.abs(alt.z - base.z) > 3, 'moved out of the tractor lane');
});
t('respawn drop choice also avoids damaging entities (an ultimate\'s cars / blasts) near a drop point', () => {
  const m = mk(PLAYABLE.slice(0, 2)); const f = m.fighters[0], base = sim.pickRespawn(m, f);
  m.entities.push({ id: 700, owner: 1, x: base.x, y: 0, z: base.z, vx: 0, vz: 0, hit: { damage: 20 }, shape: { type: 'cylinder', radius: 3, yMin: 0, yMax: 3 } });
  const alt = sim.pickRespawn(m, f); ok(Math.hypot(alt.x - base.x, alt.z - base.z) > 4, 'moved away from the active attack');
});
t('recovery: every one of the 13 characters can get back onto the farmyard from 2.5 m past the edge using jump + double jump + air steering', () => {
  const bad = [];
  for (const id of PLAYABLE) {
    const m = mk([id, 'training_dummy']); const f = m.fighters[0]; m.fighters[1].x = -20; m.fighters[1].z = 15; m.fighters[1].inv = 99999;
    f.x = STD.rect.hx + 2.5; f.z = 0; f.y = -1; f.vy = 0; f.ground = false; f.inv = 0; f.jumps = sim.defOf(f).stats.jumps; f.coyote = 0;
    let back = false, jumped = 0;
    for (let i = 0; i < 160 && !back; i++) { const it = { mx: -1 }; if (f.vy < 0 && jumped < 2 && f.jumps > 0 && i % 7 === 0) { it.jump = true; jumped++; } sim.step(m, { 0: it }); if (f.ground && sim.rimDist(m.arena, f.x, f.z) > 0) back = true; if (f.stocks < 3) break; }
    if (!back) bad.push(id);
  }
  ok(!bad.length, 'cannot recover: ' + bad.join(','));
});

console.log('Collision, ramps and platform accessibility');
t('ramps are walkable: walking west along z=-7.5 climbs the 0.5 m step then the porch deck without jumping', () => {
  const m = mk(['neon_llama', 'training_dummy']); const f = m.fighters[0]; m.fighters[1].x = 20; m.fighters[1].z = 15; f.x = -8; f.z = -7.5; f.y = 0; f.ground = true; f.inv = 0;
  let maxY = 0; for (let i = 0; i < 200 && f.x > -14; i++) { maxY = Math.max(maxY, f.y); sim.step(m, { 0: { mx: -1 } }); } ok(f.x < -13 && Math.abs(f.y - 1.0) < .01 && f.ground, 'ends on the porch deck: x=' + f.x.toFixed(1) + ' y=' + f.y.toFixed(2)); ok(maxY < 1.01, 'never jumped');
});
t('barn walls are solid: walking into the east wall stops at it (slides, never sticks or tunnels); the front door lets you in and you can walk under the hayloft', () => {
  const m = mk(['neon_llama', 'training_dummy']); const f = m.fighters[0]; m.fighters[1].x = 20; m.fighters[1].z = 15; f.x = -8.4; f.z = -13.5 + 4; f.ground = true; f.inv = 0;
  run(m, 70, { 0: { mx: -1 } }); ok(f.x > -10 && f.x < -9.3, 'stopped by the east wall at x=' + f.x.toFixed(2));
  f.x = -9.2; f.z = -16.8; run(m, 40, { 0: { mx: -1, mz: .6 } }); ok(f.x > -10 && f.z > -16.8, 'slides along the wall instead of sticking');
  f.x = -17; f.z = -5; f.y = 0; f.vx = f.vz = 0; f.ground = true; run(m, 30, { 0: { mz: -1 } }); ok(f.z > -6.6, 'the porch is solid: blocked at z=' + f.z.toFixed(2)); f.jumps = 2; run(m, 1, { 0: { mz: -1, jump: true } }); run(m, 60, { 0: { mz: -1 } }); ok(f.z < -10.5, 'hops onto the porch and walks in through the door z=' + f.z.toFixed(2));
  run(m, 60, { 0: { mz: -1 } }); ok(f.z < -17.5 && f.z > -18.5 && Math.abs(f.y) < .01, 'under the hayloft up to the back wall z=' + f.z.toFixed(2));
  ok(!sim.insideSolid(m, f.x, f.z, f.y), 'never inside a solid');
});
t('solid obstacles: hay bales, the tractor and intact fences block walking but can be jumped onto; a hard-launched fighter crashes through a fence', () => {
  const m = mk(['neon_llama', 'training_dummy']); const f = m.fighters[0]; m.fighters[1].x = 20; m.fighters[1].z = -15; f.inv = 0;
  f.x = 18; f.z = .5; f.y = 0; f.ground = true; run(m, 50, { 0: { mx: -1 } }); ok(f.x > 15.5 + 1.2 && Math.abs(f.y) < .01, 'blocked by the hay bale at x=' + f.x.toFixed(2));
  f.x = 18; f.z = .5; f.y = 0; f.ground = true; f.jumps = 2; run(m, 1, { 0: { mx: -1, jump: true } }); run(m, 40, { 0: { mx: -1 } }); ok(f.x < 17.2, 'jumped onto / over it x=' + f.x.toFixed(2));
  f.x = -20; f.z = 11; f.y = 0; f.vx = f.vz = 0; f.ground = true; run(m, 50, { 0: { mz: 1 } }); ok(f.z < 14.5 - .9, 'blocked by the tractor z=' + f.z.toFixed(2));
  const fence = m.props.filter(p => p.kind === 'fence' && !p.broken && Math.abs(p.z) > Math.abs(p.x)).sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0]; f.x = fence.x; f.z = fence.z - 3; f.y = 0; f.vx = f.vz = 0; f.ground = true; run(m, 60, { 0: { mz: 1 } }); ok(f.z < fence.z - fence.hd, 'blocked by an intact fence');
  f.launched = true; f.state = 'hitstun'; f.stun = 60; f.kz = 1.2; f.kx = 0; f.y = .5; run(m, 6); ok(fence.broken && f.z > fence.z, 'launched through the fence (it breaks) z=' + f.z.toFixed(2));
});
t('nothing solid is placed on a spawn or respawn point, and every solid platform can still be stood on', () => {
  for (const roster of [['neon_llama', 'training_dummy'], ['neon_llama', 'blue_llama', 'red_llama', 'gold_llama']]) { const m = mk(roster); const A = m.arena, size = A.size;
    A.spawns.forEach(s => ok(!sim.insideSolid(m, s.x, s.z, 0), size + ' spawn ' + s.id + ' clear'));
    A.platforms.filter(q => q.solid && !A.platforms.some(o => o !== q && o.solid && o.top > q.top && Math.abs(o.x - q.x) < o.hw && Math.abs(o.z - q.z) < o.hd)).forEach(q => ok(!sim.insideSolid(m, q.x, q.z, q.top + .01), size + ' ' + q.id + ' top is standable'));
  }
});
t('the silo body is solid below its deck (a fighter is pushed out, never trapped) and the deck above it is walkable', () => {
  const m = mk(['neon_llama', 'training_dummy']); const f = m.fighters[0]; m.fighters[1].x = 20; m.fighters[1].z = 15;
  f.x = -6.5; f.z = -17; f.y = 0; f.ground = true; run(m, 2); ok(Math.hypot(f.x + 6.5, f.z + 17) >= 1.99, 'pushed out of the tank');
  f.x = -6.5; f.z = -17; f.y = 4.4; f.vy = 0; f.ground = false; f.inv = 0; run(m, 5); ok(f.ground && Math.abs(f.y - 4.4) < .01 && Math.hypot(f.x + 6.5, f.z + 17) < .5, 'stands on the deck');
});
/* every edge of the reach graph, with the REAL movement code, for every one of the 13 characters */
function tryEdge(char, A, from, to, trace) {
  const m = sim.createMatch({ arena: 'kahler_farms', ruleset: 'ffa', seed: 3, roster: [{ character: char, controller: 'bot' }, { character: 'training_dummy', controller: 'bot' }], match: { arenaSize: A.size, preset: 'custom', tuning: { knockbackBase: 1, knockbackGrowth: 1 } } });
  const f = m.fighters[0], d = m.fighters[1]; d.x = 0; d.z = A.rect.hz - 2; d.inv = 99999; f.inv = 0; f.vx = f.vz = 0;
  const cl = (v, c, h) => Math.max(c - h, Math.min(c + h, v));
  let sx, sz, sy;
  if (from.ground) {                                                           // start on open ground 1.2 m off the target's nearest edge, towards the centre
    const dx = -Math.sign(to.x || 1), dz = 0; sx = cl(0, to.x, to.hw + 1.2 * 0) ; sx = to.x + (to.x > 0 ? -1 : 1) * (to.hw + 1.2); sz = to.z; sy = 0;
    if (Math.abs(sx) > A.rect.hx - 1) sx = to.x + Math.sign(to.x) * (to.hw + 1.2);
    void dx; void dz;
    /* walls: start from a side of the target whose approach is not walled off (e.g. the barn hay is reached from inside the barn) */
    const clearPath = (x, z) => { if (Math.abs(x) > A.rect.hx - .8 || Math.abs(z) > A.rect.hz - .8) return false; for (let k = 0; k <= 10; k++) { const px = x + (to.x - x) * k / 10 * .7, pz = z + (to.z - z) * k / 10 * .7; if (sim.insideSolid(m, px, pz, 0) && !(Math.abs(px - to.x) < to.hw && Math.abs(pz - to.z) < to.hd)) return false; } return true; };
    if (!clearPath(sx, sz)) { const c = [[to.x + to.hw + 1.2, to.z], [to.x - to.hw - 1.2, to.z], [to.x, to.z + to.hd + 1.2], [to.x, to.z - to.hd - 1.2]].find(([x, z]) => clearPath(x, z)); if (c) { sx = c[0]; sz = c[1]; } }
  } else { sx = cl(to.x, from.x, from.hw - .25); sz = cl(to.z, from.z, from.hd - .25); sy = from.top; }
  f.x = sx; f.z = sz; f.y = sy; f.ground = true; f.vy = 0; f.jumps = sim.defOf(f).stats.jumps;
  const tx = cl(f.x, to.x, to.hw - .4), tz = cl(f.z, to.z, to.hd - .4), need = to.top - sy;
  let jumped = 0, onTo = false;
  for (let i = 0; i < 170; i++) {
    const dx = tx - f.x, dz = tz - f.z, dl = Math.hypot(dx, dz) || 1, it = { mx: dl > .15 ? dx / dl : 0, mz: dl > .15 ? dz / dl : 0 };
    if (need > (A.stepUp || 0) + .01 || (!from.ground && AT.gapBetween(from, to) > .05)) {
      if (jumped === 0 && f.ground && i >= 1) { it.jump = true; jumped = 1; }
      else if (jumped === 1 && !f.ground && f.vy <= .02 && f.y < to.top - .12 && f.jumps > 0) { it.jump = true; jumped = 2; }
    }
    sim.step(m, { 0: it }); if (trace) console.log(i, f.x.toFixed(2), f.y.toFixed(2), f.z.toFixed(2), f.ground, f.jumps, jumped);
    if (f.ground && f.y >= to.top - .02 && Math.abs(f.x - to.x) < to.hw && Math.abs(f.z - to.z) < to.hd) { onTo = true; break; }
    if (f.stocks < m.cfg.stocks || f.down > 0) break;
  }
  return onTo;
}
const REACH_SINGLE = 2.0;
if (process.env.TRACE) { const [c, sz, a, b] = process.env.TRACE.split('|'), A = sz === 'compact' ? CMP : STD, P = id => id === 'ground' ? { id: 'ground', ground: true, top: 0 } : A.platforms.find(p => p.id === id); console.log(tryEdge(c, A, P(a), P(b), true)); process.exit(0); }
for (const A of [STD, CMP]) {
  t(A.size + ': ALL 13 characters, using the real movement code, can make every ground->platform and platform->platform jump in the route graph', () => {
    const G = AT.graph(A, A.platforms), bad = []; let n = 0;
    for (let i = 0; i < G.nodes.length; i++) for (const [j, kind] of G.adj[i]) {
      if (kind === 'drop' || G.nodes[j].ground) continue; if (kind === 'walk' && !G.nodes[i].ground && G.nodes[j].top <= G.nodes[i].top) continue;
      /* only check the edges the validator relies on (the shortest path graph is dense): one per target from its best source, plus every ground edge */
      const a = G.nodes[i], b = G.nodes[j]; if (!a.ground && AT.gapBetween(a, b) > 1.2 && kind !== 'jump') continue;
      for (const c of PLAYABLE) { n++; if (!tryEdge(c, A, a, b)) bad.push(c + ': ' + a.id + ' -> ' + b.id + ' (' + kind + ')'); }
    }
    ok(n > 400, 'checked ' + n + ' character-edges'); if (process.env.DBG) console.log(bad.join('\n')); ok(!bad.length, bad.length + ' of ' + n + ' failed, e.g. ' + bad.slice(0, 6).join(' | '));
  });
}
t('NPC navigation: the open ground is ONE connected region (no pockets that trap summoned NPCs); every NPC spawn and nav area is on it', () => {
  for (const A of [STD, CMP]) {
    const g = AT.navGrid(A); eq(g.components, 1, A.size + ' components'); const main = g.at(0, 0); ok(main >= 0);
    for (const n of A.ultimates.npcSpawns) eq(g.at(n.x, n.z), main, 'npc spawn ' + n.x + ',' + n.z); for (const a of A.ultimates.npcNavAreas) eq(g.at(a.x, a.z), main, a.id);
  }
});
t('vehicle paths: every lane enters and leaves outside the ground and crosses no tall structure; large-character clearance is defined', () => {
  for (const A of [STD, CMP]) { for (const v of A.ultimates.vehicleLanes) ok(Math.abs(v.from.x) > A.rect.hx || Math.abs(v.from.z) > A.rect.hz, v.id + ' entry'); ok(A.ultimates.largeCharacterClearance >= 2); }
});
t('camera obstruction: a camera behind the barn wall fades the barn, behind the silo fades the silo, in open yard fades nothing; a fighter inside the barn is not obscured by it', () => {
  const A = STD; eq(AT.obstructing(A, { x: -17, y: 3, z: -30 }, { x: -17, y: 1, z: -5 }).includes('barn_walls'), true);
  eq(AT.obstructing(A, { x: -6.5, y: 3, z: -30 }, { x: -6.5, y: 1, z: -8 }).includes('silo_body'), true);
  eq(AT.obstructing(A, { x: 0, y: 6, z: 14 }, { x: 0, y: 1, z: 2 }).filter(i => !/trees|corn/.test(i)).length, 0);
  eq(AT.obstructing(A, { x: -17, y: 5, z: -2 }, { x: -17, y: 1, z: -13 }).includes('barn_walls'), false);
});
t('intro flyover: a skippable cinematic path (frames > 0, four shots, finishes) starts over the countryside and ends over the farmyard', () => {
  const s = AT.cinematicAt(STD, 0), e = AT.cinematicAt(STD, STD.intro.frames); ok(!s.done && e.done); eq(STD.intro.shots.length, 4); ok(STD.intro.titles.name === 'KAHLER FARMS' && STD.intro.titles.location === 'CADILLAC, MICHIGAN');
  for (let t0 = 0; t0 <= STD.intro.frames; t0 += 10) { const c = AT.cinematicAt(STD, t0); ok(c.pos.every(Number.isFinite) && c.pos[1] > 3, 'camera above ground'); }
});

console.log('Destructible scenery');
t('props break on heavy hits, explosions and slam landings; weak hits do nothing; essential platforms are unaffected', () => {
  const m = mk(['neon_llama', 'black_llama']); const A0 = KF.build('standard'); const P0 = A0.platforms.length;
  const crate = m.props.find(p => p.id === 'crate_a'); m.events.length = 0;
  sim.emit(m, { type: 'hit', strength: 'light', x: crate.x, z: crate.z, shielded: false }); sim.tickProps(m, 0); ok(!crate.broken, 'light hit does not break');
  m.events.length = 0; sim.emit(m, { type: 'hit', strength: 'heavy', x: crate.x, z: crate.z, shielded: false }); sim.tickProps(m, 0); ok(crate.broken, 'heavy hit breaks'); ok(m.events.some(e => e.type === 'prop_break' && e.id === 'crate_a'));
  const barrel = m.props.find(p => p.id === 'barrel_a'); m.events.length = 0; sim.emit(m, { type: 'explosion', x: barrel.x, y: 0, z: barrel.z, radius: 3 }); sim.tickProps(m, 0); ok(barrel.broken);
  const pal = m.props.find(p => p.id === 'pallet_a'); m.events.length = 0; sim.emit(m, { type: 'slam_land', x: pal.x, z: pal.z, radius: 3 }); sim.tickProps(m, 0); ok(pal.broken);
  eq(A0.platforms.length, P0, 'shared arena never mutated'); ok(m.arena.platforms.some(p => p.id === 'barn_loft') && m.arena.platforms.some(p => p.id === 'silo_deck') && m.arena.platforms.some(p => p.id === 'shed_roof'));
});
t('a destructible platform (hay bale) leaves with its prop, only in THIS match; barn/silo/shed cannot be damaged by any hit or explosion', () => {
  const m = mk(['neon_llama', 'black_llama']), m2 = mk(['neon_llama', 'black_llama']); const bale = m.props.find(p => p.id === 'bale_ne'); const n0 = m.arena.platforms.length;
  for (let i = 0; i < 4; i++) { m.events.length = 0; sim.emit(m, { type: 'explosion', x: bale.x, y: 0, z: bale.z, radius: 4 }); sim.tickProps(m, 0); }
  ok(bale.broken); eq(m.arena.platforms.length, n0 - 1); eq(m2.arena.platforms.length, n0, 'other match untouched');
  for (const [x, z] of [[-17, -13.5], [-6.5, -17], [19.5, 12]]) for (let i = 0; i < 6; i++) { m.events.length = 0; sim.emit(m, { type: 'explosion', x, y: 0, z, radius: 9 }); sim.tickProps(m, 0); }
  for (const id of ['barn_loft', 'barn_roof_s', 'silo_deck', 'shed_roof', 'barn_porch']) ok(m.arena.platforms.some(p => p.id === id), id + ' intact');
});
t('destroying EVERY destructible leaves a fully valid arena (reachability, routes, spawns): it is the static validator run on the surviving set', () => {
  for (const A of [STD, CMP]) { const left = Object.assign({}, A, { platforms: A.platforms.filter(p => !p.destructible) }); const r = AT.validate(left); ok(r.ok, r.issues.join('; ')); }
});
t('a launched fighter crashing into a fence/crate breaks it; a standing fighter does not; vehicles plough through', () => {
  const m = mk(['neon_llama', 'black_llama']); const f = m.fighters[0], crate = m.props.find(p => p.id === 'crate_b');
  f.x = crate.x; f.z = crate.z; f.y = 0; f.launched = true; f.kx = .9; f.inv = 0; sim.tickProps(m, 0); ok(crate.broken, 'crash');
  const b = m.props.find(p => p.id === 'barrel_b'); f.launched = false; f.x = b.x; f.z = b.z; sim.tickProps(m, 0); ok(!b.broken, 'standing is harmless');
  const c = m.props.find(p => p.id === 'sign_a'); m.entities.push({ id: 900, owner: 0, x: c.x, y: 0, z: c.z, vx: .5, vz: 0, shape: { type: 'box', hx: 2, hz: 1, hy: 1 } }); sim.tickProps(m, 0); ok(c.broken, 'vehicle');
});

console.log('Farm Chaos hazards');
t('hazards are OFF by default; the setting is validated; frequencies are 40 s / 25 s / 14 s', () => {
  const m = mk(PLAYABLE.slice(0, 4)); eq(m.cfg.farmChaos, 'off'); run(m, 6000); eq(m.hazards.length, 0); eq(m.farm.started, 0);
  eq(LR.pacing.resolve({ farmChaos: 'bogus' }).farmChaos, 'off'); eq(LR.pacing.resolve({ farmChaos: 'high' }).farmChaos, 'high');
  eq(STD.farmFrequency.low, 2400); eq(STD.farmFrequency.normal, 1500); eq(STD.farmFrequency.high, 840);
});
t('every hazard warns >= 1.5 s before it can hurt, names an audio cue, then runs a predictable straight path', () => {
  const m = mk(PLAYABLE.slice(0, 4), { match: { farmChaos: 'high', preset: 'custom', lives: 'unlimited', minutes: 0 } }); const warn = {}, start = {};
  for (let i = 0; i < 12000; i++) { sim.step(m, {}); for (const e of m.events) { if (e.type === 'farm_warn') warn[e.hazard] = { f: m.frame, e }; if (e.type === 'farm_start') start[e.hazard] = m.frame; } m.events.length = 0; }
  const ids = Object.keys(start); ok(ids.length >= 8, 'hazards ran: ' + ids.length); const kinds = new Set();
  for (const id of ids) { ok(start[id] - warn[id].f >= 90, 'warning of ' + (start[id] - warn[id].f) + ' frames'); ok(warn[id].e.audio, 'audio cue'); kinds.add(warn[id].e.name); }
  ok(kinds.size >= 4, 'varied hazards: ' + [...kinds].join(', '));
});
t('the hazard schedule is independent of the fighters: two matches with different positions / inputs get the identical lanes and timings (never aimed at anyone)', () => {
  const seq = inputs => { const m = mk(PLAYABLE.slice(0, 4), { match: { farmChaos: 'normal', preset: 'custom', lives: 'unlimited', minutes: 0 } }); const out = []; for (let i = 0; i < 9000; i++) { sim.step(m, inputs(i)); for (const e of m.events) if (e.type === 'farm_warn') out.push([m.frame, e.kind, e.x, e.z, e.x1, e.z1].join(':')); m.events.length = 0; } return out.join('|'); };
  const a = seq(() => ({})), b = seq(i => ({ 0: { mx: Math.sin(i / 9), mz: 1 }, 1: { mx: -1, mz: Math.cos(i / 7), attackPress: i % 13 === 0 }, 2: { jump: i % 30 === 0, mx: 1 } }));
  ok(a.length > 50); eq(a, b);
});
t('a hazard hit produces a real, finite launch (regression: numeric knockback in the arena data made positions NaN)', () => {
  for (const kind of ['tractor', 'runaway', 'bales', 'hay']) {
    const m = mk(['neon_llama', 'blue_llama'], { match: { farmChaos: 'normal' } }), f = m.fighters[0]; f.inv = 0; f.dmg = 80;
    const h = sim.spawnHazard(m, kind, true); f.x = h.x; f.z = h.z; f.y = 0; m.fighters[1].x = 20; let hit = null;
    for (let i = 0; i < 90 && !hit; i++) { sim.step(m, {}); hit = m.events.find(e => e.type === 'hit' && e.target === 0); m.events.length = 0; if (kind !== 'hay') { f.x = h.x; f.z = h.z; } }
    ok(hit, kind + ' hits'); ok(isFinite(hit.k) && hit.k > 0, kind + ' knockback ' + hit.k);
    for (let i = 0; i < 120; i++) sim.step(m, {}); ok(isFinite(f.x) && isFinite(f.y) && isFinite(f.z), kind + ' position finite');
  }
});
t('tractor / trailer / bales hurt a fighter in the lane with balanced damage + knockback, never one who avoids it, and never one with invulnerability', () => {
  const run1 = (kind, inLane, inv) => {
    const m = mk(['neon_llama', 'black_llama'], { match: { farmChaos: 'low' } }); m.farm.on = false; const H = m.arena.hazards[kind], f = m.fighters[0]; m.fighters[1].x = -20; m.fighters[1].z = 15; m.fighters[1].inv = 9999;
    const L = H.lane || { x0: H.lanes[0].x, z0: H.lanes[0].z0, x1: H.lanes[0].x, z1: H.lanes[0].z1 }; const hz = { id: 5, kind, phase: 'active', t: 0, hit: {} };
    const d = Math.hypot(L.x1 - L.x0, L.z1 - L.z0); Object.assign(hz, { x0: L.x0, z0: L.z0, x1: L.x1, z1: L.z1, x: L.x0, z: L.z0, dx: (L.x1 - L.x0) / d, dz: (L.z1 - L.z0) / d, total: d, travelled: 0, hl: 2.4, hw: (L.width || 2.6) / 2 + .5, hh: 2.4, speed: H.speed }); m.hazards.push(hz);
    const mid = { x: (L.x0 + L.x1) / 2, z: (L.z0 + L.z1) / 2 }; f.x = inLane ? mid.x : mid.x + 9; f.z = inLane ? mid.z : mid.z + 9; if (kind === 'bales' && !inLane) f.x = L.x0 + 9; f.y = 0; f.ground = true; f.inv = inv ? 500 : 0; f.dmg = 0;
    for (let i = 0; i < 700 && hz.phase !== 'done'; i++) { f.x += 0; sim.step(m, {}); if (!inLane) { f.vx = f.vz = 0; } }
    return f.dmg;
  };
  for (const k of ['tractor', 'runaway', 'bales']) { ok(run1(k, true, false) > 0, k + ' hurts in the lane'); eq(run1(k, false, false), 0, k + ' misses off the lane'); eq(run1(k, true, true), 0, k + ' respects invulnerability'); }
  for (const k of ['tractor', 'runaway', 'bales', 'hay']) { const H = STD.hazards[k]; ok(H.damage >= 8 && H.damage <= 16, k + ' damage ' + H.damage); ok(H.knockback <= 11, k + ' knockback'); }
});
t('sprinkler makes the ground slippery only while active (no damage); falling hay lands once on its marked circle', () => {
  const m = mk(['neon_llama', 'black_llama'], { match: { farmChaos: 'low' } }); m.farm.on = false; const f = m.fighters[0]; f.x = 15; f.z = -12; f.y = 0;
  m.hazards.push({ id: 7, kind: 'sprinkler', phase: 'warn', t: 0, hit: {}, x: 15, z: -12, radius: 3.4, life: 360 }); ok(!sim.hazardSlip(m, f), 'no slip while only warning');
  run(m, 95); ok(sim.hazardSlip(m, f), 'slippery while active'); run(m, 370); ok(!sim.hazardSlip(m, f), 'dry again'); eq(f.dmg, 0);
  const g = mk(['neon_llama', 'black_llama'], { match: { farmChaos: 'low' } }); g.farm.on = false; const h = g.fighters[0]; h.x = -13; h.z = -5.5; h.y = 0; h.inv = 0; g.fighters[1].inv = 9999;
  g.hazards.push({ id: 8, kind: 'hay', phase: 'warn', t: 0, hit: {}, x: -13, z: -5.5, radius: 2.2 }); let impacts = 0; for (let i = 0; i < 300; i++) { sim.step(g, {}); impacts += g.events.filter(e => e.type === 'farm_impact').length; g.events.length = 0; }
  eq(impacts, 1); ok(h.dmg > 0, 'standing under the hay hurts');
});

console.log('Ultimates on the arena (all 13, standard and compact)');
function ultOnArena(id, size, seed) {
  const m = sim.createMatch({ arena: 'kahler_farms', ruleset: 'ffa', seed, roster: [id, 'training_dummy', 'neon_llama', 'black_llama'].filter((c, i, a) => a.indexOf(c) === i).map((c, i) => ({ character: c, controller: i === 0 ? 'human' : 'bot' })), match: { arenaSize: size, preset: 'custom', farmChaos: 'off', tuning: { knockbackBase: 1, knockbackGrowth: 1 } } });
  const a = m.fighters[0]; a.meter = 100; a.ultCd = 0; a.inv = 0; const P0 = m.arena.platforms.length, brokenPlat = () => m.props.filter(p => p.broken && p.platform).length;
  let n = 0, saw = false;
  const intents = i => { const o = {}; m.fighters.forEach(f => { if (f.id === 0) o[0] = i === 1 ? { ultimate: true } : {}; else o[f.id] = { mx: Math.sin(i / 31 + f.id) * .6, mz: Math.cos(i / 29 + f.id) * .6, attackPress: i % 37 === f.id }; }); return o; };
  while (n++ < 4000) { sim.step(m, intents(n)); if (sim.ultActive(m, a)) saw = true; if (!finite(m)) throw new Error(id + ' produced NaN on ' + size); if (saw && !sim.ultActive(m, a) && n > 60) break; }
  const ended = saw && !sim.ultActive(m, a);
  for (let i = 0; i < 1500; i++) sim.step(m, {});
  return { m, a, saw, ended, platLeft: m.arena.platforms.length === P0 - brokenPlat(), leftover: m.entities.filter(e => e.owner === 0).length };
}
for (const size of ['standard', 'compact']) {
  t(size + ': all 13 ultimates run to completion on Kahler Farms in strict mode (no NaN, no exception), the ultimate state ends, and the arena platform list is intact', () => {
    const bad = [];
    for (const id of PLAYABLE) for (const seed of [2, 5]) { let r; try { r = ultOnArena(id, size, seed); } catch (e) { bad.push(id + '#' + seed + ': ' + e.message.slice(0, 80)); continue; } if (!r.saw) bad.push(id + ': ultimate never activated'); else if (!r.ended) bad.push(id + ': ultimate never ended'); if (!r.platLeft) bad.push(id + ': arena platform list changed'); }
    ok(!bad.length, bad.join(' | '));
  });
  t(size + ': after each ultimate (+25 s) no temporary entity of the owner remains and nobody is stuck: every living fighter is inside the blast zone or has been knocked out', () => {
    const bad = [];
    for (const id of PLAYABLE) { const r = ultOnArena(id, size, 3); if (r.leftover) bad.push(id + ' left ' + r.leftover + ' entities'); for (const f of r.m.fighters) if (sim.alive(f) && sim.blasted(r.m.arena, f)) bad.push(id + ': fighter ' + f.id + ' outside the blast zone but alive'); if (r.m.cutscene) bad.push(id + ' cutscene still running'); }
    ok(!bad.length, bad.join(' | '));
  });
}
t('random-step abilities (Neon / Ice) choose structures from arena.majorPlatforms, never a 0.5 m ramp step or a perimeter bale', () => {
  const mp = sim.majorPlatforms(mk(['neon_llama', 'ice_llama'])); ok(mp.length >= 8); for (const p of mp) ok(p.kind === 'structure' && p.top >= 1.0 && !p.destructible && !/ramp|stack_|ladder|hay/.test(p.id), p.id);
});
t('the original Floating Island still works exactly as before (default arena, disc ground, radius 14)', () => {
  const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: 1, roster: [{ character: 'neon_llama', controller: 'bot' }, { character: 'black_llama', controller: 'bot' }] }); eq(m.arena.radius, 14); ok(!m.arena.rect);
  const f = m.fighters[0]; f.x = 20; f.inv = 0; const s = f.stocks; run(m, 200); ok(f.stocks < s || f.down > 0, 'falling off the disc still knocks out');
});

console.log('Unreal export');
t('export tool: portable JSON for both sizes + a UE5 placement list (centimetres, axis swap), all required Blueprint classes present, values round-trip', () => {
  const b = require('../tools/export-arena.js').build(), U = b.ue5.standard;
  for (const cls of ['BP_ArenaManager', 'BP_ArenaSpawnPoint', 'BP_KnockoutVolume', 'BP_RecoveryBoundary', 'BP_DestructibleFarmProp', 'BP_FarmHazard', 'BP_UltimateSpawnZone', 'BP_VehiclePath', 'BP_CameraObstructionVolume']) ok(U.placements.some(p => p.class === cls), cls);
  eq(U.placements.filter(p => p.class === 'BP_ArenaSpawnPoint' && !p.respawn).length, 8); eq(U.units, 'centimetres');
  const s0 = b.standard.spawns[0], u0 = U.placements.find(p => p.id === s0.id); ok(Math.abs(u0.location[0] - s0.x * 100) < .6 && Math.abs(u0.location[1] - s0.z * 100) < .6 && u0.location[2] === 0, 'UE.X = sim.x * 100, UE.Y = sim.z * 100');
  const loft = b.standard.platforms.find(p => p.id === 'barn_loft'), ul = U.placements.find(p => p.id === 'barn_loft'); ok(Math.abs(ul.topCm - loft.top * 100) < 1e-6 && ul.extentsCm[0] === loft.hw * 100);
  const j = JSON.stringify(b); ok(j.indexOf('NaN') < 0 && j.indexOf('null,null') < 0); eq(JSON.parse(JSON.stringify(b.standard)).spawns.length, 8);
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
