/* Portable config export:  node tools/export-config.js [characterId|all] [outDir]
   Loads ONLY the pure layers and writes engine-neutral JSON that a Unity ScriptableObject importer or an Unreal DataTable / DataAsset importer can read:
     - per character: identity, ratings, stats, moves and every ability block (timings in 60 Hz sim FRAMES, distances in world units, speeds in units per frame),
       the ultimate timeline and the status effects the character applies;
     - a shared "tactics" block: teleport validation parameters, decoy limits and the non-stacking status-effect rules (the reusable systems in src/sim/tactics.js);
     - the AI profile defaults (including the decoy difficulty knob `decoyFool`).
   Functions are never exported (logic lives in the ability code); only data. Default outDir: dist/config. Also exports `exportCharacter(id)` for tests. */
const fs = require('fs'), path = require('path');
const { load } = require('../tests/harness.js');
const LR = load();
const clean = v => JSON.parse(JSON.stringify(v, (k, x) => (typeof x === 'function' ? undefined : x)));
const FRAME_RATE = 60;
const statusEffects = def => {                                                         // every status effect a character can apply, discovered from its data (`slow` blocks)
  const out = [];
  (function walk(o, p) { if (!o || typeof o !== 'object') return; if (o.slow && typeof o.slow === 'object' && o.slow.frames != null) out.push({ id: p.join('.'), kind: 'slow', factor: o.slow.slow, frames: o.slow.frames, immuneFrames: o.slow.immune || 0, stacks: false }); for (const k of Object.keys(o)) walk(o[k], p.concat(k)); })(def, []);
  return out;
};
const MOVE_SLOTS = ['combo', 'heavy', 'air', 'run', 'ranged', 'special', 'special2', 'splash', 'shield'];
function exportForm(id, fid) {                                                         // a TEMPORARY TRANSFORMATION: complete stat / move / ability replacements, a body (collision) change and its own status effects
  const fd = LR.sim.formDef(id, fid);
  const F = LR.characters.get(id).forms[fid], moves = {}; for (const k of MOVE_SLOTS) if (k in F || fd[k] != null) moves[k] = fd[k] == null ? null : fd[k];
  return { id: fid, ratings: clean(F.ratings || null), stats: clean(fd.stats || {}), body: clean(F.body || null), moves: clean(moves), statusEffects: statusEffects(fd),
    note: 'Applied while fighter.form === id; replaces stats, moves and ability slots, scales the body (collision radius = body.radius), and is removed on timer, KO or ultimate end (event form_end). Damage, lives and the ultimate meter are preserved.' };
}
/* reusable NPC groups / surveillance cameras / rule-sign zones / authority meter (Fall Llama), discovered from data so other characters can adopt them */
function deployables(def) {
  const r = def.ultimate && def.ultimate.reich; if (!def.passive || !def.passive.auth) return null;
  return clean({ schema: 'llama-royale.deployables/1', meter: { id: 'auth', max: def.passive.auth.max, levels: def.passive.levels, gain: def.passive.auth.gain, detectCap: def.passive.auth.detectCap },
    surveillanceCamera: { normal: def.ranged && def.ranged.camera, empowered: def.ranged && def.ranged.emp, ultimate: r && r.cams, total: def.forms && def.forms.reich && def.forms.reich.ranged },
    ruleSigns: { normal: def.special && def.special.sign, rules: def.special && def.special.rules, lockdown: def.forms && def.forms.reich && def.forms.reich.special },
    npcGroups: { committee: def.special2, march: r && r.march, command: r && r.command, caps: r && r.caps, behavior: 'linear lanes, WARNED march_warn before spawn, fixed lifetime, per-victim hit limiter (mn), never trap, owner-immune' },
    ultimateFinale: def.ultimate && def.ultimate.finale });
}
function exportCharacter(id) {
  const def = LR.characters.get(id);
  return { schema: 'llama-royale.character/1', frameRate: FRAME_RATE, id: def.id, name: def.name, archetype: def.archetype || null, ratings: clean(def.ratings || {}),
    stats: clean(def.stats || {}), moves: clean({ combo: def.combo, heavy: def.heavy, air: def.air, run: def.run, ranged: def.ranged, special: def.special, special2: def.special2, splash: def.splash, shield: def.shield }),
    passive: clean(def.passive || null), ultimate: clean(def.ultimate || null), hudMeter: clean(def.hudMeter || null), taunt: clean(def.taunt || null), ai: def.ai || null, beverage: clean(def.beverage || null), rivalries: clean(def.rivalries || null), statusEffects: statusEffects(def),
    deployables: deployables(def),
    forms: def.forms ? Object.keys(def.forms).reduce((o, k) => (o[k] = exportForm(id, k), o), {}) : null };
}
function exportTactics() {
  return { schema: 'llama-royale.tactics/1', frameRate: FRAME_RATE,
    teleport: { validated: true, note: 'sim.safeSpot walks the path in 0.25 unit steps, stays inside radius-margin, keeps a gap from other fighters, snaps out of platform slabs and never lands in the void; the same function validates every teleport (no random destinations).' },
    decoy: { visual: 'ice_decoy', breaksOn: ['melee', 'area', 'projectile'], expiresIntoEvent: 'decoy_expire', note: 'owned entities with a hit volume; bots are lured at most once per decoy (profile.decoyFool).' },
    status: { channel: 'slow', stacking: false, rule: 'one shared slow channel; strongest factor wins; duration capped at `frames`; immunity for `immune` frames after expiry' },
    aiDefaults: clean(LR.aiProfiles.get('default') || {}) };
}
if (require.main === module) {
  const arg = process.argv[2] || 'all', dir = process.argv[3] || path.join(__dirname, '..', 'dist', 'config');
  const ids = arg === 'all' ? LR.characters.ids().filter(i => i !== 'training_dummy') : [arg];
  fs.mkdirSync(dir, { recursive: true });
  for (const id of ids) fs.writeFileSync(path.join(dir, id + '.json'), JSON.stringify(exportCharacter(id), null, 2));
  fs.writeFileSync(path.join(dir, 'tactics.json'), JSON.stringify(exportTactics(), null, 2));
  console.log('exported ' + ids.length + ' character(s) + tactics to ' + dir);
}
module.exports = { exportCharacter, exportTactics, LR };
