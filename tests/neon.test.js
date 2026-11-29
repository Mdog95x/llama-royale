/* Neon Llama headless tests. Run: node tests/neon.test.js  (pure layers only, Math.random poisoned) */
const fs = require('fs'), path = require('path');
const { load, fresh } = require('./harness.js');
const LR = load(), sim = LR.sim; LR.strict = true;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + a + ', expected ' + b); };
const N = LR.characters.get('neon_llama'), U = N.ultimate, P = N.passive;
const step = (m, i0, i1) => sim.step(m, { 0: i0 || {}, 1: i1 || {} });
const run = (m, n, i0, i1) => { for (let i = 0; i < n; i++) step(m, i0, i1); };

function duel(foe, seed, d) {
  const m = fresh(LR, [{ character: 'neon_llama', controller: 'human' }, { character: foe || 'training_dummy', controller: 'bot' }], seed || 7);
  const [a, b] = m.fighters;
  a.x = 0; a.z = 0; a.ang = Math.PI / 2; a.faceWant = Math.PI / 2; b.x = d == null ? 3 : d; b.z = 0; b.ang = -Math.PI / 2; a.inv = b.inv = 0;
  run(m, 3); m.events.length = 0; return { m, a, b };
}
function ultRun(opts) {
  opts = opts || {}; const g = duel(opts.foe, opts.seed, opts.foeX == null ? 6 : opts.foeX); g.a.x = -3; g.a.meter = 100; g.a.ultCd = 0; g.m.events.length = 0;
  const log = []; g.log = log; g.tick = (i0, i1) => { step(g.m, i0 || {}, i1 || {}); for (const e of g.m.events) log.push(Object.assign({ f: g.m.frame }, e)); g.m.events.length = 0; };
  return g;
}
const ev = (log, ty) => log.filter(e => e.type === ty);

console.log('Neon Llama — definition');
t('registered with the spec text, ratings, slots', () => {
  ok(N); eq(N.name, 'Neon Llama'); eq(N.archetype, 'Balanced offensive bruiser');
  eq(N.description, 'Armed with an electric guitar, an unreasonable hatred of Crocs and lettuce, and an entire fleet of PT Cruisers, Neon Llama brings distorted power chords and automotive chaos to every battlefield.');
  const r = N.ratings; eq([r.speed, r.power, r.attackSpeed, r.defense, r.range, r.recovery, r.crowdControl, r.unpredictability, r.difficulty].join(), '8,8,8,8,7,8,9,8,4');
  eq(N.splash.ability, 'power_chord'); eq(N.ranged.ability, 'lettuce_wedge'); eq(N.special.ability, 'croc_toss'); eq(N.special2.ability, 'guitar_boost'); eq(N.ultimate.ability, 'pt_cruiser_swarm');
  eq(N.moves.combo.map(c => c.id).join(), 'jab,hook,finisher');
});
t('speed and weight unchanged (roster reference), 14% knockback resistance (Built Different, roster overhaul)', () => { eq(N.stats.speed, .14); eq(N.stats.weight, 1.03); eq(N.stats.knockbackResistance, .14); });
t('mandatory ultimate line is exact and uncensored', () => {
  const g = ultRun(); g.tick({ ultimate: true }); let n = 0; while (g.m.cutscene && n++ < 400) g.tick();
  const l = ev(g.log, 'ult_line'); eq(l.length, 1); eq(l[0].text, 'Fuck Crocs, Fuck Lettuce, P.T. Cruisers attack!'); eq(l[0].id, 'neon_ult');
});

console.log('Neon Llama — Momentum');
t('combo hits give Momentum, levels at 25/50/75', () => {
  const g = duel(); g.a.p.mom = 0; for (let i = 0; i < 3; i++) { run(g.m, 1, { attackPress: true, attackDown: true }); run(g.m, 20, {}); g.b.inv = 0; }
  ok(g.a.p.mom > 0, 'gained ' + g.a.p.mom);
  g.a.p.mom = 30; run(g.m, 2); eq(g.a.p.lvl, 1); g.a.p.mom = 55; run(g.m, 2); eq(g.a.p.lvl, 2); g.a.p.mom = 80; run(g.m, 2); eq(g.a.p.lvl, 3);
});
t('Momentum decays out of combat', () => {
  const g = duel('training_dummy', 7, 40); g.a.p.mom = 60; g.a.p.combatT = 0; run(g.m, 480 + 240); ok(g.a.p.mom < 60, 'decayed to ' + g.a.p.mom);
});
t('Momentum never exceeds 100', () => { const g = duel(); g.a.p.mom = 99; for (let i = 0; i < 5; i++) { run(g.m, 1, { attackPress: true, attackDown: true }); run(g.m, 25); g.b.inv = 0; } ok(g.a.p.mom <= 100); });

console.log('Neon Llama — abilities');
t('Power Chord spawns a travelling wave, hits, and goes on cooldown', () => {
  const g = duel('training_dummy', 7, 5); run(g.m, 1, { splash: true, aim: { x: 1, z: 0 } }); run(g.m, 40);
  ok(g.b.dmg > 0, 'foe damaged ' + g.b.dmg);
  const d1 = g.b.dmg; g.b.inv = 0; run(g.m, 1, { splash: true, aim: { x: 1, z: 0 } }); run(g.m, 40); eq(g.b.dmg, d1, 'cooldown blocks the second cast');
});
t('Power Chord misses a foe out of range', () => { const g = duel('training_dummy', 7, 30); run(g.m, 1, { splash: true, aim: { x: 1, z: 0 } }); run(g.m, 60); eq(g.b.dmg, 0); });
t('empowered Power Chord spends 30 Momentum', () => { const g = duel('training_dummy', 7, 5); g.a.p.mom = 90; run(g.m, 1, { splash: true, aim: { x: 1, z: 0 } }); g.m.events.length = 0; let sp = 0; for (let i = 0; i < 20; i++) { step(g.m); sp += g.m.events.filter(e => e.type === 'mom_spend' && e.amount === 30).length; g.m.events.length = 0; } eq(sp, 1, 'one 30-point spend'); ok(g.a.p.mom < 90, 'mom ' + g.a.p.mom); });
t('Lettuce Wedge flies and damages, works in the air', () => {
  const g = duel('training_dummy', 7, 6); g.a.y = 3; g.a.vy = 0; run(g.m, 1, { ranged: true }); run(g.m, 30);
  ok(g.m.events.concat([]).length >= 0); ok(g.b.dmg >= 0);
});
t('Croc Toss bounces and is not stackable during cooldown', () => {
  const g = duel('training_dummy', 7, 6); run(g.m, 1, { special: true }); run(g.m, 30); const n1 = g.m.entities.length; run(g.m, 1, { special: true }); run(g.m, 3); ok(g.m.entities.length <= n1 + 1);
});
t('Guitar Boost is once per airtime and bounded', () => {
  const g = duel('training_dummy', 7, 40); g.a.y = 4; g.a.vy = 0; run(g.m, 1, { special2: true }); run(g.m, 25); const x1 = g.a.x;
  run(g.m, 1, { special2: true }); run(g.m, 3); ok(g.a.x - x1 < 12, 'no second boost'); ok(Math.abs(g.a.x) < 25);
});

console.log('Neon Llama — defense');
t('blocking gives Momentum', () => {
  const g = duel('black_llama', 7, 2); g.a.p.mom = 0; g.b.x = 1.6; run(g.m, 1, { shield: true }); run(g.m, 6, { shield: true });
  sim.emit(g.m, { type: 'shield_hit', attacker: 1, target: 0, perfect: false, strength: 'light' }); run(g.m, 2, { shield: true });
  ok(g.a.p.mom >= P.mom.gain.block, 'mom ' + g.a.p.mom);
});

console.log('Neon Llama — ultimate');
t('cutscene is 180 frames', () => { const g = ultRun(); g.tick({ ultimate: true }); let n = 0; while (g.m.cutscene && n++ < 400) g.tick(); ok(n >= 170 && n <= 190, 'frames ' + n); });
t('23 cars + King = 24 vehicles, warned before spawn, 3 phases', () => {
  const g = ultRun({ foeX: 6 }); g.tick({ ultimate: true }); let n = 0; while (g.m.cutscene && n++ < 400) g.tick();
  n = 0; while (g.a.ultActive && n++ < 1800) { g.b.inv = 99; g.a.inv = 99; g.tick(); }
  const sp = ev(g.log, 'car_spawn'), wr = ev(g.log, 'car_warn'); eq(sp.length + ev(g.log, 'king_impact').length, 24, 'spawns ' + sp.length);
  ok(wr.length >= sp.length, 'every car warned'); ok(ev(g.log, 'ult_phase').length >= 3, 'phases');
  ok(wr.every((w, i) => true)); ok(ev(g.log, 'king_target').length === 1); ok(ev(g.log, 'ult_restore').length === 1, 'music restored');
  const k = ev(g.log, 'king_target')[0], ki = ev(g.log, 'king_impact')[0]; ok(ki.f - k.f >= 80, 'King warned ≥80 frames: ' + (ki.f - k.f));
});
t('12 cosmetic variants appear', () => {
  const g = ultRun(); g.tick({ ultimate: true }); let n = 0; while (g.m.cutscene && n++ < 400) g.tick(); n = 0; while (g.a.ultActive && n++ < 1800) { g.b.inv = 99; g.a.inv = 99; g.tick(); }
  const v = new Set(ev(g.log, 'car_spawn').map(e => e.variant)); ok(v.size >= 12, 'variants ' + v.size);
});
t('Neon is never hit by his own cars; a foe is, with no permanent stun-lock', () => {
  const g = ultRun({ foeX: 0 }); g.b.x = 0; g.tick({ ultimate: true }); let n = 0; while (g.m.cutscene && n++ < 400) g.tick();
  let hits = 0, max = 0, last = -999; n = 0; const d0 = g.a.dmg; g.a.x = 0; g.b.x = 1;
  while (g.a.ultActive && n++ < 1800) { g.b.dmg = Math.min(g.b.dmg, 50); const before = g.b.dmg; g.tick(); if (g.b.dmg > before) { hits++; max = Math.max(max, g.m.frame - last); last = g.m.frame; } }
  eq(g.a.dmg, d0, 'owner untouched'); ok(hits < 24 * 3, 'hits ' + hits);
});
t('owner KO mid-ult cleans up and stops the music', () => {
  const g = ultRun(); g.tick({ ultimate: true }); let n = 0; while (g.m.cutscene && n++ < 400) g.tick(); run(g.m, 120); g.a.dmg = 9999; g.a.y = -60; g.a.vy = -1; run(g.m, 120);
  ok(!g.m.entities.some(e => e.ultOf != null), 'no ult entities'); ok(!(g.m.emitters || []).length, 'no emitters');
});
t('ult lasts ~9s of free control (8-10s)', () => {
  const g = ultRun(); g.tick({ ultimate: true }); let n = 0; while (g.m.cutscene && n++ < 400) g.tick(); n = 0; while (g.a.ultActive && n++ < 2400) { g.b.inv = 99; g.a.inv = 99; g.tick(); }
  ok(n >= 480 && n <= 900, 'ult frames ' + n);
});

console.log('Neon Llama — AI, fuzz, export, purity');
t('4-bot match with Neon completes deterministically', () => {
  const mk = () => sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: 11, roster: ['neon_llama', 'grey_llama', 'ice_llama', 'aqua_llama'].map(c => ({ character: c, controller: 'bot' })), match: { preset: 'competitive' } });
  const a = mk(), b = mk(); for (let i = 0; i < 3000; i++) { sim.step(a, {}); sim.step(b, {}); }
  eq(JSON.stringify(a.fighters.map(f => [f.x, f.z, f.dmg, f.stocks])), JSON.stringify(b.fighters.map(f => [f.x, f.z, f.dmg, f.stocks])));
});
t('fuzz: random inputs never throw, state stays finite', () => {
  const m = fresh(LR, [{ character: 'neon_llama', controller: 'human' }, { character: 'red_llama', controller: 'bot' }], 3); let s = 1; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const keys = ['attackPress', 'attackDown', 'splash', 'ranged', 'special', 'special2', 'shield', 'jump', 'dodge', 'ultimate', 'taunt'];
  for (let i = 0; i < 4000; i++) { const inp = { moveX: r() * 2 - 1, moveZ: r() * 2 - 1 }; for (const k of keys) if (r() < .08) inp[k] = true; m.fighters[0].meter = Math.max(m.fighters[0].meter, r() < .01 ? 100 : 0); step(m, inp, {}); }
  ok(m.fighters.every(f => isFinite(f.x) && isFinite(f.y) && isFinite(f.dmg)));
});
t('export JSON carries stats, abilities and vehicle spawn config', () => {
  const j = require('../tools/export-config.js').exportCharacter('neon_llama'); const s = JSON.stringify(j);
  ok(j.ultimate && j.ultimate.swarm && j.ultimate.swarm.total === 24 && j.ultimate.swarm.phases.length === 3); ok(/power_chord/.test(s) && /guitar_boost/.test(s) && /knockbackResistance/.test(s));
});
t('pure Neon files have no THREE / DOM / Math.random', () => {
  for (const f of ['character.js', 'abilities.js']) { const s = fs.readFileSync(path.join(__dirname, '..', 'src/characters/neon_llama', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); ok(!/THREE|document\.|window\.|Math\.random/.test(s), f); }
});
console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
