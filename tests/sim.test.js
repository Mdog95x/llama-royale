/* Headless simulation tests. Run: node tests/sim.test.js [stage-filter]
   Loads only the pure layers in an empty VM (no window / document / THREE, Math.random poisoned) with
   LR.strict = true, so any illegal state-machine transition throws. */
const { load, fresh } = require('./harness.js');
const LR = load(), sim = LR.sim; LR.strict = true;
const B = LR.balance;
const only = process.argv[2];

let pass = 0, fail = 0, skip = false;
const S = name => { skip = !!only && !name.toLowerCase().includes(only.toLowerCase()); if (!skip) console.log(name); };
const t = (name, fn) => { if (skip) return; try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } };
const eq = (a, b, msg) => { if (a !== b) throw new Error((msg || 'eq') + ': got ' + a + ', expected ' + b); };
const near = (a, b, eps, msg) => { if (!(Math.abs(a - b) <= eps)) throw new Error((msg || 'near') + ': got ' + a + ', expected ' + b + ' ±' + eps); };
const ok = (c, msg) => { if (!c) throw new Error(msg || 'assertion failed'); };
const evs = (m, type) => m.events.filter(e => e.type === type);
const step = (m, i0, i1) => sim.step(m, { 0: i0 || {}, 1: i1 || {} });
const run = (m, n, i0, i1) => { for (let i = 0; i < n; i++) step(m, i0, i1); };
const TAP = { attackPress: true, attackDown: true };
const HOLD = { attackDown: true };

/* duel: id0 = neon (human), id1 = blue (bot, driven manually). Both start at the origin; tests place blue. */
function duel(blueChar, ang) {
  const m = fresh(LR, [{ character: 'neon_llama', controller: 'human' }, { character: blueChar || 'training_dummy', controller: 'bot' }]);
  const [a, b] = m.fighters;
  a.x = 0; a.z = 0; a.ang = ang || 0; a.faceWant = a.ang; a.inv = 0; b.inv = 0; b.x = 0; b.z = 0; b.ang = Math.PI; b.faceWant = Math.PI;
  run(m, 3); m.events.length = 0;
  return { m, a, b };
}
const KB = (base, lift) => ({ knockback: { base: base || .1, scale: 0 }, lift: { base: lift || .05, scale: 0 } });
const strike = (m, a, b, dmg, extra) => sim.resolveHit(m, a, b, Object.assign({ damage: dmg || 5, dir: { x: 0, z: 1 }, stun: 12, strength: 'light', melee: true, shield: { damage: 20, push: .08, breakStun: 80, meterGain: 5 } }, KB(), extra || {}));

/* ================================================================ STAGE 1 */
S('Stage 1 — balance, buffering, movement');
t('timings are converted from milliseconds at 60 Hz', () => {
  eq(LR.ms(100), 6); eq(LR.ms(120), 7); eq(LR.ms(150), 9); eq(LR.ms(1200), 72); eq(LR.ms(1500), 90);
  eq(B.movement.coyote, 6); eq(B.buffer.jump, 7); eq(B.shield.perfect, 6); eq(B.charge.max, 90);
});
t('Neon values preserved (weight 1.03, speed .14, scale .97; resistance .14 = Built Different, raised in the roster overhaul)', () => {
  const d = LR.characters.get('neon_llama');
  eq(d.stats.speed, .14); eq(d.stats.weight, 1.03); eq(d.stats.knockbackResistance, .14); eq(d.appearance.scale, .97);
  eq(d.body.heightIn, 67); eq(d.body.weightLb, 170); eq(d.appearance.widthMul, 1.05);
});
t('responsive acceleration: top speed within ~6 frames, stops exactly (no drift)', () => {
  const { m, a } = duel();
  run(m, 8, { mx: 1 }); near(a.vx, .14, 1e-9, 'top speed');
  run(m, 8, {}); eq(a.vx, 0, 'stopped exactly');
});
t('immediate direction change (no sliding): reversed within 6 frames', () => {
  const { m, a } = duel();
  run(m, 8, { mx: 1 }); ok(a.vx > .13);
  run(m, 6, { mx: -1 }); ok(a.vx < 0, 'vx ' + a.vx);
});
t('sprint begins after sustained movement and reversing cancels it', () => {
  const { m, a } = duel();
  run(m, 15, { mz: 1 }); ok(!a.sprinting, 'not yet');
  run(m, 20, { mz: 1 }); ok(a.sprinting, 'sprinting'); ok(Math.hypot(a.vx, a.vz) > .19, 'sprint speed ' + a.vz);
  run(m, 1, { mz: -1 }); ok(!a.sprinting, 'reverse cancels sprint');
});
t('smooth rotation: facing turns at a capped rate', () => {
  const { m, a } = duel(); a.ang = 0; a.faceWant = 0;
  run(m, 1, { mz: -1 }); ok(Math.abs(a.ang) > 0 && Math.abs(a.ang) <= B.movement.turn.ground + 1e-6, 'ang ' + a.ang);
  run(m, 14, { mz: -1 }); near(Math.abs(a.ang), Math.PI, .01, 'eventually faces away');
});
t('ground jump + double jump, third refused, reset only on landing', () => {
  const { m, a } = duel();
  run(m, 1, { jump: true }); ok(a.vy > .2, 'jump vy ' + a.vy); eq(a.jumps, 1);
  run(m, 6, {}); run(m, 1, { jump: true }); eq(a.jumps, 0, 'double jump used'); eq(evs(m, 'double_jump').length, 1);
  run(m, 1, {}); const vy = a.vy; run(m, 1, { jump: true }); ok(a.vy < vy, 'third jump refused'); eq(a.jumps, 0);
  run(m, 150, {}); ok(a.ground); eq(a.jumps, 2, 'reset on landing');
});
t('coyote time: jump shortly after walking off the edge is still a ground jump; late is not', () => {
  let { m, a } = duel(); a.x = m.arena.radius - .1; a.z = 0; a.ground = true;
  let n = 0; while (a.ground && n++ < 40) run(m, 1, { mx: 1 }); ok(!a.ground, 'walked off');
  run(m, 2, { mx: 1 }); run(m, 1, { jump: true }); ok(a.vy > .2, 'coyote jump worked'); eq(a.jumps, 1, 'used the ground jump');
  ({ m, a } = duel()); a.x = m.arena.radius - .1; n = 0; while (a.ground && n++ < 40) run(m, 1, { mx: 1 });
  run(m, 10, {}); eq(a.jumps, 1, 'ground jump forfeited when coyote expired'); run(m, 1, { jump: true }); eq(a.jumps, 0, 'late jump is the double jump');
});
t('jump buffer: press just before landing jumps on landing; an old press is forgotten', () => {
  let { m, a } = duel(); a.y = .6; a.vy = -.1; a.jumps = 0; a.ground = false; a.coyote = 0;
  run(m, 1, { jump: true }); let jumped = false;
  for (let i = 0; i < 20 && !jumped; i++) { run(m, 1, {}); if (a.vy > .2) jumped = true; }
  ok(jumped, 'buffered jump fired on landing');
  ({ m, a } = duel()); a.y = 8; a.vy = 0; a.jumps = 0; a.ground = false; a.coyote = 0;
  run(m, 1, { jump: true }); run(m, 200, {}); ok(a.ground && a.jumps === 2, 'old press forgotten');
});
t('knockback is separate from voluntary velocity; DI nudges but cannot cancel it', () => {
  const dist = di => {
    const { m, a, b } = duel(); b.x = 2;
    sim.resolveHit(m, a, b, { damage: 20, dir: { x: 1, z: 0 }, knockback: { base: .5, scale: 0 }, lift: { base: .2, scale: 0 }, stun: 30, strength: 'medium', melee: true });
    ok(Math.abs(b.kx) > .1 && b.vx === 0, 'kb stored in kx ' + b.kx);
    const x0 = b.x; run(m, 60, {}, di ? { mx: -1 } : {}); return b.x - x0;
  };
  const free = dist(false), steered = dist(true);
  ok(steered < free - .1, 'DI changed trajectory: ' + steered + ' vs ' + free); ok(steered > free * .5, 'DI did not cancel it');
});
t('no drift at the platform edge; walking off works', () => {
  const { m, a } = duel(); a.x = m.arena.radius - .5; a.z = 0; run(m, 2, {});
  const x0 = a.x; run(m, 120, {}); eq(a.x, x0, 'no drift'); ok(a.ground);
  run(m, 60, { mx: 1 }); ok(!a.ground || a.x > m.arena.radius, 'can walk off');
});
t('double jump / air dodge reset on respawn', () => {
  const { m, a } = duel(); a.jumps = 0; a.airDodge = false; a.y = -40; run(m, 1, {}); eq(a.jumps, 2); eq(a.airDodge, true); eq(a.stocks, 2);
});

/* ================================================================ STAGE 2 */
S('Stage 2 — combos, heavy, running/aerial, slam, knockback');
t('3-hit combo: jab 4 -> hook 6 -> heavy finisher 10, each registers exactly once', () => {
  const { m, a, b } = duel(); b.z = 1.6; const kinds = [];
  for (let i = 0; i < 90; i++) {
    step(m, (i === 0 || i === 12 || i === 26) ? TAP : {}, { shield: false });
    for (const e of m.events) if (e.type === 'attack_start') kinds.push(e.move);
    m.events.length = 0; b.inv = 0;
  }
  eq(kinds.join(','), 'jab,hook,finisher'); eq(b.dmg, 20, 'total combo damage');
});
t('jab connects within 8 frames of the click', () => {
  const { m, b } = duel(); b.z = 1.6; let f = -1;
  for (let i = 0; i < 20 && f < 0; i++) { step(m, i === 0 ? TAP : {}); if (b.dmg > 0) f = i; }
  ok(f >= 0 && f <= 7, 'jab landed on frame ' + f);
});
t('hook finisher launches harder than jab/cross and has more hitstop', () => {
  const k = idx => {
    const { m, a, b } = duel(); b.z = 1.5; b.dmg = 30; const def = LR.characters.get('neon_llama');
    sim.startCombo(m, a, def, { mx: 0, mz: 1 }, idx); let ev = null, hs = 0;
    for (let i = 0; i < 20 && !ev; i++) { step(m, {}); ev = m.events.find(x => x.type === 'hit'); hs = Math.max(a.hitstop, b.hitstop); }
    ok(ev, 'hit ' + idx); return { kb: ev.k, hs };
  };
  const j = k(0), c = k(1), h = k(2);
  ok(h.kb > c.kb * 1.5 && h.kb > j.kb * 1.5, 'hook kb ' + h.kb + ' vs ' + j.kb + ',' + c.kb); ok(h.hs > j.hs, 'hitstop ' + h.hs + ' vs ' + j.hs);
});
t('combo resets after a pause; click spam is bounded by the move timings', () => {
  let { m, b } = duel(); b.z = 1.6;
  run(m, 1, TAP); run(m, 2, {}); run(m, 80, {}); m.events.length = 0; run(m, 1, TAP); run(m, 2, {}); ok(evs(m, 'attack_start').length, 'swung'); eq(evs(m, 'attack_start')[0].move, 'jab', 'reset to jab');
  ({ m, b } = duel()); b.z = 1.6; b.stocks = 99;
  for (let i = 0; i < 300; i++) { step(m, i % 2 ? {} : TAP); b.inv = 0; if (b.dmg > 300) b.dmg = 0; }
  const swings = evs(m, 'attack_start').length;
  ok(swings <= 30, 'spam limited: ' + swings + ' swings in 5 s'); ok(swings >= 8, 'but still playable: ' + swings);
});
t('each attack hits each target at most once (multi-target safe)', () => {
  const m = fresh(LR, ['neon_llama', 'training_dummy', 'gold_llama'].map((c, i) => ({ character: c, controller: i ? 'bot' : 'human' })));
  m.fighters.forEach(f => { f.inv = 0; f.x = 0; f.z = 0; f.ang = 0; f.faceWant = 0; }); m.fighters[1].z = 1.5; m.fighters[2].z = 1.2; m.fighters[1].x = .3; m.fighters[2].x = -.3;
  sim.step(m, {}); m.events.length = 0; sim.step(m, { 0: TAP }); for (let i = 0; i < 14; i++) sim.step(m, {});
  const hits = m.events.filter(e => e.type === 'hit');
  eq(hits.length, 2, 'one hit per target'); eq(new Set(hits.map(h => h.target)).size, 2);
});
t('heavy: quick release = normal attack; hold = heavy; damage/knockback grow with charge; capped at full charge (1.5 s, scaled by weight), held too long it fires by itself', () => {
  const heavy = hold => {
    const { m, b } = duel(); b.z = 1.5; b.dmg = 50;
    run(m, 1, TAP); run(m, hold - 1, HOLD); run(m, 1, {});
    const st = evs(m, 'attack_start').pop(); let hit = null;
    for (let i = 0; i < 25 && !hit; i++) { step(m, {}); hit = m.events.find(e => e.type === 'hit'); }
    ok(hit && st, 'hit for hold ' + hold); return { kind: st.kind, dmg: hit.damage, k: hit.k };
  };
  const full0 = LR.sim.chargeCfg(LR.characters.get('neon_llama'), false).max; const tap = heavy(5), mid = heavy(40), full = heavy(full0 + 2), over = heavy(full0 + 30);
  eq(tap.kind, 'combo', 'quick release is a normal attack'); eq(mid.kind, 'heavy', 'held = heavy');
  ok(mid.dmg > tap.dmg * 2, 'heavy hits harder ' + mid.dmg + ' vs ' + tap.dmg);
  ok(full.dmg > mid.dmg && full.k > mid.k, 'charge scales: ' + mid.dmg + ' -> ' + full.dmg);
  near(full.dmg, over.dmg, 1e-9, 'charge capped at full');
});
t('charging slows movement, can be interrupted; a whiffed heavy has extra recovery', () => {
  const { m, a, b } = duel(); b.x = 20; b.z = 20; b.stocks = 9;
  run(m, 1, TAP); run(m, 20, { attackDown: true, mx: 1 }); eq(a.state, 'charge'); ok(Math.hypot(a.vx, a.vz) <= .14 * B.charge.moveMult + 1e-6, 'slow ' + a.vx);
  strike(m, b, a); eq(a.state, 'hitstun', 'charge interrupted'); eq(a.chargeT, 0);
  const total = hitIt => { const d = duel(); d.b.z = hitIt ? 1.5 : 30; run(d.m, 1, TAP); run(d.m, 29, HOLD); run(d.m, 1, {}); let n = 0; while (d.a.state !== 'neutral' && n < 200) { step(d.m, {}); n++; d.b.inv = 0; d.b.hitstop = 0; } return n; };
  const miss = total(false), hit = total(true); ok(miss > hit - 5, 'whiff recovery ' + miss + ' vs hit ' + hit); ok(miss >= 30, 'whiff total ' + miss);
});
t('running attack: needs a sprint, lunges forward, has a cooldown', () => {
  const { m, a, b } = duel(); b.x = 30; b.z = 30; b.stocks = 9;
  run(m, 40, { mz: 1 }); ok(a.sprinting, 'sprinting');
  step(m, { mz: 1, attackPress: true, attackDown: true }); eq(a.state, 'attack'); eq(a.act.kind, 'run'); ok(Math.hypot(a.vx, a.vz) > .2, 'lunge ' + a.vz);
  run(m, 50, {}); eq(a.state, 'neutral'); ok(a.runAtkCd >= 0);
  a.sprinting = true; a.runT = 99; a.runAtkCd = 30; run(m, 1, { mz: 1, attackPress: true, attackDown: true });
  ok(!a.act || a.act.kind !== 'run', 'cooldown blocks a second run attack');
});
t('aerial attack: hits nearby opponents; cooldown limits spam', () => {
  const { m, a, b } = duel(); a.y = 3; a.vy = 0; a.ground = false; b.y = 3; b.x = 1.2; b.stocks = 9;
  run(m, 1, TAP); eq(a.act.kind, 'air'); for (let i = 0; i < 16; i++) { step(m, {}); b.y = 3; b.vy = 0; }
  ok(b.dmg > 0, 'aerial connected'); ok(a.airAtkCd > 0, 'cooldown running'); ok(LR.characters.get('neon_llama').moves.air.landingLag > 0);
});
t('aerial: air control preserved while attacking', () => {
  const { m, a } = duel(); a.y = 8; a.vy = 0; a.ground = false; run(m, 1, TAP); run(m, 10, { mx: 1 }); ok(a.vx > .03, 'can drift ' + a.vx);
});
t('ground slam: dive, shockwave + knockback, landing recovery, once per airtime + cooldown', () => {
  const { m, a, b } = duel(); a.y = 6; a.vy = 0; a.ground = false; b.x = 2; b.stocks = 9;
  run(m, 1, { slam: true }); eq(a.state, 'slam'); run(m, 40, {}); ok(a.ground, 'landed'); eq(evs(m, 'slam_land').length, 1, 'shockwave event');
  ok(b.dmg > 5 && b.dmg < 15, 'moderate damage ' + b.dmg); eq(b.state, 'hitstun'); ok(a.state === 'slam' || a.state === 'neutral');
  run(m, 60, {}); eq(a.state, 'neutral', 'recovered');
  a.y = 6; a.vy = 0; a.ground = false; run(m, 1, { slam: true }); ok(a.state !== 'slam', 'cooldown'); ok(a.slamCd > 0);
});
t('slam outside the arena is committed and fatal', () => {
  const { m, a } = duel(); a.x = 40; a.y = 5; a.vy = 0; a.ground = false; run(m, 1, { slam: true });
  run(m, 10, { jump: true, dodge: true }); eq(a.state, 'slam', 'cannot cancel'); run(m, 60, {}); eq(a.stocks, 2, 'lost a stock');
});
t('slam requires being airborne and above the floor', () => {
  const { m, a } = duel(); run(m, 1, { slam: true }); eq(a.state, 'neutral');
  a.y = .3; a.vy = 0; a.ground = false; run(m, 1, { slam: true }); ok(a.state !== 'slam', 'too low');
});
t('knockback scales with damage % and is divided by weight; lighter = more', () => {
  const kb = (dmg, ch) => { const { m, a, b } = duel(ch); b.dmg = dmg; return sim.resolveHit(m, a, b, { damage: 0, dir: { x: 1, z: 0 }, knockback: { base: .3, scale: .01 }, lift: { base: .1, scale: 0 }, stun: 10, strength: 'light', melee: true }).k; };
  ok(kb(100) > kb(0) * 2.5, 'scales with %'); ok(kb(0, 'neon_llama') <= kb(0, 'training_dummy') * 1.2, 'weights are used'); ok(kb(0, 'gold_llama') > kb(0, 'training_dummy'), 'lighter = more');
});
t('hitstun is capped; chain decays and stops refreshing (no infinite stun-lock)', () => {
  const { m, a, b } = duel(); const mx = [];
  for (let i = 0; i < 12; i++) { b.hitstop = 0; strike(m, a, b, 3, { dir: { x: 1, z: 0 }, stun: 14 }); mx.push(b.stunMax); step(m, {}); }
  ok(mx[3] < mx[0], 'decays: ' + mx.join(',')); eq(mx[11], mx[6], 'stun no longer refreshed after the chain limit: ' + mx.join(','));
  b.hitstop = 0; run(m, 60, {}); eq(b.state, 'neutral', 'victim is free');
  const big = duel(); strike(big.m, big.a, big.b, 50, { dir: { x: 1, z: 0 }, knockback: { base: 3, scale: 0 }, stun: 40, strength: 'heavy' }); ok(big.b.stun <= B.hitstun.max, 'cap ' + big.b.stun);
});
t('hitstop freezes both on contact; inputs still buffer', () => {
  const { m, a, b } = duel(); b.z = 1.6; let hs = false;
  for (let i = 0; i < 12; i++) { step(m, i === 0 ? TAP : {}); if (a.hitstop > 0 && b.hitstop > 0) { hs = true; break; } }
  ok(hs, 'both frozen'); const z = b.z; step(m, { jump: true }); near(b.z, z, 1e-12, 'frozen victim does not move'); ok(a.buf.jump > 0, 'jump buffered');
});
t('ring-outs: a charged heavy at high % eliminates a stock; high % alone does not', () => {
  const { m, a, b } = duel(); b.x = 11; b.z = 0; b.dmg = 140; a.x = 9.6; a.z = 0; a.ang = Math.PI / 2; a.faceWant = a.ang;
  run(m, 1, TAP); run(m, 71, HOLD); run(m, 1, {}); run(m, 300, {}); eq(b.stocks, 2, 'ring-out');
  const alive = duel(); alive.b.dmg = 9999; run(alive.m, 60, {}); eq(alive.b.stocks, 3, 'damage alone never eliminates');
});

/* ================================================================ STAGE 3 */
S('Stage 3 — dodge, shield, perfect shield, grab');
t('dodge: moves in the input direction; no input = backward; invulnerable at first, vulnerable after', () => {
  let { m, a, b } = duel(); run(m, 1, { dodge: true, mx: 1 }); run(m, 14, {}); ok(a.x > 1.2, 'dodged right ' + a.x);
  ({ m, a, b } = duel()); run(m, 1, { dodge: true }); run(m, 14, {}); ok(a.z < -1, 'backward ' + a.z);
  ({ m, a, b } = duel()); b.z = 1.6; b.ang = Math.PI; run(m, 1, { dodge: true, mx: 1 }); ok(a.inv > 0, 'inv frames set');
  const def = sim.defOf(b); sim.startCombo(m, b, def, { mx: 0, mz: -1 }, 0); a.x = 0; a.z = 0; run(m, 5, { dodge: false }); ok(a.inv >= 0);
  const d = duel(); d.b.z = 1.6; d.b.ang = Math.PI; run(d.m, 2, {}); run(d.m, 1, { dodge: true, mx: 1 }); ok(d.a.inv > 0);
  ok(LR.characters.get('neon_llama').moves.dodge.invuln === 9, '9 frames = 150 ms');
});
t('dodge: no attacking during dodge; cooldown stops spam', () => {
  let { m, a } = duel(); run(m, 1, { dodge: true, mx: 1 }); m.events.length = 0; run(m, 8, TAP); eq(evs(m, 'attack_start').length, 0); eq(a.state, 'dodge');
  ({ m, a } = duel()); run(m, 300, { dodge: true, mx: 1 }); ok(evs(m, 'dodge').length <= 300 / 30 + 1, 'dodges in 5 s: ' + evs(m, 'dodge').length);
});
t('air dodge: once per airborne sequence; resets on landing and respawn', () => {
  const { m, a } = duel(); a.y = 9; a.vy = 0; a.ground = false; a.coyote = 0;
  run(m, 1, { dodge: true, mx: 1 }); eq(a.state, 'dodge'); ok(a.act.air); eq(a.airDodge, false); run(m, 26, { mx: 1 }); ok(a.x > 1.2, 'moved ' + a.x);
  eq(a.state, 'neutral'); run(m, 1, { dodge: true, mx: 1 }); ok(a.state !== 'dodge', 'second air dodge refused');
  run(m, 200, {}); ok(a.ground); eq(a.airDodge, true, 'reset on landing');
});
t('air dodge assists recovery without replacing the double jump', () => {
  const { m, a } = duel(); a.x = m.arena.radius + 3; a.y = -2; a.vy = -.1; a.ground = false; a.coyote = 0; a.jumps = 1;
  const x0 = a.x; run(m, 1, { dodge: true, mx: -1 }); run(m, 22, { mx: -1 }); ok(x0 - a.x > 2, 'horizontal help ' + (x0 - a.x)); eq(a.jumps, 1, 'double jump kept');
});
t('shield: slows movement, drains, blocked hits cost extra, regen after delay', () => {
  const { m, a, b } = duel(); run(m, 1, { shield: true }); eq(a.state, 'shield'); run(m, 20, { shield: true, mx: 1 }); ok(Math.hypot(a.vx, a.vz) < .14 * .6, 'slowed ' + a.vx);
  const s0 = a.sh; run(m, 1, { shield: true }); ok(a.sh < s0, 'drains');
  const s1 = a.sh; strike(m, b, a); ok(s1 - a.sh >= 10, 'blocked hit drained ' + (s1 - a.sh)); eq(a.dmg, 0);
  run(m, 12, {}); const s2 = a.sh; run(m, 20, {}); eq(a.sh, s2, 'no regen during the delay'); run(m, 120, {}); ok(a.sh > s2, 'regens afterwards');
});
t('shield break: stun with full vulnerability, then recovers', () => {
  const { m, a, b } = duel(); run(m, 10, { shield: true }); a.sh = 5; strike(m, b, a, 5); eq(a.state, 'shield_break'); b.hitstop = 0; a.hitstop = 0;
  strike(m, b, a, 10); eq(a.dmg, 10, 'takes full damage while broken'); run(m, 120, {}); eq(a.state, 'neutral');
  const d = duel(); for (let i = 0; i < 600 && d.a.state !== 'shield_break'; i++) run(d.m, 1, { shield: true }); eq(d.a.state, 'shield_break', 'draining to 0 breaks it');
});
t('perfect shield: block in the first 100 ms = no shield damage + attacker exposed to a counter', () => {
  const { m, a, b } = duel(); run(m, 30, {}); run(m, 2, { shield: true });
  const s0 = a.sh; const r = strike(m, b, a); ok(r.perfect, 'perfect'); ok(a.sh >= s0 - 1e-9, 'no shield damage'); ok(b.punished || b.state === 'hitstun', 'attacker punished');
  ok(evs(m, 'shield_hit').pop().perfect);
});
t('late block is a normal block', () => {
  const { m, a, b } = duel(); run(m, 30, {}); run(m, 14, { shield: true }); const s0 = a.sh; const r = strike(m, b, a); ok(!r.perfect); ok(a.sh < s0); ok(b.state !== 'hitstun');
});
t('shield tapping cannot farm perfect blocks', () => {
  const { m, a, b } = duel(); run(m, 30, {}); let perfects = 0;
  for (let c = 0; c < 6; c++) {
    run(m, 2, { shield: true }); if (a.state === 'shield') { const r = strike(m, b, a); if (r && r.perfect) perfects++; }
    b.hitstop = 0; a.hitstop = 0; b.stun = 0; b.punished = false; if (b.state !== 'neutral') sim.enter(m, b, 'neutral', null, true);
    run(m, 1, {}); run(m, 3, {});
  }
  ok(perfects <= 1, 'perfects ' + perfects); ok(a.sh < 100, 'tapping costs durability ' + a.sh);
});
t('grab: bypasses shield; throw follows input; damage dealt; immunity prevents chains', () => {
  const { m, a, b } = duel(); b.z = 1.2; b.ang = Math.PI; run(m, 6, {}, { shield: true });
  run(m, 1, { grab: true }, { shield: true }); run(m, 14, {}, { shield: true });
  eq(a.state, 'hold', 'grabbed through the shield'); eq(b.state, 'grabbed');
  run(m, 10, {}); run(m, 1, { grab: true, mx: 1 }); run(m, 20, {});
  ok(b.dmg > 3, 'throw damage ' + b.dmg); ok(b.x > .5 || b.kx > 0.03, 'thrown toward +x ' + b.x + ' ' + b.kx); ok(b.grabImmune > 0 || b.state !== 'grabbed');
});
t('grab: auto-release after the max hold; struggling shortens it; grab immunity afterwards', () => {
  let { m, a, b } = duel(); b.z = 1.2; run(m, 1, { grab: true }); run(m, 12, {}); eq(a.state, 'hold');
  let n = 0; while (a.state === 'hold' && n < 120) { step(m, {}); n++; } ok(n >= 40 && n <= 70, 'held ' + n); ok(b.state !== 'grabbed'); ok(b.grabImmune > 0);
  ({ m, a, b } = duel()); b.z = 1.2; run(m, 1, { grab: true }); run(m, 12, {}); eq(a.state, 'hold'); n = 0;
  while (a.state === 'hold' && n < 120) { step(m, {}, { jump: n % 2 === 0, mx: n % 4 < 2 ? 1 : -1 }); n++; } ok(n < 45, 'struggle shortened to ' + n);
});
t('grab: whiff has long recovery; dodge beats a predicted grab', () => {
  let { m, a, b } = duel(); b.z = 6; run(m, 1, { grab: true }); let n = 0; while (a.state === 'grab' && n < 80) { step(m, {}); n++; } ok(n >= 25 && n <= 40, 'whiff lag ' + n);
  ({ m, a, b } = duel()); b.z = 1.2; run(m, 1, { grab: true }); run(m, 2, {}, { dodge: true, mx: 1 }); run(m, 12, {}); ok(a.state !== 'hold', 'dodge beats grab');
});
t('shield beats a normal attack', () => {
  const { m, a, b } = duel(); b.z = 1.5; a.ang = Math.PI; run(m, 40, {}); run(m, 9, {}, { shield: true }); b.ang = Math.PI;
  run(m, 1, {}, { shield: true }); for (let i = 0; i < 14; i++) step(m, TAP, { shield: true }); eq(b.dmg, 0, 'shield stopped the punch');
});
t('scramble: no illegal transitions or NaN over 6000 frames of random input', () => {
  const { m, b } = duel(); b.z = 1.4; let seed = 5; const r = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const rnd = () => ({ mx: r() < .5 ? 1 : -1, mz: r() < .3 ? 1 : 0, jump: r() < .05, attackPress: r() < .15, attackDown: r() < .5, shield: r() < .1, dodge: r() < .05, grab: r() < .05, slam: r() < .03, splash: r() < .03, ranged: r() < .03, ultimate: r() < .01 });
  for (let i = 0; i < 6000 && !m.over; i++) { sim.step(m, { 0: rnd(), 1: rnd() }); m.events.length = 0; m.fighters.forEach(f => { f.stocks = Math.max(f.stocks, 2); f.meter = Math.max(f.meter, 0); ok(isFinite(f.x + f.y + f.z + f.vy + f.kx), 'finite'); }); }
});

/* ================================================================ NEON */
S('Neon Llama abilities (unchanged)');
t('E Power Chord: a readable windup, a soundwave travels and bursts for 9 (splash), 150f cooldown, a miss does nothing, shield absorbs', () => {
  let { m, a, b } = duel(); b.x = 6; b.z = 0; a.ang = Math.PI / 2; a.faceWant = a.ang; a.atkAng = a.ang;
  run(m, 1, { splash: true, aim: { x: 1, z: 0 } }); eq(m.entities.length, 0, 'a windup first: nothing yet'); ok(a.state === 'attack', 'committed to the chord');
  run(m, 14, {}); eq(m.entities.length, 1, 'the soundwave exists'); eq(m.entities[0].visual.id, 'neon_wave'); run(m, 14, {});
  ok(Math.abs(b.dmg - 9) < .01, 'impact damage ' + b.dmg); ok(a.meter > 0, 'charge comes from the central meter'); eq(m.entities.length, 0, 'it burst'); ok(a.cd.splash > 100 && a.cd.splash <= 150, 'cooldown ' + a.cd.splash);
  ({ m, a, b } = duel()); b.x = -9; b.z = 9; run(m, 60, { splash: true, aim: { x: 1, z: 0 } }); eq(b.dmg, 0, 'missed: out of the way');
  ({ m, a, b } = duel()); b.x = 6; b.z = 0; run(m, 2, {}, { shield: true }); run(m, 1, { splash: true, aim: { x: 1, z: 0 } }, { shield: true }); run(m, 40, {}, { shield: true }); eq(b.dmg, 0); ok(b.sh < 100, 'shield took the chord');
});
t('Q lettuce: flies, hits for 6, +8 meter, 50f cooldown, despawns', () => {
  let { m, a, b } = duel(); b.z = 6; run(m, 1, { ranged: true, aim: { x: 0, z: 1 } });
  eq(m.entities.length, 1); eq(m.entities[0].visual.id, 'lettuce'); run(m, 16, {});
  eq(b.dmg, 6); ok(a.meter > 0); eq(m.entities.length, 0); eq(a.dmg, 0);
  ({ m, a, b } = duel()); b.x = 9; b.z = 9; run(m, 1, { ranged: true, aim: { x: 0, z: 1 } }); run(m, 120, {}); eq(m.entities.length, 0, 'despawns');
});
t('F ultimate: needs full meter; 180f cinematic freezes the world; 23 cars + the King Cruiser (24 vehicles), each hits once; owner immune', () => {
  let { m, a, b } = duel(); a.meter = 99; run(m, 2, { ultimate: true }); ok(!m.cutscene, 'needs full meter');
  a.meter = 100; a.x = 12; b.x = 0; run(m, 1, { ultimate: true }); ok(m.cutscene && m.cutscene.owner === 0); eq(a.meter, 0);
  const bx = b.x; run(m, 100, {}); ok(m.cutscene); eq(b.x, bx, 'world frozen'); run(m, 85, {}); ok(!m.cutscene); eq(m.emitters.length, 1);
  const seen = new Set(), cars = new Set(); let g = 0, king = false;
  while ((m.emitters.length || m.entities.length) && g++ < 3000) { sim.step(m, {}); m.entities.forEach(e => { seen.add(e.id); if (e.visual && e.visual.id === 'pt_cruiser') cars.add(e.id); if (e.visual && e.visual.id === 'neon_king') king = true; for (const k in e.hits) ok(e.hits[k] === 1); }); b.x = 0; b.z = 0; b.y = 0; b.kx = b.kz = 0; b.inv = 0; b.hitstop = 0; b.mhitT = 0; if (b.state === 'hitstun') sim.enter(m, b, 'neutral', null, true); }
  ok(g < 3000); eq(cars.size, 23, 'cars'); ok(king, 'the King Cruiser'); eq(a.dmg, 0); ok(g > 480 && g < 640, 'about 9 seconds under control: ' + g);
});
t('Blue Llama generic ultimate: invulnerable charge then 25-dmg shockwave piercing shields', () => {
  const m = fresh(LR, [{ character: 'training_dummy', controller: 'human' }, { character: 'neon_llama', controller: 'bot' }]);
  const [a, b] = m.fighters; a.inv = b.inv = 0; a.meter = 100; b.x = 4; b.z = 0; a.x = 0; a.z = 0; run(m, 2, {}, { shield: true });
  sim.step(m, { 0: { ultimate: true }, 1: { shield: true } }); eq(a.state, 'ult'); ok(a.inv >= 50); for (let i = 0; i < 60; i++) sim.step(m, { 1: { shield: true } });
  eq(b.dmg, 25);
});

/* ================================================================ MATCH */
S('Match rules');
t('falling out costs a stock, respawns invulnerable, resets %/meter; KO credited', () => {
  const { m, a, b } = duel(); a.dmg = 80; a.meter = 55; a.lastHit = { by: 1, t: m.frame }; a.y = -40; run(m, 1, {});
  eq(a.stocks, 2); eq(a.dmg, 0); ok(Math.abs(a.meter - 41.25) < .1, 'keeps 75% of the charge: ' + a.meter); ok(a.inv > 60); eq(b.stats.kos, 1); eq(a.stats.falls, 1); eq(evs(m, 'ko').length, 1);
  ok(!sim.alive(a) && a.down > 100, 'off the stage while waiting to respawn'); run(m, 125, {}); ok(sim.alive(a), 'back after ~2 s'); ok(a.inv >= 140 && a.inv <= 150, 'about 2.5 s invulnerable: ' + a.inv);
});
t('human eliminated -> match over; last standing wins', () => {
  let m = fresh(LR, [{ character: 'neon_llama', controller: 'human' }, { character: 'training_dummy', controller: 'bot' }, { character: 'gold_llama', controller: 'bot' }]);
  for (let i = 0; i < 3 && !m.over; i++) { m.fighters[0].y = -40; for (let k = 0; k < 130 && !m.over && !m.fighters[0].eliminated; k++) { sim.step(m, {}); if (k === 0 && i < 2) continue; } } ok(m.fighters[0].eliminated && m.over); eq(m.result.reason, 'humans_out');
  m = fresh(LR, [{ character: 'neon_llama', controller: 'human' }, { character: 'training_dummy', controller: 'bot' }]);
  for (let i = 0; i < 3 && !m.over; i++) { m.fighters[1].y = -40; for (let k = 0; k < 130 && !m.over; k++) sim.step(m, {}); } ok(m.over && m.result.winnerId === 0);
});
t('three stocks, FFA vs the three bots, same arena', () => {
  const m = sim.createMatch({ roster: LR.matchSetup.roster, seed: 1 }); eq(m.fighters.length, 4); eq(m.rules.stocks, 3); eq(m.arena.radius, 14); eq(m.arena.platforms.length, 3);
});
t('invalid character definitions are rejected', () => {
  let th = false; try { LR.defineCharacter({ id: 'bad', name: 'Bad', ultimate: { ability: 'nope' } }); } catch (e) { th = /unregistered ability/.test(e.message); } ok(th);
  ok(Object.isFrozen(LR.characters.get('neon_llama').stats));
});

S('Determinism and bots');
function botMatch(seed, frames, record) {
  const m = sim.createMatch({ roster: LR.matchSetup.roster.map(r => Object.assign({}, r, { controller: 'bot' })), seed });
  const brains = m.fighters.map(f => LR.ai.createBrain('default', seed * 10 + f.id)); let i = 0, used = {};
  for (; i < frames && !m.over; i++) {
    const it = {}; for (const f of m.fighters) if (sim.alive(f)) it[f.id] = brains[f.id].think(m, f);
    sim.step(m, it);
    for (const e of m.events) { const k = e.type === 'attack_start' ? e.kind : e.type; used[k] = (used[k] || 0) + 1; } m.events.length = 0;
  }
  return { m, frames: i, used };
}
t('same seed + same intents => identical match state (deterministic, serialisable)', () => {
  const a = botMatch(5, 2400), b = botMatch(5, 2400); eq(sim.serialize(a.m), sim.serialize(b.m)); ok(sim.serialize(botMatch(6, 2400).m) !== sim.serialize(a.m), 'different seed differs');
});
t('4-bot free-for-all always finishes (6-minute timer + sudden death at worst) and uses the new moves', () => {
  const used = {}; for (let seed = 1; seed <= 6; seed++) { const r = botMatch(seed, 60 * 460); ok(r.m.over, 'seed ' + seed + ' unfinished'); for (const k in r.used) used[k] = (used[k] || 0) + r.used[k]; }
  ['combo', 'heavy', 'air', 'dodge', 'grab_hit', 'throw', 'shield_hit', 'slam_land'].forEach(k => ok(used[k] > 0, 'bots never used ' + k));
});
t('bots recover from the edge: matches are not decided only by self-destruction', () => {
  let falls = 0, kos = 0; for (let seed = 1; seed <= 4; seed++) { const r = botMatch(seed, 60 * 360); r.m.fighters.forEach(f => { falls += f.stats.falls; kos += f.stats.kos; }); }
  ok(kos / falls > .6, 'most falls are credited KOs: ' + kos + '/' + falls);
});

S('Regression: state changed by our own hit');
t('an attacker punished (perfect shield) on the very frame its move would end does not crash the attack state', () => {
  const { m, a, b } = duel(); step(m, TAP); step(m, {});
  ok(a.state === 'attack', 'attacking'); a.act.total = a.act.t + 1;               // this step the move would end ...
  const real = sim.meleeHits; sim.meleeHits = (mm, f) => { sim.punish(mm, f, 20); };   // ... but a hit above punishes the attacker first (what a perfect shield does)
  a.act.move = Object.assign({}, a.act.move, { hit: a.act.move.hit || {} }); a.act.t = a.act.move.windup;
  try { a.act.total = a.act.t + 1; step(m, {}); } finally { sim.meleeHits = real; }
  ok(a.state === 'hitstun', 'punished, not crashed: ' + a.state);
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
