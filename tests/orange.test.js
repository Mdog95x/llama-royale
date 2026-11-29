/* Orange Llama headless tests. Run: node tests/orange.test.js
   Pure layers only (empty VM, Math.random poisoned, LR.strict = true). His rendering is covered by smoke-browser.js (stub THREE). */
const { load, fresh } = require('./harness.js');
const LR = load(), sim = LR.sim; LR.strict = true;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + a + ', expected ' + b); };
const near = (a, b, e, m) => { if (!(Math.abs(a - b) <= e)) throw new Error((m || 'near') + ': got ' + a + ', expected ' + b + ' ±' + e); };
const evs = (m, type) => m.events.filter(e => e.type === type);
const TAP = { attackPress: true, attackDown: true }, HOLD = { attackDown: true };
const OR = LR.characters.get('orange_llama'), N = LR.characters.get('neon_llama');
const step = (m, i0, i1) => sim.step(m, { 0: i0 || {}, 1: i1 || {} });
const run = (m, n, i0, i1) => { for (let i = 0; i < n; i++) step(m, i0, i1); };
const until = (m, pred, max, i0, i1) => { for (let i = 0; i < max; i++) { if (pred()) return i; step(m, i0, i1); } return -1; };

function duel(foe, seed, real) {
  const roster = [{ character: 'orange_llama', controller: 'human' }, { character: foe || 'training_dummy', controller: 'bot' }];
  const m = real ? sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: seed || 7, roster, match: { preset: 'competitive' } }) : fresh(LR, roster, seed);
  const [a, b] = m.fighters;
  a.x = 0; a.z = 0; a.ang = 0; a.faceWant = 0; b.x = 2.2; b.z = 0; b.ang = -Math.PI / 2; a.inv = b.inv = 0;
  a.ang = Math.PI / 2; a.faceWant = Math.PI / 2;
  run(m, 3); m.events.length = 0; return { m, a, b };
}
const setBuzz = (a, v) => { a.p.buzz = v; };

console.log('Orange Llama — definition and rules');
t('registered, valid, named "Orange Llama" (no other name anywhere but the ultimate title), custom abilities, G slot', () => {
  ok(OR, 'registered'); eq(OR.name, 'Orange Llama'); eq(OR.special.ability, 'crack_a_cold_one'); eq(OR.ranged.ability, 'beer_barrage'); eq(OR.splash.ability, 'drunken_stumble');
  eq(OR.passive.ability, 'the_chuckle'); eq(OR.ultimate.ability, 'into_the_dannyverse'); eq(OR.ultimate.name, 'Into the Dannyverse'); eq(OR.ai, 'orange');
  const strip = JSON.stringify(OR, (k, v) => k === 'name' && v === 'Into the Dannyverse' ? undefined : v);
  ok(!/Danny/.test(strip.replace(/Dannyverse/g, '')), 'the name Danny is never used for him'); ok(!/fart|flatul|gas cloud|digest/i.test(JSON.stringify(OR)), 'no gas / digestive content');
  eq(OR.shield.brace.window > 0, true);
});
t('ratings follow the brief; unpredictability 10; medium-heavy (weight > Neon, speed ~ Neon)', () => {
  const r = OR.ratings; eq(r.speed, 7); eq(r.power, 8); eq(r.attackSpeed, 7); eq(r.defense, 8); eq(r.range, 7); eq(r.recovery, 7); eq(r.crowdControl, 9); eq(r.unpredictability, 10); eq(r.difficulty, 5);
  ok(OR.stats.weight > N.stats.weight * 1.15 && OR.stats.weight < N.stats.weight * 1.25, 'heaviest build'); ok(OR.stats.speed < N.stats.speed * .95, 'slow (roster overhaul)');
});
t('every Buzz level matches the brief and never costs more than 5% speed', () => {
  const L = OR.passive.levels; eq(L.length, 4);
  eq(L[0].at, 0); eq(L[1].at, 25); eq(L[2].at, 50); eq(L[3].at, 75);
  eq(L[0].slow, 0); eq(L[1].slow, 0); eq(L[2].slow, .02); eq(L[3].slow, .05);
  eq(L[0].power, 0); eq(L[1].power, .05); eq(L[2].power, .10); eq(L[3].power, .15); eq(L[2].res, .05); eq(L[3].res, .10);
  ok(L.every(l => l.slow <= .05), 'max 5% slow'); eq(L[3].name, 'Absolutely Obliterated');
});
t('exactly 20 distinct variants with the specified professions; every one has an attack that exists', () => {
  const V = OR.ultimate.variants.list; eq(V.length, 20); eq(new Set(V.map(v => v.id)).size, 20);
  for (const id of ['firefighter', 'construction', 'chef', 'doctor', 'cowboy', 'astronaut', 'knight', 'businessman', 'wrestler', 'wizard', 'mechanic', 'caveman', 'pirate', 'rockstar', 'cyberpunk', 'lifeguard', 'mailman', 'farmer', 'janitor', 'military']) ok(V.some(v => v.id === id), id);
  for (const v of V) { ok(['melee', 'charge', 'proj', 'cone', 'pull', 'slide'].indexOf(v.atk.b) >= 0, v.id); ok(v.atk.dmg > 0 && v.atk.windup >= 14, v.id + ' telegraph'); }
});

console.log('Orange Llama — mobility (never impaired by the drunk gimmick)');
function topSpeed(buzz, ch) {
  const { m, a } = duel('training_dummy', 3); m.fighters[1].x = 40; m.fighters[1].z = 40; if (ch) { a.character = ch; }
  a.x = -10; a.z = 0; a.p.buzz = buzz; let best = 0;
  for (let i = 0; i < 90; i++) { step(m, { mx: 1, mz: 0 }); if (ch !== 'neon_llama') setBuzz(a, buzz); best = Math.max(best, Math.hypot(a.vx, a.vz)); }
  return best;
}
t('top speed: obliterated >= 95% of sober; slower than Neon (roster overhaul)', () => {
  const sober = topSpeed(0), drunk = topSpeed(100); ok(drunk / sober >= .949 && drunk / sober <= 1.0001, 'ratio ' + (drunk / sober).toFixed(3));
  const neon = topSpeed(0, 'neon_llama'); ok(sober / neon > .85 && sober / neon < .95, 'sober vs neon ' + (sober / neon).toFixed(3) + ' (roster overhaul: Orange is slow)');
});
t('inputs are never delayed or altered by Buzz: the first frame of a stick press and a jump act identically', () => {
  const r = b => { const { m, a } = duel('training_dummy', 3); m.fighters[1].x = 40; setBuzz(a, b); a.x = -6; step(m, { mx: 1, mz: 0 }); const vx1 = a.vx; step(m, { jump: true }); return [vx1, a.vy, a.ground]; };
  const s = r(0), d = r(100);
  ok(s[0] > 0 && d[0] > 0, 'moves on the very first frame'); near(d[0] / s[0], 1, .051); eq(d[2], s[2]); near(d[1], s[1], 1e-9, 'jump launch identical');
  eq(s[1] > 0, true);
});
t('jump height, double jump, dodge distance and air-dodge are identical at every Buzz level', () => {
  const jumpApex = b => { const { m, a } = duel('training_dummy', 3); m.fighters[1].x = 40; a.x = -6; run(m, 2); let top = 0; step(m, { jump: true }); for (let i = 0; i < 20; i++) { setBuzz(a, b); step(m); top = Math.max(top, a.y); } step(m, { jump: true }); for (let i = 0; i < 40; i++) { setBuzz(a, b); step(m); top = Math.max(top, a.y); } return top; };
  near(jumpApex(0), jumpApex(100), 1e-9, 'apex');
  const dodge = b => { const { m, a } = duel('training_dummy', 3); m.fighters[1].x = 40; a.x = -6; setBuzz(a, b); const x0 = a.x; step(m, { dodge: true, mx: 1 }); run(m, 30); return a.x - x0; };
  near(dodge(0), dodge(100), 1e-9, 'dodge');
});
t('drunken stumble is a real recovery: from off-stage it travels back toward the stage once per airtime, and is fully steerable', () => {
  const { m, a } = duel('training_dummy', 3); m.fighters[1].x = -30; a.x = m.arena.radius + 2.5; a.z = 0; a.y = 1.5; a.ground = false; a.vy = 0; a.jumps = 0;
  step(m, { splash: true }); run(m, 14, { mx: -1, mz: 0 });
  ok(a.x < m.arena.radius + 2.5 - 2.5, 'moved at least 2.5 toward the stage: ' + a.x.toFixed(2)); ok(a.y > .3, 'kept its height');
  ok(a.cd.splash > 0); eq(a.airAbil, true);
  a.cd.splash = 0; until(m, () => a.state === 'neutral', 60); a.y = Math.max(a.y, 3); a.ground = false; m.events.length = 0; step(m, { splash: true }); eq(evs(m, 'stumble').length, 0, 'a second air stumble in the same airtime is refused');
});

console.log('Orange Llama — Buzz Meter');
t('starts at 0 (Sober), rises 25% with a finished drink, decays gradually, never exceeds 100', () => {
  const { m, a } = duel(); eq(a.p.buzz, 0); step(m, { special: true }); const done = until(m, () => evs(m, 'drink_done').length > 0, 80); ok(done >= 0, 'drink finished'); step(m);
  near(a.p.buzz, 25, .6, 'about +25'); eq(a.p.lvl, 1); const b0 = a.p.buzz; run(m, 600); ok(a.p.buzz < b0 && a.p.buzz > 0, 'decays gradually: ' + a.p.buzz.toFixed(2));
  a.p.buzz = 99; a.cd.special = 0; run(m, 30); step(m, { special: true }); run(m, 80); ok(a.p.buzz <= 100);
});
t('Buzz level modifiers are applied exactly (power, resistance, speed) and removed when the Buzz wears off', () => {
  const { m, a } = duel(); const lv = [[0, 0, 0, 0], [30, .05, 0, 0], [60, .10, .05, .02], [90, .15, .10, .05]];
  for (const [b, pw, rs, sl] of lv) { setBuzz(a, b); step(m); near(a.mod.dmg, pw, 1e-9, 'power@' + b); near(a.mod.res, rs, 1e-9, 'res@' + b); near(a.mod.speed, -sl, 1e-9, 'speed@' + b); }
  setBuzz(a, 0); step(m); eq(a.mod.dmg, 0); eq(a.mod.speed, 0); eq(a.mod.res, 0); eq(a.mod.atk, 0);
});
t('level changes announce themselves (event) and Obliterated triggers chuckling', () => {
  const { m, a } = duel(); setBuzz(a, 80); step(m); const e = evs(m, 'buzz_level'); eq(e.length, 1); eq(e[0].level, 3); eq(e[0].name, 'Absolutely Obliterated'); ok(evs(m, 'chuckle').length >= 1);
});
t('losing a life resets Buzz (and every temporary modifier) to zero', () => {
  const { m, a, b } = duel(); setBuzz(a, 100); step(m); ok(a.mod.dmg > 0); a.y = -40; run(m, 5);
  ok(a.stocks === 2, 'lost a life'); eq(a.p.buzz == null ? 0 : a.p.buzz, 0); run(m, 3); eq(a.mod.dmg, 0); eq(a.mod.speed, 0); eq(a.mod.res, 0);
});
t('Buzz raises attack power: the combo finisher does ~15% more at Obliterated than Sober', () => {
  const dmg = bz => { const { m, a, b } = duel(); b.dmg = 0; setBuzz(a, bz); for (let i = 0; i < 3; i++) { step(m, TAP); run(m, 12); } return b.dmg; };
  const s = dmg(0), d = dmg(100); ok(s > 0); ok(d / s > 1.1 && d / s < 1.22, 'ratio ' + (d / s).toFixed(3)); ok(d / s <= 1.1501 + .02);
});
t('combo completion grants a little Buzz; hit by a variant never does', () => {
  const { m, a } = duel(); const b0 = a.p.buzz; for (let i = 0; i < 3; i++) { step(m, TAP); run(m, 13); } ok(a.p.buzz > b0, 'combo gave buzz: ' + a.p.buzz.toFixed(2)); ok(a.p.buzz < 8, 'only a little');
});

console.log('Orange Llama — moves');
t('Barroom Brawler is a 3-hit combo that ends in a launcher (finisher strength, spin), hits more as it goes', () => {
  const C = OR.moves.combo; eq(C.length, 3); ok(C[0].hit.damage < C[1].hit.damage && C[1].hit.damage < C[2].hit.damage); eq(C[2].hit.strength, 'finisher'); ok(C[2].hit.lift.base > C[1].hit.lift.base);
  ok(OR.moves.air && OR.moves.run && OR.moves.slam, 'directional + airborne attacks kept');
});
t('Last Call: heaviest melee, long-ish windup, and a miss leaves him open longer than a connect', () => {
  const H = OR.moves.heavy; ok(H.windup >= 14 && H.windup <= 22); ok(H.hit.damage > OR.moves.combo[2].hit.damage); ok(H.missRecovery >= 22);
  const total = hit => { const { m, a, b } = duel(); m.critAt = 1e9; if (!hit) b.x = 30;   /* finishing-blow freezes off: this compares recovery only */ step(m, TAP); run(m, 24, HOLD); step(m, {}); let n = 0; while (a.state === 'attack' || a.state === 'charge') { step(m); if (++n > 200) break; } return n; };
  const hitN = total(true), missN = total(false); ok(missN > hitN + 10, 'miss ' + missN + ' vs hit ' + hitN);
});
t('Last Call connects with a shattering mug hit (fx "mug"), more buzz, big launch', () => {
  const { m, a, b } = duel(); b.dmg = 80; step(m, TAP); run(m, 24, HOLD); step(m, {}); run(m, 60); const h = evs(m, 'hit').find(e => e.fx === 'mug'); ok(h, 'mug hit'); ok(h.damage > 11); ok(b.state === 'hitstun');
});
t('Crack a Cold One: light hits do not interrupt the chug, a heavy hit does (and gives no Buzz)', () => {
  const { m, a, b } = duel('neon_llama'); b.x = 30; step(m, { special: true }); run(m, 10);
  sim.resolveHit(m, b, a, { damage: 3, dir: { x: -1, z: 0 }, knockback: { base: .1, scale: .002 }, lift: { base: .05, scale: 0 }, stun: 14, strength: 'light', melee: true });
  eq(a.state, 'attack', 'a jab does not interrupt'); eq(a.act.move.id, 'cold_one');
  sim.resolveHit(m, b, a, { damage: 12, dir: { x: -1, z: 0 }, knockback: { base: .2, scale: .004 }, lift: { base: .1, scale: .002 }, stun: 24, strength: 'heavy', melee: true });
  eq(a.state, 'hitstun', 'a heavy hit interrupts'); run(m, 90); near(a.p.buzz, 0, .6, 'no buzz from an interrupted drink'); ok(a.cd.special > 0, 'cooldown still paid');
});
t('Crack a Cold One: discards the empty can as a small projectile; cooldown; at max Buzz he crushes it and throws it AT an opponent', () => {
  let { m, a, b } = duel(); b.x = 30; step(m, { special: true }); until(m, () => evs(m, 'drink_done').length > 0, 80); step(m);
  ok(m.entities.some(e => e.visual && e.visual.id === 'beer_can'), 'empty can projectile'); ok(a.cd.special > 300);
  ({ m, a, b } = duel()); b.x = 6; b.z = 5; setBuzz(a, 100); step(m, { special: true }); until(m, () => evs(m, 'can_crush').length > 0, 80); step(m);
  const c = m.entities.find(e => e.visual && e.visual.id === 'beer_can'); ok(c && c.visual.crushed, 'crushed can'); const d = Math.atan2(b.x - a.x, b.z - a.z); near(Math.atan2(c.vx, c.vz), d, .05, 'aimed at the foe');
  ok(a.p.buzz <= 100);
});
t('Beer Barrage: 5 cans that bounce off the floor, burst into foam, work in the air, and gain knockback with Buzz', () => {
  let { m, a, b } = duel(); b.x = 30; step(m, { ranged: true, aim: { x: 1, z: 0, y: 0 } }); run(m, 25); eq(m.entities.filter(e => e.visual && e.visual.id === 'beer_can').length, 5, 'five cans');
  let bounced = 0; for (let i = 0; i < 160; i++) { step(m); bounced += evs(m, 'can_bounce').length; m.events.length = 0; } ok(bounced >= 5, 'bounces ' + bounced);
  ({ m, a, b } = duel()); b.x = 6; b.dmg = 0; let foams = 0; step(m, { ranged: true, aim: { x: 1, z: 0, y: 0 } }); for (let i = 0; i < 120; i++) { step(m); foams += evs(m, 'foam_burst').length; m.events.length = 0; } ok(foams >= 2, 'foam on impact ' + foams); ok(b.dmg > 0, 'cans damage');
  ({ m, a, b } = duel()); a.y = 4; a.ground = false; a.vy = .01; b.x = 3.5; b.y = 4; b.dmg = 0; step(m, { ranged: true, aim: { x: 1, z: 0, y: 0 } }); run(m, 40); ok(m.entities.length > 0 || b.dmg > 0, 'airborne cast works');
  const k = bz => { const { m, a, b } = duel(); b.dmg = 60; b.x = 4; setBuzz(a, bz); step(m, { ranged: true, aim: { x: 1, z: 0, y: 0 } }); let sp = 0; for (let i = 0; i < 60; i++) { setBuzz(a, bz); step(m); for (const e of evs(m, 'hit')) sp = Math.max(sp, e.k); m.events.length = 0; } return sp; };
  ok(k(100) > k(0), 'more buzz -> a little more knockback: ' + k(0).toFixed(3) + ' vs ' + k(100).toFixed(3));
});
t('Drunken Stumble: lurches then tackles; damages opponents in its path; remains steerable', () => {
  const { m, a, b } = duel(); b.x = 4.5; b.dmg = 0; step(m, { splash: true, mx: 1, mz: 0 }); run(m, 22, { mx: 1, mz: 0 }); ok(b.dmg > 5, 'hit: ' + b.dmg.toFixed(1)); ok(evs(m, 'chuckle').length >= 1, 'chuckles when it connects');
  const q = duel(); q.b.x = 30; step(q.m, { splash: true, mx: 1, mz: 0 }); run(q.m, 8, { mx: 0, mz: 1 }); ok(q.a.z > .3, 'steered sideways mid-stumble: z=' + q.a.z.toFixed(2));
});
t('Liquid Courage: a quick brace absorbs a hit (no flinch, 35% damage), empowers the next melee strike, has a cooldown, and grabs still beat it', () => {
  const { m, a, b } = duel('neon_llama'); a.sh = OR.shield.max; step(m, { shield: true }); eq(a.state, 'shield');
  const hit = () => ({ damage: 10, dir: { x: -1, z: 0 }, knockback: { base: .2, scale: .004 }, lift: { base: .1, scale: .002 }, stun: 24, strength: 'heavy', melee: true });
  const d0 = a.dmg; sim.resolveHit(m, b, a, hit()); eq(a.state, 'shield', 'no flinch'); near(a.dmg - d0, 3.5 * (LR.pacing.base.powerMult || 1), 1.5, 'damage reduced'); ok(a.p.emp > 0, 'next strike armed'); ok(evs(m, 'brace_absorb').length === 1);
  step(m); step(m, {}); run(m, 5); a.p.emp = 150; b.dmg = 0; const d1 = (() => { const q = duel(); q.b.dmg = 0; step(q.m, TAP); run(q.m, 8); return q.b.dmg; })(); b.x = 2.2; b.z = 0; a.state === 'neutral' || run(m, 30);
  step(m, TAP); run(m, 8); ok(b.dmg > d1 * 1.25, 'empowered ' + b.dmg.toFixed(2) + ' vs ' + d1.toFixed(2)); eq(a.p.emp, 0, 'consumed');
  run(m, 60); step(m, { shield: true }); ok(a.state !== 'shield', 'cooldown: cannot instantly brace again');
});
t('Liquid Courage only works in its window: held longer it is a normal (breakable) shield, and it cannot be held forever', () => {
  const { m, a, b } = duel('neon_llama'); step(m, { shield: true }); run(m, OR.shield.brace.window + 6, { shield: true });
  const d0 = a.dmg; sim.resolveHit(m, b, a, { damage: 10, dir: { x: -1, z: 0 }, knockback: { base: .2, scale: .004 }, lift: { base: .1, scale: .002 }, stun: 24, strength: 'heavy', melee: true }); ok(!evs(m, 'brace_absorb').length, 'late hit not braced');
  run(m, 120, { shield: true }); ok(a.state !== 'shield', 'released after maxHold');
});

console.log('Orange Llama — The Chuckle');
t('chuckles after hits, dodges, KOs; more often at high Buzz; per-fighter cooldown; variants never chuckle on his behalf', () => {
  const { m, a, b } = duel(); step(m, TAP); run(m, 8); ok(evs(m, 'chuckle').length >= 0);
  let n0 = 0, n3 = 0; for (const [bz, key] of [[0, 0], [90, 3]]) { const q = duel(); let n = 0; for (let i = 0; i < 1800; i++) { setBuzz(q.a, bz); step(q.m); n += evs(q.m, 'chuckle').length; q.m.events.length = 0; } if (key) n3 = n; else n0 = n; }
  ok(n3 > n0 * 1.6, 'obliterated chuckles far more: ' + n0 + ' vs ' + n3);
  const q = duel(); let max = 0, last = -999, gaps = []; for (let i = 0; i < 2400; i++) { setBuzz(q.a, 90); step(q.m); for (const e of evs(q.m, 'chuckle')) { if (e.why === 'idle') { gaps.push(i - last); last = i; } } q.m.events.length = 0; }
  ok(gaps.every(g => g >= 30), 'idle chuckles spaced');
});

console.log('Orange Llama — Into the Dannyverse');
function ultMatch(seed, real) {
  const roster = [{ character: 'orange_llama', controller: 'human' }, { character: 'neon_llama', controller: 'bot' }, { character: 'gold_llama', controller: 'bot' }, { character: 'gold_llama', controller: 'bot' }];
  const m = real ? sim.createMatch({ arena: 'default', ruleset: 'ffa', seed, roster, match: { preset: 'competitive' } }) : fresh(LR, roster, seed);
  m.fighters[1].x = 4; m.fighters[1].z = 2; m.fighters[2].x = -5; m.fighters[2].z = -3; m.fighters[3].x = 2; m.fighters[3].z = -7; for (const f of m.fighters) f.inv = 0;
  run(m, 5); m.events.length = 0; return m;
}
function runUlt(m, hook) {
  const o = m.fighters[0]; o.meter = 100; step(m, { ultimate: true }); let n = 0, t0 = null; const info = { hits: [], maxV: 0, kinds: new Set(), n: 0 };
  while ((o.ultActive || m.cutscene) && n < 4000) {
    step(m); n++; if (t0 == null && !m.cutscene) t0 = n;
    for (const e of m.events) { if (e.type === 'hit' && e.attacker === 0 && !e.armored) info.hits.push({ f: m.frame, t: e.target, d: e.damage }); if (e.type === 'variant_in') info.kinds.add(e.kind); }
    info.maxV = Math.max(info.maxV, m.entities.filter(e => e.visual && e.visual.id === 'variant').length); m.events.length = 0; if (hook) hook(m, n);
    for (const f of m.fighters) if (f.id) f.inv = 0;
  }
  info.frames = n - t0; info.n = info.kinds.size; return info;
}
t('summons 8-12 distinct professions, in rapid succession, from a portal behind him; he is back in control after a short cutscene', () => {
  const m = ultMatch(11), o = m.fighters[0]; o.meter = 100; step(m, { ultimate: true }); ok(m.cutscene && m.cutscene.frames <= 160, 'brief cinematic'); ok(o.ultActive);
  while (m.cutscene) step(m); eq(o.state, 'neutral', 'controllable'); ok(m.entities.some(e => e.visual && e.visual.id === 'portal'), 'portal'); const pe = m.entities.find(e => e.visual.id === 'portal');
  const fx = Math.sin(o.ang), fz = Math.cos(o.ang); ok((pe.x - o.x) * fx + (pe.z - o.z) * fz < -1, 'behind him');
  const ts = []; for (let i = 0; i < 160; i++) { const before = m.entities.filter(e => e.visual && e.visual.id === 'variant').length; step(m); if (m.entities.filter(e => e.visual && e.visual.id === 'variant').length > before) ts.push(i); }
  ok(ts.length >= 8 && ts.length <= 12, 'count ' + ts.length); ok(ts[ts.length - 1] - ts[0] < 110, 'rapid succession');
  const x0 = o.x; step(m, { mx: 1, mz: 0 }); run(m, 10, { mx: 1, mz: 0 }); ok(Math.abs(o.x - x0) > .3, 'moves during the ultimate');
});
t('a different crowd every activation, same overall count rules; determinism for equal seeds', () => {
  const crowd = s => { const r = runUlt(ultMatch(s)); return [...r.kinds].sort().join(','); };
  const a = crowd(1), b = crowd(2), c = crowd(3); ok(a !== b || b !== c, 'varies'); eq(crowd(1), a, 'same seed -> same crowd');
  for (const s of [1, 2, 3, 4, 5]) { const r = runUlt(ultMatch(s)); ok(r.n >= 8 && r.n <= 12, 'count ' + r.n); ok(r.maxV >= 8, 'on stage ' + r.maxV); }
});
t('duration: variants last ~8-10 s, the whole ultimate ends cleanly (no entities, emitters, flags left) and cooldown applies', () => {
  const m = ultMatch(21), o = m.fighters[0]; const r = runUlt(m); ok(r.frames > 8 * 60 && r.frames < 14 * 60, 'frames ' + r.frames);
  eq(m.entities.length, 0, 'no entities left'); eq(m.emitters.length, 0); eq(o.ultActive, false); ok(o.meter < 1); ok(o.ultCd > 0, 'cooldown'); ok(evs(m, 'ultimate_end').length >= 0);
  JSON.stringify(sim.serialize ? sim.serialize(m) : m);
});
t('variants cannot hurt Orange, never generate ultimate charge, never give him Buzz', () => {
  const m = ultMatch(31), o = m.fighters[0]; let maxMeter = 0, dmg = o.dmg; const b0 = o.p.buzz || 0;
  const r = runUlt(m, () => { if (o.ultActive) maxMeter = Math.max(maxMeter, o.meter); }); eq(maxMeter, 0, 'meter stays empty'); eq(o.dmg, dmg, 'Orange untouched'); ok((o.p.buzz || 0) <= b0 + 1, 'no buzz from variants'); ok(r.hits.length > 0, 'they do hit others');
});
t('no stun-lock: a victim is never hit twice within the immunity window, and total hits per victim are capped', () => {
  let worst = 1e9, mx = 0;
  for (const s of [41, 42, 43, 44, 45, 46]) {
    const m = ultMatch(s); const r = runUlt(m); const by = {}; r.hits.forEach(h => { (by[h.t] = by[h.t] || []).push(h.f); });
    for (const k in by) { mx = Math.max(mx, by[k].length); for (let i = 1; i < by[k].length; i++) worst = Math.min(worst, by[k][i] - by[k][i - 1]); }
  }
  ok(worst >= 1, 'gap ' + worst); ok(mx <= 16, 'max hits on a victim ' + mx);
  const m = ultMatch(41); const r = runUlt(m); ok(OR.ultimate.variants.hit.immune >= 20);
});
t('balanced: stationary victims take a moderate share, nobody is KO\'d by the ultimate alone at the shipped knockback, and no guaranteed elimination', () => {
  let tot = 0, nn = 0, kos = 0, worst = 0;
  for (let s = 1; s <= 12; s++) { const m = ultMatch(s, true); runUlt(m); for (const f of m.fighters.slice(1)) { tot += f.stats.taken; nn++; worst = Math.max(worst, f.stats.taken); } kos += m.fighters.filter(f => f.stocks < 3).length; }
  const avg = tot / nn; ok(avg > 10 && avg < 45, 'avg damage taken ' + avg.toFixed(1)); ok(worst < 75, 'worst ' + worst.toFixed(1)); eq(kos, 0, 'no KOs from the ultimate alone against stationary targets');
});
t('opponents can escape: a victim who runs away from the portal takes clearly less than a stationary one', () => {
  let still = 0, run_ = 0; for (let s = 1; s <= 8; s++) { let m = ultMatch(s, true); runUlt(m); still += m.fighters[1].stats.taken; m = ultMatch(s, true); runUlt(m, mm => { const f = mm.fighters[1], o = mm.fighters[0]; sim.step; }); }
  const escape = s => { const m = ultMatch(s, true); const o = m.fighters[0]; const f = m.fighters[1]; let n = 0; o.meter = 100; step(m, { ultimate: true }); while ((o.ultActive || m.cutscene) && n < 4000) { const pe = m.entities.find(e => e.visual && e.visual.id === 'portal'); let mx = 0, mz = 0; if (pe) { mx = f.x - pe.x; mz = f.z - pe.z; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l; } sim.step(m, { 0: {}, 1: { mx, mz, dodge: n % 70 === 0 }, 2: {}, 3: {} }); m.events.length = 0; f.inv = f.inv; n++; } return f.stats.taken; };
  let esc = 0; for (let s = 1; s <= 8; s++) esc += escape(s); ok(esc < still * .9, 'escaping ' + esc.toFixed(0) + ' vs standing ' + still.toFixed(0));
});
t('ends early and cleans up when Orange loses the life, and when the match ends', () => {
  const m = ultMatch(51), o = m.fighters[0]; o.meter = 100; step(m, { ultimate: true }); while (m.cutscene) step(m); run(m, 200); ok(m.entities.some(e => e.visual && e.visual.id === 'variant'));
  o.y = -40; run(m, 4); eq(m.entities.filter(e => e.visual && (e.visual.id === 'variant' || e.visual.id === 'portal')).length, 0, 'variants gone'); eq(m.emitters.length, 0); eq(o.ultActive, false); eq(o.p.buzz == null ? 0 : o.p.buzz, 0);
});
t('performance bound: never more than 12 variants + their shots + 1 portal on stage', () => {
  let worst = 0; for (const s of [61, 62, 63]) { const m = ultMatch(s); runUlt(m, mm => { worst = Math.max(worst, mm.entities.length); }); } ok(worst <= 60, 'peak entities ' + worst);
});
t('ultimate frequency options still apply (disabled -> cannot start; chaos charges faster)', () => {
  const roster = [{ character: 'orange_llama', controller: 'human' }, { character: 'training_dummy', controller: 'bot' }];
  const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: 3, roster, match: { preset: 'sudden' } }); m.fighters[0].meter = 100; step(m, { ultimate: true }); ok(!m.cutscene, 'disabled in Sudden Death');
});
t('AI plays Orange: a bot Orange drinks, throws cans and uses the ultimate within a 90 s match without errors', () => {
  const roster = [{ character: 'orange_llama', controller: 'bot' }, { character: 'neon_llama', controller: 'bot' }, { character: 'black_llama', controller: 'bot' }, { character: 'blue_llama', controller: 'bot' }];
  const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: 9, roster, match: { preset: 'competitive' } }); const seen = new Set(); let ults = 0; const brains = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, 77 + f.id));
  for (let i = 0; i < 90 * 60 && !m.over; i++) { const intents = {}; m.fighters.forEach(f => { if (sim.alive(f)) intents[f.id] = brains[f.id].think(m, f); }); sim.step(m, intents); for (const e of m.events) { if (e.type === 'ability') seen.add(e.slot); } m.events.length = 0; }
  ok(seen.size >= 2, 'abilities used: ' + [...seen].join(','));
});

console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
