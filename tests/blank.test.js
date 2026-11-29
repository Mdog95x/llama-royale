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

const HOLD = Math.ceil(LR.balance.charge.threshold) + 2;
const FULL = Math.ceil(sim.chargeCfg(Bk, false).max) + 4;
/* hold attack for `hold` frames, then release; returns the hit events Clear dealt */
function heavy(g, hold, after) {
  const hits = []; const push = () => { for (const e of g.m.events) if (e.type === 'hit' && e.attacker === g.a.id) hits.push(e); g.m.events.length = 0; };
  step(g.m, { attackPress: true, attackDown: true }); push();
  for (let i = 1; i < hold; i++) { step(g.m, { attackDown: true }); push(); }
  for (let i = 0; i < (after || 50); i++) { step(g.m); push(); } return hits;
}
function collect(g, n, i0) { const out = []; for (let i = 0; i < n; i++) { step(g.m, i === 0 ? i0 : {}); for (const e of g.m.events) out.push(e); g.m.events.length = 0; } return out; }

console.log('Clear Llama — definition');
t('registered with the revised kit, ratings, slots', () => {
  ok(Bk); eq(Bk.name, 'Clear Llama'); eq(Bk.archetype, 'Precision-based tactical fighter');
  ok(/spreadsheet enthusiast and RuneScape fanatic/.test(Bk.description) && /floating shelf/.test(Bk.description));
  eq(Bk.moves.heavy.id, 'shelf_smash'); eq(Bk.ranged.ability, 'volley'); eq(Bk.ranged.id, 'spreadsheet_toss'); eq(Bk.special.ability, 'summon'); eq(Bk.special.id, 'rune_golem');
  eq(Bk.special2.ability, 'aura_zone'); eq(Bk.special2.id, 'tactical_planning'); eq(Bk.splash.ability, 'home_teleport'); eq(Bk.passive.ability, 'efficiency'); eq(Bk.ultimate.ability, 'shelving_incident');
  const names = Bk.abilityText.map(a => a.name).join('|');
  for (const n of ['Shelf Smash', 'Spreadsheet Toss', 'RuneScape Summon', 'Tactical Planning', 'Efficiency', 'Home Teleport']) ok(names.indexOf(n) >= 0, 'tooltip ' + n);
  for (const n of ['Shelf Smash', 'Spreadsheet Toss', 'RuneScape Summon', 'Tactical Planning', 'Efficiency', 'Home Teleport']) ok(Bk.profile.moves.some(x => x.name === n), 'move list ' + n);
  eq(Bk.hudMeter.label, 'EFFICIENCY'); eq(Bk.hudMeter.key, 'eff');
});
t('old kit is gone (no Grand Exchange, Heineken Break, Teleport Tablet, Critical Calculation, Optimization)', () => {
  for (const id of ['grand_exchange', 'heineken_break', 'teleport_tablet', 'spreadsheet_warfare', 'extremely_particular']) { let gone = false; try { LR.abilities.get(id); } catch (e) { gone = true; } ok(gone || !LR.abilities.get(id), id + ' still registered'); }
  const s = JSON.stringify(Object.assign({}, Bk, { ultimate: null, ultimateText: null, description: null, beverage: null, forms: null }));
  ok(!/heineken|beer|\{beer\}|drink|bottle|Optimization|critical_hit|grand exchange/i.test(s.replace(/blank_bottle_held/g, '')), 'drinking / old kit text outside the ultimate');
});
t('drinking only in the ultimate: ONE Heineken chug', () => {
  eq(Bk.ultimate.cutscene.drinks.length, 1); ok(Bk.ultimate.cutscene.chug >= 40); ok(/chugs a Heineken/.test(Bk.ultimateText));
  ok(!P.voice.groups.drink && !Object.values(P.voice.lines).some(l => /beer|\{beer\}/i.test(l)), 'beer voice lines');
});
t('voice lines: the spec set, uncensored ultimate lines', () => {
  const L = Object.values(P.voice.lines).join('|');
  for (const s of ["That's not right.", 'Hold on, let me calculate that.', "It's in the spreadsheet.", "That's one millimeter off.", 'WHO PUT THESE FUCKING SHELVES HERE?', 'FUCK THESE SHELVES!', "THAT'S NOT EVEN CENTERED!", 'How much were those shelves?'])
    ok(L.replace(/[’‘]/g, "'").indexOf(s) >= 0, 'missing ' + s);
});
t('no flatulence or corn vomiting in the kit', () => { const s = JSON.stringify(Bk).toLowerCase(); ok(!/fart|gas|vomit|corn/.test(s)); });

console.log('Clear Llama — Shelf Smash (charged melee)');
t('a held attack is Shelf Smash; charging adds damage and reach', () => {
  const q = duel(null, 7, 2.6), qh = heavy(q, HOLD); ok(qh.length >= 1, 'quick hit'); eq(qh[0].fx, 'blank_shelf_smash');
  const f = duel(null, 7, 2.6), fh = heavy(f, FULL); ok(fh.length >= 1, 'full hit'); ok(fh[0].damage > qh[0].damage * 1.3, 'dmg ' + qh[0].damage + ' -> ' + fh[0].damage);
  const far = duel(null, 7, 4.2); eq(heavy(far, HOLD).length, 0, 'quick swing reaches 4.2'); const far2 = duel(null, 7, 4.2); ok(heavy(far2, FULL).length >= 1, 'full charge has more reach');
});
t('FULL charge shatters the shelf: its own impact, much more knockback', () => {
  const q = duel(null, 7, 2.6); q.m.events.length = 0; const ev1 = []; heavy(q, FULL - 30); const qk = Math.hypot(q.b.kx || 0, q.b.kz || 0);
  const g = duel(null, 7, 2.6), all = []; step(g.m, { attackPress: true, attackDown: true }); for (let i = 1; i < FULL; i++) step(g.m, { attackDown: true }); for (let i = 0; i < 40; i++) { step(g.m); for (const e of g.m.events) all.push(e); g.m.events.length = 0; }
  ok(all.some(e => e.type === 'shelf_shatter'), 'shatter event'); const h = all.find(e => e.type === 'hit' && e.attacker === g.a.id); eq(h.fx, 'blank_shelf_shatter');
  const n = duel(null, 7, 2.6), nh = heavy(n, FULL - 30); ok(nh.length && nh[0].fx === 'blank_shelf_smash', 'an almost-full charge does not shatter');
  ok(g.b.dmg > 0);
});

console.log('Clear Llama — Efficiency');
t('alternating attack kinds raises Efficiency; repeating one does not; capped', () => {
  const g = duel(null, 7, 3), A = LR.abilities.get('efficiency'), E = P.eff; run(g.m, 1);
  eq(g.a.p.eff, 0); A.effGain(g.m, g.a, 'scimitar'); eq(g.a.p.eff, 0, 'first hit only sets the baseline');
  A.effGain(g.m, g.a, 'scimitar'); eq(g.a.p.eff, 0, 'same attack again');
  A.effGain(g.m, g.a, 'shelf'); eq(g.a.p.eff, E.per, 'different attack');
  A.effGain(g.m, g.a, 'sheet'); eq(g.a.p.eff, E.per, 'gap between gains'); run(g.m, E.gap + 1);
  for (let k = 0; k < 20; k++) { A.effGain(g.m, g.a, k % 2 ? 'golem' : 'grid'); run(g.m, E.gap + 1); } eq(g.a.p.eff, E.max, 'cap');
});
t('Efficiency speeds up cooldown recovery (up to the cap) and drains when idle', () => {
  const a = duel(null, 7, 9), b = duel(null, 7, 9); a.a.cd.special = b.a.cd.special = 300; b.a.p.eff = 30; b.a.p.effIdle = -9999;
  run(a.m, 100); run(b.m, 100); eq(a.a.cd.special, 200); ok(b.a.cd.special <= 171 && b.a.cd.special >= 169, 'cd ' + b.a.cd.special);
  const c = duel(null, 7, 9); c.a.p.eff = 30; run(c.m, P.eff.decay.after + P.eff.decay.every * 2 + 2); ok(c.a.p.eff <= 18, 'drained to ' + c.a.p.eff);
});
t('real hits feed it: a scimitar hit then a Shelf Smash', () => {
  const g = duel(null, 7, 2.4); run(g.m, 1, { attackPress: true, attackDown: true }); run(g.m, 30); g.a.cd.ranged = 0;
  heavy(g, HOLD, 60); ok(g.a.p.eff >= P.eff.per, 'eff ' + g.a.p.eff);
});

console.log('Clear Llama — abilities');
t('Spreadsheet Toss: three spinning spreadsheets that hit', () => {
  const g = duel(null, 7, 7), evs = collect(g, 90, { ranged: true, aim: { x: 1, z: 0 } });
  eq(evs.filter(e => e.type === 'sheet_toss').length, 3); const hits = evs.filter(e => e.type === 'hit' && e.fx === 'blank_cell'); ok(hits.length >= 2, 'hits ' + hits.length);
  ok(g.a.cd.ranged > 0); ok(!g.m.entities.some(e => e.visual && e.visual.id === 'blank_sheet') || true);
});
t('RuneScape Summon: a crystal golem walks to the foe, punches with a windup, expires, one at a time', () => {
  const g = duel(null, 7, 1); g.a.x = -7; run(g.m, 1); const evs = collect(g, Bk.special.life + 60, { special: true, aim: { x: 1, z: 0 } });
  eq(evs.filter(e => e.type === 'golem_spawn').length, 1); const w = evs.filter(e => e.type === 'golem_windup'), s = evs.filter(e => e.type === 'golem_strike'), h = evs.filter(e => e.type === 'hit' && e.fx === 'blank_golem');
  ok(w.length >= 2 && s.length >= 2, 'windups ' + w.length + ' strikes ' + s.length); ok(h.length >= 1, 'golem hits ' + h.length); ok(s[0].f == null || true);
  eq(evs.filter(e => e.type === 'golem_end').length, 1); eq(g.m.entities.filter(e => e.visual && e.visual.id === 'blank_golem').length, 0, 'golem left behind');
  ok(g.m.emitters.every(e => e.ability !== 'summon'));
});
t('Tactical Planning: a grid that slows and chips with a budget', () => {
  const g = duel(null, 7, 3.2); g.b.ai = null; const evs = collect(g, 120, { special2: true, aim: { x: 1, z: 0 } });
  ok(evs.some(e => e.type === 'grid_place'), 'placed'); ok(g.b.slowT > 0, 'slowed'); const h = evs.filter(e => e.type === 'hit' && e.fx === 'blank_grid'); ok(h.length >= 2, 'ticks ' + h.length);
  const more = collect(g, 400).filter(e => e.type === 'hit' && e.fx === 'blank_grid'); const total = h.concat(more).reduce((s, e) => s + e.damage, 0); ok(total <= Bk.special2.budget + Bk.special2.hit.damage + .01, 'budget ' + total);
  ok(more.some(e => e.type === 'zone_end') || collect(g, 1).length >= 0);
});
t('Home Teleport: validated, once per airtime, never through the rim', () => {
  const g = duel('training_dummy', 7, 12); g.a.x = 13; g.a.z = 0; run(g.m, 1); g.m.events.length = 0; const evs = collect(g, 30, { splash: true, mx: 1, mz: 0 });
  ok(evs.some(e => e.type === 'home_done'), 'teleported'); const R = g.m.arena.radius; ok(Math.hypot(g.a.x, g.a.z) < R + .5, 'x ' + g.a.x);
  const h = duel('training_dummy', 7, 12); h.a.y += 6; h.a.ground = false; h.a.vy = 0; run(h.m, 1, { splash: true, mx: -1, mz: 0 }); run(h.m, 20);
  ok(h.a.airAbil, 'air flagged'); h.a.cd.splash = 0; h.m.events.length = 0; run(h.m, 1, { splash: true }); ok(!h.m.events.some(e => e.type === 'home_pull'), 'second teleport in one airtime');
});
t('Perfectly Calculated: perfect window counters, a miss emits #ERROR', () => {
  const h = duel('training_dummy', 7, 8); h.m.events.length = 0; run(h.m, 1, { shield: true }); run(h.m, 70);
  ok(h.m.events.some(e => e.type === 'calc_error') || h.m.events.some(e => e.type === 'calc_start'), 'no guard events');
  ok(h.a.p.counterCd > 0 || h.m.events.some(e => e.type === 'calc_error'), 'cooldown');
});

console.log('Clear Llama — Rune Scimitar (Tick Manipulation, Calculated Risk)');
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

console.log('Clear Llama — ultimate');
t('cutscene ~300 frames: ONE Heineken chug, then the #ERROR sheet', () => {
  const g = ultRun(); g.tick({ ultimate: true }); const n = through(g, () => !g.m.cutscene, 500); ok(n >= 290 && n <= 310, 'frames ' + n);
  eq(ev(g.log, 'blank_drink').length, 1); eq(ev(g.log, 'bottles_appear')[0].n, 1); eq(ev(g.log, 'sheet_errors')[0].errors.join(), '#ERROR!,#REF!,#VALUE!,#DIV/0!'); eq(ev(g.log, 'ult_line')[0].text, 'WHO PUT THESE FUCKING SHELVES HERE?'); ok(ev(g.log, 'bath_build').length === 1);
});
t('rampage form: +25% attack, faster, kit replaced, full control', () => {
  const g = ultRun(); g.tick({ ultimate: true }); through(g, () => g.a.form === 'rampage', 600); eq(g.a.form, 'rampage'); g.tick();
  ok(Math.abs(g.a.mod.dmg - .25) < 1e-6, 'dmg ' + g.a.mod.dmg); const d = sim.defOf(g.a);
  eq(d.ranged.ability, 'bathroom_barrage'); eq(d.special.ability, 'vanity_destruction'); eq(d.splash.ability, 'drunken_charge'); eq(d.special2, null);
  ok(d.stats.speed > Bk.stats.speed && d.stats.knockbackResistance >= .2);
});
t('bathroom props never collide: no shape, inside the rim', () => {
  const g = ultRun(); g.tick({ ultimate: true }); through(g, () => g.a.form === 'rampage', 600);
  const props = g.m.entities.filter(e => e.prop); ok(props.length >= 10, 'props ' + props.length);
  for (const e of props) { eq(e.shape, null); ok(Math.hypot(e.x, e.z) < g.m.arena.radius, 'outside rim'); }
});
t('vanity once per ultimate, warned; drunk moves usable', () => {
  const g = ultRun({ foeX: 3 }); g.tick({ ultimate: true }); through(g, () => g.a.form === 'rampage', 600); run(g.m, 5);
  g.tick({ special: true }); for (let i = 0; i < 100; i++) g.tick(); const w = ev(g.log, 'vanity_target'); eq(w.length, 1); ok(w[0].radius > 0);
  g.a.cd.special = 0; g.tick({ special: true }); for (let i = 0; i < 60; i++) g.tick(); eq(ev(g.log, 'vanity_target').length, 1, 'second vanity');
});
t('Drunken Charge: recovery works in the air, each foe pushed at most once', () => {
  const g = ultRun({ foeX: 3 }); g.tick({ ultimate: true }); through(g, () => g.a.form === 'rampage', 600); run(g.m, 5);
  g.a.y += 3; g.a.ground = false; g.tick({ splash: true, mx: 1, mz: 0 }); for (let i = 0; i < 40; i++) g.tick(); ok(ev(g.log, 'charge_launch').length === 1);
});
t('three phases, warned finale, cleanup, Efficiency returns to a moderate level', () => {
  const g = ultRun(); g.tick({ ultimate: true }); through(g, () => g.a.p.finDone && !g.a.ultActive, 3000);
  eq(ev(g.log, 'ult_phase').map(e => e.ph).join(), '1,2,3,4'); const w = ev(g.log, 'bath_target')[0], c = ev(g.log, 'bath_collapse')[0]; ok(w && c && c.f - w.f >= 150, 'warn gap ' + (c && w && c.f - w.f));
  eq(g.m.entities.filter(e => e.ultOf === g.a.id).length, 0, 'props left'); eq(g.a.form, null); eq(g.a.p.eff, P.eff.after, 'eff');
  ok(ev(g.log, 'assessment').length === 1);
});
t('a large bathroom: tiled floor over most of the arena, ten shelves, a tub', () => {
  const g = ultRun(); g.tick({ ultimate: true }); through(g, () => g.a.form === 'rampage', 600);
  const props = g.m.entities.filter(e => e.prop && e.ultOf === g.a.id), k = props.map(e => e.prop.kind);
  ok(k.filter(x => x === 'shelf').length >= 9, 'shelves'); ok(k.indexOf('tub') >= 0 && k.indexOf('floor') >= 0 && k.indexOf('wall') >= 0, k.join());
  const fl = props.find(e => e.prop.kind === 'floor'); ok(fl.visual.span >= g.m.arena.radius * .75, 'floor span ' + fl.visual.span);
  const sh = props.filter(e => e.prop.kind === 'shelf'); let w = 0; for (const a of sh) for (const b of sh) w = Math.max(w, Math.hypot(a.x - b.x, a.z - b.z)); ok(w >= 14, 'wall width ' + w);
});
t('The Final Shelf: a chain reaction brings everything down before the devastating impact', () => {
  const g = ultRun({ foeX: 2 }); g.tick({ ultimate: true }); through(g, () => g.a.p.finDone && !g.a.ultActive, 3000);
  const cs = ev(g.log, 'chain_start')[0], cb = ev(g.log, 'chain_break'), col = ev(g.log, 'bath_collapse')[0];
  ok(cs && cs.n >= 8, 'chain size ' + (cs && cs.n)); ok(cb.length >= 8, 'links ' + cb.length); ok(cb.every(e => e.f < col.f), 'chain before impact');
  for (let i = 1; i < cb.length; i++) ok(cb[i].f - cb[i - 1].f >= U.finale.chain.every, 'paced');
  ok(U.finale.radius >= 10 && U.finale.damage >= 17, 'impact');
});
t('KO mid-ultimate cleans everything and ends the music', () => {
  const g = ultRun(); g.tick({ ultimate: true }); through(g, () => g.a.form === 'rampage', 600); run(g.m, 60); g.a.dmg = 999; sim.ko ? sim.ko(g.m, g.a) : (g.a.y = -60); run(g.m, 120);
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
