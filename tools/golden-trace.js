/* Golden traces for the Unreal port:  node tools/golden-trace.js [outDir]
   Runs fixed scenarios through the browser simulation (the reference implementation) and records, every frame, the inputs that were fed
   in and the state that came out. The C++ rules engine (llama-royale-unreal: Source/LlamaCore) replays the same inputs and must reproduce
   the same state frame by frame. That is how each ported system is checked without Unreal.
   A scenario = { name, arena, seed, roster, frames, script }. `script(frame, fighter, rnd)` returns that fighter's intent (or null);
   `rnd` is a private LCG so the inputs are fixed and stored in the trace (the C++ side never re-generates them).
   Each phase of the port adds scenarios here (foundation = movement only; combat, abilities and characters come later). */
const fs = require('fs'), path = require('path');
const { load, fresh } = require('../tests/harness.js');
const LR = load(), sim = LR.sim;

const r6 = v => (typeof v === 'number' ? (Math.round(v * 1e9) / 1e9) + 0 : v);           // + 0 turns -0 into 0: JSON cannot carry -0, so the inputs fed in must not contain it
const FIELDS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'kx', 'kz', 'ang', 'faceWant', 'atkAng', 'state', 'ground', 'jumps', 'coyote', 'sprinting', 'runT', 'stocks', 'dmg', 'inv', 'blink', 'down', 'meter', 'idleT', 'djT',
  'stun', 'sh', 'hitstop', 'chain', 'launched', 'comboIdx', 'comboWindow', 'chargeT', 'shieldT', 'dodgeCd', 'holdTarget', 'heldBy',
  'ult', 'ultActive', 'splashT', 'airAbil', 'mhitT'];
const snap = f => { const o = {}; for (const k of FIELDS) o[k] = r6(f[k]); o.cdR = f.cd.ranged; o.cdS = f.cd.special; o.cdP = f.cd.splash; o.heat = f.p.heat == null ? null : r6(f.p.heat); return o; };
/* phase 2b: entities (id, position, life) and emitters / cutscene progress */
const ents = m => m.entities.map(e => [e.id, r6(e.x), r6(e.y), r6(e.z), e.life == null ? null : e.life]);

/* --- input scripts (movement / jumping only for the foundation phase) --- */
const circle = (fr, f) => fr < 20 ? null : { mx: Math.sin(fr * .03), mz: Math.cos(fr * .03) };
function wander(fr, f, rnd, st) {
  if (!st.t || fr >= st.t) { st.t = fr + 10 + Math.floor(rnd() * 50); const a = rnd() * Math.PI * 2, mag = rnd() < .2 ? 0 : (rnd() < .3 ? .4 : 1); st.mx = Math.sin(a) * mag; st.mz = Math.cos(a) * mag; }
  return { mx: st.mx, mz: st.mz, jump: rnd() < .03 };
}
function hopper(fr, f, rnd, st) { const j = fr % 70 === 10 || fr % 70 === 28; return { mx: fr % 300 < 150 ? -.8 : .7, mz: .2, jump: j }; }
function walkOff(fr, f) { return { mx: 1, mz: 0, jump: fr % 400 === 380 }; }

/* --- combat scripts (phase 2): every input a human can press except abilities and the ultimate --- */
const toward = (f, m, id) => { const o = m.fighters[id]; const dx = o.x - f.x, dz = o.z - f.z, l = Math.hypot(dx, dz) || 1; return { mx: dx / l, mz: dz / l, d: l }; };
function comboer(fr, f, rnd, st, m) { const t = toward(f, m, 1); if (t.d > 2.2) return { mx: t.mx, mz: t.mz }; const p = fr % 7 === 0; return { attackPress: p, attackDown: p }; }
function charger(fr, f, rnd, st, m) {               // holds attack for 0..110 frames, sometimes latching an up / down heavy
  const t = toward(f, m, 1);
  if (!st.hold) { if (t.d > 2.4 && f.state === 'neutral') return { mx: t.mx, mz: t.mz }; if (f.state !== 'neutral') return null; st.hold = 1 + Math.floor(rnd() * 110); st.k = 0; st.latch = rnd(); }
  st.k++; const n = { attackDown: true, attackPress: st.k === 1 };
  if (st.k === 20 && st.latch < .25) n.jump = true; else if (st.k === 20 && st.latch < .5) n.slam = true;
  if (st.k >= st.hold) { st.hold = 0; n.attackDown = false; n.attackPress = false; }
  return n;
}
function shielder(fr, f, rnd, st) { const ph = fr % 240; if (ph < 150) return { shield: true }; if (ph === 170) return { dodge: true, mx: rnd() - .5, mz: rnd() - .5 }; if (ph === 200) return { shield: true }; return null; }
function grabber(fr, f, rnd, st, m) { const t = toward(f, m, 1); if (t.d > 1.4) return { mx: t.mx, mz: t.mz }; const p = fr % 50; return { grab: p === 0, attackPress: p === 30, mx: p > 25 && p < 35 ? 1 : 0 }; }
function aerial(fr, f, rnd, st, m) {
  const p = fr % 120, t = toward(f, m, 1);
  if (p < 40) return { mx: t.mx * .6, mz: t.mz * .6, jump: p === 2 || p === 18 };
  if (p === 24) return { attackPress: true, attackDown: true };
  if (p === 60) return { jump: true }; if (p === 66) return { attackPress: true, attackDown: true, shield: true };
  if (p > 66 && p < 90) return { attackDown: true, shield: true };
  if (p === 95) return { jump: true }; if (p === 105) return { slam: true };
  return null;
}
function brawler(fr, f, rnd, st, m) {                 // random combat fuzz (no abilities / ultimate)
  if (!st.t || fr >= st.t) {
    st.t = fr + 4 + Math.floor(rnd() * 30); const r = rnd(); const tgt = m.fighters[(f.id + 1 + Math.floor(rnd() * 3)) % m.fighters.length], t = toward(f, m, tgt.id);
    st.n = r < .3 ? { mx: t.mx, mz: t.mz } : r < .45 ? { attackPress: true, attackDown: true } : r < .55 ? { attackDown: true, hold: 1 } : r < .63 ? { shield: true } : r < .7 ? { dodge: true, mx: rnd() - .5, mz: rnd() - .5 } : r < .77 ? { grab: true } : r < .85 ? { jump: true, mx: t.mx, mz: t.mz } : r < .9 ? { slam: true } : { mx: rnd() * 2 - 1, mz: rnd() * 2 - 1, attackPress: rnd() < .3 };
    st.first = true;
  }
  const n = Object.assign({}, st.n); if (!st.first) { delete n.attackPress; delete n.jump; delete n.dodge; delete n.grab; delete n.slam; } st.first = false; delete n.hold;
  if (st.n.hold) n.attackPress = false;
  return n;
}

/* --- ability scripts (phase 2b / 3): random fuzz that also presses Q / E / G / V / F --- */
function caster(fr, f, rnd, st, m) {
  if (!st.t || fr >= st.t) {
    st.t = fr + 4 + Math.floor(rnd() * 26); const r = rnd(); const tgt = m.fighters[(f.id + 1 + Math.floor(rnd() * (m.fighters.length - 1))) % m.fighters.length], t = toward(f, m, tgt.id);
    st.n = r < .28 ? { mx: t.mx, mz: t.mz } : r < .4 ? { attackPress: true, attackDown: true } : r < .48 ? { ranged: true, aim: { x: r6(t.mx), y: 0, z: r6(t.mz) } } : r < .56 ? { splash: true } : r < .63 ? { special: true, mx: t.mx, mz: t.mz }
      : r < .67 ? { special2: true } : r < .71 ? { ultimate: true } : r < .76 ? { shield: true } : r < .8 ? { dodge: true, mx: rnd() - .5, mz: rnd() - .5 } : r < .85 ? { jump: true, mx: t.mx, mz: t.mz } : r < .9 ? { attackDown: true, hold: 1 } : r < .94 ? { grab: true } : { mx: rnd() * 2 - 1, mz: rnd() * 2 - 1 };
    st.first = true;
  }
  const n = Object.assign({}, st.n); if (!st.first) for (const k of ['attackPress', 'jump', 'dodge', 'grab', 'slam', 'ranged', 'splash', 'special', 'special2', 'ultimate']) delete n[k]; st.first = false; delete n.hold;
  if (st.n.hold) n.attackPress = false;
  return n;
}

/* --- coverage scripts: reach the rarer branches (perfect dodges, techs, full charges, idle gestures, ability spam) --- */
function dodger(fr, f, rnd, st, m) {               // perfect-dodges attacks that are about to land, otherwise pokes
  for (const o of m.fighters) if (o !== f && o.state === 'attack' && o.act && o.act.t >= 2 && o.act.t <= 6 && Math.hypot(o.x - f.x, o.z - f.z) < 3.2) return { dodge: true };
  const t = toward(f, m, (f.id + 1) % m.fighters.length); if (t.d > 2.4) return { mx: t.mx, mz: t.mz };
  return fr % 23 === 0 ? { attackPress: true, attackDown: true } : null;
}
function techer(fr, f, rnd, st, m) {               // taps shield while launched (ground / wall techs), otherwise casts
  if (f.state === 'hitstun') return { shield: fr % 4 < 2 };
  return caster(fr, f, rnd, st, m);
}
function fullCharger(fr, f, rnd, st, m) {          // walks in, then holds attack to (past) a full charge
  const t = toward(f, m, (f.id + 1) % m.fighters.length);
  if (!st.k) { if (t.d > 2.2 || f.state !== 'neutral') return { mx: t.mx, mz: t.mz }; st.k = 1; }
  st.k++; if (st.k > 170) { st.k = 0; return null; }
  return { attackDown: true, attackPress: st.k === 2, mx: t.mx * .01, mz: t.mz * .01 };
}
function rangedHolder(fr, f, rnd, st, m) {         // holds ranged (charged shots) toward the next fighter
  const t = toward(f, m, (f.id + 1) % m.fighters.length), ph = fr % 200;
  return { rangedDown: ph < 160, ranged: ph === 0, aim: { x: r6(t.mx), y: 0, z: r6(t.mz) }, mx: ph >= 160 ? t.mx : 0, mz: ph >= 160 ? t.mz : 0 };
}
function spammer(fr, f, rnd, st, m) {              // special / special2 / splash on cooldown, aimed at the next fighter
  const t = toward(f, m, (f.id + 1) % m.fighters.length), k = fr % 30;
  return { special: k === 0, special2: k === 10, splash: k === 20, mx: k > 25 ? t.mx : 0, mz: k > 25 ? t.mz : 0, aim: { x: r6(t.mx), y: 0, z: r6(t.mz) } };
}

const SCENARIOS = [
  { name: 'walk_circle', arena: 'default', seed: 7, roster: ['training_dummy', 'training_dummy'], frames: 360, scripts: [circle, null] },
  { name: 'jump_platforms', arena: 'default', seed: 11, roster: ['training_dummy', 'training_dummy'], frames: 600, scripts: [hopper, null] },
  { name: 'walk_off_respawn', arena: 'default', seed: 3, roster: ['training_dummy', 'training_dummy', 'training_dummy'], frames: 1500, scripts: [walkOff, null, walkOff] },
  { name: 'wander_4', arena: 'default', seed: 21, roster: ['training_dummy', 'training_dummy', 'training_dummy', 'training_dummy'], frames: 3000, scripts: [wander, wander, wander, wander] },
  /* phase 2: combat core */
  { name: 'combat_combo', arena: 'default', seed: 5, roster: ['training_dummy', 'training_dummy'], frames: 900, scripts: [comboer, null] },
  { name: 'combat_charge', arena: 'default', seed: 6, roster: ['training_dummy', 'training_dummy'], frames: 1500, scripts: [charger, null] },
  { name: 'combat_shield', arena: 'default', seed: 8, roster: ['training_dummy', 'training_dummy'], frames: 1200, scripts: [comboer, shielder] },
  { name: 'combat_shield_charge', arena: 'default', seed: 9, roster: ['training_dummy', 'training_dummy'], frames: 1200, scripts: [charger, shielder] },
  { name: 'combat_grab', arena: 'default', seed: 10, roster: ['training_dummy', 'training_dummy'], frames: 900, scripts: [grabber, null] },
  { name: 'combat_aerial', arena: 'default', seed: 12, roster: ['training_dummy', 'training_dummy'], frames: 1200, scripts: [aerial, null] },
  { name: 'combat_brawl_4', arena: 'default', seed: 31, roster: ['training_dummy', 'training_dummy', 'training_dummy', 'training_dummy'], frames: 5000, scripts: [brawler, brawler, brawler, brawler] },
  { name: 'combat_brawl_crit', arena: 'default', seed: 44, crit: true, roster: ['training_dummy', 'training_dummy', 'training_dummy'], frames: 5000, scripts: [brawler, brawler, brawler] },
  /* phase 3: Black Llama (projectile, ladder, reactor vent, heat, NKJ tornado ultimate). instantUlt keeps the meter full for humans. */
  { name: 'black_kit', arena: 'default', seed: 51, roster: ['black_llama', 'training_dummy'], frames: 3000, scripts: [caster, null] },
  { name: 'black_ult', arena: 'default', seed: 52, cfg: { instantUlt: true }, roster: ['black_llama', 'training_dummy', 'training_dummy'], frames: 2400, scripts: [caster, wander, wander] },
  { name: 'black_brawl', arena: 'default', seed: 53, cfg: { instantUlt: true }, roster: ['black_llama', 'black_llama', 'training_dummy', 'training_dummy'], frames: 6000, scripts: [caster, caster, brawler, brawler] },
  /* Blue Llama (bean grenade + puddles, officer down tackle, indecent exposure passive, bean cannon ultimate) */
  { name: 'blue_kit', arena: 'default', seed: 61, roster: ['blue_llama', 'training_dummy'], frames: 3000, scripts: [caster, brawler] },
  { name: 'blue_ult', arena: 'default', seed: 62, cfg: { instantUlt: true }, roster: ['blue_llama', 'training_dummy', 'training_dummy'], frames: 2400, scripts: [caster, wander, wander] },
  { name: 'blue_brawl', arena: 'default', seed: 63, cfg: { instantUlt: true }, roster: ['blue_llama', 'black_llama', 'blue_llama', 'training_dummy'], frames: 6000, scripts: [caster, caster, caster, brawler] },
  /* Orange Llama (buzz meter passive + chuckles, cold one, beer barrage, drunken stumble, Liquid Courage brace, Dannyverse crowd ultimate) */
  { name: 'orange_kit', arena: 'default', seed: 71, roster: ['orange_llama', 'training_dummy'], frames: 3600, scripts: [caster, brawler] },
  { name: 'orange_ult', arena: 'default', seed: 72, cfg: { instantUlt: true }, roster: ['orange_llama', 'training_dummy', 'training_dummy'], frames: 2600, scripts: [caster, wander, brawler] },
  { name: 'orange_brawl', arena: 'default', seed: 73, cfg: { instantUlt: true }, roster: ['orange_llama', 'blue_llama', 'orange_llama', 'black_llama'], frames: 6000, scripts: [caster, caster, caster, caster] },
  { name: 'neon_kit', arena: 'default', seed: 81, roster: ['neon_llama', 'training_dummy'], frames: 3600, scripts: [caster, brawler] },
  { name: 'neon_ult', arena: 'default', seed: 82, cfg: { instantUlt: true }, roster: ['neon_llama', 'training_dummy', 'training_dummy'], frames: 3600, scripts: [caster, wander, brawler] },
  { name: 'neon_brawl', arena: 'default', seed: 83, cfg: { instantUlt: true }, roster: ['neon_llama', 'orange_llama', 'neon_llama', 'blue_llama'], frames: 6000, scripts: [caster, caster, caster, caster] },
  { name: 'green_kit', arena: 'default', seed: 91, roster: ['green_llama', 'training_dummy'], frames: 3600, scripts: [caster, brawler] },
  { name: 'green_ult', arena: 'default', seed: 92, cfg: { instantUlt: true }, roster: ['green_llama', 'training_dummy', 'training_dummy'], frames: 3000, scripts: [caster, wander, brawler] },
  { name: 'green_brawl', arena: 'default', seed: 93, cfg: { instantUlt: true }, roster: ['green_llama', 'neon_llama', 'green_llama', 'orange_llama'], frames: 6000, scripts: [caster, caster, caster, caster] },
  { name: 'white_kit', arena: 'default', seed: 101, roster: ['white_llama', 'training_dummy'], frames: 3600, scripts: [caster, brawler] },
  { name: 'white_ult', arena: 'default', seed: 102, cfg: { instantUlt: true }, roster: ['white_llama', 'training_dummy', 'training_dummy'], frames: 3000, scripts: [caster, wander, brawler] },
  { name: 'white_brawl', arena: 'default', seed: 103, cfg: { instantUlt: true }, roster: ['white_llama', 'green_llama', 'white_llama', 'neon_llama'], frames: 6000, scripts: [caster, caster, caster, caster] },
  { name: 'red_kit', arena: 'default', seed: 111, roster: ['red_llama', 'training_dummy'], frames: 3600, scripts: [caster, brawler] },
  { name: 'red_ult', arena: 'default', seed: 112, cfg: { instantUlt: true }, roster: ['red_llama', 'training_dummy', 'training_dummy'], frames: 3000, scripts: [caster, wander, brawler] },
  { name: 'red_brawl', arena: 'default', seed: 113, cfg: { instantUlt: true }, roster: ['red_llama', 'white_llama', 'red_llama', 'green_llama'], frames: 6000, scripts: [caster, caster, caster, caster] },
  { name: 'gold_kit', arena: 'default', seed: 121, roster: ['gold_llama', 'training_dummy'], frames: 3600, scripts: [caster, brawler] },
  { name: 'gold_ult', arena: 'default', seed: 122, cfg: { instantUlt: true }, roster: ['gold_llama', 'training_dummy', 'training_dummy'], frames: 3000, scripts: [caster, wander, brawler] },
  { name: 'gold_brawl', arena: 'default', seed: 123, cfg: { instantUlt: true }, roster: ['gold_llama', 'red_llama', 'gold_llama', 'white_llama'], frames: 6000, scripts: [caster, caster, caster, caster] },
  { name: 'grey_kit', arena: 'default', seed: 131, roster: ['grey_llama', 'training_dummy'], frames: 3600, scripts: [caster, brawler] },
  { name: 'grey_ult', arena: 'default', seed: 132, cfg: { instantUlt: true }, roster: ['grey_llama', 'training_dummy', 'training_dummy'], frames: 3600, scripts: [caster, wander, brawler] },
  { name: 'grey_brawl', arena: 'default', seed: 133, cfg: { instantUlt: true }, roster: ['grey_llama', 'gold_llama', 'grey_llama', 'red_llama'], frames: 6000, scripts: [caster, caster, caster, caster] },
  { name: 'clear_kit', arena: 'default', seed: 141, roster: ['blank_llama', 'training_dummy'], frames: 3600, scripts: [caster, brawler] },
  { name: 'clear_ult', arena: 'default', seed: 142, cfg: { instantUlt: true }, roster: ['blank_llama', 'red_llama', 'training_dummy'], frames: 3600, scripts: [caster, wander, brawler] },
  { name: 'clear_brawl', arena: 'default', seed: 143, cfg: { instantUlt: true }, roster: ['blank_llama', 'grey_llama', 'blank_llama', 'red_llama'], frames: 6000, scripts: [caster, caster, caster, caster] },
  { name: 'clear_tick', arena: 'default', seed: 144, roster: ['blank_llama', 'training_dummy'], frames: 1800, scripts: [comboer, wander] },
  { name: 'aqua_kit', arena: 'default', seed: 151, roster: ['aqua_llama', 'training_dummy'], frames: 3600, scripts: [caster, brawler] },
  { name: 'aqua_ult', arena: 'default', seed: 152, cfg: { instantUlt: true }, roster: ['aqua_llama', 'training_dummy', 'training_dummy'], frames: 3000, scripts: [caster, wander, brawler] },
  { name: 'aqua_brawl', arena: 'default', seed: 153, cfg: { instantUlt: true }, roster: ['aqua_llama', 'blank_llama', 'aqua_llama', 'grey_llama'], frames: 6000, scripts: [caster, caster, caster, caster] },
  { name: 'ice_kit', arena: 'default', seed: 161, roster: ['ice_llama', 'training_dummy'], frames: 3600, scripts: [caster, brawler] },
  { name: 'ice_ult', arena: 'default', seed: 162, cfg: { instantUlt: true }, roster: ['ice_llama', 'training_dummy', 'training_dummy'], frames: 3200, scripts: [caster, wander, brawler] },
  { name: 'ice_brawl', arena: 'default', seed: 163, cfg: { instantUlt: true }, roster: ['ice_llama', 'aqua_llama', 'ice_llama', 'gold_llama'], frames: 6000, scripts: [caster, caster, caster, caster] },
  { name: 'fall_kit', arena: 'default', seed: 171, roster: ['fall_llama', 'training_dummy'], frames: 3600, scripts: [caster, brawler] },
  { name: 'fall_ult', arena: 'default', seed: 172, cfg: { instantUlt: true }, roster: ['fall_llama', 'blue_llama', 'training_dummy'], frames: 3400, scripts: [caster, wander, brawler] },
  { name: 'fall_brawl', arena: 'default', seed: 173, cfg: { instantUlt: true }, roster: ['fall_llama', 'ice_llama', 'fall_llama', 'blank_llama'], frames: 6000, scripts: [caster, caster, caster, caster] },
  /* AI (ai/brain.js): every fighter is a seeded bot. The C++ port recomputes each bot's intent from the match state and must match the recorded one */
  { name: 'bot_ffa_a', arena: 'default', seed: 181, roster: ['black_llama', 'blue_llama', 'neon_llama', 'orange_llama'], frames: 3600, crit: true, brains: [{}, {}, {}, {}] },
  { name: 'bot_ffa_b', arena: 'default', seed: 182, roster: ['gold_llama', 'red_llama', 'green_llama', 'white_llama'], frames: 3600, crit: true, brains: [{ difficulty: 'easy' }, {}, { difficulty: 'hard' }, { difficulty: 'expert' }] },
  { name: 'bot_ffa_c', arena: 'default', seed: 183, roster: ['aqua_llama', 'ice_llama', 'grey_llama', 'blank_llama'], frames: 3600, crit: true, brains: [{ difficulty: 'hard' }, { difficulty: 'hard' }, { difficulty: 'expert' }, {}] },
  { name: 'bot_ffa_d', arena: 'default', seed: 184, roster: ['fall_llama', 'gold_llama', 'red_llama', 'neon_llama'], frames: 3600, crit: true, brains: [{ difficulty: 'expert' }, { behavior: 'defensive' }, { behavior: 'aggressive' }, { difficulty: 'easy' }] },
  /* Kahler Farms (sim/props.js + sim/farm.js): destructible props, private platform list, Farm Chaos hazards (high), respawn danger */
  { name: 'kahler_bots_4', arena: 'kahler_farms', size: 'standard', farmChaos: 'high', seed: 191, roster: ['blue_llama', 'gold_llama', 'aqua_llama', 'black_llama'], frames: 6000, crit: true, brains: [{}, { difficulty: 'hard' }, {}, { difficulty: 'expert' }] },
  { name: 'kahler_bots_2', arena: 'kahler_farms', size: 'compact', farmChaos: 'high', seed: 192, roster: ['red_llama', 'ice_llama'], frames: 6000, crit: true, brains: [{ difficulty: 'hard' }, { difficulty: 'hard' }] },
  { name: 'kahler_brawl', arena: 'kahler_farms', size: 'standard', farmChaos: 'normal', seed: 193, cfg: { instantUlt: true }, roster: ['orange_llama', 'neon_llama', 'white_llama', 'green_llama'], frames: 5000, scripts: [caster, caster, caster, caster] },
  /* sim/results.js: matches that END (stocks, time + sudden death, teams); the trace carries m.final */
  { name: 'res_stock_ffa', arena: 'default', seed: 201, roster: ['black_llama', 'blue_llama', 'orange_llama'], frames: 20000, crit: true, brains: [{ difficulty: 'expert' }, {}, { difficulty: 'easy' }] },
  { name: 'res_time_ffa', arena: 'default', seed: 202, cfg: { timeFrames: 1500 }, roster: ['gold_llama', 'red_llama', 'green_llama', 'white_llama'], frames: 9000, crit: true, brains: [{}, {}, {}, {}] },
  { name: 'res_teams', arena: 'default', seed: 203, teams: [1, 1, 2, 2], roster: ['aqua_llama', 'ice_llama', 'grey_llama', 'neon_llama'], frames: 20000, crit: true, brains: [{ difficulty: 'hard' }, { difficulty: 'hard' }, {}, {}] },
  { name: 'res_time_teams', arena: 'default', seed: 204, teams: [1, 2, 1, 2], cfg: { timeFrames: 1200, suddenDeath: false }, roster: ['fall_llama', 'blank_llama', 'black_llama', 'blue_llama'], frames: 4000, crit: true, brains: [{}, {}, {}, {}] },
  { name: 'bot_train', arena: 'default', seed: 185, roster: ['training_dummy', 'black_llama', 'blue_llama'], frames: 1800, brains: [{ behavior: 'stationary' }, { behavior: 'aggressive' }, { difficulty: 'expert', behavior: 'defensive' }] }
];

/* coverage: all-bot instant-ultimate brawls found by sweeping seeds for event types no other trace produces (citations, shelf block, heat vent, perfect counters) */
const SWEEP_CHARS = ['black_llama', 'blue_llama', 'neon_llama', 'orange_llama', 'gold_llama', 'red_llama', 'green_llama', 'white_llama', 'aqua_llama', 'ice_llama', 'grey_llama', 'blank_llama', 'fall_llama'];
function sweep(s, v2) {
  const roster = [0, 1, 2, 3].map(i => SWEEP_CHARS[(s * 3 + i * 5) % 13]);
  const brains = roster.map((c, i) => v2 ? { difficulty: ['expert', 'hard', 'easy', 'expert'][(i + s) % 4], behavior: (i + s) % 3 === 0 ? 'aggressive' : (i + s) % 5 === 0 ? 'defensive' : undefined }
    : { difficulty: ['expert', 'hard', 'normal', 'expert'][i], behavior: i === 3 ? 'aggressive' : undefined });
  return { name: 'cov_' + s, arena: 'default', seed: 300 + s, cfg: { instantUlt: true }, roster, frames: 5000, crit: true, brains };
}
SCENARIOS.push(sweep(3), sweep(4), sweep(14), sweep(83, true));
/* fuzz: random all-bot matches (2-4 fighters, both arenas, farm chaos, mixed difficulties). These found the per-form directional heavies bug */
function fuzz(s, arena) {
  const n = 2 + s % 3, roster = [...Array(n)].map((_, i) => SWEEP_CHARS[(s * 7 + i * 4) % 13]);
  return { name: 'fuzz_' + s, arena, size: arena === 'default' ? undefined : (s % 2 ? 'standard' : 'compact'), farmChaos: arena === 'default' ? undefined : ['low', 'normal', 'high'][s % 3],
    seed: 1000 + s, cfg: { instantUlt: s % 2 === 0 }, roster, frames: 6000, crit: s % 4 !== 0, brains: roster.map((c, i) => ({ difficulty: ['easy', 'normal', 'hard', 'expert'][(s + i) % 4], behavior: (s + i) % 6 === 0 ? 'aggressive' : undefined })) };
}
/* rare branches found by hunting seeds for event types no other trace produces (taunts, gestures, fidgets, sudden death, empowered
   meters, rivalry hits, Shelf Smash shatter, charged-shot full, Authority spend, techs ...) */
const idleScript = () => null, taunter = fr => fr % 400 === 50 ? { taunt: true } : null;
function hunt(s) {
  const n = 2 + s % 3, roster = [...Array(n)].map((_, i) => SWEEP_CHARS[(s * 5 + i * 7 + (s >> 3)) % 13]), mode = s % 4;
  const cfg = { instantUlt: s % 2 === 0 }; if (s % 5 === 0) cfg.timeFrames = 1800;
  return { name: 'hunt_' + s, arena: 'default', seed: 7000 + s, cfg, roster, frames: 7000, crit: true,
    brains: roster.map((c, i) => mode === 0 || (mode === 2 && i > 0) ? { difficulty: ['hard', 'expert'][i % 2], behavior: i % 2 ? 'aggressive' : undefined } : null),
    scripts: roster.map((c, i) => mode === 1 || (mode === 3 && i > 0) ? caster : mode === 2 && i === 0 ? idleScript : mode === 3 && i === 0 ? taunter : null) };
}
function kit(s, shift) {
  const modes = [dodger, techer, fullCharger, rangedHolder, spammer, null], mode = modes[Math.floor(s / 13) % 6], c = SWEEP_CHARS[s % 13], opp = SWEEP_CHARS[(s * 7 + 3 + (shift || 0)) % 13];
  return { name: 'kit_' + s, arena: 'default', seed: 9000 + s, cfg: { instantUlt: false }, roster: [c, opp], frames: 6000, crit: true,
    brains: [null, mode ? { difficulty: 'expert', behavior: 'aggressive' } : null], scripts: [mode, null] };
}
SCENARIOS.push(...[3, 11, 29, 31, 34, 35, 58, 63, 103, 111, 113].map(hunt), ...[5, 6, 10, 37, 51, 57, 70, 71, 73, 94].map(s => kit(s)), kit(345, 4));
/* online: the inputs travel in the lockstep wire format (6 integers per fighter); bots on the host are packed too */
SCENARIOS.push(Object.assign(fuzz(60, 'kahler_farms'), { name: 'online_bots', online: true }), Object.assign(fuzz(61, 'default'), { name: 'online_mixed', online: true, scripts: [caster, null, caster], brains: [null, { difficulty: 'hard' }, null] }));
/* the SHIPPED settings (pacing 'default', what the game and the Unity runner use), both arenas, bots + casters */
function shipped(s) {
  const n = 2 + s % 5, roster = [...Array(n)].map((_, i) => SWEEP_CHARS[(s * 3 + i * 5 + (s >> 1)) % 13]), arena = s % 2 ? 'kahler_farms' : 'default';
  const sc = { name: 'shipped_' + s, shipped: true, arena, size: arena === 'default' ? undefined : 'auto', farmChaos: arena === 'default' ? undefined : ['off', 'low', 'normal', 'high'][s % 4], seed: 20000 + s,
    cfg: { instantUlt: s % 3 === 0 }, roster, frames: 6000, crit: s % 2 === 0,
    brains: roster.map((c, i) => (i + s) % 3 !== 0 ? { difficulty: ['easy', 'normal', 'hard', 'expert'][(s + i) % 4] } : null), scripts: roster.map((c, i) => (i + s) % 3 === 0 ? caster : null) };
  if (arena === 'default') delete sc.size;
  return sc;
}
SCENARIOS.push(shipped(2), shipped(3), shipped(8), shipped(11));
SCENARIOS.push(fuzz(8, 'default'), fuzz(16, 'default'), fuzz(38, 'default'), fuzz(42, 'kahler_farms'), fuzz(53, 'kahler_farms'));

function record(sc) {
  const m = sc.shipped ? LR.sim.createMatch({ arena: sc.arena, ruleset: 'ffa', seed: sc.seed, roster: sc.roster.map((c, i) => ({ character: c, controller: 'human', team: sc.teams ? sc.teams[i] : 0 })),   // the shipped settings (pacing 'default')
      match: sc.farmChaos ? { farmChaos: sc.farmChaos, arenaSize: sc.size } : {} })
    : sc.farmChaos ? LR.sim.createMatch({ arena: sc.arena, ruleset: 'ffa', seed: sc.seed, roster: sc.roster.map(c => ({ character: c, controller: 'human' })),
    match: { preset: 'custom', tuning: { knockbackBase: 1, knockbackGrowth: 1 }, farmChaos: sc.farmChaos, arenaSize: sc.size } }) : fresh(LR, sc.roster.map((c, i) => ({ character: c, controller: 'human', team: sc.teams ? sc.teams[i] : 0 })), sc.seed);
  if (sc.farmChaos || sc.shipped) m.critAt = 1e12;
  if (sc.crit) m.critAt = null;                                        // finishing blows ON (tests/harness.js turns them off)
  if (sc.cfg) m.cfg = Object.assign({}, m.cfg, sc.cfg);
  let st = sc.seed * 7919 + 1; const rnd = () => (st = (st * 1103515245 + 12345) % 2147483648) / 2147483648;
  const mem = sc.roster.map(() => ({}));
  const bots = (sc.brains || []).map((b, i) => b ? { ai: LR.characters.get(sc.roster[i]).ai, seed: sc.seed + i * 977, difficulty: b.difficulty || 'normal', behavior: b.behavior || null } : null);
  const brains = bots.map(b => b ? LR.ai.createBrain(b.ai, b.seed, b.difficulty, b.behavior || undefined) : null);
  const out = { name: sc.name, arena: sc.size ? sc.arena + ':' + (sc.size === 'auto' ? (sc.roster.length <= 3 ? 'compact' : 'standard') : sc.size) : sc.arena, seed: sc.seed, cfg: sc.shipped ? 'default' : 'test', cfgPatch: sc.cfg || null, farmChaos: sc.farmChaos || null, crit: !!sc.crit, online: !!sc.online, roster: sc.roster, brains: bots.length ? bots : null, frames: [], start: m.fighters.map(snap) };
  const hudM = LR.hud.create(m, 0, { skipIntro: true });             // the HUD's per-character resource meter (hud/model.js), sampled with net.hash
  const hudRes = () => { LR.hud.sync(hudM, m); return hudM.players.map(p => p.resource ? [r6(p.resource.value), p.resource.max, r6(p.resource.pct), p.resource.level, p.resource.empowered ? 1 : 0, p.resource.transformed ? 1 : 0, p.resource.ammo ? p.resource.ammo.left : -1, p.resource.ammo && p.resource.ammo.reloading ? 1 : 0, p.resource.label, p.resource.levelName] : null); };
  /* the battle-HUD model (hud/model.js) driven like the game: intro step, then events + sync every frame; a digest of integers every 30 frames */
  const H = LR.hud.create(m, 0, {}), q = v => String(Math.round((v || 0) * 1e4)), b = v => v ? '1' : '0';
  const hudDigest = () => [
    H.players.map(p => [p.dmg, p.tier, p.pulseT, p.stocks, p.maxStocks, p.lostT, p.flashT, b(p.finalLife), b(p.eliminated), p.respawn ? p.respawn.frames + '/' + p.respawn.total : '-', p.invuln ? p.invuln.frames : '-', p.invulnKind || '-',
      p.ult.state, q(p.ult.pct), p.ult.remaining, q(p.ult.pctLeft), p.ult.cooldownSec, p.ult.readyT, p.ult.label, p.status.map(x => x.id + x.frames).join('+'), b(p.sd), p.ultName,
      p.abilities.map(a => a.slot + ':' + a.cdFrames + ':' + b(a.available) + ':' + a.cdSec + ':' + q(a.cdPct) + ':' + b(a.replaced)).join('+')].join(',')).join(' | '),
    H.feed.map(f => [f.kind, f.killer, f.victim, f.assists.join('&'), f.t, f.stocksLeft].join(',')).join(' '), H.notices.map(n => n.text + '/' + n.kind + '/' + n.t + '/' + n.color).join(' '),
    [H.combo.n, H.combo.t, q(H.combo.dmg), H.combo.shown].join(','), H.banners.final ? H.banners.final.id + '/' + H.banners.final.t : '-', H.banners.sudden ? H.banners.sudden.t : '-',
    H.warnings.map(w => w.type + '/' + b(w.mine) + '/' + w.t + '/' + (w.owner == null ? -1 : w.owner)).join(' '), [H.timer.text, H.timer.frames, H.timer.state, b(H.timer.warn), b(H.timer.last), b(H.timer.sudden), b(H.timer.untimed), H.timer.label].join(','),
    H.announce.current ? H.announce.current.owner + '/' + H.announce.current.t + '/' + H.announce.queue.length : '-', (H.edge.kind || '-') + '/' + q(H.edge.intensity) + '/' + (H.edgeState || '-'),
    [H.intro.phase, H.intro.t, H.intro.n, b(H.intro.blocking)].join(','), H.floats.length].join(' ## ');
  for (let fr = 0; fr < sc.frames && !m.over; fr++) {
    LR.hud.stepIntro(H);
    const intents = {};
    const pk = sc.online ? {} : null;                              // online: every intent goes through the wire format (net.pack -> net.unpack), like lockstep play
    m.fighters.forEach((f, i) => { if (brains[i] && sim.alive(f)) { const n = brains[i].think(m, f); if (pk) { pk[f.id] = LR.net.pack(n); intents[f.id] = JSON.parse(JSON.stringify(LR.net.unpack(pk[f.id]))); } else intents[f.id] = JSON.parse(JSON.stringify(n)); } });
    if (sc.scripts) m.fighters.forEach((f, i) => { const s = sc.scripts[i]; const n = s && sim.alive(f) ? s(fr, f, rnd, mem[i], m) : null;
      if (n && pk) { pk[f.id] = LR.net.pack(n); intents[f.id] = JSON.parse(JSON.stringify(LR.net.unpack(pk[f.id]))); }
      else if (n) intents[f.id] = Object.fromEntries(Object.entries(n).map(([k, v]) => [k, r6(v)])); });
    m.events.length = 0;
    sim.step(m, intents);
    out.frames.push({ in: intents, f: m.fighters.map(snap), ev: m.events.map(e => e.type), rng: m.rng.getState(), ents: ents(m), em: m.emitters.length, cs: m.cutscene ? m.cutscene.t : null, hash: m.frame % 60 === 0 ? parseInt(LR.net.hash(m), 36) : undefined, hud: m.frame % 60 === 0 ? hudRes() : undefined, pk: pk || undefined });
    { const fr_ = out.frames[out.frames.length - 1]; LR.hud.onEvents(H, m, m.events); LR.hud.sync(H, m); const snd = LR.hud.drain(H); if (snd.length) fr_.snd = snd.join(','); if (m.frame % 30 === 0 || m.over) fr_.hd = hudDigest(); }   // net.hash: the online desync checksum
  }
  out.teams = sc.teams || null;
  out.final = m.final ? JSON.parse(JSON.stringify(m.final)) : null;
  out.awards = m.final ? LR.results.build(m).awards : null;             // app/model.js: the results screen's awards
  return out;
}
module.exports = { SCENARIOS, record, FIELDS, scripts: { caster, brawler, wander, comboer, charger, shielder, grabber, aerial, dodger, techer, fullCharger, rangedHolder, spammer } };
if (require.main === module) {
  const dir = process.argv[2] || path.join(__dirname, '..', 'dist', 'core', 'traces');
  fs.mkdirSync(dir, { recursive: true });
  for (const sc of SCENARIOS) { const t = record(sc); fs.writeFileSync(path.join(dir, sc.name + '.json'), JSON.stringify(t)); console.log(sc.name + ': ' + t.frames.length + ' frames, events ' + [...new Set(t.frames.flatMap(f => f.ev))].join(',')); }
}
