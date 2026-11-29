/* Catalogue of every line a character speaks (they are no longer shown as on-screen text; they are kept here for voice-over / audio cues).
   Sources: character definitions (ultimate lines, passive voice lines, rivalry lines and replies, any `lines` table), the opening cinematic,
   and the few line tables that live in browser audio files. usage: node tools/export-quotes.js -> VOICE_LINES.json */
const fs = require('fs'), path = require('path');
const { load } = require('../tests/harness.js');
const ROOT = path.join(__dirname, '..');
function build() {
  const LR = load(), out = [], seen = new Set();
  const add = (character, context, key, text) => { if (typeof text !== 'string' || !text.trim() || text.length > 240 || (!/\s|[!?.]/.test(text))) return; const k = character + '|' + text; if (seen.has(k)) return; seen.add(k); out.push({ id: 'vo_' + character.replace('_llama', '') + '_' + String(out.filter(q => q.character === character).length + 1).padStart(3, '0'), character, context, key: key || null, text }); };
  function walk(character, node, ctx, depth) {
    if (!node || typeof node !== 'object' || depth > 7) return;
    if (Array.isArray(node)) { node.forEach(v => walk(character, v, ctx, depth + 1)); return; }
    for (const [k, v] of Object.entries(node)) {
      if (k === 'appearance' || k === 'tips' || k === 'abilityText' || k === 'description') continue;
      if (k === 'lines' || k === 'LINES') { if (Array.isArray(v)) v.forEach((x, i) => typeof x === 'string' ? add(character, ctx, String(i), x) : x && typeof x.text === 'string' && add(character, ctx, x.id || String(i), x.text)); else if (v && typeof v === 'object') for (const [lk, lv] of Object.entries(v)) { if (typeof lv === 'string') add(character, ctx, lk, lv); else if (Array.isArray(lv)) lv.forEach((x, i) => typeof x === 'string' ? add(character, ctx, lk + '.' + i, x) : x && x.text && add(character, ctx, lk + '.' + i, x.text)); else if (lv && typeof lv.text === 'string') add(character, ctx, lk, lv.text); } }
      else if (k === 'dialogue' && typeof v === 'string' && /\s/.test(v)) add(character, ctx, 'dialogue', v);
      else if (k === 'reply' && v && typeof v.text === 'string') add(character, ctx + ' (reply)', 'reply', v.text);
      else if (v && typeof v === 'object') walk(character, v, ctx === 'character' ? k : ctx, depth + 1);
    }
  }
  for (const id of LR.matchSetup.playable) { const d = LR.characters.get(id); walk(id, d, 'character', 0); }
  for (const s of LR.cinematic.shots) if (s.line) add(s.character, 'opening cinematic', s.id, s.line);
  for (const id of LR.matchSetup.playable) for (const k of ['first', 'second', 'respectable', 'last']) { const r = LR.victory.profiles[id][k]; if (r && r.line) add(id, 'victory ceremony (' + k + ')', k, r.line); }
  /* line tables kept in browser audio files */
  const files = { blue_llama: 'src/characters/blue_llama/audio.js', orange_llama: 'src/characters/orange_llama/audio.js' };
  for (const [ch, f] of Object.entries(files)) { const src = fs.readFileSync(path.join(ROOT, f), 'utf8'), m = /const LINES = \{([\s\S]*?)\};/.exec(src); if (m) for (const mm of m[1].matchAll(/(\w+):\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g)) add(ch, 'voice', mm[1], JSON.parse(mm[2][0] === '"' ? mm[2] : '"' + mm[2].slice(1, -1).replace(/\\'/g, "'").replace(/"/g, '\\"') + '"')); }
  const farm = fs.readFileSync(path.join(ROOT, 'src/audio/farmaudio.js'), 'utf8');
  for (const mm of farm.matchAll(/LR\.ui\.say\('((?:[^'\\]|\\.)*)'/g)) { const t = mm[1].replace(/\\'/g, "'"); const who = /^Aqua/.test(t) ? 'aqua_llama' : 'black_llama'; add(who, 'Kahler Farms ambient comment', null, t.replace(/^[A-Za-z ]+Llama: /, '').replace(/^"|"$/g, '')); }
  return { schema: 'llama-royale.voice-lines/1', game: LR.branding.game.fullTitle, note: 'Spoken lines are audio-only in the game (no on-screen text). This is the recording / audio-cue list.', count: out.length, byCharacter: LR.matchSetup.playable.map(c => ({ character: c, name: LR.characters.get(c).name, lines: out.filter(q => q.character === c).length })), lines: out };
}
module.exports = { build };
if (require.main === module) { const b = build(); fs.writeFileSync(path.join(ROOT, 'VOICE_LINES.json'), JSON.stringify(b, null, 2)); console.log('wrote VOICE_LINES.json:', b.count, 'lines;', b.byCharacter.map(x => x.name.split(' ')[0] + ' ' + x.lines).join(', ')); }
