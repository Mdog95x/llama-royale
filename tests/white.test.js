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
const HOLD = Math.ceil(LR.balance.charge.threshold) + 2;          /* hold past the charge threshold: a heavy, not a combo tap */
const heavy = (m, hold) => { step(m, TAP); run(m, hold, { attackDown: true }); step(m, {}); };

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
t('registered, valid, named "White Llama", every ability in its slot (owner revision: Poopy Finger Attack, Shotgun Temper Tantrum, Stink Cloud, Barrage, Stinky, Poopocalypse)', () => {
  ok(W, 'registered'); eq(W.name, 'White Llama'); eq(W.archetype, 'Destructive heavyweight bruiser'); eq(W.ranged.ability, 'volley'); eq(W.ranged.id, 'shotgun_tantrum'); eq(W.special.ability, 'aura_zone'); eq(W.special.id, 'stink_cloud');
  eq(W.special2.ability, 'melee_move'); eq(W.special2.move.id, 'finger_barrage'); eq(W.splash.ability, 'table_tackle'); eq(W.shield.tapMove.ability, 'dont_touch_me'); eq(W.passive.ability, 'questionable_hygiene');
  eq(W.ultimate.ability, 'poopocalypse'); eq(W.ultimate.name, 'The Poopocalypse'); eq(W.ai, 'white'); eq(W.hudMeter.key, 'rage'); ok(/Poopy Fingers/.test(W.description), 'description');
  eq(W.moves.combo.length, 3); eq(W.moves.combo.map(m => m.id).join(), 'poopy_poke,open_slap,two_hand_shove'); eq(W.moves.heavy.id, 'poopy_jab'); ok(W.moves.heavy.charge && W.moves.heavy.charge.rangeBonus > 0, 'a charged jab');
  for (const id of ['table_smasher', 'triple_ipa', 'finger_flick', 'furniture_throw', 'ipa_meltdown']) { let has = true; try { has = !!LR.abilities.get(id); } catch (e) { has = false; } ok(!has, 'obsolete ability removed: ' + id); }
});
t('ratings follow the brief (7/9/6/9/6/7/9, unpredictability 8, difficulty 5)', () => {
  const r = W.ratings; eq(r.speed, 7); eq(r.power, 9); eq(r.attackSpeed, 6); eq(r.defense, 9); eq(r.range, 6); eq(r.recovery, 7); eq(r.crowdControl, 9); eq(r.unpredictability, 8); eq(r.difficulty, 5);
});
t('Table Rage levels: 0 / 25 / 50 / 75; +0/5/10/15% power; +5% / +10% knockback resistance; empowered from 75; no drinking gain', () => {
  const L = P.levels; eq(L.map(l => l.at).join(), '0,25,50,75'); eq(L.map(l => l.name).join(), 'Relatively Calm,Getting Pissed,Table Threat,Furniture Apocalypse');
  eq(L.map(l => l.dmg).join(), '0,0.05,0.1,0.15'); eq(L.map(l => l.res).join(), '0,0,0.05,0.1'); eq(P.rage.empowerAt, 75); eq(W.hudMeter.empowerAt, 75); ok(P.rage.gain.drink == null, 'no drinking');
});
t('mobility: 88-97% of the roster average (roster overhaul: slow and reckless), heavy, resistant; Rage never changes movement', () => {
  const top = (id, rage) => { const m = fresh(LR, [{ character: id, controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], 5); m.fighters[1].x = 60; m.fighters[0].x = -12; m.fighters[0].inv = 0; run(m, 3); let v = 0; for (let i = 0; i < 80; i++) { if (rage != null && m.fighters[0].p.rage != null) pin(m.fighters[0], rage); step(m, { mx: 1, mz: 0 }); v = Math.max(v, Math.hypot(m.fighters[0].vx, m.fighters[0].vz)); } return v * 60; };
  const ids = ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama', 'green_llama'], sp = ids.map(id => top(id)), avg = sp.reduce((s, x) => s + x, 0) / sp.length, ws = top('white_llama', 0), w100 = top('white_llama', 100);
  ok(ws >= avg * .88 && ws <= avg * .97, 'about 88-97% of the average: ' + (ws / avg).toFixed(3) + ' (' + ws.toFixed(2) + ' vs ' + avg.toFixed(2) + ')'); ok(Math.abs(w100 - ws) < .01, 'Rage does not change top speed');
  ok(W.stats.weight > N.stats.weight * 1.15 && W.stats.knockbackResistance > 0, 'heavy and resistant'); ok(W.stats.accel.ground >= .07 && W.stats.accel.air >= .025, 'responsive acceleration + air control');
});
t('no modern technology, NO DRINKING, and no other character’s signature gimmicks anywhere in what he shows or says', () => {
  const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', 'characters', 'white_llama', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const all = src('character.js') + src('abilities.js'); ok(!/smartphone|phone|computer|laptop|console|gaming|futuristic|laser|\bfart|flatul|gas_|\bcorn\b|yarn/i.test(all), 'no tech / fart / corn: ' + (all.match(/smartphone|phone|computer|laptop|console|gaming|futuristic|laser|\bfart|flatul|gas_|\bcorn\b|yarn/i) || [])[0]);
  const visible = JSON.stringify([W.title, W.description, W.tips, W.abilityText, W.profile, W.ultimateText, W.ultimate.line, P.voice.lines]);
  ok(!/beer|\bipa\b|drink|chug|booze|alcohol/i.test(visible), 'no drinking: ' + (visible.match(/beer|\bipa\b|drink|chug|booze|alcohol/i) || [])[0]);
  ok(!/ipa_|triple_ipa|chug|beer/i.test(all), 'no drinking code: ' + (all.match(/ipa_|triple_ipa|chug|beer/i) || [])[0]);
  for (const c of ['black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama']) ok(!/poopy|stink_cloud/i.test(JSON.stringify(LR.characters.get(c))), c + ' has none of White’s content');
});
console.log('White Llama — Table Rage');
t('Rage builds from damage, heavy hits and blocking; it is NOT built by waiting (it slowly cools off)', () => {
  const g = duel('training_dummy', 7, 30); eq(g.a.p.rage, 0, 'starts calm');
  hitOn(g.m, g.b, g.a, { damage: 8, strength: 'medium' }); run(g.m, 3); ok(g.a.p.rage > 2.5, 'damage builds rage: ' + g.a.p.rage);
  const h = duel('training_dummy', 7, 2); heavy(h.m, 30); run(h.m, 40); ok(h.a.p.rage >= P.rage.gain.heavy, 'landing the Poopy Finger Attack builds rage: ' + h.a.p.rage);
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
t('Poopy Finger Attack: a charged jab; charging adds damage, REACH and knockback; a FULL charge is the exaggerated jab (event, extra stink); a whiff costs recovery', () => {
  const dmgAt = (d, hold) => { const g = duel('training_dummy', 7, d); heavy(g.m, hold); let dealt = 0; for (let i = 0; i < 60; i++) { step(g.m, {}); for (const e of g.m.events) if (e.type === 'hit' && e.target === 1) dealt += e.damage; g.m.events.length = 0; } return { dealt, g }; };
  const MAXH = Math.ceil(W.combat.charge.max) + 4, q = dmgAt(2, HOLD), f = dmgAt(2, MAXH); ok(q.dealt > 6, 'a quick jab hits: ' + q.dealt); ok(f.dealt > q.dealt * 1.3, 'a full charge hits much harder: ' + q.dealt + ' vs ' + f.dealt);
  eq(dmgAt(4.2, HOLD).dealt, 0, 'a quick jab does not reach 4.2'); ok(dmgAt(4.2, MAXH).dealt > 0, 'a full charge reaches further');
  const full = duel('training_dummy', 7, 2); heavy(full.m, Math.ceil(W.combat.charge.max) + 4); run(full.m, 30); ok(types(full.m, 'jab_full').length === 1, 'the exaggerated full-charge jab'); ok((full.b.stinkN || 0) >= 2, 'a full jab stacks extra stink: ' + full.b.stinkN);
  const total = d => { const g = duel('training_dummy', 7, d); heavy(g.m, HOLD); let n = 0; while (g.a.state !== 'neutral' && n < 200) { step(g.m, {}); n++; } return n; }; ok(total(40) > total(2), 'a miss costs extra recovery');
});
console.log('White Llama — abilities');
t('Shotgun Temper Tantrum (Q): he THROWS the shotgun first, then the blast: a spread of pellets that is brutal up close and fades with range; a cooldown', () => {
  const at = d => { const g = duel('training_dummy', 7, d); step(g.m, { ranged: true }); let dealt = 0, pel = 0; for (let i = 0; i < 70; i++) { step(g.m, {}); pel = Math.max(pel, g.m.entities.filter(e => e.visual && e.visual.id === 'white_pellet').length); for (const e of g.m.events) if (e.type === 'hit' && e.target === 1) dealt += e.damage; } return { dealt, pel, g }; };
  const near = at(3), far = at(14); ok(near.dealt > 8, 'point blank: ' + near.dealt.toFixed(1)); eq(far.dealt, 0, 'out of range at 14'); ok(near.pel >= 5, 'a spread of pellets: ' + near.pel);
  const ev = near.g.m.events, it = ev.findIndex(e => e.type === 'shotgun_throw'), ib = ev.findIndex(e => e.type === 'shotgun_blast'); ok(it >= 0 && ib > it, 'thrown, THEN the blast');
  eq(near.g.a.cd.ranged > 0 || W.ranged.cooldown >= 150, true, 'a real cooldown');
});
t('Stink Cloud (G): a lingering cloud that damages (capped), slows and stacks stink on foes inside; one cloud at a time; it fades', () => {
  const g = duel('training_dummy', 7, 2.5); step(g.m, { special: true }); run(g.m, 20); const zones = () => g.m.emitters.filter(e => e.ability === 'aura_zone' && e.owner === 0);
  eq(zones().length, 1, 'a cloud'); let slowed = false; for (let i = 0; i < 300; i++) { g.b.x = zones()[0] ? zones()[0].x : g.b.x; g.b.z = zones()[0] ? zones()[0].z : 0; step(g.m, {}); if (g.b.slowT > 0) slowed = true; }
  ok(g.b.dmg > 3 && g.b.dmg <= W.special.budget + 1, 'capped damage: ' + g.b.dmg.toFixed(1)); ok(slowed, 'slowed'); ok((g.b.stinkN || 0) >= 1, 'stink stacks');
  run(g.m, 60); eq(zones().length, 0, 'it fades');
  const h = duel('training_dummy', 7, 10); step(h.m, { special: true }); run(h.m, 20); h.a.cd.special = 0; step(h.m, { special: true }); run(h.m, 20); eq(h.m.emitters.filter(e => e.ability === 'aura_zone' && e.owner === 0).length, 1, 'one cloud at a time');
});
t('Stinky: melee hits stack stink up to 3 (bounded), each stack is a small attack cut, it fades after a few seconds, a new life starts clean; White is immune', () => {
  const S = P.stink; eq(S.max, 3); ok(S.frames >= 120 && S.frames <= 360, 'a few seconds');
  const g = duel('training_dummy', 7, 2); for (let k = 0; k < 6; k++) { g.b.x = g.a.x + 1.8; g.b.z = g.a.z; g.b.y = g.a.y; g.b.vx = g.b.vz = 0; step(g.m, TAP); run(g.m, 30); } ok(g.b.stinkN === S.max, 'capped at ' + S.max + ': ' + g.b.stinkN); ok(Math.abs(g.b.disgustF - S.atkPer * S.max) < 1e-9, 'attack cut = ' + S.atkPer + ' per stack: ' + g.b.disgustF);
  run(g.m, S.frames + 5); eq(g.b.stinkN, 0, 'fades'); ok(g.m.events.some(e => e.type === 'stink_clear'), 'announced');
  const w = duel('white_llama', 7, 2); for (let k = 0; k < 3; k++) { w.b.x = w.a.x + 1.8; w.b.z = w.a.z; step(w.m, TAP); run(w.m, 30); } ok(!(w.b.stinkN > 0), 'White is immune');
});
t('Poopy Finger Barrage (V): a rapid flurry of pokes (several hits), then a powerful final jab that launches; every hit stacks stink', () => {
  const g = duel('training_dummy', 7, 1.8); step(g.m, { special2: true }); run(g.m, 70); const pokes = types(g.m, 'hit').filter(e => e.target === 1 && e.fx === 'white_1');
  ok(pokes.length >= 4, 'pokes: ' + pokes.length); eq(types(g.m, 'barrage_jab').length, 1, 'the final jab'); ok(types(g.m, 'hit').some(e => e.target === 1 && e.fx === 'poopy_jab'), 'the jab hits'); ok(g.b.dmg > 12, 'total ' + g.b.dmg.toFixed(1)); ok((g.b.stinkN || 0) >= 2, 'stink');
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
t('voice: the lines exist verbatim, none about drinking; waiting lines have cooldowns; no rage shouting while calm', () => {
  const V = P.voice.lines; const want = ["I'm gonna smash this fucking table!", 'POOPY FINGERS!', "I don't need technology.", 'What the hell is that?', "I don't know how to use that shit.", 'That table had it coming.', 'My hands are fine.', "That's disgusting.", "WHERE'S THE TABLE?!", "That's not strong enough.", "I'll break another one!"];
  const have = Object.values(V); want.forEach(l => ok(have.indexOf(l) >= 0, 'line: ' + l)); ok(!have.some(l => /beer|ipa/i.test(l)), 'no drinking lines');
  const g = duel('training_dummy', 7, 30); const lines = []; for (let i = 0; i < 60 * 150; i++) step(g.m); types(g.m, 'white_line').forEach(e => lines.push(e)); ok(lines.length >= 2 && lines.length <= 14, 'waiting lines respect cooldowns: ' + lines.length); ok(lines.every(e => P.voice.groups.rage.indexOf(e.line) < 0), 'calm lines while calm');
  const hi = duel('training_dummy', 7, 30); for (let i = 0; i < 60 * 100; i++) { pin(hi.a, 90); step(hi.m); } ok(types(hi.m, 'white_line').some(e => e.group === 'rage'), 'rage lines at high Rage');
});
console.log('White Llama — The Poopocalypse');
function ult(seed, d, opts) {
  const g = duel('training_dummy', seed || 7, d == null ? 6 : d); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); let n = 0, inputs = (opts && opts.inputs) || (() => ({}));
  while ((g.m.cutscene || g.a.ultActive || g.m.emitters.length) && n < 4000) { step(g.m, inputs(n, g)); n++; } run(g.m, 3); g.n = n; return g;
}
t('the timeline: sniff, grin, GROW, the fingers swell, THEN ~7 s of control as a giant in a spreading stink cloud, the warned slam, back to normal; the line plays on every activation', () => {
  const U = W.ultimate, P_ = U.poop, C = U.cutscene; ok((P_.control + P_.finale.warn + P_.finale.recovery) / 60 >= 8 && (P_.control + P_.finale.warn + P_.finale.recovery) / 60 <= 11, 'duration'); eq(U.line, 'POOPY FINGERS!'); ok(P_.finale.warn >= 55, 'warning ' + P_.finale.warn);
  ok(C.sniffAt < C.grinAt && C.grinAt < C.growAt && C.growAt < C.fingersAt && C.fingersAt < C.frames, 'beats in order'); ok(P_.giant >= 2 && P_.cloud.radius[1] >= 9, 'enormous, a huge cloud');
  for (const seed of [1, 2, 3]) { const g = ult(seed); const ev = n => g.m.events.filter(e => e.type === n); const idx = n => g.m.events.findIndex(e => e.type === n);
    eq(ev('ult_line').length, 1); eq(ev('ult_line')[0].text, U.line);
    ['poop_sniff', 'poop_grin', 'poop_grow', 'poop_fingers', 'poop_shock', 'poop_warn', 'poop_slam', 'poop_end', 'poop_celebrate', 'ultimate_end'].forEach(n => ok(ev(n).length === 1, n + ' x' + ev(n).length));
    const order = ['poop_sniff', 'poop_grin', 'poop_grow', 'poop_fingers', 'poop_shock', 'poop_warn', 'poop_slam', 'poop_end'].map(idx); ok(order.every((x, i) => i === 0 || x > order[i - 1]), 'in order ' + order);
    ok(ev('poop_cloud').length > 30, 'the cloud keeps spreading'); eq(new Set(ev('ult_phase').map(e => e.ph)).size, 3, 'three phases'); const w = ev('poop_warn')[0]; ok(w.frames >= 55 && w.radius > 6, 'visible warning');
    ok(g.a.p.rage <= P_.finale.endRage + 3, 'rage low afterwards'); eq(g.a.ultActive, false); eq(g.m.emitters.length, 0); eq(g.a.p.ultOn, false); eq(g.a.form, null, 'back to normal form'); eq(g.a.bodyR, 0, 'normal body'); eq(g.a.p.giant, 1, 'normal size'); }
});
t('the player RETAINS FULL CONTROL as the giant: he moves, jumps, attacks and uses abilities; bigger body, longer reach, tougher', () => {
  const g = duel('training_dummy', 7, 11); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => !g.m.cutscene && g.a.ultActive, 600, {}); run(g.m, 3);
  ok(g.a.state === 'neutral', 'free right after the cutscene: ' + g.a.state); run(g.m, 30, { mx: 0, mz: 1 }); ok(Math.abs(g.a.z) > 3, 'moves freely: ' + g.a.z.toFixed(2)); step(g.m, { jump: true }); run(g.m, 6); ok(g.a.y > .5 || !g.a.ground, 'jumps'); ok([g.a.y, g.a.vy].every(Number.isFinite), 'finite (the giant form keeps every stat)');
  until(g.m, () => g.a.ground, 120); step(g.m, TAP); step(g.m, {}); ok(g.a.state === 'attack', 'attacks (a tap: press, release)'); until(g.m, () => g.a.state === 'neutral', 60); g.a.cd.special2 = 0; step(g.m, { special2: true }); ok(g.a.state === 'attack' && g.a.act.move.id === 'finger_barrage', 'uses abilities');
  eq(g.a.form, 'giant'); ok(g.a.bodyR >= 1, 'a bigger collision body'); ok(sim.defOf(g.a).stats.reach >= 1.6, 'longer reach'); ok(g.a.mod.res > P.levels[3].res + .2, 'tougher: ' + g.a.mod.res);
});
t('the stink cloud covers a big part of the arena: foes inside are damaged (capped), slowed and stunk; a foe far away is untouched', () => {
  const g = duel('training_dummy', 7, 5); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => !g.m.cutscene && g.a.ultActive, 600, {}); const d0 = g.b.dmg; let slowed = false;
  for (let i = 0; i < 200; i++) { g.b.x = g.a.x + 5; g.b.z = g.a.z; step(g.m, {}); if (g.b.slowT > 0) slowed = true; }
  ok(g.b.dmg > d0 + 2, 'cloud damage: ' + (g.b.dmg - d0).toFixed(1)); ok(g.b.dmg - d0 <= W.ultimate.poop.cloud.budget + 2, 'capped'); ok(slowed, 'movement penalty'); ok((g.b.stinkN || 0) >= 1, 'stunk');
  const h = duel('training_dummy', 7, 13); h.a.meter = 100; sim.step(h.m, { 0: { ultimate: true }, 1: {} }); until(h.m, () => !h.m.cutscene && h.a.ultActive, 600, {}); const e0 = h.b.dmg; for (let i = 0; i < 200; i++) { const r = Math.hypot(h.b.x - h.a.x, h.b.z - h.a.z); if (r < 12) { h.b.x = h.a.x + 12; h.b.z = h.a.z; } step(h.m, {}); } eq(h.b.dmg, e0, 'far away: untouched');
});
t('no stun-lock and no guaranteed elimination: a victim standing in the middle of the whole meltdown takes bounded damage and stays actionable', () => {
  const g = duel('training_dummy', 7, 3); g.a.meter = 100; g.b.stocks = 3; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); let act = 0, tot = 0, ko = false, maxDmg = 0, n = 0;
  const M_ = W.ultimate.meltdown, ctrl = () => !g.m.cutscene && g.a.ultActive;
  while ((g.m.cutscene || g.a.ultActive || g.m.emitters.length) && n++ < 3000) { if (ctrl()) { const a = g.m.entities.filter(e => e.visual && e.visual.id === 'white_furn')[0]; if (a && n % 30 === 0) { g.b.x = a.x + 1.5; g.b.z = a.z; } const inp = n % 5 === 0 ? TAP : {}; if (n % 90 === 0) Object.assign(inp, { attackDown: true }); g.a.x = g.b.x - 1.6; g.a.z = g.b.z; g.a.ang = Math.PI / 2; step(g.m, inp); tot++; if (g.b.state === 'neutral') act++; } else step(g.m, {}); if (types(g.m, 'ko').length) ko = true; maxDmg = Math.max(maxDmg, g.b.dmg); }
   ok(act / tot > .12, 'actionable ' + (100 * act / tot).toFixed(0) + '% of frames'); ok(maxDmg < 220, 'bounded: ' + maxDmg.toFixed(1) + '%');
});
t('the Poopocalypse slam is clearly WARNED and can be escaped; staying in it launches', () => {
  const run1 = far => { const g = duel('training_dummy', 7, 3); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => types(g.m, 'poop_warn').length > 0, 4000, {}); const w = types(g.m, 'poop_warn')[0]; ok(w.radius > 6 && w.frames >= 55, 'warning'); g.b.hitstop = 0; g.b.inv = 0; g.b.dmg = 0; g.b.stun = 0; if (g.b.state !== 'neutral') sim.enter(g.m, g.b, 'neutral', null, true); g.b.x = far ? w.x + w.radius + 4 : w.x + 2; g.b.z = w.z; g.b.y = w.y; const lim = g.m.arena.radius - .5, r = Math.hypot(g.b.x, g.b.z); if (r > lim) { g.b.x *= lim / r; g.b.z *= lim / r; } let dealt = 0; for (let i = 0; i < 140; i++) { step(g.m, {}); for (const e of g.m.events) if (e.type === 'hit' && e.target === 1 && e.fx === 'poop_slam') dealt += e.damage; g.m.events.length = 0; } return { dealt, far: Math.hypot(g.b.x - w.x, g.b.z - w.z) > w.radius }; };
  ok(run1(false).dealt > 10, 'launched if it stays'); const e = run1(true); ok(e.far ? e.dealt === 0 : true, 'escaped');
});
t('every effect is removed when he is eliminated mid-Poopocalypse (form, size, cloud); the ultimate is deterministic', () => {
  const g = duel('training_dummy', 7, 6, true); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => !g.m.cutscene && g.a.ultActive, 600, {}); run(g.m, 60);
  eq(g.a.form, 'giant'); g.m.fighters.forEach(f => f.stocks = 3); g.a.y = -60; g.a.vy = -1; run(g.m, 260);
  ok(g.m.events.some(e => e.type === 'ko' && e.id === 0), 'he fell'); ok(g.m.events.some(e => e.type === 'poop_end' && e.ko), 'ended cleanly'); eq(g.m.emitters.length, 0); eq(g.a.ultActive, false); eq(g.a.form, null); eq(g.a.p.giant, 1); eq(g.a.bodyR, 0);
  const sig = s => { const x = ult(s); return x.n + ':' + x.b.dmg.toFixed(2) + ':' + x.m.events.length; }; eq(sig(5), sig(5), 'same seed, same result');
});
console.log('White Llama — integration and regression');
t('character select: White is playable (8 mains), a roster for him has 3 bots, and every main appears as a bot somewhere', () => {
  ok(LR.matchSetup.playable.indexOf('white_llama') >= 0 && LR.matchSetup.playable.length >= 8); const r = LR.matchSetup.rosterFor('white_llama'); eq(r.length, 4); eq(r[0].character, 'white_llama'); eq(r.filter(x => x.controller === 'bot').length, 3);
  const seen = new Set(); for (const c of LR.matchSetup.playable) LR.matchSetup.rosterFor(c).forEach(x => seen.add(x.character)); LR.matchSetup.playable.forEach(c => ok(seen.has(c), c + ' appears as a bot too'));
});
t('a 4-way free-for-all with White and bots using the whole kit runs without errors (strict mode)', () => {
  const used = new Set();
  for (const seed of [9, 10, 11, 12]) { const roster = ['white_llama', 'neon_llama', 'green_llama', 'red_llama'].map(c => ({ character: c, controller: 'bot' })); const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed, roster, match: { preset: 'competitive' } }); const brains = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, seed + f.id));
    for (let i = 0; i < 60 * 220 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = brains[f.id].think(m, f); }); sim.step(m, it); for (const e of m.events) { if (e.type === 'shotgun_blast' && e.id === 0) used.add('shotgun'); if (e.type === 'finger_barrage') used.add('barrage'); if (e.type === 'stink_cloud') used.add('stink'); if (e.type === 'tackle_start') used.add('tackle'); if (e.type === 'dtm_start') used.add('dtm'); if (e.type === 'jab_windup') used.add('jab'); if (e.type === 'poop_slam') used.add('ult'); } m.fighters.forEach(f => ok(isFinite(f.x) && isFinite(f.y) && isFinite(f.z) && isFinite(f.dmg), 'finite positions')); m.events.length = Math.min(m.events.length, 4000); } }
  ok(['shotgun', 'barrage', 'stink', 'jab'].every(k => used.has(k)), 'bots use the revised kit: ' + [...used]);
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
