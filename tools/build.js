/* Bundles src/ into ONE self-contained HTML file (needed for Claude Artifacts / easy sharing).
   usage: node tools/build.js [outFile]   (default: dist/llama-royale.html) */
const fs = require('fs'), path = require('path');
const manifest = require('./manifest.js');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'src');

const faces = {};
for (const f of fs.readdirSync(path.join(ROOT, 'assets', 'faces'))) {
  if (!/\.jpe?g$/i.test(f)) continue;
  faces[f.replace(/\.[^.]+$/, '')] = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(ROOT, 'assets', 'faces', f)).toString('base64');
}

/* optional embedded music: assets/music/<id>.(mp3|ogg|wav|m4a) -> LR.assets.music[id] (a data: URI). Red Llama's slot is "red_ult". */
const music = {}, MIME = { mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', m4a: 'audio/mp4' };
if (fs.existsSync(path.join(ROOT, 'assets', 'music'))) for (const f of fs.readdirSync(path.join(ROOT, 'assets', 'music'))) {
  const mm = /^(.+)\.(mp3|ogg|wav|m4a)$/i.exec(f); if (mm) music[mm[1]] = 'data:' + MIME[mm[2].toLowerCase()] + ';base64,' + fs.readFileSync(path.join(ROOT, 'assets', 'music', f)).toString('base64');
}

/* the Original Game Soundtrack (assets/soundtrack): the supplied MP3s are shipped UNMODIFIED beside the page (too large to embed) and loaded on demand.
   The build verifies each file against assets/soundtrack/analysis.json (sha256) and embeds the real metadata (duration), the playback gain that evens the
   tracks out and the climax entry point into LR.assets.soundtrack. Catalogue (titles, order, roles): src/config/soundtrack.js. */
const outFile = process.argv[2] || path.join(ROOT, 'dist', 'llama-royale.html');
const SD = path.join(ROOT, 'assets', 'soundtrack'), soundtrack = { targetLufs: null, files: {} };
if (fs.existsSync(path.join(SD, 'analysis.json'))) {
  const A = JSON.parse(fs.readFileSync(path.join(SD, 'analysis.json'), 'utf8')), crypto = require('crypto'), out = path.join(path.dirname(outFile), 'soundtrack');
  fs.rmSync(path.join(path.dirname(outFile), 'tracks'), { recursive: true, force: true }); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  soundtrack.targetLufs = A.targetLufs;
  for (const f of Object.keys(A.files)) {
    const src = path.join(SD, f); if (!fs.existsSync(src)) { console.warn('missing soundtrack file', f); continue; }
    if (process.env.LR_VERIFY !== '0') { const h = crypto.createHash('sha256').update(fs.readFileSync(src)).digest('hex'); if (h !== A.files[f].sha256) throw new Error('soundtrack file changed since analysis (run tools/analyze-soundtrack.py): ' + f); }
    fs.copyFileSync(src, path.join(out, f));
    soundtrack.files[f] = { url: 'soundtrack/' + f, duration: A.files[f].duration, gainDb: A.files[f].gainDb, climaxStart: A.files[f].climaxStart, bytes: A.files[f].bytes };
  }
}

/* build fingerprint of every PURE (simulation) file: online players must run the identical simulation, so the lobby refuses mismatched builds */
const buildId = require('crypto').createHash('sha1').update(manifest.filter(e => e.layer === 'pure').map(e => fs.readFileSync(path.join(SRC, e.file), 'utf8')).join('\n')).digest('hex').slice(0, 12);
const parts = manifest.map(e => {
  if (e.file === '@assets') return '/* ==== generated: embedded assets ==== */\nvar LR=globalThis.LR;LR.assets={faces:' + JSON.stringify(faces) + ',music:' + JSON.stringify(music) + ',soundtrack:' + JSON.stringify(soundtrack) + '};LR.buildId=' + JSON.stringify(buildId) + ';';
  return fs.readFileSync(path.join(SRC, e.file), 'utf8');
});

const tpl = fs.readFileSync(path.join(SRC, 'index.template.html'), 'utf8');
const html = tpl.replace('/*__BUNDLE__*/', () => parts.join('\n\n'));
const out = outFile;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('built', out, (html.length / 1024).toFixed(1) + ' KB,', manifest.length, 'modules');
