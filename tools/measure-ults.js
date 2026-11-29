/* Measures, headlessly, how long each character's ULTIMATE lasts as the HUD sees it (`sim.ultActive`: cutscene frames, then playable frames until the ultimate state ends; lingering effects after it are not counted),
   so the battle HUD can show a real countdown. Prints JSON ({id: {cutscene, active}}). The values live in src/config/hud.js (`ultDurations`); re-run after changing an ultimate.
     node tools/measure-ults.js            print
     node tools/measure-ults.js --check    exit 1 when src/config/hud.js is stale (an active time off by more than 40 frames (the RNG-dependent ultimates vary that much) or a cutscene off by more than 6) */
const { load, fresh } = require('../tests/harness.js');
const LR = load(), sim = LR.sim;
function once(id, seed) {
  const m = fresh(LR, [{ character: id, controller: 'human' }, { character: 'training_dummy', controller: 'bot' }], seed), [a, b] = m.fighters;
  a.x = -3; a.z = 0; b.x = 40; b.z = 0; a.meter = 100; a.ultCd = 0; sim.step(m, { 0: { ultimate: true }, 1: {} });
  let cut = 0, act = 0, n = 0;
  while (n++ < 6000 && sim.ultActive(m, a)) { sim.step(m, { 0: {}, 1: {} }); b.dmg = 0; b.x = 40; b.y = 0; b.z = 0; if (m.cutscene) cut++; else act++; if (a.stocks <= 0) break; }
  return { cutscene: cut + 1, active: act };
}
/* a few characters' ultimates vary slightly with the RNG (Orange, Blue, Red: up to ~40 frames), so the table holds the MEDIAN over several seeds */
function measure(id) {
  const r = [1, 2, 3, 5, 6, 9].map(sd => once(id, sd)), med = k => r.map(x => x[k]).sort((p, q) => p - q)[r.length >> 1];
  return { cutscene: med('cutscene'), active: med('active') };
}
const out = {}; for (const id of LR.characters.ids()) if (id !== 'training_dummy') out[id] = measure(id);
if (process.argv.indexOf('--check') >= 0) {
  const cur = LR.hudConfig && LR.hudConfig.ultDurations || {}; let bad = 0;
  for (const id in out) { const c = cur[id]; if (!c || Math.abs(c.active - out[id].active) > 40 || Math.abs(c.cutscene - out[id].cutscene) > 6) { bad++; console.log('stale: ' + id + ' measured ' + JSON.stringify(out[id]) + ' config ' + JSON.stringify(c)); } }
  console.log(bad ? bad + ' stale' : 'ultDurations match'); process.exit(bad ? 1 : 0);
}
console.log(JSON.stringify(out));
