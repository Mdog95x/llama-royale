/* Builds AUDIO_ASSET_MANIFEST.json: every audio asset id the game and the opening cinematic use, with its source in the browser build
   (synthesised cue) and the asset the Unreal build needs. usage: node tools/export-audio.js */
const fs = require('fs'), path = require('path');
const { load } = require('../tests/harness.js');
function build() {
  const LR = load(), C = LR.cinematic, out = { schema: 'llama-royale.audio-manifest/1', game: LR.branding.game.fullTitle, version: LR.version, music: [], cinematicSfx: [], voice: [], interface: [], battleHud: [] };
  out.music.push({ id: 'mus_opening_theme', use: 'Opening cinematic (LS_Opening_Master), 44.9 s, E minor 138 bpm, sync points in OPENING_CINEMATIC_TIMELINE.json', browser: 'audio/cinemusic.js (synth)', ue5: 'SW_Mus_OpeningTheme + stems (drums, bass, rhythm, lead, orchestral hits)', bus: 'SC_Cinematic' });
  out.music.push({ id: 'mus_menu_theme', use: 'All menu screens, loops; continues from the cinematic', browser: 'audio/menuaudio.js (synth)', ue5: 'MS_Mus_MenuTheme (Quartz, intensity layer)', bus: 'SC_Music' });
  out.music.push({ id: 'mus_kahler_country_rock', use: 'Battle music, Kahler Farms', browser: 'audio/farmaudio.js (synth)', ue5: 'MS_Mus_KahlerFarms', bus: 'SC_Music' });
  const seen = {};
  for (const s of C.shots) for (const id of (s.sfx || [])) { if (seen[id]) { seen[id].shots.push(s.id); continue; } out.cinematicSfx.push(seen[id] = { id, shots: [s.id], browser: 'covered by the synthesised score hits (no separate sample)', ue5: 'SW_' + id.replace(/^sfx_cine_|^amb_/, 'Cine_'), bus: 'SC_Cinematic' }); }
  for (const s of C.shots.filter(x => x.character)) { const d = LR.characters.get(s.character); out.voice.push({ id: 'vo_cine_' + s.id, character: d.name, line: s.line || d.ultimate.cutscene.dialogue, shot: s.seq, browser: 'subtitle only', ue5: 'SW_VO_Cine_' + d.name.replace(/\s/g, ''), bus: 'SC_Voice', subtitle: true }); }
  for (const id of LR.menuConfig.sounds) out.interface.push({ id, browser: 'audio/menuaudio.js or audio/hudsounds.js (synth)', ue5: 'MS_UI_' + id.replace(/^ui_/, ''), bus: 'SC_Interface' });
  for (const id of LR.hudConfig.sounds) out.battleHud.push({ id, browser: 'audio/hudsounds.js (synth)', ue5: 'MS_HUD_' + id, bus: id.indexOf('ui_') === 0 ? 'SC_Interface' : 'SC_Notification' });
  out.music.push({ id: 'mus_victory_fanfare', use: 'Championship fanfare (trophy + confetti), the Llama Games motif', browser: 'audio/victoryaudio.js fanfare()', ue5: 'SW_Mus_VictoryFanfare', bus: 'SC_Music' });
  out.victory = LR.matchSetup.playable.map(id => ({ id: 'mus_vic_stinger_' + id.replace('_llama', ''), character: LR.characters.get(id).name, feel: LR.victory.profiles[id].stinger.feel, browser: 'audio/victoryaudio.js stinger()', ue5: 'SW_Mus_VicStinger_' + LR.characters.get(id).name.replace(/\s/g, ''), bus: 'SC_Music' }))
    .concat(['vic_game', 'vic_time', 'vic_cheer', 'vic_reveal', 'vic_trophy', 'vic_firework', 'vic_last', 'vic_teleport', 'vic_smash'].map(id => ({ id, browser: 'audio/victoryaudio.js play()', ue5: 'SW_' + id, bus: 'SC_SFX' })));
  const vs = {}; for (const id of LR.matchSetup.playable) for (const k of ['first', 'second', 'respectable', 'last']) for (const x of (LR.victory.profiles[id][k].sfx || [])) (vs[x] = vs[x] || []).push(id + '.' + k);
  out.victorySfx = Object.entries(vs).map(([id, uses]) => ({ id, uses, browser: 'not separately synthesised (covered by the generic victory cues)', ue5: 'SW_' + id.replace(/^sfx_(vic|cine)_/, 'Vic_'), bus: 'SC_SFX' }));
  out.victoryVoice = []; for (const id of LR.matchSetup.playable) for (const k of ['first', 'second', 'respectable', 'last']) { const r = LR.victory.profiles[id][k]; if (r.line) out.victoryVoice.push({ id: 'vo_vic_' + id.replace('_llama', '') + '_' + k, character: LR.characters.get(id).name, line: r.line, bus: 'SC_Voice', subtitle: false }); }
  out.buses = ['SC_Master', 'SC_Music', 'SC_SFX', 'SC_Voice', 'SC_UltimateMusic', 'SC_Ambient', 'SC_Interface', 'SC_Notification', 'SC_Cinematic'];
  out.settingsMap = { volume: 'SC_Master', musicVolume: 'SC_Music', sfxVolume: 'SC_SFX', ultMusicVolume: 'SC_UltimateMusic', ambientVolume: 'SC_Ambient', uiVolume: 'SC_Interface', notifyVolume: 'SC_Notification', cinematicVolume: 'SC_Cinematic' };
  return out;
}
module.exports = { build };
if (require.main === module) { const b = build(); fs.writeFileSync(path.join(__dirname, '..', 'AUDIO_ASSET_MANIFEST.json'), JSON.stringify(b, null, 2)); console.log('wrote AUDIO_ASSET_MANIFEST.json', b.cinematicSfx.length, 'cinematic sfx,', b.voice.length, 'voice lines'); }
