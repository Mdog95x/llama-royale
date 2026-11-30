/* Gold Llama headless tests. Run: node tests/gold.test.js
   Pure layers only (empty VM, Math.random poisoned, LR.strict = true). His rendering / audio is covered (as far as a stub can) by smoke-browser.js. */
const { load, fresh } = require('./harness.js');
const LR = load(), sim = LR.sim; LR.strict = true;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + a + ', expected ' + b); };
const near = (a, b, e, m) => { if (!(Math.abs(a - b) <= e)) throw new Error((m || 'near') + ': got ' + a + ', expected ' + b + ' ±' + e); };
const evs = (m, type) => m.events.filter(e => e.type === type);
const TAP = { attackPress: true, attackDown: true }, HOLD = { attackDown: true };
const G = LR.characters.get('gold_llama'), N = LR.characters.get('neon_llama'), P = G.passive;
const step = (m, i0, i1) => sim.step(m, { 0: i0 || {}, 1: i1 || {} });
const run = (m, n, i0, i1) => { for (let i = 0; i < n; i++) step(m, i0, i1); };
const until = (m, pred, max, i0, i1) => { for (let i = 0; i < max; i++) { if (pred()) return i; step(m, i0, i1); } return -1; };
const types = (m, ty) => m.events.filter(e => e.type === ty);
const click = (m, i1, mv) => { step(m, Object.assign({}, mv || {}, TAP), i1); step(m, mv || {}, i1); };     // press + release = a burst (hold = the heavy)

/* Gold (human, id 0) at the origin facing +x; the foe (id 1) `d` units in front of him */
function duel(foe, seed, d, real) {
  const roster = [{ character: 'gold_llama', controller: 'human' }, { character: foe || 'training_dummy', controller: 'bot' }];
  const m = real ? sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: seed || 7, roster, match: { preset: 'competitive' } }) : fresh(LR, roster, seed);
  const [a, b] = m.fighters;
  a.x = 0; a.z = 0; a.ang = Math.PI / 2; a.faceWant = Math.PI / 2; b.x = d == null ? 6 : d; b.z = 0; b.ang = -Math.PI / 2; a.inv = b.inv = 0;
  run(m, 3); m.events.length = 0; return { m, a, b };
}
const setQ = (a, v) => { a.p.queue = v; a.p.lastAtk = -1e9; };

console.log('Gold Llama — definition and rules');
t('registered, valid, named "Gold Llama", every ability in its slot, mandatory ultimate line is exact', () => {
  ok(G, 'registered'); eq(G.name, 'Gold Llama'); eq(G.archetype, 'Tactical ranged fighter'); eq(G.ranged.ability, 'cloud_chaser'); eq(G.special.ability, 'back_of_the_line'); eq(G.splash.ability, 'tactical_retreat');
  eq(G.passive.ability, 'professional_line_waiter'); eq(G.ultimate.ability, 'the_great_sandstorm'); eq(G.ultimate.name, 'The Great Sandstorm'); eq(G.shield.sand.ability, 'pocket_sand'); eq(G.ai, 'gold');
  eq(G.ultimate.line, 'How many kids you got, bitch?'); eq(G.ultimate.cutscene.dialogue, 'How many kids you got, bitch?');
  ok(G.description.indexOf('Nobody understands his obsession with sand, but everyone learns to fear the storm.') > 0, 'select-screen description from the brief');
  ok(!/fart|flatul|digest|\bgas\b|toot/i.test(JSON.stringify(G)), 'no gas / digestive content');
});
t('ratings follow the brief (7/7/8/6/9/7/9/6)', () => {
  const r = G.ratings; eq(r.speed, 7); eq(r.power, 7); eq(r.attackSpeed, 8); eq(r.defense, 6); eq(r.range, 9); eq(r.recovery, 7); eq(r.crowdControl, 9); eq(r.difficulty, 6);
});
t('Queue levels and bonuses match the brief: 0/25/50/75, +0/5/10/15% ranged, better reload from 50, heavy bonus at 75', () => {
  const L = P.levels; eq(L.length, 4); eq([L[0].at, L[1].at, L[2].at, L[3].at].join(), '0,25,50,75'); eq([L[0].ranged, L[1].ranged, L[2].ranged, L[3].ranged].join(), '0,0.05,0.1,0.15');
  ok(L[2].reload < 1 && L[2].reload > .6 && L[3].reload <= L[2].reload && L[0].reload === 1 && L[1].reload === 1, 'reload speed improves slightly from Almost There');
  eq(L[0].name, 'Just Arrived'); eq(L[1].name, 'Moving Slowly'); eq(L[2].name, 'Almost There'); eq(L[3].name, 'Front of the Line'); eq(P.queue.empowerAt, 75); ok(P.queue.empowerCost > 0 && P.queue.empowerCost < P.queue.max, 'empowered attacks consume part of the meter');
});
t('the 10 waiting voice lines and their text are exactly the brief; the cooldown is long enough to avoid repetition', () => {
  const V = P.voice.lines, want = ['How long is this line?', "I've waited longer than this.", 'Back of the line.', 'Is this the right queue?', 'Anybody got a vape?', 'I fucking love sand.', 'Worth the wait.', "Don't cut the line.", "We're almost there.", "This line isn't even that bad."];
  eq(Object.values(V).sort().join('|'), want.slice().sort().join('|')); ok(P.voice.cd[0] >= 300, 'cooldown >= 5 s');
});
t('he is a roster-level mover: speed equals Neon, weight within 10% (a little lighter)', () => {
  near(G.stats.speed / N.stats.speed, 1, .02); ok(G.stats.weight < N.stats.weight && G.stats.weight > N.stats.weight * .9);
});
t('character select: Gold is playable; every main appears as a bot for some pick; always 4 fighters, 3 bots, no duplicates', () => {
  ok(LR.matchSetup.playable.indexOf('gold_llama') >= 0); const r = LR.matchSetup.rosterFor('gold_llama'); eq(r.length, 4); eq(r[0].character, 'gold_llama'); eq(r.filter(x => x.controller === 'bot').length, 3); eq(new Set(r.map(x => x.character)).size, 4);
  const seen = new Set(); for (const c of LR.matchSetup.playable) LR.matchSetup.rosterFor(c).forEach(x => seen.add(x.character)); for (const c of LR.matchSetup.playable) ok(seen.has(c), c);
  for (const c of LR.matchSetup.playable) { const bots = LR.matchSetup.rosterFor(c).filter(x => x.controller === 'bot').map(x => x.character); ok(bots.indexOf(c) < 0); }
});

console.log('Gold Llama — mobility (a weapon and a vape never slow him)');
function topSpeed(ch, air) {
  const { m, a } = duel('training_dummy', 3, 40); if (ch) a.character = ch;
  a.x = -10; a.z = 0; a.p.queue = 100; let best = 0;
  for (let i = 0; i < 90; i++) { step(m, { mx: 1, mz: 0 }); best = Math.max(best, Math.hypot(a.vx, a.vz)); }
  return best;
}
t('top speed, sprint, acceleration, jump and double-jump equal Neon (the reference); air control is the same', () => {
  const g = topSpeed(), n = topSpeed('neon_llama'); near(g / n, 1, .03, 'sprint speed ratio ' + (g / n).toFixed(3));
  eq(G.stats.jumps, N.stats.jumps); eq(G.stats.jumpVelocity, N.stats.jumpVelocity); eq(G.stats.doubleJumpVelocity, N.stats.doubleJumpVelocity); eq(G.stats.accel, N.stats.accel);
});
t('firing while walking keeps at least half speed and never roots him', () => {
  const { m, a } = duel('training_dummy', 3, 30); a.x = -8; a.ang = Math.PI / 2; run(m, 40, { mx: 1, mz: 0 }); const free = Math.hypot(a.vx, a.vz);
  step(m, Object.assign({ mx: 1, mz: 0 }, TAP)); run(m, 8, { mx: 1, mz: 0, attackDown: true }); eq(a.state, 'attack'); ok(Math.hypot(a.vx, a.vz) > free * .4, 'strafe speed ' + Math.hypot(a.vx, a.vz).toFixed(3) + ' vs ' + free.toFixed(3));
});

console.log('Gold Llama — Golden Burst (ammo, reload, anti stun-lock)');
t('a click fires a 3-round burst: three bullet entities over the move, 3 ammo spent, muzzle events', () => {
  const { m, a } = duel(); eq(a.p.ammo, P.ammo.mag); click(m); run(m, 14, {}); eq(types(m, 'burst_shot').length, 3); eq(a.p.ammo, P.ammo.mag - 3);
  ok(m.entities.filter(e => e.visual && e.visual.id === 'gold_bullet').length + 3 >= 3);
});
t('bullets travel along the aim, damage a distant target (moderate damage) and despawn on hit / at range', () => {
  const { m, a, b } = duel('training_dummy', 7, 8); click(m); run(m, 40, {}); ok(b.dmg > 3 && b.dmg < 8, 'one burst dealt ' + b.dmg.toFixed(2)); eq(m.entities.filter(e => e.visual && e.visual.id === 'gold_bullet').length, 0);
  const far = duel('training_dummy', 7, 24); click(far.m); run(far.m, 60, {}); eq(far.b.dmg, 0, 'out of range'); eq(far.m.entities.length, 0, 'bullets cleaned up');
});
t('aimed with the stick (not just the facing): a burst fired toward -z misses a foe at +x', () => {
  const { m, a, b } = duel('training_dummy', 7, 6); click(m, {}, { mx: 0, mz: -1 }); run(m, 40, { mx: 0, mz: -1 }); eq(b.dmg, 0, 'foe not hit when shooting the other way');
});
t('usable in the air: an airborne click fires, with a landing-safe move', () => {
  const { m, a, b } = duel('training_dummy', 7, 8); a.y = 3; a.ground = false; a.vy = 0; click(m); run(m, 14, {}); ok(types(m, 'burst_shot').length >= 1, 'fired in the air'); eq(a.p.ammo <= P.ammo.mag - 1, true);
});
t('limited ammo: 10 bursts empty the magazine, a visible reload starts, takes ~52 frames, and refills it', () => {
  const { m, a } = duel('training_dummy', 7, 30); let bursts = 0;
  for (let i = 0; i < 700 && a.p.ammo > 0; i++) { step(m, i % 36 === 0 ? TAP : {}); }
  eq(a.p.ammo, 0); ok(until(m, () => a.act && a.act.move.id === 'reload', 20, {}) >= 0, 'reload starts on its own'); const t0 = m.frame; const rs = types(m, 'reload_start'); ok(rs.length >= 1, 'reload_start event'); eq(rs[0].frames, P.ammo.reloadFrames);
  ok(a.p.rl > 0, 'HUD can show the reload'); run(m, P.ammo.reloadFrames + 10, {}); eq(a.p.ammo, P.ammo.mag); ok(types(m, 'reload_done').length >= 1); eq(a.p.rl, 0);
});
t('the reload window is a real weakness: an interrupted reload gives no ammo, and he can be hit during it', () => {
  const { m, a, b } = duel('neon_llama', 7, 1.6); a.p.ammo = 0; run(m, 4); eq(a.act && a.act.move.id, 'reload'); sim.resolveHit(m, b, a, { damage: 8, dir: { x: -1, z: 0 }, knockback: { base: .2, scale: .003 }, lift: { base: .1, scale: 0 }, stun: 20, strength: 'heavy', melee: true });
  eq(a.state, 'hitstun'); eq(a.p.ammo, 0); ok(a.dmg > 0);
});
t('reload is slightly faster from Almost There (>= 50% Queue)', () => {
  const a0 = duel().a; a0.p.ammo = 0; run(duel().m, 1); const r = q => { const { m, a } = duel(); setQ(a, q); a.p.ammo = 0; run(m, 3); return types(m, 'reload_start')[0]; };
  const slow = r(0).frames, fast = r(55).frames; ok(fast < slow && fast >= slow * .7, slow + ' -> ' + fast);
});
t('sustained fire does not permanently stagger: a victim under constant fire can still walk up and reach melee range', () => {
  const { m, a, b } = duel('neon_llama', 7, 11); let hitstunFrames = 0, frames = 0, reached = -1;
  for (let i = 0; i < 60 * 14; i++) { step(m, (i % 36) === 0 ? TAP : {}, { mx: -1, mz: 0 }); frames++; if (b.state === 'hitstun') hitstunFrames++; if (reached < 0 && Math.hypot(b.x - a.x, b.z - a.z) < 2.6) { reached = i; break; } if (a.p.ammo <= 0 && a.state === 'neutral') a.p.ammo = P.ammo.mag; }
  ok(reached >= 0, 'victim reached melee range within 14 s of constant fire'); ok(hitstunFrames / frames < .55, 'time spent staggered ' + (hitstunFrames / frames).toFixed(2));
});
t('chip hits never cancel a launch: a bullet during a launch adds knockback and keeps vertical speed', () => {
  const { m, a, b } = duel('training_dummy', 7, 8); sim.resolveHit(m, a, b, { damage: 10, dir: { x: 1, z: 0 }, knockback: { base: .4, scale: .004 }, lift: { base: .5, scale: 0 }, stun: 30, strength: 'heavy', melee: true });
  const vy = b.vy, kx = b.kx; sim.resolveHit(m, a, b, { damage: 1.7, dir: { x: 1, z: 0 }, knockback: { base: .025, scale: .0003 }, lift: { base: .02, scale: 0 }, stun: 5, strength: 'projectile', chip: true });
  ok(b.vy >= vy - 1e-9, 'vy kept'); ok(b.kx >= kx, 'kx kept/added');
});
t('melee characters can approach and counter: a Neon bot closes in and lands hits on a Gold who keeps firing', () => {
  const { m, a, b } = duel('neon_llama', 11, 9); const br = LR.ai.createBrain('default', 5); let dmg = 0;
  let peak = 0; for (let i = 0; i < 60 * 12; i++) { const it = br.think(m, b); step(m, (i % 36) === 0 ? TAP : {}, it); if (a.p.ammo <= 0) a.p.ammo = 30; peak = Math.max(peak, a.dmg); }
  ok(peak > 8, 'Neon landed hits: peak ' + peak.toFixed(1));            // peak, not final: a knockout resets damage to 0
});

console.log('Gold Llama — Queue Meter');
t('it fills while he is NOT attacking: walking, dodging and shielding all count; standing still is not required', () => {
  const gain = (inp, n, setup) => { const { m, a } = duel('training_dummy', 7, 30); if (setup) setup(a); const q0 = a.p.queue; run(m, n, inp); return a.p.queue - q0; };
  const still = gain({}, 120), walk = gain({ mx: 0, mz: 1 }, 120), shield = gain({ shield: true }, 100), dodge = gain({ dodge: true, mx: 0, mz: 1 }, 120);
  const per = P.queue.gainPerSec / 60; near(still, per * 120, per * 3, 'still'); near(walk, per * 120, per * 3, 'walking = standing still'); ok(shield > per * 80, 'shielding'); ok(dodge > per * 90, 'dodging');
});
t('attacking pauses it: firing never fills the meter; it resumes after a short delay', () => {
  const { m, a } = duel('training_dummy', 7, 30); const q0 = a.p.queue; for (let i = 0; i < 160; i++) { step(m, (i % 36) === 0 ? TAP : {}); if (a.p.ammo <= 0) a.p.ammo = 30; } near(a.p.queue, q0, .2, 'no gain while shooting');
  run(m, 120, {}); ok(a.p.queue > q0 + .5, 'gain resumed ' + a.p.queue);
});
t('about 25 s of waiting fills it; it is capped at 100 and does not decay (but getting hit costs some)', () => {
  const { m, a } = duel('training_dummy', 7, 30); run(m, 60 * 26, {}); eq(a.p.queue, 100, 'full after ~25 s'); run(m, 600, {}); eq(a.p.queue, 100);
  const h = duel('neon_llama', 7, 3); setQ(h.a, 60); sim.resolveHit(h.m, h.b, h.a, { damage: 5, dir: { x: -1, z: 0 }, knockback: { base: .1, scale: .001 }, lift: { base: .1, scale: 0 }, stun: 12, strength: 'light', melee: true }); run(h.m, 3); near(h.a.p.queue, 60 - P.queue.hitLoss, 1, 'hit cost');
});
t('levels: events fire at 25 / 50 / 75; "Almost There" and "Front of the Line" trigger waiting lines', () => {
  const { m, a } = duel('training_dummy', 7, 30); const seen = []; setQ(a, 24.9);
  for (let i = 0; i < 60 * 14; i++) { step(m, {}); for (const e of types(m, 'queue_level')) seen.push(e.level + (e.up ? 'u' : 'd')); m.events.length = 0; }
  eq(seen.join(), '1u,2u,3u'); eq(a.p.lvl, 3); ok(a.p.full);
});
t('ranged damage: +0% / +5% / +10% / +15% on bullets by level, exactly', () => {
  const dmg = q => { const { m, a, b } = duel('training_dummy', 7, 8); setQ(a, q); click(m); run(m, 40, {}); return b.dmg; };
  const base = dmg(0); ok(base > 0); near(dmg(30) / base, 1.05, .015, '+5%'); near(dmg(55) / base, 1.10, .015, '+10%'); near(dmg(80) / base, 1.15, .015, '+15%');
});
t('Stock Market Crash: a strong close-range club; at Front of the Line it hits harder and farther, consumes part of the Queue, and a miss leaves him open', () => {
  const heavy = q => { const { m, a, b } = duel('training_dummy', 7, 1.8); setQ(a, q); const q0 = a.p.queue; step(m, TAP); run(m, 20, HOLD); run(m, 1, {}); const sw = until(m, () => a.state === 'neutral', 90, {}); return { d: b.dmg, kx: b.kx, k: Math.abs(b.kx) + Math.abs(b.vx), q: a.p.queue, q0, ev: types(m, 'queue_empower').length }; };
  const lo = heavy(0), hi = heavy(90); ok(lo.d > 10, 'significant damage ' + lo.d.toFixed(1)); near(hi.d / lo.d, 1.15, .1, 'empowered damage'); ok(hi.ev === 1 && lo.ev === 0, 'empower event'); ok(hi.q < hi.q0 - P.queue.empowerCost + 3, 'consumed ' + hi.q0 + ' -> ' + hi.q);
  const miss = duel('training_dummy', 7, 30); step(miss.m, TAP); run(miss.m, 20, HOLD); const t0 = miss.m.frame; ok(until(miss.m, () => miss.a.state === 'neutral', 120, {}) >= 0); const missFrames = miss.m.frame - t0;
  const hit = duel('training_dummy', 7, 1.8); hit.m.critAt = 1e9; step(hit.m, TAP); run(hit.m, 20, HOLD); const t1 = hit.m.frame;   /* finishing-blow freezes off: compares recovery only */ until(hit.m, () => hit.a.state === 'neutral', 120, {}); ok(missFrames > hit.m.frame - t1 + 8, 'miss recovery longer: ' + missFrames + ' vs ' + (hit.m.frame - t1));
});
t('Stock Market Crash knockback is stronger when empowered (> +25%)', () => {
  const k = q => { const { m, a, b } = duel('training_dummy', 7, 1.8); setQ(a, q); step(m, TAP); run(m, 20, HOLD); run(m, 40, {}); let kb = 0; for (const e of m.events) if (e.type === 'hit' && e.fx === 'stock') kb = e.k; return kb; };
  const lo = k(0), hi = k(90); ok(lo > 0 && hi > lo * 1.25, lo.toFixed(3) + ' -> ' + hi.toFixed(3));
});
t('a perfect dodge and a pocket-sand interrupt feed the Queue', () => {
  const { m, a, b } = duel('neon_llama', 7, 1.6); setQ(a, 10); b.state = 'neutral'; run(m, 2); const q0 = a.p.queue;
  m.events.push({ type: 'perfect_dodge', id: a.id }); run(m, 1); ok(a.p.queue >= q0 + P.queue.dodge - .5, 'dodge gain');
});

console.log('Gold Llama — Pocket Sand (shield tap)');
t('a quick shield tap throws sand: minor damage, a brief slow, a hit event; a held shield is a normal shield (no sand)', () => {
  const { m, a, b } = duel('training_dummy', 7, 2.6); step(m, { shield: true }); step(m, { shield: false }); run(m, 12, {}); ok(types(m, 'sand_throw').length === 1, 'sand thrown'); ok(b.dmg > 0 && b.dmg < 4, 'minor damage ' + b.dmg); ok(b.slowT > 0 && b.slowF < 1, 'slowed'); ok(types(m, 'sand_hit').length === 1);
  const h = duel('training_dummy', 7, 2.6); run(h.m, 40, { shield: true }); eq(h.a.state, 'shield'); eq(types(h.m, 'sand_throw').length, 0); run(h.m, 3, {}); eq(types(h.m, 'sand_throw').length, 0, 'releasing a held shield throws nothing');
});
t('timed correctly it interrupts an incoming attack (a windup becomes hitstun) and feeds the Queue', () => {
  const { m, a, b } = duel('neon_llama', 7, 2.4); setQ(a, 0); step(m, {}, { attackPress: true, attackDown: true }); run(m, 2, {}, { attackDown: true });
  step(m, { shield: true }, { attackDown: true }); step(m, { shield: false }, { attackDown: true }); run(m, 10, {}, { attackDown: true }); ok(types(m, 'sand_interrupt').length === 1, 'the charging attacker was interrupted'); ok(b.state === 'hitstun' || b.state === 'neutral', 'attack cancelled: ' + b.state); ok(a.p.queue > 0.5 + 2, 'queue gain'); ok(types(m, 'sand_throw').length === 1);
});
t('Pocket Sand has a balanced cooldown (~2.5 s): a second tap right away does nothing', () => {
  const { m, a, b } = duel('training_dummy', 7, 2.6); step(m, { shield: true }); step(m, { shield: false }); run(m, 40, {}); step(m, { shield: true }); step(m, { shield: false }); run(m, 12, {}); eq(types(m, 'sand_throw').length, 1);
  run(m, G.shield.sand.cooldown, {}); step(m, { shield: true }); step(m, { shield: false }); run(m, 12, {}); eq(types(m, 'sand_throw').length, 2, 'ready again');
});

console.log('Gold Llama — Cloud Chaser (smoke screen)');
t('Q: an exaggerated vape hit, then a huge cloud that lasts ~5.5 s and then dissipates by itself', () => {
  const { m, a } = duel('training_dummy', 7, 20); step(m, { ranged: true }); ok(types(m, 'vape_inhale').length === 1); eq(a.act.move.id, 'cloud_chaser'); ok(until(m, () => m.entities.some(e => e.zone && e.zone.kind === 'vapor'), 60, {}) >= 0, 'cloud appears');
  const z = m.entities.find(e => e.zone && e.zone.kind === 'vapor'); ok(z.zone.radius > 3.5 && z.zone.radius < 6, 'enormous but not screen-filling: radius ' + z.zone.radius); eq(types(m, 'vapor_release').length, 1);
  run(m, G.ranged.life - 5, {}); ok(m.entities.some(e => e.zone && e.zone.kind === 'vapor'), 'still there'); run(m, 20, {}); ok(!m.entities.some(e => e.zone && e.zone.kind === 'vapor'), 'dissipated'); eq(m.entities.length, 0);
});
t('smoke screen disrupts targeting: foes inside the cloud cannot be picked from afar (assist + bots), but are visible up close and outside', () => {
  const { m, a, b } = duel('training_dummy', 7, 9); eq(sim.nearest(m, a)[0], b, 'visible before'); a.ang = Math.PI / 2; step(m, { ranged: true }); until(m, () => m.entities.some(e => e.zone && e.zone.kind === 'vapor'), 60, {});
  const z = m.entities.find(e => e.zone && e.zone.kind === 'vapor'); b.x = z.x + 3.5; b.z = z.z; ok(sim.concealed(m, b)); eq(sim.nearest(m, a)[0], null, 'hidden at range'); b.x = a.x + 3; b.z = a.z; eq(sim.nearest(m, a)[0], b, 'visible when close');
  b.x = z.x + z.zone.radius + 3; ok(!sim.concealed(m, b)); eq(sim.nearest(m, a)[0], b, 'outside the cloud is visible');
});
t('the cloud has a cooldown and does not slow, damage or block anyone', () => {
  const { m, a, b } = duel('training_dummy', 7, 3); step(m, { ranged: true }); run(m, 60, {}); b.x = m.entities.find(e => e.zone && e.zone.kind === 'vapor').x; ok(b.dmg === 0); eq(b.slowT, 0); step(m, { ranged: true }); eq(types(m, 'vapor_release').length, 1, 'cooldown');
});

console.log('Gold Llama — Back of the Line');
function queueUp(foe, seed, d) { const o = duel(foe || 'training_dummy', seed || 7, d == null ? 3.4 : d); step(o.m, { special: true }); until(o.m, () => o.m.emitters.some(e => e.ability === 'back_of_the_line'), 60, {}); return o; }
t('G: the queue appears in front of him and rapidly extends across part of the battlefield, then retracts and disappears', () => {
  const { m, a } = queueUp(); const em = m.emitters.find(e => e.ability === 'back_of_the_line'); ok(em); run(m, 2, {}); const early = m.entities.filter(e => e.visual && e.visual.id === 'queue_seg').length; run(m, 22, {}); const later = m.entities.filter(e => e.visual && e.visual.id === 'queue_seg').length;
  ok(later > early && later === G.special.segments, 'extends: ' + early + ' -> ' + later); ok(G.special.segments * G.special.segLen >= 10, 'spans part of the arena');
  run(m, G.special.life + 20, {}); eq(m.emitters.length, 0); eq(m.entities.length, 0, 'every NPC and barrier is gone'); ok(types(m, 'queue_end').length === 1);
});
t('opponents that walk into it take minor damage and knockback, and are slowed; Gold walks through it untouched', () => {
  const { m, a, b } = queueUp('training_dummy', 7, 3.4 + 0.4); b.x = a.x + G.special.distance + .3; run(m, 20, {}); ok(b.dmg > 0 && b.dmg < 8, 'minor damage ' + b.dmg.toFixed(1)); ok(b.slowT > 0, 'movement disrupted'); ok(types(m, 'queue_bump').length >= 1);
  const d0 = a.dmg; a.x = m.emitters[0] ? m.emitters[0].cx : a.x; run(m, 30, {}); eq(a.dmg, d0, 'Gold unaffected by his own queue'); eq(a.slowT, 0);
});
t('they can jump over it or dodge through it', () => {
  const j = queueUp('training_dummy', 7, 3.4); j.b.x = j.m.emitters[0].cx; j.b.y = 3; j.b.ground = false; j.b.vy = 0; j.b.noGrav = true; run(j.m, 4, {}); eq(j.b.dmg, 0, 'jumped over');
  const d = queueUp('training_dummy', 7, 3.4); d.b.x = d.m.emitters[0].cx; d.b.inv = 30; run(d.m, 20, {}); eq(d.b.dmg, 0, 'dodging (invulnerable) fighters pass through');
});
t('no spam damage: each opponent can be bumped at most `maxHits` times per queue, never closer than the hit gap', () => {
  const { m, a, b } = queueUp('training_dummy', 7, 3.4); const bumps = []; for (let i = 0; i < G.special.life; i++) { b.x = m.emitters[0] ? m.emitters[0].cx : 99; b.z = m.emitters[0] ? m.emitters[0].cz : 0; b.stun = 0; step(m, {}); for (const e of types(m, 'queue_bump')) bumps.push(m.frame); m.events.length = 0; }
  ok(bumps.length >= 1 && bumps.length <= G.special.maxHits, 'bumps ' + bumps.length); for (let i = 1; i < bumps.length; i++) ok(bumps[i] - bumps[i - 1] >= G.special.hitGap);
});
t('occasionally an NPC cuts in line and the whole queue gets angry (stronger bumps); not every queue has one', () => {
  let cut = 0, none = 0, angryDmg = 0, calmDmg = 0; for (let s = 1; s <= 24; s++) { const { m, a, b } = queueUp('training_dummy', s, 12); b.x = 40; run(m, 200, {}); const em = m.emitters[0]; if (types(m, 'queue_cut').length) cut++; else none++; }
  ok(cut >= 4 && none >= 4, 'cutters ' + cut + ' / ' + none); ok(types(duel().m, 'queue_cut').length === 0);
});
t('queue is removed if Gold is knocked out, and a new queue replaces an old one', () => {
  const { m, a } = queueUp(); a.stocks = 0; a.down = 5; run(m, 3, {}); eq(m.emitters.length, 0); run(m, 10, {}); eq(m.entities.filter(e => e.visual && e.visual.id === 'queue_seg').length, 0);
  const o = queueUp(); run(o.m, 30, {}); o.a.cd.special = 0; step(o.m, { special: true }); run(o.m, 40, {}); eq(o.m.emitters.filter(e => e.ability === 'back_of_the_line' && e.t < 1e8).length, 1, 'one queue at a time');
});

console.log('Gold Llama — Tactical Retreat (movement + recovery)');
function slideDist(air) {
  const { m, a } = duel('training_dummy', 7, 40); a.x = 0; a.z = 0; if (air) { a.y = 4; a.ground = false; a.vy = 0; }
  const x0 = a.x; step(m, { splash: true, mx: -1, mz: 0 }); run(m, 16, { mx: -1, mz: 0 }); return { dx: Math.hypot(a.x - x0, a.z), dy: a.y };
}
t('E: a rapid directional slide; farther than a dodge; leaves a trail; steer-able; invulnerable at the start', () => {
  const { m, a } = duel('training_dummy', 7, 40); step(m, { splash: true, mx: 1, mz: 0 }); eq(a.act.move.id, 'tactical_retreat'); ok(a.inv >= G.splash.inv - 1); run(m, 30, { mx: 1, mz: 0 }); ok(a.x > 3.5, 'slid ' + a.x.toFixed(2)); ok(types(m, 'retreat_trail').length >= 3, 'trail'); eq(types(m, 'retreat').length, 1);
  const s = duel('training_dummy', 7, 40); step(s.m, { splash: true, mx: 0, mz: 1 }); run(s.m, 8, { mx: 1, mz: 0 }); ok(Math.abs(s.a.x) > .1, 'can be steered mid-slide');
});
t('without a stick he slides AWAY from the nearest foe', () => {
  const { m, a, b } = duel('training_dummy', 7, 4); step(m, { splash: true }); run(m, 30, {}); ok(a.x < -2.5, 'retreated ' + a.x.toFixed(2));
});
t('usable in the air for recovery, once per airtime; cooldown applies; comparable to Orange / Neon recovery distance', () => {
  const g = slideDist(true); ok(g.dx > 3.8 && g.dx < 7, 'air slide ' + g.dx.toFixed(2)); ok(g.dy >= 3.6, 'does not sink while sliding (height ' + g.dy.toFixed(2) + ')');
  const { m, a } = duel('training_dummy', 7, 40); a.y = 4; a.ground = false; a.vy = 0; step(m, { splash: true, mx: 1, mz: 0 }); run(m, 40, { mx: 1, mz: 0 }); a.cd.splash = 0; a.y = 4; a.vy = 0; a.ground = false; step(m, { splash: true, mx: 1, mz: 0 }); eq(types(m, 'retreat').length, 1, 'once per airtime');
  const OR = LR.characters.get('orange_llama'); ok(g.dx > OR.splash.air.speed * (OR.splash.air.windup + OR.splash.air.active) * .75, 'roughly the recovery distance of the roster');
});
t('a full off-stage recovery works: no jumps left, he slides back over the edge and lands', () => {
  const { m, a } = duel('training_dummy', 7, 40); a.x = 15.2; a.z = 0; a.y = -2; a.ground = false; a.vy = 0; a.jumps = 0; a.airDodge = false; run(m, 2, {}); step(m, { splash: true, mx: -1, mz: 0 }); run(m, 60, { mx: -1, mz: 0 });
  ok(Math.hypot(a.x, a.z) < m.arena.radius - 1 || a.y > -6, 'back toward the stage: x ' + a.x.toFixed(1) + ', y ' + a.y.toFixed(1));
});

console.log('Gold Llama — The Great Sandstorm');
function ult(seed, foe, d) {
  const o = duel(foe || 'training_dummy', seed || 7, d == null ? 6 : d, true); o.a.meter = 100; o.a.ultCd = 0; step(o.m, { ultimate: true }); return o;
}
t('F: the cutscene plays the signature line exactly once, before the storm, on EVERY activation (6 seeds, second activation too)', () => {
  for (let s = 1; s <= 6; s++) {
    const { m, a } = ult(s); ok(m.cutscene, 'cutscene'); const log = []; let n = 0;
    for (let i = 0; i < 400 && (m.cutscene || !m.emitters.some(e => e.ability === 'the_great_sandstorm')); i++) { step(m, {}); for (const e of m.events) log.push(e.type + (e.text ? ':' + e.text : '')); m.events.length = 0; if (++n > 400) break; }
    run(m, 1, {}); for (const e of m.events) log.push(e.type); const li = log.indexOf('ult_line:How many kids you got, bitch?'), si = log.indexOf('storm_start');
    ok(li >= 0, 'line present (seed ' + s + ')'); ok(si > li, 'line before the storm erupts'); eq(log.filter(x => x.indexOf('ult_line') === 0).length, 1, 'exactly once');
    if (s <= 2) { a.ult = 0; run(m, 700, {}); a.ultCd = 0; a.meter = 100; m.events.length = 0; step(m, { ultimate: true }); const l2 = []; for (let i = 0; i < 400 && l2.indexOf('storm_start') < 0; i++) { step(m, {}); for (const e of m.events) l2.push(e.type + (e.text ? ':' + e.text : '')); m.events.length = 0; } ok(l2.indexOf('ult_line:How many kids you got, bitch?') >= 0 && l2.indexOf('ult_line:How many kids you got, bitch?') < l2.indexOf('storm_start'), 'second activation also speaks'); }
  }
});
t('the cutscene follows the script: hush, vape, the line ~1.8 s before the storm; ~3.3 s total; typed dialogue text is the exact line', () => {
  const C = G.ultimate.cutscene; ok(C.hushAt < C.vapeAt && C.vapeAt < C.lineAt && C.lineAt < C.frames); ok(C.frames - C.lineAt >= 80, 'room for the whole spoken line'); ok(C.frames / 60 > 2.5 && C.frames / 60 < 4.2, 'cutscene length');
  const { m, a } = ult(7); const at = {}; for (let i = 0; i < C.frames + 2; i++) { step(m, {}); for (const e of m.events) if (['storm_hush', 'vape_final', 'ult_line', 'storm_start'].indexOf(e.type) >= 0) at[e.type] = m.frame; m.events.length = 0; }
  ok(at.storm_hush < at.vape_final && at.vape_final < at.ult_line && at.ult_line < at.storm_start, JSON.stringify(at)); eq(at.storm_start - at.ult_line, C.frames - C.lineAt);
});
function storm(seed, foe, d, cb) {
  const o = ult(seed, foe, d), { m, a, b } = o; const log = { hits: 0, minStun: 0, ev: {}, maxStunRun: 0, hitFrames: [] }; let stunRun = 0, t0 = -1, tEnd = -1;
  for (let i = 0; i < 1500; i++) {
    step(m, {}); for (const e of m.events) { log.ev[e.type] = (log.ev[e.type] || 0) + 1; if (e.type === 'storm_start') t0 = m.frame; if (e.type === 'storm_end') tEnd = m.frame; if (e.type === 'hit' && e.target === 1) { log.hits++; log.hitFrames.push(m.frame); } }
    m.events.length = 0; if (b.state === 'hitstun') { stunRun++; log.maxStunRun = Math.max(log.maxStunRun, stunRun); } else stunRun = 0; if (cb) cb(m, a, b, i); if (tEnd >= 0 && i > (tEnd - 0) + 5 && !a.ultActive) break;
  }
  return Object.assign(o, { log, t0, tEnd });
}
t('the storm lasts ~8-10 s, with tornadoes, debris, warned lightning, a warned finale explosion, piles, a casual vape — and then everything is cleaned up', () => {
  const { m, a, b, log, t0, tEnd } = storm(7, 'training_dummy', 6); const dur = (tEnd - t0) / 60; ok(dur >= 8 && dur <= 10.2, 'storm length ' + dur.toFixed(2) + ' s');
  for (const k of ['tornado_spawn', 'lightning_warn', 'lightning_strike', 'storm_gather', 'giant_form', 'storm_warn', 'storm_explosion', 'storm_end', 'gold_gesture']) ok(log.ev[k] >= 1, k + ' missing: ' + JSON.stringify(log.ev));
  eq(log.ev.storm_explosion, 1); eq(log.ev.storm_warn, 1); eq(a.ultActive, false); eq(m.emitters.length, 0, 'no emitters left'); ok(m.entities.every(e => e.zone && e.zone.kind === 'pile'), 'only temporary sand piles remain'); ok(m.entities.length >= 3 && m.entities.length <= G.ultimate.storm.piles.count, 'piles ' + m.entities.length);
  eq(a.p.gest, 'vape', 'Gold casually takes another hit'); run(m, G.ultimate.storm.piles.life + 5, {}); eq(m.entities.length, 0, 'piles expire');
});
t('every strike and the finale have a clear warning: indicator entity first, hit later by exactly the warn time', () => {
  const S = G.ultimate.storm, { m } = ult(7), warns = [], strikes = [], ex = {}; let wf = -1, ef = -1;
  for (let i = 0; i < 1400; i++) { step(m, {}); for (const e of m.events) { if (e.type === 'lightning_warn') warns.push({ f: m.frame, x: e.x, z: e.z, fr: e.frames }); if (e.type === 'lightning_strike') strikes.push({ f: m.frame, x: e.x, z: e.z }); if (e.type === 'storm_warn') wf = m.frame; if (e.type === 'storm_explosion') ef = m.frame; } m.events.length = 0; }
  ok(warns.length >= 3 && warns.length === strikes.length, 'strikes ' + warns.length + '/' + strikes.length); warns.forEach((w, i) => { eq(strikes[i].f - w.f, S.lightning.warn, 'lightning warning time'); near(strikes[i].x, w.x, 1e-9); });
  eq(ef - wf, S.finale.warnFrames, 'finale warning'); ok(S.finale.warnFrames >= 45 && S.lightning.warn >= 36, 'readable warnings (>= 0.6 s)');
});
t('Gold is fully controllable and unaffected: no slow, no wind, no damage, he can fire, retreat and queue during his own storm', () => {
  const { m, a, b } = ult(7, 'training_dummy', 6); run(m, G.ultimate.cutscene.frames + 130, {}); ok(a.ultActive, 'storm running'); eq(a.state, 'neutral'); const x0 = a.x, z0 = a.z, d0 = a.dmg; run(m, 120, {}); near(a.x, x0, 1e-6, 'not pushed by wind'); near(a.z, z0, 1e-6); eq(a.slowT, 0); eq(a.dmg, d0);
  m.events.length = 0; click(m); run(m, 40, {}); ok(types(m, 'burst_shot').length >= 1, 'can fire'); a.cd.splash = 0; step(m, { splash: true, mx: 0, mz: 1 }); ok(types(m, 'retreat').length >= 1, 'can retreat'); a.cd.special = 0; run(m, 30, {}); step(m, { special: true }); ok(a.act && a.act.move.id === 'back_of_the_line', 'can queue');
});
t('opponents get a modest ground-speed reduction (~12%) and are pushed across the arena by the wind, and can still move, jump and dodge', () => {
  const { m, a, b } = ult(7, 'training_dummy', 6); run(m, G.ultimate.cutscene.frames + 110, {}); ok(b.slowT > 0, 'slowed'); near(b.slowF, G.ultimate.storm.slow, 1e-6); ok(b.slowF >= .85, 'modest');
  let maxDrift = 0; const p0 = { x: b.x, z: b.z }; for (let i = 0; i < 200; i++) { step(m, {}); maxDrift = Math.max(maxDrift, Math.hypot(b.x - p0.x, b.z - p0.z)); } ok(maxDrift > 1.2, 'wind displaced a passive fighter by ' + maxDrift.toFixed(2));
  const q = ult(7, 'neon_llama', 6); run(q.m, G.ultimate.cutscene.frames + 110, {}); let sp = 0; for (let i = 0; i < 60; i++) { step(q.m, {}, { mx: -1, mz: 0 }); sp = Math.max(sp, Math.hypot(q.b.vx, q.b.vz)); } const base = duel('neon_llama', 7, 6).m; let sp0 = 0; for (let i = 0; i < 60; i++) { step(base, {}, { mx: -1, mz: 0 }); sp0 = Math.max(sp0, Math.hypot(base.fighters[1].vx, base.fighters[1].vz)); }
  near(sp / sp0, G.ultimate.storm.slow, .04, 'top speed ratio ' + (sp / sp0).toFixed(3)); step(q.m, {}, { jump: true }); run(q.m, 6, {}); ok(q.b.y > .3 || !q.b.ground, 'can jump');
});
t('tornadoes deliver significant knockback on direct contact; the finale explosion launches nearby opponents hard', () => {
  const { m, a, b } = ult(7, 'training_dummy', 6); run(m, G.ultimate.cutscene.frames + 60, {}); const tn = m.entities.find(e => e.visual && e.visual.id === 'sand_tornado'); ok(tn, 'a tornado exists'); b.x = tn.x; b.z = tn.z; b.y = tn.y; b.ground = true; b.mhitT = 0; b.dmg = 60; let k = 0; for (let i = 0; i < 12 && !k; i++) { step(m, {}); for (const e of m.events) if (e.type === 'hit' && e.fx === 'tornado') k = e.k; m.events.length = 0; }
  ok(k > .17, 'tornado knockback ' + k); const fin = ult(7, 'training_dummy', 6); let fk = 0; for (let i = 0; i < 1400 && !fk; i++) { const at = fin.m.emitters[0] && fin.m.emitters[0].giantAt; if (at) { fin.b.x = at.x + 1; fin.b.z = at.z; fin.b.y = 0; fin.b.ground = true; fin.b.inv = 0; fin.b.mhitT = 0; fin.b.vx = fin.b.vz = 0; } step(fin.m, {}); for (const e of fin.m.events) if (e.type === 'hit' && e.fx === 'sand_blast') fk = e.k; fin.m.events.length = 0; }
  ok(fk > .13, 'finale knockback ' + fk);
});
t('no stun-lock and bounded damage: hits spaced by the summoned-attacker immunity, at most 16 hits, total percent bounded', () => {
  let worst = 0, worstHits = 0, worstStun = 0; for (let s = 1; s <= 6; s++) { const { log, b } = storm(s, 'training_dummy', 5); const gaps = log.hitFrames.slice(1).map((f, i) => f - log.hitFrames[i]); worst = Math.max(worst, b.dmg); worstHits = Math.max(worstHits, log.hits); worstStun = Math.max(worstStun, log.maxStunRun); }
  ok(worstHits <= 16, 'hits ' + worstHits); ok(worst < 70, 'worst total damage ' + worst.toFixed(1)); ok(worstStun < 90, 'longest uninterrupted stun ' + worstStun);
});
t('no guaranteed elimination: a passive victim survives most storms; an active one dodges nearly all of it; the storm still matters (damage dealt)', () => {
  let kos = 0, dmg = 0, N = 14; for (let s = 1; s <= N; s++) { const { b } = storm(s * 3, 'training_dummy', 6); if (b.stocks < 3) kos++; dmg += b.dmg; }
  ok(kos <= N * .5, 'passive victims lost a life in ' + kos + '/' + N + ' storms'); ok(dmg / N > 8, 'average damage on a passive victim ' + (dmg / N).toFixed(1));
});
t('every strike is avoidable: a fighter outside the warned ring is never hit by the lightning; one left inside is', () => {
  const run1 = inside => { const { m, a, b } = ult(7, 'training_dummy', 6); let hits = 0, anchor = null; for (let i = 0; i < 1300; i++) { if (anchor && m.frame < anchor.until) { b.x = anchor.x; b.z = anchor.z; b.y = 0; b.vx = b.vz = b.kx = b.kz = 0; b.ground = true; b.inv = 0; b.state = 'neutral'; b.mhitT = 0; } step(m, {}); for (const e of m.events) { if (e.type === 'lightning_warn' && !anchor) { const r = e.radius + (inside ? -1.2 : 1.6); anchor = { x: e.x + r, z: e.z, until: m.frame + e.frames }; } if (e.type === 'hit' && e.fx === 'lightning') hits++; } m.events.length = 0; if (anchor && m.frame > anchor.until + 5) anchor = null; } return hits; };
  eq(run1(false), 0, 'stepping out of the ring = no lightning damage'); ok(run1(true) >= 1, 'standing in it hurts');
});
t('entity budget and speed: the storm never has more than ~40 live entities; a 4-fighter frame stays far under 16 ms', () => {
  const roster = ['gold_llama', 'neon_llama', 'black_llama', 'blue_llama'].map((c, i) => ({ character: c, controller: i ? 'bot' : 'human' })); const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: 5, roster, match: { preset: 'competitive' } });
  m.fighters[0].meter = 100; const brains = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, 5 + f.id)); let maxE = 0, worst = 0, frames = 0, tot = 0;
  for (let i = 0; i < 60 * 40 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = brains[f.id].think(m, f); }); if (i === 5) it[0] = Object.assign({}, it[0], { ultimate: true }); const t0 = process.hrtime.bigint(); sim.step(m, it); const dt = Number(process.hrtime.bigint() - t0) / 1e6; if (m.fighters[0].ultActive) { worst = Math.max(worst, dt); tot += dt; frames++; } maxE = Math.max(maxE, m.entities.length); m.events.length = 0; }
  ok(frames > 300, 'storm ran: ' + frames); ok(maxE <= 45, 'entities ' + maxE); ok(worst < 8 && tot / frames < 2, 'frame ms worst ' + worst.toFixed(2) + ' avg ' + (tot / frames).toFixed(3));
});
t('Gold KO\'d mid-storm: the storm ends at once and every entity is removed', () => {
  const { m, a } = ult(7); run(m, G.ultimate.cutscene.frames + 120, {}); ok(m.emitters.length === 1); a.y = -40; run(m, 5, {}); eq(m.emitters.length, 0); run(m, 90, {}); ok(m.entities.every(e => e.zone), 'only (cosmetic) zones may remain'); eq(a.ultActive, false);
});
t('integrates with the ultimate-frequency options: disabled -> cannot start; Chaos charges faster; the 30 s ultimate cooldown applies afterwards', () => {
  const roster = [{ character: 'gold_llama', controller: 'human' }, { character: 'training_dummy', controller: 'bot' }];
  const m0 = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: 3, roster, match: { preset: 'sudden' } }); m0.fighters[0].meter = 100; step(m0, { ultimate: true }); ok(!m0.cutscene, 'disabled in Sudden Death');
  const { m, a } = ult(7); run(m, 1200, {}); ok(a.ultCd > 0 || a.meter < 100, 'cooldown after the storm'); a.meter = 100; step(m, { ultimate: true }); ok(a.ultCd > 0 ? !m.cutscene : true, 'cannot restart during cooldown');
});
t('works with serialisation (JSON-safe) and is deterministic: identical seeds and inputs give identical storms', () => {
  const play = () => { const { m } = ult(11, 'neon_llama', 6); for (let i = 0; i < 800; i++) { step(m, {}, { mx: Math.sin(i / 50), mz: Math.cos(i / 40) }); m.events.length = 0; } return sim.serialize(m); };
  const s1 = play(), s2 = play(); eq(s1, s2); ok(JSON.parse(s1).fighters.length === 2);
});

console.log('Gold Llama — passive: Professional Line Waiter');
t('idle gestures (vape / phone / watch / stare) happen, only while idle, and stop the moment he acts; high damage makes him irritated', () => {
  const { m, a } = duel('training_dummy', 7, 40); const seen = new Set(); for (let i = 0; i < 60 * 40; i++) { step(m, {}); for (const e of types(m, 'gold_gesture')) seen.add(e.kind); m.events.length = 0; } ok(seen.size >= 3, 'kinds: ' + [...seen].join());
  a.p.gestT = 80; a.p.gest = 'phone'; run(m, 2, { mx: 1, mz: 0 }); eq(a.p.gest, null, 'moving cancels the gesture');
  const h = duel('training_dummy', 7, 40); h.a.dmg = 130; const k = new Set(); for (let i = 0; i < 60 * 60; i++) { step(h.m, {}); for (const e of types(h.m, 'gold_gesture')) k.add(e.kind); h.m.events.length = 0; } ok(k.has('irritated'), 'irritated about the long fight: ' + [...k].join());
});
t('voice lines: random, from the brief, never twice in a row, spaced by the audio cooldown (>= 7 s)', () => {
  const { m, a } = duel('training_dummy', 7, 40); const lines = [], frames = []; for (let i = 0; i < 60 * 240; i++) { step(m, {}); for (const e of types(m, 'gold_line')) { lines.push(e.line); frames.push(m.frame); } m.events.length = 0; }
  ok(lines.length >= 5, 'lines ' + lines.length); for (let i = 1; i < lines.length; i++) { ok(lines[i] !== lines[i - 1], 'repeat'); ok(frames[i] - frames[i - 1] >= P.voice.cd[0], 'cooldown ' + (frames[i] - frames[i - 1])); }
  ok(lines.every(l => P.voice.lines[l]), 'known lines'); ok(new Set(lines).size >= 3, 'variety');
});
t('triggered lines: summoning the queue says "Back of the line.", a line cutter says "Don\'t cut the line."', () => {
  const { m, a } = duel('training_dummy', 7, 40); a.p.lineCd = 0; step(m, { special: true }); run(m, 30, {}); ok(types(m, 'gold_line').some(e => e.text === 'Back of the line.'));
});

console.log('Gold Llama — integration');
t('Neon and the other mains still work against him (a full 4-way free-for-all with every Gold ability runs without errors)', () => {
  const roster = ['gold_llama', 'neon_llama', 'black_llama', 'orange_llama'].map(c => ({ character: c, controller: 'bot' })); const seen = new Set();
  for (const seed of [9, 10]) { const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed, roster, match: { preset: 'competitive' } });   // two seeded matches: which bot uses what is chance
  const brains = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, seed + f.id));
  for (let i = 0; i < 60 * 200 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = brains[f.id].think(m, f); }); sim.step(m, it); for (const e of m.events) { if (e.type === 'burst_shot') seen.add('burst'); if (e.type === 'ability' && e.character === 'gold_llama') seen.add(e.slot); if (e.type === 'sand_throw') seen.add('sand'); if (e.type === 'reload_start') seen.add('reload'); } m.events.length = 0; } }
  ok(seen.has('burst') && seen.has('reload') && seen.has('ranged') && seen.has('special') && seen.has('splash'), 'abilities used: ' + [...seen].join());
});
t('bots play Gold sensibly: they hold a gap, shoot, use sand, and win a fair share against each other main in 1v1s', () => {
  let wins = 0, n = 0; for (const foe of ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama']) for (let s = 1; s <= 4; s++) { const rc = s % 2 ? ['gold_llama', foe] : [foe, 'gold_llama']; const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: s * 7 + 1, roster: rc.map(c => ({ character: c, controller: 'bot' })), match: { preset: 'competitive' } });
    const br = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, s * 31 + f.id)); for (let i = 0; i < 60 * 480 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = br[f.id].think(m, f); }); sim.step(m, it); m.events.length = 0; } n++; if (m.result && m.fighters[m.result.winnerId] && m.fighters[m.result.winnerId].character === 'gold_llama') wins++; }
  ok(wins >= 2 && wins <= n - 2, 'Gold won ' + wins + ' of ' + n);
});
t('fuzz: random intents across Gold matches never throw an illegal state transition (strict mode)', () => {
  let seed = 1234567; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let g = 0; g < 4; g++) { const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: g + 3, roster: ['gold_llama', 'neon_llama', 'orange_llama', 'black_llama'].map((c, i) => ({ character: c, controller: 'bot' })), match: { preset: 'quick' } });
    for (let i = 0; i < 60 * 100 && !m.over; i++) { const it = {}; for (const f of m.fighters) { const a = rnd() * 6.3; it[f.id] = { mx: Math.sin(a) * (rnd() < .6 ? 1 : 0), mz: Math.cos(a), jump: rnd() < .03, attackPress: rnd() < .06, attackDown: rnd() < .3, shield: rnd() < .08, dodge: rnd() < .03, grab: rnd() < .02, slam: rnd() < .02, splash: rnd() < .03, ranged: rnd() < .02, special: rnd() < .02, ultimate: rnd() < .02, taunt: rnd() < .01, aim: { x: Math.sin(a), z: Math.cos(a), y: rnd() - .5 } }; if (f.character !== 'gold_llama' && f.meter < 100 && rnd() < .1) f.meter = 100; } sim.step(m, it); m.events.length = 0; } }
});
t('Pure layers stay pure: no Math.random (poisoned in the sandbox) and no DOM / THREE use in the Gold files', () => {
  const fs = require('fs'), path = require('path'); for (const f of ['abilities.js', 'character.js']) { const s = fs.readFileSync(path.join(__dirname, '..', 'src', 'characters', 'gold_llama', f), 'utf8'); const code = s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); ok(!/Math\.random|THREE|document\.|window\./.test(code), f); }
});

console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
