/* Roster completeness audit:  node tools/roster-audit.js   (exit 1 when a REQUIRED item is missing)
   Loads ONLY the pure layers, then checks every initial-roster character for a complete, portable config, and statically checks the browser registrations (portrait, music, audio, visuals)
   by scanning the sources that tools/manifest.js builds. Prints a table; "NOTE" lines are documented gaps that are not failures. */
const fs = require('fs'), path = require('path');
const { load } = require('../tests/harness.js');
const manifest = require('./manifest.js');
const LR = load(), SRC = path.join(__dirname, '..', 'src');
const { exportCharacter } = require('./export-config.js');
const ROSTER = ['neon', 'black', 'blue', 'orange', 'gold', 'red', 'green', 'white', 'aqua', 'ice', 'grey', 'blank', 'fall'].map(x => x + '_llama');
const allSrc = manifest.filter(e => e.file && /\.js$/.test(e.file)).map(e => fs.readFileSync(path.join(SRC, e.file), 'utf8')).join('\n');
const has = re => re.test(allSrc);
const SLOTS = ['ranged', 'special', 'special2', 'splash'], RATINGS = ['speed', 'power', 'attackSpeed', 'defense', 'range', 'recovery', 'crowdControl', 'unpredictability', 'difficulty'];
const rows = [], notes = []; let bad = 0;
const ids = LR.characters.ids().filter(i => i !== 'training_dummy');
const filesOf = id => manifest.filter(e => e.file && e.file.indexOf('characters/' + id + '/') === 0).map(e => [e.file, fs.readFileSync(path.join(SRC, e.file), 'utf8')]);
const CORE = ['speed', 'power', 'attackSpeed', 'defense', 'range', 'recovery', 'crowdControl', 'difficulty'];
for (const id of ROSTER) {
  const miss = [], gaps = [], d = ids.indexOf(id) >= 0 ? LR.characters.get(id) : null;
  if (!d) { rows.push([id, 'NOT REGISTERED', []]); bad++; continue; }
  const F = filesOf(id), inDir = re => F.some(([f, t]) => re.test(t));
  /* ---- REQUIRED: a character that lacks any of these cannot be shipped / ported ---- */
  if (!d.name || !d.description) miss.push('name/description');
  for (const r of CORE) if (typeof (d.ratings || {})[r] !== 'number') miss.push('rating:' + r);
  if (!d.moves || !d.moves.combo || !d.moves.combo.length || !d.moves.heavy) miss.push('basic moves');
  const slots = SLOTS.filter(s => d[s] && d[s].ability);
  if (!slots.length) miss.push('no ability slot'); for (const s of slots) { try { LR.abilities.get(d[s].ability); } catch (e) { miss.push('ability:' + d[s].ability); } }
  const u = d.ultimate; if (!u || !u.ability) miss.push('ultimate'); else { try { LR.abilities.get(u.ability); } catch (e) { miss.push('ultimate ability'); } if (!u.cutscene || !u.cutscene.frames) miss.push('cutscene'); }
  if (!d.taunt) miss.push('taunt');
  let exp = null; try { exp = exportCharacter(id); JSON.stringify(exp); } catch (e) { miss.push('export:' + e.message); }
  if (exp && (!exp.stats || !exp.moves || !exp.ultimate)) miss.push('export incomplete');
  /* ---- GAPS: documented incomplete / missing implementations that do not break the game ---- */
  if (!d.archetype) gaps.push('no archetype text');
  if (typeof (d.ratings || {}).unpredictability !== 'number') gaps.push('no unpredictability rating');
  for (const s of ['special', 'special2']) if (!(d[s] && d[s].ability)) gaps.push('no ' + s + ' ability (kit defined before that slot existed)');
  if (!SLOTS.some(s => d[s] && d[s].recovery)) gaps.push('no recovery-slot ability (recovers with jump / dodge only)');
  if (!d.passive) gaps.push('no passive'); if (!d.hudMeter) gaps.push('no secondary hudMeter');
  if (!inDir(/portraits\.register\(/)) gaps.push('no animated portrait (generic fallback card)');
  const mus = u && u.audio && u.audio.music; if (mus && !has(new RegExp("ultMusic\\.register\\('" + mus + "'"))) gaps.push('ultimate music slot "' + mus + '" is declared but never registered (no ultimate music plays)');
  const dlg = u && u.audio && u.audio.dialogue; if (dlg && !has(new RegExp("cues\\.register\\('" + dlg + "'"))) gaps.push('dialogue cue "' + dlg + '" not registered');
  if (!inDir(/charFx\.register\(/)) gaps.push('no per-fighter charFx');
  if (!d.ai) gaps.push('uses the default AI profile');
  rows.push([id, miss.length ? 'MISSING ' + miss.join(', ') : 'complete', gaps]); if (miss.length) bad++;
}
const w = Math.max(...rows.map(r => r[0].length));
console.log('Roster audit (' + ROSTER.length + ' characters)'); for (const r of rows) { console.log('  ' + r[0].padEnd(w) + '  ' + r[1] + (r[2].length ? '   [' + r[2].length + ' documented gap' + (r[2].length > 1 ? 's' : '') + ']' : '')); }
const extra = ids.filter(i => ROSTER.indexOf(i) < 0); if (extra.length) console.log('  unexpected extra characters: ' + extra.join(', '));
if (process.argv.indexOf('--gaps') >= 0 || process.argv.indexOf('-v') >= 0) for (const r of rows) for (const g of r[2]) console.log('  GAP  ' + r[0] + ': ' + g);
console.log(bad ? bad + ' with REQUIRED items missing' : 'all ' + ROSTER.length + ' have every required item (' + rows.reduce((n, r) => n + r[2].length, 0) + ' documented gaps; run with --gaps to list)');
process.exit(bad ? 1 : 0);
