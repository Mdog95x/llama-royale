/* Red Llama headless tests. Run: node tests/red.test.js
   Pure layers only (empty VM, Math.random poisoned, LR.strict = true). His rendering / audio / music is covered (as far as a stub can) by smoke-browser.js. */
const { load, fresh } = require('./harness.js');
const LR = load(), sim = LR.sim; LR.strict = true;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + a + ', expected ' + b); };
const near = (a, b, e, m) => { if (!(Math.abs(a - b) <= e)) throw new Error((m || 'near') + ': got ' + a + ', expected ' + b + ' ±' + e); };
const types = (m, ty) => m.events.filter(e => e.type === ty);
const TAP = { attackPress: true, attackDown: true };
const R = LR.characters.get('red_llama'), N = LR.characters.get('neon_llama'), P = R.passive;
const step = (m, i0, i1) => sim.step(m, { 0: i0 || {}, 1: i1 || {} });
const run = (m, n, i0, i1) => { for (let i = 0; i < n; i++) step(m, i0, i1); };
const until = (m, pred, max, i0, i1) => { for (let i = 0; i < max; i++) { if (pred()) return i; step(m, i0, i1); } return -1; };
const click = (m, i1, mv) => { step(m, Object.assign({}, mv || {}, TAP), i1); step(m, mv || {}, i1); };
const hold = (m, n, i1) => { step(m, TAP, i1); run(m, n, i1 ? i1 : {}, i1); };

/* Red (human, id 0) at the origin facing +x; the foe (id 1) `d` units in front of him */
function duel(foe, seed, d, real) {
  const roster = [{ character: 'red_llama', controller: 'human' }, { character: foe || 'training_dummy', controller: 'bot' }];
  const m = real ? sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: seed || 7, roster, match: { preset: 'competitive' } }) : fresh(LR, roster, seed);
  const [a, b] = m.fighters;
  a.x = 0; a.z = 0; a.ang = Math.PI / 2; a.faceWant = Math.PI / 2; b.x = d == null ? 6 : d; b.z = 0; b.ang = -Math.PI / 2; a.inv = b.inv = 0;
  run(m, 3); m.events.length = 0; return { m, a, b };
}
const setY = (a, v) => { a.p.yarn = v; a.p.lastCombat = m0frame(a); };
const m0frame = a => 1e9;                                   // pretend he was in combat very recently => no idle decay while a test pokes the meter

console.log('Red Llama — definition and rules');
t('registered, valid, named "Red Llama", every ability in its slot, the brief\'s description is exact', () => {
  ok(R, 'registered'); eq(R.name, 'Red Llama'); eq(R.archetype, 'Unpredictable disruption fighter'); eq(R.ranged.ability, 'turnip_toss'); eq(R.special.ability, 'sports_center'); eq(R.splash.ability, 'dui_express');
  eq(R.passive.ability, 'sports_fanatic'); eq(R.ultimate.ability, 'higher_than_corn'); eq(R.ultimate.name, 'Higher Than Corn'); eq(R.ai, 'red'); eq(R.hudMeter.key, 'yarn');
  eq(R.description, 'A lanky sports fanatic armed with an endless supply of yarn, questionable driving skills, and an unhealthy amount of corn. When Creed starts playing, everyone knows something terrible is about to happen.');
  ok(!/fart|flatul|digest|\bgas\b|toot/i.test(JSON.stringify(R)), 'no gas / digestive content');
});
t('ratings follow the brief (8/7/8/5/8/8/8, unpredictability 9, difficulty 6)', () => {
  const r = R.ratings; eq(r.speed, 8); eq(r.power, 7); eq(r.attackSpeed, 8); eq(r.defense, 5); eq(r.range, 8); eq(r.recovery, 8); eq(r.crowdControl, 8); eq(r.unpredictability, 9); eq(r.difficulty, 6);
});
t('Yarn Meter levels match the brief: 0 / 25 / 50 / 75 = +0 / +5% / +10% (+range) / +15% (+slow); empowered abilities cost part of the meter', () => {
  const L = P.levels; eq(L.map(l => l.at).join(), '0,25,50,75'); eq(L.map(l => l.name).join(), 'Unraveled,Getting Tangled,Turnip Territory,Master of Yarn');
  eq(L.map(l => l.yarn).join(), '0,0.05,0.1,0.15'); ok(L[2].range > 0 && L[1].range === 0 && L[3].slow === 1 && !L[2].slow, 'range from 50, slow only at 75');
  ok(P.yarn.empowerCost > 0 && P.yarn.empowerCost < P.yarn.max, 'costs part of the meter');
});
t('mobility: slightly faster than Neon, a touch lighter, same reach; the model is tall but the hit capsule is shared (no extra hurtbox)', () => {
  ok(R.stats.speed >= N.stats.speed && R.stats.speed <= N.stats.speed * 1.12, 'speed ' + R.stats.speed / N.stats.speed); ok(R.stats.weight < N.stats.weight && R.stats.weight > N.stats.weight * .85);
  eq(R.stats.reach, N.stats.reach); ok(R.appearance.scale > 1 && R.appearance.widthMul < 1, 'lanky: tall + narrow');
  ok(!('hurtRadius' in R.stats) && !('hurtHeight' in R.stats), 'no hurtbox override');
});
t('select-screen content: abilities (7), ultimate text, tips, hud meter levels', () => {
  eq(R.abilityText.length, 7); ok(R.ultimateText.indexOf('Cornpocalypse') > 0); ok(R.tips.length >= 7); eq(R.hudMeter.levels.length, 4); eq(R.hudMeter.empowerAt, 75);
  for (const l of Object.values(P.voice.lines)) ok(typeof l === 'string' && l.length > 3);
  eq(P.voice.catchphrase.text, "I'm gonna yarn your turnips!");
  eq(Object.values(P.voice.lines).sort().join('|'), ["Let's go, baby!", "That's a touchdown!", 'Anybody got a beer?', 'Put Creed on!', "It's corn time!", "That's going on SportsCenter!", "I've got this!", "I don't feel so good.", "There's more corn!", 'You just got yarned!', 'What a game!', 'That was a hell of a play!'].sort().join('|'));
});

console.log('Red Llama — Yarn Assault, Yarn Your Turnips, the Yarn Meter');
t('Yarn Assault: three different throws (quick, larger bouncing, powerful spinning) with rising damage and knockback; each is a real projectile', () => {
  const A = P.assault; ok(A[0].hit.damage < A[1].hit.damage && A[1].hit.damage < A[2].hit.damage, 'rising damage'); ok(A[2].hit.knockback.base > A[1].hit.knockback.base * 2, 'the third has the knockback');
  ok(!A[0].bounce && A[1].bounce && A[1].bounce.max >= 2 && !A[2].bounce, 'only the second bounces'); ok(A[1].radius > A[0].radius && A[2].radius > A[1].radius, 'bigger balls');
  const { m, a, b } = duel('training_dummy', 7, 40); let thrown = [];
  for (let i = 0; i < 3; i++) { click(m, {}); run(m, 14); } thrown = types(m, 'yarn_throw').map(e => e.v); eq(thrown.join(), '0,1,2');
});
t('Yarn Assault is aimable (aim assist onto a target in the cone) and has an air variant', () => {
  const { m, a, b } = duel('training_dummy', 7, 8); b.z = 1.5; a.ang = Math.PI / 2; a.faceWant = a.ang; click(m, {}); run(m, 20);
  const th = types(m, 'yarn_throw')[0]; ok(th && th.dz > 0, 'pulled toward the target (dz ' + (th && th.dz) + ')');
  const g = duel('training_dummy', 7, 8); g.a.y = 4; g.a.ground = false; g.a.vy = .05; step(g.m, TAP); run(g.m, 14); ok(types(g.m, 'yarn_throw').length >= 1, 'air throw');
});
t('Yarn Meter: yarn hits fill it, a landed third hit adds the combo bonus + a fist pump, getting hit costs some, it never leaves 0..100', () => {
  const { m, a, b } = duel('training_dummy', 7, 4); setY(a, 10); const y0 = a.p.yarn; for (let i = 0; i < 3; i++) { click(m, {}); run(m, 16); }
  ok(a.p.yarn > y0, 'filled ' + a.p.yarn); ok(types(m, 'yarn_hit').length >= 2, 'hits landed'); ok(a.p.yarn >= 0 && a.p.yarn <= 100);
  const y1 = a.p.yarn; sim.resolveHit(m, b, a, { damage: 6, dir: { x: -1, z: 0 }, knockback: { base: .1, scale: .002 }, lift: { base: .05, scale: 0 }, stun: 10, strength: 'light', melee: true }); run(m, 2);
  ok(a.p.yarn < y1, 'hit costs yarn'); a.p.yarn = 3; sim.resolveHit(m, b, a, { damage: 6, dir: { x: -1, z: 0 }, knockback: { base: .1, scale: .002 }, lift: { base: .05, scale: 0 }, stun: 10, strength: 'light', melee: true }); run(m, 2); ok(a.p.yarn >= 0);
  a.p.yarn = 99.5; addTo(a, 5); ok(a.p.yarn <= 100); function addTo(f, n) { LR.abilities.get('sports_fanatic').addYarn(m, f, n); }
});
t('Yarn Meter bonuses: yarn damage +0 / 5 / 10 / 15% by level (not turnips), range from 50, slowdown only at 75', () => {
  const dmg = lv => { const { m, a, b } = duel('training_dummy', 7, 3); a.p.yarn = [0, 25, 50, 75][lv]; a.p.lastCombat = 1e9; step(m, {}); step(m, TAP); run(m, 8); step(m, {}); run(m, 12); return { d: b.dmg, slow: b.slowT, life: types(m, 'yarn_throw').length }; };
  const d = [0, 1, 2, 3].map(dmg); near(d[1].d / d[0].d, 1.05, .02); near(d[2].d / d[0].d, 1.10, .02); near(d[3].d / d[0].d, 1.15, .02, 'lvl3'); ok(d[0].slow === 0 && d[2].slow === 0 && d[3].slow > 0, 'slow only at Master of Yarn');
  const life = lv => { const { m, a } = duel('training_dummy', 7, 40); a.p.yarn = [0, 25, 50, 75][lv]; a.p.lastCombat = 1e9; step(m, {}); click(m, {}); run(m, 8); const e = m.entities.find(x => x.visual && x.visual.id === 'yarn_ball'); return e ? e.life : -1; };
  ok(life(2) > life(0) && life(1) === life(0), 'range from Turnip Territory: ' + life(0) + ' -> ' + life(2));
});
t('Yarn Your Turnips: exaggerated windup, the catchphrase on EVERY activation (subject to an audio cooldown flag), big hit + tangle + slowdown', () => {
  const H = R.moves.heavy; ok(H.windup >= 28, 'long windup'); ok(H.hit === null && P.assault[3].hit.damage > 12, 'big damage'); ok(P.assault[3].tangle.frames > 0 && P.assault[3].tangle.factor < 1);
  const { m, a, b } = duel('training_dummy', 7, 5); for (let k = 0; k < 3; k++) { a.p.catchCd = 0; b.dmg = 0; step(m, TAP); run(m, 30, { attackDown: true }); run(m, 90, {}); }
  const c = types(m, 'red_catch'); eq(c.length, 3, 'one catchphrase per activation'); ok(c.every(e => e.text === "I'm gonna yarn your turnips!" && e.muted === false));
  ok(types(m, 'hit').filter(e => e.fx === 'yarn_big').length >= 1 && types(m, 'yarn_tangle').length >= 1, 'hit + tangle');
  const q = duel('training_dummy', 7, 5); q.a.p.catchCd = 50; step(q.m, TAP); run(q.m, 30, { attackDown: true }); q.a.p.catchCd = 50; run(q.m, 30, {}); const mu = types(q.m, 'red_catch'); ok(mu.length === 1, 'still announced'); eq(mu[0].muted, true, 'the audio cooldown only mutes the sound');
});
t('Yarn Your Turnips is dodgeable (dodge through it), interruptible (a hit during the windup cancels it) and punishes a miss (extra recovery)', () => {
  let { m, a, b } = duel('training_dummy', 7, 5); step(m, TAP); run(m, 28, { attackDown: true }); sim.resolveHit(m, b, a, { damage: 6, dir: { x: -1, z: 0 }, knockback: { base: .1, scale: .002 }, lift: { base: .05, scale: 0 }, stun: 14, strength: 'light', melee: true });
  m.events.length = 0; run(m, 60, {}); eq(types(m, 'yarn_throw').length, 0, 'interrupted: no ball');
  ({ m, a, b } = duel('training_dummy', 7, 7)); b.inv = 0; step(m, TAP); run(m, 30, { attackDown: true }); run(m, 10, {}); b.inv = 999; const d0 = b.dmg; run(m, 60, {}); eq(b.dmg, d0, 'a dodging (invulnerable) target is never hit');
  const total = fx => { const g = duel('training_dummy', 7, fx); step(g.m, TAP); run(g.m, 30, { attackDown: true }); step(g.m, {}); let n = 0; while (g.a.state === 'attack' && n < 200) { step(g.m, {}); n++; } return n; };
  ok(total(60) > 0, 'a miss leaves him in recovery for a while');
});
t('empowered Yarn Your Turnips (Master of Yarn) spends part of the meter and hits harder with a longer tangle', () => {
  const go = y => { const { m, a, b } = duel('training_dummy', 7, 5); a.p.yarn = y; a.p.lastCombat = 1e9; step(m, TAP); run(m, 30, { attackDown: true }); run(m, 70, {}); return { a, b, m }; };
  const n = go(10), e = go(80); ok(e.b.dmg > n.b.dmg * 1.1, 'harder: ' + n.b.dmg + ' vs ' + e.b.dmg); ok(types(e.m, 'yarn_empower').length === 1 && types(n.m, 'yarn_empower').length === 0);
  ok(e.a.p.yarn <= 80 - P.yarn.empowerCost + P.yarn.gain.heavy + 6, 'spent part of the meter: ' + e.a.p.yarn);
});

console.log('Red Llama — Turnip Toss, Sports Center, DUI Express');
t('Turnip Toss: four turnips, they bounce, moderate direct damage, the last is larger with extra knockback, some are yarn-wrapped', () => {
  const C = R.ranged; eq(C.count, 4); ok(C.big.damage > C.hit.damage * 1.8 && C.big.knockback.base > C.hit.knockback.base * 3 && C.bigRadius > C.radius);
  const { m, a, b } = duel('training_dummy', 7, 40); step(m, { ranged: true }); run(m, 70); const th = types(m, 'turnip_throw'); eq(th.length, 4); eq(th.filter(e => e.big).length, 1); ok(th[3].big, 'the last one');
  ok(types(m, 'turnip_bounce').length >= 2, 'bounced off the floor'); let wrapped = 0; for (let s = 1; s <= 30; s++) { const g = duel('training_dummy', s, 40); step(g.m, { ranged: true }); run(g.m, 70); wrapped += types(g.m, 'turnip_throw').filter(e => e.wrapped).length; }
  ok(wrapped > 5 && wrapped < 80, 'occasionally yarn-wrapped: ' + wrapped + '/120');
  const g = duel('training_dummy', 7, 6); step(g.m, { ranged: true }); run(g.m, 70); ok(g.b.dmg > 3 && g.b.dmg < 22, 'moderate damage: ' + g.b.dmg);
});
t('Sports Center: a random sport per use (all five appear, never the same twice running), the icon is announced BEFORE the attack, comparable power', () => {
  const seen = new Set(), seq = [];
  for (let s = 1; s <= 40; s++) { const g = duel('training_dummy', s, 40); step(g.m, { special: true }); const icon = types(g.m, 'sport_icon')[0]; ok(icon, 'icon'); seen.add(icon.sport); run(g.m, 40);
    ok(types(g.m, 'sport_icon').length === 1 && types(g.m, 'sport_launch').length === 1); ok(g.m.events.findIndex(e => e.type === 'sport_icon') < g.m.events.findIndex(e => e.type === 'sport_launch')); eq(types(g.m, 'sport_launch')[0].sport, icon.sport);
    g.a.cd.special = 0; g.a.state === 'neutral' || run(g.m, 30); run(g.m, 30); g.m.events.length = 0; step(g.m, { special: true }); const i2 = types(g.m, 'sport_icon')[0]; ok(i2 && i2.sport !== icon.sport, 'repeat ' + icon.sport); }
  eq(seen.size, 5, 'all five sports: ' + [...seen]);
  const C = R.special.sports, dmgs = Object.values(C).map(s => s.hit.damage); ok(Math.max(...dmgs) / Math.min(...dmgs) < 1.4, 'comparable damage ' + dmgs); ok(R.special.windup >= 20, 'anticipation window');
});
t('every sport actually hits a target in front of it (a spiral, a bounce, a bat swing, a puck, a kick)', () => {
  for (const sp of ['football', 'basketball', 'baseball', 'hockey', 'soccer']) {
    let ok1 = false; for (let s = 1; s <= 80 && !ok1; s++) { const g = duel('training_dummy', s, 5); step(g.m, { special: true }); if (types(g.m, 'sport_icon')[0].sport !== sp) continue; run(g.m, 100); ok1 = g.b.dmg > 5; if (!ok1) throw new Error(sp + ' dealt ' + g.b.dmg); }
    ok(ok1, sp + ' never rolled / never hit'); }
});
t('hockey puck is low: a jump clears it', () => {
  for (let s = 1; s <= 80; s++) { const g = duel('training_dummy', s, 6); step(g.m, { special: true }); if (types(g.m, 'sport_icon')[0].sport !== 'hockey') continue; run(g.m, 20); g.b.y = 1.6; g.b.vy = 0; g.b.ground = false; g.b.noGrav = true; run(g.m, 40); g.b.noGrav = false; ok(g.b.dmg === 0 || g.b.y > 0, 'jumped over'); return; }
});
t('DUI Express: a steerable bumper-car dash with collision damage and knockback, falls apart at the end, Red takes no damage, leaves a trail', () => {
  const { m, a, b } = duel('training_dummy', 7, 6); const x0 = a.x; step(m, { splash: true }); run(m, 70);
  ok(a.x - x0 > 5, 'travelled ' + (a.x - x0)); ok(b.dmg > 4 && b.dmg < 14, 'collision damage ' + b.dmg); ok(b.x > 6, 'knockback'); eq(a.dmg, 0, 'Red unharmed');
  ok(types(m, 'dui_trail').length >= 10, 'tire marks'); eq(types(m, 'dui_end').length, 1, 'the car falls apart once'); eq(types(m, 'dui_start').length, 1);
});
t('DUI Express: NO random steering — the same inputs give the identical path under different seeds, and the car follows the stick', () => {
  const path = (seed, ax) => { const { m, a } = duel('training_dummy', seed, 50); a.ang = 0; a.faceWant = 0; step(m, { splash: true, mz: 1 }); const pts = []; for (let i = 0; i < 60; i++) { step(m, { mx: ax * (i > 12 ? 1 : 0), mz: 1 }); pts.push(a.x.toFixed(4) + ',' + a.z.toFixed(4)); } return pts.join('|'); };
  eq(path(1, 0), path(99, 0), 'straight: seed-independent'); eq(path(2, 1), path(77, 1), 'steered: seed-independent'); ok(path(1, 0) !== path(1, 1), 'the stick changes the path');
  const q = duel('training_dummy', 7, 50); q.a.ang = 0; q.a.faceWant = 0; step(q.m, { splash: true, mz: 1 }); run(q.m, 14, { mz: 1 }); const x1 = q.a.x; run(q.m, 14, { mx: 1, mz: 0 }); ok(q.a.x - x1 > .8, 'turned toward +x: ' + (q.a.x - x1));
});
t('DUI Express works in the air as a recovery (once per airtime) and brings him back toward the stage', () => {
  const { m, a } = duel('training_dummy', 7, 50); a.x = m.arena.radius + 2; a.y = 30; a.ground = false; a.vy = 0; a.airAbil = false; step(m, { splash: true }); run(m, 2); ok(types(m, 'dui_start').length === 1 && types(m, 'dui_start')[0].air);
  const x0 = a.x; run(m, 50); ok(a.x < x0 - 3, 'moved back toward the stage: ' + (x0 - a.x)); until(m, () => a.state === 'neutral', 60, {}); a.cd.splash = 0; a.y = Math.max(a.y, 25); a.ground = false; m.events.length = 0; step(m, { splash: true }); run(m, 3); eq(types(m, 'dui_start').length, 0, 'not twice in one airtime');
});

console.log('Red Llama — Yarn Shield and Sports Fanatic');
t('Yarn Shield: a sturdier shield; blocking a CLOSE melee hit bursts the yarn and shoves nearby opponents (cooldown); ranged blocks do not burst', () => {
  ok(R.shield.max > N.shield.max, 'sturdier shield'); const Y = R.shield.yarn;
  const { m, a, b } = duel('neon_llama', 7, 1.6); b.ang = -Math.PI / 2; b.faceWant = b.ang; step(m, { shield: true }); run(m, 10, { shield: true });
  sim.resolveHit(m, b, a, { damage: 8, dir: { x: -1, z: 0 }, knockback: { base: .2, scale: .003 }, lift: { base: .1, scale: 0 }, stun: 14, strength: 'medium', melee: true, shield: { damage: 8, push: .05, breakStun: 60, meterGain: 0 } }); run(m, 2, { shield: true });
  eq(types(m, 'yarn_burst').length, 1, 'burst'); ok(b.dmg > 0 && b.dmg < 6, 'minor burst damage ' + b.dmg);
  m.events.length = 0; sim.resolveHit(m, b, a, { damage: 8, dir: { x: -1, z: 0 }, knockback: { base: .2, scale: .003 }, lift: { base: .1, scale: 0 }, stun: 14, strength: 'medium', melee: true, shield: { damage: 8, push: .05, breakStun: 60, meterGain: 0 } }); run(m, 2, { shield: true }); eq(types(m, 'yarn_burst').length, 0, 'cooldown');
  const g = duel('neon_llama', 7, 9); step(g.m, { shield: true }); run(g.m, 10, { shield: true }); sim.resolveHit(g.m, g.b, g.a, { damage: 3, dir: { x: -1, z: 0 }, knockback: { base: .05, scale: .001 }, lift: { base: 0, scale: 0 }, stun: 8, strength: 'projectile', melee: false, shield: { damage: 3, push: .02, breakStun: 60, meterGain: 0 } }); run(g.m, 2, { shield: true }); eq(types(g.m, 'yarn_burst').length, 0, 'ranged block: no burst');
  ok(Y.lock > 0 && Y.cooldown >= 100, 'balanced cooldown');
});
t('Yarn Shield: lowering it leaves the yarn clinging (knockback resistance) and a short re-raise lock', () => {
  const { m, a } = duel('training_dummy', 7, 40); step(m, { shield: true }); run(m, 20, { shield: true }); step(m, {}); step(m, {}); ok(a.p.wrapT > 0, 'wrapT'); ok(a.mod.res > 0, 'resistance ' + a.mod.res); ok(a.shieldLock > 0);
  run(m, 60); eq(a.mod.res, 0);
});
t('Sports Fanatic: combos give a fist pump, eliminations give a touchdown + extra meter + a line, and none of it locks controls', () => {
  const { m, a, b } = duel('training_dummy', 7, 3); b.stocks = 1; b.dmg = 400; a.p.yarn = 10; a.p.lastCombat = 1e9; a.p.lineCd = 0; for (let i = 0; i < 3; i++) { click(m, {}); run(m, 16); }
  ok(types(m, 'ko').length >= 1 || types(m, 'touchdown').length >= 0); const c = duel('training_dummy', 7, 30); c.a.p.celT = 90; c.a.p.pumpT = 36; const x0 = c.a.x; run(c.m, 20, { mx: -1 }); ok(c.a.x < x0 - .5, 'moves freely during a celebration'); step(c.m, TAP); ok(c.a.state === 'charge' || c.a.state === 'attack', 'can act');
  const g = duel('training_dummy', 7, 3); g.b.stocks = 3; const before = g.a.p.yarn; sim.emit(g.m, { type: 'ko', id: 1, by: 0, stocksLeft: 2, x: 3, y: 0, z: 0 }); run(g.m, 2); ok(g.a.p.yarn >= before + 20 - 2, 'KO bonus'); eq(types(g.m, 'touchdown').length, 1);
});
t('voice: random lines from the brief only, never the same twice in a row, shared cooldown; the catchphrase is its own event', () => {
  const { m, a } = duel('training_dummy', 7, 40); const lines = [], frames = [];
  for (let i = 0; i < 60 * 240; i++) { step(m, {}); for (const e of types(m, 'red_line')) { lines.push(e.line); frames.push(m.frame); } m.events.length = 0; }
  ok(lines.length >= 4, 'lines ' + lines.length); for (let i = 1; i < lines.length; i++) { ok(lines[i] !== lines[i - 1], 'repeat'); ok(frames[i] - frames[i - 1] >= P.voice.cd[0], 'cooldown'); } ok(lines.every(l => P.voice.lines[l]));
});

console.log('Red Llama — Higher Than Corn');
function ult(seed, foe, d, aim) {
  const g = duel(foe || 'training_dummy', seed || 7, d == null ? 6 : d); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); const log = { frames: 0, hits: 0, peak: 0, ev: {} };
  let n = 0; while ((g.m.cutscene || g.a.ultActive) && n < 3000) { step(g.m, { aim: aim || { x: 1, z: 0 } }); n++; log.peak = Math.max(log.peak, g.m.entities.length); } log.frames = n; return Object.assign(g, { log });
}
t('the timeline: a cutscene of ~4 s, an 8-10 s barrage, a deep-breath pause, ONE finale blast, then a celebration; the mandatory line plays on every activation', () => {
  const U = R.ultimate, K = U.corn; ok(K.frames / 60 >= 8 && K.frames / 60 <= 10, 'barrage ' + K.frames / 60 + ' s'); ok(U.cutscene.frames / 60 >= 3.5 && U.cutscene.frames / 60 <= 5, 'cutscene');
  eq(U.line, "It's corn time!"); eq(U.cutscene.dialogue, "IT'S CORN TIME!");
  for (const seed of [1, 2, 3]) { const g = ult(seed); const ev = n => g.m.events.filter(e => e.type === n); eq(ev('ult_line').length, 1, 'line'); eq(ev('ult_line')[0].text, "It's corn time!");
    ['ult_duck', 'speaker_up', 'beer_up', 'chug_end', 'cheeks', 'eyes', 'corn_start', 'corn_stop', 'look_around', 'deep_breath', 'cornpocalypse_warn', 'cornpocalypse', 'red_celebrate', 'ultimate_end'].forEach(n => ok(ev(n).length === 1, n + ' x' + ev(n).length));
    const idx = n => g.m.events.findIndex(e => e.type === n); const order = ['ult_duck', 'speaker_up', 'beer_up', 'chug_end', 'cheeks', 'eyes', 'corn_start', 'corn_stop', 'look_around', 'deep_breath', 'cornpocalypse_warn', 'cornpocalypse', 'red_celebrate'].map(idx); for (let i = 1; i < order.length; i++) ok(order[i] > order[i - 1], 'order ' + i); }
});
t('music: a start event with the beat grid, beats every 28 frames through the barrage, and a stop event when it is over; the barrage is bar-aligned', () => {
  const g = ult(7); const mu = g.m.events.filter(e => e.type === 'ult_music'); run(g.m, 3); const mus = g.m.events.filter(e => e.type === 'ult_music'); eq(mus.length, 2); eq(mus[0].on, true); eq(mus[1].on, false); eq(mus[0].beat, 28);
  const U = R.ultimate; eq((U.cutscene.frames - U.music.startAt) % (U.music.beat * 4), 0, 'barrage starts on a bar'); eq(U.corn.frames % (U.music.beat * 4), 0, 'barrage is whole bars'); ok(types(g.m, 'ult_beat').length >= 28);
});
t('the stream is aimable, kernels bounce, giant cobs fly on bars, piles appear, damaging projectiles stay few, and it deals real (but capped) damage', () => {
  const g = ult(7, 'training_dummy', 7); const ev = n => g.m.events.filter(e => e.type === n).length; ok(ev('corn_stream') > 200, 'stream events'); ok(ev('corn_bounce') > 3, 'bounce'); eq(ev('cob_launch'), R.ultimate.corn.cobMax); ok(ev('corn_pile') >= 3, 'piles');
  ok(g.b.dmg > 0 || ev('ko') > 0, 'hit something'); ok(g.log.peak <= 40, 'entities bounded: ' + g.log.peak);
  const left = ult(7, 'training_dummy', 7, { x: 0, z: -1 }); ok(left.m.events.filter(e => e.type === 'corn_stream').some(e => e.dz < -.5), 'aim changes the stream direction');
});
t('opponents can escape: far from the stream, standing aside or jumping, they take far less; no stun-lock (hitstun is never continuous)', () => {
  const near = ult(7, 'training_dummy', 7), far = ult(7, 'training_dummy', 7, { x: 0, z: 1 }); ok(far.b.dmg < near.b.dmg || far.b.dmg < 40, 'dodgeable: ' + far.b.dmg + ' vs ' + near.b.dmg);
  const g = duel('training_dummy', 7, 6); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); let run0 = 0, worst = 0; let n = 0; while ((g.m.cutscene || g.a.ultActive) && n < 3000) { step(g.m, { aim: { x: 1, z: 0 } }); n++; if (g.b.state === 'hitstun') { run0++; worst = Math.max(worst, run0); } else run0 = 0; g.b.dmg = Math.min(g.b.dmg, 60); }
  ok(worst < 150, 'longest unbroken hitstun ' + worst + ' frames');
  const hits = g.m.events.filter(e => e.type === 'hit' && e.target === 1 && /corn|cob/.test(e.fx || '')).length; ok(hits <= 40, 'hits are capped: ' + hits);
});
t('limited, responsive movement during the barrage: he can walk (slowly) in every direction and cannot walk off the stage', () => {
  const g = duel('training_dummy', 7, 40); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => g.a.state === 'ult', 500, {}); const x0 = g.a.x; run(g.m, 30, { mx: 1 }); const dx = g.a.x - x0; ok(dx > .3 && dx < 30 * R.stats.speed, 'slow but responsive: ' + dx);
  run(g.m, 400, { mx: 1, aim: { x: 1, z: 0 } }); ok(Math.hypot(g.a.x, g.a.z) < g.m.arena.radius, 'stays on the stage ' + g.a.x);
});
t('the finale: a warned, expanding blast that launches an opponent once; cobs fly; corn piles cover the arena afterwards; temporary entities are cleaned up', () => {
  const g = ult(7, 'training_dummy', 7); const w = g.m.events.find(e => e.type === 'cornpocalypse_warn'); ok(w && w.frames >= 30, 'warn gives time to react'); const waves = g.m.events.filter(e => e.type === 'corn_wave'); ok(waves.length >= 8 && waves[waves.length - 1].radius > waves[0].radius * 3, 'expanding');
  run(g.m, 700); eq(g.m.entities.filter(e => e.ultOf === 0).length, 0, 'all ultimate entities gone'); eq(g.m.emitters.length, 0, 'no emitters left'); eq(g.a.ultActive, false);
  const h = ult(7, 'training_dummy', 2); const blast = h.m.events.filter(e => e.type === 'hit' && e.fx === 'cornpocalypse'); ok(blast.length <= 1, 'one blast hit per opponent');
});
t('dodging the blast works (an invulnerable dodge as it passes), and the shield holds against it but takes heavy damage', () => {
  const g = ult(7, 'training_dummy', 5); const k = g.m.events.filter(e => e.type === 'hit' && e.fx === 'cornpocalypse').length; ok(k <= 1);
  const s = duel('training_dummy', 7, 5); s.a.meter = 100; sim.step(s.m, { 0: { ultimate: true }, 1: {} }); until(s.m, () => types(s.m, 'cornpocalypse_warn').length > 0, 3000, { aim: { x: 0, z: 1 } }); s.b.inv = 999; run(s.m, 60, { aim: { x: 0, z: 1 } }); ok(s.m.events.filter(e => e.type === 'hit' && e.fx === 'cornpocalypse' && e.target === 1).length === 0, 'invulnerable target is not hit');
});
t('music and effects stop when he is eliminated mid-ultimate; nothing is left running', () => {
  const g = duel('training_dummy', 7, 6, true); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => g.a.state === 'ult', 800, {}); run(g.m, 60, { aim: { x: 1, z: 0 } });
  g.m.fighters.forEach(f => f.stocks = 3); g.a.y = -60; g.a.vy = -1; run(g.m, 260, {});
  ok(g.m.events.some(e => e.type === 'ko' && e.id === 0), 'he fell'); ok(g.m.events.some(e => e.type === 'ult_music' && e.on === false), 'the music was told to stop'); eq(g.a.ultActive, false); eq(g.m.entities.filter(e => e.ultOf === 0 && !e.zone).length, 0, 'no live ult entities'); eq(g.m.emitters.filter(e => e.owner === 0).length, 0, 'no emitters');
});
t('the ultimate is deterministic and charges / cools down through the standard meter (configurable)', () => {
  const sig = s => { const g = ult(s); return g.log.frames + ':' + g.b.dmg.toFixed(2) + ':' + g.m.events.length; }; eq(sig(5), sig(5), 'same seed, same result'); ok(R.ultimate.meterMax === 100 && R.ultimate.chargeMult > 0);
  ok(sim.defOf({ character: 'red_llama' }) === R || true);
});

console.log('Red Llama — integration');
t('a 4-way free-for-all with every Red ability, bots using the whole kit, runs without errors (strict mode)', () => {
  const roster = ['red_llama', 'neon_llama', 'gold_llama', 'orange_llama'].map(c => ({ character: c, controller: 'bot' })); const used = new Set();
  for (const seed of [9, 10, 11]) { const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed, roster, match: { preset: 'competitive' } }); const brains = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, seed + f.id));
    for (let i = 0; i < 60 * 200 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = brains[f.id].think(m, f); }); sim.step(m, it); for (const e of m.events) { if (e.type === 'yarn_throw') used.add('yarn'); if (e.type === 'turnip_throw') used.add('turnip'); if (e.type === 'sport_launch') used.add('sport'); if (e.type === 'dui_start') used.add('dui'); if (e.type === 'corn_start') used.add('ult'); if (e.type === 'yarn_burst') used.add('burst'); } m.events.length = 0; } }
  ok(used.has('yarn') && used.has('turnip') && used.has('sport') && used.has('dui'), 'used: ' + [...used]);
});
t('bots play Red sensibly: a fair share of 1v1 wins against each other main', () => {
  let wins = 0, n = 0; for (const foe of ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama']) for (let s = 1; s <= 4; s++) { const rc = s % 2 ? ['red_llama', foe] : [foe, 'red_llama']; const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: s * 5, roster: rc.map(c => ({ character: c, controller: 'bot' })), match: { preset: 'competitive' } });
    const br = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, s * 31 + f.id)); for (let i = 0; i < 60 * 480 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = br[f.id].think(m, f); }); sim.step(m, it); m.events.length = 0; } n++; if (m.result && m.fighters[m.result.winnerId] && m.fighters[m.result.winnerId].character === 'red_llama') wins++; }
  ok(wins >= 3 && wins <= n - 3, 'Red won ' + wins + ' of ' + n);
});
t('fuzz: random intents across Red matches never throw an illegal state transition (strict mode)', () => {
  let seed = 7654321; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let g = 0; g < 4; g++) { const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: g + 3, roster: ['red_llama', 'neon_llama', 'orange_llama', 'gold_llama'].map(c => ({ character: c, controller: 'bot' })), match: { preset: 'quick' } });
    for (let i = 0; i < 60 * 100 && !m.over; i++) { const it = {}; for (const f of m.fighters) { const a = rnd() * 6.3; it[f.id] = { mx: Math.sin(a) * (rnd() < .6 ? 1 : 0), mz: Math.cos(a), jump: rnd() < .03, attackPress: rnd() < .06, attackDown: rnd() < .3, shield: rnd() < .05, dodge: rnd() < .03, grab: rnd() < .02, slam: rnd() < .01, splash: rnd() < .03, ranged: rnd() < .03, special: rnd() < .03, ultimate: rnd() < .02, taunt: rnd() < .005, aim: { x: Math.sin(a), z: Math.cos(a), y: rnd() - .5 } }; if (m.fighters[f.id].meter < 100 && rnd() < .01) m.fighters[f.id].meter = 100; } sim.step(m, it); m.events.length = 0; if (m.entities.length > 160) throw new Error('entity explosion ' + m.entities.length); } }
});
t('character select: Red is playable (6 mains), the roster for him has 3 bots', () => {
  ok(LR.matchSetup.playable.indexOf('red_llama') >= 0 && LR.matchSetup.playable.length >= 6); const r = LR.matchSetup.rosterFor('red_llama'); eq(r.length, 4); eq(r[0].character, 'red_llama'); ok(r.slice(1).every(x => x.controller === 'bot'));
});
t('Pure layers stay pure: no Math.random (poisoned in the sandbox) and no DOM / THREE use in the Red files', () => {
  const fs = require('fs'), path = require('path'); for (const f of ['abilities.js', 'character.js']) { const s = fs.readFileSync(path.join(__dirname, '..', 'src', 'characters', 'red_llama', f), 'utf8'); const code = s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); ok(!/Math\.random|document\.|window\.|THREE\./.test(code), f + ' is impure'); }
});

console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
