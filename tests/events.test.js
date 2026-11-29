/* Event sanity: every event the simulation emits must carry clean numbers. The renderer feeds event values straight
   into the camera and effects, and one bad value (Blue Llama's finale sent its whole shake object as `amount`) made the
   camera NaN for the rest of the match: the "screen goes light blue" bug. This runs every character's ultimate to the end,
   then 4-player AI brawls with meters forced full, and checks every number in every event. */
const { load, fresh } = require('./harness.js');
const LR = load(), sim = LR.sim;
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? '  ' + extra : '')); } };

function badFields(ev) {
  const bad = [];
  for (const k in ev) {
    const v = ev[k];
    if (typeof v === 'number' && !isFinite(v)) bad.push(k + '=' + v);
  }
  if (ev.type === 'shake' && !(typeof ev.amount === 'number' && isFinite(ev.amount))) bad.push('amount=' + JSON.stringify(ev.amount));
  return bad;
}
function scan(m, seen) { for (const ev of m.events) { const b = badFields(ev); if (b.length && seen.length < 5) seen.push(ev.type + ' {' + b.join(', ') + '}'); } }

const ids = LR.characters.ids().filter(id => id !== 'training_dummy');

/* 1. each ultimate, start to finish, with a dummy standing in range */
for (const id of ids) {
  const seen = [];
  for (const seed of [1, 7]) {
    const m = fresh(LR, [{ character: id, controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], seed), [a, b] = m.fighters;
    a.x = -2; a.z = 0; b.x = 2; b.z = 0; a.meter = 100; a.ultCd = 0;
    sim.step(m, { 0: { ultimate: true }, 1: {} }); scan(m, seen);
    for (let n = 0; n < 2400; n++) { sim.step(m, { 0: {}, 1: {} }); scan(m, seen); b.dmg = 0; if (b.stocks < 3) { b.stocks = 3; } if (a.stocks <= 0) break; }
  }
  ok(id + ': ultimate emits only finite numbers (shake amounts are numbers)', seen.length === 0, seen.join(' | '));
}

/* 2. 4-player AI brawls, everyone's meter kept full so ultimates overlap */
for (let r = 0; r < 4; r++) {
  const pick = [0, 1, 2, 3].map(i => ids[(r * 4 + i) % ids.length]);
  const m = fresh(LR, pick.map(character => ({ character, controller: 'bot', difficulty: 'hard' })), 100 + r), seen = [];
  const brains = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, 100 + r + f.id * 977, 'hard'));
  for (let n = 0; n < 3600 && !m.over; n++) {
    if (n % 240 === 0) m.fighters.forEach(f => { f.meter = 100; f.ultCd = 0; });
    const intents = {}; m.fighters.forEach((f, i) => { intents[f.id] = sim.alive(f) ? brains[i].think(m, f) : {}; });
    sim.step(m, intents); scan(m, seen);
  }
  ok('brawl ' + pick.join(', ') + ': all events finite', seen.length === 0, seen.join(' | '));
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
