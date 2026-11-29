/* Loads ONLY the pure layers into an empty VM context (no window/document/THREE/Math.random needed). */
const fs = require('fs'), path = require('path'), vm = require('vm');
const manifest = require('../tools/manifest.js');
const SRC = path.join(__dirname, '..', 'src');

exports.load = function () {
  const ctx = vm.createContext({ console });
  ctx.globalThis = ctx;
  // Poison Math.random inside the sandbox: the simulation must never use it.
  const poison = 'Math.random=function(){throw new Error("Math.random used in pure layer")};';
  vm.runInContext(poison, ctx);
  for (const e of manifest) {
    if (e.layer !== 'pure') continue;
    const src = fs.readFileSync(path.join(SRC, e.file), 'utf8');
    vm.runInContext(src, ctx, { filename: e.file });
  }
  return vm.runInContext('LR', ctx);
};

exports.fresh = function (LR, roster, seed) {
  /* unit tests are calibrated at 1x knockback; the shipped game uses LR.pacing's baseline (see tests/pacing.test.js for that) */
  const m = LR.sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: seed || 7, roster, match: { preset: 'custom', tuning: { knockbackBase: 1, knockbackGrowth: 1 } } });
  m.critAt = 1e12;              // finishing-blow freezes OFF in unit tests (they change frame timings); tests/combat.test.js turns them on with m.critAt = null
  return m;
};
