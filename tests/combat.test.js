/* Combat impact overhaul: charge tiers, directional heavies, launch angles + spikes, sweet / sour spots, multi-hit, swept projectiles,
   hitstop per strength (attacker + victim only), knockback scaling (damage %, weight, DI), finishing blows, tech / ground / wall impacts. */
const { load, fresh } = require('./harness.js');
const LR = load(), sim = LR.sim, B = LR.balance;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); } };
const ok = (c, msg) => { if (!c) throw new Error(msg || 'assertion failed'); };
const near = (a, b, eps, msg) => ok(Math.abs(a - b) <= eps, (msg || '') + ' got ' + a + ', expected ' + b + ' +-' + eps);
const TAP = { attackPress: true, attackDown: true }, HOLD = { attackDown: true };

function duel(a, b, o) {
  o = o || {};
  const m = fresh(LR, [{ character: a || 'neon_llama', controller: 'human' }, { character: b || 'training_dummy', controller: 'bot' }].concat(o.third ? [{ character: 'training_dummy', controller: 'bot' }] : []), o.seed || 7);
  const [A, Bf] = m.fighters; A.x = 0; A.z = 0; A.ang = 0; A.faceWant = 0; Bf.x = 0; Bf.z = o.d == null ? 1.6 : o.d; Bf.ang = Math.PI; A.inv = Bf.inv = 0;
  if (o.third) { const C = m.fighters[2]; C.x = 12; C.z = 12; C.inv = 0; }
  for (let i = 0; i < 3; i++) sim.step(m, {});
  m.events.length = 0; m.critAt = o.crit ? null : 1e12;
  return { m, a: A, b: Bf, c: m.fighters[2] };
}
const step = (m, i0, i1) => { sim.step(m, { 0: i0 || {}, 1: i1 || {} }); };
const run = (m, n, i0) => { const log = []; for (let k = 0; k < n; k++) { step(m, i0); for (const e of m.events) log.push(Object.assign({ f: m.frame }, e)); m.events.length = 0; } return log; };
/* charge for `hold` frames (with optional taps during the charge), release, and collect what follows */
function charged(o) {
  const g = duel(o.att, o.foe, { d: o.d, crit: o.crit, seed: o.seed }); if (o.dmg != null) g.b.dmg = o.dmg; if (o.setup) o.setup(g);
  let log = run(g.m, 1, TAP);
  for (let k = 1; k < o.hold; k++) log = log.concat(run(g.m, 1, Object.assign({}, HOLD, (o.taps && o.taps[k]) || {})));
  log = log.concat(run(g.m, o.after || 60, {}));
  return Object.assign(g, { log, hit: log.find(e => e.type === 'hit' && e.target === 1) });
}

console.log('Charged heavies');
t('knockback multiplier follows the tiers: uncharged 100%, partial ~140%, heavy ~180%, maximum ~220%', () => {
  const C = B.charge.kb, f = x => sim.chargeCurve(C, x);
  near(f(0), 1, 1e-9); near(f(.33), 1.4, 1e-9); near(f(.66), 1.8, 1e-9); near(f(1), 2.2, 1e-9); ok(f(.5) > 1.4 && f(.5) < 1.8, 'interpolates');
  near(B.charge.max, 90, 0, 'full charge after ~1.5 s');
});
t('a full charge really launches ~2.2x as hard as an uncharged heavy (same damage %, same target)', () => {
  const cfg = sim.chargeCfg(LR.characters.get('neon_llama'), false);
  const low = charged({ hold: cfg.threshold + 1, dmg: 60 }), hi = charged({ hold: cfg.max + 2, dmg: 60 });
  ok(low.hit && hi.hit, 'both connect'); const r = hi.hit.k / low.hit.k;
  ok(r > 1.9 && r < 2.5, 'ratio ' + r.toFixed(2)); ok(hi.hit.strength === 'devastating' && hi.hit.charge >= .99, 'a full charge is a devastating hit');
});
t('charge tiers and MAX are announced; holding at MAX fires by itself (no indefinite charging)', () => {
  const cfg = sim.chargeCfg(LR.characters.get('neon_llama'), false);
  const g = charged({ hold: cfg.max + cfg.holdMax + 30, d: 30, after: 5 });
  const tiers = g.log.filter(e => e.type === 'charge_tier').map(e => e.tier);
  ok(JSON.stringify(tiers) === '[1,2,3]', 'tiers ' + tiers); const rel = g.log.find(e => e.type === 'charge_release');
  ok(rel && rel.f <= cfg.max + cfg.holdMax + 6, 'auto-release at ' + (rel && rel.f));
});
t('weight shapes the charge: heavier llamas charge slower and hit harder, lighter ones are quicker (per-move override still wins)', () => {
  const W = sim.chargeCfg(LR.characters.get('white_llama'), false), G = sim.chargeCfg(LR.characters.get('green_llama'), false);
  ok(W.max > B.charge.max && G.max < B.charge.max, W.max + ' / ' + G.max); ok(W.kb[3][1] > G.kb[3][1], 'cap ' + W.kb[3][1] + ' vs ' + G.kb[3][1]);
});
t('charging restricts movement, and a hit interrupts it (charge_cancel)', () => {
  const g = duel('neon_llama', 'neon_llama', { d: 1.8 }); run(g.m, 1, TAP); run(g.m, 20, { attackDown: true, mx: 1 });
  ok(g.a.state === 'charge' && Math.hypot(g.a.vx, g.a.vz) < LR.characters.get('neon_llama').stats.speed * .5, 'slow');
  sim.resolveHit(g.m, g.b, g.a, { damage: 5, dir: { x: 0, z: -1 }, knockback: { base: .1, scale: .001 }, lift: { base: .05, scale: 0 }, stun: 15, strength: 'light', melee: true });
  ok(g.a.state === 'hitstun' && g.m.events.some(e => e.type === 'charge_cancel'), 'interrupted');
});

console.log('Directional heavies and launch angles');
t('UP heavy (tap JUMP while charging): launches steeply upward and hits a foe above', () => {
  const g = charged({ hold: 40, taps: { 10: { jump: true } }, dmg: 40, setup: s => { s.b.y = 1.8; s.b.ground = false; } });
  const rel = g.log.find(e => e.type === 'charge_release'); ok(rel && rel.dir === 'up', 'up heavy: ' + (rel && rel.dir)); ok(g.hit, 'hits the foe above'); ok(g.a.jumps === LR.characters.get('neon_llama').stats.jumps, 'the tap did not jump');
});
t('DOWN heavy (tap the slam key while charging): a low 360-degree sweep that also hits behind, at a shallow angle', () => {
  const g = charged({ hold: 40, taps: { 10: { slam: true } }, d: -1.6, dmg: 40 });
  const rel = g.log.find(e => e.type === 'charge_release'); ok(rel && rel.dir === 'down', 'down heavy'); ok(g.hit, 'hits behind');
  const up = charged({ hold: 40, taps: { 10: { jump: true } }, dmg: 40 });
  ok(Math.abs(g.b.vy) < Math.abs(up.b.vy) || !up.hit, 'shallower than the up heavy');
});
t('AERIAL heavy (attack with shield held, in the air): spikes an airborne foe DOWN, pops a grounded foe UP', () => {
  const air = duel(); air.a.y = 5; air.a.vy = 0; air.a.ground = false; air.b.y = 3.6; air.b.ground = false; air.b.z = 1.2;
  let log = run(air.m, 1, Object.assign({ shield: true }, TAP)); log = log.concat(run(air.m, 8, Object.assign({ shield: true }, HOLD))); log = log.concat(run(air.m, 1, {}));
  let hit = null; for (let k = 0; k < 30 && !hit; k++) { const l = run(air.m, 1, {}); hit = l.find(e => e.type === 'hit'); if (!hit) { air.b.y = Math.max(air.b.y, 3.6); air.b.vy = 0; } }
  ok(log.find(e => e.type === 'charge_start' && e.air), 'aerial charge'); ok(hit && hit.spike, 'spike hit'); ok(air.b.vy < 0, 'sent downward vy=' + air.b.vy.toFixed(3));
  const gr = duel(); gr.a.y = 1.5; gr.a.vy = 0; gr.a.ground = false; gr.b.z = 1.2;
  run(gr.m, 1, Object.assign({ shield: true }, TAP)); run(gr.m, 6, Object.assign({ shield: true }, HOLD)); const l2 = run(gr.m, 40, {});
  const h2 = l2.find(e => e.type === 'hit'); if (h2) ok(l2.some(e => e.type === 'spike_bounce') && gr.b.vy >= 0 || gr.b.ground, 'grounded target pops up');
});
t('a plain aerial tap is still instant (no delay from the new aerial heavy)', () => {
  const g = duel(); g.a.y = 4; g.a.ground = false; g.a.vy = 0; run(g.m, 1, TAP); ok(g.a.state === 'attack' && g.a.act.kind === 'air', g.a.state);
});

console.log('Hit detection');
t('sweet spot (deep inside the reach) beats the sour spot (at the very tip)', () => {
  const sw = charged({ att: 'orange_llama', hold: 40, d: .8, dmg: 50 }), so = charged({ att: 'orange_llama', hold: 40, d: 3.2, dmg: 50 });
  ok(sw.hit && so.hit, 'both connect'); ok(sw.hit.spot === 'sweet' && so.hit.spot === 'sour', sw.hit.spot + '/' + so.hit.spot); ok(sw.hit.k > so.hit.k * 1.3, sw.hit.k + ' vs ' + so.hit.k);
  const tipS = charged({ hold: 40, d: 2.9, dmg: 50 }), tipN = charged({ hold: 40, d: .8, dmg: 50 });               // a weapon tip (Neon's guitar, hit.sweet.tip) inverts it
  ok(tipS.hit && tipN.hit && tipS.hit.spot === 'sweet' && tipN.hit.spot === 'sour', 'tip ' + (tipS.hit && tipS.hit.spot) + '/' + (tipN.hit && tipN.hit.spot));
});
t('moves hit each target once; a move marked multi-hit hits several times', () => {
  const g = duel(); const mv = { id: 'test_multi', windup: 2, active: 12, recovery: 4, hit: { damage: 2, range: 2.5, vertical: 2, shape: 'sphere', knockback: { base: .01, scale: 0 }, lift: { base: 0, scale: 0 }, stun: 6, strength: 'light', shake: 0, multi: { every: 4, max: 3 } } };
  sim.beginMove(g.m, g.a, sim.neutralIntent(), 'special', mv); const n = run(g.m, 20).filter(e => e.type === 'hit').length; ok(n === 3, 'multi-hit landed ' + n);
  const h = duel(); run(h.m, 1, TAP); const one = run(h.m, 20).filter(e => e.type === 'hit').length; ok(one === 1, 'single hit ' + one);
});
t('fast projectiles are swept: a shot moving 3 m per frame cannot skip through a fighter', () => {
  const g = duel(); g.b.z = 6; g.b.x = 0;
  sim.spawnEntity(g.m, { type: 'linear', owner: 0, x: 0, y: 1, z: 1, vx: 0, vz: 3, yaw: 0, life: 20, shape: { type: 'cylinder', radius: .5, yMin: 0, yMax: 2 }, bounds: { type: 'none' }, despawnOnHit: true,
    hit: { damage: 5, knockback: { base: .05, scale: 0 }, lift: { base: 0, scale: 0 }, stun: 8, strength: 'projectile' }, visual: { id: 'test' } });
  const hits = run(g.m, 6).filter(e => e.type === 'hit'); ok(hits.length === 1, 'swept hit ' + hits.length);
});

console.log('Hitstop, knockback, hitstun');
t('hitstop matches the targets: light 30-50 ms, medium 50-80, heavy 80-120, devastating 120-180 (frames at 60 Hz)', () => {
  const ms = f => f * 1000 / 60, H = B.hitstop;
  ok(ms(H.light) >= 30 && ms(H.light) <= 50 && ms(H.medium) >= 50 && ms(H.medium) <= 80 && ms(H.heavy) >= 80 && ms(H.heavy) <= 120 && ms(H.devastating) >= 120 && ms(H.devastating) <= 180, JSON.stringify(H));
});
t('hitstop freezes only the attacker and the victim; a miss freezes nobody', () => {
  const g = duel('neon_llama', 'training_dummy', { third: true }); run(g.m, 1, TAP); let saw = false;
  for (let k = 0; k < 12; k++) { run(g.m, 1); if (g.b.hitstop > 0) { saw = true; ok(g.a.hitstop > 0, 'attacker frozen too'); ok(g.c.hitstop === 0, 'bystander keeps playing'); } }
  ok(saw, 'hit landed'); const miss = duel('neon_llama', 'training_dummy', { d: 20 }); run(miss.m, 1, TAP); let frozen = false; for (let k = 0; k < 20; k++) { run(miss.m, 1); if (miss.a.hitstop > 0) frozen = true; } ok(!frozen, 'a whiff never freezes');
});
t('knockback grows with damage %, heavier llamas resist it, and directional influence bends the launch', () => {
  const kAt = (pct, foe) => { const g = duel('neon_llama', foe || 'neon_llama'); g.b.dmg = pct; return sim.resolveHit(g.m, g.a, g.b, { damage: 10, dir: { x: 0, z: 1 }, knockback: { base: .15, scale: .0035 }, lift: { base: .1, scale: .001 }, stun: 15, strength: 'heavy', melee: true }).k; };
  ok(kAt(150) > kAt(0) * 2.5, 'scales with %'); ok(kAt(80, 'white_llama') < kAt(80, 'green_llama'), 'weight');
  const di = mx => { const g = duel(); g.b.dmg = 100; sim.resolveHit(g.m, g.a, g.b, { damage: 10, dir: { x: 0, z: 1 }, knockback: { base: .2, scale: .004 }, lift: { base: .1, scale: .001 }, stun: 30, strength: 'heavy', melee: true }); g.b.hitstop = 0; for (let k = 0; k < 25; k++) step(g.m, {}, { mx }); return g.b.x; };
  ok(di(1) > di(0) + .3 && di(-1) < di(0) - .3, 'DI ' + di(-1).toFixed(2) + ' / ' + di(0).toFixed(2) + ' / ' + di(1).toFixed(2));
});
t('hitstun: movement cannot cancel a launch; chained hits decay (no infinite combos)', () => {
  const g = duel(); g.b.dmg = 80; const h = { damage: 6, dir: { x: 0, z: 1 }, knockback: { base: .2, scale: .003 }, lift: { base: .1, scale: .001 }, stun: 20, strength: 'medium', melee: true };
  sim.resolveHit(g.m, g.a, g.b, h); g.b.hitstop = 0; const k0 = g.b.kz; step(g.m, {}, { mz: -1, jump: true, attackPress: true }); ok(g.b.state === 'hitstun' && g.b.kz > k0 * .8, 'still launched');
  const stuns = []; for (let k = 0; k < 8; k++) { g.b.state === 'hitstun' || sim.enter(g.m, g.b, 'hitstun', null, true); sim.resolveHit(g.m, g.a, g.b, h); stuns.push(g.b.stun); }
  ok(stuns[5] < stuns[0] && stuns[7] <= stuns[5], 'decay ' + stuns);
});

console.log('Finishing blows, tech, impacts');
t('a hit predicted to ring the target out is a FINISHING BLOW: longer freeze for the victim, the attacker recovers first', () => {
  const g = duel(null, null, { crit: true }); g.b.dmg = 160; g.b.z = 1.6;
  sim.resolveHit(g.m, g.a, g.b, { damage: 15, dir: { x: 0, z: 1 }, knockback: { base: .3, scale: .006 }, lift: { base: .2, scale: .002 }, stun: 25, strength: 'heavy', melee: true });
  const c = g.m.events.find(e => e.type === 'critical'); ok(c, 'critical'); ok(g.b.hitstop >= B.hitstop.critical && g.a.hitstop < g.b.hitstop, g.a.hitstop + ' / ' + g.b.hitstop);
  const h = duel(null, null, { crit: true }); h.b.dmg = 0;
  sim.resolveHit(h.m, h.a, h.b, { damage: 5, dir: { x: 0, z: 1 }, knockback: { base: .05, scale: .001 }, lift: { base: .05, scale: 0 }, stun: 10, strength: 'light', melee: true });
  ok(!h.m.events.some(e => e.type === 'critical'), 'an ordinary hit is not');
});
t('finishing blows are rare: a second one inside the cooldown is a normal hit', () => {
  const g = duel(null, null, { crit: true }); const H = { damage: 15, dir: { x: 0, z: 1 }, knockback: { base: .3, scale: .006 }, lift: { base: .2, scale: .002 }, stun: 25, strength: 'heavy', melee: true };
  g.b.dmg = 160; sim.resolveHit(g.m, g.a, g.b, H); g.b.x = 0; g.b.z = 1.6; g.b.y = 0; g.b.dmg = 160; g.m.frame += 10; sim.resolveHit(g.m, g.a, g.b, H);
  ok(g.m.events.filter(e => e.type === 'critical').length === 1, 'one critical');
});
t('TECH: pressing shield just before landing from a launch recovers instantly; otherwise a hard landing bounces with dust', () => {
  const land = tech => { const g = duel(); g.b.dmg = 60; g.b.y = 4; g.b.ground = false; sim.resolveHit(g.m, g.a, g.b, { damage: 8, dir: { x: 0, z: 1 }, knockback: { base: .5, scale: .002 }, lift: { base: -.3, scale: 0 }, stun: 60, strength: 'heavy', melee: true }); g.b.hitstop = 0;
    ok(g.b.launched, 'launched'); let log = [];
    for (let k = 0; k < 60 && !log.some(e => e.type === 'tech' || e.type === 'ground_impact'); k++) { step(g.m, {}, tech && g.b.y < 1.5 && g.b.y > .3 ? { shield: true } : {}); for (const e of g.m.events) log.push(e); g.m.events.length = 0; }
    return { g, log }; };
  const T = land(true), N = land(false); ok(T.log.some(e => e.type === 'tech') && T.g.b.state === 'neutral' && T.g.b.inv > 0, 'teched'); ok(N.log.some(e => e.type === 'ground_impact'), 'bounced');
});
t('slamming into a farm wall makes a wall impact', () => {
  const m = sim.createMatch({ arena: 'kahler_farms', ruleset: 'ffa', seed: 3, roster: [{ character: 'neon_llama', controller: 'human' }, { character: 'training_dummy', controller: 'bot' }] });
  const [a, b] = m.fighters; m.critAt = 1e12; b.x = -8.6; b.z = -11; b.y = 0; a.x = -6.5; a.z = -11; b.inv = a.inv = 0;
  sim.resolveHit(m, a, b, { damage: 10, dir: { x: -1, z: 0 }, knockback: { base: .6, scale: 0 }, lift: { base: .05, scale: 0 }, stun: 40, strength: 'heavy', melee: true }); b.hitstop = 0;
  let saw = false; for (let k = 0; k < 20 && !saw; k++) { sim.step(m, {}); saw = m.events.some(e => e.type === 'wall_impact'); m.events.length = 0; } ok(saw, 'wall impact');
});
t('every character can perform every heavy (forward / up / down / aerial) without errors, and each keeps its own weapon fx', () => {
  for (const id of LR.characters.ids().filter(i => i !== 'training_dummy')) {
    const def = LR.characters.get(id);
    for (const dir of ['forward', 'up', 'down', 'air']) {
      const g = duel(id, 'training_dummy', { d: 1.4 }); if (dir === 'air') { g.a.y = 3; g.a.ground = false; g.b.y = 2; g.b.ground = false; }
      const tap = dir === 'up' ? { jump: true } : dir === 'down' ? { slam: true } : {}, sh = dir === 'air' ? { shield: true } : {};
      run(g.m, 1, Object.assign({}, TAP, sh)); for (let k = 1; k < 30; k++) run(g.m, 1, Object.assign({}, HOLD, sh, k === 8 ? tap : {})); run(g.m, 60);
    }
    const D = sim.directionalMoves(def); ok(D.heavyUp && D.heavyDown, id); if (def.moves.heavy.hit && def.moves.heavy.hit.fx && !def.moves.heavyUp) ok(D.heavyUp.hit.fx === def.moves.heavy.hit.fx, id + ' fx');   // a character's own up heavy (Ice's Reflex Test) keeps its own fx
  }
});
t('the simulation stays deterministic with all of the above (same seed + intents -> identical state)', () => {
  const play = () => { const m = sim.createMatch({ arena: 'kahler_farms', ruleset: 'ffa', seed: 5, roster: ['neon_llama', 'white_llama', 'black_llama', 'green_llama'].map(c => ({ character: c, controller: 'bot' })) });
    const br = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, 5 + f.id * 977, 'hard'));
    for (let i = 0; i < 3000; i++) { const it = {}; m.fighters.forEach((f, k) => it[f.id] = sim.alive(f) ? br[k].think(m, f) : {}); sim.step(m, it); m.events.length = 0; } return sim.serialize(m); };
  ok(play() === play(), 'identical');
});

console.log('Roster identity (moveset overhaul)');
const ROSTER = LR.characters.ids().filter(id => id !== 'training_dummy' && LR.characters.get(id).selectable !== false && LR.characters.get(id).profile);
t('all 13 llamas carry a complete moveset profile (weapon, strengths, weaknesses, 5 ratings, moves)', () => {
  ok(ROSTER.length === 13, 'roster ' + ROSTER.length);
  for (const id of ROSTER) { const P = LR.characters.get(id).profile;
    ok(P.weapon && P.strengths.length >= 2 && P.weaknesses.length >= 2, id); for (const k of ['melee', 'ranged', 'speed', 'knockback', 'durability']) ok(P.stats[k] >= 1 && P.stats[k] <= 10, id + ' ' + k);
    ok(P.moves.some(x => x.cat === 'melee' || x.cat === 'charged'), id + ' has melee'); ok(P.moves.some(x => x.cat === 'ranged'), id + ' has ranged'); }
});
t('every listed move is bound to a slot the character really has (nothing unimplemented is shown)', () => {
  for (const id of ROSTER) { const d = LR.characters.get(id);
    for (const x of d.profile.moves) {
      const i = x.input, okSlot = i === 'passive' || i === 'attack' ? true : i === 'heavy' || i === 'heavyUp' ? !!d.moves.heavy : i === 'run' ? !!d.moves.run : i === 'shield' ? !!d.shield : i === 'grab' ? true : i === 'slam' ? true : !!(d[i] && (d[i].ability || d[i].move));
      ok(okSlot, id + ': ' + x.name + ' on ' + i);
      if (i !== 'passive' && i !== 'attack' && i !== 'heavy' && i !== 'heavyUp' && i !== 'run' && i !== 'shield' && i !== 'grab' && i !== 'slam') ok(LR.abilities.has ? LR.abilities.has(d[i].ability || 'melee_move') : !!LR.abilities.get(d[i].ability || 'melee_move'), id + ' ability ' + (d[i].ability));
    } }
});
t('asymmetry: ratings differ meaningfully and match the design targets\' extremes', () => {
  const P = id => LR.characters.get(id).profile.stats, D = id => LR.characters.get(id).stats;
  ok(P('gold_llama').ranged === 10 && P('gold_llama').melee <= 4, 'gold'); ok(P('orange_llama').durability === 10 && P('orange_llama').speed <= 3, 'orange'); ok(P('green_llama').speed === 10, 'green');
  ok(D('green_llama').speed > D('orange_llama').speed * 1.2, 'green much faster than orange'); ok(D('orange_llama').weight > D('green_llama').weight * 1.25, 'orange much heavier than green');
  ok(D('black_llama').weight < D('blue_llama').weight, 'black is light');
  const sigs = new Set(ROSTER.map(id => (LR.characters.get(id).combat || {}).sound)); ok(sigs.size >= 11, 'distinct impact sound profiles ' + sigs.size);
});
t('identity mechanics stay deterministic across a bot brawl with all of them active', () => {
  const play = () => { const m = fresh(LR, ['black_llama', 'green_llama', 'neon_llama', 'blank_llama'].map(c => ({ character: c, controller: 'bot' })), 21), br = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, 77 + f.id)); let hits = 0;
    for (let i = 0; i < 1500; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = br[f.id].think(m, f); }); sim.step(m, it); hits += m.events.filter(e => e.type === 'hit').length; m.events.length = 0; } return hits + '|' + sim.serialize(m); };
  const a = play(); ok(+a.split('|')[0] > 20, 'bots actually fight: ' + a.split('|')[0] + ' hits'); ok(a === play(), 'identical');
});

console.log('Ultimate overhaul (all 13, both arenas)');
const ULTS = LR.characters.ids().filter(id => id !== 'training_dummy' && LR.characters.get(id).profile);
function ultRun(id, arena, extra) {
  const roster = [{ character: id, controller: 'human' }].concat([0, 1, 2].map(() => ({ character: 'training_dummy', controller: 'bot', behavior: 'stationary' })));
  const m = sim.createMatch({ arena, ruleset: 'ffa', seed: 11, roster, match: { preset: 'custom', lives: 'unlimited', minutes: 0, instantUlt: false, farmChaos: 'off', arenaSize: 'standard' } });
  const [a, ...d] = m.fighters; m.critAt = 1e12; a.x = 0; a.z = 0; const P = [[4, 0], [-3, 5], [1, -7]]; d.forEach((o, i) => { o.x = P[i][0]; o.z = P[i][1]; o.y = sim.floorBelow(m, { x: o.x, y: 20, z: o.z }) > -50 ? sim.floorBelow(m, { x: o.x, y: 20, z: o.z }) : 0; });
  for (let i = 0; i < 5; i++) sim.step(m, {});
  a.meter = 100; a.ultReady = true; a.ultCd = 0; let n = 0, started = false, hits = 0, impacts = 0, err = null; const evs = {};
  try {
    sim.step(m, { 0: { ultimate: true } });
    for (; n < 4000; n++) {
      const aim = d.find(o => sim.alive(o)); sim.step(m, { 0: aim ? { aim: { x: aim.x - a.x, z: aim.z - a.z } } : {} });
      for (const e of m.events) { evs[e.type] = (evs[e.type] || 0) + 1; if (e.type === 'hit' && e.attacker === 0 && e.target !== 0) hits++; if (e.type === 'ult_impact') impacts++; if (e.type === 'cutscene_start') started = true; }
      m.events.length = 0; if (extra) extra(m, n);
      if (started && !m.cutscene && !a.ultActive && a.state !== 'ult' && !m.emitters.some(x => x.owner === 0)) break;
    }
    for (let i = 0; i < 900; i++) { sim.step(m, {}); m.events.length = 0; }        // lingering hazards (bean puddles, sand / corn piles) expire on their own within 15 s
  } catch (x) { err = x; }
  return { m, a, n, started, hits, impacts, err, evs };
}
for (const arena of ['default', 'kahler_farms']) {
  t('every ultimate activates, plays its cinematic, hits, finishes and cleans up on ' + arena, () => {
    const bad = [];
    for (const id of ULTS) {
      const r = ultRun(id, arena);
      if (r.err) { bad.push(id + ': ' + r.err.message); continue; }
      if (!r.started) bad.push(id + ': no cinematic'); if (r.n >= 4000) bad.push(id + ': never ended'); if (r.hits < 1) bad.push(id + ': hit nothing');
      if (r.a.ultActive || r.a.state === 'ult' || r.m.cutscene) bad.push(id + ': control not restored (' + r.a.state + ')');
      const left = r.m.entities.filter(e => e.owner === 0 && e.life > 1 && e.life < 1e6 && !e.decoy); if (left.length) bad.push(id + ': leftovers ' + left.map(e => e.visual && e.visual.id).join(','));
      if (r.m.emitters.some(e => e.owner === 0)) bad.push(id + ': emitter left');
      if (!(r.a.y > -5)) bad.push(id + ': owner fell (' + r.a.y.toFixed(1) + ')');
      for (const f of r.m.fighters) if (![f.x, f.y, f.z, f.dmg].every(Number.isFinite)) bad.push(id + ': NaN');
    }
    ok(!bad.length, bad.join(' | '));
  });
}
t('major ultimate impacts freeze the victim (hitstop) and announce themselves; most ultimates produce at least one', () => {
  let withImpact = 0; for (const id of ULTS) if (ultRun(id, 'default').impacts > 0) withImpact++;
  ok(withImpact >= 9, withImpact + ' / ' + ULTS.length + ' ultimates had a major impact');
  const g = duel('neon_llama', 'training_dummy'); g.a.ultActive = true; sim.resolveHit(g.m, g.a, g.b, sim.makeHit({ damage: 12, knockback: { base: .3, scale: .004 }, lift: { base: .2, scale: 0 }, stun: 20, strength: 'projectile' }, { dir: { x: 0, z: 1 } }));
  ok(g.b.hitstop >= B.hitstop.ultMajor, 'victim hitstop ' + g.b.hitstop); ok(g.m.events.some(e => e.type === 'ult_impact'), 'event');
});
t('two ultimates fired on the same frame never break the game: both finish, the cinematic slot is free, everyone is back in control', () => {
  const pairs = [['neon_llama', 'grey_llama'], ['green_llama', 'black_llama'], ['fall_llama', 'blank_llama'], ['orange_llama', 'gold_llama'], ['aqua_llama', 'white_llama'], ['blue_llama', 'red_llama'], ['ice_llama', 'neon_llama']];
  for (const [x, y] of pairs) {
    const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: 5, roster: [{ character: x, controller: 'human' }, { character: y, controller: 'human' }, { character: 'training_dummy', controller: 'bot', behavior: 'stationary' }], match: { preset: 'custom', lives: 'unlimited', minutes: 0, farmChaos: 'off' } });
    m.critAt = 1e12; for (let i = 0; i < 5; i++) sim.step(m, {}); m.fighters[0].meter = m.fighters[1].meter = 100;
    sim.step(m, { 0: { ultimate: true }, 1: { ultimate: true } }); let n = 0;
    for (; n < 6000; n++) { sim.step(m, { 0: n === 200 ? { ultimate: true } : {}, 1: n === 200 ? { ultimate: true } : {} }); m.events.length = 0; if (n > 300 && !m.cutscene && !m.fighters.some(f => f.ultActive || f.state === 'ult') && !m.emitters.length) break; }
    ok(n < 6000, x + '+' + y + ' never settled'); ok(!m.cutscene, 'cinematic slot free'); ok(m.fighters.every(f => [f.x, f.y, f.z].every(Number.isFinite)), 'finite');
  }
});
t('ultimates stay deterministic (same seed, same result) for every character', () => {
  for (const id of ULTS) { const sig = () => { const r = ultRun(id, 'kahler_farms'); return r.n + ':' + r.m.fighters.map(f => f.dmg.toFixed(3) + '/' + f.x.toFixed(3)).join(','); }; ok(sig() === sig(), id); }
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
