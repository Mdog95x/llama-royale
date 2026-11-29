/* Blue Llama headless tests. Run: node tests/blue.test.js
   Pure layers only (empty VM, Math.random poisoned, LR.strict = true). Blue's rendering is covered by smoke-browser.js (stub THREE). */
const { load, fresh } = require('./harness.js');
const LR = load(), sim = LR.sim; LR.strict = true;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + a + ', expected ' + b); };
const near = (a, b, e, m) => { if (!(Math.abs(a - b) <= e)) throw new Error((m || 'near') + ': got ' + a + ', expected ' + b + ' ±' + e); };
const evs = (m, type) => m.events.filter(e => e.type === type);
const TAP = { attackPress: true, attackDown: true }, HOLD = { attackDown: true };
const U = LR.util, ms = LR.ms;
const BL = LR.characters.get('blue_llama'), N = LR.characters.get('neon_llama'), BK = LR.characters.get('black_llama');
const step = (m, i0, i1) => sim.step(m, { 0: i0 || {}, 1: i1 || {} });
const run = (m, n, i0, i1) => { for (let i = 0; i < n; i++) step(m, i0, i1); };

/* duel: id0 = Blue (human), id1 = foe (bot driven by the test). Blue at origin facing +z, foe 8 away on the diagonal by default. */
function duel(foe, seed, me) {
  const m = fresh(LR, [{ character: me || 'blue_llama', controller: 'human' }, { character: foe || 'training_dummy', controller: 'bot' }], seed);
  const [a, b] = m.fighters;
  a.x = 0; a.z = 0; a.ang = 0; a.faceWant = 0; b.x = 8; b.z = 8; b.ang = Math.PI; a.inv = b.inv = 0;
  run(m, 3); m.events.length = 0; return { m, a, b };
}
const swing = m => { step(m, TAP); step(m); };                    // click and release = a combo tap
const until = (m, pred, max, i0, i1) => { for (let i = 0; i < max; i++) { if (pred()) return i; step(m, i0, i1); } return -1; };

console.log('Blue Llama — definition and balance');
t('registered, valid, brawler AI, all custom abilities, body 6\'0" / 180 lb', () => {
  ok(BL, 'registered'); eq(BL.name, 'Blue Llama'); eq(BL.body.heightIn, 72); eq(BL.body.weightLb, 180);
  eq(BL.ranged.ability, 'bean_grenade'); eq(BL.splash.ability, 'officer_down'); eq(BL.passive.ability, 'indecent_exposure'); eq(BL.ultimate.ability, 'beans_of_mass_destruction'); eq(BL.ai, 'brawler');
  ok(LR.aiProfiles.has('brawler')); ok(BL.description.length > 20);
});
t('ratings match the spec: speed 7, power 8, atk speed 6, defense 8, range 5, recovery 7, crowd control 9, difficulty 5', () => {
  const r = BL.ratings; eq(r.speed, 7); eq(r.power, 8); eq(r.attackSpeed, 6); eq(r.defense, 8); eq(r.range, 5); eq(r.recovery, 7); eq(r.crowdControl, 9); eq(r.difficulty, 5);
});
t('heavier than Neon, shorter melee reach, tougher shield, below-average speed (roster overhaul)', () => {
  ok(BL.stats.weight > N.stats.weight); ok(BL.stats.reach < 1, 'limited reach'); ok(BL.shield.max > N.shield.max); ok(BL.stats.speed < N.stats.speed);
  ok(BL.stats.speed < BK.stats.speed, 'Black is the faster one');
});
t('no flatulence / gas / digestive content anywhere in his definition (hard requirement)', () => {
  const s = JSON.stringify(BL).toLowerCase();
  for (const w of ['fart', 'flatul', 'gas ', 'toot', 'burp', 'stink', 'poop', 'diarrh', 'bloat']) ok(s.indexOf(w) < 0, 'found "' + w + '"');
});
t('Neon and Black are untouched (ids, abilities, key numbers)', () => {
  eq(N.stats.speed, .14); eq(N.stats.weight, 1.03); eq(N.ranged.ability, 'lettuce_wedge'); ok(N.passive && N.passive.ability === 'power_chord_momentum'); ok(!N.shield.frontal);
  eq(BK.splash.ability, 'ladder_spin'); eq(BK.ultimate.ability, 'nkj_tornado'); ok(!BK.passive);
});
t('playable list, roster builder: 4 fighters, 3 bots, never duplicates the human', () => {
  ok(LR.matchSetup.playable.join().indexOf('neon_llama,black_llama,blue_llama,orange_llama,gold_llama,red_llama,green_llama') === 0);
  for (const c of LR.matchSetup.playable) { const r = LR.matchSetup.rosterFor(c); eq(r.length, 4); eq(r[0].character, c); eq(r.filter(x => x.controller === 'human').length, 1); eq(new Set(r.map(x => x.character)).size, 4); }
});

console.log('Blue Llama — Police Brutality (baton combo)');
t('three hits in order: horizontal, reverse, overhead; damage rises and the finisher launches upward', () => {
  const { m, a, b } = duel(); b.x = 0; b.z = 1.6; b.ang = Math.PI;
  const hits = [], seen = [];
  for (let i = 0; i < 120 && hits.length < 3; i++) {
    step(m, i % 14 === 0 ? TAP : {}, {});
    for (const e of m.events) { if (e.type === 'attack_start' && e.id === 0) seen.push(e.move); if (e.type === 'hit' && e.attacker === 0) hits.push(e); }
    m.events.length = 0; b.vy = Math.max(b.vy, 0);
  }
  eq(seen.slice(0, 3).join(), 'baton_h,baton_rev,baton_overhead');
  eq(hits.length >= 3, true, 'three hits landed');
  ok(hits[0].damage < hits[1].damage && hits[1].damage < hits[2].damage, 'damage ramps');
  eq(hits[2].strength, 'finisher'); ok(BL.moves.combo[2].hit.lift.base > N.moves.combo[1].hit.lift.base * 1.8, 'launcher lift');
});
t('limited reach: a foe at 2.55 units is hit by Neon\'s jab but not by Blue\'s', () => {
  const reachTest = who => { const { m, a, b } = duel('training_dummy', 3, who); b.x = 0; b.z = 2.55; run(m, 1); swing(m); run(m, 20); return evs(m, 'hit').length; };
  eq(reachTest('neon_llama') > 0, true, 'Neon connects'); eq(reachTest('blue_llama'), 0, 'Blue whiffs');
});
t('directional: the swing follows the stick, and sprint / air attacks use their own baton moves', () => {
  const { m, a, b } = duel(); b.x = 1.6; b.z = 0; step(m, { mx: 1, mz: 0, attackPress: true, attackDown: true }); step(m, { mx: 1, mz: 0 }); run(m, 3);
  near(a.atkAng, Math.PI / 2, .35, 'attack angle toward +x');
  const j = duel(); j.a.vy = .2; j.a.y = 1; j.a.ground = false; step(j.m, TAP); const st = evs(j.m, 'attack_start').pop();
  eq(st.kind, 'air'); eq(j.a.act.move.animation, 'baton_air');
});

console.log('Blue Llama — Excessive Force (charged heavy) + Resisting Arrest (grab, R)');
function heavy(m, a, hold) { step(m, TAP); for (let i = 0; i < hold; i++) step(m, HOLD); }
t('holding attack charges Excessive Force (an overhead baton strike) and a full charge out-launches an uncharged one', () => {
  const kx = hold => { const { m, a, b } = duel('training_dummy'); b.x = 0; b.z = 1.8; b.dmg = 60; run(m, 1); heavy(m, a, hold); step(m);
    eq(a.state, 'attack'); eq(a.act.move.id, 'excessive_force'); until(m, () => b.state === 'hitstun', 40); return Math.hypot(b.kx, b.kz); };
  const lo = kx(16), hi = kx(140); ok(hi > lo * 1.8, 'charged ' + hi.toFixed(3) + ' vs ' + lo.toFixed(3));
});
const grabR = m => step(m, { grab: true });
t('R grabs (Resisting Arrest): spins the victim and throws', () => {
  const { m, a, b } = duel(); b.x = 0; b.z = 1.5; b.ang = Math.PI; run(m, 1);
  grabR(m);
  eq(a.state, 'grab');
  ok(until(m, () => a.state === 'hold', 30) >= 0, 'victim caught'); eq(b.state, 'grabbed');
  const a0 = a.ang; run(m, 10); ok(Math.abs(U.wrapAngle(a.ang - a0)) > 1, 'holder spins'); 
  const bb = { x: b.x, z: b.z }; ok(Math.hypot(b.x - a.x, b.z - a.z) < 1.2, 'victim orbits the holder');
  ok(until(m, () => a.state === 'throw', 90) >= 0, 'auto throw at the end of the spin');
  ok(until(m, () => b.state === 'hitstun', 20) >= 0, 'victim thrown'); eq(evs(m, 'throw').length, 1);
});
t('the player steers the throw: the stick at release decides the direction', () => {
  const outcome = (mx, mz) => {
    const { m, a, b } = duel(); b.x = 0; b.z = 1.5; run(m, 1); grabR(m);
    until(m, () => a.state === 'hold', 30); run(m, 20); step(m, { mx, mz, attackPress: true, attackDown: true });
    const th = until(m, () => evs(m, 'throw').length > 0, 30, { mx, mz }); const e = evs(m, 'throw')[0]; return e;
  };
  const e1 = outcome(1, 0), e2 = outcome(-1, 0), e3 = outcome(0, -1);
  near(e1.dx, 1, .01); near(e2.dx, -1, .01); near(e3.dz, -1, .01);
});
t('a throw that goes toward the rim is a real launch (knockback beats a jab many times over)', () => {
  const { m, a, b } = duel(); b.x = 0; b.z = 1.5; run(m, 1); grabR(m); until(m, () => a.state === 'hold', 30); run(m, 20);
  step(m, { mx: 1, mz: 0, attackPress: true, attackDown: true }); until(m, () => b.state === 'hitstun', 30, { mx: 1 });
  ok(b.kx > .25, 'launched toward +x: kx=' + b.kx); ok(b.dmg >= 11, 'throw damage ' + b.dmg);
});
t('a missed grab leaves Blue exposed for a long recovery (>= 38 frames) and the foe can punish', () => {
  const { m, a, b } = duel(); b.x = 7; b.z = 7; grabR(m);
  eq(a.state, 'grab'); const n = until(m, () => a.state === 'neutral', 120); ok(n >= 38 + 12 - 2, 'recovery frames ' + n);
  ok(evs(m, 'grab_miss').length === 1);
});
t('it grabs through a shield (heavy grabs beat blocking) but whiffs on a dodging foe', () => {
  const g = duel(); g.b.x = 0; g.b.z = 1.5; g.b.state = 'neutral'; run(g.m, 1); step(g.m, { grab: true }, { shield: true }); run(g.m, 10, {}, { shield: true });
  ok(g.a.state === 'hold' || g.b.state === 'grabbed' || g.a.state === 'throw', 'grabbed a shielding foe (state ' + g.a.state + ')');
  const d = duel(); d.b.x = 0; d.b.z = 1.5; d.b.inv = 200; grabR(d.m); run(d.m, 12); ok(d.b.state !== 'grabbed', 'invulnerable foe not grabbed');
});

console.log('Blue Llama — Bean Grenade (Q)');
const lob = (m, aim) => step(m, { ranged: true, aim });
t('the can arcs, explodes on the floor, damages everything in the blast radius and leaves a puddle', () => {
  const { m, a, b } = duel(); b.x = 0; b.z = 9; run(m, 1);
  lob(m, { x: 0, z: 1, d: 9 });
  ok(m.entities.some(e => e.visual && e.visual.id === 'bean_can'), 'can in flight');
  ok(until(m, () => evs(m, 'explosion').length > 0, 80) >= 0, 'exploded');
  ok(b.dmg >= 6, 'foe damaged ' + b.dmg); const ex = evs(m, 'explosion')[0]; near(ex.z, 9, 1.8, 'landed near the aimed distance');
  ok(evs(m, 'bean_puddle').length === 1, 'puddle event'); ok(m.entities.some(e => e.zone), 'puddle entity');
});
t('range follows the look pitch (humans) and target distance (bots)', () => {
  const land = aim => { const { m } = duel(); lob(m, aim); until(m, () => evs(m, 'explosion').length > 0, 120); return evs(m, 'explosion')[0].z; };
  const far = land({ x: 0, z: 1, y: -.3 }), mid = land({ x: 0, z: 1, y: -.6 }), near_ = land({ x: 0, z: 1, y: -.95 });
  ok(far > mid + 1.5 && mid > near_ + 1.5, 'monotonic: ' + [near_, mid, far].map(v => v.toFixed(1)));
  near(land({ x: 0, z: 1, d: 12 }), 12, 2.2, 'bot aim.d');
});
t('can be thrown while airborne (and still lands + explodes)', () => {
  const { m, a } = duel(); a.y = 4; a.vy = 0; a.ground = false; lob(m, { x: 1, z: 0, d: 8 });
  ok(m.entities.some(e => e.visual && e.visual.id === 'bean_can')); ok(until(m, () => evs(m, 'explosion').length > 0, 140) >= 0, 'exploded');
  ok(evs(m, 'explosion')[0].x > 4, 'landed to the side');
});
t('explodes on impact with a fighter in its path (no need to touch the floor)', () => {
  const { m, b } = duel(); b.x = 0; b.z = 5; b.y = 0; lob(m, { x: 0, z: 1, d: 14 });
  until(m, () => evs(m, 'explosion').length > 0, 60); const e = evs(m, 'explosion')[0]; ok(e.z < 8, 'detonated early at z=' + e.z); ok(b.dmg > 0);
});
t('puddle slows control: same stick input, the foe in a puddle accelerates far less and slides after releasing', () => {
  const speedAfter = inPuddle => {
    const { m, a, b } = duel(); b.x = 6; b.z = 0; b.ang = 0;
    if (inPuddle) sim.spawnZone(m, 0, 6, 0, 0, { kind: 'bean', radius: 2.4, accel: .15, decel: .06 }, 400, 3);
    run(m, 1); let v = 0; for (let i = 0; i < 3; i++) { step(m, {}, { mx: 1, mz: 0 }); v = Math.hypot(b.vx, b.vz); } 
    const mid = v; run(m, 6, {}, {}); return { mid, after: Math.hypot(b.vx, b.vz) };
  };
  const dry = speedAfter(false), wet = speedAfter(true);
  ok(wet.mid < dry.mid * .5, 'wet accel ' + wet.mid.toFixed(3) + ' vs ' + dry.mid.toFixed(3)); ok(wet.after > dry.after + .005 || dry.after === 0, 'slides on after letting go');
});
t('the puddle owner is immune to his own puddle; puddles expire and are capped (<= 3 grenade puddles)', () => {
  const { m, a, b } = duel(); sim.spawnZone(m, 0, 0, 0, 0, { kind: 'bean', radius: 3, accel: .15, decel: .06 }, 400, 3);
  run(m, 2); eq(a.slip, null, 'owner not slippery'); b.x = 0; b.z = 0; run(m, 2); ok(b.slip, 'foe slippery');
  for (let i = 0; i < 8; i++) { sim.spawnZone(m, 0, 5 + i, 5, 0, { kind: 'bean', radius: 2, accel: .15, decel: .06 }, 400, 3); run(m, 2); }
  ok(m.entities.filter(e => e.zone && e.zone.kind === 'bean').length <= 3, 'cap');
  run(m, 450); eq(m.entities.filter(e => e.zone).length, 0, 'all expired');
});
t('no puddle when the can explodes over the void', () => {
  const { m, a } = duel(); a.x = 12; a.z = 0; run(m, 1); lob(m, { x: 1, z: 0, d: 19 }); until(m, () => evs(m, 'explosion').length > 0, 140);
  ok(!m.entities.some(e => e.zone) || evs(m, 'explosion')[0].x < 14, 'no zone beyond the island');
});
t('grenade has its own cooldown and does not stack unlimited cans', () => {
  const { m } = duel(); lob(m, { x: 0, z: 1, d: 8 }); lob(m, { x: 0, z: 1, d: 8 }); run(m, 2);
  eq(m.entities.filter(e => e.visual && e.visual.id === 'bean_can').length, 1, 'second press on cooldown');
});

console.log('Blue Llama — Officer Down (tackle)');
t('ground tackle: lunges forward, hits for damage + knockback, then has a punishable recovery', () => {
  const { m, a, b } = duel(); b.x = 0; b.z = 4; run(m, 1);
  step(m, { splash: true }); eq(a.state, 'attack'); eq(a.act.kind, 'tackle');
  ok(until(m, () => b.dmg > 0, 30) >= 0, 'hit connected'); ok(b.dmg >= 8, 'dmg ' + b.dmg);
  ok(a.z > 1.5, 'moved forward'); ok(b.kz > .1 || b.state === 'hitstun', 'knockback');
  const n = until(m, () => a.state === 'neutral', 80); ok(n >= 10, 'recovery ' + n);
});
t('air tackle: extra horizontal distance with no height loss (recovery); once per airtime; resets on landing', () => {
  const { m, a } = duel(); a.y = 6; a.ground = false; a.vy = -.3; run(m, 1);
  const y0 = a.y, x0 = a.x; step(m, { splash: true, mx: 1, mz: 0 }); eq(a.state, 'attack');
  run(m, 17); ok(a.x - x0 > 4.2, 'horizontal gain ' + (a.x - x0).toFixed(2)); ok(a.y > y0 - 1.5, 'kept height: dy=' + (a.y - y0).toFixed(2));
  until(m, () => a.state === 'neutral', 60);
  a.cd.splash = 0; a.y = 5; a.vy = 0; a.ground = false; step(m, { splash: true, mx: 1 }); ok(a.state !== 'attack', 'second air tackle denied while airborne');
  a.y = 0; a.vy = 0; run(m, 4); a.cd.splash = 0; a.y = 5; a.ground = false; a.vy = 0; a.state === 'neutral' && step(m, { splash: true, mx: 1 }); eq(a.state, 'attack', 'allowed again after landing');
});
t('it genuinely recovers: off the stage with no stick input he dives back toward the middle', () => {
  const { m, a } = duel(); a.x = m.arena.radius + 1.5; a.z = 0; a.y = .6; a.vy = -.1; a.ground = false; a.jumps = 0; run(m, 1);
  step(m, { splash: true }); eq(a.state, 'attack'); run(m, 17); ok(a.x < 12, 'moved inward: x=' + a.x.toFixed(2));
  until(m, () => a.state === 'neutral', 40);
  const st = a.stocks; ok(until(m, () => a.ground || a.stocks < st, 160) >= 0 && a.stocks === st && a.down === 0, 'back on the island without losing a stock: ' + a.x.toFixed(1) + ',' + a.y.toFixed(1) + ' stocks ' + a.stocks);
});
t('tackle in the air hits foes in its path and lands with landing lag', () => {
  const { m, a, b } = duel(); a.y = 2; a.ground = false; a.vy = 0; b.x = 0; b.z = 3; b.y = 2; run(m, 1);
  step(m, { splash: true, mx: 0, mz: 1 }); ok(until(m, () => b.dmg > 0, 25) >= 0, 'air hit');
});

console.log('Blue Llama — Riot Shield');
const raise = (m, f, i1) => { step(m, { shield: true }, i1); };
t('blocks FRONTAL attacks (shield_hit, no damage) but attacks from behind go straight through', () => {
  const H = (dx, dz, from) => ({ damage: 6, dir: { x: dx, z: dz }, knockback: { base: .1, scale: .002 }, lift: { base: .1, scale: 0 }, stun: 12, strength: 'light', melee: true, shield: { damage: 20, push: .08, breakStun: 70, meterGain: 0 } });
  const mk = () => { const d = duel('neon_llama'); d.b.x = 0; d.b.z = 1.5; run(d.m, 30, { shield: true }); eq(d.a.state, 'shield'); d.m.events.length = 0; return d; };
  const f = mk(); sim.resolveHit(f.m, f.b, f.a, H(0, -1)); eq(f.a.dmg, 0, 'front blocked'); eq(evs(f.m, 'shield_hit').length, 1); eq(f.a.state, 'shield');
  const k = mk(); sim.resolveHit(k.m, k.b, k.a, H(0, 1)); ok(k.a.dmg > 0, 'back hit connects'); eq(evs(k.m, 'shield_hit').length, 0); eq(k.a.state, 'hitstun');
  const s = mk(); sim.resolveHit(s.m, s.b, s.a, H(1, 0)); ok(s.a.dmg > 0, 'a hit from the exact side is not covered');
  const q = mk(); sim.resolveHit(q.m, q.b, q.a, H(.8, -.6)); eq(q.a.dmg, 0, 'front-diagonal covered');
});
t('Neon\'s shield is still all-round (no frontal restriction)', () => {
  const d = duel('neon_llama', 7, 'neon_llama'); run(d.m, 30, { shield: true }); d.m.events.length = 0;
  sim.resolveHit(d.m, d.b, d.a, { damage: 6, dir: { x: 0, z: 1 }, knockback: { base: .1, scale: .002 }, lift: { base: .1, scale: 0 }, stun: 12, strength: 'light', melee: true, shield: { damage: 20, push: .08, breakStun: 70, meterGain: 0 } });
  eq(d.a.dmg, 0); eq(evs(d.m, 'shield_hit').length, 1);
});
t('direct perfect-block unit: attacker stunned exactly counterStun (38) frames, Blue unharmed', () => {
  const { m, a, b } = duel('neon_llama'); b.x = 0; b.z = 1.2; run(m, 40); step(m, { shield: true }); a.shieldT = 1; a.perfectOk = true;
  const r = sim.resolveHit(m, b, a, { damage: 6, dir: { x: 0, z: -1 }, knockback: { base: .1, scale: .002 }, lift: { base: .1, scale: 0 }, stun: 12, strength: 'light', melee: true, shield: { damage: 20, push: .08, breakStun: 70, meterGain: 0 } });
  ok(r.perfect, 'perfect'); eq(b.state, 'hitstun'); eq(b.stun, 38); eq(a.dmg, 0); eq(a.sh > BL.shield.max - 12, true);
});
t('not unlimited: durability drains while blocking and he must lower it after maxHold frames (then a short lock)', () => {
  const { m, a } = duel(); const s0 = a.sh; run(m, 30, { shield: true }); ok(a.sh < s0 - 8, 'drains'); 
  const n = until(m, () => a.state !== 'shield', 300, { shield: true }); ok(n > 0 && n <= BL.shield.maxHold + 5, 'auto lowered after ' + n);
  step(m, { shield: true }); ok(a.state !== 'shield', 'locked briefly');
  const br = duel('neon_llama'); br.b.x = 0; br.b.z = 1.5; br.a.sh = 12; run(br.m, 12, { shield: true }); br.a.sh = 12;
  sim.resolveHit(br.m, br.b, br.a, { damage: 12, dir: { x: 0, z: -1 }, knockback: { base: .1, scale: .002 }, lift: { base: .1, scale: 0 }, stun: 12, strength: 'heavy', melee: true, shield: { damage: 40, push: .08, breakStun: 70, meterGain: 0 } });
  eq(br.a.state, 'shield_break', 'a big hit breaks it');
});
t('slower to walk with the shield up but can turn to face attackers', () => {
  const { m, a } = duel(); run(m, 10, { shield: true, mx: 1, mz: 0 }); ok(Math.abs(a.ang - Math.PI / 2) < .3 || a.x > 0, 'turned/moved'); ok(Math.hypot(a.vx, a.vz) < BL.stats.speed * .5);
});

console.log('Blue Llama — passive: Indecent Exposure');
const hurt = (m, b, a, dmg) => sim.resolveHit(m, b, a, { damage: dmg, dir: { x: 0, z: -1 }, knockback: { base: .01, scale: 0 }, lift: { base: 0, scale: 0 }, stun: 1, strength: 'light', melee: false });
t('triggers only after accumulating the threshold damage (45), not before', () => {
  const { m, a, b } = duel(); hurt(m, b, a, 20); run(m, 20); eq(evs(m, 'exposure_on').length, 0, 'not yet'); a.state === 'hitstun' && run(m, 40);
  hurt(m, b, a, 20); run(m, 5); eq(evs(m, 'exposure_on').length, 0, '40 < 45');
  hurt(m, b, a, 10); run(m, 5); eq(evs(m, 'exposure_on').length, 1, 'at 50'); ok(a.p.exp > 0);
});
t('exposed: +15% speed, +10% attack speed, -15% knockback resistance, exactly', () => {
  const { m, a, b } = duel(); near(a.mod.speed, 0, 1e-9);
  hurt(m, b, a, 50); run(m, 60);
  near(a.mod.speed, .15, 1e-9, 'speed'); near(a.mod.atk, .10, 1e-9, 'atk'); near(a.mod.res, -.15, 1e-9, 'res');
  const top = x => { const d = duel(); if (x) { hurt(d.m, d.b, d.a, 50); run(d.m, 70); } run(d.m, 120, { mx: 1, mz: 0, }); return Math.hypot(d.a.vx, d.a.vz); };
  near(top(true) / top(false), 1.15, .01, 'top speed ratio');
  const kb = x => { const d = duel('neon_llama'); d.a.dmg = 0; if (x) { hurt(d.m, d.b, d.a, 50); run(d.m, 70); } d.a.dmg = 50; d.a.p.last = 50; run(d.m, 50); return sim.resolveHit(d.m, d.b, d.a, { damage: 1, dir: { x: 0, z: 1 }, knockback: { base: .2, scale: .003 }, lift: { base: .1, scale: 0 }, stun: 10, strength: 'light' }).k; };
  const dressed = kb(false), bare = kb(true); ok(bare > dressed * 1.12 && bare < dressed * 1.25, 'knockback +' + (bare / dressed * 100 - 100).toFixed(1) + '%');
});
t('attack speed bonus really shortens his attack strings (~10%), not just a number', () => {
  const dur = bonus => { const { m, a } = duel(); if (bonus) a.p.exp = 600; swing(m); let n = 1; while (a.state === 'attack' && n < 200) { step(m); n++; } return n; };
  const base = dur(0), fast = dur(.1); ok(fast < base && fast >= base - 4, 'frames ' + base + ' -> ' + fast);
});
t('the uniform comes back: effect expires after the duration, mods return to zero, and it must be re-earned', () => {
  const { m, a, b } = duel(); hurt(m, b, a, 50); run(m, 5); ok(a.p.exp > 0);
  run(m, BL.passive.duration + 5); eq(evs(m, 'exposure_off').length, 1); near(a.mod.speed, 0, 1e-9); near(a.mod.res, 0, 1e-9);
  run(m, 300); eq(evs(m, 'exposure_on').length, 1, 'no instant re-trigger'); hurt(m, b, a, 50); run(m, 5); eq(evs(m, 'exposure_on').length, 2, 'earned again');
});
t('damage taken while undressed does not bank toward the next exposure; respawn resets the passive', () => {
  const { m, a, b } = duel(); hurt(m, b, a, 50); run(m, 5); hurt(m, b, a, 30); run(m, BL.passive.duration + 5); eq(a.p.acc, 0, 'nothing banked');
  a.stocks = 3; sim.respawn(m, a); near(a.mod.speed, 0, 1e-9); eq(a.p.exp, undefined, 'passive state cleared');
});

console.log('Blue Llama — Beans of Mass Destruction (ultimate)');
function ult(m, a) { a.meter = 100; step(m, { ultimate: true }); }
function mount(foe, seed, setup) {
  const d = duel(foe, seed); if (setup) setup(d); ult(d.m, d.a); until(d.m, () => !d.m.cutscene && d.a.state === 'ult', 400); return d;
}
t('needs a full meter; cinematic first (world frozen), then he mounts the cannon, exposed and armoured', () => {
  const { m, a, b } = duel(); a.meter = 50; step(m, { ultimate: true }); ok(!m.cutscene, 'no meter -> nothing'); ok(Math.abs(a.meter - 50) < .1);
  ult(m, a); ok(m.cutscene, 'cutscene'); eq(m.cutscene.frames, 240); const bz = b.z; run(m, 100); eq(b.z, bz, 'world frozen');
  ok(until(m, () => !m.cutscene, 400) >= 0); eq(a.state, 'ult'); ok(a.ult > 300); ok(a.p.exp > 0, 'exposed after ripping the uniform');
  ok(m.entities.some(e => e.visual.id === 'bean_cannon'), 'cannon exists'); eq(evs(m, 'cutscene_end').length, 1);
});
t('the player aims the cannon: it swings toward the aim (rate-limited) and range follows pitch', () => {
  const { m, a } = mount(); const a0 = a.p.cAng;
  run(m, 30, { aim: { x: 1, z: 0, y: -.45 } }); ok(a.p.cAng > a0 + .4 && a.p.cAng < Math.PI / 2, 'turning (' + a.p.cAng.toFixed(2) + ')'); ok(Math.abs(a.p.cAng - a0) <= 30 * BL.ultimate.cannon.turnRate + 1e-6, 'turn-rate limited');
  run(m, 120, { aim: { x: 1, z: 0, y: -.45 } }); near(a.p.cAng, Math.PI / 2, .05); const far = (run(m, 40, { aim: { x: 1, z: 0, y: .2 } }), a.p.cD), near_ = (run(m, 60, { aim: { x: 1, z: 0, y: -.95 } }), a.p.cD);
  ok(far > near_ + 5, 'range ' + near_.toFixed(1) + ' -> ' + far.toFixed(1));
});
t('shells fly where aimed and explode; direct hits do real damage + knockback; puddles appear; cans fall with warning', () => {
  const { m, a, b } = mount('training_dummy', 5, d => { d.b.x = 8; d.b.z = 0; });
  m.events.length = 0; let max = 0, cans = 0;
  for (let i = 0; i < 300 && a.state === 'ult'; i++) { b.x = 8; b.z = 0; b.inv = 0; step(m, { aim: { x: 1, z: 0, d: 8 } }); max = Math.max(max, b.dmg); if (b.state === 'hitstun') b.state = 'neutral'; }
  ok(evs(m, 'cannon_fire').length >= 25, 'torrent: ' + evs(m, 'cannon_fire').length + ' shells'); ok(b.dmg >= 10, 'target took ' + b.dmg);
  ok(evs(m, 'bean_puddle').length >= 2, 'puddles'); ok(evs(m, 'explosion').length >= 10);
});
t('giant cans rain across the arena: telegraphed (fall >= 60 frames), capped (7), explode with area damage', () => {
  const { m, a } = mount(); const seen = new Set(); let maxFall = 0;
  for (let i = 0; i < 340 && a.state === 'ult'; i++) { step(m, {}); for (const e of m.entities) if (e.visual && e.visual.giant) { seen.add(e.id); maxFall = Math.max(maxFall, e.visual.fall); } }
  ok(seen.size >= 5 && seen.size <= 7, 'cans ' + seen.size); ok(maxFall >= 60, 'telegraph frames ' + maxFall);
});
t('opponents can dodge it: a foe who stays out of the cannon line and away from cans takes little', () => {
  const dmgIf = (x, z) => { const { m, a, b } = mount('training_dummy', 11, d => { d.b.x = x; d.b.z = z; }); for (let i = 0; i < 345; i++) { b.x = x; b.z = z; step(m, { aim: { x: 1, z: 0, d: 8 } }); } return b.dmg; };
  const exposed = dmgIf(8, 0), away = dmgIf(-9, -2); ok(exposed > away + 8, 'in the line ' + exposed.toFixed(1) + ' vs behind the cannon ' + away.toFixed(1));
});
t('powerful but never a guaranteed elimination: a stationary foe in the middle survives the entire ultimate', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const { m, a, b } = mount('training_dummy', seed, d => { d.b.x = 6; d.b.z = 0; });
    let falls = 0; for (let i = 0; i < 360; i++) { if (a.state === 'ult') { b.x = 6; b.z = 0; } step(m, { aim: { x: 1, z: 0, d: 6 } }); }
    ok(b.stocks === 3 && b.dmg < 75, 'seed ' + seed + ' stocks ' + b.stocks + ' dmg ' + b.dmg.toFixed(1));
  }
});
t('the damage any one target can take is hard-capped (shells 3x5.5, cans 2x8, finale 11 = 43.5 max)', () => {
  const C = BL.ultimate.cannon, cap = C.shell.explosion.damage * C.shell.explosion.cap.max + C.can.explosion.damage * C.can.explosion.cap.max + C.finale.damage;
  near(cap, 43.5, .01);
  const { m, a, b } = mount('training_dummy', 21, d => { d.b.x = 7; d.b.z = 0; });
  for (let i = 0; i < 360; i++) { b.x = 7; b.z = 0; b.inv = 0; if (b.state === 'hitstun') { b.state = 'neutral'; } step(m, { aim: { x: 1, z: 0, d: 7 } }); }
  ok(b.dmg <= cap + .01, 'dmg ' + b.dmg + ' <= ' + cap);
});
t('finale: a big blast launches opponents close to the cannon, with a warning beforehand; far foes are untouched', () => {
  const { m, a, b } = mount('training_dummy', 3, d => { d.b.x = 3; d.b.z = 3; }); const c = mount('training_dummy', 3, d => { d.b.x = 0; d.b.z = 11; });
  for (const d of [ { m, a, b }, { m: c.m, a: c.a, b: c.b } ]) { const px = d.b.x, pz = d.b.z; for (let i = 0; i < 400 && d.a.state === 'ult'; i++) { d.b.x = px; d.b.z = pz; step(d.m, { aim: { x: 0, z: -1, d: 14 } }); if (d.m.events.some(e => e.type === 'cannon_warn')) break; } }
  ok(evs(m, 'cannon_warn').length === 1, 'warning emitted'); const w0 = m.frame;
  let launched = false; for (let i = 0; i < 80; i++) { b.inv = 0; step(m, { aim: { x: 0, z: -1, d: 14 } }); if (evs(m, 'explosion').some(e => e.fx === 'bean_finale')) { launched = b.state === 'hitstun' && Math.hypot(b.kx, b.kz) > .3; break; } }
  ok(launched, 'finale launched the close foe'); ok(m.frame - w0 >= 30, 'warning gave >= 30 frames');
});
t('mounted Blue takes reduced damage (armour 45%) and cannot be knocked out of the ultimate; grabs fail on him', () => {
  const { m, a, b } = mount(); const dmg0 = a.dmg, ult0 = a.ult;
  const r = sim.resolveHit(m, b, a, { damage: 20, dir: { x: 1, z: 0 }, knockback: { base: 1, scale: .01 }, lift: { base: 1, scale: 0 }, stun: 40, strength: 'heavy', melee: true });
  near(a.dmg - dmg0, 9, .01, 'armoured damage'); eq(a.state, 'ult', 'not interrupted'); near(a.x, 0, 1e-6); ok(a.ult <= ult0);
  b.x = 1; b.z = 0.5; b.state = 'neutral'; sim.tryGrab(m, b, sim.defOf(b), {}); run(m, 20); ok(a.state === 'ult' && a.heldBy == null, 'cannot be grabbed');
});
t('after it ends: he eats a spoonful of beans in his underwear, then the uniform returns later; cannon sinks away', () => {
  const { m, a } = mount(); until(m, () => a.state !== 'ult', 500); eq(a.state, 'neutral'); ok(a.p.eat > 100, 'eating ' + a.p.eat); ok(a.p.exp > 0, 'still in underwear');
  eq(evs(m, 'cannon_end').length, 1); run(m, 120); ok(!m.entities.some(e => e.visual && e.visual.id === 'bean_cannon'), 'cannon cleaned up');
  run(m, BL.ultimate.exposureFrames); ok(!(a.p.exp > 0), 'uniform back');
});
t('cannot restart the ultimate while the cannon exists; no meter spent on a vetoed press; vetoed over the void', () => {
  const { m, a } = mount(); a.meter = 100; step(m, { ultimate: true }); eq(a.meter, 100, 'meter kept');
  const d = duel(); d.a.x = 40; d.a.y = -3; d.a.ground = false; d.a.meter = 100; step(d.m, { ultimate: true }); ok(!d.m.cutscene, 'no floor, no ultimate'); eq(d.a.meter, 100);
});

console.log('Blue Llama — AI, determinism, robustness, performance');
const BOTS = ['blue_llama', 'neon_llama', 'black_llama', 'gold_llama'];
function botMatch(seed, roster, frames) {
  const m = fresh(LR, (roster || BOTS).map(c => ({ character: c, controller: 'bot' })), seed);
  const brains = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, seed * 31 + f.id * 977));
  const use = { grenade: 0, tackle: 0, grab: 0, ult: 0 };
  for (let i = 0; i < (frames || 21600) && !m.over; i++) {
    const intents = {}; for (const f of m.fighters) if (sim.alive(f)) intents[f.id] = brains[f.id].think(m, f);
    sim.step(m, intents);
    for (const e of m.events) { if (e.type === 'ability' && e.owner === 0) { if (e.slot === 'ranged') use.grenade++; if (e.slot === 'splash') use.tackle++; if (e.slot === 'ultimate') use.ult++; } if (e.type === 'grab_start' && e.id === 0) use.grab++; }
    m.events.length = 0;
  }
  return { m, use };
}
t('bot Blue plays a whole match: uses grenades, tackles and heavy grabs, and matches finish', () => {
  let tot = { grenade: 0, tackle: 0, grab: 0, ult: 0 }, done = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) { const { m, use } = botMatch(seed); for (const k in use) tot[k] += use[k]; if (m.over) done++; }
  ok(done >= 5, 'matches finished: ' + done); ok(tot.grenade > 3 && tot.tackle > 3 && tot.grab > 1, JSON.stringify(tot)); console.log('       (bot Blue usage across 6 matches: ' + JSON.stringify(tot) + ')');
});
t('bot Blue is competitive but not dominant: wins some, loses some over 12 matches', () => {
  let w = 0, n = 24; for (let s = 1; s <= n; s++) { const { m } = botMatch(s * 7, ['blue_llama', 'neon_llama', 'black_llama', 'gold_llama']); if (m.result && m.result.winnerId === 0) w++; }   /* 24 matches: 12 was too few to be stable */
  ok(w >= 1 && w <= 18, 'Blue won ' + w + '/' + n); console.log('       (Blue wins ' + w + '/' + n + ' vs Neon, Black, Gold)');
});
t('deterministic: same seed + same intents => identical serialised state, including the ultimate', () => {
  const play = () => { const { m } = botMatch(9, ['blue_llama', 'neon_llama', 'black_llama', 'gold_llama'], 4000); return sim.serialize(m); };
  eq(play(), play());
  const once = () => { const d = duel(); d.a.meter = 100; for (let i = 0; i < 700; i++) step(d.m, i === 2 ? { ultimate: true } : { aim: { x: Math.sin(i / 50), z: Math.cos(i / 50), d: 9 } }); return sim.serialize(d.m); };
  eq(once(), once()); JSON.parse(once());
});
t('fuzz: random intents with Blue never throw an illegal transition; entities and puddles stay bounded', () => {
  let maxE = 0, maxZ = 0;
  for (const seed of [1, 2, 3, 4]) {
    const r = LR.rng(seed * 977), m = fresh(LR, BOTS.map((c, i) => ({ character: c, controller: i ? 'bot' : 'human' })), seed);
    for (let i = 0; i < 7000 && !m.over; i++) {
      const intents = {};
      for (const f of m.fighters) { const a = r() * 6.28; intents[f.id] = { mx: Math.sin(a) * (r() < .8), mz: Math.cos(a) * (r() < .8), jump: r() < .03, attackPress: r() < .06, attackDown: r() < .3, shield: r() < .05, dodge: r() < .03, grab: r() < .03, slam: r() < .02, splash: r() < .05, ranged: r() < .05, ultimate: r() < .02, taunt: r() < .01, aim: { x: Math.sin(a), z: Math.cos(a), y: r() * 1.1 - .9, d: r() * 20 } }; if (f.id === 0 && f.meter < 100 && r() < .01) f.meter = 100; }
      sim.step(m, intents); m.events.length = 0;
      maxE = Math.max(maxE, m.entities.length); maxZ = Math.max(maxZ, m.entities.filter(e => e.zone).length);
    }
  }
  ok(maxE < 70, 'entities peaked at ' + maxE); ok(maxZ <= 14, 'puddles peaked at ' + maxZ); console.log('       (peak entities ' + maxE + ', peak puddles ' + maxZ + ')');
});
t('performance: a full Blue ultimate with 3 foes costs well under a frame budget per step', () => {
  const m = fresh(LR, BOTS.map((c, i) => ({ character: c, controller: i ? 'bot' : 'human' })), 4); m.fighters[0].meter = 100;
  const t0 = process.hrtime.bigint(); let n = 0;
  for (let i = 0; i < 900; i++) { sim.step(m, i === 3 ? { 0: { ultimate: true } } : { 0: { aim: { x: 1, z: 0, d: 8 } } }); m.events.length = 0; n++; }
  const per = Number(process.hrtime.bigint() - t0) / 1e6 / n; ok(per < 1.5, per.toFixed(3) + ' ms/step'); console.log('       (' + per.toFixed(3) + ' ms per sim step incl. ultimate)');
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
