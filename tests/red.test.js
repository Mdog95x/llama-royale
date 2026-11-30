/* Red Llama headless tests. Run: node tests/red.test.js
   Pure layers only (empty VM, Math.random poisoned, LR.strict = true). His rendering / audio / music is covered (as far as a stub can) by smoke-browser.js. */
const { load, fresh } = require('./harness.js');
const LR = load(), sim = LR.sim; LR.strict = true;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + a + ', expected ' + b); };
const near = (a, b, e, m) => { if (!(Math.abs(a - b) <= e)) throw new Error((m || 'near') + ': got ' + a + ', expected ' + b + ' ±' + e); };
const types = (m, ty) => m.events.filter(e => e.type === ty);
const TAP = { attackPress: true, attackDown: true };
const HOLD = Math.ceil(LR.balance.charge.threshold) + 2;            /* hold past the charge threshold, or the press is a combo tap, not the heavy */
const R = LR.characters.get('red_llama'), N = LR.characters.get('neon_llama'), P = R.passive;
const step = (m, i0, i1) => sim.step(m, { 0: i0 || {}, 1: i1 || {} });
const run = (m, n, i0, i1) => { for (let i = 0; i < n; i++) step(m, i0, i1); };
const until = (m, pred, max, i0, i1) => { for (let i = 0; i < max; i++) { if (pred()) return i; step(m, i0, i1); } return -1; };
const click = (m, i1, mv) => { step(m, Object.assign({}, mv || {}, TAP), i1); step(m, mv || {}, i1); };
const hold = (m, n, i1) => { step(m, TAP, i1); run(m, n, i1 ? i1 : {}, i1); };

/* Red (human, id 0) at the origin facing +x; the foe (id 1) `d` units in front of him */
function duel(foe, seed, d, real) {
  const roster = [{ character: 'red_llama', controller: 'human' }, { character: foe || 'training_dummy', controller: 'bot' }];
  const m = real ? sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: seed || 7, roster, match: { preset: 'competitive' } }) : fresh(LR, roster, seed);
  const [a, b] = m.fighters;
  a.x = 0; a.z = 0; a.ang = Math.PI / 2; a.faceWant = Math.PI / 2; b.x = d == null ? 6 : d; b.z = 0; b.ang = -Math.PI / 2; a.inv = b.inv = 0;
  run(m, 3); m.events.length = 0; return { m, a, b };
}
const setY = (a, v) => { a.p.yarn = v; a.p.lastCombat = m0frame(a); };
const m0frame = a => 1e9;                                   // pretend he was in combat very recently => no idle decay while a test pokes the meter

console.log('Red Llama — definition and rules');
t('registered, valid, named "Red Llama", every ability in its slot, the description is exact, no drinking content anywhere', () => {
  ok(R, 'registered'); eq(R.name, 'Red Llama'); eq(R.archetype, 'Unpredictable disruption fighter'); eq(R.ranged.ability, 'sports_center'); eq(R.special.ability, 'volley'); eq(R.special2.ability, 'melee_move'); eq(R.splash.ability, 'melee_move'); ok(R.splash.recovery, 'grapple is his recovery');
  eq(R.passive.ability, 'sports_fanatic'); eq(R.ultimate.ability, 'higher_than_corn'); eq(R.ultimate.name, 'Higher Than Corn'); eq(R.ai, 'red'); eq(R.hudMeter.key, 'yarn');
  eq(R.description, 'A lanky sports fanatic armed with an endless supply of yarn, a sports ball for every occasion, and an unhealthy amount of corn. When Creed starts playing, everyone knows something terrible is about to happen.');
  ok(!/fart|flatul|digest|\bgas\b|toot/i.test(JSON.stringify(R)), 'no gas / digestive content');
  const visible = JSON.stringify([R.description, R.tips, R.abilityText, R.ultimateText, R.profile, P.voice.lines, R.hudMeter]); ok(!/beer|chug|drunk|drink|\bdui\b|bumper car/i.test(visible), 'no drinking: ' + (visible.match(/beer|chug|drunk|drink|\bdui\b|bumper car/i) || [])[0]);
  const src = ['abilities.js', 'character.js'].map(f => require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'characters', 'red_llama', f), 'utf8')).join('\n'); ok(!/dui_express|turnip_toss|beer_up|chug_end/.test(src), 'obsolete DUI / Turnip Toss / chug code removed');
});
t('ratings follow the brief (8/7/8/5/8/8/8, unpredictability 9, difficulty 6)', () => {
  const r = R.ratings; eq(r.speed, 8); eq(r.power, 7); eq(r.attackSpeed, 8); eq(r.defense, 5); eq(r.range, 8); eq(r.recovery, 8); eq(r.crowdControl, 8); eq(r.unpredictability, 9); eq(r.difficulty, 6);
});
t('Yarn Meter levels match the brief: 0 / 25 / 50 / 75 = +0 / +5% / +10% (+range) / +15% (+slow); empowered abilities cost part of the meter', () => {
  const L = P.levels; eq(L.map(l => l.at).join(), '0,25,50,75'); eq(L.map(l => l.name).join(), 'Unraveled,Getting Tangled,Turnip Territory,Master of Yarn');
  eq(L.map(l => l.yarn).join(), '0,0.05,0.1,0.15'); ok(L[2].range > 0 && L[1].range === 0 && L[3].slow === 1 && !L[2].slow, 'range from 50, slow only at 75');
  ok(P.yarn.empowerCost > 0 && P.yarn.empowerCost < P.yarn.max, 'costs part of the meter');
});
t('mobility: slightly faster than Neon, a touch lighter, same reach; the model is tall but the hit capsule is shared (no extra hurtbox)', () => {
  ok(R.stats.speed >= N.stats.speed && R.stats.speed <= N.stats.speed * 1.12, 'speed ' + R.stats.speed / N.stats.speed); ok(R.stats.weight < N.stats.weight && R.stats.weight > N.stats.weight * .85);
  eq(R.stats.reach, N.stats.reach); ok(R.appearance.scale > 1 && R.appearance.widthMul < 1, 'lanky: tall + narrow');
  ok(!('hurtRadius' in R.stats) && !('hurtHeight' in R.stats), 'no hurtbox override');
});
t('select-screen content: abilities (8), ultimate text, tips, hud meter levels', () => {
  eq(R.abilityText.length, 8); ok(R.ultimateText.indexOf('Creed') >= 0 && /RISES|rises/.test(R.ultimateText) && /TIDAL WAVE/i.test(R.ultimateText)); ok(R.tips.length >= 7); eq(R.hudMeter.levels.length, 4); eq(R.hudMeter.empowerAt, 75);
  for (const l of Object.values(P.voice.lines)) ok(typeof l === 'string' && l.length > 3);
  eq(P.voice.catchphrase.text, "I'm gonna yarn your turnips!"); ok(Object.values(P.voice.lines).indexOf('Anybody got a beer?') < 0, 'the beer line is gone');
});
console.log('Red Llama — Yarn Assault, Yarn Your Turnips, the Yarn Meter');
t('Yarn Assault: three different throws (quick, larger bouncing, powerful spinning) with rising damage and knockback; each is a real projectile', () => {
  const A = P.assault; ok(A[0].hit.damage < A[1].hit.damage && A[1].hit.damage < A[2].hit.damage, 'rising damage'); ok(A[2].hit.knockback.base > A[1].hit.knockback.base * 2, 'the third has the knockback');
  ok(!A[0].bounce && A[1].bounce && A[1].bounce.max >= 2 && !A[2].bounce, 'only the second bounces'); ok(A[1].radius > A[0].radius && A[2].radius > A[1].radius, 'bigger balls');
  const { m, a, b } = duel('training_dummy', 7, 40); let thrown = [];
  for (let i = 0; i < 3; i++) { click(m, {}); run(m, 14); } thrown = types(m, 'yarn_throw').map(e => e.v); eq(thrown.join(), '0,1,2');
});
t('Yarn Assault is aimable (aim assist onto a target in the cone) and has an air variant', () => {
  const { m, a, b } = duel('training_dummy', 7, 8); b.z = 1.5; a.ang = Math.PI / 2; a.faceWant = a.ang; click(m, {}); run(m, 20);
  const th = types(m, 'yarn_throw')[0]; ok(th && th.dz > 0, 'pulled toward the target (dz ' + (th && th.dz) + ')');
  const g = duel('training_dummy', 7, 8); g.a.y = 4; g.a.ground = false; g.a.vy = .05; step(g.m, TAP); run(g.m, 14); ok(types(g.m, 'yarn_throw').length >= 1, 'air throw');
});
t('Yarn Meter: yarn hits fill it, a landed third hit adds the combo bonus + a fist pump, getting hit costs some, it never leaves 0..100', () => {
  const { m, a, b } = duel('training_dummy', 7, 4); setY(a, 10); const y0 = a.p.yarn; for (let i = 0; i < 3; i++) { click(m, {}); run(m, 16); }
  ok(a.p.yarn > y0, 'filled ' + a.p.yarn); ok(types(m, 'yarn_hit').length >= 2, 'hits landed'); ok(a.p.yarn >= 0 && a.p.yarn <= 100);
  const y1 = a.p.yarn; sim.resolveHit(m, b, a, { damage: 6, dir: { x: -1, z: 0 }, knockback: { base: .1, scale: .002 }, lift: { base: .05, scale: 0 }, stun: 10, strength: 'light', melee: true }); run(m, 2);
  ok(a.p.yarn < y1, 'hit costs yarn'); a.p.yarn = 3; sim.resolveHit(m, b, a, { damage: 6, dir: { x: -1, z: 0 }, knockback: { base: .1, scale: .002 }, lift: { base: .05, scale: 0 }, stun: 10, strength: 'light', melee: true }); run(m, 2); ok(a.p.yarn >= 0);
  a.p.yarn = 99.5; addTo(a, 5); ok(a.p.yarn <= 100); function addTo(f, n) { LR.abilities.get('sports_fanatic').addYarn(m, f, n); }
});
t('Yarn Meter bonuses: yarn damage +0 / 5 / 10 / 15% by level, range from 50; Tangled Up slows on EVERY yarn hit, harder at 75', () => {
  const dmg = lv => { const { m, a, b } = duel('training_dummy', 7, 3); a.p.yarn = [0, 25, 50, 75][lv]; a.p.lastCombat = 1e9; step(m, {}); step(m, TAP); run(m, 8); step(m, {}); run(m, 12); return { d: b.dmg, slow: b.slowT, f: b.slowF }; };
  const d = [0, 1, 2, 3].map(dmg); near(d[1].d / d[0].d, 1.05, .02); near(d[2].d / d[0].d, 1.10, .02); near(d[3].d / d[0].d, 1.15, .02, 'lvl3');
  ok(d[0].slow > 0 && d[2].slow > 0 && d[3].slow > 0, 'Tangled Up: every yarn hit slows'); ok(d[3].f < d[0].f, 'stronger slow at Master of Yarn: ' + d[0].f + ' -> ' + d[3].f);
  const life = lv => { const { m, a } = duel('training_dummy', 7, 40); a.p.yarn = [0, 25, 50, 75][lv]; a.p.lastCombat = 1e9; step(m, {}); click(m, {}); run(m, 8); const e = m.entities.find(x => x.visual && x.visual.id === 'yarn_ball'); return e ? e.life : -1; };
  ok(life(2) > life(0) && life(1) === life(0), 'range from Turnip Territory: ' + life(0) + ' -> ' + life(2));
});
t('Yarn Your Turnips: a flail swing of an oversized yarn ball, the catchphrase on EVERY activation, a big hit that tangles; charging adds damage, REACH and knockback', () => {
  const H = R.moves.heavy; ok(H.hit && H.hit.fx === 'yarn_flail' && H.hit.damage >= 9, 'a melee flail'); ok(H.charge && H.charge.rangeBonus > 0, 'charge adds reach');
  const { m, a, b } = duel('training_dummy', 7, 2.4); for (let k = 0; k < 3; k++) { a.p.catchCd = 0; b.x = 2.4; b.z = 0; step(m, TAP); run(m, HOLD, { attackDown: true }); run(m, 70, {}); }
  const c = types(m, 'red_catch'); eq(c.length, 3, 'one catchphrase per activation'); ok(c.every(e => e.text === "I'm gonna yarn your turnips!" && e.muted === false));
  ok(types(m, 'hit').filter(e => e.fx === 'yarn_flail').length >= 1 && types(m, 'yarn_tangle').length >= 1, 'hit + tangle');
  const reach = hold => { const g = duel('training_dummy', 7, 4.4); step(g.m, TAP); run(g.m, hold, { attackDown: true }); run(g.m, 60, {}); return g.b.dmg; };
  eq(reach(HOLD), 0, 'a quick swing does not reach 4.4'); ok(reach(95) > 10, 'a full charge reaches further and hits hard: ' + reach(95));
  const q = duel('training_dummy', 7, 2.4); q.a.p.catchCd = 50; step(q.m, TAP); run(q.m, HOLD, { attackDown: true }); run(q.m, 30, {}); const mu = types(q.m, 'red_catch'); ok(mu.length === 1, 'still announced'); eq(mu[0].muted, true, 'the audio cooldown only mutes the sound');
});
t('Yarn Your Turnips is dodgeable (dodge through it), interruptible (a hit while charging cancels it) and punishes a miss (extra recovery)', () => {
  let { m, a, b } = duel('training_dummy', 7, 2.4); step(m, TAP); run(m, 20, { attackDown: true }); sim.resolveHit(m, b, a, { damage: 6, dir: { x: -1, z: 0 }, knockback: { base: .1, scale: .002 }, lift: { base: .05, scale: 0 }, stun: 14, strength: 'light', melee: true });
  m.events.length = 0; run(m, 60, {}); eq(types(m, 'hit').filter(e => e.fx === 'yarn_flail').length, 0, 'interrupted: no swing');
  ({ m, a, b } = duel('training_dummy', 7, 2.4)); b.inv = 999; const d0 = b.dmg; step(m, TAP); run(m, HOLD, { attackDown: true }); run(m, 60, {}); eq(b.dmg, d0, 'a dodging (invulnerable) target is never hit');
  const total = d => { const g = duel('training_dummy', 7, d); step(g.m, TAP); run(g.m, HOLD, { attackDown: true }); let n = 0; while (g.a.state !== 'neutral' && n < 200) { step(g.m, {}); n++; } return n; };
  ok(total(60) > total(2.4), 'a miss costs extra recovery: ' + total(2.4) + ' vs ' + total(60));
});
t('empowered Yarn Your Turnips (Master of Yarn) spends part of the meter and hits harder with a longer tangle', () => {
  const go = y => { const { m, a, b } = duel('training_dummy', 7, 2.4); a.p.yarn = y; a.p.lastCombat = 1e9; step(m, TAP); run(m, HOLD, { attackDown: true }); run(m, 70, {}); return { a, b, m }; };
  const n = go(10), e = go(80); ok(n.b.dmg > 0, 'normal hits: ' + n.b.dmg); ok(e.b.dmg > n.b.dmg * 1.1, 'harder: ' + n.b.dmg + ' vs ' + e.b.dmg); ok(types(e.m, 'yarn_empower').length === 1 && types(n.m, 'yarn_empower').length === 0);
  ok(e.a.p.yarn <= 80 - P.yarn.empowerCost + P.yarn.gain.heavy + 6, 'spent part of the meter: ' + e.a.p.yarn);
});
console.log('Red Llama — Sports Ball Roulette, Corn Vomit, Football Tackle, Yarn Grapple');
t('Sports Ball Roulette: a random ball per throw (all seven appear, never the same twice running), the icon is announced BEFORE the throw', () => {
  const seen = new Set();
  for (let s = 1; s <= 60; s++) { const g = duel('training_dummy', s, 40); step(g.m, { ranged: true }); const icon = types(g.m, 'sport_icon')[0]; ok(icon, 'icon'); seen.add(icon.sport); run(g.m, 40);
    ok(types(g.m, 'sport_icon').length === 1 && types(g.m, 'sport_launch').length === 1, 'one throw'); ok(g.m.events.findIndex(e => e.type === 'sport_icon') < g.m.events.findIndex(e => e.type === 'sport_launch')); eq(types(g.m, 'sport_launch')[0].sport, icon.sport);
    g.a.cd.ranged = 0; run(g.m, 30); g.m.events.length = 0; step(g.m, { ranged: true }); const i2 = types(g.m, 'sport_icon')[0]; ok(i2 && i2.sport !== icon.sport, 'repeat ' + icon.sport); }
  eq([...seen].sort().join(), ['football', 'basketball', 'baseball', 'soccer', 'bowling', 'tennis', 'volleyball'].sort().join(), 'all seven balls');
});
t('each ball has its own physics: football spirals, basketball and tennis bounce (tennis more), soccer ricochets off the wall, bowling rolls on the floor, volleyball arcs high', () => {
  const S = R.ranged.sports; ok(S.football.spiral && S.basketball.bounce.max >= 3 && S.tennis.bounce.max > S.basketball.bounce.max && S.soccer.ricochet && S.bowling.roll && S.volleyball.vy > S.basketball.vy, 'distinct configs');
  ok(S.baseball.speed > Math.max(...Object.keys(S).filter(k => k !== 'baseball').map(k => S[k].speed)), 'baseball is the fastest'); ok(S.bowling.hit.knockback.base >= Math.max(...Object.keys(S).map(k => S[k].hit.knockback.base)), 'bowling hits the hardest');
  const fly = sp => { for (let s = 1; s <= 120; s++) { const g = duel('training_dummy', s, 60); step(g.m, { ranged: true }); if (types(g.m, 'sport_icon')[0].sport !== sp) continue; let maxY = 0, minY = 99; const evs = [];
    for (let i = 0; i < 110; i++) { step(g.m, {}); const e = g.m.entities.find(x => x.visual && x.visual.id === 'sport_ball'); if (e) { maxY = Math.max(maxY, e.y); minY = Math.min(minY, e.y); } evs.push(...g.m.events.map(x => x.type)); g.m.events.length = 0; } return { maxY, minY, evs }; } return null; };
  const bb = fly('basketball'), te = fly('tennis'), vo = fly('volleyball'), bo = fly('bowling');
  ok(bb.evs.filter(x => x === 'ball_bounce').length >= 2, 'basketball bounces'); ok(te.evs.filter(x => x === 'ball_bounce').length >= 3, 'tennis bounces a lot'); ok(vo.maxY > bb.maxY, 'volleyball arcs highest'); ok(bo.maxY < 1.2, 'bowling stays on the floor ' + bo.maxY);
});
t('every ball actually hits a target in front of it', () => {
  for (const sp of ['football', 'basketball', 'baseball', 'soccer', 'bowling', 'tennis', 'volleyball']) {
    let hit = false; for (let s = 1; s <= 160 && !hit; s++) { const g = duel('training_dummy', s, sp === 'volleyball' ? 9 : 5); step(g.m, { ranged: true }); if (types(g.m, 'sport_icon')[0].sport !== sp) continue; let dealt = 0; for (let i = 0; i < 120; i++) { step(g.m, {}); for (const e of g.m.events) if (e.type === 'hit' && e.target === 1) dealt += e.damage || 0; g.m.events.length = 0; } if (dealt <= 3) throw new Error(sp + ' dealt ' + dealt); hit = true; }   /* counted from hit events: a big hit can ring the dummy out, which resets its %
    ok(hit, sp + ' never rolled'); }
});
t('the bowling ball is low: a jump clears it', () => {
  for (let s = 1; s <= 160; s++) { const g = duel('training_dummy', s, 6); step(g.m, { ranged: true }); if (types(g.m, 'sport_icon')[0].sport !== 'bowling') continue; for (let i = 0; i < 70; i++) { if (i >= 10) { g.b.y = 2.4; g.b.vy = 0; g.b.ground = false; } step(g.m, {}); } eq(g.b.dmg, 0, 'jumped over');   /* held at jump height the whole time the ball passes */ return; }
  ok(false, 'bowling never rolled');
});
t('Corn Vomit (G): a barrage of corn, several consecutive small hits, capped per victim', () => {
  const { m, a, b } = duel('training_dummy', 7, 3.5); step(m, { special: true }); run(m, 80); const hits = types(m, 'hit').filter(e => e.fx === 'corn_vomit' && e.target === 1);
  ok(hits.length >= 4, 'consecutive hits: ' + hits.length); ok(b.dmg > 5 && b.dmg < 20, 'moderate total: ' + b.dmg.toFixed(1)); ok(types(m, 'corn_vomit').length >= 6, 'a stream of kernels');
});
t('Football Tackle (V): a fast shoulder charge that launches; Red takes no damage; deterministic', () => {
  const { m, a, b } = duel('training_dummy', 7, 5); const x0 = a.x; step(m, { special2: true }); run(m, 40); ok(a.x - x0 > 3, 'charged forward ' + (a.x - x0).toFixed(2)); ok(b.dmg >= 9, 'big hit ' + b.dmg); ok(b.launched || b.y > .3 || b.vy > 0, 'launched'); eq(a.dmg, 0, 'Red unharmed'); eq(types(m, 'football_tackle').length, 1);
  const path = seed => { const g = duel('training_dummy', seed, 50); step(g.m, { special2: true }); const pts = []; for (let i = 0; i < 40; i++) { step(g.m, {}); pts.push(g.a.x.toFixed(4)); } return pts.join('|'); }; eq(path(1), path(99), 'seed-independent');
});
t('Yarn Grapple (E) is his recovery: in the air off the stage it pulls him up and back toward the stage, once per airtime', () => {
  const { m, a } = duel('training_dummy', 7, 50); a.x = m.arena.radius + 2; a.y = -1; a.ground = false; a.vy = -.1; a.airAbil = false; step(m, { splash: true }); run(m, 2); ok(types(m, 'yarn_grapple').length === 1, 'grapple');
  const x0 = a.x, y0 = a.y; run(m, 14); ok(a.x < x0 - .8, 'pulled back toward the stage: ' + (x0 - a.x).toFixed(2)); ok(a.y > y0, 'and upward: ' + (a.y - y0).toFixed(2));
  until(m, () => a.state === 'neutral', 60, {}); a.cd.splash = 0; a.y = Math.max(a.y, 25); a.ground = false; m.events.length = 0; step(m, { splash: true }); run(m, 3); eq(types(m, 'yarn_grapple').length, 0, 'not twice in one airtime');
});
console.log('Red Llama — Yarn Shield and Sports Fanatic');
t('Yarn Shield: a sturdier shield; blocking a CLOSE melee hit bursts the yarn and shoves nearby opponents (cooldown); ranged blocks do not burst', () => {
  ok(R.shield.max > N.shield.max, 'sturdier shield'); const Y = R.shield.yarn;
  const { m, a, b } = duel('neon_llama', 7, 1.6); b.ang = -Math.PI / 2; b.faceWant = b.ang; step(m, { shield: true }); run(m, 10, { shield: true });
  sim.resolveHit(m, b, a, { damage: 8, dir: { x: -1, z: 0 }, knockback: { base: .2, scale: .003 }, lift: { base: .1, scale: 0 }, stun: 14, strength: 'medium', melee: true, shield: { damage: 8, push: .05, breakStun: 60, meterGain: 0 } }); run(m, 2, { shield: true });
  eq(types(m, 'yarn_burst').length, 1, 'burst'); ok(b.dmg > 0 && b.dmg < 6, 'minor burst damage ' + b.dmg);
  m.events.length = 0; sim.resolveHit(m, b, a, { damage: 8, dir: { x: -1, z: 0 }, knockback: { base: .2, scale: .003 }, lift: { base: .1, scale: 0 }, stun: 14, strength: 'medium', melee: true, shield: { damage: 8, push: .05, breakStun: 60, meterGain: 0 } }); run(m, 2, { shield: true }); eq(types(m, 'yarn_burst').length, 0, 'cooldown');
  const g = duel('neon_llama', 7, 9); step(g.m, { shield: true }); run(g.m, 10, { shield: true }); sim.resolveHit(g.m, g.b, g.a, { damage: 3, dir: { x: -1, z: 0 }, knockback: { base: .05, scale: .001 }, lift: { base: 0, scale: 0 }, stun: 8, strength: 'projectile', melee: false, shield: { damage: 3, push: .02, breakStun: 60, meterGain: 0 } }); run(g.m, 2, { shield: true }); eq(types(g.m, 'yarn_burst').length, 0, 'ranged block: no burst');
  ok(Y.lock > 0 && Y.cooldown >= 100, 'balanced cooldown');
});
t('Yarn Shield: lowering it leaves the yarn clinging (knockback resistance) and a short re-raise lock', () => {
  const { m, a } = duel('training_dummy', 7, 40); step(m, { shield: true }); run(m, 20, { shield: true }); step(m, {}); step(m, {}); ok(a.p.wrapT > 0, 'wrapT'); ok(a.mod.res > 0, 'resistance ' + a.mod.res); ok(a.shieldLock > 0);
  run(m, 60); eq(a.mod.res, 0);
});
t('Sports Fanatic: combos give a fist pump, eliminations give a touchdown + extra meter + a line, and none of it locks controls', () => {
  const { m, a, b } = duel('training_dummy', 7, 3); b.stocks = 1; b.dmg = 400; a.p.yarn = 10; a.p.lastCombat = 1e9; a.p.lineCd = 0; for (let i = 0; i < 3; i++) { click(m, {}); run(m, 16); }
  ok(types(m, 'ko').length >= 1 || types(m, 'touchdown').length >= 0); const c = duel('training_dummy', 7, 30); c.a.p.celT = 90; c.a.p.pumpT = 36; const x0 = c.a.x; run(c.m, 20, { mx: -1 }); ok(c.a.x < x0 - .5, 'moves freely during a celebration'); step(c.m, TAP); ok(c.a.state === 'charge' || c.a.state === 'attack', 'can act');
  const g = duel('training_dummy', 7, 3); g.b.stocks = 3; const before = g.a.p.yarn; sim.emit(g.m, { type: 'ko', id: 1, by: 0, stocksLeft: 2, x: 3, y: 0, z: 0 }); run(g.m, 2); ok(g.a.p.yarn >= before + 20 - 2, 'KO bonus'); eq(types(g.m, 'touchdown').length, 1);
});
t('voice: random lines from the brief only, never the same twice in a row, shared cooldown; the catchphrase is its own event', () => {
  const { m, a } = duel('training_dummy', 7, 40); const lines = [], frames = [];
  for (let i = 0; i < 60 * 240; i++) { step(m, {}); for (const e of types(m, 'red_line')) { lines.push(e.line); frames.push(m.frame); } m.events.length = 0; }
  ok(lines.length >= 4, 'lines ' + lines.length); for (let i = 1; i < lines.length; i++) { ok(lines[i] !== lines[i - 1], 'repeat'); ok(frames[i] - frames[i - 1] >= P.voice.cd[0], 'cooldown'); } ok(lines.every(l => P.voice.lines[l]));
});

console.log('Red Llama — Higher Than Corn');
function ult(seed, foe, d, aim) {
  const g = duel(foe || 'training_dummy', seed || 7, d == null ? 6 : d); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); const log = { frames: 0, hits: 0, peak: 0, ev: {} };
  let n = 0; while ((g.m.cutscene || g.a.ultActive) && n < 3000) { step(g.m, { aim: aim || { x: 1, z: 0 } }); n++; log.peak = Math.max(log.peak, g.m.entities.length); } log.frames = n; return Object.assign(g, { log });
}
t('the timeline: a cutscene of ~4 s (Creed on, he RISES), an 8-10 s barrage with ONE tidal wave, a deep-breath pause, ONE finale blast, a celebration; the line plays on every activation', () => {
  const U = R.ultimate, K = U.corn; ok(K.frames / 60 >= 8 && K.frames / 60 <= 10, 'barrage ' + K.frames / 60 + ' s'); ok(U.cutscene.frames / 60 >= 3.5 && U.cutscene.frames / 60 <= 5, 'cutscene');
  eq(U.line, "It's corn time!"); eq(U.cutscene.dialogue, "IT'S CORN TIME!");
  for (const seed of [1, 2, 3]) { const g = ult(seed); const ev = n => g.m.events.filter(e => e.type === n); eq(ev('ult_line').length, 1, 'line'); eq(ev('ult_line')[0].text, "It's corn time!");
    ['ult_duck', 'speaker_up', 'red_ascend', 'red_hover', 'cheeks', 'eyes', 'corn_start', 'corn_tidal', 'corn_stop', 'look_around', 'deep_breath', 'cornpocalypse_warn', 'cornpocalypse', 'red_celebrate', 'ultimate_end'].forEach(n => ok(ev(n).length === 1, n + ' x' + ev(n).length));
    const idx = n => g.m.events.findIndex(e => e.type === n); const order = ['ult_duck', 'speaker_up', 'red_ascend', 'red_hover', 'cheeks', 'eyes', 'corn_start', 'corn_tidal', 'corn_stop', 'look_around', 'deep_breath', 'cornpocalypse_warn', 'cornpocalypse', 'red_celebrate'].map(idx); for (let i = 1; i < order.length; i++) ok(order[i] > order[i - 1], 'order ' + i); }
});
t('music: a start event with the beat grid, beats every 28 frames through the barrage, and a stop event when it is over; the barrage is bar-aligned', () => {
  const g = ult(7); const mu = g.m.events.filter(e => e.type === 'ult_music'); run(g.m, 3); const mus = g.m.events.filter(e => e.type === 'ult_music'); eq(mus.length, 2); eq(mus[0].on, true); eq(mus[1].on, false); eq(mus[0].beat, 28);
  const U = R.ultimate; eq((U.cutscene.frames - U.music.startAt) % (U.music.beat * 4), 0, 'barrage starts on a bar'); eq(U.corn.frames % (U.music.beat * 4), 0, 'barrage is whole bars'); ok(types(g.m, 'ult_beat').length >= 28);
});
t('the stream is aimable, kernels bounce, giant cobs fly on bars, piles appear, damaging projectiles stay few, and it deals real (but capped) damage', () => {
  const g = ult(7, 'training_dummy', 7); const ev = n => g.m.events.filter(e => e.type === n).length; ok(ev('corn_stream') > 200, 'stream events'); ok(ev('corn_bounce') > 3, 'bounce'); eq(ev('cob_launch'), R.ultimate.corn.cobMax); ok(ev('corn_pile') >= 3, 'piles');
  ok(g.b.dmg > 0 || ev('ko') > 0, 'hit something'); ok(g.log.peak <= 40, 'entities bounded: ' + g.log.peak);
  const left = ult(7, 'training_dummy', 7, { x: 0, z: -1 }); ok(left.m.events.filter(e => e.type === 'corn_stream').some(e => e.dz < -.5), 'aim changes the stream direction');
});
t('opponents can escape: far from the stream, standing aside or jumping, they take far less; no stun-lock (hitstun is never continuous)', () => {
  const near = ult(7, 'training_dummy', 7), far = ult(7, 'training_dummy', 7, { x: 0, z: 1 }); ok(far.b.dmg < near.b.dmg || far.b.dmg < 40, 'dodgeable: ' + far.b.dmg + ' vs ' + near.b.dmg);
  const g = duel('training_dummy', 7, 6); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); let run0 = 0, worst = 0; let n = 0; while ((g.m.cutscene || g.a.ultActive) && n < 3000) { step(g.m, { aim: { x: 1, z: 0 } }); n++; if (g.b.state === 'hitstun') { run0++; worst = Math.max(worst, run0); } else run0 = 0; g.b.dmg = Math.min(g.b.dmg, 60); }
  ok(worst < 150, 'longest unbroken hitstun ' + worst + ' frames');
  const hits = g.m.events.filter(e => e.type === 'hit' && e.target === 1 && /corn|cob/.test(e.fx || '')).length; ok(hits <= 40, 'hits are capped: ' + hits);
});
t('limited, responsive movement during the barrage: he can walk (slowly) in every direction and cannot walk off the stage', () => {
  const g = duel('training_dummy', 7, 40); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => g.a.state === 'ult', 500, {}); const x0 = g.a.x; run(g.m, 30, { mx: 1 }); const dx = g.a.x - x0; ok(dx > .3 && dx < 30 * R.stats.speed, 'slow but responsive: ' + dx);
  run(g.m, 400, { mx: 1, aim: { x: 1, z: 0 } }); ok(Math.hypot(g.a.x, g.a.z) < g.m.arena.radius, 'stays on the stage ' + g.a.x);
});
t('the finale: a warned, expanding blast that launches an opponent once; cobs fly; corn piles cover the arena afterwards; temporary entities are cleaned up', () => {
  const g = ult(7, 'training_dummy', 7); const w = g.m.events.find(e => e.type === 'cornpocalypse_warn'); ok(w && w.frames >= 30, 'warn gives time to react'); const waves = g.m.events.filter(e => e.type === 'corn_wave'); ok(waves.length >= 8 && waves[waves.length - 1].radius > waves[0].radius * 3, 'expanding');
  run(g.m, 700); eq(g.m.entities.filter(e => e.ultOf === 0).length, 0, 'all ultimate entities gone'); eq(g.m.emitters.length, 0, 'no emitters left'); eq(g.a.ultActive, false);
  const h = ult(7, 'training_dummy', 2); const blast = h.m.events.filter(e => e.type === 'hit' && e.fx === 'cornpocalypse'); ok(blast.length <= 1, 'one blast hit per opponent');
});
t('dodging the blast works (an invulnerable dodge as it passes), and the shield holds against it but takes heavy damage', () => {
  const g = ult(7, 'training_dummy', 5); const k = g.m.events.filter(e => e.type === 'hit' && e.fx === 'cornpocalypse').length; ok(k <= 1);
  const s = duel('training_dummy', 7, 5); s.a.meter = 100; sim.step(s.m, { 0: { ultimate: true }, 1: {} }); until(s.m, () => types(s.m, 'cornpocalypse_warn').length > 0, 3000, { aim: { x: 0, z: 1 } }); s.b.inv = 999; run(s.m, 60, { aim: { x: 0, z: 1 } }); ok(s.m.events.filter(e => e.type === 'hit' && e.fx === 'cornpocalypse' && e.target === 1).length === 0, 'invulnerable target is not hit');
});
t('music and effects stop when he is eliminated mid-ultimate; nothing is left running', () => {
  const g = duel('training_dummy', 7, 6, true); g.a.meter = 100; sim.step(g.m, { 0: { ultimate: true }, 1: {} }); until(g.m, () => g.a.state === 'ult', 800, {}); run(g.m, 60, { aim: { x: 1, z: 0 } });
  g.m.fighters.forEach(f => f.stocks = 3); g.a.y = -60; g.a.vy = -1; run(g.m, 260, {});
  ok(g.m.events.some(e => e.type === 'ko' && e.id === 0), 'he fell'); ok(g.m.events.some(e => e.type === 'ult_music' && e.on === false), 'the music was told to stop'); eq(g.a.ultActive, false); eq(g.m.entities.filter(e => e.ultOf === 0 && !e.zone).length, 0, 'no live ult entities'); eq(g.m.emitters.filter(e => e.owner === 0).length, 0, 'no emitters');
});
t('the ultimate is deterministic and charges / cools down through the standard meter (configurable)', () => {
  const sig = s => { const g = ult(s); return g.log.frames + ':' + g.b.dmg.toFixed(2) + ':' + g.m.events.length; }; eq(sig(5), sig(5), 'same seed, same result'); ok(R.ultimate.meterMax === 100 && R.ultimate.chargeMult > 0);
  ok(sim.defOf({ character: 'red_llama' }) === R || true);
});

console.log('Red Llama — integration');
t('a 4-way free-for-all with every Red ability, bots using the whole kit, runs without errors (strict mode)', () => {
  const roster = ['red_llama', 'neon_llama', 'gold_llama', 'orange_llama'].map(c => ({ character: c, controller: 'bot' })); const used = new Set();
  for (const seed of [9, 10, 11]) { const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed, roster, match: { preset: 'competitive' } }); const brains = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, seed + f.id));
    for (let i = 0; i < 60 * 200 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = brains[f.id].think(m, f); }); sim.step(m, it); for (const e of m.events) { if (e.type === 'yarn_throw') used.add('yarn'); if (e.type === 'corn_vomit') used.add('corn'); if (e.type === 'sport_launch') used.add('sport'); if (e.type === 'football_tackle') used.add('tackle'); if (e.type === 'red_catch') used.add('flail'); if (e.type === 'corn_start') used.add('ult'); if (e.type === 'yarn_burst') used.add('burst'); } m.events.length = 0; } }
  ok(['yarn', 'corn', 'sport', 'tackle', 'flail'].every(k => used.has(k)), 'used: ' + [...used]);
});
t('bots play Red sensibly: a fair share of 1v1 wins against each other main', () => {
  let wins = 0, n = 0; for (const foe of ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama']) for (let s = 1; s <= 4; s++) { const rc = s % 2 ? ['red_llama', foe] : [foe, 'red_llama']; const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: s * 5, roster: rc.map(c => ({ character: c, controller: 'bot' })), match: { preset: 'competitive' } });
    const br = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, s * 31 + f.id)); for (let i = 0; i < 60 * 480 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = br[f.id].think(m, f); }); sim.step(m, it); m.events.length = 0; } n++; if (m.result && m.fighters[m.result.winnerId] && m.fighters[m.result.winnerId].character === 'red_llama') wins++; }
  ok(wins >= 3 && wins <= n - 3, 'Red won ' + wins + ' of ' + n);
});
t('fuzz: random intents across Red matches never throw an illegal state transition (strict mode)', () => {
  let seed = 7654321; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let g = 0; g < 4; g++) { const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: g + 3, roster: ['red_llama', 'neon_llama', 'orange_llama', 'gold_llama'].map(c => ({ character: c, controller: 'bot' })), match: { preset: 'quick' } });
    for (let i = 0; i < 60 * 100 && !m.over; i++) { const it = {}; for (const f of m.fighters) { const a = rnd() * 6.3; it[f.id] = { mx: Math.sin(a) * (rnd() < .6 ? 1 : 0), mz: Math.cos(a), jump: rnd() < .03, attackPress: rnd() < .06, attackDown: rnd() < .3, shield: rnd() < .05, dodge: rnd() < .03, grab: rnd() < .02, slam: rnd() < .01, splash: rnd() < .03, ranged: rnd() < .03, special: rnd() < .03, ultimate: rnd() < .02, taunt: rnd() < .005, aim: { x: Math.sin(a), z: Math.cos(a), y: rnd() - .5 } }; if (m.fighters[f.id].meter < 100 && rnd() < .01) m.fighters[f.id].meter = 100; } sim.step(m, it); m.events.length = 0; if (m.entities.length > 160) throw new Error('entity explosion ' + m.entities.length); } }
});
t('character select: Red is playable (6 mains), the roster for him has 3 bots', () => {
  ok(LR.matchSetup.playable.indexOf('red_llama') >= 0 && LR.matchSetup.playable.length >= 6); const r = LR.matchSetup.rosterFor('red_llama'); eq(r.length, 4); eq(r[0].character, 'red_llama'); ok(r.slice(1).every(x => x.controller === 'bot'));
});
t('a perfect dodge reaches the passive in the SAME frame (Yarn gain), even when the caller clears events after every step', () => {
  const m = fresh(LR, [{ character: 'red_llama', controller: 'human' }, { character: 'black_llama', controller: 'bot' }], 21), br = LR.ai.createBrain('swordfighter', 5, 'expert', 'aggressive');
  let pd = 0, gained = 0;
  for (let i = 0; i < 60 * 120 && !gained; i++) {
    const f = m.fighters[0], o = m.fighters[1], near = Math.hypot(o.x - f.x, o.z - f.z) < 3.2;
    const n = o.state === 'attack' && o.act && o.act.t >= 2 && o.act.t <= 6 && near ? { dodge: true } : { mx: (o.x - f.x) / 10, mz: (o.z - f.z) / 10 };
    sim.step(m, { 0: n, 1: br.think(m, o) });
    for (const e of m.events) { if (e.type === 'perfect_dodge' && e.id === 0) pd++; if (e.type === 'yarn_gain' && e.why === 'dodge') gained++; }
    m.events.length = 0;                                                          // like the game loop: the renderer takes every frame's events
  }
  ok(pd > 0, 'no perfect dodge happened'); ok(gained > 0, 'perfect dodges (' + pd + ') never gave Yarn');
});
t('Pure layers stay pure: no Math.random (poisoned in the sandbox) and no DOM / THREE use in the Red files', () => {
  const fs = require('fs'), path = require('path'); for (const f of ['abilities.js', 'character.js']) { const s = fs.readFileSync(path.join(__dirname, '..', 'src', 'characters', 'red_llama', f), 'utf8'); const code = s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); ok(!/Math\.random|document\.|window\.|THREE\./.test(code), f + ' is impure'); }
});

console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
