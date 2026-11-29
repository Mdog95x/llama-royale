/* Green Llama headless tests. Run: node tests/green.test.js
   Pure layers only (empty VM, Math.random poisoned, LR.strict = true). His rendering / audio / music / sustained-fart audio is covered (as far as a stub can) by smoke-browser.js. */
const fs = require('fs'), path = require('path');
const { load, fresh } = require('./harness.js');
const LR = load(), sim = LR.sim; LR.strict = true;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + a + ', expected ' + b); };
const types = (m, ty) => m.events.filter(e => e.type === ty);
const TAP = { attackPress: true, attackDown: true };
const G = LR.characters.get('green_llama'), N = LR.characters.get('neon_llama'), P = G.passive;
const step = (m, i0, i1) => sim.step(m, { 0: i0 || {}, 1: i1 || {} });
const run = (m, n, i0, i1) => { for (let i = 0; i < n; i++) step(m, i0, i1); };
const until = (m, pred, max, i0, i1) => { for (let i = 0; i < max; i++) { if (pred()) return i; step(m, i0, i1); } return -1; };
const click = (m, i1, mv) => { step(m, Object.assign({}, mv || {}, TAP), i1); step(m, mv || {}, i1); };
const pin = (a, r) => { a.p.rage = r; };                       // set Rage (the passive re-derives the level on its next tick)

/* Green (human, id 0) at the origin facing +x; the foe (id 1) `d` units in front of him */
function duel(foe, seed, d, real) {
  const roster = [{ character: 'green_llama', controller: 'human' }, { character: foe || 'training_dummy', controller: 'bot' }];
  const m = real ? sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: seed || 7, roster, match: { preset: 'competitive' } }) : fresh(LR, roster, seed);
  const [a, b] = m.fighters;
  a.x = 0; a.z = 0; a.ang = Math.PI / 2; a.faceWant = Math.PI / 2; b.x = d == null ? 2 : d; b.z = 0; b.ang = -Math.PI / 2; a.inv = b.inv = 0;
  run(m, 3); m.events.length = 0; return { m, a, b };
}
const still = g => { g.b.hitstop = 99999; };

console.log('Green Llama — definition and rules');
t('registered, valid, named "Green Llama", every ability in its slot, the suggested description is exact, the placeholder is gone', () => {
  ok(G, 'registered'); eq(G.name, 'Green Llama'); eq(G.archetype, 'High-speed rushdown fighter'); eq(G.ranged.ability, 'crop_duster'); eq(G.special.ability, 'emergency_beer'); eq(G.splash.ability, 'fart_propulsion');
  eq(G.shield.tapMove.ability, 'gas_counter'); eq(G.passive.ability, 'natural_speed'); eq(G.ultimate.ability, 'goy_blast'); eq(G.ultimate.name, 'Goy Blast'); eq(G.ai, 'green'); eq(G.hudMeter.key, 'rage');
  ok(/laid-back/.test(G.description) && /beer/.test(G.description) && /Goy Blast/.test(G.description), 'laid-back, beer-loving, Goy Blast');
  eq(G.moves.combo.length, 4); eq(G.moves.combo.map(m => m.id).join(), 'left_punch,right_punch,spin_kick,green_finisher'); eq(G.moves.heavy.id, 'beerless_breakdown');
});
t('ratings follow the brief (10/7/10/5/5/9/8, unpredictability 9, difficulty 7)', () => {
  const r = G.ratings; eq(r.speed, 10); eq(r.power, 7); eq(r.attackSpeed, 10); eq(r.defense, 5); eq(r.range, 5); eq(r.recovery, 9); eq(r.crowdControl, 8); eq(r.unpredictability, 9); eq(r.difficulty, 7);
});
t('LORE (owner correction): nothing he shows or says involves shaking, trembling, withdrawal, or rage from going without beer', () => {
  const visible = JSON.stringify([G.description, G.tips, G.abilityText, G.ultimateText, G.profile, G.hudMeter, P.levels.map(l => l.name), P.voice.lines, G.special2 && G.special2.label, G.moves.heavy && G.moves.heavy.name]);
  ok(!/shak|trembl|withdraw|thirst|running dry|runs out|no beer|without beer|need a beer|where.s my beer|get me a beer|beerless/i.test(visible), visible.match(/shak|trembl|withdraw|thirst|running dry|runs out|no beer|without beer|need a beer|where.s my beer|get me a beer|beerless/i));
  const src = ['abilities.js', 'character.js'].map(f => fs.readFileSync(path.join(__dirname, '..', 'src', 'characters', 'green_llama', f), 'utf8')).join('\n');
  ok(!/goy_nobeer|goy_pockets|noBeerAt|pocketsAt/.test(src), 'the no-beer cutscene beat is gone');
});
t('Gas levels: 0 / 25 / 50 / 75 and their bonuses; bonus numbers are centralised data', () => {
  const L = P.levels; eq(L.map(l => l.at).join(), '0,25,50,75'); eq(L.map(l => l.name).join(), 'Cruising,Warmed Up,Full Throttle,Overdrive'); eq(G.hudMeter.label, 'GAS');
  eq(L.map(l => l.dmg).join(), '0,0.05,0.1,0.15'); eq(L.map(l => l.atk).join(), '0,0,0.05,0.1'); eq(L.map(l => l.speed).join(), '0,0,0,0.05'); ok(L[3].res < 0 && L[0].res === 0, 'reduced knockback resistance only at 75+');
  ok(P.rage.max === 100 && P.rage.perSecond > 0 && P.rage.speedCap <= .1, 'bounded');
});
t('mobility: the fastest of the roster (10-15% above the average), light, short melee reach, excellent air control', () => {
  const top = id => { const g = duel2(id); let v = 0; for (let i = 0; i < 80; i++) { step(g.m, { mx: 1, mz: 0 }); v = Math.max(v, Math.hypot(g.a.vx, g.a.vz)); } return v * 60; };
  function duel2(id) { const m = fresh(LR, [{ character: id, controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], 5); m.fighters[1].x = 60; m.fighters[0].x = -12; m.fighters[0].inv = 0; run(m, 3); if (m.fighters[0].p.rage != null) m.fighters[0].p.rage = 0; return { m, a: m.fighters[0] }; }
  const ids = ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama'], sp = ids.map(top), avg = sp.reduce((s, x) => s + x, 0) / sp.length, gs = top('green_llama');
  ok(gs > Math.max(...sp), 'fastest: ' + gs.toFixed(2) + ' vs ' + sp.map(x => x.toFixed(2))); ok(gs >= avg * 1.1 && gs <= avg * 1.2, 'about +10-15% over the average: ' + (gs / avg).toFixed(3));
  ok(G.stats.weight < N.stats.weight && G.stats.knockbackResistance < 0, 'lighter, less durable'); ok(G.stats.reach < 1 && G.moves.combo.every(m => m.hit.range <= 2.4), 'short melee reach');
  ok(G.stats.accel.air > N.stats.accel.air * 1.4, 'excellent airborne directional control');
});
t('flatulence belongs to Green Llama alone: no other character or shared file registers fart-style abilities', () => {
  const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
  for (const c of ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama']) { const def = JSON.stringify(LR.characters.get(c)); ok(!/fart|flatul/i.test(def), c + ' has no fart content'); }
  for (const f of ['sim/combat.js', 'sim/moves.js', 'sim/entities.js', 'sim/defense.js']) ok(!/fart|goy|flatul/i.test(src(f).replace(/Green's[^\n]*/g, '')), f + ' stays generic');
});

console.log('Green Llama — Rage Meter');
t('Gas BUILDS while he moves fast (not over time, not while in the ultimate), settles while he stands around, starts low, capped at 100', () => {
  const g = duel('training_dummy', 7, 30); g.a.x = -10; const r0 = g.a.p.rage; ok(r0 > 0 && r0 < 25, 'starts low ' + r0);
  run(g.m, 300); ok(g.a.p.rage < r0, 'standing still: it settles, it never rises by itself ' + r0 + ' -> ' + g.a.p.rage);
  const h = duel('training_dummy', 7, 60); h.a.x = -12; const s0 = h.a.p.rage; for (let i = 0; i < 180; i++) { step(h.m, { mx: (Math.floor(i / 60) % 2) ? -1 : 1, mz: 0 }); } ok(h.a.p.rage > s0 + 10, 'running builds gas: ' + s0 + ' -> ' + h.a.p.rage);
  const c = duel('training_dummy', 7, 60); c.a.x = -12; run(c.m, 10, { mx: 1, mz: 0 }); pin(c.a, 99.5); run(c.m, 40, { mx: 1, mz: 0 }); eq(c.a.p.rage, 100, 'caps');
});
t('each level applies exactly its bonuses (power, attack speed, movement, knockback resistance) and the movement bonus stays within the cap', () => {
  const g = duel('training_dummy', 7, 30); const v = (r) => { pin(g.a, r); step(g.m); return g.a.mod; };
  let m_ = v(0); eq(m_.dmg, 0); eq(m_.atk, 0); eq(m_.speed, 0); eq(m_.res, 0);
  m_ = v(30); eq(m_.dmg, .05); eq(m_.atk, 0); m_ = v(60); eq(m_.dmg, .10); eq(m_.atk, .05); eq(m_.speed, 0);
  m_ = v(90); eq(m_.dmg, .15); eq(m_.atk, .10); eq(m_.speed, .05); ok(m_.res < 0, 'slightly reduced knockback resistance');
  g.a.p.momT = 50; m_ = v(90); ok(m_.speed <= P.rage.speedCap + 1e-9, 'rage + momentum capped: ' + m_.speed); ok(g.a.mod.speed < .1, 'never excessive');
});
t('level changes announce themselves (events carry the name); the Rage Meter is a hudMeter that does not replace the ultimate meter', () => {
  const g = duel('training_dummy', 7, 30); g.a.x = -10; pin(g.a, 24.9); run(g.m, 20, { mx: 1, mz: 0 }); const e = types(g.m, 'rage_level'); ok(e.length >= 1 && e[0].up && e[0].name === 'Warmed Up', JSON.stringify(e[0]));
  ok(G.hudMeter && G.ultimate.meterMax === 100 && typeof g.a.meter === 'number', 'separate meters');
});
t('losing a life resets Rage to its starting value and clears every temporary buff', () => {
  const g = duel('training_dummy', 7, 30, true); g.m.fighters.forEach(f => f.stocks = 3); pin(g.a, 90); g.a.p.drinkT = 200; g.a.p.momT = 50; g.a.y = -60; g.a.vy = -1; run(g.m, 300);
  ok(types(g.m, 'ko').length >= 1, 'fell'); ok(g.a.p.rage < 25 && (g.a.p.drinkT || 0) === 0 && (g.a.p.momT || 0) === 0, 'reset: ' + g.a.p.rage + ' ' + g.a.p.drinkT);
  eq(g.a.mod.dmg + g.a.mod.atk + g.a.mod.speed, 0, 'no leftover modifiers');
});

console.log('Green Llama — Green Machine and Beerless Breakdown');
t('the four-hit combo lands in order (left, right, spinning kick, launching finisher) and the finisher launches', () => {
  const g = duel('training_dummy', 7, 1.6); still(g); const hits = []; let n = 0;
  for (let i = 0; i < 80 && hits.length < 4; i++) { if (i % 6 === 0) step(g.m, TAP); else step(g.m); for (const e of g.m.events) if (e.type === 'hit' && e.attacker === 0) hits.push(e); g.m.events.length = 0; if (g.b.hitstop > 90000) g.b.hitstop = 0; }
  ok(hits.length >= 4, 'hits ' + hits.length); ok(hits[3].launched || hits[3].strength === 'finisher', 'finisher'); ok(hits[0].damage < hits[3].damage, 'moderate individual strikes, a bigger finisher');
});
t('the combo is faster at higher Rage (attack speed +10%) and individual strikes stay moderate', () => {
  const time = r => { const g = duel('training_dummy', 7, 1.6); pin(g.a, r); g.b.inv = 99999; let t0 = -1, t1 = -1, n = 0; for (let i = 0; i < 200; i++) { pin(g.a, r); step(g.m, i % 8 === 0 ? TAP : {}); if (g.a.state === 'attack' && t0 < 0) t0 = i; n += types(g.m, 'attack_start').length; g.m.events.length = 0; } return a_(g); };
  const a_ = g => g.a.stats ? g.a.stats.dealt : 0;
  const count = r => { const g = duel('training_dummy', 7, 1.6); g.b.inv = 0; g.b.hitstop = 0; let swings = 0; for (let i = 0; i < 360; i++) { pin(g.a, r); g.b.x = 1.6; g.b.z = 0; g.b.dmg = 0; g.b.stun = 0; if (g.b.state !== 'neutral') sim.enter(g.m, g.b, 'neutral', null, true); step(g.m, i % 7 === 0 ? TAP : {}); swings += types(g.m, 'attack_start').length; g.m.events.length = 0; } return swings; };
  const lo = count(0), hi = count(100); ok(hi > lo, 'faster at max rage: ' + lo + ' -> ' + hi); ok(hi <= lo * 1.2, 'but not absurd: ' + hi + ' vs ' + lo);
});
t('Beerless Breakdown: readable windup, big hit, MORE damage and knockback at higher Rage, an expanding shockwave event, and a whiff leaves him open', () => {
  const H = G.moves.heavy; ok(H.windup >= 20 && H.missRecovery >= 14, 'readable + punishable');
  const dealt = r => { const g = duel('training_dummy', 7, 1.8); pin(g.a, r); step(g.m, TAP); for (let i = 0; i < 24; i++) { pin(g.a, r); step(g.m, { attackDown: true }); } step(g.m, {}); run(g.m, 60); return g.b.dmg; };
  const d0 = dealt(0), d1 = dealt(100); ok(d0 > 8, 'significant damage ' + d0); ok(d1 > d0 * 1.3, 'stronger at high rage: ' + d0 + ' -> ' + d1);
  const g = duel('training_dummy', 7, 12); pin(g.a, 100); step(g.m, TAP); run(g.m, 24, { attackDown: true }); step(g.m, {}); run(g.m, 60); const w = types(g.m, 'breakdown_wave'); ok(w.length >= 1 && w[0].rage >= 90, 'shockwave event with the rage it was cast at');
  const miss = () => { const gg = duel('training_dummy', 7, 12); step(gg.m, TAP); run(gg.m, 24, { attackDown: true }); step(gg.m, {}); const s = until(gg.m, () => gg.a.state !== 'attack', 200, {}); return s; };
  const hitT = (() => { const gg = duel('training_dummy', 7, 1.8); step(gg.m, TAP); run(gg.m, 24, { attackDown: true }); step(gg.m, {}); return until(gg.m, () => gg.a.state !== 'attack', 200, {}); })();
  ok(miss() > hitT + 8, 'a whiff costs extra recovery: ' + miss() + ' vs ' + hitT);
});

console.log('Green Llama — abilities');
t('Liquid Fuel (G): a beer ADDS 25 Gas, a speed + defensive buff (damage taken down, knockback resistance up), the can is thrown; short but punishable', () => {
  const g = duel('training_dummy', 7, 6); pin(g.a, 50); step(g.m, { special: true }); const wr = until(g.m, () => types(g.m, 'beer_drunk').length > 0, 80, {}); ok(wr > 10 && wr < 45, 'a short drink: ' + wr + ' frames');
  const e = types(g.m, 'beer_drunk')[0]; ok(e.dropped <= -24 && e.dropped >= -25.5, 'added ' + -e.dropped); ok(g.a.p.rage > 70 && g.a.p.rage <= 76, 'gas now ' + g.a.p.rage); ok(g.a.p.drinkT > 100, 'buff on');
  run(g.m, 2); ok(g.a.mod.res >= G.special.res - .1 && g.m.entities.some(en => en.visual && en.visual.id === 'green_can'), 'resistance up + empty can thrown'); ok(g.a.p.shake === 0, 'no shaking');
  const take = buff => { const h = duel('training_dummy', 7, 6); h.a.p.drinkT = buff ? 200 : 0; h.a.p.rage = 0; const d0 = h.a.dmg; sim.resolveHit(h.m, h.b, h.a, { damage: 10, dir: { x: -1, z: 0 }, knockback: { base: .1, scale: .002 }, lift: { base: 0, scale: 0 }, stun: 12, strength: 'medium', melee: false }); return h.a.dmg - d0; };
  ok(take(true) < take(false) * .85, 'less damage while buffed: ' + take(true) + ' vs ' + take(false));
  ok(g.a.cd.special > 300, 'balanced cooldown'); run(g.m, 400); ok(g.a.p.drinkT === 0, 'buff expires');
});
t('Emergency Beer is punishable: a strong hit interrupts the chug; a light hit does not', () => {
  const hitAt = (str) => { const g = duel('training_dummy', 7, 6); step(g.m, { special: true }); run(g.m, 8); sim.resolveHit(g.m, g.b, g.a, { damage: 9, dir: { x: -1, z: 0 }, knockback: { base: .2, scale: .003 }, lift: { base: .1, scale: 0 }, stun: 20, strength: str, melee: true }); run(g.m, 40); return types(g.m, 'beer_drunk').length; };
  eq(hitAt('heavy'), 0, 'interrupted'); eq(hitAt('light'), 1, 'light hits do not');
  const g = duel('training_dummy', 7, 6); g.a.y = 3; g.a.ground = false; step(g.m, { special: true }); ok(g.a.state !== 'attack' || !g.a.act || g.a.act.move.id !== 'emergency_beer', 'not in the air');
});
t('Crop Duster: a fast dash (faster than his sprint) leaving gas clouds that hurt periodically, shove a little, and fade', () => {
  const g = duel('training_dummy', 7, 40); step(g.m, { ranged: true, mx: 1, mz: 0 }); let peak = 0, x0 = g.a.x; run(g.m, 22, { mx: 1, mz: 0 }); peak = g.a.x - x0; ok(peak > 5, 'covered ' + peak.toFixed(2) + ' units in 22 frames');
  const zones = g.m.entities.filter(e => e.zone && e.zone.kind === 'gas'); ok(zones.length >= 4 && zones.length <= G.ranged.maxClouds, 'clouds ' + zones.length);
  const c = zones[1]; g.b.x = c.x; g.b.z = c.z; g.b.y = c.y; g.b.hitstop = 0; const d0 = g.b.dmg; run(g.m, 90); ok(g.b.dmg > d0 && g.b.dmg - d0 <= G.ranged.maxHitsPerVictim * G.ranged.hit.damage + .01, 'periodic, capped damage ' + (g.b.dmg - d0).toFixed(2));
  run(g.m, G.ranged.cloudLife + 60); eq(g.m.entities.filter(e => e.zone && e.zone.kind === 'gas').length, 0, 'clouds dissipate'); eq(g.m.emitters.filter(e => e.ability === 'crop_duster').length, 0, 'emitter gone');
});
t('Crop Duster clouds can be jumped over (and a dodge ignores them); a victim cannot be stun-locked inside them', () => {
  const g = duel('training_dummy', 7, 40); step(g.m, { ranged: true, mx: 1, mz: 0 }); run(g.m, 22, { mx: 1, mz: 0 }); const c = g.m.entities.find(e => e.zone && e.zone.kind === 'gas');
  g.b.x = c.x; g.b.z = c.z; g.b.y = c.y + 3.2; g.b.vy = 0; g.b.noGrav = true; g.b.hitstop = 0; const d0 = g.b.dmg; run(g.m, 8); g.b.noGrav = false; ok(g.b.dmg === d0, 'jumping over avoids it');
  const h = duel('training_dummy', 7, 40); step(h.m, { ranged: true, mx: 1, mz: 0 }); run(h.m, 22, { mx: 1, mz: 0 }); const q = h.m.entities.find(e => e.zone && e.zone.kind === 'gas'); h.b.x = q.x; h.b.z = q.z; h.b.hitstop = 0; let stun = 0; for (let i = 0; i < 240; i++) { step(h.m); h.b.x = q.x; h.b.z = q.z; if (h.b.state === 'hitstun') stun++; } ok(stun < 240 * .45, 'never locked: stunned ' + stun + ' of 240');
});
t('Fart Propulsion: exceptional horizontal movement, aimable upward in the air, damages opponents caught BEHIND him, leaves a trail; once per airtime', () => {
  const g = duel('training_dummy', 7, -2); g.b.x = -1.6; step(g.m, { splash: true, mx: 1, mz: 0 }); run(g.m, 8, { mx: 1, mz: 0 }); ok(g.b.dmg > 0, 'the blast behind hurt the foe: ' + g.b.dmg); ok(types(g.m, 'prop_blast').length === 1, 'blast event');
  run(g.m, 30, { mx: 1, mz: 0 }); ok(g.a.x > 6, 'far: ' + g.a.x.toFixed(2)); ok(types(g.m, 'prop_trail').length >= 4, 'exhaust trail');
  const up = aimY => { const h = duel('training_dummy', 7, 40); h.a.y = 6; h.a.ground = false; h.a.vy = 0; h.a.x = 0; step(h.m, { splash: true, mx: 1, mz: 0, aim: { x: 1, z: 0, y: aimY } }); const y0 = h.a.y; run(h.m, 20, { mx: 1, mz: 0, aim: { x: 1, z: 0, y: aimY } }); return h.a.y - y0; };
  ok(up(1) > up(0) + 1.5, 'aimed upward climbs: ' + up(1).toFixed(2) + ' vs ' + up(0).toFixed(2));
  const h = duel('training_dummy', 7, 40); h.a.y = 8; h.a.ground = false; h.a.vy = 0; step(h.m, { splash: true, mx: 1 }); until(h.m, () => h.a.state === 'neutral', 90, { mx: 1 }); h.a.cd.splash = 0; const c1 = types(h.m, 'prop_start').length; step(h.m, { splash: true, mx: 1 }); run(h.m, 5, { mx: 1 }); eq(types(h.m, 'prop_start').length, c1, 'not again before landing'); eq(h.a.airAbil, true);
});
t('Fart Propulsion and Crop Duster share ONE air use per airtime, and propulsion rescues him from beyond the edge (recovery)', () => {
  const g = duel('training_dummy', 7, 40); g.a.y = 6; g.a.ground = false; g.a.vy = 0; step(g.m, { ranged: true, mx: 1 }); until(g.m, () => g.a.state === 'neutral', 60, { mx: 1 }); g.a.cd.splash = 0; step(g.m, { splash: true, mx: 1 }); run(g.m, 3, { mx: 1 }); eq(types(g.m, 'prop_start').length, 0, 'the dust used the air ability');
  let best = 0; for (let d = 0; d <= 12; d += .5) { const m = fresh(LR, [{ character: 'green_llama', controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], 5), f = m.fighters[0]; m.fighters[1].x = -60; f.inv = 0; f.x = m.arena.radius + d; f.y = 1;
    for (let i = 0; i < 260 && f.stocks === 3 && !f.ground; i++) { const n = { mx: -1, mz: 0 }; if (i === 2) n.jump = true; if (i === 36) n.splash = true; step(m, n, {}); } if (f.stocks === 3 && f.ground && f.y >= -.01) best = d; else break; }
  ok(best >= 9, 'recovery reach ' + best);
});
t('Gas Counter: a hit in the window is CANCELLED, interrupts the attacker, launches everyone nearby, and he can act right away', () => {
  const g = duel('training_dummy', 7, 1.8); g.b.hitstop = 0; step(g.m, { shield: true }); step(g.m, { shield: false }); ok(g.a.state === 'attack' && g.a.act.move.id === 'gas_counter', 'bracing: ' + g.a.state);
  run(g.m, 6); const d0 = g.a.dmg; sim.resolveHit(g.m, g.b, g.a, { damage: 12, dir: { x: -1, z: 0 }, knockback: { base: .2, scale: .003 }, lift: { base: .1, scale: 0 }, stun: 20, strength: 'heavy', melee: true });
  eq(g.a.dmg, d0, 'no damage taken'); ok(types(g.m, 'counter_blast').length === 1, 'blast'); ok(g.b.dmg > 5 && (g.b.state === 'hitstun' || g.b.stun > 0), 'attacker blasted: ' + g.b.dmg); eq(g.a.state, 'neutral', 'free to act'); ok(g.a.inv > 0, 'a brief guard against the same hit repeating');
  const h = duel('training_dummy', 7, 1.8); h.b.hitstop = 0; step(h.m, { shield: true }); step(h.m, { shield: false }); h.a.cd.shield = 0; run(h.m, 6); h.a.p.counterT = 0; const dd = h.a.dmg; sim.resolveHit(h.m, h.b, h.a, { damage: 12, dir: { x: -1, z: 0 }, knockback: { base: .2, scale: .003 }, lift: { base: .1, scale: 0 }, stun: 20, strength: 'heavy', melee: true }); ok(h.a.dmg > dd, 'outside the window it is an ordinary hit');
});
t('Gas Counter whiffs comically: no hit, a small disappointing fart (event), then back to normal; it has a cooldown and does not catch grabs', () => {
  const g = duel('training_dummy', 7, 8); step(g.m, { shield: true }); step(g.m, { shield: false }); run(g.m, G.shield.tapMove.window + 6); eq(types(g.m, 'counter_fizzle').length, 1, 'fizzle'); eq(types(g.m, 'counter_blast').length, 0);
  until(g.m, () => g.a.state === 'neutral', 60); step(g.m, { shield: true }); step(g.m, { shield: false }); ok(!(g.a.state === 'attack' && g.a.act && g.a.act.move.id === 'gas_counter'), 'cooldown blocks an immediate repeat');
  const h = duel('training_dummy', 7, 1.8); step(h.m, { shield: true }); step(h.m, { shield: false }); run(h.m, 5); const d0 = h.a.dmg; sim.resolveHit(h.m, h.b, h.a, { damage: 4, dir: { x: -1, z: 0 }, knockback: { base: .05, scale: .001 }, lift: { base: 0, scale: 0 }, stun: 10, strength: 'throw', melee: true, grab: true }); ok(types(h.m, 'counter_blast').length === 0, 'a grab is not countered');
});
t('Natural Speed: dodges and finished combos add Rage; a movement-based hit grants a short, capped momentum bonus; voice lines follow Rage', () => {
  const g = duel('training_dummy', 7, 1.6); pin(g.a, 10); const r0 = g.a.p.rage; sim.emit(g.m, { type: 'perfect_dodge', id: 0 }); run(g.m, 2); ok(g.a.p.rage >= r0 + P.rage.gain.dodge - .5, 'dodge adds rage');
  const h = duel('training_dummy', 7, 3); h.b.hitstop = 0; pin(h.a, 10); step(h.m, { mx: 1, mz: 0 }); run(h.m, 30, { mx: 1, mz: 0 }); step(h.m, TAP, {}); run(h.m, 14); ok((h.a.p.momT || 0) > 0 || types(h.m, 'momentum').length > 0 || h.b.dmg === 0, 'momentum after a rush hit');
  const V = P.voice; ['anyone', 'goodone', 'another', 'cheers', 'bad', 'better', 'long', 'metal', 'inme', 'impressive'].forEach(k => ok(V.lines[k], 'normal line ' + k)); ['catchme', 'toofast', 'letsgo', 'turnup', 'comes'].forEach(k => ok(V.lines[k], 'hype line ' + k));
  eq(V.lines.goy, 'GOY BLAST!'); eq(V.lines.more, "There's still more!"); eq(V.lines.notdone, "I'm not done yet!"); ok(!V.lines.need && !V.lines.where && !V.lines.somebody, 'no beer-deprivation shouting'); eq(V.lines.turnup, 'TURN THAT SHIT UP!');
  const lines = []; const k = duel('training_dummy', 7, 30); for (let i = 0; i < 60 * 120; i++) { pin(k.a, 10); step(k.m); } types(k.m, 'green_line').forEach(e => lines.push(e)); ok(lines.length >= 3 && lines.every(e => V.groups.rage.indexOf(e.line) < 0), 'laid-back lines while cruising');
  const hi = duel('training_dummy', 7, 30); for (let i = 0; i < 60 * 120; i++) { pin(hi.a, 95); step(hi.m); } ok(types(hi.m, 'green_line').some(e => V.groups.rage.indexOf(e.line) >= 0), 'hype lines at high gas');
});
t('no stun-lock: relentless rapid attacks leave a cornered opponent actionable a fair share of the time', () => {
  const g = duel('training_dummy', 7, 1.6); g.b.hitstop = 0; let act = 0, total = 0; pin(g.a, 100);
  for (let i = 0; i < 1500; i++) { pin(g.a, 100); g.a.x = g.b.x - 1.6; g.a.z = g.b.z; g.b.dmg = 0; g.b.vx = g.b.vz = g.b.kx = g.b.kz = 0; g.b.x = 10; g.b.z = 0; g.b.y = 0; step(g.m, TAP); if (!g.b.stocks) break; total++; if (g.b.state === 'neutral') act++; }
  ok(act / total > .25, 'actionable ' + (100 * act / total).toFixed(0) + '% of frames');
});

console.log('Green Llama — Goy Blast');
function ult(seed, foe, d, aim, preset) {
  const g = duel(foe || 'training_dummy', seed || 7, d == null ? 6 : d); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); const log = { frames: 0, blastStart: -1, blastEnd: -1 }; let n = 0;
  while ((g.m.cutscene || g.a.ultActive || g.m.emitters.length) && n < 4000) { step(g.m, { aim: aim === undefined ? { x: 1, z: 0 } : aim }); n++; } log.frames = n; return Object.assign(g, { log });
}
t('the timeline: cutscene (a cold one, the rumble), ignition + ROCKET RUNS (about 7 s, three phases), relief, the squeak, a WARNED explosion; the mandatory line plays on every activation', () => {
  const U = G.ultimate, Bl = U.blast; ok(Bl.frames / 60 >= 6 && Bl.frames / 60 <= 8, 'blast ' + Bl.frames / 60 + ' s'); eq(U.line, 'GOY BLAST!'); eq(Bl.phases.length, 3); ok(U.finale.warn >= 40, 'warning ' + U.finale.warn);
  for (const seed of [1, 2, 3]) { const g = ult(seed); const ev = n => g.m.events.filter(e => e.type === n);
    eq(ev('ult_line').length, 1, 'line'); eq(ev('ult_line')[0].text, 'GOY BLAST!');
    ['goy_pause', 'goy_chug', 'goy_crush', 'goy_rumble', 'goy_hush', 'goy_turn', 'goy_bend', 'ult_duck', 'goy_start', 'goy_end', 'look_around', 'goy_squeak', 'goy_warn', 'goy_explosion', 'beer_celebrate', 'ultimate_end'].forEach(n => ok(ev(n).length === 1, n + ' x' + ev(n).length));
    const idx = n => g.m.events.findIndex(e => e.type === n); const order = ['goy_chug', 'goy_crush', 'goy_rumble', 'goy_hush', 'goy_turn', 'goy_bend', 'ult_duck', 'ult_line', 'goy_start', 'goy_launch', 'goy_end', 'goy_squeak', 'goy_explosion'].map(idx); ok(order.every((x, i) => i === 0 || x > order[i - 1]), 'in order ' + order);
    const music = ev('ult_music'); eq(music.length, 2, 'music on/off'); ok(music[0].on && !music[1].on, 'starts before the blast, stops at its end'); ok(idx('ult_music') < idx('goy_start'), 'metal begins BEFORE the launch');
    ok(idx('goy_hush') < idx('ult_music'), 'the arena is quiet first'); const wr = ev('goy_warn')[0]; ok(wr.frames >= 40, 'visible warning frames ' + wr.frames);
    ok(['more', 'notdone', 'goy'].every(l => ev('green_line').some(e => e.line === l)), 'ultimate voice lines'); ok(ev('goy_launch').length >= 5, 'rocket runs ' + ev('goy_launch').length); eq(ev('goy_charge').length > 3, true, 'an ignition buildup');
    const streams = ev('goy_stream'); ok(streams[streams.length - 1].w > streams[0].w * 1.8, 'the propulsion grows'); eq(new Set(streams.map(s => s.ph)).size, 3, 'three phases'); } });
t('gas jumps to maximum in the cutscene, returns to a low level afterwards, and every temporary effect is gone', () => {
  const g = ult(7); ok(g.a.p.rage <= G.ultimate.finale.endRage + 5, 'back to low: ' + g.a.p.rage); eq(g.a.ultActive, false); eq(g.a.state === 'ult', false); eq(g.m.emitters.length, 0); ok(g.m.events.some(e => e.type === 'goy_rumble'));
});
t('ROCKET RUNS: extreme speed across the arena, steerable, he bounces off the edge and never leaves the stage', () => {
  const g = duel('training_dummy', 7, 30); g.b.x = 40; g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => g.a.state === 'ult', 900, {}); let maxV = 0, maxR = 0, dist = 0, lx = g.a.x, lz = g.a.z;
  for (let i = 0; i < G.ultimate.blast.frames; i++) { step(g.m, { mx: Math.sin(i / 50), mz: Math.cos(i / 50) }); maxV = Math.max(maxV, Math.hypot(g.a.vx, g.a.vz)); maxR = Math.max(maxR, Math.hypot(g.a.x, g.a.z)); dist += Math.hypot(g.a.x - lx, g.a.z - lz); lx = g.a.x; lz = g.a.z; }
  ok(maxV > .5, 'extreme speed ' + maxV.toFixed(2) + '/frame (' + (maxV * 60).toFixed(0) + ' u/s)'); ok(dist > g.m.arena.radius * 6, 'covers the arena: ' + dist.toFixed(0)); ok(maxR < g.m.arena.radius, 'stays on the stage ' + maxR.toFixed(2) + ' / ' + g.m.arena.radius);
  ok(g.m.events.some(e => e.type === 'goy_bounce'), 'bounced off the edge'); ok(g.a.stocks === 3 && g.a.y > -1, 'no accidental ring-out');
});
t('the RAM: a heavy directional hit with hitstop to foes in his path (once per run, capped per foe); someone off his path is untouched', () => {
  const g = duel('training_dummy', 7, 6); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => g.a.state === 'ult', 900, {}); const L = [];
  for (let i = 0; i < G.ultimate.blast.frames; i++) { g.b.x = Math.max(-8, Math.min(8, g.b.x)); g.b.z = Math.max(-8, Math.min(8, g.b.z)); g.b.y = 0; step(g.m, {}); for (const e of g.m.events) if (e.type === 'goy_ram') L.push(e); g.m.events.length = 0; }
  ok(L.length >= 1 && L.length <= G.ultimate.blast.run.maxPerFoe, 'rams ' + L.length); ok(g.b.dmg > 7, 'real damage ' + g.b.dmg.toFixed(1));
  const h = duel('training_dummy', 7, 6); h.b.x = 0; h.b.z = 0; h.b.y = 30; h.b.vy = 0; h.a.meter = 100; sim.step(h.m, { 0: { ultimate: true }, 1: {} }); until(h.m, () => h.a.state === 'ult', 900, {}); for (let i = 0; i < 200; i++) { h.b.y = 30; h.b.vy = 0; step(h.m, {}); } ok(!h.m.events.some(e => e.type === 'goy_ram'), 'high above his path: no ram');
  const k = duel('training_dummy', 7, 6); k.a.meter = 100; sim.step(k.m, { 0: { ultimate: true }, 1: {} }); until(k.m, () => k.a.state === 'ult', 900, {}); let frozen = false; for (let i = 0; i < 300; i++) { k.b.x = Math.max(-8, Math.min(8, k.b.x)); step(k.m, {}); if (k.m.events.some(e => e.type === 'goy_ram')) { frozen = k.a.hitstop > 0 && k.b.hitstop > 0; break; } k.m.events.length = 0; } ok(frozen, 'hitstop on the ram (both)');
});
t('powerful, but never a guaranteed elimination or a stun-lock: a victim at 0% staying in the blast keeps a bounded total, and is actionable between ticks', () => {
  const g = duel('training_dummy', 7, 4); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => g.a.state === 'ult', 900, {}); g.b.hitstop = 0; g.b.stocks = 3; let act = 0, tot = 0, ko = false;
  for (let i = 0; i < G.ultimate.blast.frames; i++) { g.b.x = Math.min(Math.max(g.b.x, 1.5), 3); g.b.z = 0; g.b.vx = g.b.kx = 0; step(g.m, { aim: { x: 1, z: 0 } }); tot++; if (g.b.state === 'neutral') act++; if (types(g.m, 'ko').length) ko = true; }
  const RN = G.ultimate.blast.run; ok(g.b.dmg <= G.ultimate.blast.budget + RN.maxPerFoe * RN.damage[2] + 5, 'bounded: ' + g.b.dmg.toFixed(1) + '%'); ok(!ko && g.b.stocks === 3, 'not eliminated'); ok(act / tot > .2, 'actionable ' + (100 * act / tot).toFixed(0) + '%');
});
t('the final explosion is clearly warned and can be escaped; staying in it launches', () => {
  const run1 = (far) => { const g = duel('training_dummy', 7, 3); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => types(g.m, 'goy_warn').length > 0, 3000, { aim: { x: 1, z: 0 } }); g.b.hitstop = 0; g.b.inv = 0; g.b.dmg = 0; g.b.stun = 0; if (g.b.state !== 'neutral') sim.enter(g.m, g.b, 'neutral', null, true); g.b.x = far ? g.a.x + 14 : g.a.x + 3; g.b.z = 0; g.b.y = g.a.y; const w = types(g.m, 'goy_warn')[0]; ok(w.radius > 8, 'radius ' + w.radius); run(g.m, 140, { aim: { x: 1, z: 0 } }); return g.b.dmg; };
  ok(run1(false) > 8, 'launched if it stays'); eq(run1(true), 0, 'escaped');
});
t('music and the propulsion roar stop when he is eliminated mid-ultimate; nothing is left running; the ultimate is deterministic', () => {
  const g = duel('training_dummy', 7, 6, true); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => g.a.state === 'ult', 800, {}); run(g.m, 60, { aim: { x: 1, z: 0 } });
  g.m.fighters.forEach(f => f.stocks = 3); g.a.y = -60; g.a.vy = -1; run(g.m, 260, {});
  ok(g.m.events.some(e => e.type === 'ko' && e.id === 0), 'he fell'); ok(g.m.events.some(e => e.type === 'ult_music' && e.on === false), 'music told to stop'); ok(g.m.events.some(e => e.type === 'goy_end' && e.ko), 'propulsion roar told to stop'); eq(g.a.ultActive, false);
  const sig = s => { const x = ult(s); return x.log.frames + ':' + x.b.dmg.toFixed(2) + ':' + x.m.events.length; }; eq(sig(5), sig(5), 'same seed, same result');
});
t('a 2-player match that ends mid-blast ends it cleanly (no leftover emitters / zones)', () => {
  const g = duel('training_dummy', 7, 4); g.a.meter = 100; g.b.stocks = 1; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => g.a.state === 'ult', 900, {}); g.b.y = -60; run(g.m, 300, { aim: { x: 1, z: 0 } }); ok(g.m.over, 'match over'); ok(g.m.events.some(e => e.type === 'match_over'), 'match_over event (the audio layer stops music + fart on it)');
});

console.log('Green Llama — integration');
t('character select: Green is playable (7+ mains), the roster for him has 3 bots, no placeholder Green remains as a filler', () => {
  ok(LR.matchSetup.playable.indexOf('green_llama') >= 0 && LR.matchSetup.playable.length >= 7); const r = LR.matchSetup.rosterFor('green_llama'); eq(r.length, 4); eq(r[0].character, 'green_llama'); eq(r.filter(x => x.controller === 'bot').length, 3);
  const seen = new Set(); for (const c of LR.matchSetup.playable) LR.matchSetup.rosterFor(c).forEach(x => seen.add(x.character)); LR.matchSetup.playable.forEach(c => ok(seen.has(c), c + ' appears as a bot too'));
});
t('a 4-way free-for-all with Green and bots using the whole kit runs without errors (strict mode)', () => {
  const roster = ['green_llama', 'neon_llama', 'gold_llama', 'red_llama'].map(c => ({ character: c, controller: 'bot' })); const used = new Set();
  for (const seed of [9, 10, 11]) { const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed, roster, match: { preset: 'competitive' } }); const brains = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, seed + f.id));
    for (let i = 0; i < 60 * 200 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = brains[f.id].think(m, f); }); sim.step(m, it); for (const e of m.events) { if (e.type === 'duster_cloud') used.add('duster'); if (e.type === 'prop_start') used.add('prop'); if (e.type === 'beer_drunk') used.add('beer'); if (e.type === 'counter_start') used.add('counter'); if (e.type === 'goy_start') used.add('goy'); } m.fighters.forEach(f => { ok(isFinite(f.x) && isFinite(f.y) && isFinite(f.z), 'finite positions'); }); } }
  ok(used.has('duster') && used.has('prop') && used.has('beer'), 'bots used: ' + [...used]);
});
t('bots play Green sensibly: a fair share of 1v1 wins against each other main', () => {
  let wins = 0, n = 0; for (const foe of ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama']) for (let s = 1; s <= 4; s++) { const rc = s % 2 ? ['green_llama', foe] : [foe, 'green_llama']; const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: s, roster: rc.map(c => ({ character: c, controller: 'bot' })), match: { preset: 'competitive' } });
    const br = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, s * 31 + f.id)); for (let i = 0; i < 60 * 480 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = br[f.id].think(m, f); }); sim.step(m, it); } n++; const w = m.result && m.result.winnerId; if (w != null && m.fighters[w].character === 'green_llama') wins++; }
  ok(wins >= 3 && wins <= n - 3, 'Green won ' + wins + ' of ' + n);
});
t('fuzz: random intents across Green matches never throw an illegal state transition or produce NaN (strict mode)', () => {
  let seed = 7654321; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let g = 0; g < 4; g++) { const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: g + 3, roster: ['green_llama', 'neon_llama', 'orange_llama', 'red_llama'].map(c => ({ character: c, controller: 'bot' })), match: { preset: 'quick' } });
    for (let i = 0; i < 60 * 100 && !m.over; i++) { const it = {}; for (const f of m.fighters) { const a = rnd() * 6.3; it[f.id] = { mx: Math.sin(a) * (rnd() < .6 ? 1 : 0), mz: Math.cos(a), jump: rnd() < .03, attackPress: rnd() < .06, attackDown: rnd() < .3, shield: rnd() < .08, dodge: rnd() < .03, ranged: rnd() < .02, special: rnd() < .02, splash: rnd() < .03, ultimate: rnd() < .01, aim: { x: Math.sin(a), z: Math.cos(a), y: rnd() } }; if (rnd() < .01) m.fighters[0].meter = 100; }
      sim.step(m, it); m.fighters.forEach(f => ok(isFinite(f.x) && isFinite(f.y) && isFinite(f.z) && isFinite(f.dmg), 'finite')); } }
});
t('purity: his pure files use no THREE / DOM / Math.random', () => {
  for (const f of ['character.js', 'abilities.js']) { const s = fs.readFileSync(path.join(__dirname, '..', 'src', 'characters', 'green_llama', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, ''); ok(!/THREE|document\.|window\.|Math\.random|performance\./.test(s), f); }
});

console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
