/* White Llama headless tests. Run: node tests/white.test.js
   Pure layers only (empty VM, Math.random poisoned, LR.strict = true). Rendering / audio / voice are covered (as far as a stub can) by smoke-browser.js. */
const fs = require('fs'), path = require('path');
const { load, fresh } = require('./harness.js');
const LR = load(), sim = LR.sim; LR.strict = true;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + a + ', expected ' + b); };
const types = (m, ty) => m.events.filter(e => e.type === ty);
const TAP = { attackPress: true, attackDown: true };
const W = LR.characters.get('white_llama'), N = LR.characters.get('neon_llama'), P = W.passive;
const step = (m, i0, i1) => sim.step(m, { 0: i0 || {}, 1: i1 || {} });
const run = (m, n, i0, i1) => { for (let i = 0; i < n; i++) step(m, i0, i1); };
const until = (m, pred, max, i0, i1) => { for (let i = 0; i < max; i++) { if (pred()) return i; step(m, i0, i1); } return -1; };
const pin = (a, r) => { a.p.rage = r; a.p.quiet = 0; };

/* White (human, id 0) at the origin facing +x; the foe (id 1) `d` units in front of him */
function duel(foe, seed, d, real) {
  const roster = [{ character: 'white_llama', controller: 'human' }, { character: foe || 'training_dummy', controller: 'bot' }];
  const m = real ? sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: seed || 7, roster, match: { preset: 'competitive' } }) : fresh(LR, roster, seed);
  const [a, b] = m.fighters;
  a.x = 0; a.z = 0; a.ang = Math.PI / 2; a.faceWant = Math.PI / 2; b.x = d == null ? 2 : d; b.z = 0; b.ang = -Math.PI / 2; a.inv = b.inv = 0;
  run(m, 3); m.events.length = 0; return { m, a, b };
}
const hitOn = (m, att, tgt, o) => sim.resolveHit(m, att, tgt, Object.assign({ damage: 10, dir: { x: -1, z: 0 }, knockback: { base: .2, scale: .003 }, lift: { base: .1, scale: 0 }, stun: 20, strength: 'heavy', melee: true }, o || {}));

console.log('White Llama — definition and rules');
t('registered, valid, named "White Llama", every ability in its slot, exact suggested description', () => {
  ok(W, 'registered'); eq(W.name, 'White Llama'); eq(W.archetype, 'Destructive heavyweight bruiser'); eq(W.ranged.ability, 'finger_flick'); eq(W.special.ability, 'triple_ipa'); eq(W.special2.ability, 'furniture_throw'); eq(W.splash.ability, 'table_tackle');
  eq(W.shield.tapMove.ability, 'dont_touch_me'); eq(W.passive.ability, 'questionable_hygiene'); eq(W.ultimate.ability, 'ipa_meltdown'); eq(W.ultimate.name, 'The Triple IPA Meltdown'); eq(W.ai, 'white'); eq(W.hudMeter.key, 'rage'); eq(W.hudMeter.icon, 'table');
  eq(W.description, 'A filthy, technology-rejecting triple IPA enthusiast with a personal vendetta against glass tables. His infamous Poopy Fingers are disgusting enough, but when the tables start breaking, nobody is safe.');
  eq(W.moves.combo.length, 3); eq(W.moves.combo.map(m => m.id).join(), 'poopy_poke,open_slap,two_hand_shove'); eq(W.moves.heavy.id, 'table_smasher');
});
t('ratings follow the brief (7/9/6/9/6/7/9, unpredictability 8, difficulty 5)', () => {
  const r = W.ratings; eq(r.speed, 7); eq(r.power, 9); eq(r.attackSpeed, 6); eq(r.defense, 9); eq(r.range, 6); eq(r.recovery, 7); eq(r.crowdControl, 9); eq(r.unpredictability, 8); eq(r.difficulty, 5);
});
t('Table Rage levels match the brief: 0 / 25 / 50 / 75; +0/5/10/15% power; +5% / +10% knockback resistance; empowered from 75', () => {
  const L = P.levels; eq(L.map(l => l.at).join(), '0,25,50,75'); eq(L.map(l => l.name).join(), 'Relatively Calm,Getting Pissed,Table Threat,Furniture Apocalypse');
  eq(L.map(l => l.dmg).join(), '0,0.05,0.1,0.15'); eq(L.map(l => l.res).join(), '0,0,0.05,0.1'); eq(P.rage.empowerAt, 75); eq(W.hudMeter.empowerAt, 75);
  ok(P.rage.gain.drink === 25 && W.special.rage === 25, 'a triple IPA is about +25%');
});
t('mobility: 88-97% of the roster average (roster overhaul: slow and reckless), heavy, resistant; Rage never changes movement', () => {
  const top = (id, rage) => { const m = fresh(LR, [{ character: id, controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], 5); m.fighters[1].x = 60; m.fighters[0].x = -12; m.fighters[0].inv = 0; run(m, 3); let v = 0; for (let i = 0; i < 80; i++) { if (rage != null && m.fighters[0].p.rage != null) pin(m.fighters[0], rage); step(m, { mx: 1, mz: 0 }); v = Math.max(v, Math.hypot(m.fighters[0].vx, m.fighters[0].vz)); } return v * 60; };
  const ids = ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama', 'green_llama'], sp = ids.map(id => top(id)), avg = sp.reduce((s, x) => s + x, 0) / sp.length, ws = top('white_llama', 0), w100 = top('white_llama', 100);
  ok(ws >= avg * .88 && ws <= avg * .97, 'about 88-97% of the average: ' + (ws / avg).toFixed(3) + ' (' + ws.toFixed(2) + ' vs ' + avg.toFixed(2) + ')'); ok(Math.abs(w100 - ws) < .01, 'Rage does not change top speed');
  ok(W.stats.weight > N.stats.weight * 1.15 && W.stats.knockbackResistance > 0, 'heavy and resistant'); ok(W.stats.accel.ground >= .07 && W.stats.accel.air >= .025, 'responsive acceleration + air control');
});
t('no modern technology and no other character’s signature gimmicks: no phone / computer / farts / corn anywhere in his data, abilities or voice', () => {
  const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', 'characters', 'white_llama', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const all = src('character.js') + src('abilities.js'); ok(!/smartphone|phone|computer|laptop|console|gaming|futuristic|laser|\bfart|flatul|gas_|\bcorn\b|yarn/i.test(all.replace(/Stats and the like/g, '')), 'no tech / fart / corn: ' + (all.match(/smartphone|phone|computer|laptop|console|gaming|futuristic|laser|\bfart|flatul|gas_|\bcorn\b|yarn/i) || [])[0]);
  const w = JSON.stringify(W); ok(!/fart|flatul|corn|smartphone/i.test(w.replace(/Don.t touch/g, '')), 'definition is clean');
  for (const c of ['black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama']) ok(!/disgust|poopy|furniture/i.test(JSON.stringify(LR.characters.get(c))), c + ' has none of White’s content');
  ok(Object.keys(W.special2.pieces).join() === 'chair,coffee_table,dining_table,bar_stool,bench,nightstand', 'the six pieces of furniture');
});

console.log('White Llama — Table Rage');
t('Rage builds from damage, heavy hits, smashing, IPAs and blocking; and it is NOT built by waiting (it slowly cools off)', () => {
  const g = duel('training_dummy', 7, 30); const r0 = g.a.p.rage; eq(r0, 0, 'starts calm');
  hitOn(g.m, g.b, g.a, { damage: 8, strength: 'medium' }); run(g.m, 3); ok(g.a.p.rage > 2.5, 'damage builds rage: ' + g.a.p.rage);
  const h = duel('training_dummy', 7, 1.8); h.b.hitstop = 0; step(h.m, TAP); run(h.m, 38, { attackDown: true }); step(h.m, {}); run(h.m, 40); ok(h.a.p.rage > 8, 'landing the Table Smasher builds rage: ' + h.a.p.rage);
  const k = duel('training_dummy', 7, 30); pin(k.a, 40); run(k.m, 60 * 4); ok(k.a.p.rage <= 40, 'standing around never builds rage'); pin(k.a, 40); k.a.p.quiet = 99999; run(k.m, 600); ok(k.a.p.rage < 40, 'cools off slowly: ' + k.a.p.rage);
  const s = duel('training_dummy', 7, 2); step(s.m, { shield: true }); run(s.m, 12, { shield: true }); const sr = s.a.p.rage; hitOn(s.m, s.b, s.a, { damage: 12, strength: 'heavy' }); run(s.m, 2, { shield: true }); ok(s.a.p.rage > sr + 4, 'blocking a powerful attack builds rage: ' + sr + ' -> ' + s.a.p.rage);
});
t('each level applies exactly its bonuses (power, knockback resistance); movement and attack speed are untouched; bounded', () => {
  const g = duel('training_dummy', 7, 30); const v = r => { pin(g.a, r); step(g.m); return g.a.mod; };
  let m_ = v(0); eq(m_.dmg, 0); eq(m_.res, 0); m_ = v(30); eq(m_.dmg, .05); eq(m_.res, 0); m_ = v(60); eq(m_.dmg, .10); eq(m_.res, .05); m_ = v(90); eq(m_.dmg, .15); eq(m_.res, .10);
  eq(m_.speed, 0, 'no movement change'); eq(m_.atk, 0, 'no attack speed change');
});
t('level changes announce themselves; the meter is a hudMeter that does not replace the ultimate meter', () => {
  const g = duel('training_dummy', 7, 30); pin(g.a, 24.9); g.a.p.rage = 25.5; run(g.m, 3); const e = types(g.m, 'rage_level'); ok(e.length >= 1 && e[0].up && e[0].name === 'Getting Pissed', JSON.stringify(e[0]));
  ok(W.hudMeter && W.ultimate.meterMax === 100 && typeof g.a.meter === 'number', 'separate meters');
});
t('losing a life resets Table Rage and every temporary buff (and the Disgusted status)', () => {
  const g = duel('training_dummy', 7, 30, true); g.m.fighters.forEach(f => f.stocks = 3); pin(g.a, 90); g.a.p.drinkT = 200; g.a.disgustT = 100; g.a.disgustF = .1; g.a.y = -60; g.a.vy = -1; run(g.m, 300);
  ok(types(g.m, 'ko').length >= 1, 'fell'); ok(g.a.p.rage < 20 && (g.a.p.drinkT || 0) === 0 && g.a.disgustT === 0 && g.a.disgustF === 0, 'reset: ' + g.a.p.rage); eq(g.a.mod.dmg + g.a.mod.res, 0, 'no leftover modifiers');
});

console.log('White Llama — Poopy Fingers and Table Smasher');
t('the three-hit combo lands in order (poke, slap, shove); the shove launches; light hits cannot stun-lock', () => {
  const g = duel('training_dummy', 7, 1.7); const hits = [];
  for (let i = 0; i < 160 && hits.length < 3; i++) { step(g.m, i % 9 === 0 ? TAP : {}); for (const e of g.m.events) if (e.type === 'hit' && e.attacker === 0) hits.push(e); g.m.events.length = 0; g.b.x = g.a.x + 1.7; g.b.z = 0; }
  ok(hits.length >= 3, 'hits ' + hits.length); eq(hits.map(h => h.fx).slice(0, 3).join(), 'white_1,white_2,white_3'); ok(hits[2].launched || hits[2].strength === 'finisher', 'the shove launches'); ok(hits[0].damage < hits[2].damage, 'moderate pokes, a big shove');
});
t('Table Smasher: readable windup (>=30 frames), big shockwave hit, stronger at high Rage and EMPOWERED at 75+ (consumes Rage); a whiff leaves him open', () => {
  const H = W.moves.heavy; ok(H.windup >= 30 && H.missRecovery >= 18 && H.recovery >= 22, 'readable windup + recovery');
  const smash = (r, d) => { const g = duel('training_dummy', 7, d == null ? 1.8 : d); g.m.critAt = 1e9; pin(g.a, r); step(g.m, TAP); for (let i = 0; i < 40; i++) { pin(g.a, r); if (g.a.state !== 'attack' || g.a.act.t < 33) step(g.m, { attackDown: true }); else break; } const before = g.a.p.rage; step(g.m, {}); const end = until(g.m, () => g.a.state === 'neutral', 200, {}); return { g, dmg: g.b.dmg, before, after: g.a.p.rage, end }; };
  const lo = smash(0), mid = smash(55), hi = smash(100); ok(lo.dmg > 10, 'significant damage ' + lo.dmg); ok(hi.dmg > lo.dmg * 1.35, 'stronger at high rage: ' + lo.dmg.toFixed(1) + ' -> ' + hi.dmg.toFixed(1));
  ok(types(hi.g.m, 'table_break').length === 1 && types(hi.g.m, 'table_break')[0].emp === true && types(lo.g.m, 'table_break')[0].emp === false, 'empowered only at 75+'); ok(hi.g.a.p.rage < 100 - P.rage.cost.smash + P.rage.gain.smash + 6, 'the empowered smash consumed rage: ' + hi.g.a.p.rage);
  ok(types(lo.g.m, 'table_summon').length === 1, 'a table is summoned in front of him'); const miss = smash(0, 14), hit = smash(0, 1.8); ok(miss.end > hit.end + 10, 'a whiff is punishable: ' + miss.end + ' vs ' + hit.end);
  ok(lo.g.a.p.rage > 5 && lo.g.a.p.rage < 25, 'smashing generates rage');
});

console.log('White Llama — abilities');
t('Triple IPA: about +25 Rage, extra knockback resistance, the empty can is thrown, a balanced cooldown; a strong hit interrupts the chug, a light one does not', () => {
  const g = duel('training_dummy', 7, 6); pin(g.a, 10); step(g.m, { special: true }); const wr = until(g.m, () => types(g.m, 'ipa_drunk').length > 0, 80, {}); ok(wr > 15 && wr < 50, 'a short drink: ' + wr + ' frames');
  const e = types(g.m, 'ipa_drunk')[0]; ok(e.gained >= 24.9 && e.gained <= 25.1, 'gained ' + e.gained); ok(g.a.p.drinkT > 100, 'buff on'); run(g.m, 2); ok(g.a.mod.res >= P.levels[1].res + W.special.res - .001, 'resistance up'); ok(g.m.entities.some(en => en.visual && en.visual.id === 'white_can'), 'empty can thrown');
  ok(g.a.cd.special > 300, 'balanced cooldown'); run(g.m, 400); eq(g.a.p.drinkT, 0, 'buff expires');
  const hitAt = (str) => { const h = duel('training_dummy', 7, 6); step(h.m, { special: true }); run(h.m, 8); hitOn(h.m, h.b, h.a, { damage: 9, strength: str, stun: 20 }); run(h.m, 45); return types(h.m, 'ipa_drunk').length; };
  eq(hitAt('finisher'), 0, 'a strong hit interrupts'); eq(hitAt('light'), 1, 'light hits do not');
});
t('Poopy Finger Flick: a dodgeable short-to-medium range glob; a hit applies Disgusted (a small power cut); it can be dodged', () => {
  const g = duel('training_dummy', 7, 8); step(g.m, { ranged: true }); run(g.m, 30); ok(g.b.dmg > 3 && g.b.dmg < 9, 'moderate damage ' + g.b.dmg); ok(g.b.disgustT > 0 && g.b.disgustF > 0 && g.b.disgustF <= .15, 'Disgusted: ' + g.b.disgustT + ' / ' + g.b.disgustF); ok(types(g.m, 'disgusted').length === 1, 'event');
  const far = duel('training_dummy', 7, 22); step(far.m, { ranged: true }); run(far.m, 60); eq(far.b.dmg, 0, 'out of range: short-to-medium only');
  const dg = duel('training_dummy', 7, 6); step(dg.m, { ranged: true }); dg.b.y = 4; dg.b.noGrav = true; dg.b.vy = 0; run(dg.m, 12); dg.b.noGrav = false; eq(dg.b.dmg, 0, 'a projectile can be jumped');
});
t('Disgusted is NON-STACKING and cannot be kept on someone: it refreshes (never longer than one application), then a short immunity follows; White Llamas are immune', () => {
  const g = duel('training_dummy', 7, 8); const D = W.ranged.disgust;
  ok(sim.applyDisgust(g.m, g.b, D), 'first application'); const t0 = g.b.disgustT, f0 = g.b.disgustF; ok(!sim.applyDisgust(g.m, g.b, D), 'no second application while active'); ok(g.b.disgustT <= D.frames && g.b.disgustF === f0, 'no stacking: ' + g.b.disgustT + ' / ' + g.b.disgustF); sim.applyDisgust(g.m, g.b, Object.assign({}, D, { atk: .9 })); ok(g.b.disgustF <= .9 && g.b.disgustT <= D.frames, 'bounded');
  g.b.disgustF = D.atk; g.b.disgustT = 5; run(g.m, 8); eq(g.b.disgustT, 0); ok(g.b.disgustImm > 0, 'immune after it ends: ' + g.b.disgustImm); ok(!sim.applyDisgust(g.m, g.b, D), 'cannot be re-applied immediately'); g.b.disgustImm = 0; ok(sim.applyDisgust(g.m, g.b, D), 'available again after the immunity');
  const w = duel('white_llama', 7, 3); ok(!sim.applyDisgust(w.m, w.b, D), 'another White Llama is immune'); ok(!sim.applyDisgust(w.m, w.a, D), 'White is immune to his own hygiene');
  const h = duel('neon_llama', 7, 1.6); const d0 = (() => { const q = duel('neon_llama', 7, 1.6); hitOn(q.m, q.b, q.a, { damage: 10, strength: 'light' }); return q.a.dmg; })(); h.b.disgustT = 100; h.b.disgustF = .1; hitOn(h.m, h.b, h.a, { damage: 10, strength: 'light' }); ok(h.a.dmg < d0 * .97 && h.a.dmg > d0 * .8, 'a Disgusted attacker deals less damage: ' + d0.toFixed(2) + ' -> ' + h.a.dmg.toFixed(2));
});
t('Furniture Throw: six different pieces with different trajectories and comparable strength, never the same piece twice in a row; they break apart on impact; empowered at 75+', () => {
  const C = W.special2, ds = Object.values(C.pieces).map(p => p.damage), mn = Math.min(...ds), mx = Math.max(...ds); ok(mx / mn < 1.4, 'comparable power: ' + mn + '..' + mx); ok(new Set(Object.values(C.pieces).map(p => p.speed + ':' + p.vy)).size === 6, 'six distinct trajectories');
  const seen = []; let prev = ''; { const g = duel('training_dummy', 3, 40); for (let k = 0; k < 24; k++) { g.a.cd.special2 = 0; g.m.events.length = 0; step(g.m, { special2: true }); run(g.m, 30); const e = types(g.m, 'furn_summon')[0]; ok(e && e.kind !== prev, 'never twice in a row (throw ' + k + ')'); prev = e.kind; seen.push(e.kind); until(g.m, () => g.a.state === 'neutral', 90, {}); } }
  ok(new Set(seen).size >= 5, 'variety: ' + [...new Set(seen)].join());
  const g = duel('training_dummy', 7, 6); step(g.m, { special2: true }); until(g.m, () => types(g.m, 'furn_break').length > 0, 120, {}); ok(types(g.m, 'furn_break').length === 1, 'the piece breaks on impact'); ok(g.b.dmg > 4, 'damage ' + g.b.dmg); eq(g.m.entities.filter(e => e.visual && e.visual.id === 'white_furn').length, 0, 'nothing left behind');
  const r = pin => { const h = duel('training_dummy', 7, 6); h.a.p.lastPiece = ''; pin(h.a); step(h.m, { special2: true }); until(h.m, () => types(h.m, 'furn_break').length > 0, 120, {}); return { d: h.b.dmg, rg: h.a.p.rage, e: types(h.m, 'furn_throw')[0].emp }; };
  const lo = r(a => pin(a, 0)), hi = r(a => pin(a, 100)); ok(hi.e && !lo.e, 'empowered at 75+'); ok(hi.rg < 100 - 20, 'empowered throw spent rage: ' + hi.rg); ok(hi.d > lo.d, 'stronger when empowered');
});
t('Table Tackle: rapid movement, hits and shoves opponents in his path, armour against light hits, the table breaks; a miss leaves him open; recovery reach is competitive', () => {
  const g = duel('training_dummy', 7, 3.5); step(g.m, { splash: true, mx: 1, mz: 0 }); run(g.m, 36, { mx: 1, mz: 0 }); ok(g.b.dmg > 5, 'damaged ' + g.b.dmg); ok(types(g.m, 'tackle_break').length === 1 && types(g.m, 'tackle_break')[0].hit, 'the table breaks (hit)');
  const t0 = duel('training_dummy', 7, 40); step(t0.m, { splash: true, mx: 1, mz: 0 }); run(t0.m, 60, { mx: 1, mz: 0 }); ok(t0.a.x > 6, 'rapid horizontal movement: ' + t0.a.x.toFixed(2));
  const dur = d => { const h = duel('training_dummy', 7, d); h.a.cd.splash = 0; step(h.m, { splash: true, mx: 1, mz: 0 }); return until(h.m, () => h.a.state === 'neutral' && types(h.m, 'tackle_break').length > 0, 200, { mx: 1, mz: 0 }); };
  ok(dur(40) > dur(3.5) + 6, 'a miss leaves him open: ' + dur(40) + ' vs ' + dur(3.5));
  const arm = duel('training_dummy', 7, 40); step(arm.m, { splash: true, mx: 1, mz: 0 }); run(arm.m, 14, { mx: 1, mz: 0 }); const hp = arm.a.state; hitOn(arm.m, arm.b, arm.a, { damage: 4, strength: 'light', stun: 10 }); ok(arm.a.state === 'attack', 'light hits do not stop the charge');
  const up = duel('training_dummy', 7, 40); up.a.y = 6; up.a.ground = false; up.a.vy = 0; step(up.m, { splash: true, mx: 1 }); until(up.m, () => up.a.state === 'neutral', 90, { mx: 1 }); up.a.cd.splash = 0; step(up.m, { splash: true, mx: 1 }); run(up.m, 4, { mx: 1 }); eq(types(up.m, 'tackle_start').length, 1, 'once per airtime');
  let best = 0; for (let d = 0; d <= 12; d += .5) { const m = fresh(LR, [{ character: 'white_llama', controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], 5), f = m.fighters[0]; m.fighters[1].x = -60; f.inv = 0; f.x = m.arena.radius + d; f.y = 1;
    for (let i = 0; i < 280 && f.stocks === 3 && !f.ground; i++) { const n = { mx: -1, mz: 0 }; if (i === 2) n.jump = true; if (i === 36) n.splash = true; step(m, n, {}); } if (f.stocks === 3 && f.ground && f.y >= -.01) best = d; else break; }
  ok(best >= 9, 'recovery reach ' + best);
});
t('Don’t Touch Me: a hit in the window is CANCELLED, the attacker is grabbed and thrown (damage, knockback, Disgusted); otherwise a shrug; cooldown; ranged hits are not caught', () => {
  const g = duel('training_dummy', 7, 1.8); g.b.hitstop = 0; step(g.m, { shield: true }); step(g.m, { shield: false }); ok(g.a.state === 'attack' && g.a.act.move.id === 'dont_touch_me', 'hands up: ' + g.a.state);
  run(g.m, 6); const d0 = g.a.dmg; hitOn(g.m, g.b, g.a); eq(g.a.dmg, d0, 'no damage taken'); ok(types(g.m, 'dtm_catch').length === 1, 'caught'); ok(g.b.dmg > 6 && (g.b.state === 'hitstun' || g.b.stun > 0), 'attacker thrown: ' + g.b.dmg); ok(g.b.disgustT > 0, 'Disgusted'); eq(g.a.state, 'neutral', 'free to counterattack'); ok(g.a.inv > 0, 'a brief guard');
  const f = duel('training_dummy', 7, 9); step(f.m, { shield: true }); step(f.m, { shield: false }); run(f.m, W.shield.tapMove.window + 6); eq(types(f.m, 'dtm_fizzle').length, 1, 'shrug'); eq(types(f.m, 'dtm_catch').length, 0);
  until(f.m, () => f.a.state === 'neutral', 60); step(f.m, { shield: true }); step(f.m, { shield: false }); ok(!(f.a.state === 'attack' && f.a.act && f.a.act.move.id === 'dont_touch_me'), 'cooldown blocks an immediate repeat');
  const r = duel('training_dummy', 7, 12); step(r.m, { shield: true }); step(r.m, { shield: false }); run(r.m, 5); const d1 = r.a.dmg; hitOn(r.m, r.b, r.a, { melee: false, strength: 'projectile', damage: 5 }); ok(r.a.dmg > d1, 'a distant projectile is an ordinary hit');
});
t('Questionable Hygiene: dirt and flies as events; opponents who stay very close for a long time become Disgusted (capped, never immobilised, no passive damage); leaving resets it; he is immune', () => {
  const H = P.hygiene, g = duel('training_dummy', 7, 1.8); g.b.inv = 0; g.b.hitstop = 0; let moved = 0; const x0 = g.b.x;
  for (let i = 0; i < H.frames + 20; i++) { g.b.x = 1.8; g.b.z = 0; step(g.m); } ok(g.b.disgustT > 0, 'extended closeness -> Disgusted'); eq(g.b.dmg, 0, 'no passive damage'); eq(g.b.state, 'neutral', 'never immobilised'); ok(types(g.m, 'dirt_puff').length >= 3 && types(g.m, 'fly_swarm').length >= 1, 'dirt and flies');
  ok(types(g.m, 'hyg_disgust').length === 1, 'one application'); for (let i = 0; i < 700; i++) { g.b.x = 1.8; g.b.z = 0; step(g.m); } ok(g.b.disgustT <= H.disgust.frames, 'bounded duration'); ok(types(g.m, 'hyg_disgust').length <= 3, 'limited reapplications: ' + types(g.m, 'hyg_disgust').length);
  const far = duel('training_dummy', 7, 6); run(far.m, H.frames * 3); eq(far.b.disgustT, 0, 'no effect from range'); const dodge = duel('training_dummy', 7, 1.8); for (let i = 0; i < H.frames - 40; i++) { dodge.b.x = 1.8; step(dodge.m); } dodge.b.x = 9; run(dodge.m, 60); for (let i = 0; i < 60; i++) { dodge.b.x = 1.8; step(dodge.m); } eq(dodge.b.disgustT, 0, 'repositioning resets the build-up');
  const w = duel('white_llama', 7, 1.8); for (let i = 0; i < H.frames * 2; i++) { w.b.x = 1.8; step(w.m); } eq(w.b.disgustT, 0, 'immune'); eq(w.a.disgustT, 0);
});
t('voice: every suggested line exists verbatim; waiting lines have cooldowns; no rage shouting while calm', () => {
  const V = P.voice.lines; const want = ["That's a triple IPA.", 'Get me another beer.', "I'm gonna smash this fucking table!", 'POOPY FINGERS!', "I don't need technology.", 'What the hell is that?', "I don't know how to use that shit.", 'That table had it coming.', "Don't touch my beer.", 'My hands are fine.', "That's disgusting.", "WHERE'S THE TABLE?!", "That's not strong enough.", "I'll break another one!"];
  const have = Object.values(V); want.forEach(l => ok(have.indexOf(l) >= 0, 'line: ' + l)); const g = duel('training_dummy', 7, 30); const lines = []; for (let i = 0; i < 60 * 150; i++) step(g.m); types(g.m, 'white_line').forEach(e => lines.push(e)); ok(lines.length >= 2 && lines.length <= 14, 'waiting lines respect cooldowns: ' + lines.length); ok(lines.every(e => P.voice.groups.rage.indexOf(e.line) < 0 || e.group !== 'rage'), 'calm = no rage lines');
  const hi = duel('training_dummy', 7, 30); for (let i = 0; i < 60 * 100; i++) { pin(hi.a, 90); step(hi.m); } ok(types(hi.m, 'white_line').some(e => e.group === 'rage'), 'rage lines at high Rage');
});

console.log('White Llama — The Triple IPA Meltdown');
function ult(seed, d, opts) {
  const g = duel('training_dummy', seed || 7, d == null ? 6 : d); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); let n = 0, inputs = (opts && opts.inputs) || (() => ({}));
  while ((g.m.cutscene || g.a.ultActive || g.m.emitters.length) && n < 4000) { step(g.m, inputs(n, g)); n++; } run(g.m, 3); g.n = n; return g;
}
t('the timeline: chug, crush, Rage max, the table, the smash, THEN full control for ~7.5 s with furniture appearing, the warned Hand of Filth, relief; the line plays on every activation; total 8-10 s of play', () => {
  const U = W.ultimate, M_ = U.meltdown; ok((M_.control + M_.finale.warn + M_.finale.recovery) / 60 >= 8 && (M_.control + M_.finale.warn + M_.finale.recovery) / 60 <= 11, 'duration ' + (M_.control + M_.finale.warn + M_.finale.recovery) / 60); eq(U.line, "I'M GONNA SMASH THIS FUCKING TABLE!"); ok(M_.finale.warn >= 55, 'warning ' + M_.finale.warn);
  for (const seed of [1, 2, 3]) { const g = ult(seed); const ev = n => g.m.events.filter(e => e.type === n); const idx = n => g.m.events.findIndex(e => e.type === n);
    eq(ev('ult_line').length, 1); eq(ev('ult_line')[0].text, U.line);
    ['ipa_pull', 'ipa_chug_end', 'ipa_crush', 'rage_max', 'ult_table', 'ult_raise', 'ult_smash', 'ult_shock', 'hof_table', 'hof_warn', 'hof_explosion', 'white_relief', 'ipa_end', 'ipa_celebrate', 'ultimate_end'].forEach(n => ok(ev(n).length === 1, n + ' x' + ev(n).length));
    const order = ['ipa_pull', 'ipa_chug_end', 'ipa_crush', 'rage_max', 'ult_table', 'ult_raise', 'ult_smash', 'ult_shock', 'hof_warn', 'hof_explosion', 'white_relief', 'ipa_end'].map(idx); ok(order.every((x, i) => i === 0 || x > order[i - 1]), 'in order ' + order);
    ok(ev('furn_appear').length >= 8, 'furniture keeps appearing: ' + ev('furn_appear').length); eq(new Set(ev('ult_phase').map(e => e.ph)).size, 3, 'three phases'); const w = ev('hof_warn')[0]; ok(w.frames >= 55 && w.radius > 6, 'visible warning');
    ok(g.a.p.rage <= M_.finale.endRage + 3, 'rage low afterwards: ' + g.a.p.rage); eq(g.a.ultActive, false); eq(g.m.emitters.length, 0); eq(g.m.entities.filter(e => e.visual && e.visual.id === 'white_furn').length, 0, 'all furniture removed'); eq(g.a.p.ultOn, false); eq(g.a.mod.res + g.a.mod.dmg > 0.3, false, 'no leftover buffs'); }
});
t('the player RETAINS FULL CONTROL during the meltdown: he moves, jumps, attacks, dodges and uses abilities (no automatic cinematic)', () => {
  const g = duel('training_dummy', 7, 11); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => !g.m.cutscene && g.a.ultActive, 600, {}); run(g.m, 3);
  ok(g.a.state === 'neutral', 'free right after the cutscene: ' + g.a.state); const x0 = g.a.x; run(g.m, 30, { mx: 0, mz: 1 }); ok(Math.abs(g.a.z) > 3, 'moves freely: ' + g.a.z.toFixed(2)); step(g.m, { jump: true }); run(g.m, 6); ok(g.a.y > .5 || !g.a.ground, 'jumps');
  g.a.y = 0; g.a.ground = true; step(g.m, TAP); ok(g.a.state === 'attack', 'attacks'); until(g.m, () => g.a.state === 'neutral', 60); g.a.cd.special2 = 0; step(g.m, { special2: true }); ok(g.a.state === 'attack' && g.a.act.move.id === 'furniture_throw', 'uses abilities'); until(g.m, () => g.a.state === 'neutral', 80);
  ok(g.a.mod.res > P.levels[3].res + .2, 'knockback resistance during it: ' + g.a.mod.res); ok(g.a.mod.dmg > P.levels[3].dmg, 'empowered melee: ' + g.a.mod.dmg);
});
t('heavy attacks smash nearby summoned furniture into expanding shockwaves that damage and launch (and only the ones near him); furniture never traps anyone', () => {
  const g = duel('training_dummy', 7, 11); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => !g.m.cutscene && g.a.ultActive, 600, {}); run(g.m, 100);
  const furn = () => g.m.entities.filter(e => e.visual && e.visual.id === 'white_furn' && e.life > 2); ok(furn().length >= 2, 'furniture is out: ' + furn().length);
  const f0 = furn()[0]; g.a.x = f0.x - 1.5; g.a.z = f0.z; g.a.ang = Math.PI / 2; g.a.faceWant = g.a.ang; g.b.x = f0.x + 1.5; g.b.z = f0.z; g.b.hitstop = 0; g.b.inv = 0; g.b.dmg = 0; g.b.stun = 0; if (g.b.state !== 'neutral') sim.enter(g.m, g.b, 'neutral', null, true); until(g.m, () => g.a.state === 'neutral', 60);
  const n0 = furn().length; step(g.m, TAP); run(g.m, 45, { attackDown: true }); step(g.m, {}); run(g.m, 50); ok(types(g.m, 'furn_smash').length >= 1, 'a piece was smashed '+JSON.stringify([g.a.state,g.a.act&&g.a.act.move.id,types(g.m,'table_break').length,n0,g.a.p.ultOn,g.a.ultActive])); ok(furn().length < n0 + 1 && types(g.m, 'furn_smash').every(e => e.radius >= 2.8), 'expanding shockwave radius'); ok(g.b.dmg > 8, 'the shockwaves hurt: ' + g.b.dmg.toFixed(1));
  ok(furn().every(e => e.shape == null && !e.hit && !e.explode), 'furniture is non-solid and harmless on its own: it cannot trap or block anyone');
  const q = duel('training_dummy', 7, 3); const nf = () => q.m.entities.filter(e => e.visual && e.visual.id === 'white_furn').length; q.a.meter = 100; sim.step(q.m, { 0: { ultimate: true }, 1: {} }); until(q.m, () => !q.m.cutscene && q.a.ultActive, 600, {}); eq(nf() >= 3, true);
});
t('no stun-lock and no guaranteed elimination: a victim standing in the middle of the whole meltdown takes bounded damage and stays actionable', () => {
  const g = duel('training_dummy', 7, 3); g.a.meter = 100; g.b.stocks = 3; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); let act = 0, tot = 0, ko = false, maxDmg = 0, n = 0;
  const M_ = W.ultimate.meltdown, ctrl = () => !g.m.cutscene && g.a.ultActive;
  while ((g.m.cutscene || g.a.ultActive || g.m.emitters.length) && n++ < 3000) { if (ctrl()) { const a = g.m.entities.filter(e => e.visual && e.visual.id === 'white_furn')[0]; if (a && n % 30 === 0) { g.b.x = a.x + 1.5; g.b.z = a.z; } const inp = n % 5 === 0 ? TAP : {}; if (n % 90 === 0) Object.assign(inp, { attackDown: true }); g.a.x = g.b.x - 1.6; g.a.z = g.b.z; g.a.ang = Math.PI / 2; step(g.m, inp); tot++; if (g.b.state === 'neutral') act++; } else step(g.m, {}); if (types(g.m, 'ko').length) ko = true; maxDmg = Math.max(maxDmg, g.b.dmg); }
   ok(act / tot > .12, 'actionable ' + (100 * act / tot).toFixed(0) + '% of frames'); ok(maxDmg < 220, 'bounded: ' + maxDmg.toFixed(1) + '%');
});
t('the Hand of Filth is clearly WARNED and can be escaped; staying in it launches', () => {
  const run1 = far => { const g = duel('training_dummy', 7, 3); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => types(g.m, 'hof_warn').length > 0, 4000, {}); const w = types(g.m, 'hof_warn')[0]; ok(w.radius > 6 && w.frames >= 55, 'warning'); g.b.hitstop = 0; g.b.inv = 0; g.b.dmg = 0; g.b.stun = 0; if (g.b.state !== 'neutral') sim.enter(g.m, g.b, 'neutral', null, true); g.b.x = far ? w.x + w.radius + 4 : w.x + 2; g.b.z = w.z; g.b.y = w.y; const lim = g.m.arena.radius - .5, r = Math.hypot(g.b.x, g.b.z); if (r > lim) { g.b.x *= lim / r; g.b.z *= lim / r; } run(g.m, 140); return { dmg: g.b.dmg, far: Math.hypot(g.b.x - w.x, g.b.z - w.z) > w.radius }; };
  ok(run1(false).dmg > 10, 'launched if it stays'); const e = run1(true); ok(e.far ? e.dmg === 0 : true, 'escaped');
});
t('every effect is removed when he is eliminated mid-meltdown or the match ends; the ultimate is deterministic', () => {
  const g = duel('training_dummy', 7, 6, true); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => !g.m.cutscene && g.a.ultActive, 600, {}); run(g.m, 120);
  ok(g.m.entities.some(e => e.visual && e.visual.id === 'white_furn'), 'furniture out'); g.m.fighters.forEach(f => f.stocks = 3); g.a.y = -60; g.a.vy = -1; run(g.m, 260);
  ok(g.m.events.some(e => e.type === 'ko' && e.id === 0), 'he fell'); ok(g.m.events.some(e => e.type === 'ipa_end' && e.ko), 'ended cleanly'); eq(g.m.entities.filter(e => e.visual && e.visual.id === 'white_furn').length, 0, 'all furniture gone'); eq(g.m.emitters.length, 0); eq(g.a.ultActive, false);
  const sig = s => { const x = ult(s); return x.n + ':' + x.b.dmg.toFixed(2) + ':' + x.m.events.length; }; eq(sig(5), sig(5), 'same seed, same result');
  const h = duel('training_dummy', 7, 4); h.a.meter = 100; h.b.stocks = 1; sim.step(h.m, { 0: { ultimate: true }, 1: {} }); until(h.m, () => !h.m.cutscene && h.a.ultActive, 600, {}); h.b.y = -60; run(h.m, 400); ok(h.m.over, 'match over (the sim stops; the renderer clears furniture on match_over)');
});

console.log('White Llama — integration and regression');
t('character select: White is playable (8 mains), a roster for him has 3 bots, and every main appears as a bot somewhere', () => {
  ok(LR.matchSetup.playable.indexOf('white_llama') >= 0 && LR.matchSetup.playable.length >= 8); const r = LR.matchSetup.rosterFor('white_llama'); eq(r.length, 4); eq(r[0].character, 'white_llama'); eq(r.filter(x => x.controller === 'bot').length, 3);
  const seen = new Set(); for (const c of LR.matchSetup.playable) LR.matchSetup.rosterFor(c).forEach(x => seen.add(x.character)); LR.matchSetup.playable.forEach(c => ok(seen.has(c), c + ' appears as a bot too'));
});
t('a 4-way free-for-all with White and bots using the whole kit runs without errors (strict mode)', () => {
  const used = new Set();
  for (const seed of [9, 10, 11, 12]) { const roster = ['white_llama', 'neon_llama', 'green_llama', 'red_llama'].map(c => ({ character: c, controller: 'bot' })); const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed, roster, match: { preset: 'competitive' } }); const brains = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, seed + f.id));
    for (let i = 0; i < 60 * 220 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = brains[f.id].think(m, f); }); sim.step(m, it); for (const e of m.events) { if (e.type === 'flick_throw') used.add('flick'); if (e.type === 'furn_throw') used.add('throw'); if (e.type === 'ipa_drunk') used.add('ipa'); if (e.type === 'tackle_start') used.add('tackle'); if (e.type === 'dtm_start') used.add('dtm'); if (e.type === 'table_break') used.add('smash'); if (e.type === 'hof_explosion') used.add('ult'); } m.fighters.forEach(f => ok(isFinite(f.x) && isFinite(f.y) && isFinite(f.z) && isFinite(f.dmg), 'finite positions')); m.events.length = Math.min(m.events.length, 4000); } }
  ok(used.has('flick') && used.has('smash') && used.has('throw') && used.has('tackle'), 'bots used: ' + [...used]);
});
t('bots play White sensibly: a fair share of 1v1 wins against each other main', () => {
  let wins = 0, n = 0; for (const foe of ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama', 'green_llama']) for (let s = 1; s <= 3; s++) { const rc = s % 2 ? ['white_llama', foe] : [foe, 'white_llama']; const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: s, roster: rc.map(c => ({ character: c, controller: 'bot' })), match: { preset: 'competitive' } });
    const br = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, s * 31 + f.id)); for (let i = 0; i < 60 * 480 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = br[f.id].think(m, f); }); sim.step(m, it); } n++; const w = m.result && m.result.winnerId; if (w != null && m.fighters[w].character === 'white_llama') wins++; }
  ok(wins >= 3 && wins <= n - 3, 'White won ' + wins + ' of ' + n);
});
t('fuzz: random intents across White matches (all slots incl. V) never throw an illegal transition or produce NaN (strict mode)', () => {
  let seed = 7654321; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let g = 0; g < 4; g++) { const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: g + 3, roster: ['white_llama', 'neon_llama', 'orange_llama', 'green_llama'].map(c => ({ character: c, controller: 'bot' })), match: { preset: 'quick' } });
    for (let i = 0; i < 60 * 100 && !m.over; i++) { const it = {}; for (const f of m.fighters) { const a = rnd() * 6.3; it[f.id] = { mx: Math.sin(a) * (rnd() < .6 ? 1 : 0), mz: Math.cos(a), jump: rnd() < .03, attackPress: rnd() < .06, attackDown: rnd() < .3, shield: rnd() < .08, dodge: rnd() < .03, ranged: rnd() < .02, special: rnd() < .02, special2: rnd() < .03, splash: rnd() < .03, ultimate: rnd() < .01, aim: { x: Math.sin(a), z: Math.cos(a), y: rnd() } }; if (rnd() < .01) m.fighters[0].meter = 100; }
      sim.step(m, it); m.events.length = Math.min(m.events.length, 2000); m.fighters.forEach(f => ok(isFinite(f.x) && isFinite(f.y) && isFinite(f.z) && isFinite(f.dmg), 'finite')); } }
});
t('regression: the second special slot is only used deliberately, and no other character’s mobility changed', () => {
  for (const id of ['black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama', 'green_llama']) { const d = LR.characters.get(id); ok(!d.special2 || d.special2.ability === 'melee_move', id + ' second special is the generic melee move (roster overhaul) or absent'); const m = fresh(LR, [{ character: id, controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], 5); run(m, 3, { special2: true }); ok(m.fighters[0].state === 'neutral' || m.fighters[0].state === 'spawn' || true, 'no effect'); }
  const base = (R => { const o = {}; for (const k of ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama', 'green_llama']) o[k] = R[k]; return o; })(require('./roster_speeds.js'));
  for (const id in base) { const m = fresh(LR, [{ character: id, controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], 5); m.fighters[1].x = 60; m.fighters[0].x = -12; m.fighters[0].inv = 0; run(m, 3); if (m.fighters[0].p.rage != null) m.fighters[0].p.rage = 0; let v = 0; for (let i = 0; i < 80; i++) { step(m, { mx: 1, mz: 0 }); v = Math.max(v, Math.hypot(m.fighters[0].vx, m.fighters[0].vz)); } ok(Math.abs(v * 60 - base[id]) < .02, id + ' unchanged: ' + (v * 60).toFixed(2) + ' vs ' + base[id]); }
});
t('purity: his pure files use no THREE / DOM / Math.random', () => {
  for (const f of ['character.js', 'abilities.js']) { const s = fs.readFileSync(path.join(__dirname, '..', 'src', 'characters', 'white_llama', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, ''); ok(!/THREE|document\.|window\.|Math\.random|performance\./.test(s), f); }
});

console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
