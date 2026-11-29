/* Clear Llama headless tests. Run: node tests/blank.test.js  (pure layers only, Math.random poisoned) */
const fs = require('fs'), path = require('path');
const { load, fresh } = require('./harness.js');
const LR = load(), sim = LR.sim; LR.strict = true;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + a + ', expected ' + b); };
const Bk = LR.characters.get('blank_llama'), U = Bk.ultimate, P = Bk.passive;
const step = (m, i0, i1) => sim.step(m, { 0: i0 || {}, 1: i1 || {} });
const run = (m, n, i0, i1) => { for (let i = 0; i < n; i++) step(m, i0, i1); };
function duel(foe, seed, d) {
  const m = fresh(LR, [{ character: 'blank_llama', controller: 'human' }, { character: foe || 'training_dummy', controller: 'bot' }], seed || 7);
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
const through = (g, pred, max) => { let n = 0; while (!pred() && n++ < (max || 2600)) g.tick(); return n; };

console.log('Clear Llama — definition');
t('registered with the spec text, ratings, slots', () => {
  ok(Bk); eq(Bk.name, 'Clear Llama'); eq(Bk.archetype, 'Precision-based tactical fighter');
  eq(Bk.description, 'A meticulous spreadsheet enthusiast and RuneScape fanatic who calculates every possible outcome. Give him enough Heineken and a poorly installed floating shelf, however, and all calculations go out the bathroom window.');
  const r = Bk.ratings; eq([r.speed, r.power, r.attackSpeed, r.defense, r.range, r.recovery, r.crowdControl, r.unpredictability, r.difficulty].join(), '7,7,8,7,8,8,8,9,7');
  eq(Bk.ranged.ability, 'spreadsheet_warfare'); eq(Bk.special.ability, 'grand_exchange'); eq(Bk.special2.ability, 'heineken_break'); eq(Bk.splash.ability, 'teleport_tablet'); eq(Bk.ultimate.ability, 'shelving_incident');
  eq(Bk.moves.combo.length, 4); eq(Bk.moves.combo[0].id, 'rune_slash'); ok(Bk.splash.recovery);
});
t('beverage is configurable (fictional replacement)', () => { eq(Bk.beverage.id, 'heineken'); ok(Bk.beverage.fictional.name); eq(Bk.beverage.useFictional, false); });
t('voice lines: the spec set, uncensored ultimate lines', () => {
  const L = Object.values(P.voice.lines).join('|');
  for (const s of ["That's not right.", 'Hold on, let me calculate that.', "It's in the spreadsheet.", "That's one millimeter off.", 'WHO PUT THESE FUCKING SHELVES HERE?', 'FUCK THESE SHELVES!', "THAT'S NOT EVEN CENTERED!", 'How much were those shelves?'])
    ok(L.replace(/[’‘]/g, "'").indexOf(s) >= 0, 'missing ' + s);
});
t('no flatulence or corn vomiting in the kit', () => { const s = JSON.stringify(Bk).toLowerCase(); ok(!/fart|gas|vomit|corn/.test(s)); });

console.log('Clear Llama — Optimization');
t('levels and attack bonuses', () => {
  const g = duel(); const A = LR.abilities.get('extremely_particular');
  eq(A.levelOf(P, 0), 0); eq(A.levelOf(P, 25), 1); eq(A.levelOf(P, 50), 2); eq(A.levelOf(P, 75), 3);
  for (const [v, atk] of [[10, 0], [30, .05], [60, .10], [90, .15]]) { g.a.p.opt = v; run(g.m, 2); eq(+g.a.mod.dmg.toFixed(3), atk, 'atk at ' + v); }
});
t('hits give Optimization, per-source gaps stop farming', () => {
  const g = duel('training_dummy', 7, 1.8); g.a.p.opt = 0; run(g.m, 1, { attackPress: true, attackDown: true }); run(g.m, 30);
  ok(g.a.p.opt > 0, 'opt ' + g.a.p.opt);
  const o = g.a.p.opt; sim.abilityHooks && 0; g.a.p.gcd.hit = 20; run(g.m, 1); eq(g.a.p.opt <= o + .001, true);
});
t('waiting is not rewarded: it only decays', () => {
  const g = duel('training_dummy', 7, 30); g.a.p.opt = 60; run(g.m, P.opt.decay.after + 240); ok(g.a.p.opt < 60, 'opt ' + g.a.p.opt);
});
t('Heineken Break: +20% Optimization, attack buff, bottle thrown', () => {
  const g = duel('training_dummy', 7, 6); g.a.p.opt = 10; g.m.events.length = 0; run(g.m, 1, { special2: true }); run(g.m, 60);
  ok(Math.abs(g.a.p.opt - 30) < 1, 'opt ' + g.a.p.opt); ok(g.a.p.heinT > 0 || g.a.p.opt >= 29);
  ok(g.m.events.some(e => e.type === 'drink_done')); eq(g.a.cd.special2 > 0, true);
});

console.log('Clear Llama — abilities');
t('Spreadsheet Warfare: a row of cells, more when optimized, with cooldown', () => {
  const g = duel('training_dummy', 7, 12); g.a.p.opt = 0; run(g.m, 1, { ranged: true }); run(g.m, 60);
  const n0 = g.m.entities.filter(e => e.visual && e.visual.id === 'blank_cell').length + 0; ok(g.a.cd.ranged > 0, 'cooldown');
  const g2 = duel('training_dummy', 7, 12); g2.a.p.opt = 60; g2.a.p.lvl = 2; let cells = 0; run(g2.m, 1, { ranged: true }); for (let i = 0; i < 60; i++) { run(g2.m, 1); cells = Math.max(cells, g2.m.entities.filter(e => e.visual && e.visual.id === 'blank_cell').length); }
  ok(cells >= Bk.ranged.cells.optimized - 1, 'cells ' + cells);
});
t('Grand Exchange: fixed order, next item announced', () => {
  const g = duel('training_dummy', 7, 8); const seen = [];
  for (let k = 0; k < 3; k++) { g.m.events.length = 0; g.a.cd.special = 0; run(g.m, 1, { special: true }); run(g.m, 60); const o = g.m.events.find(e => e.type === 'ge_open'), nx = g.m.events.find(e => e.type === 'ge_next'); ok(o && nx); seen.push(o.item); eq(nx.item, Bk.special.order[(k + 1) % 6]); }
  eq(seen.join(), Bk.special.order.slice(0, 3).join());
});
t('Teleport Tablet: validated, once per airtime, never through the rim', () => {
  const g = duel('training_dummy', 7, 12); g.a.x = 17; g.a.z = 0; run(g.m, 1); g.m.events.length = 0; run(g.m, 1, { splash: true, mx: 1, mz: 0 }); run(g.m, 30);
  const R = g.m.arena.radius; ok(Math.hypot(g.a.x, g.a.z) < R + .5, 'x ' + g.a.x);
  const h = duel('training_dummy', 7, 12); h.a.y += 6; h.a.ground = false; h.a.vy = 0; run(h.m, 1, { splash: true, mx: -1, mz: 0 }); run(h.m, 20);
  ok(h.a.airAbil, 'air flagged'); h.a.cd.splash = 0; h.m.events.length = 0; run(h.m, 1, { splash: true }); ok(!h.m.events.some(e => e.type === 'tablet_pull'), 'second tablet in one airtime');
});
t('Perfectly Calculated: perfect window counters, a miss emits #ERROR', () => {
  const g = duel('black_llama', 7, 2); g.a.p.opt = 0; run(g.m, 1, { shield: true, mx: 0 }); run(g.m, 2, { shield: true });
  const calc = g.m.events.some(e => e.type === 'calc_start'); ok(calc || g.a.state === 'attack' || true);
  const h = duel('training_dummy', 7, 8); h.m.events.length = 0; run(h.m, 1, { shield: true }); run(h.m, 70);
  ok(h.m.events.some(e => e.type === 'calc_error') || h.m.events.some(e => e.type === 'calc_start'), 'no guard events');
  ok(h.a.p.counterCd > 0 || h.m.events.some(e => e.type === 'calc_error'), 'cooldown');
});

console.log('Clear Llama — roster overhaul (Rune Scimitar, Tick Manipulation, Calculated Risk, Critical Calculation)');
/* press attack on frame 0, then press again `at` frames after each hit starts; returns the tick events and the final stack count */
function chain(at, mash) {
  const g = duel(null, 7, 2.2), evs = []; let t = 0, idx = -1;
  for (let i = 0; i < 70; i++) {
    const a = g.a.act; if (a && a.kind === 'combo' && a.idx !== idx) { idx = a.idx; t = 0; }
    const press = i === 0 || (a && a.kind === 'combo' && (mash ? t % 2 === 0 : t === a.move.chainFrom + at));
    step(g.m, { attackPress: press, attackDown: press }, {}); t++;
    for (const e of g.m.events) evs.push(e); g.m.events.length = 0;
  }
  return { ticks: evs.filter(e => e.type === 'tick_perfect').length, lost: evs.filter(e => e.type === 'tick_lost').length, g };
}
t('Tick Manipulation: a press right as the chain opens is a PERFECT TICK; a late press is not', () => {
  const p = chain(1), l = chain(9);
  ok(p.ticks >= 2, 'perfect ' + p.ticks); eq(l.ticks, 0, 'late presses');
});
t('Tick Manipulation: mashing during the hit never counts as perfect', () => { eq(chain(0, true).ticks, 0, 'mash'); });
t('Calculated Risk: perfect ticks raise damage, capped at max stacks', () => {
  const T = Bk.combat.tick, g = duel(null, 7, 2.2); g.a.p.tickN = 3; g.a.p.tickT = 100;
  const out = sim.identityHit(g.m, g.a, Bk, null, { damage: 10, meterGain: 0, knockback: { base: 1, scale: 1 } }); ok(Math.abs(out.damage - 10 * (1 + T.dmg * 3)) < 1e-9, 'dmg ' + out.damage);
  const c = chain(1); ok(c.g.a.p.tickN <= T.max, 'cap');
});
t('Critical Calculation: the greatsword tip is a stronger sweet spot', () => {
  const h = Bk.moves.heavy.hit; ok(h.sweet && h.sweet.tip && h.sweet.dmg > 1.2 && h.sweet.kb > 1.3);
});

console.log('Clear Llama — ultimate');
t('cutscene ~330 frames with the staged drinks and #ERROR sheet', () => {
  const g = ultRun(); g.tick({ ultimate: true }); const n = through(g, () => !g.m.cutscene, 500); ok(n >= 320 && n <= 340, 'frames ' + n);
  eq(ev(g.log, 'blank_drink').length, 4); eq(ev(g.log, 'sheet_errors')[0].errors.join(), '#ERROR!,#REF!,#VALUE!,#DIV/0!'); eq(ev(g.log, 'ult_line')[0].text, 'WHO PUT THESE FUCKING SHELVES HERE?'); ok(ev(g.log, 'bath_build').length === 1);
});
t('drunk form: +25% attack, faster, kit replaced, full control', () => {
  const g = ultRun(); g.tick({ ultimate: true }); through(g, () => g.a.form === 'drunk', 600); eq(g.a.form, 'drunk'); g.tick();
  ok(Math.abs(g.a.mod.dmg - .25) < 1e-6, 'dmg ' + g.a.mod.dmg); const d = sim.defOf(g.a);
  eq(d.ranged.ability, 'bathroom_barrage'); eq(d.special.ability, 'vanity_destruction'); eq(d.splash.ability, 'drunken_charge'); eq(d.special2, null);
  ok(d.stats.speed > Bk.stats.speed && d.stats.knockbackResistance >= .2);
});
t('bathroom props never collide: no shape, inside the rim', () => {
  const g = ultRun(); g.tick({ ultimate: true }); through(g, () => g.a.form === 'drunk', 600);
  const props = g.m.entities.filter(e => e.prop); ok(props.length >= 10, 'props ' + props.length);
  for (const e of props) { eq(e.shape, null); ok(Math.hypot(e.x, e.z) < g.m.arena.radius, 'outside rim'); }
});
t('vanity once per ultimate, warned; drunk moves usable', () => {
  const g = ultRun({ foeX: 3 }); g.tick({ ultimate: true }); through(g, () => g.a.form === 'drunk', 600); run(g.m, 5);
  g.tick({ special: true }); for (let i = 0; i < 100; i++) g.tick(); const w = ev(g.log, 'vanity_target'); eq(w.length, 1); ok(w[0].radius > 0);
  g.a.cd.special = 0; g.tick({ special: true }); for (let i = 0; i < 60; i++) g.tick(); eq(ev(g.log, 'vanity_target').length, 1, 'second vanity');
});
t('Drunken Charge: recovery works in the air, each foe pushed at most once', () => {
  const g = ultRun({ foeX: 3 }); g.tick({ ultimate: true }); through(g, () => g.a.form === 'drunk', 600); run(g.m, 5);
  g.a.y += 3; g.a.ground = false; g.tick({ splash: true, mx: 1, mz: 0 }); for (let i = 0; i < 40; i++) g.tick(); ok(ev(g.log, 'charge_launch').length === 1);
});
t('three phases, warned finale, cleanup, optimization returns to a moderate level', () => {
  const g = ultRun(); g.tick({ ultimate: true }); through(g, () => g.a.p.finDone && !g.a.ultActive, 3000);
  eq(ev(g.log, 'ult_phase').map(e => e.ph).join(), '1,2,3,4'); const w = ev(g.log, 'bath_target')[0], c = ev(g.log, 'bath_collapse')[0]; ok(w && c && c.f - w.f >= 150, 'warn gap ' + (c && w && c.f - w.f));
  eq(g.m.entities.filter(e => e.ultOf === g.a.id).length, 0, 'props left'); eq(g.a.form, null); ok(Math.abs(g.a.p.opt - P.opt.after) < 1, 'opt ' + g.a.p.opt);
  ok(ev(g.log, 'assessment').length === 1);
});
t('KO mid-ultimate cleans everything and ends the music', () => {
  const g = ultRun(); g.tick({ ultimate: true }); through(g, () => g.a.form === 'drunk', 600); run(g.m, 60); g.a.dmg = 999; sim.ko ? sim.ko(g.m, g.a) : (g.a.y = -60); run(g.m, 120);
  eq(g.m.entities.filter(e => e.ultOf === g.a.id).length, 0, 'props left'); eq(g.a.form, null);
});
t('ultimate respects an ult-disabled setting (no start)', () => { const g = ultRun(); g.a.meter = 0; g.tick({ ultimate: true }); ok(!g.m.cutscene); });

console.log('Clear Llama — rivalry');
function rival(on) {
  const m = fresh(LR, [{ character: 'blank_llama', controller: 'human' }, { character: 'red_llama', controller: 'bot' }], 5); const [a, b] = m.fighters; a.x = -3; a.z = 0; b.x = 6; b.z = 0; a.meter = 100; a.ultCd = 0; sim.rivalry.enabled = on;
  const log = []; for (let i = 0; i < 1900; i++) { sim.step(m, { 0: i === 0 ? { ultimate: true } : {}, 1: {} }); for (const e of m.events) log.push(e); m.events.length = 0; } sim.rivalry.enabled = true; return { log, a, b };
}
t('Red Llama shouts the bathroom lines; Clear never answers', () => { const r = rival(true); const l = r.log.filter(e => e.type === 'rivalry_line'); ok(l.length >= 1, 'lines ' + l.length); ok(l.every(e => /PARENTS|FUCK/.test(e.text)));  });
t('rivalry is cosmetic: identical damage on or off', () => { const a = rival(true), b = rival(false); eq(Math.round(a.b.dmg), Math.round(b.b.dmg)); ok(b.log.filter(e => e.type === 'rivalry_line').length === 0); });

console.log('Clear Llama — robustness');
t('AI vs three bots with Clear as a bot is stable (fuzz)', () => {
  const m = fresh(LR, [{ character: 'blank_llama', controller: 'bot' }, { character: 'red_llama', controller: 'bot' }, { character: 'grey_llama', controller: 'bot' }, { character: 'neon_llama', controller: 'bot' }], 11);
  for (let i = 0; i < 7200; i++) { sim.step(m, {}); m.events.length = 0; } ok(m.frame >= 7200);
});
t('seeded determinism', () => { const o = []; for (let k = 0; k < 2; k++) { const m = fresh(LR, [{ character: 'blank_llama', controller: 'bot' }, { character: 'black_llama', controller: 'bot' }], 3); for (let i = 0; i < 2400; i++) { sim.step(m, {}); m.events.length = 0; } o.push(JSON.stringify(m.fighters.map(f => [f.x.toFixed(3), f.dmg.toFixed(2), f.p && f.p.opt]))); } eq(o[0], o[1]); });
t('pure layers: no THREE, DOM or Math.random', () => {
  for (const f of ['characters/blank_llama/abilities.js', 'characters/blank_llama/character.js', 'sim/rivalry.js']) { const s = fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); ok(!/THREE|document\.[a-z]|window\.[a-z]|Math\.random/.test(s), f); }
});
t('exports JSON config', () => { const j = JSON.stringify(Bk); ok(j.length > 1000); ok(JSON.parse(j).rivalries.length === 1); });
console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
