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

const r6 = v => (typeof v === 'number' ? Math.round(v * 1e9) / 1e9 : v);
const FIELDS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'kx', 'kz', 'ang', 'faceWant', 'state', 'ground', 'jumps', 'coyote', 'sprinting', 'runT', 'stocks', 'dmg', 'inv', 'blink', 'down', 'meter', 'idleT', 'djT'];
const snap = f => { const o = {}; for (const k of FIELDS) o[k] = r6(f[k]); return o; };

/* --- input scripts (movement / jumping only for the foundation phase) --- */
const circle = (fr, f) => fr < 20 ? null : { mx: Math.sin(fr * .03), mz: Math.cos(fr * .03) };
function wander(fr, f, rnd, st) {
  if (!st.t || fr >= st.t) { st.t = fr + 10 + Math.floor(rnd() * 50); const a = rnd() * Math.PI * 2, mag = rnd() < .2 ? 0 : (rnd() < .3 ? .4 : 1); st.mx = Math.sin(a) * mag; st.mz = Math.cos(a) * mag; }
  return { mx: st.mx, mz: st.mz, jump: rnd() < .03 };
}
function hopper(fr, f, rnd, st) { const j = fr % 70 === 10 || fr % 70 === 28; return { mx: fr % 300 < 150 ? -.8 : .7, mz: .2, jump: j }; }
function walkOff(fr, f) { return { mx: 1, mz: 0, jump: fr % 400 === 380 }; }

const SCENARIOS = [
  { name: 'walk_circle', arena: 'default', seed: 7, roster: ['training_dummy', 'training_dummy'], frames: 360, scripts: [circle, null] },
  { name: 'jump_platforms', arena: 'default', seed: 11, roster: ['training_dummy', 'training_dummy'], frames: 600, scripts: [hopper, null] },
  { name: 'walk_off_respawn', arena: 'default', seed: 3, roster: ['training_dummy', 'training_dummy', 'training_dummy'], frames: 1500, scripts: [walkOff, null, walkOff] },
  { name: 'wander_4', arena: 'default', seed: 21, roster: ['training_dummy', 'training_dummy', 'training_dummy', 'training_dummy'], frames: 3000, scripts: [wander, wander, wander, wander] }
];

function record(sc) {
  const m = fresh(LR, sc.roster.map(c => ({ character: c, controller: 'human' })), sc.seed);
  let st = sc.seed * 7919 + 1; const rnd = () => (st = (st * 1103515245 + 12345) % 2147483648) / 2147483648;
  const mem = sc.roster.map(() => ({}));
  const out = { name: sc.name, arena: sc.arena, seed: sc.seed, cfg: 'test', roster: sc.roster, frames: [], start: m.fighters.map(snap) };
  for (let fr = 0; fr < sc.frames && !m.over; fr++) {
    const intents = {};
    m.fighters.forEach((f, i) => { const s = sc.scripts[i]; const n = s ? s(fr, f, rnd, mem[i]) : null; if (n) intents[f.id] = Object.fromEntries(Object.entries(n).map(([k, v]) => [k, r6(v)])); });
    m.events.length = 0;
    sim.step(m, intents);
    out.frames.push({ in: intents, f: m.fighters.map(snap), ev: m.events.map(e => e.type), rng: m.rng.getState() });
  }
  return out;
}
module.exports = { SCENARIOS, record, FIELDS };
if (require.main === module) {
  const dir = process.argv[2] || path.join(__dirname, '..', 'dist', 'core', 'traces');
  fs.mkdirSync(dir, { recursive: true });
  for (const sc of SCENARIOS) { const t = record(sc); fs.writeFileSync(path.join(dir, sc.name + '.json'), JSON.stringify(t)); console.log(sc.name + ': ' + t.frames.length + ' frames, events ' + [...new Set(t.frames.flatMap(f => f.ev))].join(',')); }
}
