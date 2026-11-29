/* Exports the opening cinematic timeline as portable JSON (Unreal Sequencer import / production planning).
   usage: node tools/export-cinematic.js  -> OPENING_CINEMATIC_TIMELINE.json (project root) and dist/config/opening_cinematic.json */
const fs = require('fs'), path = require('path');
const { load } = require('../tests/harness.js');
function build() {
  const LR = load(), C = LR.cinematic, hex = n => '#' + ('000000' + n.toString(16)).slice(-6);
  return {
    schema: C.schema, title: LR.branding.game.fullTitle, studio: LR.branding.studio.name, master: C.master, studioSequence: C.studioSeq, totalMs: C.totalMs, totalSeconds: C.totalMs / 1000, bpm: 138,
    studioIntroduction: LR.menuConfig.startup.filter(s => s.state === 'studio_intro').map(s => ({ id: s.id, ms: s.ms, audio: 'ui_' + s.cue })),
    nameReveal: C.nameReveal, transitions: C.transitions,
    shots: C.shots.map(s => { const d = s.character ? LR.characters.get(s.character) : null, cs = d && d.ultimate.cutscene;
      return JSON.parse(JSON.stringify(Object.assign({}, s, { name: d ? d.name : null, accent: d ? hex(LR.accentOf(d)) : null, nameRevealAtMs: s.kind === 'intro' ? Math.round(s.ms * s.nameAt) : null, freezeAtMs: s.kind === 'intro' ? Math.round(s.ms * s.freezeAt) : s.freezeAt || null,
        dialogue: d ? { text: s.line || (cs && cs.dialogue) || null, voiceAsset: 'vo_cine_' + s.id, subtitle: true } : null, prototypeAnimation: cs ? { ability: d.ultimate.ability, cutsceneFrames: cs.frames, camera: cs.camera } : null,
        audio: { music: s.musicCue, sfx: s.sfx || [] } }))); }),
    musicSync: C.musicSync, playback: { skippable: true, settings: ['openingMode', 'skipStartup', 'cinematicVolume', 'subtitles', 'subtitleSize', 'flashIntensity', 'reducedMotion'], realtime: 'LS_Opening_Master (Sequencer)', prerendered: { file: 'Movies/LlamaRoyale_Opening.mp4', player: 'Media Framework (MediaPlayer + MediaTexture / FileMediaSource)' } }
  };
}
module.exports = { build };
if (require.main === module) {
  const root = path.join(__dirname, '..'), b = JSON.stringify(build(), null, 2);
  fs.writeFileSync(path.join(root, 'OPENING_CINEMATIC_TIMELINE.json'), b); fs.mkdirSync(path.join(root, 'dist', 'config'), { recursive: true }); fs.writeFileSync(path.join(root, 'dist', 'config', 'opening_cinematic.json'), b);
  console.log('wrote OPENING_CINEMATIC_TIMELINE.json (' + build().shots.length + ' shots, ' + build().totalSeconds + ' s)');
}
