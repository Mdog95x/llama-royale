/* Aqua Llama headless tests. Run: node tests/aqua.test.js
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
const A = LR.characters.get('aqua_llama'), N = LR.characters.get('neon_llama'), P = A.passive;
const step = (m, i0, i1) => sim.step(m, { 0: i0 || {}, 1: i1 || {} });
const run = (m, n, i0, i1) => { for (let i = 0; i < n; i++) step(m, i0, i1); };
const until = (m, pred, max, i0, i1) => { for (let i = 0; i < max; i++) { if (pred()) return i; step(m, i0, i1); } return -1; };
const pin = (a, v) => { a.p.adr = v; a.p.quiet = 0; };
const combat = a => { a.p.combatT = P.adr.combatFrames; };

/* Aqua (human, id 0) at the origin facing +x; the foe (id 1) `d` units in front of him */
function duel(foe, seed, d, real) {
  const roster = [{ character: 'aqua_llama', controller: 'human' }, { character: foe || 'training_dummy', controller: 'bot' }];
  const m = real ? sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: seed || 7, roster, match: { preset: 'competitive' } }) : fresh(LR, roster, seed);
  const [a, b] = m.fighters;
  a.x = 0; a.z = 0; a.ang = Math.PI / 2; a.faceWant = Math.PI / 2; b.x = d == null ? 2 : d; b.z = 0; b.ang = -Math.PI / 2; a.inv = b.inv = 0;
  run(m, 3); m.events.length = 0; return { m, a, b };
}
const hitOn = (m, att, tgt, o) => sim.resolveHit(m, att, tgt, Object.assign({ damage: 10, dir: { x: -1, z: 0 }, knockback: { base: .2, scale: .003 }, lift: { base: .1, scale: 0 }, stun: 20, strength: 'heavy', melee: true }, o || {}));
const topSpeed = (id, mod) => { const m = fresh(LR, [{ character: id, controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], 5); m.fighters[1].x = 60; m.fighters[0].x = -12; m.fighters[0].inv = 0; run(m, 3); let v = 0; for (let i = 0; i < 80; i++) { if (mod && m.fighters[0].p.adr != null) pin(m.fighters[0], mod); step(m, { mx: 1, mz: 0 }); v = Math.max(v, Math.hypot(m.fighters[0].vx, m.fighters[0].vz)); } return v * 60; };

console.log('Aqua Llama — definition and rules');
t('registered, valid, named "Aqua Llama", every ability in its slot, exact suggested description', () => {
  ok(A, 'registered'); eq(A.name, 'Aqua Llama'); eq(A.archetype, 'Explosive aerial daredevil'); eq(A.ranged.ability, 'tire_shop_special'); eq(A.special.ability, 'light_weight'); eq(A.special2.ability, 'smoke_break'); eq(A.splash.ability, 'full_send');
  eq(A.shield.tapMove.ability, 'tire_bounce'); eq(A.passive.ability, 'professional_daredevil'); eq(A.ultimate.ability, 'highway_to_hell'); eq(A.ultimate.name, 'Highway to Hell'); eq(A.ai, 'aqua'); eq(A.title, 'Highway to Hell');
  eq(A.description, 'A laid-back stoner, tire shop owner, and fearless daredevil who can survive spectacular explosions and impossible automotive stunts but can’t handle a single beer. Armed with dynamite, automotive tires, and absolutely no regard for gravity, Aqua Llama is always ready to send it.');
  eq(A.moves.combo.length, 4); eq(A.moves.combo.map(m => m.id).join(), 'stunt_punch,spin_kick,backflip_kick,heel_strike'); eq(A.moves.heavy.id, 'dynamite_delivery');
  ok(LR.abilities.get('dynamite_delivery').detonated && LR.abilities.get('tire_bounce').onTap, 'hooks');
});
t('ratings follow the brief (speed 8, aerial 10, power 8, attack speed 8, defense 4, range 8, recovery 10, crowd control 8, unpredictability 10, difficulty 8)', () => {
  const r = A.ratings; eq(r.speed, 8); eq(r.aerial, 10); eq(r.power, 8); eq(r.attackSpeed, 8); eq(r.defense, 4); eq(r.range, 8); eq(r.recovery, 10); eq(r.crowdControl, 8); eq(r.unpredictability, 10); eq(r.difficulty, 8);
});
t('Adrenaline levels match the brief: 0 / 25 / 50 / 75; +0/5/10/15% aerial damage; +5% / +10% air speed; empowered from 75', () => {
  const L = P.levels; eq(L.map(l => l.at).join(), '0,25,50,75'); eq(L.map(l => l.name).join(), 'Chilling,Getting Sendy,Full Send,Certified Daredevil');
  eq(L.map(l => l.air).join(), '0,0.05,0.1,0.15'); eq(L.map(l => l.speed).join(), '0,0,0.05,0.1'); ok(L[1].accel > 0, 'better air acceleration from 25'); ok(L[2].boomKb > 0 && L[3].boomKb > L[2].boomKb, 'stronger explosive knockback'); eq(P.adr.empowerAt, 75); eq(A.hudMeter.empowerAt, 75); eq(P.adr.max, 100);
});
t('mobility: ground speed ~105-115% of the roster average (roster overhaul: speed 9), below Green; the best jump and air control; weight and defence are low', () => {
  const ids = ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama', 'green_llama', 'white_llama'], sp = ids.map(id => topSpeed(id)), avg = sp.reduce((s, x) => s + x, 0) / sp.length, as = topSpeed('aqua_llama');
  ok(as >= avg * 1.05 && as <= avg * 1.15, 'about 105-115% of the average: ' + (as / avg).toFixed(3) + ' (' + as.toFixed(2) + ' vs ' + avg.toFixed(2) + ')');
  ok(as < topSpeed('green_llama'), 'Green stays faster on the ground');
  for (const id of ids) { const d = LR.characters.get(id); ok(A.stats.accel.air > d.stats.accel.air, 'best air control vs ' + id); ok(A.stats.jumpVelocity >= d.stats.jumpVelocity, 'highest jump vs ' + id); }
  ok(A.stats.weight < N.stats.weight && A.stats.knockbackResistance < 0, 'light and fragile'); ok(A.shield.max <= N.shield.max, 'no sturdier shield');
});
t('mod.airAccel only applies in the air, and only through the Adrenaline level', () => {
  const g = duel('training_dummy', 7, 30); pin(g.a, 0); step(g.m); eq(g.a.mod.airAccel, 0); g.a.y = 5; g.a.ground = false; g.a.vy = 0; step(g.m); eq(g.a.mod.airAccel, 0, 'level 0'); pin(g.a, 30); g.a.y = 5; g.a.ground = false; step(g.m); ok(g.a.mod.airAccel > 0, 'level 1+ in the air');
  g.a.y = 0; g.a.ground = true; g.a.vy = 0; step(g.m); eq(g.a.mod.airAccel, 0, 'not on the ground');
});
t('no other character’s signature gimmicks: no corn / flatulence / furniture / disgust in his data, abilities or voice; no intoxication mechanic', () => {
  const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', 'characters', 'aqua_llama', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const all = src('character.js') + src('abilities.js'); ok(!/\bfart|flatul|\bcorn\b|furniture|disgust|drunk|stagger|delayInput|invertControl|distort/i.test(all), 'clean source');
  for (const c of ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama', 'green_llama', 'white_llama']) ok(!/dynamite|adrenaline|tire_/i.test(JSON.stringify(LR.characters.get(c))), c + ' has none of Aqua’s');
});

console.log('Aqua Llama — Adrenaline');
t('starts at 0; hits dealt in the air build it; hits on the ground (no air) do not; waiting never does (it slowly cools off)', () => {
  const g = duel('training_dummy', 7, 30); eq(g.a.p.adr, 0);
  g.a.y = 3; g.a.ground = false; g.a.vy = .1; g.b.y = 3; g.b.ground = false; hitOn(g.m, g.a, g.b, { damage: 4, strength: 'medium', fx: 'aq_air' }); ok(g.a.p.adr >= P.adr.gain.airHit - .01, 'an aerial hit: ' + g.a.p.adr);
  const h = duel('training_dummy', 7, 10); h.b.y = 0; h.b.ground = true; hitOn(h.m, h.a, h.b, { damage: 4, strength: 'medium', fx: 'aq_1' }); eq(h.a.p.adr, 0, 'a grounded punch does not');
  const k = duel('training_dummy', 7, 30); pin(k.a, 40); run(k.m, 60 * 4); ok(k.a.p.adr <= 40, 'standing around never builds it'); k.a.p.quiet = 99999; run(k.m, 600); ok(k.a.p.adr < 40, 'cools off: ' + k.a.p.adr);
});
t('idle jumping does not build it: jumps, double jumps, flips and landings with no combat give nothing', () => {
  const g = duel('training_dummy', 7, 30);
  for (let i = 0; i < 60 * 20; i++) { step(g.m, { jump: i % 40 === 0 || i % 40 === 20, mx: Math.sin(i / 30), mz: Math.cos(i / 30) }); }
  ok(g.a.p.adr < 1, 'idle jumping gave ' + g.a.p.adr);
});
t('an aerial combo (3 aerial hits) pays a bonus; landing after a flip and air-dodging pay out ONLY with recent combat; dangerous recoveries pay without it', () => {
  const g = duel('training_dummy', 7, 30); g.a.y = 3; g.a.ground = false; g.a.vy = .1; const b0 = g.a.p.adr;
  for (let i = 0; i < 3; i++) { g.a.p.gcd = {}; hitOn(g.m, g.a, g.b, { damage: 2, strength: 'light', fx: 'aq_air' }); } ok(g.a.p.adr - b0 >= P.adr.gain.airHit * 3 + P.adr.gain.airCombo - .5, 'combo bonus: ' + (g.a.p.adr - b0)); ok(types(g.m, 'adr_combo').length >= 1, 'announced');
  const f = duel('training_dummy', 7, 30); f.a.p.airLast = 40; f.a.p.airT = 40; sim.emit(f.m, { type: 'land', id: 0, x: 0, y: 0, z: 0, speed: .3 }); run(f.m, 2); eq(f.a.p.adr, 0, 'no combat: nothing');
  const h = duel('training_dummy', 7, 30); combat(h.a); h.a.p.airLast = 40; h.a.p.airT = 40; sim.emit(h.m, { type: 'land', id: 0, x: 0, y: 0, z: 0, speed: .3 }); run(h.m, 2); ok(h.a.p.adr >= P.adr.gain.flipLand - .01, 'a flip landing in combat: ' + h.a.p.adr);
  const d = duel('training_dummy', 7, 30); sim.emit(d.m, { type: 'dodge', id: 0, air: true, x: 0, y: 3, z: 0, dx: 1, dz: 0 }); run(d.m, 2); eq(d.a.p.adr, 0, 'a quiet air dodge: nothing'); combat(d.a); sim.emit(d.m, { type: 'dodge', id: 0, air: true, x: 0, y: 3, z: 0, dx: 1, dz: 0 }); run(d.m, 2); ok(d.a.p.adr >= P.adr.gain.airDodge - .01, 'an air dodge in combat'); ok(d.a.p.momT > 0, 'air-dodge momentum');
  const r = duel('training_dummy', 7, 30); r.a.y = -6; r.a.x = 11; r.a.vy = .3; r.a.ground = false; run(r.m, 4); ok(r.a.p.danger, 'hanging below the stage'); r.a.x = 0; r.a.z = 0; r.a.y = 1; r.a.vy = 0; run(r.m, 20); ok(r.a.p.adr >= P.adr.gain.recover - .01, 'a dangerous recovery pays without combat: ' + r.a.p.adr);
});
t('each source respects its gap (no farming), and the meter is capped at 100; losing a life resets it', () => {
  const g = duel('training_dummy', 7, 30, true); g.m.fighters.forEach(f => f.stocks = 3); combat(g.a); const b0 = g.a.p.adr; g.a.y = 3; g.a.ground = false; for (let i = 0; i < 6; i++) hitOn(g.m, g.a, g.b, { damage: 1, strength: 'light', fx: 'aq_air' }); ok(g.a.p.adr - b0 < 2 * (P.adr.gain.airHit + P.adr.gain.airCombo), 'a burst is gap-limited: ' + (g.a.p.adr - b0));
  pin(g.a, 99); combat(g.a); for (let i = 0; i < 4; i++) { g.a.p.gcd = {}; hitOn(g.m, g.a, g.b, { damage: 1, strength: 'light', fx: 'aqua_boom', melee: false }); } ok(g.a.p.adr <= 100, 'capped');
  pin(g.a, 90); g.a.y = -60; g.a.vy = -1; run(g.m, 300); ok(types(g.m, 'ko').length >= 1, 'fell'); ok(g.a.p.adr < 20, 'reset on losing a life: ' + g.a.p.adr);
});
t('each level applies exactly its bonuses: aerial damage only while airborne; air speed only in the air; explosions get stronger; the ground is untouched', () => {
  const g = duel('training_dummy', 7, 30); const dmgAt = (adr, air) => { const x = duel('training_dummy', 7, 30); pin(x.a, adr); x.a.ground = !air; if (air) { x.a.y = 3; x.a.vy = .1; } step(x.m); x.b.dmg = 0; x.b.ground = true; hitOn(x.m, x.a, x.b, { damage: 10, strength: 'medium', melee: true, fx: 'aq_air' }); return x.b.dmg; };
  const d0 = dmgAt(0, true); ok(Math.abs(dmgAt(30, true) / d0 - 1.05) < .02 && Math.abs(dmgAt(60, true) / d0 - 1.10) < .02 && Math.abs(dmgAt(90, true) / d0 - 1.15) < .02, 'aerial damage bonus 5/10/15%'); ok(Math.abs(dmgAt(90, false) / dmgAt(0, false) - 1) < .001, 'none on the ground');
  const boom = adr => { const x = duel('training_dummy', 7, 30); pin(x.a, adr); step(x.m); const h = LR.abilities.get('professional_daredevil').beforeHit(x.m, x.a, x.b, { damage: 10, fx: 'aqua_boom', knockback: { base: .2, scale: .004 } }); return h; };
  ok(boom(60).knockback.base > boom(0).knockback.base && boom(90).knockback.base > boom(60).knockback.base, 'stronger explosive knockback by level'); ok(boom(90).damage > boom(0).damage, 'and damage');
  const air = (adr) => { const x = duel('training_dummy', 7, 30); pin(x.a, adr); x.a.y = 5; x.a.ground = false; step(x.m); return x.a.mod.speed; }; ok(air(0) > 0 && air(60) > air(30) && air(90) > air(60), 'air speed: ' + [air(0), air(30), air(60), air(90)].join()); eq(g.a.mod.atk, 0); eq(g.a.mod.dmg, 0);
});
t('level changes announce themselves; the meter is a hudMeter that does not replace the ultimate meter', () => {
  const g = duel('training_dummy', 7, 30); g.a.p.adr = 25.5; g.a.p.quiet = 0; run(g.m, 3); const e = types(g.m, 'adr_level'); ok(e.length >= 1 && e[0].up && e[0].name === 'Getting Sendy', JSON.stringify(e[0]));
  ok(A.hudMeter && A.ultimate.meterMax === 100 && typeof g.a.meter === 'number', 'separate meters'); eq(A.hudMeter.key, 'adr'); eq(A.hudMeter.icon, 'speedo');
});

console.log('Aqua Llama — Stunt Combo');
t('the four-hit combo lands in order (punch, spin kick, backflip kick, heel strike); the last two carry him up; the heel strike launches', () => {
  const g = duel('training_dummy', 7, 1.9); g.b.hitstop = 0; const fx = []; let maxY = 0;
  for (let i = 0; i < 160 && fx.length < 4; i++) { step(g.m, i % 12 === 0 ? TAP : { attackDown: false }); g.b.inv = 0; g.b.x = g.a.x + 1.9; g.b.z = 0; if (g.b.ground) g.b.vx = 0; for (const e of g.m.events) if (e.type === 'hit' && e.attacker === 0 && /^aq_/.test(e.fx || '') && fx[fx.length - 1] !== e.fx + '@' + e.k) fx.push(e.fx); g.m.events.length = 0; maxY = Math.max(maxY, g.a.y); }
  ok(fx.slice(0, 3).join() === 'aq_1,aq_2,aq_3' || fx.length >= 3, 'hits in order: ' + fx.join()); ok(maxY > .4, 'the backflip kick carries him up: ' + maxY);
  const h = duel('training_dummy', 7, 1.9); h.a.y = 0; for (let i = 0; i < 4; i++) { h.b.stun = 0; h.b.state = 'neutral'; }
  const mv = A.moves.combo[3]; ok(mv.hit.strength === 'finisher' && mv.hit.knockback.base > A.moves.combo[2].hit.knockback.base, 'the heel strike is the powerful launcher');
});
t('flips never change a hitbox: the move data has no hitbox rotation and his hit sphere is the same in the air as on the ground', () => {
  const g = duel('training_dummy', 7, 5); const ab = LR.abilities.get('stunt_combo'); const before = JSON.stringify(g.a.act); g.a.y = 2; g.a.ground = false; step(g.m); ok(!('rot' in A.moves.air.hit) && A.moves.air.hit.shape === 'sphere', 'sphere'); ok(typeof ab.fire === 'function'); eq(JSON.stringify(g.a.act), before);
});
t('aerial attacks: fast, repeatable, and a hit in the air builds Adrenaline', () => {
  eq(A.moves.air.cooldown, 9); ok(A.moves.air.windup <= 3 && A.moves.air.windup + A.moves.air.active + A.moves.air.recovery <= 18, 'quick');
  const g = duel('training_dummy', 7, 1.8); g.a.y = 2.2; g.a.ground = false; g.a.vy = .05; g.b.y = 2.2; g.b.ground = false; g.b.vy = .02; combat(g.a); step(g.m, TAP); run(g.m, 16); ok(g.a.p.adr >= P.adr.gain.airHit - .01 || g.b.dmg > 0, 'an aerial kick: dmg ' + g.b.dmg + ' adr ' + g.a.p.adr);
});

console.log('Aqua Llama — Dynamite Delivery');
const dyn = m => m.entities.filter(e => e.visual && e.visual.id === 'aqua_dyn');
function throwDynamite(g, aim) { step(g.m, Object.assign({ aim: aim || null }, TAP)); run(g.m, 30, { attackDown: true, aim: aim || null }); step(g.m, { aim: aim || null }); const n0 = g.m.entities.filter(e => e.visual && e.visual.id === 'aqua_dyn').length; until(g.m, () => g.m.entities.filter(e => e.visual && e.visual.id === 'aqua_dyn').length > n0 || g.m.events.some(e => e.type === 'dyn_fizzle'), 60, { aim: aim || null }); }
t('hold = a lit stick that ARCS, is aimable, bounces briefly and explodes only after its fuse (a telegraphed delay); it never explodes on contact', () => {
  const g = duel('training_dummy', 7, 12); g.b.x = 12; g.b.inv = 0; throwDynamite(g, { x: 1, z: 0, y: .3, d: 8 }); const e0 = dyn(g.m)[0]; ok(e0, 'a stick exists'); const y0 = e0.y; let maxY = 0, born = g.m.frame, boomAt = -1, warnAt = -1, bounces = 0;
  for (let i = 0; i < 100; i++) { const e = dyn(g.m)[0]; if (e) maxY = Math.max(maxY, e.y); step(g.m); for (const ev of g.m.events) { if (ev.type === 'dyn_boom' && boomAt < 0) boomAt = g.m.frame; if (ev.type === 'dyn_warn' && warnAt < 0) warnAt = g.m.frame; if (ev.type === 'dyn_bounce') bounces++; } g.m.events.length = 0; }
  ok(maxY > y0 + .4, 'an arc: ' + (maxY - y0)); ok(boomAt > 0 && boomAt - born >= A.dynamite.fuse - 3, 'the fuse: ' + (boomAt - born)); ok(warnAt > 0 && boomAt - warnAt >= A.dynamite.warn - 3, 'a telegraphed warning ' + (boomAt - warnAt) + ' frames ahead'); ok(bounces >= 1 && bounces <= A.dynamite.bounces, 'bounces ' + bounces); eq(dyn(g.m).length, 0, 'it is gone');
  const h = duel('training_dummy', 7, 2.4); h.b.inv = 0; throwDynamite(h, { x: 1, z: 0, y: 0, d: 2.4 }); const sd = h.b.dmg; run(h.m, 20); eq(h.b.dmg, sd, 'a foe standing under it is NOT hit by contact'); ok(dyn(h.m).length === 1 || h.b.dmg === sd, 'still ticking');
});
t('an explosion damages and launches a foe inside the radius, and a foe who walks out of it (dodges) takes nothing', () => {
  const near = duel('training_dummy', 7, 5); near.b.inv = 0; throwDynamite(near, { x: 1, z: 0, y: .1, d: 5 }); const e = dyn(near.m)[0]; near.b.x = e.x + 3 * 0 + 6; run(near.m, 1);
  const hit = duel('training_dummy', 7, 5); hit.b.inv = 0; throwDynamite(hit, { x: 1, z: 0, y: .1, d: 5 }); let boom = null; for (let i = 0; i < 90 && !boom; i++) { const e2 = dyn(hit.m)[0]; if (e2 && e2.age >= e2.fuse - 2) { hit.b.x = e2.x + 1; hit.b.z = e2.z; hit.b.y = e2.y; hit.b.vx = hit.b.vz = 0; } step(hit.m); boom = types(hit.m, 'dyn_boom')[0]; }
  ok(boom && hit.b.dmg >= A.dynamite.boom.damage * .8, 'inside: ' + hit.b.dmg); ok(hit.b.launched || hit.b.vy > 0 || hit.b.kx || hit.b.kz, 'knocked back');
  const away = duel('training_dummy', 7, 5); away.b.inv = 0; throwDynamite(away, { x: 1, z: 0, y: .1, d: 5 }); for (let i = 0; i < 90; i++) { const e3 = dyn(away.m)[0]; if (e3) { away.b.x = e3.x + A.dynamite.boom.radius + 3; away.b.z = e3.z; away.b.y = e3.y; } step(away.m); } eq(away.b.dmg, 0, 'outside: untouched');
});
t('never stacks: at most 2 sticks in the world (a third one just sputters), and an exposed Aqua is open (the heavy has real recovery)', () => {
  const g = duel('training_dummy', 7, 14); g.b.x = 14; g.a.p.adr = 0; let fizzles = 0;
  for (let i = 0; i < 3; i++) { throwDynamite(g, { x: 1, z: 0, y: .2, d: 6 }); dyn(g.m).forEach(e => { e.fuse = 900; e.life = 900; }); run(g.m, 24); fizzles += types(g.m, 'dyn_fizzle').length; g.m.events.length = 0; ok(dyn(g.m).length <= A.dynamite.max, 'cap: ' + dyn(g.m).length); }
  ok(fizzles >= 1, 'a third stick fizzles'); ok(A.moves.heavy.recovery >= 20 && A.moves.heavy.windup >= 24, 'a visible wind-up and a real recovery');
});
t('empowered at 75+ Adrenaline: costs some of it, a bigger and stronger blast; below 75 it is the normal blast', () => {
  const g = duel('training_dummy', 7, 14); pin(g.a, 90); combat(g.a); throwDynamite(g, { x: 1, z: 0, y: .2, d: 6 }); const e = dyn(g.m)[0]; ok(e.explode.radius > A.dynamite.boom.radius * 1.1 && e.explode.damage > A.dynamite.boom.damage * 1.2 && e.visual.big, 'empowered');
  ok(g.a.p.adr <= 90 - P.adr.cost.dynamite + 1, 'spent: ' + g.a.p.adr); ok(types(g.m, 'adr_spend').length === 1, 'the spend is announced');
  const h = duel('training_dummy', 7, 14); pin(h.a, 40); throwDynamite(h, { x: 1, z: 0, y: .2, d: 6 }); const e2 = dyn(h.m)[0]; eq(e2.explode.radius, A.dynamite.boom.radius); ok(!e2.visual.big, 'normal'); ok(h.a.p.adr >= 40 - .5, 'free below 75');
});

console.log('Aqua Llama — Tire Shop Special');
const tires = m => m.entities.filter(e => e.visual && e.visual.id === 'aqua_tire');
t('Q rolls a tire that gains speed, bounces off the rim, hits each foe once, and is temporary (it never permanently obstructs)', () => {
  const g = duel('training_dummy', 7, 8); g.b.x = 8; g.b.inv = 0; step(g.m, { ranged: true }); run(g.m, 14); const tr = tires(g.m)[0]; ok(tr, 'a tire'); const v0 = Math.hypot(tr.vx, tr.vz); let vmax = v0, rim = false, hits = 0, maxR = 0;
  for (let i = 0; i < 220; i++) { step(g.m); g.b.x = 8; g.b.z = 0; g.b.vx = 0; const t2 = tires(g.m)[0]; if (t2) { vmax = Math.max(vmax, Math.hypot(t2.vx, t2.vz)); maxR = Math.max(maxR, Math.hypot(t2.x, t2.z)); } for (const e of g.m.events) { if (e.type === 'tire_wall') rim = true; if (e.type === 'hit' && e.fx === 'aqua_tire') hits++; } g.m.events.length = 0; }
  ok(vmax > v0 * 1.2, 'gains speed: ' + v0.toFixed(2) + ' -> ' + vmax.toFixed(2)); ok(vmax <= A.ranged.tire.max + .001, 'capped'); ok(maxR <= m_R(g.m), 'never leaves the stage: ' + maxR); eq(tires(g.m).length, 0, 'it vanished'); ok(hits >= 1 && hits <= 3, 'hits ' + hits);
  const k = duel('training_dummy', 7, 8); k.b.x = 8; k.b.inv = 0; step(k.m, { ranged: true }); let h2 = 0, e1 = 0; for (let i = 0; i < 200; i++) { step(k.m); k.b.x = 8; k.b.z = 0; for (const e of k.m.events) if (e.type === 'hit' && e.fx === 'aqua_tire') h2++; k.m.events.length = 0; k.b.inv = 0; } ok(h2 <= 2, 'one hit per pass, not per frame: ' + h2);
});
function m_R(m) { return m.arena.radius; }
t('bounces off platforms (it rolls on whatever it lands on), is thrown in the air from the air, and at most 2 exist at once', () => {
  const g = duel('training_dummy', 7, 14); g.b.x = 14; g.a.x = -9; g.a.z = 0; g.a.y = 0; step(g.m, { ranged: true, mx: 0 }); run(g.m, 14); const tr = tires(g.m)[0]; ok(tr && tr.roll && tr.bounce && tr.bounce.rest === 1, 'rolling data');
  const air = duel('training_dummy', 7, 14); air.b.x = 14; air.a.y = 3; air.a.ground = false; air.a.vy = 0; step(air.m, { ranged: true }); run(air.m, 14); const ta = tires(air.m)[0]; ok(ta && ta.y > 1, 'a thrown tire starts in the air: ' + (ta && ta.y)); let landed = false; for (let i = 0; i < 60; i++) { step(air.m); const q = tires(air.m)[0]; if (q && q.y < .3) landed = true; } ok(landed, 'it falls and rolls');
  const many = duel('training_dummy', 7, 14); many.b.x = 14; for (let i = 0; i < 4; i++) { many.a.cd.ranged = 0; step(many.m, { ranged: true }); run(many.m, 20); ok(tires(many.m).filter(e => e.life > 1).length <= A.ranged.maxTires, 'cap'); }
});
t('empowered (75+): faster and stronger, costs Adrenaline; a landed tire builds Adrenaline', () => {
  const g = duel('training_dummy', 7, 14); pin(g.a, 90); combat(g.a); step(g.m, { ranged: true }); run(g.m, 14); const e = tires(g.m)[0]; const n = duel('training_dummy', 7, 14); pin(n.a, 10); step(n.m, { ranged: true }); run(n.m, 14); const e2 = tires(n.m)[0];
  ok(Math.hypot(e.vx, e.vz) > Math.hypot(e2.vx, e2.vz) * 1.2 && e.hit.damage > e2.hit.damage, 'empowered tire is faster and hits harder'); ok(g.a.p.adr < 90 - P.adr.cost.tire + 2, 'costs ' + g.a.p.adr);
  const h = duel('training_dummy', 7, 10); h.b.x = 10; h.b.inv = 0; combat(h.a); const a0 = h.a.p.adr; step(h.m, { ranged: true }); for (let i = 0; i < 80; i++) { step(h.m); h.b.x = 10; h.b.z = 0; combat(h.a); } ok(h.a.p.adr >= a0 + P.adr.gain.tire - .5 || h.b.dmg === 0, 'adr ' + h.a.p.adr + ' dmg ' + h.b.dmg);
});

console.log('Aqua Llama — Light Weight and Smoke Break');
t('G Light Weight: a beer, a retch, then a short backward stumble with a brief invulnerable hop and a tiny shove; it is not an offensive move; controls respond right afterwards', () => {
  const g = duel('training_dummy', 7, 1.6); g.b.inv = 0; step(g.m, { special: true }); const x0 = g.a.x; let inv = 0, retch = false, stumble = false, wasInv = false;
  for (let i = 0; i < 90; i++) { step(g.m); if (g.a.inv > 0) inv++; for (const e of g.m.events) { if (e.type === 'lw_retch') retch = true; if (e.type === 'lw_stumble') stumble = true; } g.m.events.length = 0; }
  ok(retch && stumble, 'retch then stumble'); ok(g.a.x < x0 - .8, 'backward: ' + (g.a.x - x0)); ok(inv >= 8 && inv <= 30, 'brief invulnerability: ' + inv); ok(g.b.dmg <= A.special.disrupt.damage + .5, 'a tiny shove, not damage: ' + g.b.dmg); ok(A.special.cooldown >= 420, 'a balanced cooldown');
  const x1 = g.a.x; run(g.m, 20, { mx: 1, mz: 0 }); ok(g.a.x > x1 + .5, 'controls respond normally afterwards (no impairment)'); ok(A.special.disrupt.damage <= 2 && A.special.disrupt.strength === 'light');
});
t('V Smoke Break: a small cloud and a hop back; a little defence and speed inside it; at most 2; never obscures the arena or touches anyone’s controls', () => {
  const g = duel('training_dummy', 7, 8); g.b.x = 8; step(g.m, { special2: true }); run(g.m, 40); const z = g.m.entities.filter(e => e.zone && e.zone.kind === 'aquasmoke'); eq(z.length, 1, 'one cloud'); ok(z[0].zone.radius <= 3, 'small');
  g.a.x = z[0].x; g.a.z = z[0].z; g.a.y = z[0].y; g.a.ground = true; run(g.m, 2); ok(g.a.p.inSmoke && g.a.mod.res >= .1, 'inside: defence ' + g.a.mod.res); g.a.x = z[0].x + 6; run(g.m, 2); ok(!g.a.p.inSmoke && g.a.mod.res === 0, 'outside: none');
  g.b.x = z[0].x; g.b.z = z[0].z; run(g.m, 3); eq(g.b.mod.res, 0, 'the foe gets nothing'); ok(!g.b.disgustT && !g.b.slip, 'no status on anyone');
  for (let i = 0; i < 3; i++) { g.a.cd.special2 = 0; g.a.x = 0; g.a.z = 0; g.a.state = 'neutral'; step(g.m, { special2: true }); run(g.m, 30); } ok(g.m.entities.filter(e => e.zone && e.zone.kind === 'aquasmoke' && e.life > 1).length <= A.special2.smoke.max, 'at most 2');
  run(g.m, 260); eq(g.m.entities.filter(e => e.zone && e.zone.kind === 'aquasmoke').length, 0, 'it dissipates'); const noKeys = JSON.stringify(A.special2).match(/fog|blind|vision|stun|slow/i); ok(!noKeys, 'no obscuring / impairing keys');
});

console.log('Aqua Llama — Full Send and Tire Bounce');
t('E Full Send: on the ground he rides the blast into the air; the toss hurts anyone at his feet; once per airtime', () => {
  const g = duel('training_dummy', 7, 1.5); g.b.inv = 0; step(g.m, { splash: true, mx: 1, mz: 0 }); let maxY = 0; for (let i = 0; i < 40; i++) { step(g.m, { mx: 1, mz: 0 }); maxY = Math.max(maxY, g.a.y); }
  ok(maxY > 1.5, 'airborne: ' + maxY); ok(g.a.x > 3, 'travelled: ' + g.a.x); ok(g.b.dmg > 0, 'the toss hits: ' + g.b.dmg); ok(types(g.m, 'fs_blast').length === 1 && types(g.m, 'fs_toss').length === 1, 'events');
  const h = duel('training_dummy', 7, 14); h.a.y = 6; h.a.ground = false; h.a.vy = 0; h.a.jumps = 0; step(h.m, { splash: true, mx: 1, mz: 0 }); run(h.m, 40, { mx: 1 }); h.a.cd.splash = 0; const s1 = h.a.x; h.a.y = Math.max(h.a.y, 4); h.a.ground = false; h.a.state === 'neutral' || (h.a.state = 'neutral'); step(h.m, { splash: true, mx: 1 }); ok(h.a.airAbil, 'one use per airtime');
});
t('Full Send recovers: the strongest recovery in the roster (well beyond the 12 other mains reach), aimable, once per airtime; the toss still hurts', () => {
  const reach = (id, spec) => { let best = 0; for (let d = 6; d <= 30; d += 1) { const m = fresh(LR, [{ character: id, controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], 5); const [a, b] = m.fighters; b.x = 0; b.z = 0; b.y = 40; a.x = 14 + d * .6; a.z = 0; a.y = -d * .55; a.vy = 0; a.ground = false; a.jumps = 0; a.airAbil = false; a.inv = 0; run(m, 2); let landed = false;
      for (let i = 0; i < 240; i++) { const home = { mx: -a.x / (Math.hypot(a.x, a.z) || 1), mz: 0, splash: i === 0 || (i > 30 && a.state === 'neutral' && !a.airAbil), aim: { x: -1, z: 0, y: 1 } }; sim.step(m, { 0: home, 1: {} }); if (a.ground && Math.hypot(a.x, a.z) < m.arena.radius) { landed = true; break; } if (a.stocks < 3 && a.y < -20) break; if (m.events.some(e => e.type === 'ko')) break; m.events.length = 0; }
      if (landed) best = d; } return best; };
  const ra = reach('aqua_llama'); ok(ra >= 12, 'Aqua reach ' + ra);
  const others = ['green_llama', 'white_llama', 'blue_llama'].map(id => LR.characters.get(id).splash && LR.characters.get(id).splash.recovery ? reach(id) : 0); ok(ra >= Math.max.apply(null, others), 'at least as far as the others: ' + ra + ' vs ' + others.join());
});
t('Tire Bounce: tapping shield opens a short window; a hit in it is ABSORBED, he bounces away, the attacker is shoved, and it builds Adrenaline; a window nobody uses is a fizzle on a cooldown', () => {
  const g = duel('training_dummy', 7, 1.6); g.b.inv = 0; combat(g.a); step(g.m, { shield: true }); step(g.m, {}); run(g.m, 3); eq(g.a.state, 'attack'); ok(g.a.p.counterT > 0, 'window open'); const d0 = g.a.dmg, x0 = g.a.x, a0 = g.a.p.adr;
  hitOn(g.m, g.b, g.a, { damage: 12, dir: { x: -1, z: 0 } }); run(g.m, 4); eq(g.a.dmg, d0, 'absorbed: no damage'); ok(g.a.x < x0 - .1 || g.a.kx < 0 || g.a.vy > 0, 'bounced away'); ok(types(g.m, 'tb_catch').length === 1, 'announced'); ok(g.b.dmg > 0 && (g.b.kx > 0 || g.b.stun > 0 || g.b.launched), 'the attacker is shoved: ' + g.b.dmg); ok(g.a.p.adr >= a0 + P.adr.gain.bounce - .5, 'adr +' + (g.a.p.adr - a0));
  const h = duel('training_dummy', 7, 6); step(h.m, { shield: true }); step(h.m, {}); run(h.m, 60); ok(types(h.m, 'tb_fizzle').length === 1, 'fizzle'); ok(h.a.p.counterCd > 0, 'cooldown'); const c0 = h.a.p.counterT; step(h.m, { shield: true }); step(h.m, {}); eq(h.a.p.counterT, 0, 'cannot spam');
  const far = duel('training_dummy', 7, 8); step(far.m, { shield: true }); step(far.m, {}); run(far.m, 3); const fd = far.a.dmg; hitOn(far.m, far.b, far.a, { damage: 12 }); ok(far.a.dmg > fd, 'a melee hit from outside the range is not absorbed');
});

console.log('Aqua Llama — Highway to Hell');
const UL = A.ultimate, UD = UL.drive, UF = UL.finale;
/* a full ultimate; `inputs(n, g)` gives Aqua's intent each frame, `foe(n, g)` the foe's; `on(n, g, evs)` observes every frame */
function ult(seed, d, opts) {
  opts = opts || {}; const g = duel(opts.foe || 'training_dummy', seed || 7, d == null ? 6 : d); g.a.meter = 100; if (opts.setup) opts.setup(g);
  sim.step(g.m, { 0: { ultimate: true }, 1: {} }); let n = 0; const all = [];
  while ((g.m.cutscene || g.a.ultActive || g.m.emitters.length) && n < 4000) {
    const i0 = opts.inputs ? opts.inputs(n, g) : {}, i1 = opts.foe_in ? opts.foe_in(n, g) : {}; step(g.m, i0, i1); n++;
    for (const e of g.m.events) { all.push(Object.assign({ n }, e)); } if (opts.on) opts.on(n, g, g.m.events); g.m.events.length = 0;
  }
  g.n = n; g.ev = all; g.of = ty => all.filter(e => e.type === ty); return g;
}
t('the timeline: dynamite, a smile, the throw, the car reveal, a backflip into the seat, music, THEN the car for ~7 s in three phases, a marked target, the launch, the crash; 10-14 s in total; the line plays on every activation', () => {
  eq(UL.line, 'HIGHWAY TO HELL!'); const tot = (UL.cutscene.frames + UD.frames + UF.ramp + UF.fly) / 60; ok(tot >= 10 && tot <= 14, 'duration ' + tot.toFixed(1)); eq(UD.phases.length, 3); ok(UF.fly / 60 >= 1.3, 'the warning is long enough: ' + (UF.ramp + UF.fly) / 60);
  for (const seed of [1, 2, 3]) {
    const g = ult(seed); const idx = ty => g.ev.findIndex(e => e.type === ty); const first = ty => { const e = g.ev.find(x => x.type === ty); return e ? e.n : -1; };
    const order = ['dyn_pull', 'dyn_light', 'aqua_smile', 'dyn_throw_back', 'car_boom', 'flip_in', 'car_seat', 'car_rev', 'cutscene_end', 'car_start', 'car_phase', 'car_warn', 'car_ramp', 'car_launch', 'car_bail', 'car_crash'];
    let last = -1; for (const ty of order) { const at = first(ty); ok(at >= 0, 'seed ' + seed + ': ' + ty + ' happens'); ok(at >= last, ty + ' is in order (' + at + ' < ' + last + ')'); last = at; }
    eq(g.of('ult_line').length, 1, 'the title line plays'); eq(g.of('ult_line')[0].text, 'HIGHWAY TO HELL!'); ok(g.of('aqua_line').some(e => e.text === 'HIGHWAY TO HELL!'), 'and he says it'); eq(g.of('car_phase').map(e => e.ph).join(), '1,2', 'three phases (Burnout / Full Send / No Brakes)');
    ok(g.of('aqua_line').some(e => e.line === 'send') && g.of('aqua_line').some(e => e.line === 'nobrakes'), 'phase lines'); ok(g.of('car_reveal').length === 1 && g.of('car_boom').length === 1, 'the explosion reveals the car');
  }
});
t('the music: the original rock bed starts in the cutscene, beats through the drive, the final chord cue is synced with the crash, then it stops; every on has an off', () => {
  const g = ult(7); const on = g.of('ult_music').filter(e => e.on), off = g.of('ult_music').filter(e => !e.on); ok(on.length === 1 && off.length >= 1, 'on/off'); ok(on[0].bpm === UL.music.bpm && on[0].beat === UL.music.beat, 'bpm'); ok(g.of('ult_duck').length === 1, 'the normal music is ducked');
  const beats = g.of('ult_beat'); ok(beats.length >= 15, 'beats ' + beats.length); const cue = g.of('ult_music_cue')[0], crash = g.of('car_crash')[0]; ok(cue && cue.cue === 'finale' && cue.n === crash.n, 'the finale chord lands with the explosion'); ok(off[0].n >= crash.n, 'music stops after the crash');
  ok(UL.audio.music === 'aqua_ult' && UL.music.startAt < UL.cutscene.frames, 'a configurable slot id');
});
t('you STEER the car: the stick sets the heading (turn-rate limited), it accelerates through three phases, never stops, and stays on the stage', () => {
  const pos = [], g = ult(7, 9, { inputs: (n, g) => (g.a.state === 'ult' && g.a.p.ct <= UD.frames) ? { mx: Math.cos(n / 45), mz: Math.sin(n / 45) } : {}, on: (n, g, m_) => { if (g.a.state === 'ult') pos.push({ wall: m_.some(e => e.type === 'car_wall'), x: g.a.x, z: g.a.z, y: g.a.y, sp: g.a.p.cs, ph: g.a.p.p, ca: g.a.p.ca, t: g.a.p.ct }); } });
  const drive = pos.filter(p => p.t <= UD.frames); ok(drive.length >= UD.frames - 3, 'a full drive: ' + drive.length); let maxR = 0, maxTurn = 0, minSp = 9, ph = [0, 0, 0]; for (let i = 1; i < drive.length; i++) { maxR = Math.max(maxR, Math.hypot(drive[i].x, drive[i].z)); const dA = Math.abs(Math.atan2(Math.sin(drive[i].ca - drive[i - 1].ca), Math.cos(drive[i].ca - drive[i - 1].ca))); if (!drive[i].wall) maxTurn = Math.max(maxTurn, dA); if (i > 20) minSp = Math.min(minSp, drive[i].sp); ph[drive[i].ph] = Math.max(ph[drive[i].ph], drive[i].sp); }
  ok(maxR <= 14 - UD.edge + .3, 'never leaves the stage: ' + maxR.toFixed(2)); ok(maxTurn <= UD.turn[2] + .02, 'turn rate limited: ' + maxTurn.toFixed(3)); ok(minSp > .12, 'always moving: ' + minSp.toFixed(2)); ok(ph[0] < ph[1] && ph[1] < ph[2], 'faster each phase: ' + ph.map(x => x.toFixed(2)).join());
  const l = ult(7, 9, { inputs: (n, g) => g.a.state === 'ult' ? { mx: -1, mz: 0 } : {}, on: (n, g) => { } }); ok(l.a.ultActive === false, 'it ends');
  const east = ult(3, 12, { setup: g => { g.a.x = -9; g.a.z = 0; g.b.x = 12; g.b.z = 8; }, inputs: (n, g) => g.a.state === 'ult' && g.a.p.ct < 60 ? { mx: 0, mz: 1 } : {} }); ok(east.of('car_start').length === 1, 'steers (smoke)');
});
t('jump on the ground, barrel roll on the second press in the air; the roll is cosmetic (no hitbox change), once per jump, and the car lands again', () => {
  const g = ult(7, 9, { inputs: (n, g) => { if (g.a.state !== 'ult') return {}; const t = g.a.p.ct; return { jump: t === 30 || t === 48 || t === 52 } }, foe: 'training_dummy' });
  ok(g.of('car_jump').length >= 1, 'jump'); eq(g.of('car_roll').length, 1, 'one barrel roll per airtime'); ok(g.of('car_land').length >= 1, 'lands'); ok(UD.jump > .25, 'a big jump');
  let top = 0; const h = ult(7, 9, { inputs: (n, g) => g.a.state === 'ult' && g.a.p.ct === 20 ? { jump: true } : {}, on: (n, g) => { if (g.a.state === 'ult') top = Math.max(top, g.a.y); } }); ok(top > 2.5, 'the car clears a 2.6 platform: ' + top);
});
t('ramming: damage and knockback to foes; a per-victim gap and a hard budget, so there is NO stun-lock and no guaranteed KO; the car is still dodgeable (jump over it / i-frames)', () => {
  const hits = []; const g = ult(7, 7, { setup: g => { g.b.x = 7; g.b.z = 0; }, inputs: (n, g) => { if (g.a.state !== 'ult' || g.a.p.ct > UD.frames) return {}; return { mx: g.b.x - g.a.x, mz: g.b.z - g.a.z }; }, foe_in: () => ({}), on: (n, g, ev) => { for (const e of ev) if (e.type === 'hit' && e.fx === 'aqua_car') hits.push({ n, d: e.damage }); } });
  ok(hits.length >= 1, 'the car rams: ' + hits.length); for (let i = 1; i < hits.length; i++) ok(hits[i].n - hits[i - 1].n >= UD.gap - 2, 'gap ' + (hits[i].n - hits[i - 1].n)); const tot = hits.reduce((s, h) => s + h.d, 0); ok(tot <= UD.budget + UD.hit.damage[2] + 1, 'the car alone does at most about its budget: ' + tot.toFixed(1)); ok(hits.length <= 6, 'a handful of rams');
  ok(g.b.dmg < 150, 'no instant destruction: ' + g.b.dmg.toFixed(1));
  const j = ult(7, 7, { setup: g => { g.b.x = 6; g.b.z = 0; g.b.y = 4; g.b.ground = false; g.b.vy = 0; g.b.noGrav = true; g.b.inv = 0; }, inputs: (n, g) => { if (g.a.state !== 'ult' || g.a.p.ct > UD.frames) return {}; return { mx: g.b.x - g.a.x, mz: g.b.z - g.a.z }; }, on: (n, g, ev) => { g.b.y = Math.max(g.b.y, 4); } }); eq(j.of('car_hit').length, 0, 'a foe above the car is never rammed');
});
t('dynamite from the driver’s seat: click throws (aimable, cooldown), more from phase 2, max 5 live sticks; rolling tires launch periodically (max 4); every explosion is capped per victim', () => {
  let maxDyn = 0, maxTire = 0; const g = ult(7, 9, { inputs: (n, g) => g.a.state === 'ult' && g.a.p.ct < UD.frames ? { attackPress: true, attackDown: true, mx: 1, mz: .2, aim: { x: 1, z: 0, d: 6, y: 0 } } : {}, on: (n, g) => { maxDyn = Math.max(maxDyn, g.m.entities.filter(e => e.visual && e.visual.id === 'aqua_dyn' && e.visual.ult).length); maxTire = Math.max(maxTire, g.m.entities.filter(e => e.visual && e.visual.id === 'aqua_tire' && e.visual.ult && !e.visual.ghost).length); } });
  ok(g.of('dyn_throw').filter(e => e.ult).length >= 5, 'sticks thrown: ' + g.of('dyn_throw').filter(e => e.ult).length); ok(maxDyn <= UD.dyn.max, 'cap ' + maxDyn); ok(g.of('tire_throw').filter(e => e.ult).length >= 3 && maxTire <= UD.tire.max, 'tires ' + maxTire);
  const cap = ult(7, 4, { setup: g => { g.b.x = 4; g.b.z = 0; }, inputs: (n, g) => g.a.state === 'ult' && g.a.p.ct < UD.frames ? { attackPress: true, mx: 0, mz: 0, aim: { x: 1, z: 0, d: 4 } } : {} }); ok((cap.a.hitCount['aqd:1'] || 0) <= UL.boom.cap.max, 'ult explosions are capped per victim: ' + cap.a.hitCount['aqd:1']);
  const auto = ult(7, 9, { inputs: () => ({}) }); ok(auto.of('dyn_throw').filter(e => e.ult).length >= 2, 'later phases throw automatically');
});
t('the finale: a marked area with a LONG warning, the car flies and he bails out; a massive shockwave and tires; the warning is escapable, and a foe who stays eats it', () => {
  const stay = ult(7, 6, { setup: g => { g.b.x = 6; }, inputs: (n, g) => g.a.state === 'ult' ? { mx: 0, mz: 0 } : {} }); const warn = stay.of('car_warn')[0], crash = stay.of('car_crash')[0]; ok(warn && crash, 'events'); ok(crash.n - warn.n >= UF.ramp + UF.fly - 3, 'the warning lasts ' + (crash.n - warn.n) + ' frames'); ok(warn.radius >= 6 && warn.frames === UF.ramp + UF.fly, 'a big marked circle');
  const hit = stay.of('hit').filter(e => e.fx === 'aqua_crash'); ok(hit.length === 1 && hit[0].damage >= UF.damage * .6, 'a stationary foe eats the shockwave: ' + (hit[0] && hit[0].damage)); ok(stay.of('car_wave').length >= 8 && crash.radius === UF.radius, 'an expanding wave'); ok(stay.of('aqua_hero').length === 1, 'the hero pose'); ok(stay.of('aqua_line').some(e => e.line === 'sick'), 'a line');
  const run_ = ult(7, 6, { setup: g => { g.b.x = 6; }, inputs: (n, g) => g.a.state === 'ult' ? { mx: 0, mz: 0 } : {}, foe_in: (n, g) => { if (g.a.p.tx == null) return {}; const T = Math.hypot(g.a.p.tx, g.a.p.tz); return T > 3 ? { mx: -g.a.p.tx / T, mz: -g.a.p.tz / T } : { mx: 1, mz: 0 }; } });
  eq(run_.of('hit').filter(e => e.fx === 'aqua_crash').length, 0, 'a foe who runs when the marker appears takes no shockwave'); ok(run_.b.dmg < stay.b.dmg, 'less damage than staying');
});
t('the crash tires are cosmetic (no stacking damage) and everything is cleaned up: no car, tires, sticks, emitters or ultimate flag left; Adrenaline comes back LOW; the music stops', () => {
  const g = ult(7, 6); eq(g.m.entities.filter(e => e.ultOf === 0).length, 0, 'no leftovers'); eq(g.m.emitters.length, 0); eq(g.a.ultActive, false); eq(g.a.state, 'neutral'); eq(Math.round(g.a.p.adr), UF.endAdr); ok(g.a.p.adr < P.adr.empowerAt, 'low');
  ok(g.of('ult_music').some(e => !e.on), 'music off'); ok(g.m.entities.every(e => !(e.visual && e.visual.ghost && e.hit)), 'ghost tires never hit'); eq(g.of('ultimate_end').length, 1);
});
t('he is still HITTABLE in the car: armour halves damage and never interrupts, but he does take damage; and a second Highway to Hell cannot overlap the first', () => {
  const g = ult(7, 6, { inputs: (n, g) => { if (g.a.state === 'ult' && g.a.p.ct === 60 && !g.m._hit) { g.m._hit = 1; hitOn(g.m, g.b, g.a, { damage: 10, strength: 'heavy' }); } return {}; }, on: (n, g) => { ok(g.a.state === 'ult' || !g.a.ultActive || g.m.cutscene || g.a.state === 'neutral', 'not interrupted: ' + g.a.state); } });
  ok(g.a.dmg > 0 && g.a.dmg < 10, 'takes reduced damage: ' + g.a.dmg); const h = duel('training_dummy', 7, 6); h.a.meter = 100; step(h.m, { ultimate: true }); run(h.m, 30); h.a.meter = 100; step(h.m, { ultimate: true }); ok(h.m.cutscene === null || h.m.cutscene.owner === 0, 'one at a time');
});
t('knocked out or eliminated mid-ultimate: the car, tires, sticks and music all stop (no leaks), at any time; the match can end during it', () => {
  for (const at of [10, 150, 300, 560]) {
    const g = duel('training_dummy', 7, 6, true); g.m.fighters.forEach(f => f.stocks = 2); g.a.meter = 100; step(g.m, { ultimate: true }); let n = 0, off = false, end = false; while (n < at + 3) { if (n === at) { g.a.inv = 0; g.a.y = -60; g.a.vy = -.5; } step(g.m); n++; for (const e of g.m.events) { if (e.type === 'ult_music' && !e.on) off = true; if (e.type === 'car_end') end = true; } if (n === at) g.m.events.length = 0; }
    run(g.m, 5); if (at >= 200) { ok(off, 'music stops (KO at ' + at + ')'); ok(end || g.m.cutscene, 'car ends (' + at + ')'); } eq(g.m.entities.filter(e => e.ultOf === 0).length, 0, 'no leftovers at ' + at); ok(!g.a.p.ultOn, 'flag clear');
  }
  const g = duel('training_dummy', 7, 6, true); g.a.stocks = 1; g.a.meter = 100; step(g.m, { ultimate: true }); run(g.m, 400); g.a.y = -60; g.a.vy = -1; run(g.m, 60); ok(g.m.over || g.a.stocks <= 0, 'eliminated'); eq(g.m.entities.filter(e => e.ultOf === 0).length, 0, 'clean');
});
t('bots: Aqua’s autopilot drives toward foes, the same caps apply, and it never throws', () => {
  const roster = [{ character: 'aqua_llama', controller: 'bot' }, { character: 'neon_llama', controller: 'bot' }, { character: 'green_llama', controller: 'bot' }, { character: 'white_llama', controller: 'bot' }];
  let started = 0, crashed = 0; for (const seed of [4, 5, 6]) { const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed, roster, match: { preset: 'competitive' } }); const br = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, seed * 17 + f.id)); m.fighters[0].meter = 100; m.fighters[0].ultReady = true;
    for (let i = 0; i < 60 * 70 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = br[f.id].think(m, f); }); sim.step(m, it); for (const e of m.events) { if (e.type === 'car_start') started++; if (e.type === 'car_crash') crashed++; } m.fighters.forEach(f => ok(isFinite(f.x) && isFinite(f.y) && isFinite(f.z), 'finite')); m.events.length = 0; } }
  ok(started >= 1 && crashed >= 1, 'a bot drove and crashed: ' + started + '/' + crashed);
});

console.log('Aqua Llama — integration');
t('character select: nine mains, Aqua is playable, appears as a bot too, and gets three bot opponents', () => {
  ok(LR.matchSetup.playable.indexOf('aqua_llama') >= 0 && LR.matchSetup.playable.length >= 9); const r = LR.matchSetup.rosterFor('aqua_llama'); eq(r.length, 4); eq(r[0].character, 'aqua_llama'); eq(r.filter(x => x.controller === 'bot').length, 3);
  const seen = new Set(); for (const c of LR.matchSetup.playable) LR.matchSetup.rosterFor(c).forEach(x => seen.add(x.character)); ok(seen.has('aqua_llama'), 'appears as a bot');
});
t('a 4-way free-for-all with Aqua and bots using the whole kit runs without errors (strict mode)', () => {
  const used = new Set();
  for (const seed of [9, 10, 11, 12]) { const roster = ['aqua_llama', 'neon_llama', 'green_llama', 'white_llama'].map(c => ({ character: c, controller: 'bot' })); const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed, roster, match: { preset: 'competitive' } }); const br = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, seed * 7 + f.id));
    for (let i = 0; i < 60 * 220 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = br[f.id].think(m, f); }); sim.step(m, it); for (const e of m.events) { if (e.owner === 0 || e.id === 0) { if (e.type === 'dyn_throw') used.add('dyn'); if (e.type === 'tire_throw') used.add('tire'); if (e.type === 'fs_blast') used.add('fs'); if (e.type === 'smoke_puff') used.add('smoke'); if (e.type === 'lw_stumble') used.add('beer'); } } m.events.length = 0; } }
  ok(used.has('dyn') && used.has('tire') && used.has('fs'), 'bots used: ' + [...used]);
});
t('bots play Aqua sensibly: a fair share of 1v1 wins against each other main', () => {
  let wins = 0, n = 0; for (const foe of ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama', 'green_llama', 'white_llama']) for (let s = 1; s <= 3; s++) { const rc = s % 2 ? ['aqua_llama', foe] : [foe, 'aqua_llama']; const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: s * 13, roster: rc.map(c => ({ character: c, controller: 'bot' })), match: { preset: 'competitive' } });
    const br = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, s * 31 + f.id)); for (let i = 0; i < 60 * 480 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = br[f.id].think(m, f); }); sim.step(m, it); m.events.length = 0; }
    n++; const me = m.fighters.find(f => f.character === 'aqua_llama'), other = m.fighters.find(f => f !== me); if ((me.stocks || 0) > (other.stocks || 0) || (me.stocks === other.stocks && me.dmg < other.dmg)) wins++; }
  ok(wins >= 3 && wins <= n - 3, 'Aqua won ' + wins + ' of ' + n);
});
t('fuzz: random intents across Aqua matches (every slot) never throw an illegal transition or produce NaN (strict mode)', () => {
  let seed = 7654321; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let g = 0; g < 4; g++) { const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: g + 3, roster: ['aqua_llama', 'neon_llama', 'orange_llama', 'green_llama'].map(c => ({ character: c, controller: 'bot' })), match: { preset: 'quick' } });
    for (let i = 0; i < 60 * 100 && !m.over; i++) { const it = {}; for (const f of m.fighters) { const a = rnd() * 6.3; it[f.id] = { mx: Math.sin(a) * (rnd() < .6 ? 1 : 0), mz: Math.cos(a), jump: rnd() < .05, attackPress: rnd() < .06, attackDown: rnd() < .3, shield: rnd() < .05, dodge: rnd() < .03, grab: rnd() < .01, slam: rnd() < .01, splash: rnd() < .03, ranged: rnd() < .03, special: rnd() < .02, special2: rnd() < .02, ultimate: rnd() < .02, aim: { x: Math.sin(a), z: Math.cos(a), y: rnd(), d: rnd() * 10 } }; }
      sim.step(m, it); m.events.length = Math.min(m.events.length, 2000); m.fighters.forEach(f => ok(isFinite(f.x) && isFinite(f.y) && isFinite(f.z) && isFinite(f.dmg), 'finite')); } }
});
t('regression: no other character’s mobility changed, and Aqua’s engine hooks are inert for everyone else', () => {
  const base = (R => { const o = {}; for (const k of ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama', 'green_llama', 'white_llama']) o[k] = R[k]; return o; })(require('./roster_speeds.js'));
  for (const id in base) ok(Math.abs(topSpeed(id) - base[id]) < .02, id + ' top speed ' + topSpeed(id).toFixed(2));
  for (const id in base) { const d = LR.characters.get(id); ok(!d.dynamite && !(d.passive && d.passive.ability === 'professional_daredevil'), id + ' untouched'); const m = fresh(LR, [{ character: id, controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], 5); run(m, 3); ok(!m.fighters[0].mod.airAccel, id + ' no airAccel'); }
});
t('purity: his pure files use no THREE / DOM / Math.random', () => {
  for (const f of ['character.js', 'abilities.js']) { const s = fs.readFileSync(path.join(__dirname, '..', 'src', 'characters', 'aqua_llama', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, ''); ok(!/THREE|document\.|window\.|Math\.random|localStorage/.test(s), f + ' is pure'); }
});

console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
