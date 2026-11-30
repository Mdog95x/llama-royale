/* Core data export for the Unreal port:  node tools/export-core.js [outFile]
   Writes ONE engine-neutral JSON file that the C++ rules engine (llama-royale-unreal: Source/LlamaCore) loads at startup:
     physics, balance, pacing (base + meter + the resolved match cfg for the presets the port supports), rulesets, arenas
     (resolved variants), and every character definition (functions stripped; logic lives in the ported ability code).
   Timings are 60 Hz sim FRAMES, distances world units, speeds units per frame (exactly as the browser simulation uses them).
   Default outFile: dist/core/core-data.json */
const fs = require('fs'), path = require('path');
const { load } = require('../tests/harness.js');
const LR = load();
const clean = v => JSON.parse(JSON.stringify(v, (k, x) => (typeof x === 'function' ? undefined : x === Infinity ? 1e300 : x === -Infinity ? -1e300 : x)));

function build() {
  const ids = LR.characters.ids();
  const characters = {};
  for (const id of ids) {
    const def = LR.characters.get(id), d = clean(def);
    d.directional = clean(LR.sim.directionalMoves(def));                 // up / down / air heavies (generated from the heavy when a character has none)
    if (def.forms) { d.forms = {}; for (const fid of Object.keys(def.forms)) { d.forms[fid] = clean(def.forms[fid]); d.forms[fid].directional = clean(LR.sim.directionalMoves(LR.sim.formDef(id, fid))); } }   // a form has its own directional heavies (generated from ITS heavy)
    characters[id] = d;
  }
  const arenas = {};
  for (const id of ['default']) arenas[id] = clean(LR.arenas.resolve(id, 2));
  try { for (const size of ['compact', 'standard']) arenas['kahler_farms:' + size] = clean(LR.arenas.resolve('kahler_farms', size === 'compact' ? 2 : 4, size)); } catch (e) { /* arena not registered */ }
  const cfgs = {
    /* tests/harness.js `fresh`: the calibration cfg every golden trace uses */
    test: clean(LR.pacing.resolve({ preset: 'custom', tuning: { knockbackBase: 1, knockbackGrowth: 1 } })),
    default: clean(LR.pacing.resolve({}))
  };
  return {
    format: 'llama-royale-core', version: 1, stepHz: LR.STEP_HZ,
    physics: clean(LR.physics), balance: clean(LR.balance),
    pacing: { base: clean(LR.pacing.base), meter: clean(LR.pacing.meter), cfgs },
    rulesets: { ffa: clean(LR.rulesets.get('ffa')) },
    arenas, characters,
    /* bots: every AI profile (its `*When` predicates are functions, so they are dropped here and hand-ported per profile id), difficulty and training behaviours */
    hud: (({ widgets, ...rest }) => clean(rest))(LR.hudConfig),   // battle-HUD rules (hud/model.js): numbers, texts, colours, ult durations, input labels
    victory: { awards: clean(LR.victory.awards) },   // results-screen awards (rules on tracked stats; app/model.js LR.results.build)
    ai: { profiles: Object.fromEntries(LR.aiProfiles.ids().map(id => [id, clean(LR.aiProfiles.get(id))])), difficulty: clean(LR.aiDifficulty), behaviors: clean(LR.aiBehaviors) }
  };
}
module.exports = { build };
if (require.main === module) {
  const out = process.argv[2] || path.join(__dirname, '..', 'dist', 'core', 'core-data.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const data = build(); fs.writeFileSync(out, JSON.stringify(data));
  console.log('core data: ' + Object.keys(data.characters).length + ' characters, ' + Object.keys(data.arenas).length + ' arenas -> ' + out + ' (' + (fs.statSync(out).size / 1024).toFixed(0) + ' KB)');
}
