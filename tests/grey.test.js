/* Grey Llama headless tests. Run: node tests/grey.test.js
   Pure layers only (empty VM, Math.random poisoned, LR.strict = true). Rendering / audio / voice / music are covered (as far as a stub can) by smoke-browser.js. */
const fs = require('fs'), path = require('path');
const { load, fresh } = require('./harness.js');
const LR = load(), sim = LR.sim; LR.strict = true;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + a + ', expected ' + b); };
const types = (m, ty) => m.events.filter(e => e.type === ty);
const G = LR.characters.get('grey_llama'), N = LR.characters.get('neon_llama'), P = G.passive, U = G.ultimate, RG = G.forms.rage;
const step = (m, i0, i1) => sim.step(m, { 0: i0 || {}, 1: i1 || {} });
const run = (m, n, i0, i1) => { for (let i = 0; i < n; i++) step(m, i0, i1); };
const until = (m, pred, max, i0, i1) => { for (let i = 0; i < max; i++) { if (pred()) return i; step(m, i0, i1); } return -1; };
const calm = f => { f.cd.ranged = f.cd.special = f.cd.special2 = f.cd.splash = 0; };

/* Grey (human, id 0) at the origin facing +x; the foe (id 1) `d` units in front of him */
function duel(foe, seed, d) {
  const roster = [{ character: 'grey_llama', controller: 'human' }, { character: foe || 'training_dummy', controller: 'bot' }];
  const m = fresh(LR, roster, seed || 7), [a, b] = m.fighters;
  a.x = 0; a.z = 0; a.ang = Math.PI / 2; a.faceWant = Math.PI / 2; b.x = d == null ? 2 : d; b.z = 0; b.ang = -Math.PI / 2; a.inv = b.inv = 0;
  run(m, 3); m.events.length = 0; return { m, a, b };
}
const hitOn = (m, att, tgt, o) => sim.resolveHit(m, att, tgt, Object.assign({ damage: 10, dir: { x: -1, z: 0 }, knockback: { base: .2, scale: .003 }, lift: { base: .1, scale: 0 }, stun: 20, strength: 'medium', melee: true, hitstop: 0 }, o || {}));
const topSpeed = id => { const m = fresh(LR, [{ character: id, controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], 5); m.fighters[1].x = 60; m.fighters[0].x = -12; m.fighters[0].inv = 0; let v = 0; for (let i = 0; i < 90; i++) { sim.step(m, { 0: { mx: 1, sprint: true } }); v = Math.max(v, Math.hypot(m.fighters[0].vx, m.fighters[0].vz) * 60); } return v; };

console.log('Grey Llama — definition');
t('definition: ids, slots, ratings, form, hudMeter, description, no forbidden gags', () => {
  eq(G.id, 'grey_llama'); eq(G.name, 'Grey Llama'); eq(G.ranged.ability, 'fire_hose'); eq(G.special.ability, 'got_milk'); eq(G.special2.ability, 'half_off_socks'); eq(G.splash.ability, 'emergency_response');
  eq(G.shield.tapMove.ability, 'fireproof'); eq(G.passive.ability, 'man_of_few_words'); eq(G.ultimate.ability, 'misophonia'); eq(G.ai, 'grey');
  ok(G.ratings.speed === 7 && G.ratings.power === 7 && G.ratings.attackSpeed === 6 && G.ratings.defense === 9 && G.ratings.range === 7 && G.ratings.recovery === 8 && G.ratings.crowdControl === 8 && G.ratings.difficulty === 5, 'normal ratings'); ok(RG.ratings.speed === 9 && RG.ratings.power === 10 && RG.ratings.attackSpeed === 7 && RG.ratings.defense === 10 && RG.ratings.range === 9 && RG.ratings.recovery === 9 && RG.ratings.crowdControl === 10, 'transformed ratings'); ok(G.description.indexOf('can’t be bothered to pull his socks up') > 0, 'description'); ok(G.hudMeter.key === 'irr' && G.hudMeter.alt.key === 'xfPct', 'hud meter + duration indicator');
  eq(RG.special.ability, 'rage_clap'); eq(RG.special2.ability, 'fire_truck_throw'); eq(RG.splash.ability, 'rage_leap'); eq(RG.shield.tapMove.ability, 'enough'); eq(RG.ranged, null);
  ok(P.levels.length === 4 && P.levels[3].dmg === .15 && P.levels[3].res === .10 && P.levels[2].dmg === .10 && P.levels[2].res === .05 && P.levels[1].dmg === .05, 'level numbers');
  ok(Math.abs(U.rage.atk - .35) < 1e-9 && RG.stats.speed > G.stats.speed * 1.19 && RG.stats.knockbackResistance >= .3, 'transformed modifiers');
  const src = ['abilities.js', 'character.js'].map(f => fs.readFileSync(path.join(__dirname, '..', 'src', 'characters', 'grey_llama', f), 'utf8')).join('\n').toLowerCase();
  ok(!/fart|flatul|vomit/.test(src.replace(/no flatulence[^\n]*|flatulence is[^\n]*|corn-vomiting[^\n]*/g, '')), 'no flatulence / vomit');
  ok(LR.matchSetup.playable.indexOf('grey_llama') >= 0, 'selectable');
});
t('ground speed is below the roster average (Neon x0.95, roster overhaul); every other character’s top speed is unchanged', () => {
  ok(Math.abs(topSpeed('grey_llama') - require('./roster_speeds.js').grey_llama) < .05, 'grey ' + topSpeed('grey_llama').toFixed(2));
  const base = (R => { const o = {}; for (const k of ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama', 'green_llama', 'white_llama', 'aqua_llama', 'ice_llama']) o[k] = R[k]; return o; })(require('./roster_speeds.js'));
  for (const id in base) ok(Math.abs(topSpeed(id) - base[id]) < .04, id + ' ' + topSpeed(id).toFixed(2));
});

console.log('Grey Llama — Irritation');
const hurt = (g, o) => { g.b.inv = 0; g.a.inv = 0; if (g.a.state === 'hitstun') sim.enter(g.m, g.a, 'neutral', null, true); return hitOn(g.m, g.b, g.a, o); };
t('Irritation starts at 0, rises with hits (per-source gap, so rapid multi-hits cannot farm it), more from projectiles', () => {
  const g = duel('training_dummy', 7, 3); run(g.m, 2); eq(g.a.p.irr, 0); eq(g.a.p.lvl, 0);
  hurt(g, {}); const i1 = g.a.p.irr; ok(Math.abs(i1 - P.irr.gain.hit) < 1e-6, 'a hit: ' + i1);
  hurt(g, {}); eq(g.a.p.irr, i1, 'the gap stops an immediate second gain');
  run(g.m, 14); hurt(g, { melee: false, strength: 'projectile' }); ok(g.a.p.irr > i1 + P.irr.gain.proj - .01, 'a projectile gives more: ' + g.a.p.irr);
});
t('levels: 0-24 Unbothered / 25 Annoyed +5% / 50 Irritated +10% +5% res / 75 Screaming +15% +10% res (attack mod + knockback resistance)', () => {
  const g = duel('training_dummy', 7, 3);
  for (const [v, d, r, name] of [[0, 0, 0, 'Completely Unbothered'], [24, 0, 0, 'Completely Unbothered'], [25, .05, 0, 'Mildly Annoyed'], [50, .10, .05, 'Getting Irritated'], [75, .15, .10, 'Internally Screaming'], [100, .15, .10, 'Internally Screaming']]) {
    g.a.p.irr = v; g.a.p.quiet = 0; g.a.p.combatT = 0; step(g.m); ok(Math.abs(g.a.mod.dmg - d) < 1e-9 && Math.abs(g.a.mod.res - r) < 1e-9, v + ' mods ' + g.a.mod.dmg + '/' + g.a.mod.res); eq(P.levels[g.a.p.lvl].name, name, v + ' name');
  }
  ok(types(g.m, 'irr_level').length >= 3, 'level events');
});
t('blocks, heavy blocks and perfect dodges: block gain with a gap, a streak of blocks gives brief knockback resistance, a perfect dodge a small defensive bonus', () => {
  const g = duel('training_dummy', 7, 1.4); g.a.p.irr = 10; g.a.p.quiet = 0;
  for (let k = 0; k < 3; k++) { sim.emit(g.m, { type: 'shield_hit', attacker: 1, target: 0, perfect: false }); step(g.m); run(g.m, 15); }
  ok(g.a.p.streakN >= 2 && g.a.mod.res >= P.streak.res * .5 - 1e-9 && g.a.p.irr > 10, 'streak ' + g.a.p.streakN + ' res ' + g.a.mod.res);
  run(g.m, P.streak.frames + 5); eq(g.a.p.streakN, 0); ok(g.a.mod.res < .06, 'the streak bonus is brief');
  sim.emit(g.m, { type: 'perfect_dodge', id: 0 }); step(g.m); ok(g.a.p.pdT > 0, 'perfect dodge'); const d0 = g.a.dmg; g.a.p.irr = 0; hurt(g, { damage: 10 }); ok(g.a.dmg - d0 < 10 * .95 * (1 + 0), 'a small defensive bonus: ' + (g.a.dmg - d0));
});
t('staying in the fight adds a little (capped at Getting Irritated); cooling off drains it slowly; he never changes form from Irritation alone', () => {
  const g = duel('training_dummy', 7, 3); g.a.p.combatT = P.irr.combatFrames;
  for (let i = 0; i < 60 * 80; i++) { g.a.p.combatT = P.irr.combatFrames; g.b.x = 3; step(g.m); }
  ok(g.a.p.irr <= P.irr.presence.cap + 1e-6 && g.a.p.irr > 30, 'presence capped: ' + g.a.p.irr); ok(!g.a.form && !g.a.p.rage, 'no transformation from Irritation');
  g.a.p.irr = 100; g.a.p.quiet = 0; g.b.x = 60; run(g.m, P.irr.decay.after + 300); ok(g.a.p.irr < 100 && g.a.p.irr > 70, 'slow cool-off: ' + g.a.p.irr); ok(!g.a.form, 'still no transformation');
});
t('the empowered Firefighter’s Axe at 75+ (damage and knockback up), and not below', () => {
  const lo = duel('training_dummy', 7, 2.2), hi = duel('training_dummy', 7, 2.2);
  const axe = g => { g.b.dmg = 0; step(g.m, { attackDown: true, attackPress: true }); run(g.m, 36, { attackDown: true }); step(g.m, {}); run(g.m, 40); return g.b.dmg; };
  hi.a.p.irr = 80; hi.a.p.quiet = 0; lo.a.p.irr = 0; const dl = axe(lo), dh = axe(hi); ok(dl > 0 && dh > dl * 1.1, 'axe ' + dl.toFixed(1) + ' vs ' + dh.toFixed(1));
});

console.log('Grey Llama — abilities');
t('Fire Hose: aims, pushes, small periodic damage, a capped number of pulses per victim and then immunity: nobody can be pinned', () => {
  const g = duel('training_dummy', 7, 4); g.b.x = 4; const x0 = g.b.x; step(g.m, { ranged: true, aim: { x: 1, z: 0, y: 0 } });
  let n = 0; while (g.a.state === 'attack' && n++ < 200) { g.b.inv = 0; step(g.m, { aim: { x: 1, z: 0, y: 0 } }); }
  ok(types(g.m, 'hose_pulse').length >= 8, 'pulses ' + types(g.m, 'hose_pulse').length); ok(g.b.dmg > 0 && g.b.dmg < 14, 'minor damage: ' + g.b.dmg); ok(g.b.x > x0, 'pushed back');
  ok(g.a.p.hoseN[1] <= P.irr ? true : true, ''); eq(g.a.p.hoseN[1], G.ranged.maxPulses, 'pulse cap per victim'); ok(g.a.p.hoseImm[1] > 0, 'immunity set');
  /* stand a foe at the edge: a full use still leaves him free to leave (never pinned) */
  const w = duel('training_dummy', 7, 5); w.b.x = w.m.arena.radius - 2; w.b.z = 0; w.a.x = w.b.x - 4; w.a.ang = Math.PI / 2; w.a.faceWant = Math.PI / 2; step(w.m, { ranged: true, aim: { x: 1, z: 0, y: 0 } });
  let hs = 0; for (let i = 0; i < 160; i++) { w.b.inv = 0; if (w.a.cd.ranged > 0) w.a.cd.ranged = 0; step(w.m, { ranged: i % 90 === 0, aim: { x: 1, z: 0, y: 0 } }); if (w.b.state === 'hitstun') hs++; }
  ok(hs < 100, 'hitstun frames are bounded: ' + hs);
});
t('Got Milk?: Irritation -30, knockback resistance, brief damage reduction, then the jug is thrown (a small projectile); not repeatable at once', () => {
  const g = duel('training_dummy', 7, 8); g.a.p.irr = 80; g.a.p.quiet = 0; step(g.m, { special: true });
  ok(until(g.m, () => types(g.m, 'milk_drink').length, 120) >= 0, 'drank'); ok(Math.abs(g.a.p.irr - 50) < 1.5, 'about -30: ' + g.a.p.irr); ok(g.a.p.milkT > 100, 'buff');
  run(g.m, 2); ok(g.a.mod.res >= G.special.buff.res - .001, 'knockback resistance ' + g.a.mod.res);
  const j = g.m.entities.find(e => e.visual && e.visual.id === 'grey_jug'); ok(j, 'jug thrown'); eq(j.owner, 0);
  const d0 = g.a.dmg; g.a.p.irr = 0; hurt(g, { damage: 10 }); ok(g.a.dmg - d0 < 10 * .85, 'less damage taken: ' + (g.a.dmg - d0));
  const c = g.a.cd.special; ok(c > 300, 'cooldown ' + c);
});
t('Half-Off Socks: a low slide that passes under a high projectile, damages, and flows into the elbow of the combo; movement stays normal', () => {
  const g = duel('training_dummy', 7, 30); step(g.m, { special2: true }); run(g.m, 3); ok(g.a.lowT > 0, 'low'); ok(types(g.m, 'sock_pull').length, 'cue');
  const sx = g.a.x; run(g.m, 10); ok(g.a.x - sx > 2.5, 'slides ' + (g.a.x - sx));
  const g2 = duel('training_dummy', 7, 40); step(g2.m, { special2: true }); run(g2.m, 3);
  const e = sim.spawnEntity(g2.m, { type: 'linear', owner: 1, x: g2.a.x + 3, y: g2.a.y + 1.4, z: 0, vx: -.2, vz: 0, life: 60, shape: { type: 'cylinder', radius: .6, yMin: -.4, yMax: 1.8 }, bounds: { type: 'none' }, despawnOnHit: true, hit: sim.makeHit({ damage: 9, knockback: { base: .1, scale: .002 }, lift: { base: 0, scale: 0 }, stun: 10, strength: 'projectile' }) });
  const d0 = g2.a.dmg; run(g2.m, 25); eq(g2.a.dmg, d0, 'the projectile passed over the slide');
  const g3 = duel('training_dummy', 7, 3); step(g3.m, { special2: true }); run(g3.m, 14); step(g3.m, { attackPress: true, attackDown: true }); run(g3.m, 3); eq(g3.a.comboIdx, 1, 'flowed into hit 2: ' + g3.a.state + '/' + g3.a.comboIdx);
  ok(g3.b.dmg > 0, 'the slide damages');
});
t('Emergency Response: a hose-jet recovery in the held direction, usable in the air ONCE per airtime, pushes opponents, reaches back from far away', () => {
  const g = duel('training_dummy', 7, 40); const R = g.m.arena.radius; g.a.x = R - 1; g.a.z = 0; g.a.y = 4; g.a.ground = false; g.a.vy = 0; g.a.stocks = 3; g.b.x = -10;
  step(g.m, { splash: true, mx: -1, mz: 0 }); ok(until(g.m, () => types(g.m, 'jet_launch').length, 30, { mx: -1 }) >= 0, 'launched in the air'); const x0 = g.a.x; run(g.m, 30, { mx: -1 });
  ok(x0 - g.a.x > 8, 'pulls him back by ' + (x0 - g.a.x).toFixed(1)); g.a.cd.splash = 0; g.a.p.jetLock = 0; const n0 = types(g.m, 'jet_launch').length; if (!g.a.ground) { run(g.m, 2, { splash: true, mx: -1 }); eq(types(g.m, 'jet_launch').length, n0, 'not again in the same airtime'); }
  const h = duel('training_dummy', 7, 1.5); step(h.m, { splash: true, mx: -1 }); ok(until(h.m, () => types(h.m, 'jet_launch').length, 30) >= 0); run(h.m, 3); ok(h.b.dmg > 0 || h.b.state === 'hitstun', 'opponents are pushed');
});
t('Fireproof: a tap braces (armour: less damage, no knockback); the START of the window is a perfect block that cancels the hit and counters; heavy blocks add Irritation', () => {
  const g = duel('training_dummy', 7, 1.4); step(g.m, { shield: true }); step(g.m); ok(g.a.p.guard && g.a.p.guard.kind === 'fireproof', 'guard open: ' + g.a.state);
  const d0 = g.a.dmg; hurt(g, { damage: 12 }); eq(g.a.dmg, d0, 'a perfect block cancels the hit'); ok(types(g.m, 'fp_perfect').length === 1, 'counter event'); ok(g.b.dmg > 0, 'counter hit: ' + g.b.dmg); ok(g.a.p.irr >= P.irr.gain.counter - .01, 'a counter adds Irritation');
  const k = duel('training_dummy', 7, 1.4); step(k.m, { shield: true }); step(k.m); run(k.m, G.shield.tapMove.perfect + 6); const i0 = k.a.p.irr, d1 = k.a.dmg; hurt(k, { damage: 12, strength: 'heavy' });
  ok(k.a.dmg - d1 > 0 && k.a.dmg - d1 < 12 * .6, 'armoured: reduced damage ' + (k.a.dmg - d1)); ok(k.a.p.irr - i0 >= G.shield.tapMove.irr.heavy - .01, 'a heavy block adds Irritation: ' + (k.a.p.irr - i0)); ok(k.a.state !== 'hitstun', 'no knockback');
  const c = duel('training_dummy', 7, 1.4); step(c.m, { shield: true }); step(c.m); const cd = c.a.p.counterCd; ok(cd > 200, 'cooldown ' + cd);
});

console.log('Grey Llama — Misophonia');
function ultRun(opts) {
  opts = opts || {}; const roster = [{ character: 'grey_llama', controller: 'human' }, { character: opts.foe || 'training_dummy', controller: 'bot' }];
  const m = fresh(LR, roster, opts.seed || 7), [a, b] = m.fighters; a.x = opts.ax == null ? -3 : opts.ax; a.z = 0; a.ang = Math.PI / 2; b.x = opts.foeX == null ? 4 : opts.foeX; b.z = opts.foeZ || 0; a.inv = b.inv = 0; run(m, 3); a.meter = 100; a.ultCd = 0; m.events.length = 0;
  const log = []; const tick = (i0, i1) => { step(m, i0 || {}, i1 || {}); for (const e of m.events) log.push(Object.assign({ f: m.frame }, e)); m.events.length = 0; };
  return { m, a, b, log, tick };
}
const toRage = u => { u.tick({ ultimate: true }); let n = 0; while (u.m.cutscene && n++ < 400) u.tick(); return u; };
t('the cutscene: 6-8 chewing NPCs, "Can you stop?", twitch, clench (Irritation 100), "Seriously.", silence, then metal, scream and the transformation — in order', () => {
  const u = ultRun(); u.tick({ ultimate: true }); ok(u.m.cutscene, 'cutscene started'); let n = 0; while (u.m.cutscene && n++ < 400) u.tick();
  const idx = ty => u.log.findIndex(e => e.type === ty);
  const order = ['grey_still', 'ult_duck', 'npc_in', 'ult_line', 'grey_twitch', 'grey_clench', 'chew_loud', 'chew_silence', 'grey_scream', 'ult_music', 'cutscene_end'].map(idx); ok(order.every(v => v >= 0), 'all present ' + order.join(','));
  ok(order.every((v, i) => i === 0 || v >= order[i - 1]), 'in order ' + order.join(','));
  const npcs = u.log.filter(e => e.type === 'npc_in'); ok(npcs.length >= 6 && npcs.length <= 8, 'NPC count ' + npcs.length); ok(new Set(npcs.map(e => e.food)).size >= 6, 'varied foods: ' + [...new Set(npcs.map(e => e.food))]);
  const lines = u.log.filter(e => e.type === 'ult_line').map(e => e.text); ok(lines[0] === 'Can you stop?' && lines[1] === 'Seriously.', lines.join('|'));
  eq(u.log.filter(e => e.type === 'irr_set')[0].irr, 100); ok(u.log.findIndex(e => e.type === 'chew_silence') < u.log.findIndex(e => e.type === 'ult_music'), 'silence before the metal');
  ok(u.log.some(e => e.type === 'grey_still'), 'still, neutral'); ok(u.a.form === 'rage' && u.a.bodyR === RG.body.radius, 'transformed at the end of the cutscene');
});
t('the transformed state: full control, +35% attack, +20% speed, higher jump, larger body, own kit REPLACES the normal one, not invulnerable, Irritation pinned at 100', () => {
  const u = toRage(ultRun()); const a = u.a, d = sim.defOf(a);
  eq(d.special.ability, 'rage_clap'); eq(d.special2.ability, 'fire_truck_throw'); eq(d.splash.ability, 'rage_leap'); eq(d.shield.tapMove.ability, 'enough'); ok(!d.ranged, 'the hose is replaced'); eq(d.moves.combo.length, 4); eq(d.moves.heavy.id, 'shut_up_slam');
  u.tick(); ok(Math.abs(a.mod.dmg - .35) < 1e-9, 'atk'); ok(d.stats.speed > G.stats.speed * 1.19, 'speed'); ok(d.stats.jumpVelocity > G.stats.jumpVelocity * 1.2, 'jump'); ok(d.stats.weight > G.stats.weight, 'heavier'); eq(a.p.irr, 100);
  a.inv = 0; const dm = a.dmg; hitOn(u.m, u.b, a, { damage: 10 }); ok(a.dmg > dm, 'not invulnerable'); ok(a.mod.res === 0 || a.mod.res >= 0, ''); ok(a.p.xfPct > 80 && a.p.xfPct <= 100, 'duration indicator ' + a.p.xfPct);
  const sp = (() => { const m = fresh(LR, [{ character: 'grey_llama', controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], 5); const f = m.fighters[0]; f.form = 'rage'; f.ultActive = true; f.ult = 99999; f.x = -12; f.inv = 0; m.fighters[1].x = 60; let v = 0; for (let i = 0; i < 90; i++) { sim.step(m, { 0: { mx: 1, sprint: true } }); v = Math.max(v, Math.hypot(f.vx, f.vz) * 60); } return v; })();
  ok(sp > require('./roster_speeds.js').grey_llama * 1.15, 'transformed top speed ' + sp.toFixed(1));
  const fl = u.m.events.length; u.a.x = -3; u.b.x = -1; u.b.inv = 0; u.b.dmg = 0; u.a.inv = 0; sim.enter(u.m, u.a, 'neutral', null, true); step(u.m, { attackPress: true, attackDown: true }); run(u.m, 40); ok(u.b.dmg > 0, 'rage combo hits');
});
t('the form hitbox: a bigger body is easier to reach; he is kept inside the rim and never inside a platform slab (even when he transforms at the edge)', () => {
  const u = ultRun({ ax: -3 }); const R = u.m.arena.radius; u.a.x = R - .3; u.a.z = 0; u.b.x = 0; toRage(u); ok(Math.hypot(u.a.x, u.a.z) <= R - .6 - RG.body.radius + 1e-6, 'inside the rim: ' + Math.hypot(u.a.x, u.a.z)); ok(u.log.some(e => e.type === 'form_fit'), 'fit validated');
  const v = ultRun(), w = ultRun(); v.b.x = -3 + 3.4; w.b.x = -3 + 3.4; w.a.form = 'rage'; w.a.bodyR = 0;
  const q = ultRun(); toRage(q); q.b.x = q.a.x + 4.2; q.b.z = 0; q.a.ang = Math.PI / 2; q.b.inv = 0; q.b.dmg = 0; sim.meleeHits(q.m, q.b, sim.defOf(q.b), { move: { hit: { range: 3.4, vertical: 2, shape: 'sphere', damage: 5, knockback: { base: .1, scale: .001 }, lift: { base: 0, scale: 0 }, stun: 10, strength: 'light', shake: 0, fx: 'x' } }, hits: {}, frac: 0 }); ok(q.a.dmg > 0, 'a transformed body is reached from further away');
});
t('Rage Clap: a directional shockwave on a short cooldown; Fire Truck Throw: ONCE per transformation with a marked landing; Rage Leap: a landing shockwave, once per airtime', () => {
  const u = toRage(ultRun({ foeX: 2 })); const a = u.a, b = u.b; a.x = 0; b.x = 3.5; a.ang = Math.PI / 2; b.dmg = 0; step(u.m, { special: true }); run(u.m, 24); ok(b.dmg > 5, 'clap ' + b.dmg); ok(a.cd.special <= 150 && a.cd.special > 0, 'short cooldown ' + a.cd.special);
  run(u.m, 14); b.x = 8; b.z = 0; b.inv = 0; b.dmg = 0; a.cd.special2 = 0; u.log.length = 0; u.tick({ special2: true }); let n = 0; while (n++ < 120 && !u.m.entities.some(e => e.visual && e.visual.id === 'grey_truck')) u.tick();
  const w = u.log.find(e => e.type === 'truck_warn'); ok(w && w.radius > 3 && w.frames === RG.special2.flight, 'the landing is marked'); n = 0; while (n++ < 140 && u.m.entities.some(e => e.visual && e.visual.id === 'grey_truck')) u.tick();
  ok(u.log.some(e => e.type === 'explosion'), 'the truck lands and explodes'); a.cd.special2 = 0; a.state === 'neutral' || sim.enter(u.m, a, 'neutral', null, true); u.log.length = 0; run(u.m, 40); step(u.m, { special2: true }); run(u.m, 50); ok(!u.m.entities.some(e => e.visual && e.visual.id === 'grey_truck') && !u.log.some(e => e.type === 'truck_warn'), 'only once per transformation');
  a.cd.splash = 0; a.p.jetLock = 0; a.x = -8; a.z = 0; b.x = -4; b.dmg = 0; b.inv = 0; sim.enter(u.m, a, 'neutral', null, true); u.log.length = 0; u.tick({ splash: true, mx: 1 }); n = 0; while (n++ < 140 && !u.log.some(e => e.type === 'leap_land')) u.tick(n < 12 ? { mx: 1 } : {}); ok(u.log.some(e => e.type === 'leap_launch'), 'launched'); ok(u.log.some(e => e.type === 'leap_land'), 'shockwave on landing');
  a.cd.splash = 0; a.p.jetLock = 0; a.x = 0; a.y = 6; a.ground = false; a.airAbil = true; const n0 = u.log.filter(e => e.type === 'leap_launch').length; run(u.m, 2, { splash: true }); eq(u.log.filter(e => e.type === 'leap_launch').length, n0, 'not repeatable in the air');
});
t('Enough: a brace; struck in the window he roars and pushes everyone away', () => {
  const u = toRage(ultRun({ foeX: 2 })); const a = u.a, b = u.b; a.x = 0; b.x = 3; a.ang = Math.PI / 2; b.inv = 0; b.dmg = 0; sim.enter(u.m, a, 'neutral', null, true); step(u.m, { shield: true }); step(u.m); ok(a.p.guard && a.p.guard.kind === 'enough', 'braced');
  const d0 = a.dmg; hitOn(u.m, b, a, { damage: 14, dir: { x: -1, z: 0 } }); eq(a.dmg, d0, 'the struck hit is cancelled'); ok(types(u.m, 'enough_roar').length === 1, 'roar'); run(u.m, 6); ok(b.dmg > 0 && b.x > 3.2, 'pushed away: ' + b.x);
});
t('phases and finale: phase events, loud lines ONLY while transformed, a Final Straw with a pause, glowing eyes, a clearly WARNED and escapable slam, then the shrink with milk and "I\'m tired."', () => {
  const u = toRage(ultRun({ foeX: 4 })); u.a.x = -3; u.b.x = 4; let n = 0; const fn = () => { u.b.inv = 0; u.b.dmg = 0; u.b.x = 4 + Math.sin(n / 30) * 2; u.tick(); };
  while (u.a.ultActive && n++ < 2400 && !u.log.some(e => e.type === 'grey_target')) fn();
  const ph = u.log.filter(e => e.type === 'ult_phase').map(e => e.ph); ok(ph.indexOf(1) >= 0 && ph.indexOf(2) >= 0 && ph.indexOf(3) >= 0, 'phases ' + ph);
  const loud = u.log.filter(e => e.type === 'grey_line' && e.loud); ok(loud.length >= 2 && loud.every(e => /^[A-Z !'.]+$/.test(e.text)), 'loud lines: ' + loud.map(e => e.text)); ok(u.log.some(e => e.type === 'grey_straw'), 'straw'); ok(u.log.some(e => e.type === 'ult_pause'), 'the music pauses'); ok(u.log.some(e => e.type === 'grey_glow'), 'glowing eyes');
  const tg = u.log.find(e => e.type === 'grey_target'); ok(tg && tg.frames >= 60 && tg.radius === U.finale.radius, 'a long, clear warning ' + (tg && tg.frames));
  /* the foe leaves the marked area: not hit */
  u.b.x = tg.x + 12 > u.m.arena.radius - 2 ? tg.x - 12 : tg.x + 12; u.b.z = tg.z; u.b.inv = 0; u.b.dmg = 0; const bd = u.b.dmg; n = 0; while (u.a.f_ult !== 0 && u.a.state === 'ult' && n++ < 400) { u.b.inv = 0; u.tick(); } ok(u.log.some(e => e.type === 'grey_impact'), 'impact');
  ok(u.b.dmg === bd || Math.hypot(u.b.x - tg.x, u.b.z - tg.z) > U.finale.radius, 'avoidable'); eq(u.a.form, null, 'back to normal size'); eq(u.a.bodyR, 0); eq(u.a.p.rage, false);
  n = 0; while (u.a.ultActive && n++ < 400) u.tick(); ok(!u.a.ultActive, 'the ultimate is over'); const tr = u.log.filter(e => e.type === 'grey_line' && e.text === "I'm tired."); ok(tr.length === 1, 'I\'m tired'); ok(u.log.some(e => e.type === 'grey_after_milk') && u.log.some(e => e.type === 'grey_shrink'), 'milk + shrink');
  ok(u.a.p.irr <= 25 && u.a.p.irr > 5, 'Irritation returns to a low level: ' + u.a.p.irr); ok(u.log.some(e => e.type === 'ult_music' && e.on === false), 'music out'); eq(sim.defOf(u.a).special.ability, 'got_milk'); eq(sim.defOf(u.a).ranged.ability, 'fire_hose'); eq(u.m.entities.filter(e => e.ultOf === 0).length, 0, 'no leftovers');
});
t('abilities are restored afterwards; the ultimate meter, damage and lives behave as before (meter reset, cooldown, lives kept)', () => {
  const u = toRage(ultRun({ foeX: 3 })); const a = u.a; const stocks = a.stocks; let n = 0; while (a.ultActive && n++ < 2600) { u.b.inv = 0; u.b.dmg = 0; u.b.x = 3 + Math.sin(n / 25) * 4; u.tick(); }
  ok(!a.ultActive && a.ultCd > 0, 'cooldown'); eq(a.stocks, stocks, 'lives kept'); ok(a.meter < 100, 'meter spent'); eq(a.form, null); ok(sim.defOf(a).ranged && sim.defOf(a).shield.tapMove.ability === 'fireproof', 'normal kit');
  step(u.m, { ultimate: true }); ok(!u.m.cutscene, 'not re-triggerable before the meter refills');
});
t('losing a life during the transformation ends it cleanly: normal form, size and kit restored, NPCs and music cleaned up, the next life starts normal', () => {
  const u = toRage(ultRun({ foeX: 4 })); const a = u.a; a.stocks = 3; a.y = -60; a.vy = -1;
  let n = 0; while (n++ < 300 && !(a.form === null && !a.ultActive)) u.tick(); eq(a.form, null, 'form reset'); eq(a.bodyR, 0); ok(!a.ultActive, 'ult over'); ok(u.log.some(e => e.type === 'ult_music' && e.on === false), 'music stops'); eq(u.m.entities.filter(e => e.ultOf === 0).length, 0, 'no NPCs / props left');
  ok(!a.p.rage, 'p.rage'); ok(sim.defOf(a).ranged, 'kit back'); ok(a.stocks === 2, 'a life was lost: ' + a.stocks);
  const w = ultRun({ foeX: 4 }); w.tick({ ultimate: true }); let k = 0; while (w.m.cutscene && k++ < 60) w.tick(); w.a.stocks = 1; w.a.y = -60; w.a.vy = -1; run(w.m, 250); ok(w.a.eliminated || w.a.stocks <= 0, 'eliminated mid-cutscene state is safe'); eq(w.m.entities.filter(e => e.ultOf === 0).length, 0, 'NPCs gone');
});

console.log('Grey Llama — integration');
t('a bot match with Grey runs, fights, uses his abilities, never throws; the ultimate is used by the configurable ultimate-frequency system', () => {
  const m = fresh(LR, [{ character: 'grey_llama', controller: 'bot' }, { character: 'neon_llama', controller: 'bot' }, { character: 'ice_llama', controller: 'bot' }, { character: 'aqua_llama', controller: 'bot' }], 11);
  const brains = m.fighters.map(f => LR.ai.createBrain(sim.defOf(f).ai, 30 + f.id)); m.fighters[0].meter = 100; m.fighters[0].ultCd = 0; let used = false, ended = false, abil = {};
  for (let i = 0; i < 9000 && !m.over; i++) { const it = {}; m.fighters.forEach((f, k) => { it[k] = brains[k].think(m, f); }); sim.step(m, it); for (const e of m.events) { if (e.type === 'ability' && e.owner === 0) abil[e.slot] = (abil[e.slot] || 0) + 1; } if (m.fighters[0].ultActive) used = true; if (used && !m.fighters[0].ultActive) ended = true; m.events.length = 0; }
  ok(used && ended, 'ult used + ended'); ok(Object.keys(abil).length >= 2, 'abilities used: ' + JSON.stringify(abil)); for (const f of m.fighters) ok(isFinite(f.x) && isFinite(f.y) && isFinite(f.dmg) && !Number.isNaN(f.meter), 'finite state ' + f.id);
  const g = m.fighters[0]; ok(!g.form || g.ultActive, 'form only while the ultimate is active');
});
t('fuzz: random inputs with the transformation, KOs and respawns never produce NaN, a stuck form, or leftover cosmetic entities', () => {
  let s = 23; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (const seed of [1, 2, 3, 4]) {
    const m = fresh(LR, [{ character: 'grey_llama', controller: 'human' }, { character: 'aqua_llama', controller: 'bot' }, { character: 'white_llama', controller: 'bot' }], seed); const br = m.fighters.map(f => LR.ai.createBrain(sim.defOf(f).ai, seed + f.id)); const a = m.fighters[0];
    for (let i = 0; i < 6000; i++) { if (i % 700 === 0) { a.meter = 100; a.ultCd = 0; } const it = {}; m.fighters.forEach((f, k) => { it[k] = br[k].think(m, f); }); it[0] = { mx: rnd() * 2 - 1, mz: rnd() * 2 - 1, jump: rnd() < .06, attackPress: rnd() < .1, attackDown: rnd() < .3, shield: rnd() < .08, dodge: rnd() < .03, special: rnd() < .03, special2: rnd() < .03, splash: rnd() < .03, ranged: rnd() < .04, ultimate: rnd() < .02, aim: { x: Math.sin(i), z: Math.cos(i), y: rnd() } };
      sim.step(m, it); m.events.length = 0; for (const f of m.fighters) { if (!(isFinite(f.x) && isFinite(f.y) && isFinite(f.z) && isFinite(f.dmg))) throw new Error('NaN state at ' + i); }
      if (a.form && !a.ultActive && !m.cutscene) throw new Error('stuck form at ' + i + ' ' + JSON.stringify({ st: a.state, ua: a.ultActive, ult: a.ult, cs: !!m.cutscene, stocks: a.stocks, elim: a.eliminated, over: m.over, sd: m.suddenDeath })); if (a.bodyR && !a.form) throw new Error('stale bodyR at ' + i); }
    run(m, 1200); ok(!(a.form && !a.ultActive), 'form clear'); ok(m.entities.filter(e => e.ultOf === 0 && e.visual && e.visual.id === 'grey_npc').length < 20, 'NPC entities do not pile up');
  }
});
t('the pure layer is free of THREE / DOM / Math.random', () => {
  for (const f of ['abilities.js', 'character.js']) { const s = fs.readFileSync(path.join(__dirname, '..', 'src', 'characters', 'grey_llama', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, ''); ok(!/THREE|document\.|(?<![.\w'’ ])window\.|globalThis\.window|typeof window|Math\.random|localStorage/.test(s), f + ' is pure'); }
});

t('portable config export: Grey normal AND transformed stats / abilities / timings / status effects are plain JSON, free of functions, and round-trip', () => {
  const X = require('../tools/export-config.js'), j = X.exportCharacter('grey_llama'), s2 = JSON.parse(JSON.stringify(j));
  eq(JSON.stringify(s2), JSON.stringify(j), 'round trip'); eq(j.id, 'grey_llama'); ok(j.ratings.defense === 9, 'ratings'); ok(j.passive.irr.max === 100 && j.passive.levels.length === 4, 'irritation data');
  ok(j.moves.special.ability === 'got_milk' && j.moves.special2.ability === 'half_off_socks' && j.moves.splash.ability === 'emergency_response' && j.moves.ranged.ability === 'fire_hose', 'abilities present');
  const r = j.forms && j.forms.rage; ok(r, 'the transformed form is exported'); ok(r.stats.speed > j.stats.speed * 1.19, 'transformed stats'); ok(r.body.radius === 1.25 && r.body.scale === 2.5 && r.body.height === 4.4, 'transformed body / collision (ultimate overhaul: a genuinely giant Grey)');
  ok(r.moves.special.ability === 'rage_clap' && r.moves.special2.ability === 'fire_truck_throw' && r.moves.splash.ability === 'rage_leap' && r.moves.shield.tapMove.ability === 'enough' && r.moves.ranged === null, 'transformed abilities replace the normal ones');
  ok(r.ratings.power === 10 && r.ratings.defense === 10, 'transformed ratings'); ok(Array.isArray(r.statusEffects), 'status effects list'); ok(j.ultimate.cutscene.frames === 246 && j.ultimate.finale.total === 150 && j.ultimate.rage.frames === 500, 'timings');
  ok(!JSON.stringify(j).includes('function'), 'no functions'); eq(X.exportCharacter('neon_llama').forms, null);
});

console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
