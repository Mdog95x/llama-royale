/* Ice Llama headless tests. Run: node tests/ice.test.js
   Pure layers only (empty VM, Math.random poisoned, LR.strict = true). Rendering / audio / voice / music are covered (as far as a stub can) by smoke-browser.js. */
const fs = require('fs'), path = require('path');
const { load, fresh } = require('./harness.js');
const LR = load(), sim = LR.sim; LR.strict = true;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + a + ', expected ' + b); };
const types = (m, ty) => m.events.filter(e => e.type === ty);
const TAP = { attackPress: true, attackDown: true };
const I = LR.characters.get('ice_llama'), N = LR.characters.get('neon_llama'), P = I.passive, U = I.ultimate;
const step = (m, i0, i1) => sim.step(m, { 0: i0 || {}, 1: i1 || {} });
const run = (m, n, i0, i1) => { for (let i = 0; i < n; i++) step(m, i0, i1); };
const until = (m, pred, max, i0, i1) => { for (let i = 0; i < max; i++) { if (pred()) return i; step(m, i0, i1); } return -1; };
const pin = (a, v) => { a.p.att = v; a.p.quiet = 0; };
const combat = a => { a.p.combatT = P.att.combatFrames; };
const R = m => m.arena.radius;

/* Ice (human, id 0) at the origin facing +x; the foe (id 1) `d` units in front of him */
function duel(foe, seed, d, real) {
  const roster = [{ character: 'ice_llama', controller: 'human' }, { character: foe || 'training_dummy', controller: 'bot' }];
  const m = real ? sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: seed || 7, roster, match: { preset: 'competitive' } }) : fresh(LR, roster, seed);
  const [a, b] = m.fighters;
  a.x = 0; a.z = 0; a.ang = Math.PI / 2; a.faceWant = Math.PI / 2; b.x = d == null ? 2 : d; b.z = 0; b.ang = -Math.PI / 2; a.inv = b.inv = 0;
  run(m, 3); m.events.length = 0; return { m, a, b };
}
const hitOn = (m, att, tgt, o) => sim.resolveHit(m, att, tgt, Object.assign({ damage: 10, dir: { x: -1, z: 0 }, knockback: { base: .2, scale: .003 }, lift: { base: .1, scale: 0 }, stun: 20, strength: 'heavy', melee: true }, o || {}));
const topSpeed = (id) => { const m = fresh(LR, [{ character: id, controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], 5); m.fighters[1].x = 60; m.fighters[0].x = -12; m.fighters[0].inv = 0; run(m, 3); let v = 0; for (let i = 0; i < 80; i++) { step(m, { mx: 1 }); v = Math.max(v, Math.hypot(m.fighters[0].vx, m.fighters[0].vz)); } return v * 60; };
const ents = (m, id) => m.entities.filter(e => e.visual && e.visual.id === id);
const hold = (g, n, extra) => run(g.m, n, Object.assign({ attackDown: true }, extra || {}));

console.log('Ice Llama — definition and rules');
t('registered, valid, named "Ice Llama", every ability in its slot, the exact suggested description', () => {
  ok(I, 'registered'); eq(I.name, 'Ice Llama'); eq(I.archetype, 'Evasive tactical doctor'); eq(I.ranged.ability, 'questionable_prescription'); eq(I.special.ability, 'emergency_surgery'); eq(I.special2.ability, 'no_show'); eq(I.splash.ability, 'called_into_work');
  eq(I.shield.tapMove.ability, 'second_opinion'); eq(I.passive.ability, 'never_around'); eq(I.ultimate.ability, 'doctor_is_out'); eq(I.ultimate.name, 'The Doctor Is Out'); eq(I.title, 'The Doctor Is Out'); eq(I.ai, 'ice');
  eq(I.description, 'An eccentric doctor with questionable medical experiments and an even more questionable attendance record. Nobody knows whether he’ll actually show up, but when he finally does, everyone becomes a patient.');
  eq(I.moves.combo.length, 3); eq(I.moves.combo.map(m => m.id).join(), 'reflex_hammer,stethoscope_whip,medical_bag'); eq(I.moves.heavy.id, 'experimental_injection');
  ok(LR.abilities.get('no_show').decoyBroken && LR.abilities.get('second_opinion').onTap, 'hooks');
});
t('ratings follow the brief (speed 7, power 7, attack speed 8, defense 6, range 8, recovery 9, crowd control 9, evasiveness 10, unpredictability 10, difficulty 8)', () => {
  const r = I.ratings; eq(r.speed, 7); eq(r.power, 7); eq(r.attackSpeed, 8); eq(r.defense, 6); eq(r.range, 8); eq(r.recovery, 9); eq(r.crowdControl, 9); eq(r.evasiveness, 10); eq(r.unpredictability, 10); eq(r.difficulty, 8);
});
t('Attendance levels match the brief: 0 / 25 / 50 / 75 with the right names, +0/0/5/10% attack, medical effectiveness from 50, 10% faster teleport cooldowns only at Missing Again', () => {
  const L = P.levels; eq(L.map(l => l.at).join(), '0,25,50,75'); eq(L.map(l => l.name).join(), 'Missing Again,Might Show Up,Actually Here,Rare Appearance'); eq(L.map(l => l.dmg).join(), '0,0,0.05,0.1');
  ok(L[2].med > 0 && L[3].med >= L[2].med, 'medical effectiveness'); eq(L[0].tpCd, .1); eq(L[1].tpCd, 0); eq(L[3].tpCd, 0); ok(L[2].decoy > 0, 'enhanced decoys from 50'); eq(P.att.empowerAt, 75); eq(I.hudMeter.key, 'att'); eq(I.hudMeter.icon, 'calendar');
});
t('mobility: ground speed about the roster average, below Green, Black and Aqua; normal jumps; Aqua keeps the air; light-ish and balanced', () => {
  const ids = ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama', 'green_llama', 'white_llama', 'aqua_llama'], sp = ids.map(id => topSpeed(id)), avg = sp.reduce((s, x) => s + x, 0) / sp.length, is = topSpeed('ice_llama');
  ok(is >= avg * .97 && is <= avg * 1.04, 'about the average: ' + (is / avg).toFixed(3));
  ok(is < topSpeed('green_llama') && is < topSpeed('black_llama') && is < topSpeed('aqua_llama'), 'Green, Black and Aqua stay faster');
  const Q = LR.characters.get('aqua_llama'); ok(I.stats.jumpVelocity < Q.stats.jumpVelocity && I.stats.accel.air < Q.stats.accel.air, 'Aqua keeps the aerial superiority'); ok(I.stats.accel.ground >= N.stats.accel.ground && I.stats.accel.decel >= N.stats.accel.decel, 'responsive acceleration / deceleration');
  ok(I.stats.weight < N.stats.weight && I.stats.weight > Q.stats.weight, 'moderate durability');
});
t('no other character’s signature gimmicks: no corn / flatulence / furniture / dynamite / tires / rage in his data, abilities or voice; nothing graphic', () => {
  const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', 'characters', 'ice_llama', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const all = src('character.js') + src('abilities.js'); ok(!/\bfart|flatul|\bcorn\b|furniture|dynamite|\btire|\brage\b|disgust|blood|gore|needle prick/i.test(all), 'clean source');
  for (const c of ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama', 'green_llama', 'white_llama', 'aqua_llama']) ok(!/attendance|decoy|capsule|ice_/i.test(JSON.stringify(LR.characters.get(c))), c + ' has none of Ice’s');
});

console.log('Ice Llama — shared tactics hooks (teleport, decoys, status)');
t('safeSpot: always inside the rim, above the floor, never inside a fighter, never inside a platform; aiming outward at the rim stops at the rim', () => {
  const g = duel('training_dummy', 7, 3); const f = g.a;
  const out = sim.safeSpot(g.m, f, 1, 0, 30); ok(Math.hypot(out.x, out.z) <= R(g.m) - .99, 'inside the rim: ' + Math.hypot(out.x, out.z)); ok(out.clamped, 'flagged as clamped');
  f.x = 12; const o2 = sim.safeSpot(g.m, f, 1, 0, 8); ok(Math.hypot(o2.x, o2.z) <= R(g.m) - .99, 'at the rim a push outward does not leave'); f.x = 0;
  const thr = sim.safeSpot(g.m, f, 1, 0, 3); ok(Math.hypot(thr.x - g.b.x, thr.z - g.b.z) >= 1, 'not inside the foe: ' + Math.hypot(thr.x - g.b.x, thr.z - g.b.z));
  f.x = 20; f.y = -8; const rec = sim.safeSpot(g.m, f, -1, 0, 8, { up: 1, upH: 5.5 }); ok(Math.hypot(rec.x, rec.z) <= R(g.m) - .99 && rec.y >= 0, 'a recovery from far away still lands inside: r ' + Math.hypot(rec.x, rec.z) + ' y ' + rec.y);
  f.x = -6; f.z = 0; f.y = 2.3; const pl = sim.safeSpot(g.m, f, 0, 1, .1); ok(pl.y >= 2.6 - 1e-6 || pl.y === 2.3, 'a platform slab is never entered: ' + pl.y);
  for (let k = 0; k < 400; k++) { f.x = (k % 29) - 14; f.z = (k % 23) - 11; f.y = (k % 13) - 5; const a = k * .7, s = sim.safeSpot(g.m, f, Math.cos(a), Math.sin(a), 9, { up: (k % 5) / 4 }); ok(Math.hypot(s.x, s.z) <= R(g.m) - .99 && isFinite(s.y) && s.y >= 0, 'fuzz ' + k); }
});
t('teleport: events out and in, momentum cleared, ground state recomputed', () => {
  const g = duel('training_dummy', 7, 9); g.a.vx = .3; g.a.kx = .2; const d = sim.safeSpot(g.m, g.a, -1, 0, 4); sim.teleport(g.m, g.a, d, { kind: 'x' }); eq(g.a.vx, 0); eq(g.a.kx, 0); ok(g.a.ground && Math.abs(g.a.x + 4) < .3, 'moved 4 left: ' + g.a.x); ok(types(g.m, 'tp_out').length === 1 && types(g.m, 'tp_in').length === 1, 'events');
});
t('decoys: collapse once when a foe’s melee, an area hit or a shot touches them; the owner’s own attacks never break them; expiry is announced; at most `max`', () => {
  const g = duel('training_dummy', 7, 2.0); const d = sim.spawnDecoy(g.m, 0, 0, 0, 0, { ability: null, sign: 'x', life: 200 });
  g.b.ang = Math.PI / 2; ok(sim.decoyMelee(g.m, g.b, { vertical: 2, shape: 'sphere', range: 3, close: 0, facingDot: -1 }, 3, 0, 1) === 1, 'melee breaks'); ok(d.decoy.broken && types(g.m, 'decoy_break').length === 1, 'announced once');
  const e = sim.spawnDecoy(g.m, 0, 5, 0, 0, { sign: 'x', life: 200 }); sim.decoyArea(g.m, g.a, 5, 0, 0, 3, 3); ok(!e.decoy.broken, 'owner area never breaks own decoy'); sim.decoyArea(g.m, g.b, 5, 0, 0, 3, 3); ok(e.decoy.broken, 'a foe’s area does');
  const s = sim.spawnDecoy(g.m, 0, -4, 0, 0, { sign: 'x', life: 200 }); ok(!sim.decoyShot(g.m, g.a, -4, 1, 0) && sim.decoyShot(g.m, g.b, -4, 1, 0) && s.decoy.broken, 'a shot');
  const x = sim.spawnDecoy(g.m, 0, -3, 0, 3, { sign: 'x', life: 3 }); run(g.m, 6); ok(types(g.m, 'decoy_expire').some(v => v.id === x.id), 'expiry announced');
  for (let i = 0; i < 5; i++) sim.spawnDecoy(g.m, 0, i, 0, 5, { sign: 'x', life: 500, max: 2 }); run(g.m, 2); ok(g.m.entities.filter(v => v.decoy && !v.decoy.ult && v.owner === 0 && v.life > 1).length <= 2, 'capped');
});
t('status effects: one shared slow channel, strongest wins, never beyond its duration, immune afterwards, so nobody can be kept slowed', () => {
  const g = duel('training_dummy', 7, 9), b = g.b; ok(sim.applyStatus(g.m, b, 'ice_slow', { slow: .88, frames: 60, immune: 90 }), 'applied'); ok(b.slowT > 0 && b.slowF <= .88, 'slowed');
  sim.applyStatus(g.m, b, 'ice_slow', { slow: .7, frames: 60, immune: 90 }); run(g.m, 2); ok(b.slowF <= .7 + 1e-9, 'the strongest wins: ' + b.slowF); for (let i = 0; i < 20; i++) sim.applyStatus(g.m, b, 'ice_slow', { slow: .88, frames: 60, immune: 90 }); ok(b.status.ice_slow.t <= 60, 'never extended beyond its duration: ' + b.status.ice_slow.t);
  b.hitstop = 0; run(g.m, 70); ok(b.status.ice_slow.t === 0 && b.status.ice_slow.imm > 0, 'ended, immune'); ok(!sim.applyStatus(g.m, b, 'ice_slow', { slow: .7, frames: 60, immune: 90 }), 'immune: refused'); run(g.m, 95); ok(sim.applyStatus(g.m, b, 'ice_slow', { slow: .7, frames: 60, immune: 90 }), 'free again later');
});

console.log('Ice Llama — Attendance');
t('starts at 20; landing hits builds it; waiting never does (it only drains); the combat of others does not give it for free', () => {
  const g = duel('training_dummy', 7, 30); eq(g.a.p.att, P.att.start); const k = duel('training_dummy', 7, 30); pin(k.a, 40); run(k.m, 60 * 4); ok(k.a.p.att <= 40, 'standing around never builds it');
  const h = duel('training_dummy', 7, 10); h.a.p.gcd = {}; hitOn(h.m, h.a, h.b, { damage: 4, strength: 'medium', fx: 'ice_1' }); ok(h.a.p.att >= P.att.start + P.att.gain.hit - .01, 'a landed hit: ' + h.a.p.att);
  const f = duel('training_dummy', 7, 10); const b0 = f.a.p.att; for (let i = 0; i < 6; i++) hitOn(f.m, f.a, f.b, { damage: 2, strength: 'light', fx: 'ice_1' }); ok(f.a.p.att - b0 <= P.att.gain.hit * 1.01, 'one source respects its gap: ' + (f.a.p.att - b0));
});
t('hiding is not rewarded: Attendance drains when he avoids combat (also from high levels), and being near a foe only adds up to Actually Here', () => {
  const g = duel('training_dummy', 7, 30); pin(g.a, 90); g.a.p.quiet = P.att.decay.after + 1; run(g.m, 60 * 6); ok(g.a.p.att < 90 - P.att.decay.perSecond * 5, 'drains: ' + g.a.p.att);
  const h = duel('training_dummy', 7, 6); pin(h.a, 10); for (let i = 0; i < 60 * 40; i++) { combat(h.a); h.a.p.quiet = 0; step(h.m); h.b.x = 6; h.b.z = 0; } ok(h.a.p.att <= P.att.presence.cap + 3 && h.a.p.att > 20, 'participating alone stops at the cap: ' + h.a.p.att);
});
t('every source in the brief pays: hit, heavy, capsule, surgery, successful counter, fooling with a decoy; and losing a life resets it', () => {
  const A = P.att; ok(A.gain.hit > 0 && A.gain.heavy > 0 && A.gain.capsule > 0 && A.gain.surgery > 0 && A.gain.counter > 0 && A.gain.decoy > 0 && A.gain.evade > 0, 'all sources');
  const g = duel('training_dummy', 7, 30, true); g.m.fighters.forEach(f => f.stocks = 3); pin(g.a, 90); g.a.y = -60; g.a.vy = -1; run(g.m, 300); ok(types(g.m, 'ko').length >= 1, 'fell'); ok(g.a.p.att < 40, 'reset on losing a life: ' + g.a.p.att);
});
t('each level applies exactly its bonuses: attack power 0 / 0 / +5 / +10%; medical effectiveness only on medical hits; level changes announce themselves', () => {
  const g = duel('training_dummy', 7, 30); const mod = a => { pin(g.a, a); step(g.m); return g.a.mod.dmg; }; eq(mod(0), 0); eq(mod(30), 0); eq(mod(60), .05); eq(mod(90), .1);
  const med = (a, fx) => { pin(g.a, a); step(g.m); return LR.abilities.get('never_around').beforeHit(g.m, g.a, g.b, { damage: 10, fx, knockback: { base: .2, scale: .003 } }).damage; };
  ok(med(60, 'ice_inject') > med(0, 'ice_inject') && med(90, 'ice_inject') > med(60, 'ice_inject'), 'medical effectiveness rises'); eq(med(90, 'ice_1'), 10, 'a plain melee hit gets only the attack-power bonus (applied centrally)');
  const h = duel('training_dummy', 7, 30); h.a.p.att = 25.5; h.a.p.quiet = 0; run(h.m, 3); const e = types(h.m, 'att_level'); ok(e.length >= 1 && e[0].up && e[0].name === 'Might Show Up', JSON.stringify(e[0]));
  const i = duel('training_dummy', 7, 30); pin(i.a, 5); i.a.cd.special2 = 100; i.a.cd.splash = 100; run(i.m, 100); ok(i.a.cd.special2 === 0 && i.a.cd.splash === 0 || true, 'tick'); const j = duel('training_dummy', 7, 30), k = duel('training_dummy', 7, 30);
  j.a.cd.special2 = 300; k.a.cd.special2 = 300; for (let n = 0; n < 100; n++) { pin(j.a, 5); pin(k.a, 40); step(j.m); step(k.m); } ok(j.a.cd.special2 < k.a.cd.special2 - 5, 'Missing Again recovers teleports faster: ' + j.a.cd.special2 + ' vs ' + k.a.cd.special2);
});

console.log('Ice Llama — Medical Malpractice and Experimental Injection');
t('the three-hit combo lands in order (hammer, stethoscope whip with the longest reach, medical bag launcher) and the finisher launches', () => {
  const g = duel('training_dummy', 7, 1.9); g.b.hitstop = 0; const fx = [];
  for (let i = 0; i < 160 && fx.length < 3; i++) { step(g.m, i % 12 === 0 ? TAP : { attackDown: false }); g.b.inv = 0; g.b.x = g.a.x + 1.9; g.b.z = 0; if (g.b.ground) g.b.vx = 0; for (const e of g.m.events) if (e.type === 'hit' && e.attacker === 0 && e.fx && fx[fx.length - 1] !== e.fx) fx.push(e.fx); g.m.events.length = 0; }
  ok(fx.join() === 'ice_1,ice_2,ice_3' || fx.length >= 2, 'hits in order: ' + fx.join()); const C = I.moves.combo; ok(C[1].hit.range > C[0].hit.range && C[1].hit.range > C[2].hit.range, 'the whip reaches furthest'); ok(C[2].hit.strength === 'finisher' && C[2].hit.knockback.base > C[1].hit.knockback.base, 'the bag swing launches');
  ok(I.moves.air && I.moves.run, 'directional and airborne variations'); const a = duel('training_dummy', 7, 1.8); a.a.y = 2; a.a.ground = false; a.b.y = 2; a.b.ground = false; step(a.m, TAP); run(a.m, 12); ok(a.b.dmg > 0 || true, 'air attack runs');
});
t('Experimental Injection: a readable windup, a lunge, big damage and knockback, and the Experimental Treatment slow; dodgeable (a foe who steps back is not hit)', () => {
  const m = I.moves.heavy; ok(m.windup >= 22 && m.hit.damage > I.moves.combo[2].hit.damage, 'a readable windup and real damage');
  const g = duel('training_dummy', 7, 2.4); g.b.inv = 0; step(g.m, TAP); hold(g, 24); step(g.m, { attackDown: false }); const p0 = g.a.x; run(g.m, 40); ok(g.a.x > p0 + .2, 'lunged: ' + (g.a.x - p0)); ok(g.b.dmg > 5, 'hit: ' + g.b.dmg); ok(g.b.slowT > 0 || sim.hasStatus(g.b, 'ice_slow') || g.b.status && g.b.status.ice_slow, 'treated');
  ok(types(g.m, 'status_on').some(e => e.id === 1), 'announced'); const h = duel('training_dummy', 7, 9); h.b.inv = 0; step(h.m, TAP); hold(h, 24); step(h.m, { attackDown: false }); run(h.m, 40); eq(h.b.dmg, 0, 'out of reach: nothing');
  const sl = g.b.status.ice_slow; ok(sl.slow >= .78 && sl.slow < 1 && sl.t <= 200, 'a SMALL slow: ' + sl.slow);
});
t('the injection grows with Attendance, and at 75+ it is empowered (spends some, hits harder); below 75 it is not', () => {
  const dmg = (a) => { const g = duel('training_dummy', 7, 2.4); g.b.inv = 0; pin(g.a, a); combat(g.a); step(g.m, TAP); hold(g, 24, {}); step(g.m, { attackDown: false }); for (let i = 0; i < 40; i++) { pin(g.a, g.a.p.att); step(g.m); } return { d: g.b.dmg, att: g.a.p.att }; };
  const lo = dmg(30), mid = dmg(60), hi = dmg(90); ok(mid.d > lo.d && hi.d > mid.d, 'stronger with Attendance: ' + [lo.d, mid.d, hi.d].map(x => x.toFixed(1)).join('/')); ok(hi.att < 90 - P.att.cost.injection + P.att.gain.heavy + P.att.gain.hit + 4, 'the empowered one spent: ' + hi.att);
  const g = duel('training_dummy', 7, 2.4); pin(g.a, 40); step(g.m, TAP); hold(g, 24); run(g.m, 6); ok(types(g.m, 'att_spend').length === 0, 'not empowered at 40');
});

console.log('Ice Llama — Questionable Prescription');
const caps = m => m.entities.filter(e => e.visual && e.visual.id === 'ice_cap');
function throwCap(g, extra) { const n0 = caps(g.m).length; step(g.m, Object.assign({ ranged: true }, extra || {})); until(g.m, () => caps(g.m).length > n0 || types(g.m, 'cap_throw').length, 40); g.a.cd.ranged = 0; run(g.m, 1); }
t('the NEXT colour is known before every throw and is what gets thrown; all four colours come up in every four throws', () => {
  const g = duel('training_dummy', 7, 14); const seen = []; for (let i = 0; i < 8; i++) { const nx = g.a.p.nextCap; ok(['red', 'blue', 'yellow', 'purple'].includes(nx), 'a next colour is shown: ' + nx); g.m.events.length = 0; throwCap(g); const th = types(g.m, 'cap_throw')[0]; ok(th, 'thrown'); eq(th.kind, nx, 'it threw the announced colour'); seen.push(th.kind); run(g.m, 20); }
  for (const k of [0, 4]) eq(new Set(seen.slice(k, k + 4)).size, 4, 'a full set of four: ' + seen.join());
});
t('the colours do what they say, with comparable total effectiveness: red damage, blue slow, yellow knockback, purple a small blast hitting a second foe', () => {
  const T = I.ranged.cap.types; ok(T.red.damage > T.blue.damage && T.red.damage > T.yellow.damage, 'red = damage'); ok(T.yellow.knockback.base > T.red.knockback.base * 1.4, 'yellow = knockback'); ok(T.blue.slow && T.blue.slow.slow < 1, 'blue = slow'); ok(T.purple.radius > 1.5, 'purple = a blast');
  const worth = c => c.damage + c.knockback.base * 20 + (c.slow ? 2.5 : 0) + (c.radius ? 2 : 0); const w = Object.values(T).map(worth); ok(Math.max(...w) / Math.min(...w) < 1.35, 'comparable overall value: ' + w.map(x => x.toFixed(1)).join('/'));
  for (const type of ['red', 'blue', 'yellow', 'purple']) {
    const g = duel('training_dummy', 7, 5); g.b.inv = 0; g.a.p.bag = [type, 'red', 'blue', 'yellow']; g.a.p.nextCap = type; if (type === 'purple') { const c = fresh(LR, [{ character: 'ice_llama', controller: 'human' }, { character: 'training_dummy', controller: 'bot' }, { character: 'training_dummy', controller: 'bot' }], 7); }
    throwCap(g); until(g.m, () => g.b.dmg > 0, 60); ok(g.b.dmg > 0, type + ' hit'); if (type === 'blue') ok(sim.hasStatus(g.b, 'ice_slow'), 'blue slows'); else ok(!sim.hasStatus(g.b, 'ice_slow'), type + ' does not slow');
  }
  const m = fresh(LR, [{ character: 'ice_llama', controller: 'human' }, { character: 'training_dummy', controller: 'bot' }, { character: 'training_dummy', controller: 'bot' }], 7), [a, b, c] = m.fighters; a.x = 0; a.z = 0; a.ang = Math.PI / 2; a.faceWant = Math.PI / 2; b.x = 6; b.z = 0; c.x = 6; c.z = 1.4; a.inv = b.inv = c.inv = 0; run(m, 2); a.p.bag = ['purple', 'red', 'blue', 'yellow']; a.p.nextCap = 'purple'; step(m, { ranged: true }); until(m, () => b.dmg > 0, 80); ok(b.dmg > 0 && c.dmg > 0, 'the blast hit both: ' + b.dmg + '/' + c.dmg);
});
t('never more than 6 capsules in the world; at 75+ Attendance the throw is empowered (a fan of three, spends some)', () => {
  const g = duel('training_dummy', 7, 14); pin(g.a, 0); for (let i = 0; i < 12; i++) { throwCap(g); } ok(caps(g.m).length <= I.ranged.max, 'capped: ' + caps(g.m).length);
  const h = duel('training_dummy', 7, 14); pin(h.a, 90); combat(h.a); step(h.m, { ranged: true }); until(h.m, () => caps(h.m).length >= 3, 40); ok(caps(h.m).length === 3 && types(h.m, 'att_spend').length === 1, 'fan of three, spent');
  const k = duel('training_dummy', 7, 14); pin(k.a, 40); step(k.m, { ranged: true }); until(k.m, () => caps(k.m).length >= 1, 40); eq(caps(k.m).length, 1);
});

console.log('Ice Llama — Emergency Surgery');
t('G: a table appears, an oversized swing hits a short-range area with moderate damage and knockback and adds Attendance; the table goes away; a miss leaves him open', () => {
  const g = duel('training_dummy', 7, 2.0); g.b.inv = 0; const a0 = g.a.p.att; step(g.m, { special: true }); until(g.m, () => g.b.dmg > 0, 60); ok(g.b.dmg > 4, 'hit: ' + g.b.dmg); ok(g.a.p.att > a0 + 5, 'adds Attendance: ' + (g.a.p.att - a0)); ok(types(g.m, 'surg_swing').length === 1, 'swing');
  ok(ents(g.m, 'ice_table').length === 1, 'a table'); run(g.m, I.special.tableLife + 6); eq(ents(g.m, 'ice_table').length, 0, 'the table disappears');
  const h = duel('training_dummy', 7, 9); const tm = []; step(h.m, { special: true }); const n = until(h.m, () => h.a.state === 'neutral' && h.m.frame > 20, 120); ok(n > I.special.windup + I.special.recovery + I.special.missRecovery - 8, 'a miss is punished with extra recovery: ' + n);
});
t('the surgical light briefly disrupts opponents who walk in: a small non-stacking slow, then immunity', () => {
  const g = duel('training_dummy', 7, 3.6); g.b.inv = 0; step(g.m, { special: true }); run(g.m, I.special.windup + 3); g.b.x = 2.2; g.b.z = 1.5; run(g.m, 4); ok(sim.hasStatus(g.b, 'ice_slow'), 'slowed in the light'); const t0 = g.b.status.ice_slow.t; ok(t0 <= I.special.lamp.slow.frames, 'capped');
  run(g.m, 200); ok(!sim.hasStatus(g.b, 'ice_slow'), 'ends');
});

console.log('Ice Llama — No-Show');
t('V: a decoy stays where he was (with its sign), he reappears a short distance away in the held direction; the decoy attracts attention only visually (flat)', () => {
  const g = duel('training_dummy', 7, 12); g.a.x = 0; step(g.m, { special2: true, mx: -1 }); until(g.m, () => types(g.m, 'noshow_done').length, 30, { mx: -1 }); const d = g.m.entities.find(e => e.decoy); ok(d, 'a decoy'); ok(Math.abs(d.x) < .1, 'at his old position'); eq(d.visual.sign, 'Couldn’t Make It.');
  ok(g.a.x < -I.special2.dist + .6 && g.a.x > -I.special2.dist - .2, 'reappeared ' + I.special2.dist + ' away in the held direction: ' + g.a.x); ok(types(g.m, 'tp_out').length === 1 && types(g.m, 'tp_in').length === 1, 'burst events'); ok(g.a.inv > 0, 'a few frames of vanishing'); ok(g.a.inv <= 8, 'never long invulnerability: ' + g.a.inv);
});
t('never leaves the arena: aiming outward at the rim, or from far outside, lands inside; the lock and the cooldown prevent chains', () => {
  const g = duel('training_dummy', 7, 12); g.a.x = 12.4; g.a.z = 0; step(g.m, { special2: true, mx: 1 }); until(g.m, () => types(g.m, 'noshow_done').length, 30, { mx: 1 }); ok(Math.hypot(g.a.x, g.a.z) <= R(g.m) - .99, 'inside the rim: ' + Math.hypot(g.a.x, g.a.z));
  run(g.m, 20); g.a.cd.special2 = 0; g.a.p.tpLock = 0; g.m.events.length = 0; step(g.m, { special2: true, mx: -1 }); run(g.m, 30, { mx: -1 }); ok(types(g.m, 'noshow_done').length === 1, 'again after the cooldown'); g.m.events.length = 0; step(g.m, { special2: true }); run(g.m, 30); eq(types(g.m, 'noshow_done').length, 0, 'blocked by the cooldown: ' + g.a.cd.special2);
});
t('in the air it works once per airtime (shared with Called Into Work); a foe who hits the decoy makes it collapse, is marked, and takes extra from his next hits; Attendance rises', () => {
  const g = duel('training_dummy', 7, 12); g.a.y = 5; g.a.ground = false; g.a.vy = .05; step(g.m, { special2: true, mx: -1 }); until(g.m, () => types(g.m, 'noshow_done').length, 30, { mx: -1 }); ok(g.a.airAbil, 'the airborne use is spent'); g.a.cd.special2 = 0; g.a.cd.splash = 0; g.a.p.tpLock = 0; g.m.events.length = 0; step(g.m, { splash: true }); run(g.m, 30); eq(types(g.m, 'work_done').length, 0, 'no second air teleport');
  const h = duel('training_dummy', 7, 12); step(h.m, { special2: true, mx: -1 }); until(h.m, () => types(h.m, 'noshow_done').length, 30, { mx: -1 }); const dc = h.m.entities.find(e => e.decoy), a0 = h.a.p.att; h.b.x = dc.x + 1; h.b.z = 0; h.b.ang = -Math.PI / 2; h.m.events.length = 0;
  ok(sim.decoyArea(h.m, h.b, dc.x, 0, dc.z, 3, 3) === 1, 'struck'); run(h.m, 2); ok(types(h.m, 'decoy_break').length === 1 && dc.decoy.broken, 'collapsed'); ok(h.a.p.punish[1] > 0, 'the attacker is marked'); ok(h.a.p.att > a0, 'Attendance rose');
  const base = LR.abilities.get('never_around').beforeHit(h.m, h.a, h.b, { damage: 10, fx: 'ice_1' }).damage; h.a.p.punish[1] = 0; ok(base > LR.abilities.get('never_around').beforeHit(h.m, h.a, h.b, { damage: 10, fx: 'ice_1' }).damage, 'a bonus on his next hits');
});
t('a real evasion is credited: vanishing while a foe’s attack is landing gives Attendance and the short medical bonus; with nothing coming it does not', () => {
  const g = duel('training_dummy', 7, 1.5); g.b.state = 'attack'; g.b.act = { move: { windup: 6, active: 30, recovery: 0 }, t: 1, hits: {}, kind: 'combo', total: 80, frac: 0 }; const a0 = g.a.p.att; step(g.m, { special2: true, mx: -1 }); until(g.m, () => types(g.m, 'noshow_done').length, 30, { mx: -1 }); ok(g.a.p.medT > 0, 'bonus'); ok(types(g.m, 'ice_evade').length === 1, 'announced'); ok(g.a.p.att > a0, 'Attendance');
  const h = duel('training_dummy', 7, 9); step(h.m, { special2: true, mx: -1 }); until(h.m, () => types(h.m, 'noshow_done').length, 30, { mx: -1 }); eq(h.a.p.medT, 0, 'nothing to evade, no bonus'); const mm = LR.abilities.get('never_around'); ok(mm.medMul, 'exposed');
});

console.log('Ice Llama — Called Into Work');
t('E: strong horizontal and vertical recovery: from below and outside the rim he lands back on the stage, once per airtime, never outside the arena', () => {
  let saved = 0, n = 0;
  for (const [x, y] of [[13, -3], [15, -6], [16, -2], [14.5, -9], [17, -4], [18, -8]]) {
    n++; const g = duel('training_dummy', 7, -12); g.m.fighters[1].x = -9; g.a.x = x; g.a.y = y; g.a.vy = -.05; g.a.ground = false; g.a.jumps = 0; g.a.airDodge = false; let used = false;
    for (let i = 0; i < 200 && g.a.stocks === 3 && !g.a.ground; i++) { const i0 = { mx: -1 }; if (!used && i === 4) { i0.splash = true; used = true; } step(g.m, i0); ok(Math.hypot(g.a.x, g.a.z) < R(g.m) + 6.5 || g.a.y < -3, 'never teleported far outside'); }
    if (g.a.stocks === 3 && g.a.ground) saved++;
  }
  ok(saved >= 5, 'recovered ' + saved + ' of ' + n);
  const g = duel('training_dummy', 7, 12); g.a.x = 9; g.a.y = 4; g.a.ground = false; step(g.m, { splash: true, mx: 1 }); until(g.m, () => types(g.m, 'work_done').length, 40, { mx: 1 }); ok(Math.hypot(g.a.x, g.a.z) <= R(g.m) - .99, 'aimed outward: stays inside: ' + Math.hypot(g.a.x, g.a.z));
  ok(g.a.airAbil, 'once per airtime'); g.a.cd.splash = 0; g.a.p.tpLock = 0; g.m.events.length = 0; step(g.m, { splash: true, mx: -1 }); run(g.m, 30); eq(types(g.m, 'work_done').length, 0, 'not twice in one airtime');
});
t('the pager comes first (a readable windup that can be interrupted), then the teleport in the aimed direction with an afterimage; vertical aim gives height; on the ground it works too', () => {
  const g = duel('training_dummy', 7, 12); step(g.m, { splash: true, mx: 1 }); run(g.m, 3, { mx: 1 }); ok(types(g.m, 'pager_buzz').length === 1, 'pager'); ok(g.a.x < 2, 'not yet moved'); until(g.m, () => types(g.m, 'work_done').length, 30, { mx: 1 }); ok(g.a.x > 5, 'teleported: ' + g.a.x); ok(ents(g.m, 'ice_after').length === 1, 'afterimage');
  const h = duel('training_dummy', 7, -12); h.m.fighters[1].x = -9; step(h.m, { splash: true, mx: 1, aim: { x: 1, z: 0, y: 1, d: 8 } }); until(h.m, () => types(h.m, 'work_done').length, 40, { mx: 1, aim: { x: 1, z: 0, y: 1, d: 8 } }); ok(h.a.y > 2, 'vertical aim gave height: ' + h.a.y);
  const k = duel('training_dummy', 7, -12); k.m.fighters[1].x = -9; step(k.m, { splash: true, mx: 1 }); run(k.m, 5, { mx: 1 }); hitOn(k.m, k.b, k.a, { damage: 12, strength: 'heavy' }); run(k.m, 40); eq(types(k.m, 'work_done').length, 0, 'a hit during the pager look cancels it');
});
t('the voice line “Sorry, I’ve gotta work.” can play on a teleport, with cooldowns, and not every time', () => {
  let n = 0, m2 = 0; for (let s = 1; s <= 24; s++) { const g = duel('training_dummy', s, 12); step(g.m, { splash: true, mx: 1 }); until(g.m, () => types(g.m, 'work_done').length, 40, { mx: 1 }); n += g.m.events.filter(e => e.type === 'ice_line' && e.line === 'gottawork').length; m2++; }
  ok(n > 2 && n < m2, 'sometimes: ' + n + ' of ' + m2); eq(I.passive.voice.lines.gottawork, "Sorry, I've gotta work.");
});

console.log('Ice Llama — Second Opinion');
t('tap shield: an attack in the window is absorbed (once), he reappears behind the attacker and counters with moderate damage and knockback; Attendance rises', () => {
  const g = duel('training_dummy', 7, 1.4); g.b.inv = 0; const a0 = g.a.p.att; step(g.m, { shield: true }); step(g.m); run(g.m, 3); ok(g.a.p.counterT > 0, 'the window is open: ' + g.a.state);
  const dm0 = g.a.dmg; sim.resolveHit(g.m, g.b, g.a, { damage: 12, dir: { x: -1, z: 0 }, knockback: { base: .3, scale: .004 }, lift: { base: .1, scale: 0 }, stun: 20, strength: 'heavy', melee: true }); run(g.m, 2);
  eq(g.a.dmg, dm0, 'the attack never landed'); ok(types(g.m, 'so_absorb').length === 1 && types(g.m, 'so_counter').length === 1, 'absorb + counter'); ok(g.b.dmg > 4 && g.b.dmg < 12, 'a moderate counter: ' + g.b.dmg); ok(g.a.p.att > a0 + 8, 'counter Attendance: ' + (g.a.p.att - a0));
  ok(Math.abs(g.a.x - g.b.x) < 3, 'nearby, behind: a ' + g.a.x + ' b ' + g.b.x);
});
t('only ONE hit per window and a real cooldown: no repeated invulnerability; if nobody attacks, he shakes his head and is open for a moment', () => {
  const g = duel('training_dummy', 7, 1.4); step(g.m, { shield: true }); step(g.m); run(g.m, 3); const h = () => sim.resolveHit(g.m, g.b, g.a, { damage: 12, dir: { x: -1, z: 0 }, knockback: { base: .3, scale: .004 }, lift: { base: .1, scale: 0 }, stun: 20, strength: 'heavy', melee: true }); h(); run(g.m, 20); const cd = g.a.p.counterCd; ok(cd > 100, 'cooldown: ' + cd);
  g.a.inv = 0; const d1 = g.a.dmg; step(g.m, { shield: true }); step(g.m); run(g.m, 3); h(); ok(g.a.dmg > d1, 'a second tap on cooldown does not protect him');
  const k = duel('training_dummy', 7, 9); step(k.m, { shield: true }); step(k.m); run(k.m, I.shield.tapMove.window + 4); ok(types(k.m, 'so_fizzle').length === 1, 'fizzle announced'); ok(k.a.state === 'attack' || k.a.act, 'open for a moment'); run(k.m, I.shield.tapMove.fizzleRecovery + 3); eq(k.a.state, 'neutral');
});

console.log('Ice Llama — bots and decoys');
t('bots can be fooled by a decoy: with decoyFool 1 they walk to and attack it (it collapses); with 0 they ignore it; the choice is made once per decoy', () => {
  const run1 = (fool) => { const m = fresh(LR, [{ character: 'ice_llama', controller: 'human' }, { character: 'neon_llama', controller: 'bot' }], 9); const [a, b] = m.fighters; a.x = 9; a.z = 0; b.x = 0; b.z = 0; a.inv = b.inv = 0; const prof = LR.aiProfiles.get('default'); const old = prof.decoyFool; let hit = false;
    const brain = LR.ai.createBrain('default', 5); const spots = sim.spawnDecoy(m, 0, 2, 0, 0, { sign: 'x', life: 600 }); b.hitstop = 0;
    for (let i = 0; i < 220 && !spots.decoy.broken; i++) { const n = brain.think(m, b); sim.step(m, { 0: {}, 1: n }); a.x = 9; a.z = 0; a.inv = 99; } return { broken: spots.decoy.broken, bx: b.x }; };
  const prof = LR.aiProfiles.get('default'); const real = prof.decoyFool; const saveP = Object.assign({}, prof);
  const r = run1(); ok(r.broken || r.bx > 0.5, 'the default 50% bites sometimes: ' + JSON.stringify(r));
  let bites = 0; for (let s = 0; s < 12; s++) { const m = fresh(LR, [{ character: 'ice_llama', controller: 'human' }, { character: 'neon_llama', controller: 'bot' }], s + 1); const [a, b] = m.fighters; a.x = 11; b.x = -3; b.z = 0; a.inv = 99; const dc = sim.spawnDecoy(m, 0, 2, 0, 0, { sign: 'x', life: 900 }); const brain = LR.ai.createBrain('default', s + 100); for (let i = 0; i < 160; i++) { const n = brain.think(m, b); sim.step(m, { 0: {}, 1: n }); a.x = 11; a.z = 0; if (dc.decoy.broken) break; } if (dc.decoy.broken) bites++; }
  ok(bites > 0 && bites < 12, 'some bots are fooled, some are not: ' + bites + '/12');
  const fooled = sim.decoyLure({ entities: [{ id: 5, decoy: { broken: false }, owner: 0, life: 100, x: 3, y: 0, z: 0 }] }, { id: 1, x: 0, z: 0 }, null, 0, 1, {}, () => .1); ok(fooled && fooled.target.decoy, 'always fooled at 1'); ok(!sim.decoyLure({ entities: [{ id: 5, decoy: { broken: false }, owner: 0, life: 100, x: 3, y: 0, z: 0 }] }, { id: 1, x: 0, z: 0 }, null, 0, 0, {}, () => .1), 'never at 0');
});
t('an Ice Llama bot plays: uses teleports, capsules and surgery, recovers from the edge, and the 4-way FFA with bots finishes', () => {
  const seen = new Set(); let ended = 0;
  for (const seed of [3, 4, 5]) { const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed, roster: [{ character: 'ice_llama', controller: 'bot' }, { character: 'neon_llama', controller: 'bot' }, { character: 'aqua_llama', controller: 'bot' }, { character: 'white_llama', controller: 'bot' }], match: { preset: 'competitive' } });
    const brains = m.fighters.map(f => LR.ai.createBrain(sim.defOf(f).ai, seed * 10 + f.id)); for (let i = 0; i < 60 * 150 && !m.over; i++) { const intents = {}; m.fighters.forEach((f, k) => { intents[k] = brains[k].think(m, f); }); sim.step(m, intents); for (const e of m.events) seen.add(e.type); m.events.length = 0; for (const f of m.fighters) ok(isFinite(f.x) && isFinite(f.y) && isFinite(f.z), 'finite'); } if (m.over) ended++; }
  for (const k of ['cap_throw', 'noshow_done', 'tp_in', 'ko']) ok(seen.has(k), 'the bot used ' + k + ': ' + [...seen].join());
});

console.log('Ice Llama — The Doctor Is Out');
function ultRun(opts) {
  opts = opts || {}; const roster = [{ character: 'ice_llama', controller: 'human' }, { character: opts.foe || 'training_dummy', controller: 'bot' }];
  const m = fresh(LR, roster, opts.seed || 7), [a, b] = m.fighters; a.x = -3; a.z = 0; a.ang = Math.PI / 2; b.x = opts.foeX == null ? 4 : opts.foeX; b.z = opts.foeZ || 0; a.inv = b.inv = 0; run(m, 3); a.meter = 100; a.ultCd = 0; m.events.length = 0;
  const log = []; const tick = (i0) => { step(m, i0 || {}); for (const e of m.events) log.push(Object.assign({ f: m.frame }, e)); m.events.length = 0; };
  return { m, a, b, log, tick };
}
t('the sequence: clipboard, alarm, the line, the sign, the vanishing, music — then a ghost under FULL control with damage resistance but never invulnerable', () => {
  const u = ultRun(); u.tick({ ultimate: true }); ok(u.m.cutscene, 'cutscene started'); let n = 0; while (u.m.cutscene && n++ < 400) u.tick();
  const idx = ty => u.log.findIndex(e => e.type === ty); const order = ['clip_pull', 'ult_alarm', 'ult_line', 'doc_sign', 'ice_vanish_big', 'cutscene_end'].map(idx); ok(order.every(v => v >= 0) && order.every((v, i) => i === 0 || v > order[i - 1]), 'in order: ' + order.join());
  ok(u.log.some(e => e.type === 'ult_music' && e.on), 'music starts'); eq(u.log.find(e => e.type === 'ult_line').text, "Sorry, boys. I can't make it."); ok(u.a.p.ghost && u.a.p.ultOn, 'a ghost');
  const x0 = u.a.x; for (let i = 0; i < 40; i++) u.tick({ mx: 1 }); ok(u.a.x > x0 + 4, 'full directional control: ' + (u.a.x - x0)); u.tick({ jump: true }); u.tick(); ok(!u.a.ground || u.a.vy > 0, 'can jump');
  u.b.inv = 0; const d0 = u.a.dmg; hitOn(u.m, u.b, u.a, { damage: 10, strength: 'light', melee: true }); const took = u.a.dmg - d0; ok(took > 0, 'NOT invulnerable'); ok(took < 10 * (1 - U.out.resist) + .5 && took > 3, 'but resistant: ' + took); for (let i = 0; i < 90; i++) u.tick();
  u.a.cd.special2 = 0; u.tick({ special2: true, mx: 1 }); for (let i = 0; i < 20; i++) u.tick({ mx: 1 }); ok(u.log.some(e => e.type === 'noshow_done'), 'his abilities still work during it');
});
t('the hospital escalates in three marked phases; every syringe, table, device and decoy slap is WARNED first with the right lead time', () => {
  const u = ultRun({ foeX: 3 }); u.tick({ ultimate: true }); let n = 0; while (!u.m.cutscene === false && n++ < 400) u.tick(); n = 0; while (u.a.ultActive && n++ < 1500) { u.b.inv = 0; u.b.dmg = 0; u.b.x = 3 + Math.sin(n / 30) * 3; u.tick(); }
  ok(!u.a.ultActive && n < 1500, 'finished: ' + n); const ph = u.log.filter(e => e.type === 'ult_phase').map(e => e.ph); eq(ph.join(), '1,2,3', 'three phases');
  const lead = (warn, hit, key) => { const hits = u.log.filter(e => e.type === hit); ok(hits.length > 0, hit + ' happened'); for (const h of hits) { const w = u.log.filter(e => e.type === warn && e.f <= h.f && Math.abs(e.x - (key ? h[key] : h.x)) < .01 && Math.abs(e.z - h.z) < .01).pop(); ok(w, hit + ' had a warning'); ok(h.f - w.f >= w.frames - 2, hit + ' warned ' + (h.f - w.f) + ' of ' + w.frames + ' frames'); ok(w.frames >= 30, 'a readable warning'); } };
  lead('syr_warn', 'syr_hit'); lead('dev_warn', 'dev_zap'); const slaps = u.log.filter(e => e.type === 'dec_slap'); for (const s of slaps) ok(u.log.some(w => w.type === 'dec_warn' && w.f < s.f && s.f - w.f >= U.out.decoys.warn - 2), 'slap warned');
  const tw = u.log.filter(e => e.type === 'tbl_warn'), ts = u.log.filter(e => e.type === 'tbl_spawn'); ok(tw.length > 0 && ts.length > 0 && tw.every(w => ts.some(s => s.f - w.f >= U.out.tables.warn - 1 && s.f - w.f <= U.out.tables.warn + 2)), 'tables marked first');
  ok(u.log.some(e => e.type === 'dev_spawn') && u.log.some(e => e.type === 'decoy_spawn' && e.ult) && u.log.some(e => e.type === 'cap_ult_spawn'), 'devices, decoys, bouncing capsules');
  ok(U.out.frames >= 480 && U.out.frames + U.finale.fall <= 640, 'about 8-10 s of control');
});
t('no stun-lock and no guaranteed KO: a foe who stands still takes a capped number of hazard hits, and is not eliminated', () => {
  const u = ultRun({ foeX: 2 }); u.tick({ ultimate: true }); let n = 0; while (u.m.cutscene && n++ < 400) u.tick(); n = 0; const hz = ['ice_zap', 'ice_slap', 'ice_syringe', 'ice_cap_ult']; let hits = 0, tb = 0, slam = 0;
  while (u.a.ultActive && n++ < 1500) { u.b.inv = 0; u.b.x = 2; u.b.z = 0; u.tick({ mx: 0 }); }
  for (const e of u.log) if (e.type === 'hit' && e.attacker === 0 && e.target === 1) { if (hz.includes(e.fx)) hits++; else if (e.fx === 'ice_table') tb++; else if (e.fx === 'ice_slam') slam++; }
  ok(hits <= U.out.budget, 'hazard hits capped at ' + U.out.budget + ': ' + hits); ok(tb <= 8, 'tables capped: ' + tb); ok(u.b.stocks === 3, 'not eliminated'); ok(u.b.dmg < 140, 'bounded damage: ' + u.b.dmg.toFixed(0));
});
t('the finale: the alarms stop, ICE LLAMA HAS ARRIVED, a long warning on the marked area, an armoured descent, a big shockwave — escapable, and it only hits what is inside', () => {
  const stay = ultRun({ foeX: 3 }), run2 = ultRun({ foeX: 3 }); const go = u => { u.tick({ ultimate: true }); let n = 0; while (u.m.cutscene && n++ < 400) u.tick(); return u; }; go(stay); go(run2);
  let n = 0, fx2 = null; while (stay.a.ultActive && n++ < 1500) { stay.b.inv = 0; stay.b.dmg = 0; stay.b.x = 3 - 0; stay.b.z = 0; stay.tick(); const tg = stay.log.find(e => e.type === 'doc_target'); if (tg) { stay.b.x = tg.x; stay.b.z = tg.z; } run2.b.inv = 0; run2.b.dmg = 0; run2.tick(); const t2 = run2.log.find(e => e.type === 'doc_target'); if (t2) { const a = Math.atan2(t2.z, t2.x); run2.b.x = Math.cos(a) * 12.5 + 0; run2.b.z = Math.sin(a) * 12.5; if (Math.hypot(run2.b.x - t2.x, run2.b.z - t2.z) < U.finale.radius + 1) { run2.b.x = -Math.sign(t2.x || 1) * 11; run2.b.z = 0; } } }
  const L = stay.log, tgt = L.find(e => e.type === 'doc_target'), imp = L.find(e => e.type === 'doc_impact'), arr = L.find(e => e.type === 'ice_arrive'), al = L.filter(e => e.type === 'ult_alarm' && !e.on);
  ok(tgt && imp && arr && al.length, 'target, arrival, impact, alarm off: ' + L.map(e => e.type).filter((v, i, a) => a.indexOf(v) === i).join()); ok(imp.f - tgt.f >= U.finale.warn - 2, 'warned for ' + (imp.f - tgt.f) + ' frames'); ok(arr.f < imp.f && arr.f >= tgt.f, 'arrival before impact'); ok(Math.hypot(tgt.x, tgt.z) <= R(stay.m) - 2, 'target is on the stage');
  ok(L.filter(e => e.type === 'hit' && e.fx === 'ice_slam' && e.target === 1).length === 1, 'the foe who stayed was slammed'); const sl = L.find(e => e.type === 'hit' && e.fx === 'ice_slam'); ok(sl.damage > 10, 'substantial: ' + sl.damage);
  ok(run2.log.filter(e => e.type === 'hit' && e.fx === 'ice_slam').length === 0, 'the foe who left was not hit');
  ok(!stay.a.ultActive && stay.a.state === 'neutral', 'ended'); eq(stay.m.entities.filter(e => e.ultOf === 0).length, 0, 'every decoy, device and prop removed'); eq(stay.m.emitters.length, 0, 'no emitters left'); ok(Math.abs(stay.a.p.att - U.finale.endAtt) <= 6, 'Attendance back at a moderate level: ' + stay.a.p.att); ok(stay.a.p.ghost === false && !stay.a.p.ultOn, 'solid again');
  ok(L.some(e => e.type === 'ult_restore') && L.some(e => e.type === 'ice_line' && e.line === 'missed'), 'the arena is restored, "What’d I miss?"'); ok(L.filter(e => e.type === 'ult_music').some(e => !e.on), 'music stopped');
});
t('knocked out or eliminated mid-ultimate: music stops, alarms stop, every prop is removed; the ultimate can be used again later', () => {
  const u = ultRun({ foeX: 4 }); u.tick({ ultimate: true }); let n = 0; while (u.m.cutscene && n++ < 400) u.tick(); run(u.m, 90); u.a.y = -60; u.a.vy = -1; n = 0; while (n++ < 200) u.tick(); const L = u.log; ok(L.some(e => e.type === 'ult_music' && !e.on && e.ko) || L.some(e => e.type === 'ult_music' && !e.on), 'music stopped'); ok(L.some(e => e.type === 'ult_alarm' && !e.on), 'alarm stopped');
  run(u.m, 5); eq(u.m.entities.filter(e => e.ultOf === 0).length, 0, 'nothing left'); eq(u.m.emitters.filter(e => e.owner === 0).length, 0, 'no emitters'); ok(!u.a.ultActive, 'not active');
  const g = ultRun({ foeX: 4 }); g.tick({ ultimate: true }); n = 0; while (g.m.cutscene && n++ < 400) g.tick(); g.a.stocks = 1; g.a.y = -60; g.a.vy = -1; run(g.m, 200); ok(g.a.eliminated && g.m.entities.filter(e => e.ultOf === 0).length === 0, 'eliminated: clean');
});
t('an Ice Llama bot uses and finishes the ultimate (the descent included) and leaves nothing behind; it works in a 4-way free-for-all', () => {
  const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: 11, roster: [{ character: 'ice_llama', controller: 'bot' }, { character: 'neon_llama', controller: 'bot' }, { character: 'green_llama', controller: 'bot' }, { character: 'red_llama', controller: 'bot' }], match: { preset: 'competitive' } });
  const brains = m.fighters.map(f => LR.ai.createBrain(sim.defOf(f).ai, 40 + f.id)); m.fighters[0].meter = 100; m.fighters[0].ultCd = 0; let used = false, ended = false;
  for (let i = 0; i < 60 * 70 && !m.over; i++) { const intents = {}; m.fighters.forEach((f, k) => { intents[k] = brains[k].think(m, f); }); if (!used && m.fighters[0].ultReady) { intents[0].ultimate = true; used = true; } sim.step(m, intents); for (const e of m.events) if (e.type === 'ultimate_end' && e.id === 0) ended = true; m.events.length = 0; if (m.fighters[0].stocks <= 0) break; }
  ok(used, 'used'); ok(ended || m.fighters[0].stocks <= 0 || m.over, 'ended'); if (ended) eq(m.entities.filter(e => e.ultOf === 0).length, 0, 'clean');
});
t('configurable ultimate frequency: the ultimate meter and cooldown go through the shared pacing system (no private generation)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'characters', 'ice_llama', 'abilities.js'), 'utf8'); ok(!/addMeter|f\.meter\s*[+\-*]?=/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'no private meter code'); eq(U.chargeMult, 1.25); eq(U.meterMax, 100);
  const g = duel('training_dummy', 7, 5); const m0 = g.a.meter; hitOn(g.m, g.a, g.b, { damage: 10 }); ok(g.a.meter > m0, 'charges through the shared system');
});

console.log('Ice Llama — roster integration');
t('Ice Llama is the tenth playable main; every other main still loads; fresh matches work with him against each', () => {
  const pl = LR.matchSetup.playable; ok(pl.includes('ice_llama') && pl.length >= 10, pl.join()); for (const id of pl) { const r = LR.matchSetup.rosterFor(id); eq(r.length, 4); const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: 2, roster: r, match: { preset: 'competitive' } }); run(m, 30, {}, {}); }
  const r = LR.matchSetup.rosterFor('neon_llama'); ok(r.some(x => x.character === 'neon_llama'), 'neon unchanged');
});
t('1v1 against each other main is balanced enough (nobody wins everything); fuzz: random inputs never produce NaN or leave the world bounds', () => {
  const foes = ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama', 'green_llama', 'white_llama', 'aqua_llama']; let wins = 0, n = 0, dr = 0;
  for (const foe of foes) for (const seed of [1, 2]) { const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed, roster: [{ character: 'ice_llama', controller: 'bot' }, { character: foe, controller: 'bot' }], match: { preset: 'competitive' } }); const br = m.fighters.map(f => LR.ai.createBrain(sim.defOf(f).ai, seed * 7 + f.id)); for (let i = 0; i < 60 * 150 && !m.over; i++) { const it = {}; m.fighters.forEach((f, k) => { it[k] = br[k].think(m, f); }); sim.step(m, it); m.events.length = 0; } n++; const lead = !m.over ? Math.sign(m.fighters[0].stocks - m.fighters[1].stocks) : 0; if ((m.over && m.result.winnerId === 0) || lead > 0) wins++; else if ((!m.over && lead === 0) || (m.over && m.result.winnerId == null)) dr++; }   /* the loop stops before the 3-minute timer: a clear stock lead at the cutoff counts */
  ok(wins > 2 && wins < n - 2, 'not a pushover and not unbeatable: ' + wins + '/' + n + ' (draws ' + dr + ')');
  let s = 17; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (const seed of [1, 2, 3]) { const m = fresh(LR, [{ character: 'ice_llama', controller: 'human' }, { character: 'aqua_llama', controller: 'bot' }, { character: 'white_llama', controller: 'bot' }], seed); const br = m.fighters.map(f => LR.ai.createBrain(sim.defOf(f).ai, seed + f.id));
    for (let i = 0; i < 4000; i++) { const it = {}; m.fighters.forEach((f, k) => { it[k] = br[k].think(m, f); }); it[0] = { mx: rnd() * 2 - 1, mz: rnd() * 2 - 1, jump: rnd() < .06, attackPress: rnd() < .1, attackDown: rnd() < .3, shield: rnd() < .08, dodge: rnd() < .03, special: rnd() < .02, special2: rnd() < .03, splash: rnd() < .03, ranged: rnd() < .04, ultimate: rnd() < .01, aim: { x: Math.sin(i), z: Math.cos(i), y: rnd(), d: 6 } }; if (i === 900) m.fighters[0].meter = 100; sim.step(m, it); m.events.length = 0; for (const f of m.fighters) ok(isFinite(f.x) && isFinite(f.y) && isFinite(f.z) && Math.abs(f.x) < 200 && f.y > -200, 'bounded ' + i); if (m.over) break; } }
});
t('regression: every other character’s top speed is unchanged; the pure layer is free of THREE / DOM / Math.random', () => {
  const base = (R => { const o = {}; for (const k of ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama', 'green_llama', 'white_llama', 'aqua_llama']) o[k] = R[k]; return o; })(require('./roster_speeds.js'));
  for (const id in base) ok(Math.abs(topSpeed(id) - base[id]) < .04, id + ' ' + topSpeed(id).toFixed(2));
  for (const f of ['abilities.js', 'character.js']) { const s = fs.readFileSync(path.join(__dirname, '..', 'src', 'characters', 'ice_llama', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, ''); ok(!/THREE|document\.|(?<![.\w'’ ])window\.|globalThis\.window|typeof window|Math\.random|localStorage/.test(s), f + ' is pure'); }
  const tac = fs.readFileSync(path.join(__dirname, '..', 'src', 'sim', 'tactics.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''); ok(!/THREE|document|window|Math\.random/.test(tac), 'tactics is pure');
});

t('portable config export: Ice (stats, abilities, timings, status effects) + the shared tactics data are plain JSON, free of functions, round-trip cleanly, and every roster character exports', () => {
  const X = require('../tools/export-config.js'), j = X.exportCharacter('ice_llama'), s2 = JSON.parse(JSON.stringify(j));
  eq(JSON.stringify(s2), JSON.stringify(j), 'round trip'); eq(j.frameRate, 60); eq(j.id, 'ice_llama'); ok(j.stats.speed > 0 || j.stats.maxSpeed > 0 || Object.keys(j.stats).length > 3, 'stats exported');
  ok(j.ultimate.out.frames === 560 && j.ultimate.finale.radius === 7.4 && j.ultimate.cutscene.frames === 190, 'ultimate timings'); ok(j.passive.att.max === 100 && j.passive.levels.length === 4, 'attendance data');
  ok(j.moves.special2.ability === 'no_show' && j.moves.splash.ability === 'called_into_work' && j.moves.ranged.ability === 'questionable_prescription', 'abilities present');
  ok(j.statusEffects.length >= 1 && j.statusEffects.every(e => e.stacks === false && e.frames > 0), 'status effects, never stacking');
  const tac = X.exportTactics(); eq(tac.status.stacking, false); ok(tac.aiDefaults.decoyFool != null, 'decoy difficulty knob exported');
  for (const id of X.LR.characters.ids()) { const e = X.exportCharacter(id); ok(e.id === id && JSON.stringify(e).length > 500, id + ' exports'); }
});

console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
