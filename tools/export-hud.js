/* Battle-HUD export:  node tools/export-hud.js [outDir]      (default dist/hud)
   Loads ONLY the pure layers and writes engine-neutral JSON for the Unreal UMG / Common UI build:
     hud_tokens.json   design tokens (colours, typography, spacing, animation durations), damage tiers, timer / intro / feed / announcement numbers,
                       layout rules by player count, input labels per device, icon ids, measured ultimate durations, HUD settings, sound ids
     hud_widgets.json  the 14 WBP_ widgets: which model fields each reads and which sim events update it (docs in UNREAL_MIGRATION.md section 4g)
     hud_model.json    the shape of the HUD data model (a real example built from a 4-player match) so UStructs can be generated from it
   Times are sim FRAMES (60 Hz) unless a key says ms; sizes are em / fractions of the screen so they scale to any resolution. */
const fs = require('fs'), path = require('path');
const { load, fresh } = require('../tests/harness.js');
const LR = load(), C = LR.hudConfig;
const clean = v => JSON.parse(JSON.stringify(v));
const shape = (v, d) => v === null ? 'null' : Array.isArray(v) ? (v.length ? [shape(v[0], d + 1)] : []) : typeof v === 'object' ? (d > 4 ? 'object' : Object.fromEntries(Object.keys(v).map(k => [k, shape(v[k], d + 1)]))) : typeof v;
function build() {
  const ids = LR.characters.ids().filter(i => i !== 'training_dummy').slice(0, 4), m = fresh(LR, ids.map((c, i) => ({ character: c, controller: i ? 'bot' : 'human' })), 3), h = LR.hud.create(m, 0, { skipIntro: true });
  const ex = clean(h); delete ex.hits; delete ex.lastKoFrame;
  const { widgets, ...tokens } = clean(C);
  return { tokens, widgets: clean(widgets), model: { shape: shape(ex, 0), example: ex } };
}
if (require.main === module) {
  const out = path.resolve(process.argv[2] || path.join(__dirname, '..', 'dist', 'hud')), b = build(); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'hud_tokens.json'), JSON.stringify(b.tokens, null, 1)); fs.writeFileSync(path.join(out, 'hud_widgets.json'), JSON.stringify(b.widgets, null, 1)); fs.writeFileSync(path.join(out, 'hud_model.json'), JSON.stringify(b.model, null, 1));
  console.log('wrote hud_tokens.json, hud_widgets.json (' + b.widgets.length + ' widgets), hud_model.json to ' + out);
}
module.exports = { build };
