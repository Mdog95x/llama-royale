/* Exports the branding + menu system as portable JSON for the Unreal Engine 5 migration.
   usage: node tools/export-menu.js        -> dist/config/branding.json, dist/config/menu.json
   Functions are dropped (text formatters); everything else is plain data read from LR.branding / LR.menuConfig / LR.matchConfig / LR.save. */
const fs = require('fs'), path = require('path');
const { load } = require('../tests/harness.js');
const plain = o => JSON.parse(JSON.stringify(o, (k, v) => typeof v === 'function' ? undefined : v));
function build() {
  const LR = load(), C = LR.menuConfig;
  return {
    branding: plain(LR.branding),
    menu: plain({ schema: 'llama-royale.menu/1', states: C.states, transitions: C.transitions, mainMenu: C.mainMenu, modes: C.modeOrder.map(id => C.modes[id]), rules: C.rules, presets: C.presetOrder.map(id => C.presets[id]),
      slotTypes: Object.keys(C.slotTypes), aiDifficulty: LR.aiDifficulty, aiBehaviors: LR.aiBehaviors, capabilities: C.capabilities, teamNames: C.teamNames, teamColors: C.teamColors, training: C.training,
      settingsCategories: C.settingsCategories, settings: LR.controls.settings, inputActions: LR.controls.names, defaultBindings: LR.controls.defaults, tips: C.tips, awards: C.awards, credits: C.credits, startup: C.startup,
      tokens: C.tokens, sounds: C.sounds, music: C.music, widgets: C.widgets, statBars: C.statBars.map(([key, label]) => ({ key, label })), characters: LR.matchSetup.playable, arenas: LR.arenas.ids().filter(id => LR.arenas.get(id).selectable !== false) }),
    defaults: plain({ matchConfig: LR.matchConfig.create(), settings: LR.save.settingsDefaults(), save: { key: LR.save.KEY, version: LR.save.VERSION, legacyKeys: LR.save.LEGACY_KEYS } })
  };
}
module.exports = { build };
if (require.main === module) {
  const out = path.join(__dirname, '..', 'dist', 'config'); fs.mkdirSync(out, { recursive: true });
  const b = build();
  fs.writeFileSync(path.join(out, 'branding.json'), JSON.stringify(b.branding, null, 2));
  fs.writeFileSync(path.join(out, 'menu.json'), JSON.stringify({ menu: b.menu, defaults: b.defaults }, null, 2));
  console.log('wrote dist/config/branding.json, dist/config/menu.json');
}
