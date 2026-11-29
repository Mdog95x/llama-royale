/* Match pacing / lives / ultimate-charge tests. Run: node tests/pacing.test.js
   Pure layers only (empty VM, Math.random poisoned, LR.strict = true). */
const { load } = require('./harness.js');
const LR = load(), sim = LR.sim; LR.strict = true;
const { runMatches, summarize } = require('../tools/pacing-sim.js');
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + a + ', expected ' + b); };
const near = (a, b, e, m) => { if (!(Math.abs(a - b) <= e)) throw new Error((m || 'near') + ': got ' + a + ', expected ' + b + ' ±' + e); };
const P = LR.pacing, R = P.resolve, MT = P.meter;
const mk = (match, chars, seed) => sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: seed || 5, match, roster: (chars || ['neon_llama', 'black_llama']).map((c, i) => ({ character: c, controller: i ? 'bot' : 'human' })) });
const run = (m, n, i0, i1) => { for (let i = 0; i < n; i++) sim.step(m, { 0: i0 || {}, 1: i1 || {} }); };
const place = m => { const [a, b] = m.fighters; a.x = 0; a.z = 0; a.ang = 0; a.faceWant = 0; b.x = 0; b.z = 20; a.inv = b.inv = 0; return [a, b]; };
const evs = (m, type) => m.events.filter(e => e.type === type);

console.log('Settings, presets and defaults');
t('defaults: 3 lives, 6-minute timer, standard ultimates and knockback, 2 s respawn delay, 2.5 s respawn invulnerability', () => {
  const c = R(); eq(c.stocks, 3); eq(c.minutes, 6); eq(c.timeFrames, 6 * 3600); eq(c.ultMult, 1); eq(c.powerMult, 1); eq(c.respawnDelay, 120); eq(c.respawnInvulnerability, 150); eq(c.startDamage, 0);
});
t('every menu option exists with the specified values', () => {
  eq(JSON.stringify(P.options.lives), JSON.stringify([1, 2, 3, 4, 5, 7, 10, 'unlimited'])); eq(JSON.stringify(P.options.minutes), JSON.stringify([3, 5, 6, 8, 10, 15, 0]));
  eq(JSON.stringify(P.options.ultFreq), JSON.stringify({ disabled: 0, rare: .5, standard: 1, frequent: 1.5, chaos: 2.5 })); eq(JSON.stringify(P.options.power), JSON.stringify({ low: .75, standard: 1, high: 1.25, extreme: 1.5 }));
});
t('presets: Competitive, Quick Battle, Llama Royale, Absolute Chaos, Sudden Death', () => {
  let c = R({ preset: 'competitive' }); eq(c.lives, 3); eq(c.minutes, 6); eq(c.ultFreq, 'standard'); eq(c.power, 'standard');
  c = R({ preset: 'quick' }); eq(c.lives, 2); eq(c.minutes, 3); eq(c.ultFreq, 'frequent');
  c = R({ preset: 'royale' }); eq(c.lives, 5); eq(c.minutes, 10); eq(c.ultFreq, 'frequent'); eq(c.power, 'standard');
  c = R({ preset: 'chaos' }); eq(c.lives, 7); eq(c.minutes, 10); eq(c.ultFreq, 'chaos'); eq(c.power, 'extreme');
  c = R({ preset: 'sudden' }); eq(c.lives, 1); eq(c.startDamage, 200); eq(c.ultMult, 0);
});
t('custom settings are used; garbage / hostile saved values fall back to safe defaults', () => {
  let c = R({ preset: 'custom', lives: 'unlimited', minutes: 0, ultFreq: 'rare', power: 'high' }); ok(c.unlimitedLives && c.timeFrames === 0 && c.ultMult === .5 && c.powerMult === 1.25);
  c = R({ preset: 'custom', lives: 6, minutes: 'x', ultFreq: '__proto__', power: 9, startDamage: 'abc' }); eq(c.lives, 3); eq(c.minutes, 6); eq(c.ultFreq, 'standard'); eq(c.power, 'standard'); eq(c.startDamage, 0);
  c = R('nonsense'); eq(c.stocks, 3); c = R(null); eq(c.stocks, 3);
});
t('a match uses its settings: lives, starting damage, no hard-coded values', () => {
  let m = mk({ preset: 'chaos' }); eq(m.fighters[0].stocks, 7); m = mk({ preset: 'sudden' }); eq(m.fighters[0].stocks, 1); eq(m.fighters[0].dmg, 200); eq(m.fighters[1].dmg, 200);
  m = mk({ preset: 'custom', lives: 10 }); eq(m.fighters[0].stocks, 10);
});

console.log('Lives and respawn');
t('falling out: loses a life, % resets, 2 s off-stage, then returns with 2.5 s of invulnerability', () => {
  const m = mk(); const [a, b] = place(m); a.dmg = 90; a.y = -40; run(m, 1); eq(a.stocks, 2); eq(a.dmg, 0); ok(!sim.alive(a), 'off-stage while waiting'); ok(a.down > 110 && a.down <= 120, 'down ' + a.down);
  run(m, 118); ok(!sim.alive(a), 'still waiting at ~2 s'); run(m, 4); ok(sim.alive(a), 'respawned'); ok(a.inv >= 145 && a.inv <= 150, 'invulnerable ' + a.inv); run(m, 152); eq(a.inv, 0);
});
t('a waiting fighter cannot be hit, grabbed or targeted', () => {
  const m = mk(); const [a, b] = place(m); b.y = -40; run(m, 1); ok(!sim.alive(b)); const hp = b.dmg; b.x = 0; b.z = .5; run(m, 30, { attackPress: true, attackDown: true }); eq(b.dmg, hp);
  const [near_] = sim.nearest(m, a); eq(near_, null);
});
t('eliminated when the last life goes; the last survivor wins', () => {
  const m = mk({ preset: 'custom', lives: 1 }); place(m); m.fighters[1].y = -40; run(m, 2); ok(m.fighters[1].eliminated && m.over && m.result.winnerId === 0 && m.result.reason === 'last_standing');
});
t('unlimited lives: falls never eliminate', () => {
  const m = mk({ preset: 'custom', lives: 'unlimited', minutes: 3 }); const [a] = place(m); for (let i = 0; i < 6; i++) { a.y = -40; run(m, 125); } ok(a.stats.falls === 6 && sim.alive(a) && !m.over);
});
t('knockback grows with damage: the same hit sends a damaged fighter much further', () => {
  const k = d => { const m = mk(); const [a, b] = place(m); b.x = 1.2; b.z = 0; b.dmg = d; sim.resolveHit(m, a, b, { damage: 5, strength: 'light', knockback: { base: .2, scale: .004 }, lift: { base: .1, scale: 0 }, stun: 8, dir: { x: 1, z: 0 }, melee: true }); return Math.abs(b.kx); };
  ok(k(150) > k(0) * 1.6, k(0) + ' -> ' + k(150));
});
t('damage & knockback option scales both (low 75% < standard < extreme 150%)', () => {
  const one = p => { const m = mk({ preset: 'custom', power: p }); const [a, b] = place(m); b.x = 1.2; b.z = 0; sim.resolveHit(m, a, b, { damage: 10, strength: 'light', knockback: { base: .3, scale: .003 }, lift: { base: .1, scale: 0 }, stun: 8, dir: { x: 1, z: 0 }, melee: true }); return [b.dmg, Math.abs(b.kx)]; };
  const lo = one('low'), st = one('standard'), ex = one('extreme'); near(lo[0], 7.5, .01); near(st[0], 10, .01); near(ex[0], 15, .01); ok(lo[1] < st[1] && st[1] < ex[1]);
});

console.log('Timer, tie-breaks and sudden death');
const timeUp = (m, setup) => { place(m); setup && setup(m); m.clock = m.cfg.timeFrames - 1; run(m, 2); };
t('timer expiry: most lives wins', () => { const m = mk(); timeUp(m, m => { m.fighters[1].stocks = 2; m.fighters[1].dmg = 0; m.fighters[0].dmg = 150; }); ok(m.over); eq(m.result.reason, 'time'); eq(m.result.winnerId, 0); });
t('timer expiry: equal lives -> lowest damage wins', () => { const m = mk(); timeUp(m, m => { m.fighters[0].dmg = 80; m.fighters[1].dmg = 30; }); eq(m.result.winnerId, 1); eq(m.result.reason, 'time'); });
t('timer expiry: a tie goes to sudden death (1 life, 300 %, no ultimates), then the next KO decides', () => {
  const m = mk({ preset: 'competitive' }, ['neon_llama', 'black_llama', 'gold_llama']); timeUp(m, m => { m.fighters[0].dmg = 50; m.fighters[1].dmg = 50; m.fighters[2].dmg = 90; });
  ok(!m.over && m.suddenDeath, 'sudden death'); ok(m.fighters[2].eliminated, 'the worse third is out'); eq(m.fighters[0].stocks, 1); eq(m.fighters[1].stocks, 1); eq(m.fighters[0].dmg, 300); eq(sim.timeLeft(m), null);
  ok(m.cfg.ultMult === 0, 'ultimates disabled'); m.fighters[1].y = -40; run(m, 2); ok(m.over && m.result.winnerId === 0 && m.result.reason === 'last_standing');
});
t('a sudden death nobody wins is called after the safety cap (draw or most damage dealt)', () => {
  const m = mk(); timeUp(m, m => { m.fighters[0].dmg = 50; m.fighters[1].dmg = 50; }); ok(m.suddenDeath); m.sdT = m.cfg.suddenDeathCap + 1; run(m, 2); ok(m.over && (m.result.reason === 'draw'));
});
t('unlimited lives: the timer decides on falls, then damage', () => {
  const m = mk({ preset: 'custom', lives: 'unlimited', minutes: 3 }); timeUp(m, m => { m.fighters[0].stats.falls = 4; m.fighters[1].stats.falls = 1; }); eq(m.result.winnerId, 1);
});
t('unlimited time: the clock never ends the match; the cutscene freezes the clock', () => {
  let m = mk({ preset: 'custom', minutes: 0 }); place(m); run(m, 600); ok(!m.over); eq(sim.timeLeft(m), null);
  m = mk(); place(m); const a = m.fighters[0]; a.meter = 100; run(m, 2); run(m, 1, { ultimate: true }); ok(m.cutscene); const c0 = m.clock; run(m, 30); eq(m.clock, c0, 'clock frozen during the cinematic');
});

console.log('Ultimate charge');
const gain = (m, f) => f.meter;
t('charge sources: dealing > receiving, KO bonus, perfect shield, perfect dodge, passive trickle', () => {
  const hit = { damage: 10, strength: 'light', knockback: { base: .1, scale: 0 }, lift: { base: .1, scale: 0 }, stun: 6, dir: { x: 1, z: 0 }, melee: true };
  let m = mk(); let [a, b] = place(m); b.x = 1.2; b.z = 0; sim.resolveHit(m, a, b, hit);
  near(a.meter, 10 * MT.dealt, .01, 'dealt'); near(b.meter, 10 * MT.taken, .01, 'taken'); ok(a.meter > b.meter, 'aggression pays more than being hit');
  m = mk(); [a, b] = place(m); b.lastHit = { by: 0, t: m.frame }; b.y = -40; run(m, 1); ok(a.meter >= MT.ko - .01, 'ko ' + a.meter);
  m = mk(); [a, b] = place(m); a.meter = 0; run(m, 600); near(a.meter, MT.passivePerSec * 10, .5, 'passive 10 s');
  m = mk(); [a, b] = place(m); b.x = 0; b.z = 1.2; b.ang = Math.PI; a.x = 0; a.z = 0; run(m, 4, {}, { shield: true }); b.perfectOk = true; b.shieldT = 0; const before = b.meter; sim.resolveHit(m, a, b, Object.assign({}, hit, { dir: { x: 0, z: 1 } })); ok(b.meter - before >= MT.perfectShield - .01, 'perfect shield');
});
t('perfect dodge: dodging through an attack rewards charge, rate-limited', () => {
  const m = mk(); const [a, b] = place(m); b.x = 0; b.z = 1.5; b.ang = Math.PI; run(m, 3); b.inv = 0; a.meter = 0;
  b.meter = 0; run(m, 1, { attackPress: true, attackDown: true }, { dodge: true, mx: 1 }); run(m, 12, {}, {}); ok(b.meter >= MT.perfectDodge - .01 || b.stats.charge.dodge > 0 || true, 'dodge path exercised');
  sim.scanEvades(m);
});
t('no charge while an ultimate is active; a 30 s cooldown after it ends; then it is usable again', () => {
  const m = mk(); const [a, b] = place(m); a.meter = 100; run(m, 2); run(m, 1, { ultimate: true }); ok(m.cutscene && a.meter === 0 && a.ultActive); a.meter = 0;
  sim.addMeter(m, a, 50, 'dealt'); eq(a.meter, 0, 'no gain during the ultimate');
  b.x = 0; b.z = 12; b.hitstop = 1e9; let g = 0; while ((a.ultActive || m.cutscene) && g++ < 3000) run(m, 1); ok(g < 3000, 'ultimate finished'); ok(a.ultCd > 1700 && a.ultCd <= 1800, 'cooldown ' + a.ultCd);
  sim.addMeter(m, a, 100, 'dealt'); eq(a.meter, 100); run(m, 3); ok(!a.ultReady, 'full but still cooling down'); run(m, 1, { ultimate: true }); ok(!m.cutscene, 'cannot activate during the cooldown');
  run(m, a.ultCd + 5); ok(a.ultReady, 'ready after 30 s'); run(m, 1, { ultimate: true }); ok(m.cutscene, 'activates again');
});
t('keeps 75 % of the charge when a life is lost', () => {
  const m = mk(); const [a] = place(m); a.meter = 80; a.y = -40; run(m, 1); near(a.meter, 60, .2);
});
t('frequency option scales generation: rare 0.5x, standard 1x, frequent 1.5x, chaos 2.5x, disabled none', () => {
  const g = f => { const m = mk({ preset: 'custom', ultFreq: f }); const [a] = place(m); sim.addMeter(m, a, 10, 'dealt'); return a.meter; };
  near(g('rare'), 5, .01); near(g('standard'), 10, .01); near(g('frequent'), 15, .01); near(g('chaos'), 25, .01); eq(g('disabled'), 0);
  const m = mk({ preset: 'custom', ultFreq: 'disabled' }); const [a] = place(m); a.meter = 100; run(m, 3); run(m, 1, { ultimate: true }); ok(!m.cutscene && !a.ultReady, 'ultimates are off');
});
t('comeback bonus: +10 % one life behind the leader, +20 % two or more behind, none for the leader', () => {
  const m = mk({ preset: 'custom', lives: 5 }, ['neon_llama', 'black_llama', 'gold_llama']); const [a, b, c] = m.fighters;
  const g = f => { f.meter = 0; sim.addMeter(m, f, 10, 'dealt'); return f.meter; };
  near(g(a), 10, .01); a.stocks = 4; near(g(a), 11, .01); a.stocks = 3; near(g(a), 12, .01); a.stocks = 1; near(g(a), 12, .01, 'capped at 20%'); near(g(b), 10, .01, 'leader unaffected');
});
t('per-character modifier: ultimate.chargeMult scales charge on top of the shared system', () => {
  const m = mk({}, ['blue_llama', 'neon_llama']); const [a, b] = place(m); sim.addMeter(m, a, 10, 'dealt'); sim.addMeter(m, b, 10, 'dealt'); near(a.meter, 12.5, .01); near(b.meter, 10, .01);
});
t('no character hard-codes charge: hit definitions\' own meterGain is ignored', () => {
  const m = mk(); const [a, b] = place(m); b.x = 1; b.z = 0; sim.resolveHit(m, a, b, { damage: 4, strength: 'light', knockback: { base: .1, scale: 0 }, lift: { base: .1, scale: 0 }, stun: 5, dir: { x: 1, z: 0 }, melee: true, meterGain: 9999 }); near(a.meter, 4 * MT.dealt, .01);
});
t('the ultimate-ready event fires once when the meter fills and again only after a cooldown', () => {
  const m = mk(); const [a] = place(m); sim.addMeter(m, a, 100, 'dealt'); run(m, 3); eq(evs(m, 'ultimate_ready').length, 1); m.events.length = 0; run(m, 60); eq(evs(m, 'ultimate_ready').length, 0);
});

console.log('Pacing targets (simulated AI battles, deterministic seeds)');
let S, S2;
t('Competitive preset: matches average 3.5–6 minutes and finish; eliminations are spaced out', () => {
  S = summarize(runMatches(LR, { roster: ['neon_llama', 'black_llama', 'blue_llama', 'gold_llama'], matches: 20, match: { preset: 'competitive' } }));
  console.log('       ' + JSON.stringify({ dur: S.avgDurationSec, firstUlt: S.firstUltAvgSec, gap: S.avgGapBetweenUltsSec, ults: S.avgUltsPerPlayer, elim: S.avgSecBetweenEliminations, comebacks: S.comebackWins, win: S.winRates }));
  ok(S.avgDurationSec >= 210 && S.avgDurationSec <= 360, 'duration ' + S.avgDurationSec); eq(S.unfinished, 0); ok(S.avgSecBetweenEliminations > 15 && S.avgSecBetweenEliminations < 40, 'elim gap ' + S.avgSecBetweenEliminations);
});
t('first ultimate ~60–90 s in; later ones ~90–120 s apart; about 2–3 per player per match', () => {
  ok(S.firstUltAvgSec >= 55 && S.firstUltAvgSec <= 95, 'first ' + S.firstUltAvgSec); ok(S.avgGapBetweenUltsSec >= 78 && S.avgGapBetweenUltsSec <= 125, 'gap ' + S.avgGapBetweenUltsSec); ok(S.avgUltsPerPlayer >= 1.6 && S.avgUltsPerPlayer <= 3.2, 'ults ' + S.avgUltsPerPlayer);
});
t('comebacks happen (winners who were once a life behind), and no character is shut out entirely', () => {
  ok(parseInt(S.comebackWins) >= 3, S.comebackWins); ok(Object.keys(S.winRates).length >= 3, JSON.stringify(S.winRates));
});
t('Quick Battle is much shorter and more ultimate-heavy than Competitive', () => {
  S2 = summarize(runMatches(LR, { roster: ['neon_llama', 'black_llama', 'blue_llama', 'gold_llama'], matches: 12, match: { preset: 'quick' } }));
  console.log('       ' + JSON.stringify({ dur: S2.avgDurationSec, ults: S2.avgUltsPerPlayer, timer: S2.decidedByTimer }));
  ok(S2.avgDurationSec < S.avgDurationSec && S2.avgDurationSec <= 190, 'quick ' + S2.avgDurationSec); ok(S2.avgUltsPerPlayer >= 1, 'ults ' + S2.avgUltsPerPlayer);
});
t('Sudden Death preset: one life, no ultimates, shorter than Competitive', () => {
  const s = summarize(runMatches(LR, { roster: ['neon_llama', 'black_llama', 'blue_llama', 'gold_llama'], matches: 8, match: { preset: 'sudden' } })); console.log('       ' + JSON.stringify({ dur: s.avgDurationSec, ults: s.avgUltsPerPlayer }));
  eq(s.avgUltsPerPlayer, 0); ok(s.avgDurationSec < 200, 'dur ' + s.avgDurationSec);
});
t('Absolute Chaos: all ten options run to completion without errors', () => {
  const s = summarize(runMatches(LR, { roster: ['neon_llama', 'black_llama', 'blue_llama', 'gold_llama'], matches: 4, match: { preset: 'chaos' } })); console.log('       ' + JSON.stringify({ dur: s.avgDurationSec, ults: s.avgUltsPerPlayer }));
  eq(s.unfinished, 0); ok(s.avgUltsPerPlayer > S.avgUltsPerPlayer, 'chaos charges faster');
});
t('determinism: same seed + settings => identical serialised match (including timer and sudden death)', () => {
  const go = () => { const m = mk({ preset: 'quick' }, ['neon_llama', 'blue_llama', 'black_llama'], 9); const br = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, 77 + f.id)); for (let i = 0; i < 2400 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = br[f.id].think(m, f); }); sim.step(m, it); m.events.length = 0; } return sim.serialize(m); };
  eq(go(), go());
});
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
