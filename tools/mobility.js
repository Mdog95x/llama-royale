/* Mobility comparison across the roster (pure sim, no input noise):  node tools/mobility.js
   Measures: top speed, frames to 90% of top speed, jump apex, double-jump apex, ground-dodge distance, best "recovery reach" (how far outside the edge a fighter
   can be, with every air option used, and still land on the stage). Orange is measured sober and Absolutely Obliterated. */
const { load, fresh } = require('../tests/harness.js');
const LR = load(), sim = LR.sim;
const P = (id, buzz, key) => {  key = key || 'buzz';
  const m = fresh(LR, [{ character: id, controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], 5); const a = m.fighters[0]; m.fighters[1].x = 60; a.inv = 0;
  const setB = () => { if (buzz != null && a.p) a.p[key] = buzz; };
  const st = (i) => { setB(); sim.step(m, { 0: i || {}, 1: {} }); };
  a.x = -12; a.z = 0; for (let i = 0; i < 3; i++) st();
  let top = 0, t90 = -1; for (let i = 0; i < 80; i++) { st({ mx: 1, mz: 0 }); const v = Math.hypot(a.vx, a.vz); top = Math.max(top, v); }
  a.x = -12; a.vx = a.vz = 0; for (let i = 0; i < 20; i++) st(); let best = 0; const sp = []; for (let i = 0; i < 80; i++) { st({ mx: 1, mz: 0 }); sp.push(Math.hypot(a.vx, a.vz)); } t90 = sp.findIndex(v => v >= top * .9);
  a.x = 0; a.vx = a.vz = 0; for (let i = 0; i < 40; i++) st(); st({ jump: true }); let ap = 0; for (let i = 0; i < 25; i++) { st(); ap = Math.max(ap, a.y); } st({ jump: true }); let ap2 = ap; for (let i = 0; i < 45; i++) { st(); ap2 = Math.max(ap2, a.y); }
  a.x = 0; for (let i = 0; i < 80; i++) st(); const x0 = a.x; st({ dodge: true, mx: 1 }); for (let i = 0; i < 30; i++) st(); const dd = a.x - x0;
  /* recovery reach: drop the fighter at x = R + d, y = 1, no jumps used; hold toward the stage; use double jump, air dodge, splash ability once */
  let reach = 0;
  for (let d = 0; d <= 12; d += .5) {
    const q = fresh(LR, [{ character: id, controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], 5), f = q.fighters[0]; q.fighters[1].x = -60; f.inv = 0; f.x = q.arena.radius + d; f.z = 0; f.y = 1.5; f.ground = false; f.vy = 0; f.vx = f.vz = 0;
    for (let i = 0; i < 240 && f.stocks === 3 && !f.ground; i++) { if (buzz != null && f.p) f.p[key] = buzz; const n = { mx: f.x > 1 ? -1 : f.x < -1 ? 1 : 0, mz: 0 }; if (i === 2) n.jump = true; if (i === 40) { const dd = LR.characters.get(id); const rs = ['splash', 'special2', 'special'].find(k => dd[k] && dd[k].recovery) || 'splash'; n[rs] = true; } if (i === 80) n.jump = true; if (i === 110) n.dodge = true; if (i % 30 === 5) n.jump = true; sim.step(q, { 0: n, 1: {} }); }
    if (f.stocks === 3 && f.ground && f.y >= -.01) reach = d; else break;
  }
  return { id: id + (buzz != null ? ' (' + key + ' ' + buzz + ')' : ''), top: +(top * 60).toFixed(2), t90, jump: +ap.toFixed(2), dj: +ap2.toFixed(2), dodge: +dd.toFixed(2), recover: reach };
};
const rows = [P('neon_llama'), P('black_llama'), P('blue_llama'), P('orange_llama', 0), P('orange_llama', 100), P('gold_llama'), P('red_llama'), P('green_llama', 0, 'rage'), P('green_llama', 100, 'rage'), P('white_llama', 0, 'rage'), P('white_llama', 100, 'rage'), P('aqua_llama', 0, 'adr'), P('aqua_llama', 100, 'adr'), P('ice_llama', 20, 'att'), P('grey_llama'), P('blank_llama'), P('fall_llama')];
console.log('character'.padEnd(28) + 'top u/s  t90  jump  2xjump  dodge  recovery-reach');
rows.forEach(r => console.log(r.id.padEnd(28) + String(r.top).padStart(7) + String(r.t90).padStart(5) + String(r.jump).padStart(6) + String(r.dj).padStart(8) + String(r.dodge).padStart(7) + String(r.recover).padStart(10)));
