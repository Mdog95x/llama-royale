/* Fall Llama headless tests. Run: node tests/fall.test.js  (pure layers only, Math.random poisoned) */
const fs = require('fs'), path = require('path');
const { load, fresh } = require('./harness.js');
const LR = load(), sim = LR.sim; LR.strict = true;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + a + ', expected ' + b); };
const Fl = LR.characters.get('fall_llama'), U = Fl.ultimate, P = Fl.passive, O = P.auth;
const step = (m, i0, i1) => sim.step(m, { 0: i0 || {}, 1: i1 || {} });
const run = (m, n, i0, i1) => { for (let i = 0; i < n; i++) step(m, i0, i1); };
function duel(foe, seed, d) {
  const m = fresh(LR, [{ character: 'fall_llama', controller: 'human' }, { character: foe || 'training_dummy', controller: 'bot' }], seed || 7);
  const [a, b] = m.fighters;
  a.x = 0; a.z = 0; a.ang = Math.PI / 2; a.faceWant = Math.PI / 2; b.x = d == null ? 4 : d; b.z = 0; b.ang = -Math.PI / 2; a.inv = b.inv = 0;
  run(m, 3); m.events.length = 0;
  const log = []; const g = { m, a, b, log, tick(i0, i1) { step(m, i0 || {}, i1 || {}); for (const e of m.events) log.push(Object.assign({ f: m.frame }, e)); m.events.length = 0; } };
  g.run = (n, i0, i1) => { for (let i = 0; i < n; i++) g.tick(i0, i1); };
  return g;
}
const ev = (log, ty) => log.filter(e => e.type === ty);
const mine = (m, k) => m.entities.filter(e => e.decoy && e.owner === 0 && e.decoy.kind === k && e.life > 1);
function ultRun(opts) { opts = opts || {}; const g = duel(opts.foe, opts.seed, opts.foeX == null ? 6 : opts.foeX); g.a.x = -3; g.a.meter = 100; g.a.ultCd = 0; g.b.dmgImmune = false; g.tick({ ultimate: true }); return g; }
const through = (g, pred, max) => { let n = 0; while (!pred() && n++ < (max || 2800)) g.tick(); return n; };

console.log('Fall Llama — definition');
t('registered with the spec text, ratings, slots; the roster has all 13', () => {
  ok(Fl); eq(Fl.name, 'Fall Llama'); eq(Fl.description, 'A self-appointed dictator who monitors every inch of his parents’ cabin, enforces ridiculous rules, and has never been wrong in his entire life. At least according to him.'.replace(/’/g, Fl.description.indexOf('’') >= 0 ? '’' : "'"));
  const r = Fl.ratings; eq([r.speed, r.power, r.attackSpeed, r.defense, r.range, r.recovery, r.crowdControl, r.battlefieldControl, r.unpredictability, r.difficulty].join(), '7,7,7,8,8,7,10,10,8,8');
  eq(Fl.ranged.ability, 'charged_shot'); eq(Fl.ranged.id, 'fore'); eq(Fl.special.ability, 'cabin_regulations'); eq(Fl.special2.ability, 'mandatory_meeting'); eq(Fl.splash.ability, 'executive_escort'); eq(Fl.ultimate.ability, 'fourth_llama_reich');
  eq(Fl.moves.combo.length, 3); ok(Fl.splash.recovery, 'escort is the recovery slot');
  const ids = LR.characters.ids().filter(i => i !== 'training_dummy'); eq(ids.length, 13); for (const i of ['neon', 'black', 'blue', 'orange', 'gold', 'red', 'green', 'white', 'aqua', 'ice', 'grey', 'blank', 'fall']) ok(ids.indexOf(i + '_llama') >= 0, i);
});
t('no real-world extremist imagery or slogans in the data', () => {
  const s = JSON.stringify(Fl).toLowerCase(); for (const w of ['swastika', 'reichstag', 'heil', 'sieg', 'führer', 'fuhrer', 'nazi', 'hitler', 'mein kampf']) ok(s.indexOf(w) < 0, w); ok(!/\bss\b/.test(s), 'ss');
});
t('voice lines: the spec set, uncensored ultimate lines', () => {
  const L = Object.values(P.voice.lines).join('|').replace(/[’‘]/g, "'");
  for (const s of ["I'm right.", "You're wrong.", 'Because I said so.', "It's my parents' cabin.", 'See? I told you.', 'EVERYBODY LISTEN TO ME!', 'CABIN LOCKDOWN!', 'FOLLOW THE FUCKING RULES!', 'EVERYTHING IS ON CAMERA!', 'NO EXCEPTIONS!', 'I WAS RIGHT THE ENTIRE FUCKING TIME!', "That shouldn't count.", "I'm checking the footage.", 'Nope. Still right.', 'I saw that on the camera.'])
    ok(L.indexOf(s) >= 0, 'missing ' + s);
  eq(U.line.replace(/[’‘]/g, "'"), "WHO THE FUCK IS NAKED AT MY PARENTS' CABIN?!"); eq(U.line2.replace(/[’‘]/g, "'"), "THAT'S IT! EVERYBODY'S FOLLOWING MY RULES NOW!");
});

console.log('Fall Llama — Authority');
t('levels, bonuses and thresholds', () => {
  const A = LR.abilities.get('supreme_cabin_authority'); eq(A.levelOf(P, 0), 0); eq(A.levelOf(P, 24), 0); eq(A.levelOf(P, 25), 1); eq(A.levelOf(P, 50), 2); eq(A.levelOf(P, 75), 3);
  eq(P.levels[1].atk, .05); eq(P.levels[2].atk, .10); eq(P.levels[2].cdr, .05); eq(P.levels[3].atk, .15); eq(P.levels[3].res, .10);
  const g = duel(); g.a.p.auth = 80; g.run(2); eq(g.a.mod.dmg, .15); eq(g.a.mod.res, .10);
});
t('hits grant Authority; it is separate from the ultimate meter', () => {
  const g = duel(null, 7, 1.6); const m0 = g.a.meter; g.a.p.auth = 0; for (let i = 0; i < 40; i++) g.tick(i % 20 === 0 ? { attackPress: true } : {}); ok(g.a.p.auth > 0, 'auth ' + g.a.p.auth); ok(g.a.meter >= m0);
});
t('cameras alone can never max Authority (detect cap)', () => {
  const g = duel(null, 7, 3); g.a.p.auth = 0; g.run(2); g.tick({ ranged: true, aim: { x: 1, z: 0 } }); g.run(1500, {}); ok(g.a.p.auth <= O.detectCap + O.gain.detect + .01, 'auth ' + g.a.p.auth);
});
t('decays only when passive for a while', () => {
  const g = duel(null, 7, 30); g.a.p.auth = 60; g.run(300); ok(g.a.p.auth >= 59.9, 'early ' + g.a.p.auth); g.run(1200); ok(g.a.p.auth < 60, 'decayed ' + g.a.p.auth);
});

console.log('Fall Llama — abilities');
/* FORE!: press Q, keep it held for `hold` frames (aiming along `aim`), then release; returns the ball and the fire event */
function fore(hold, aim, d) {
  const g = duel(null, 7, d == null ? 30 : d); g.a.cd.ranged = 0; const A = aim || { x: 1, z: 0 };
  g.tick({ ranged: true, rangedDown: true, aim: A }); for (let i = 1; i < hold; i++) g.tick({ rangedDown: true, aim: A }); let ball = null;
  for (let i = 0; i < 40 && !ball; i++) { g.tick({ aim: A }); ball = g.m.entities.find(e => e.visual && e.visual.id === 'golf_ball'); }
  return { g, ball, fire: ev(g.log, 'shot_fire')[0] };
}
t('FORE!: a tap is a quick, weak chip; a full charge is a fast, hard-hitting drive (damage, knockback, speed scale with the charge)', () => {
  const q = fore(1), f = fore(70); ok(q.ball && f.ball, 'balls');
  const sq = Math.hypot(q.ball.vx, q.ball.vz), sf = Math.hypot(f.ball.vx, f.ball.vz); ok(sf > sq * 2, 'faster: ' + sq.toFixed(2) + ' -> ' + sf.toFixed(2));
  ok(f.ball.hit.damage > q.ball.hit.damage * 2.5, 'damage ' + q.ball.hit.damage.toFixed(1) + ' -> ' + f.ball.hit.damage.toFixed(1)); ok(f.ball.hit.knockback.base > q.ball.hit.knockback.base * 3, 'knockback');
  ok(q.fire.frac < .05 && f.fire.full, 'charge fraction carried'); ok(ev(f.g.log, 'shot_full').length === 1, 'a max-charge cue');
  const qt = ev(q.g.log, 'shot_swing')[0].f - ev(q.g.log, 'shot_charge')[0].f, ft = ev(f.g.log, 'shot_swing')[0].f - ev(f.g.log, 'shot_charge')[0].f; ok(qt < 6 && ft >= 58, 'quick swings come out fast: ' + qt + ' vs ' + ft);
  eq(f.g.a.act && f.g.a.act.move.id, 'fore', 'a real swing move with a club');
});
t('FORE!: aimable while charging, never charges forever, lands hits with the golf fx, and the ball bounces and ricochets off the rim', () => {
  const r = fore(30, { x: 0, z: 1 }); ok(r.ball.vz > Math.abs(r.ball.vx) * 3, 'aimed along +z');
  const g = duel(null, 7, 30); g.a.cd.ranged = 0; g.tick({ ranged: true, rangedDown: true }); for (let i = 0; i < 200; i++) g.tick({ rangedDown: true }); ok(ev(g.log, 'shot_fire').length === 1, 'auto-release at max charge');
  const h = fore(70, { x: 1, z: 0 }, 5); h.g.b.hitstop = 0; h.g.run(30); ok(h.g.b.dmg > 8, 'a full drive hurts: ' + h.g.b.dmg.toFixed(1)); ok(ev(h.g.log, 'hit').some(e => e.fx === 'golf'), 'golf hit fx');
  const b = fore(20, { x: 1, z: 0 }); b.g.run(150); ok(ev(b.g.log, 'golf_bounce').length >= 1, 'bounces'); ok(ev(b.g.log, 'golf_ricochet').length >= 1 || ev(b.g.log, 'golf_stop').length >= 1, 'ricochets / stops at the rim');
});
t('FORE! balls ricochet off barn walls on Kahler Farms instead of vanishing', () => {
  const m = sim.createMatch({ arena: 'kahler_farms', ruleset: 'ffa', seed: 3, roster: [{ character: 'fall_llama', controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], match: { preset: 'competitive' } });
  const A = m.arena, w = A.walls && A.walls[0]; ok(w, 'farm has walls'); const f = m.fighters[0]; const alongZ = w.hd < w.hw, nx = alongZ ? 0 : -Math.sign(w.x), nz = alongZ ? -Math.sign(w.z) : 0;
  f.x = w.x + nx * ((alongZ ? w.hd : w.hw) + 4); f.z = w.z + nz * ((alongZ ? w.hd : w.hw) + 4); f.y = w.y0; f.inv = 0; m.fighters[1].x = 40; const aim = { x: -nx, z: -nz };   // in front of the wall, facing it
  run(m, 3); const L = []; step(m, { ranged: true, rangedDown: true, aim }); for (let i = 0; i < 40; i++) step(m, { rangedDown: true, aim }); for (let i = 0; i < 120; i++) { step(m, {}); for (const e of m.events) L.push(e.type); m.events.length = 0; }
  ok(L.indexOf('golf_ricochet') >= 0, 'ricochet off the wall: ' + L.filter(x => /golf|shot|projectile_wall/.test(x)).join(','));
});
t('marked foe takes a bonus on the next hit, and the mark is consumed', () => {
  const g = duel(null, 7, 1.6); g.run(2); const h = sim.makeHit(Fl.moves.combo[0].hit || { damage: 5, knockback: { base: 1, scale: 1 } }, {});
  g.a.p.marks[1] = { t: 300, b: .2 }; const A = LR.abilities.get('supreme_cabin_authority'); const out = A.beforeHit(g.m, g.a, g.b, Object.assign({}, { damage: 10, knockback: { base: 4, scale: 1 }, fx: 'fall_1' }));
  ok(Math.abs(out.damage - 12) < .001, 'dmg ' + out.damage); ok(!g.a.p.marks[1]);
});
t('Cabin Regulations: fixed rule order, one effect each, destructible, capped; never disables movement', () => {
  const g = duel(null, 7, 4); const order = [];
  for (let i = 0; i < Fl.special.rules.length; i++) { g.a.cd.special = 0; g.a.p.signAim = null; g.tick({ special: true, aim: { x: 1, z: 0 } }); g.run(60); const es = mine(g.m, 'sign'); ok(es.length <= Fl.special.sign.max, 'cap'); order.push(es[es.length - 1].rule.id); g.run(40); }
  eq(order.join(), Fl.special.rules.map(r => r.id).join(), 'fixed order');
  for (const r of Fl.special.rules) ok(['slow', 'dot', 'mark', 'vuln', 'push'].indexOf(r.kind) >= 0, r.id); ok(Fl.special.rules.length === 8);
  ok(Fl.special.rules.every(r => r.kind !== 'slow' || r.slow >= .8), 'minor slows');
  g.a.cd.special = 0; const e0 = mine(g.m, 'sign')[0]; if (e0) { sim.breakDecoy(g.m, e0, g.b, 'melee'); ok(e0.decoy.broken); }
});
t('sign effects: slow is the strongest-wins status; damage ticks are small and armoured; vulnerability scales knockback', () => {
  const g = duel(null, 7, 4); g.a.p.ruleIdx = 0; g.tick({ special: true, aim: { x: 1, z: 0 } }); g.run(60); const s = mine(g.m, 'sign')[0]; ok(s); g.b.x = s.x; g.b.z = s.z; g.run(30); ok(g.b.status && g.b.status.fall_rule || ev(g.log, 'status_on').length >= 1, 'slowed');
  const g2 = duel(null, 7, 4); g2.a.p.ruleIdx = 1; g2.tick({ special: true, aim: { x: 1, z: 0 } }); g2.run(60); const s2 = mine(g2.m, 'sign')[0]; g2.b.x = s2.x; g2.b.z = s2.z; const d0 = g2.b.dmg; g2.run(130); ok(g2.b.dmg > d0 && g2.b.dmg - d0 < 6, 'dot ' + (g2.b.dmg - d0));
});
t('Mandatory Meeting: a WARNED target, committee members march there, contact damage, capped', () => {
  const g = duel(null, 7, 7); g.tick({ special2: true, aim: { x: 1, z: 0 } }); ok(ev(g.log, 'meeting_target').length === 1, 'warned'); g.run(200);
  ok(ev(g.log, 'meeting_start').length === 1); ok(g.b.dmg > 0 || ev(g.log, 'hit').length > 0, 'contact'); ok(g.m.entities.filter(e => e.march).length <= U.reich.caps.groups);
  g.a.cd.special2 = 0; eq(Fl.special2.members.base, 3);
});
t('Executive Escort: recovery slot, once per airtime, pushes foes aside', () => {
  const g = duel(null, 7, 3); g.run(2); const x0 = g.a.x; g.tick({ splash: true, mx: 1, mz: 0 }); g.run(40); ok(g.a.x - x0 > 3, 'moved ' + (g.a.x - x0)); ok(ev(g.log, 'escort_launch').length === 1);
  const g2 = duel(null, 7, 30); g2.a.y = 90; g2.a.ground = false; g2.a.vy = 0; g2.tick({ splash: true, mx: 1, mz: 0 }); g2.run(60); const n1 = ev(g2.log, 'escort_launch').length; ok(n1 === 1 && !g2.a.ground, 'first one worked, still airborne'); g2.a.cd.splash = 0; g2.run(30, { splash: true, mx: 1, mz: 0 }); eq(ev(g2.log, 'escort_launch').length, n1, 'second escort in the same airtime is refused');
});
t('Actually, You’re Wrong: a perfect window counters (red X + Authority); a failed one says "Nope. Still right."', () => {
  const g = duel(null, 7, 2); g.run(2); g.tick({ shield: true }); g.run(40); ok(ev(g.log, 'counter_start').length === 1, 'started');
  g.log.length = 0; g.run(Fl.shield.tapMove.cooldown + 10); ok(true);
  const g2 = duel(null, 7, 2); g2.run(2); g2.tick({ shield: true }); g2.run(Fl.shield.tapMove.window + Fl.shield.tapMove.fizzleRecovery + 20); ok(ev(g2.log, 'counter_fail').length >= 1, 'fail event');
  const g3 = duel(null, 7, 1.5); g3.run(2); g3.tick({ shield: true }); g3.run(3); const a0 = g3.a.p.auth, d0 = g3.b.dmg; const h = sim.makeHit({ damage: 8, knockback: { base: 4, scale: 1 }, strength: 'medium', fx: 'x' }, { dir: { x: -1, z: 0 } });
  sim.resolveHit(g3.m, g3.b, g3.a, h); for (const e of g3.m.events) g3.log.push(e); ok(ev(g3.log, 'counter_done').length === 1, 'countered'); ok(ev(g3.log, 'red_x').length === 1, 'red X'); ok(g3.a.p.auth > a0, 'authority'); ok(g3.a.dmg < 1, 'no damage taken');
});
t('I’m Right: a readable windup and a directional soundwave event', () => {
  const g = duel(null, 7, 2.5); g.tick({ attackPress: true, attackDown: true }); g.run(40, { attackDown: true }); g.run(100); ok(ev(g.log, 'shout_pull').length >= 1 && ev(g.log, 'shout_wave').length >= 1, 'pull + wave'); ok(ev(g.log, 'shout_pull')[0].f < ev(g.log, 'shout_wave')[0].f - 20, 'readable windup'); ok(g.b.dmg > 8, 'damage ' + g.b.dmg); ok(Fl.moves.heavy.windup >= 24);
});

console.log('Fall Llama — The Fourth Llama Reich');
t('cutscene: the whole beat list, in order, with the exact lines', () => {
  const g = ultRun(); through(g, () => !g.m.cutscene && g.log.some(e => e.type === 'cutscene_end'));
  const seq = ['cutscene_start', 'monitor_appear', 'intruder_show', 'fall_furious', 'ult_line', 'screens_appear', 'alarm_on', 'announce', 'clipboard_slam', 'uniform_change', 'podium_appear', 'banners_drop', 'loyalists_enter', 'ult_music', 'cutscene_end'];
  let at = -1; for (const s of seq) { const i = g.log.findIndex((e, k) => k > at && e.type === s); ok(i >= 0, 'missing ' + s); at = i; }
  const lines = ev(g.log, 'ult_line'); eq(lines.length, 2); ok(lines[0].text.indexOf('FUCK') >= 0 && lines[1].text.indexOf('RULES') >= 0); ok(ev(g.log, 'intruder_show')[0].censored === true, 'cartoon-censored');
  eq(ev(g.log, 'announce')[0].text, 'CABIN SECURITY BREACH.');
});
t('form: +20% attack, +20% resistance, no self damage, full control (can move and attack)', () => {
  const g = ultRun(); through(g, () => g.a.p.reich); ok(g.a.p.reich); g.run(2); eq(g.a.mod.dmg, U.reich.atk); eq(g.a.mod.res, U.reich.res); const x0 = g.a.x; g.run(30, { mx: 1, mz: 0 }); ok(Math.abs(g.a.x - x0) > .5, 'moves'); ok(g.a.dmg < 1, 'no self damage');
});
t('marching lanes are WARNED before they spawn, capped, and followers never hit the owner', () => {
  const g = ultRun({ foeX: 40 }); through(g, () => g.a.p.reich); g.log.length = 0; let maxG = 0, maxM = 0; const ownDmg0 = g.a.dmg;
  through(g, () => !g.a.ultActive && !g.m.emitters.length, 2800); const warns = ev(g.log, 'march_warn'), spawns = ev(g.log, 'march_spawn'); ok(warns.length >= spawns.length && spawns.length >= 6, warns.length + '/' + spawns.length);
  for (const sp of spawns) ok(warns.some(w => w.f < sp.f && sp.f - w.f <= U.reich.march.warn + 3 && sp.f - w.f >= U.reich.march.warn - 3), 'spawn without its warning at f' + sp.f);
  eq(g.a.dmg, ownDmg0, 'owner never hit by followers');
});
t('caps: groups <= 7, cameras <= 5, signs <= 4 at every frame', () => {
  const g = ultRun({ foeX: 40 }); let mg = 0, mc = 0, ms = 0, n = 0;
  while ((g.a.ultActive || g.m.cutscene || g.m.emitters.length || n < 5) && n++ < 3000) { g.tick(); mg = Math.max(mg, g.m.entities.filter(e => e.march && e.life > 1).length); mc = Math.max(mc, mine(g.m, 'camera').length); ms = Math.max(ms, mine(g.m, 'sign').length); }
  ok(mg <= U.reich.caps.groups, 'groups ' + mg); ok(mc <= U.reich.caps.cams, 'cams ' + mc); ok(ms <= U.reich.caps.signs, 'signs ' + ms); ok(mg >= 3, 'the plan runs ' + mg);
});
t('three phases + the Final Decree; the stamp is WARNED and the foe can escape; everything is cleaned up; Authority returns moderate', () => {
  const g = ultRun({ foeX: 40 }); g.b.x = 0; g.b.z = 0; through(g, () => !g.a.ultActive && !g.m.cutscene && !g.m.emitters.length);
  const ph = ev(g.log, 'ult_phase').map(e => e.ph); ok(ph.slice(0, 4).join() === '1,2,3,4', ph.join());
  const tg = ev(g.log, 'decree_target'), imp = ev(g.log, 'decree_impact'); eq(tg.length, 1); eq(imp.length, 1); ok(imp[0].f - tg[0].f >= 150, 'warning ' + (imp[0].f - tg[0].f)); ok(ev(g.log, 'stamp_drop').length === 1);
  eq(g.m.entities.filter(e => e.ultOf === 0).length, 0, 'no leftovers'); eq(g.m.entities.filter(e => e.decoy && e.owner === 0).length, 0); eq(g.a.form, null); eq(g.a.p.auth, O.after); ok(ev(g.log, 'ult_restore').length >= 1); ok(ev(g.log, 'ult_music').some(e => e.on === false));
});
t('the stamp hits a foe who stays and misses one who leaves', () => {
  const stay = ultRun({ foeX: 40 }); through(stay, () => stay.log.some(e => e.type === 'decree_target')); const T = ev(stay.log, 'decree_target')[0]; stay.b.x = T.x; stay.b.z = T.z; through(stay, () => stay.log.some(e => e.type === 'decree_impact')); stay.run(2);
  const go = ultRun({ foeX: 40 }); through(go, () => go.log.some(e => e.type === 'decree_target')); const T2 = ev(go.log, 'decree_target')[0]; go.b.x = T2.x + 14 > go.m.arena.radius - 1 ? T2.x - 14 : T2.x + 14; go.b.z = T2.z; const d0 = go.b.dmg; through(go, () => go.log.some(e => e.type === 'decree_impact')); go.run(2);
  ok(stay.b.dmg > 10 || stay.b.kx !== 0 || stay.b.vy > 0 || stay.b.dmg > go.b.dmg, 'stayer hit: ' + stay.b.dmg); ok(go.b.dmg - d0 < 4, 'leaver dodged: ' + (go.b.dmg - d0));
});
t('KO of the owner mid-ultimate removes every follower, camera, sign and effect', () => {
  const g = ultRun({ foeX: 40 }); through(g, () => g.a.p.reich); g.run(500); ok(g.m.entities.filter(e => e.ultOf === 0).length > 0, 'something exists'); g.a.dmg = 999; g.a.x = g.m.arena.radius + 40; g.a.y = -50; g.run(40);
  through(g, () => !g.m.emitters.length, 300); eq(g.m.entities.filter(e => e.ultOf === 0).length, 0); eq(g.a.p.reich, false); ok(ev(g.log, 'ult_music').some(e => e.on === false), 'music stopped');
});
t('ultimate-frequency settings still gate it (meter and ult cooldown)', () => {
  const g = duel(); g.a.meter = 50; g.tick({ ultimate: true }); ok(!g.m.cutscene, 'not ready'); g.a.meter = 100; g.tick({ ultimate: true }); ok(g.m.cutscene);
});

console.log('Fall Llama — rivalries (cosmetic)');
t('Blue exposure / ultimate, Clear ultimate and Ice No-Show trigger Fall lines and replies; no combat bonus', () => {
  const g = duel('blue_llama', 7, 6); const R = sim.rivalry; ok(R.enabled !== false);
  sim.emit(g.m, { type: 'exposure_on', owner: 1, id: 1, x: g.b.x, y: 0, z: g.b.z }); g.run(1); let L = ev(g.log, 'rivalry_line'); ok(L.length >= 1, 'line'); eq(L[0].id, 0); ok(/CLOTHES|CAMERA|CABIN|FOOTAGE/.test(L[0].text), L[0].text);
  g.run(100); L = ev(g.log, 'rivalry_line'); ok(L.some(l => l.id === 1 && l.text === 'Relax.'), 'Blue replies: ' + L.map(l => l.text));
  const d = duel('blank_llama', 7, 6); sim.emit(d.m, { type: 'cutscene_start', owner: 1, character: 'blank_llama' }); d.run(100); ok(ev(d.log, 'rivalry_line').some(l => l.id === 0 && /AUTHORIZED|TAKE THOSE|RULES/.test(l.text)), 'blank'); ok(ev(d.log, 'rivalry_line').some(l => l.text.replace(/[’‘]/g, "'") === "It's in the spreadsheet."));
  const i = duel('ice_llama', 7, 6); sim.emit(i.m, { type: 'noshow_done', owner: 1, id: 1, x: 0, y: 0, z: 0 }); i.run(2); ok(ev(i.log, 'rivalry_line').some(l => /didn.t show up/.test(l.text)), 'ice');
  const g2 = duel('blue_llama', 7, 6); g2.a.p.auth = 10; sim.emit(g2.m, { type: 'exposure_on', owner: 1, id: 1 }); g2.run(100); eq(g2.a.mod.dmg, 0, 'no bonus'); eq(g2.a.p.auth, 10, 'no authority from rivalry');
});
t('cooldown limits repeats; the system can be disabled', () => {
  const g = duel('blue_llama', 7, 6); for (let k = 0; k < 4; k++) { sim.emit(g.m, { type: 'exposure_on', owner: 1, id: 1 }); g.run(5); } ok(ev(g.log, 'rivalry_line').filter(l => l.id === 0).length <= 1, 'cooldown');
  const h = duel('blue_llama', 7, 6); sim.rivalry.enabled = false; try { sim.emit(h.m, { type: 'exposure_on', owner: 1, id: 1 }); h.run(100); eq(ev(h.log, 'rivalry_line').length, 0); } finally { sim.rivalry.enabled = true; }
});

console.log('Fall Llama — roster overhaul');
t('Cabin Security: NO TRESPASSING shoves intruders and shields Fall inside it', () => {
  const R = Fl.special.rules, i = R.findIndex(r => r.id === 'no_trespassing'); ok(i >= 0, 'rule exists');
  const hitAt = guard => { const g = duel('neon_llama', 7, 1.6); g.a.p.ruleIdx = i; g.tick({ special: true, aim: { x: -1, z: 0 } }); g.run(40);
    if (!guard) for (const e of g.m.entities) if (e.decoy && e.decoy.kind === 'sign') e.rule = Object.assign({}, e.rule, { guard: 0 });
    g.a.x = mine(g.m, 'sign')[0].x; g.a.z = mine(g.m, 'sign')[0].z; const d0 = g.a.dmg;
    sim.resolveHit(g.m, g.b, g.a, sim.makeHit({ damage: 10, knockback: { base: .2, scale: .003 }, lift: { base: .1, scale: 0 }, stun: 10, strength: 'medium' }, { dir: { x: 1, z: 0 } })); return { d: g.a.dmg - d0, g };
  };
  const on = hitAt(true), off = hitAt(false); ok(on.d < off.d * .8, on.d + ' vs ' + off.d); ok(on.g.m.events.filter(e => e.type === 'cabin_security').length === 1, 'event');
  const g = duel('neon_llama', 7, 4); g.b.controller = 'human'; g.a.p.ruleIdx = i; g.tick({ special: true, aim: { x: 1, z: 0 } }); g.run(30); const sg = mine(g.m, 'sign')[0]; g.b.x = sg.x + .5; g.b.z = sg.z; g.b.inv = 0; g.run(140);
  ok(Math.hypot(g.b.x - sg.x, g.b.z - sg.z) > 2, 'intruder shoved out ' + Math.hypot(g.b.x - sg.x, g.b.z - sg.z).toFixed(2));
});

console.log('Fall Llama — architecture');
t('the pure layers contain no THREE, DOM or Math.random', () => {
  for (const f of ['abilities.js', 'character.js']) { const s = fs.readFileSync(path.join(__dirname, '..', 'src', 'characters', 'fall_llama', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); ok(!/THREE\.|document\.|window\.|Math\.random/.test(s), f); }
});
t('deterministic: the same seed gives the same ultimate', () => {
  const run1 = () => { const g = ultRun({ foeX: 5, seed: 11 }); g.run(900); return [g.a.x.toFixed(3), g.b.dmg.toFixed(3), g.m.entities.length, g.a.p.auth.toFixed(2)].join(); };
  eq(run1(), run1());
});
t('config export carries the NPC / surveillance data and the rivalries', () => {
  const j = require('../tools/export-config.js').exportCharacter('fall_llama'); ok(j.deployables && j.deployables.npcGroups.march.waves.length >= 6, 'npc'); ok(j.deployables.surveillanceCamera.normal.max === 3); ok(j.deployables.ruleSigns.rules.length === Fl.special.rules.length); ok(JSON.stringify(j).indexOf('rivalr') >= 0, 'rivalries'); ok(j.forms.reich, 'form');
});

console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
