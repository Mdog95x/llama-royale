/* Branding, application state machine, match configuration, save data, results, and the complete menu -> battle -> results flow.
   Part 1 runs the PURE layers. Part 2 runs the BUNDLED game (application shell on) in a sandbox with a stand-in THREE + fake DOM.
   It cannot judge visuals, audio or feel. Run: node tests/menu.test.js */
const fs = require('fs'), path = require('path');
const { load } = require('./harness.js');
const LR = load(), sim = LR.sim, C = LR.menuConfig, MC = LR.matchConfig, B = LR.branding;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + JSON.stringify(a) + ', expected ' + JSON.stringify(b)); };
const seq = () => { let i = 0; return () => ((i += .37) % 1); };
const ready = c => { c.slots.forEach((s, i) => MC.setReady(c, i, true)); return c; };

console.log('Branding');
t('official names, hierarchy, tagline and credits', () => {
  eq(B.parent.name, 'Schneeburg Industries'); eq(B.studio.name, 'Schneeburg Gaming'); eq(B.franchise.name, 'The Llama Games'); eq(B.game.title, 'Llama Royale');
  eq(B.game.fullTitle, 'The Llama Games: Llama Royale'); eq(B.game.tagline, 'Let the Chaos Begin'); eq(B.studio.relation, 'A Division of Schneeburg Industries'); eq(B.presents, 'Schneeburg Gaming Presents');
  ok(B.credits.indexOf('Inspired by the Llama Games in Cadillac, Michigan.') >= 0); eq(B.app.windowTitle, B.game.fullTitle); eq(B.game.version, LR.version);
});
t('franchise lists only the existing game; logos are flagged placeholders until official art is supplied', () => {
  eq(JSON.stringify(B.franchise.games), '["llama_royale"]'); eq(B.parent.logo.asset, null); eq(B.studio.logo.asset, null); ok(/TEMPORARY/.test(B.studio.logo.note));
});
t('the built page, package.json and docs carry the official title', () => {
  const root = path.join(__dirname, '..'), tpl = fs.readFileSync(path.join(root, 'src/index.template.html'), 'utf8'), pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  ok(tpl.indexOf('<title>' + B.game.fullTitle + '</title>') >= 0, 'window title'); ok(pkg.description.indexOf(B.game.fullTitle) >= 0, 'package description'); eq(pkg.version, LR.version);
  for (const f of ['README.md', 'MENU_SYSTEM_DESIGN.md', 'UNREAL_MIGRATION.md']) ok(fs.readFileSync(path.join(root, f), 'utf8').indexOf(B.game.fullTitle) >= 0, f);
});

console.log('Opening cinematic timeline');
const CIN = LR.cinematic;
t('35-45 s after the logos; every character introduced once, in the specified order, 2-3 s each; shots are contiguous', () => {
  ok(CIN.totalMs >= 35000 && CIN.totalMs <= 45000, 'total ' + CIN.totalMs);
  eq(CIN.order.join(), 'neon_llama,black_llama,blue_llama,orange_llama,gold_llama,red_llama,green_llama,white_llama,aqua_llama,ice_llama,grey_llama,blank_llama,fall_llama');
  const intros = CIN.shots.filter(x => x.kind === 'intro'); eq(intros.length, 13); eq(intros.map(x => x.character).join(), CIN.order.join());
  for (const x of intros) ok(x.ms >= 2000 && x.ms <= 3000, x.id + ' ' + x.ms);
  eq(CIN.shots.map(x => x.kind).join(), 'farm,' + Array(13).fill('intro').join(',') + ',montage,group,title');
  let t0 = 0; for (const x of CIN.shots) { eq(x.start, t0, x.id); t0 = x.end; } eq(t0, CIN.totalMs);
  eq(CIN.at(0).shot.id, 'farm'); eq(CIN.at(CIN.totalMs - 1).shot.id, 'title'); eq(CIN.at(CIN.totalMs), null);
});
t('every shot names its Unreal sequence, storyboard and prototype; transitions, name reveal and freeze are defined', () => {
  const LS = ['LS_KahlerFarmsOpening', 'LS_Intro_NeonLlama', 'LS_Intro_BlackLlama', 'LS_Intro_BlueLlama', 'LS_Intro_OrangeLlama', 'LS_Intro_GoldLlama', 'LS_Intro_RedLlama', 'LS_Intro_GreenLlama', 'LS_Intro_WhiteLlama', 'LS_Intro_AquaLlama', 'LS_Intro_IceLlama', 'LS_Intro_GreyLlama', 'LS_Intro_ClearLlama', 'LS_Intro_FallLlama', 'LS_FinalBattleMontage', 'LS_FinalGroupShot', 'LS_TitleReveal'];
  eq(CIN.shots.map(x => x.seq).join(), LS.join()); eq(CIN.master, 'LS_Opening_Master'); eq(CIN.studioSeq, 'LS_StudioIntroduction');
  for (const x of CIN.shots) { ok(x.storyboard && x.prototype, x.id); ok(!x.transition || x.transition === 'none' || CIN.transitions[x.transition], x.id + ' transition'); ok(x.musicCue, x.id + ' music'); }
  for (const x of CIN.shots.filter(y => y.kind === 'intro')) { ok(x.nameAt > 0 && x.nameAt < x.freezeAt + .2 && x.freezeAt * x.ms + x.freezeMs < x.ms, x.id); ok(x.anims.length && x.sfx.length && x.vfx.length && x.props.length, x.id + ' production lists'); }
  eq(CIN.shots.find(x => x.id === 'red').line, 'I\u2019m gonna yarn your turnips!'); ok(CIN.shots[0].captions.some(c => c.text === 'SCHNEEBURG GAMING PRESENTS') && CIN.shots[0].captions.some(c => c.text === 'CADILLAC, MICHIGAN' && c.sub === 'KAHLER FARMS'));
});
t('staging spots are on open farm ground (no structure, no silo); every character has the ultimate cutscene the prototype plays', () => {
  const A = LR.arenas.resolve('kahler_farms', 13, 'standard');
  for (const x of CIN.shots.filter(y => y.kind === 'intro')) { const [px, pz] = x.spot; ok(sim.rimDist(A, px, pz) > 6, x.id + ' inside'); ok(!A.platforms.some(q => Math.abs(px - q.x) < q.hw + .8 && Math.abs(pz - q.z) < q.hd + .8), x.id + ' clear of platforms'); ok(!(A.blockers || []).some(b => Math.hypot(px - b.x, pz - b.z) < b.r + 1.5), x.id + ' silo');
    const d = LR.characters.get(x.character); ok(d.ultimate.cutscene && d.ultimate.cutscene.frames > 0 && d.ultimate.cutscene.camera, x.id + ' cutscene'); }
});
t('music sync points: sorted, inside the cinematic, one name hit per character, a final hit and a title chord', () => {
  const Y = CIN.musicSync; for (let i = 1; i < Y.length; i++) ok(Y[i].at >= Y[i - 1].at); ok(Y.every(y => y.at >= 0 && y.at < CIN.totalMs));
  eq(Y.filter(y => y.cue === 'name_hit').length, 13); eq(Y.filter(y => y.cue === 'final_hit').length, 1); ok(Y.some(y => y.cue === 'title_chord')); ok(Y.some(y => y.cue === 'breakdown_grey') && Y.some(y => y.cue === 'breakdown_green'));
});
t('settings: cinematic volume, opening playback mode (first launch / always / never), subtitles, reduced flashing and motion; the save remembers it was seen', () => {
  ok(LR.controls.settings.cinematicVolume && LR.controls.settings.openingMode && LR.controls.settings.subtitles && LR.controls.settings.flashIntensity && LR.controls.settings.reducedMotion);
  eq(LR.controls.settings.openingMode.value, 'first'); eq(JSON.stringify(LR.controls.settings.openingMode.options), '["first","always","never"]');
  ok(C.settingsCategories.find(x => x.id === 'audio').keys.indexOf('cinematicVolume') >= 0 && C.settingsCategories.find(x => x.id === 'gameplay').keys.indexOf('openingMode') >= 0);
  const p = LR.save.load(null, null); eq(p.seenOpening, false); p.seenOpening = true; eq(LR.save.load(JSON.parse(JSON.stringify(LR.save.serialize(p))), null).seenOpening, true);
  ok(LR.app.can({ state: 'credits' }, 'game_intro') && LR.app.can({ state: 'game_intro' }, 'credits'));
});
t('spoken lines: no on-screen text; every line is catalogued in VOICE_LINES.json', () => {
  const v = require('../tools/export-quotes.js').build(); ok(v.count > 150, 'lines ' + v.count); for (const id of LR.matchSetup.playable) ok(v.lines.some(q => q.character === id && q.context === 'ultimate'), id + ' ultimate line');
  ok(v.lines.some(q => q.text === 'I\u2019m gonna yarn your turnips!')); ok(!C.settingsCategories.some(c => c.keys.indexOf('subtitles') >= 0 || c.keys.indexOf('subtitleSize') >= 0), 'no subtitle options in the settings screen');
});
t('portable export: OPENING_CINEMATIC_TIMELINE.json content', () => {
  const ex = require('../tools/export-cinematic.js').build(); eq(ex.totalMs, CIN.totalMs); eq(ex.shots.length, 17); ok(ex.shots[1].character === 'neon_llama' && ex.shots[1].name === 'Neon Llama' && /^#/.test(ex.shots[1].accent)); ok(ex.musicSync.length > 20); JSON.stringify(ex);
});

console.log('Application state machine');
t('every spec state exists, is reachable from startup, and every transition target is a state', () => {
  for (const s of ['startup', 'studio_intro', 'game_intro', 'title', 'main_menu', 'mode_select', 'match_config', 'character_select', 'arena_select', 'lobby', 'loading', 'arena_intro', 'match', 'paused', 'victory', 'results', 'settings', 'training', 'roster', 'credits']) ok(C.states.indexOf(s) >= 0, s);
  const seen = { startup: 1 }, q = ['startup']; while (q.length) for (const n of C.transitions[q.shift()]) { ok(C.transitions[n], 'target ' + n); if (!seen[n]) { seen[n] = 1; q.push(n); } }
  eq(Object.keys(seen).length, C.states.length);
});
t('the full flow is legal step by step; illegal jumps are refused and change nothing', () => {
  const a = LR.app.create(); const flow = ['studio_intro', 'game_intro', 'title', 'main_menu', 'mode_select', 'match_config', 'character_select', 'arena_select', 'lobby', 'loading', 'arena_intro', 'match', 'paused', 'match', 'victory', 'results', 'loading', 'match', 'victory', 'results', 'main_menu'];
  for (const s of flow) ok(LR.app.go(a, s), 'go ' + s + ' from ' + a.state);
  ok(!LR.app.go(a, 'match')); eq(a.state, 'main_menu'); ok(!LR.app.go(a, 'nowhere'));
});
t('Back is defined for every menu screen; settings returns to where it was opened', () => {
  const a = LR.app.create(); a.state = 'main_menu';
  for (const s of ['mode_select', 'match_config', 'character_select', 'arena_select', 'lobby']) { LR.app.go(a, s); ok(LR.app.backTarget(a), s); }
  while (a.state !== 'main_menu') ok(LR.app.back(a));
  LR.app.go(a, 'settings'); eq(LR.app.backTarget(a), 'main_menu'); a.state = 'paused'; LR.app.go(a, 'settings'); eq(LR.app.backTarget(a), 'paused');
});
t('widget catalogue names every Unreal widget of the spec; main menu has exactly the eight functional entries (ONLINE added)', () => {
  for (const w of ['WBP_StartupScreen', 'WBP_StudioIntroduction', 'WBP_TitleScreen', 'WBP_MainMenu', 'WBP_GameModeSelection', 'WBP_MatchConfiguration', 'WBP_PlayerSlot', 'WBP_CharacterSelection', 'WBP_CharacterTile', 'WBP_CharacterPreview', 'WBP_ArenaSelection', 'WBP_PreMatchLobby', 'WBP_LoadingScreen', 'WBP_Settings', 'WBP_TrainingMenu', 'WBP_CharacterRoster', 'WBP_PauseMenu', 'WBP_VictoryScreen', 'WBP_MatchResults', 'WBP_Credits', 'WBP_ConfirmationDialog']) ok(C.widgets.some(x => x.id === w), w);
  eq(C.mainMenu.map(m => m.label).join('|'), 'PLAY|ONLINE|TRAINING|CHARACTER ROSTER|LLAMA RADIO|SETTINGS|CREDITS|EXIT GAME'); ok(C.mainMenu[0].primary);
  const logos = C.startup.filter(x => x.state === 'studio_intro').reduce((s, x) => s + x.ms, 0); ok(logos >= 3500 && logos <= 5000, 'logos ' + logos + ' ms');
  eq(C.startup.find(x => x.id === 'opening').ms, LR.cinematic.totalMs); ok(C.startup.find(x => x.id === 'reveal').ms < 2000);
});

console.log('Match configuration');
t('defaults: Free for All, one human + three AI, 3 lives, 6 minutes, standard ultimates, hazards off, 100% damage and knockback', () => {
  const c = MC.create(); eq(c.mode, 'ffa'); eq(c.slots.map(s => s.type[0]).join(''), 'haaaeeee'); eq(c.rules.lives, 3); eq(c.rules.minutes, 6); eq(c.rules.ultFreq, 'standard'); eq(c.rules.hazards, 'off'); eq(c.rules.damagePct, 100); eq(c.rules.knockbackPct, 100); eq(c.rules.friendlyFire, false);
  eq(JSON.stringify(C.rules.lives.options), '[1,2,3,4,5,10]'); eq(JSON.stringify(C.rules.minutes.options), '[3,5,6,8,10,0]'); eq(JSON.stringify(C.difficulties), '["easy","normal","hard","expert"]');
});
t('fighter count is enforced per mode (2-8, duel = 2, team = format); slots can be added and removed', () => {
  const c = MC.create(); MC.setCount(c, 8); eq(MC.count(c), 8); MC.setCount(c, 99); eq(MC.count(c), 8); MC.setCount(c, 1); eq(MC.count(c), 2); ok(c.slots.some(s => s.type === 'human'));
  MC.setMode(c, 'duel'); eq(MC.count(c), 2); ok(!MC.setSlotType(c, 3, 'ai'), 'duel cannot grow'); ok(!MC.setSlotType(c, 1, 'empty'), 'duel cannot shrink');
  MC.setMode(c, 'team'); eq(MC.count(c), 4); MC.setTeamFormat(c, '4v4'); eq(MC.count(c), 8); eq(MC.active(c).filter(s => s.team === 1).length, 4); MC.setTeamFormat(c, '3v3'); eq(MC.count(c), 6);
  MC.setMode(c, 'ffa'); ok(c.slots.every(s => s.team === 0)); ok(MC.setSlotType(c, 7, 'ai') || MC.count(c) === 8);
});
t('only one local human in this build; a second needs a free device; devices are never shared', () => {
  const c = MC.create(); ok(!MC.setSlotType(c, 1, 'human')); eq(c.slots[1].type, 'ai');
  ok(MC.setSlotType(c, 1, 'human', { maxLocalHumans: 2, devices: ['kbm', 'gamepad0'] })); eq(c.slots[1].device, 'gamepad0');
  c.slots[1].device = 'kbm'; ok(MC.validate(ready(c), { maxLocalHumans: 2, devices: ['kbm', 'gamepad0'] }).some(e => /same input device/.test(e)));
});
t('presets match the spec and stay editable; a custom preset can be saved and re-applied', () => {
  const c = MC.create();
  MC.applyPreset(c, 'llama_games'); eq(MC.count(c), 8); eq(c.rules.lives, 3); eq(c.rules.minutes, 6); eq(c.rules.ultFreq, 'frequent'); eq(c.rules.hazards, 'farm');
  MC.applyPreset(c, 'chaos'); eq(MC.count(c), 8); eq(c.rules.lives, 5); eq(c.rules.minutes, 8); eq(c.rules.ultFreq, 'chaos'); eq(c.rules.hazards, 'farm');
  MC.applyPreset(c, 'duel'); eq(MC.count(c), 2); eq(c.rules.ultFreq, 'standard'); eq(c.rules.hazards, 'off');
  MC.applyPreset(c, 'standard'); eq(MC.count(c), 4);
  MC.setRule(c, 'lives', 10); eq(c.preset, 'custom'); const p = MC.toPreset(c, 'Ten lives'); MC.applyPreset(c, 'standard'); eq(c.rules.lives, 3); MC.applyPreset(c, p); eq(c.rules.lives, 10); eq(c.preset, 'saved');
  MC.applyPreset(c, 'custom'); eq(c.rules.lives, 10, 'Custom keeps the manual rules');
});
t('Ultimate Mayhem forces chaos frequency; rule values are validated (garbage is ignored)', () => {
  const c = MC.create(); MC.setMode(c, 'mayhem'); eq(c.rules.ultFreq, 'chaos');
  MC.setRule(c, 'lives', 6); eq(c.rules.lives, 3); MC.setRule(c, 'damagePct', 9999); eq(c.rules.damagePct, 200); MC.setRule(c, 'ultFreq', '__proto__'); eq(c.rules.ultFreq, 'chaos');
  MC.stepRule(c, 'minutes', 1); eq(c.rules.minutes, 8); MC.stepRule(c, 'hazards', 1); eq(c.rules.hazards, 'farm'); MC.stepRule(c, 'suddenDeath', 1); eq(c.rules.suddenDeath, false);
});
t('validation: needs every human ready; duplicates rule; unbalanced teams; START is blocked until valid', () => {
  const c = MC.create(); ok(MC.validate(c).some(e => /ready/.test(e))); ready(c); eq(MC.validate(c).length, 0);
  MC.setRule(c, 'duplicates', false); MC.setCharacter(c, 0, 'neon_llama'); ok(!MC.setCharacter(c, 1, 'neon_llama'), 'duplicate refused'); c.slots[1].character = 'neon_llama'; ok(MC.validate(c).some(e => /Duplicate/.test(e)));
  c.slots[1].character = 'random'; eq(MC.validate(c).length, 0);
  MC.setMode(c, 'team'); ready(c); eq(MC.validate(c).length, 0); c.slots[1].team = 2; ok(MC.validate(c).some(e => /same size/.test(e)));
});
t('all thirteen characters and Random are selectable; random picks are resolved (unique when duplicates are off)', () => {
  const c = MC.create(); for (const id of LR.matchSetup.playable) ok(MC.setCharacter(c, 0, id), id); eq(LR.matchSetup.playable.length, 13); ok(MC.setCharacter(c, 0, 'random')); ok(!MC.setCharacter(c, 0, 'nobody'));
  MC.setCount(c, 8); MC.setRule(c, 'duplicates', false); const su = MC.toSetup(c, seq()); eq(su.roster.length, 8); eq(new Set(su.roster.map(r => r.character)).size, 8);
  MC.randomize(c, seq(), 'ai'); ok(c.slots.filter(s => s.type === 'ai').every(s => s.character !== 'random')); eq(c.slots[0].character, 'random');
  MC.randomize(c, seq(), 'all'); ok(c.slots[0].character !== 'random'); MC.clearSelection(c, 0); eq(c.slots[0].character, 'random'); eq(c.slots[0].ready, false);
});
t('match settings reach the simulation: lives, duration, ultimate frequency, hazards, respawn, props, meter retention, comeback, arena size', () => {
  const c = ready(MC.create()); Object.assign(c.rules, { lives: 5, minutes: 8, ultFreq: 'frequent', hazards: 'farm', hazardLevel: 'high', respawnSeconds: 4, respawnInvSeconds: 1, props: false, keepMeterPct: 50, comeback: false, suddenDeath: false, arenaSize: 'compact' });
  const m = sim.createMatch(Object.assign({ seed: 5 }, MC.toSetup(c, seq())));
  ok(m.fighters.every(f => f.stocks === 5)); eq(m.cfg.timeFrames, 8 * 3600); eq(m.cfg.ultMult, 1.5); eq(m.cfg.farmChaos, 'high'); ok(m.farm.on); eq(m.cfg.respawnDelay, 240); eq(m.cfg.respawnInvulnerability, 60);
  eq(m.props.length, 0); eq(m.cfg.keepOnLoss, .5); eq(sim.comebackMult(m, m.fighters[0]), 1); eq(m.cfg.suddenDeath, false); eq(m.arena.size, 'compact'); eq(m.fighters.length, 4);
  const d = sim.createMatch(Object.assign({ seed: 5 }, MC.toSetup(ready(MC.create()), seq()))); ok(!d.farm.on); ok(d.props.length > 0); eq(d.cfg.respawnDelay, 120); eq(d.cfg.respawnInvulnerability, 150); eq(d.cfg.keepOnLoss, .75);
});
t('ultimate frequency changes real meter gain (0% / 50% / 100% / 150% / 250%)', () => {
  const gain = u => { const c = ready(MC.create()); c.rules.ultFreq = u; const m = sim.createMatch(Object.assign({ seed: 5 }, MC.toSetup(c, seq()))); const f = m.fighters[0]; f.meter = 0; sim.addMeter(m, f, 10, 'dealt'); return f.meter; };
  const base = gain('standard'); ok(base > 0); eq(gain('disabled'), 0); ok(Math.abs(gain('rare') / base - .5) < 1e-9); ok(Math.abs(gain('frequent') / base - 1.5) < 1e-9); ok(Math.abs(gain('chaos') / base - 2.5) < 1e-9);
});
t('damage and knockback multipliers are independent (first landed hit of identical seeded matches)', () => {
  const first = (dp, kp) => { const c = ready(MC.create()); c.slots[0].type = 'ai'; c.slots[0].character = 'neon_llama'; c.rules.damagePct = dp; c.rules.knockbackPct = kp; const m = sim.createMatch(Object.assign({}, MC.toSetup(c, seq()), { seed: 11 }));
    const br = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, 100 + f.id));
    for (let i = 0; i < 4000; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = br[f.id].think(m, f); }); sim.step(m, it); const h = m.events.find(e => e.type === 'hit' && !e.shielded && e.damage > 0); if (h) return h; m.events.length = 0; } throw new Error('no hit'); };
  const a = first(100, 100), b = first(200, 100), c = first(100, 200);
  ok(Math.abs(b.damage / a.damage - 2) < 1e-6, 'damage x2: ' + b.damage / a.damage); ok(Math.abs(b.k / a.k - 1) < .03, 'base knockback is not doubled by damage (only the usual growth with the victim\'s %): ' + a.k + ' vs ' + b.k);
  ok(Math.abs(c.damage - a.damage) < 1e-6, 'damage unchanged by knockback'); ok(Math.abs(c.k / a.k - 2) < 1e-6, 'knockback x2');
});
t('lobby summary lists mode, arena, fighters and the rules; advanced rules appear only when changed', () => {
  const c = MC.create(); let s = MC.summary(c).map(r => r[0]).join('|'); ok(/Mode\|Arena\|Fighters\|Starting lives\|Match duration\|Ultimate frequency\|Environmental hazards\|Damage\|Knockback/.test(s), s); ok(!/Respawn/.test(s));
  MC.setRule(c, 'respawnSeconds', 4); ok(MC.summary(c).some(r => r[0] === 'Respawn delay' && r[1] === '4 s')); MC.setMode(c, 'team'); ok(MC.summary(c).some(r => r[0] === 'Friendly fire'));
});

console.log('Teams, AI difficulty, training');
const teamMatch = ff => { const c = MC.create(); MC.setMode(c, 'team'); c.rules.friendlyFire = !!ff; ready(c); return sim.createMatch(Object.assign({ seed: 9 }, MC.toSetup(c, seq()))); };
t('team battle: allies are not targeted and cannot be hit; friendly fire turns hits back on', () => {
  let m = teamMatch(false); const [a, b, x] = m.fighters; eq(a.team, 1); eq(b.team, 1); eq(x.team, 2); eq(m.fighters[3].team, 2);
  a.x = 0; a.z = 0; b.x = .8; b.z = 0; x.x = 9; x.z = 0; m.fighters[3].x = -9; eq(sim.nearest(m, a)[0].team, 2); ok(sim.foesOf(m, a).every(f => f.team === 2));
  const hit = { damage: 10, knockback: { base: 1, scale: 1 }, lift: { base: .1, scale: 0 }, stun: { base: 10, scale: 0 }, dir: { x: 1, z: 0 }, strength: 'medium', melee: true };
  b.inv = 0; x.inv = 0; eq(sim.resolveHit(m, a, b, hit), null); eq(b.dmg, 0); ok(sim.resolveHit(m, a, x, hit)); ok(x.dmg > 0);
  m = teamMatch(true); m.fighters[1].inv = 0; ok(sim.resolveHit(m, m.fighters[0], m.fighters[1], hit)); ok(m.fighters[1].dmg > 0);
});
t('team battle ends when one team is left; the result names the winning team', () => {
  const m = teamMatch(false); m.fighters[2].stocks = 0; m.fighters[3].stocks = 0; m.fighters.forEach(f => { f.inv = 0; }); sim.step(m, {});
  ok(m.over); eq(m.result.winnerTeam, 1); const r = LR.results.build(m); eq(r.winnerTeam, 1); eq(r.rows.filter(x => x.place === 1).length, 2); eq(r.rows.filter(x => x.place === 2).length, 2);
});
t('AI difficulty is assigned per fighter and changes how the bot thinks (never damage)', () => {
  const c = ready(MC.create()); MC.setDifficulty(c, 1, 'easy'); MC.setDifficulty(c, 2, 'expert'); const m = sim.createMatch(Object.assign({ seed: 2 }, MC.toSetup(c, seq())));
  eq(m.fighters[1].difficulty, 'easy'); eq(m.fighters[2].difficulty, 'expert'); eq(m.fighters[3].difficulty, 'normal'); eq(m.cfg.damageMult, 1);
  const P = LR.aiProfiles.get('default'), T = d => LR.ai.tuneProfile(P, d), ord = ['easy', 'normal', 'hard', 'expert'];
  eq(T('normal'), P, 'normal = the unchanged profile');
  for (let i = 1; i < ord.length; i++) { const lo = T(ord[i - 1]), hi = T(ord[i]); ok(hi.reactProb > lo.reactProb, 'reaction ' + ord[i]); ok(hi.decideCd[1] < lo.decideCd[1], 'decision speed'); ok(hi.ultProb > lo.ultProb, 'ultimate usage'); ok(hi.shieldChance >= lo.shieldChance, 'defence'); ok(hi.reactDelay <= lo.reactDelay); }
  ok(T('easy').recoverDepth > 0 && !T('expert').recoverDepth, 'recovery competence'); MC.setAllDifficulty(c, 'hard'); ok(c.slots.every(s => s.difficulty === 'hard'));
});
t('every difficulty plays a full bot match on Kahler Farms without errors', () => {
  for (const d of C.difficulties) { const c = ready(MC.create()); c.slots[0].type = 'ai'; MC.setAllDifficulty(c, d); const m = sim.createMatch(Object.assign({}, MC.toSetup(c, seq()), { seed: 21 }));
    const br = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, 5 + f.id, f.difficulty));
    for (let i = 0; i < 1800 && !m.over; i++) { const it = {}; m.fighters.forEach(f => { if (sim.alive(f)) it[f.id] = br[f.id].think(m, f); }); sim.step(m, it); m.events.length = 0; }
    ok(m.fighters.every(f => isFinite(f.x) && isFinite(f.dmg)), d); }
});
t('training: stationary / defensive / aggressive opponents, infinite lives, no timer, start damage, instant ultimate', () => {
  const su = LR.training.toSetup({ character: 'grey_llama', opponent: 'blue_llama', behavior: 'stationary', infiniteLives: true, unlimitedTime: true, instantUlt: true, startDamage: 80 });
  const m = sim.createMatch(Object.assign({ seed: 1 }, su)); eq(m.fighters[0].character, 'grey_llama'); eq(m.fighters[1].character, 'blue_llama'); ok(m.cfg.unlimitedLives); eq(m.cfg.timeFrames, 0); eq(m.fighters[1].dmg, 80); eq(m.arena.id, 'kahler_farms');
  const idle = LR.ai.createBrain(LR.characters.get('blue_llama').ai, 1, 'normal', 'stationary').think(m, m.fighters[1]); ok(!idle.mx && !idle.attackPress && !idle.ultimate);
  for (let i = 0; i < 200; i++) sim.step(m, {}); ok(m.fighters[0].ultReady, 'instant ultimate'); eq(m.fighters[1].meter < LR.characters.get('blue_llama').ultimate.meterMax, true, 'the bot does not get it');
  ok(LR.ai.tuneProfile(LR.aiProfiles.get('default'), 'normal', 'defensive').shieldChance > .8); ok(LR.ai.tuneProfile(LR.aiProfiles.get('default'), 'normal', 'aggressive').comboW > LR.aiProfiles.get('default').comboW);
  eq(LR.training.clean({ startDamage: 9999, behavior: 'x', character: 'nobody' }).startDamage, 200);
});

console.log('Results, bindings, save data');
t('bindings: conflicts are detected and refused, a forced rebind swaps, reset restores, saved garbage is rejected', () => {
  const tb = LR.controls.createBindings(); eq(LR.bindings.conflicts(tb).length, 0);
  let r = LR.bindings.rebind(tb, 'jump', 'KeyQ'); ok(!r.ok); eq(r.conflict.join(), 'ranged'); eq(tb.jump[0], 'Space');
  r = LR.bindings.rebind(tb, 'jump', 'KeyQ', true); ok(r.ok); eq(tb.jump[0], 'KeyQ'); ok(tb.ranged.indexOf('KeyQ') < 0); eq(LR.bindings.conflicts(tb).length, 0);
  ok(LR.bindings.rebind(tb, 'ultimate', 'KeyP').ok); eq(tb.ultimate[0], 'KeyP'); ok(!LR.bindings.rebind(tb, 'pause', 'KeyP').ok); ok(!LR.bindings.rebind(tb, 'jump', 'Escape').ok);
  LR.bindings.reset(tb); eq(tb.jump[0], 'Space'); eq(LR.bindings.clean({ jump: ['KeyQ'] }).jump[0], 'Space', 'a conflicting saved table falls back to defaults'); eq(LR.bindings.clean({ jump: ['KeyJ'] }).jump[0], 'KeyJ');
});
t('save data is versioned; an old (v1) save is migrated; hostile values fall back to defaults', () => {
  const v1 = { volume: .3, fov: 75, invertY: true, character: 'grey_llama', match: { lives: 5, minutes: 10, ultFreq: 'frequent', farmChaos: 'high', arenaSize: 'compact' }, hudScale: 99 };
  const p = LR.save.load(null, v1); eq(p.version, 2); eq(p.migratedFrom, 1); eq(p.settings.volume, .3); eq(p.settings.fov, 75); eq(p.settings.invertY, true); eq(p.settings.hudScale, 1.5, 'clamped'); eq(p.lastCharacter, 'grey_llama');
  eq(p.matchConfig.slots[0].character, 'grey_llama'); eq(p.matchConfig.rules.lives, 5); eq(p.matchConfig.rules.minutes, 10); eq(p.matchConfig.rules.ultFreq, 'frequent'); eq(p.matchConfig.rules.hazards, 'farm'); eq(p.matchConfig.rules.hazardLevel, 'high');
  const s = JSON.parse(JSON.stringify(LR.save.serialize(p))); eq(s.version, 2); eq(s.game, 'llama_royale'); const q = LR.save.load(s, v1); eq(q.migratedFrom, null); eq(q.matchConfig.rules.lives, 5); eq(q.settings.volume, .3);
  const bad = LR.save.load({ version: 2, settings: { volume: 'loud', defaultDifficulty: 'god', skipStartup: 'yes' }, matchConfig: { mode: 'x', slots: [{ type: 'human' }, { type: 'human' }, 7], rules: { lives: -1 } }, presets: [{ name: 'ok', rules: { lives: 10, evil: 1 } }, 5], lastCharacter: {} }, null);
  eq(bad.settings.volume, .6); eq(bad.settings.defaultDifficulty, 'normal'); eq(bad.settings.skipStartup, false); eq(bad.matchConfig.mode, 'ffa'); eq(bad.matchConfig.slots.filter(x => x.type === 'human').length, 1); eq(bad.matchConfig.rules.lives, 3); eq(bad.presets.length, 1); eq(bad.presets[0].rules.lives, 10); eq(bad.presets[0].rules.evil, undefined);
  eq(LR.save.KEY, 'schneeburg-gaming.the-llama-games.llama-royale.save'); ok(LR.save.LEGACY_KEYS.indexOf('llama-royale-settings-v1') >= 0);
  const fresh = LR.save.load(null, null); eq(fresh.settings.skipStartup, false); eq(fresh.matchConfig.slots[0].character, 'neon_llama');
});
t('every setting shown in the settings screen exists; categories cover the spec; character screens read the real definitions', () => {
  eq(C.settingsCategories.map(x => x.name).join('|'), 'Graphics|Audio|Controls|Gameplay|Interface|Accessibility');
  for (const cat of C.settingsCategories) for (const k of cat.keys) ok(LR.controls.settings[k], cat.id + '.' + k);
  for (const k of ['skipStartup', 'skipArenaIntro', 'menuBackgrounds', 'reducedMotion', 'defaultDifficulty', 'defaultPreset']) ok(LR.controls.settings[k], k);
  for (const id of LR.matchSetup.playable) { const d = LR.characters.get(id); for (const [k] of C.statBars) ok(typeof d.ratings[k] === 'number', id + ' ' + k); ok(d.description && d.archetype && d.ultimate.name && d.abilityText.length, id); }
  eq(C.tips.length, 10); ok(C.credits.every(s => s.lines.length)); ok(!JSON.stringify(C.credits).match(/Inc\.|LLC|Ltd/));
});
t('portable export: branding and menu configuration JSON', () => {
  const ex = require('../tools/export-menu.js').build(); eq(ex.branding.game.fullTitle, B.game.fullTitle); eq(ex.menu.states.length, C.states.length); eq(ex.menu.modes.length, 5); ok(ex.menu.rules.lives.options); ok(ex.menu.widgets.length >= 21); ok(ex.defaults.matchConfig.slots.length === 8); JSON.stringify(ex);
});

/* ------------------------------------------------------------------ Part 2: the bundled game with the application shell */
console.log('Application flow (bundled game, stand-in THREE + fake DOM)');
const smoke = fs.readFileSync(path.join(__dirname, 'smoke-browser.js'), 'utf8');
const head = smoke.slice(0, smoke.indexOf('const LR = ctx.LR;')).replace('LR_AUTOSTART: true,', 'localStorage: STORE,').replace('LR_NO_INTRO: true,', '').replace("['wrap',", "['app', 'cine', 'dbg', 'say', 'wrap',");
const store = {}, STORE = { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); } };
store['llama-royale-settings-v1'] = JSON.stringify({ volume: .4, character: 'orange_llama', match: { lives: 5 } });
const env = new Function('require', '__dirname', 'STORE', head + '; return { ctx, els, winL, counts, step(ms) { now += ms; const cb = rafCb; cb(now); } };')(require, __dirname, STORE);
const G = env.ctx.LR, frames = n => { for (let i = 0; i < n; i++) env.step(1000 / 60); }, A = () => G.game.app, menu = () => G.menu;
const keydown = code => (env.winL.keydown || []).forEach(fn => fn({ code, preventDefault() {}, stopPropagation() {}, target: {} }));
const html = () => menu().html();

t('first launch: sound gate -> Schneeburg Industries -> Schneeburg Gaming -> the full opening cinematic -> title screen', () => {
  eq(A().state, 'startup'); ok(/CLICK OR PRESS ANY KEY TO START/.test(html()), 'audio gate (browsers need a gesture for sound)');
  eq(G.audio.music.want(), 'none', 'silent at the click-to-start gate'); keydown('Enter'); frames(1); eq(G.audio.music.want(), 'intro', 'the Main Theme starts on the first screen after the click to start'); eq(A().state, 'studio_intro'); ok(/SCHNEEBURG/.test(html()) && /INDUSTRIES/.test(html()), 'parent logo first'); ok(!/GAMING/.test(html()));
  frames(125); eq(A().state, 'studio_intro'); ok(/GAMING/.test(html()) && /A DIVISION OF SCHNEEBURG INDUSTRIES/.test(html()), 'studio logo'); eq(G.game.scene, 'opening', 'the cinematic scene is built behind the logos');
  frames(130); eq(A().state, 'game_intro'); ok(G.opening.active); eq(G.opening.match.fighters.length, 13); ok(G.profile.seenOpening);
  const rec = {}, O = G.opening; let guard = 0;
  while (O.active && guard++ < 60 * 50) { frames(1); const s = O.shot; if (!s) continue; const r = rec[s.id] || (rec[s.id] = { n: 0, cut: 0 }); r.n++; if (s.character) { const f = O.match.fighters.find(x => x.character === s.character); if ((O.match.cutscene && O.match.cutscene.owner === f.id) || f.ultActive) r.cut++; } }
  eq(Object.keys(rec).join(), LR.cinematic.shots.map(x => x.id).join(), 'every shot played in order');
  ok(G.ui.quotes.list().some(q => q.source === 'cinematic'), 'cinematic lines are logged'); ok(!/Fuck Crocs|turnips/.test(JSON.stringify(env.els.cine.children.map(c => c.innerHTML + c.textContent))), 'but never shown');
  for (const id of LR.cinematic.order) { const r = rec[id.replace('_llama', '')]; ok(r.cut > r.n * .5, id + ': its real ultimate animation plays in its shot'); }
  frames(5); eq(A().state, 'title'); ok(/PRESS ANY BUTTON TO START/.test(html())); ok(html().indexOf('v' + G.version) >= 0, 'version shown'); eq(G.game.scene, 'bg'); ok(G.timeScale == null || G.timeScale === 1);
});
t('old save was migrated into the new profile (character, lives, volume)', () => {
  eq(G.profile.lastCharacter, 'orange_llama'); eq(G.profile.matchConfig.rules.lives, 5); eq(G.settings.volume, .4); ok(store[G.save.KEY], 'written under the new key'); ok(store['llama-royale-settings-v1'], 'old key kept');
});
t('title -> main menu (any key); seven options; PLAY is focused; descriptions come from data', () => {
  keydown('KeyX'); eq(A().state, 'main_menu'); for (const l of ['PLAY', 'TRAINING', 'CHARACTER ROSTER', 'SETTINGS', 'CREDITS', 'EXIT GAME']) ok(html().indexOf('>' + l + '<') >= 0, l);
  eq(G.game.scene, 'bg'); frames(30); ok(G.game.match.frame > 0, 'background is alive');
});
t('PLAY -> mode select (5 modes) -> Team Battle config -> rules -> character select -> arena -> lobby', () => {
  menu().act('main', 'play'); eq(A().state, 'mode_select'); for (const n of ['FREE FOR ALL', 'TEAM BATTLE', 'DUEL', 'ULTIMATE MAYHEM', 'CUSTOM BATTLE']) ok(html().indexOf(n) >= 0, n);
  menu().act('mode', 'team'); eq(A().state, 'match_config'); eq(G.matchConfig.count(A().mc), 4);
  menu().act('rule', 'lives', -1); eq(A().mc.rules.lives, 2); menu().act('rule', 'hazards', 1); eq(A().mc.rules.hazards, 'farm'); menu().act('rule', 'friendlyFire', 1); menu().act('allDiff', '', 1); eq(A().mc.slots[1].difficulty, 'hard');
  menu().act('advanced'); ok(/Respawn delay/.test(html())); menu().act('slotType', '1'); ok(/One local player|cannot change/.test(html()), 'refused with a message');
  menu().act('go', 'character_select'); eq(A().state, 'character_select'); eq(G.game.scene, 'show'); frames(5); eq(G.game.match.fighters[0].character, 'orange_llama', 'preview shows the last character');
  eq((html().match(/data-act="char"/g) || []).length, 14, '13 fighters + Random'); ok(/NOT READY/.test(html()));
  menu().act('go', 'arena_select'); eq(A().state, 'character_select', 'cannot continue before ready');
  menu().act('char', 'grey_llama'); eq(A().mc.slots[0].character, 'grey_llama'); ok(A().mc.slots[0].ready); frames(20); eq(G.game.match.fighters[0].character, 'grey_llama');
  menu().act('rndAI'); ok(A().mc.slots.filter(s => s.type === 'ai').every(s => s.character !== 'random')); menu().act('csSlot', '1'); menu().act('char', 'blue_llama'); eq(A().mc.slots[1].character, 'blue_llama');
  menu().act('go', 'arena_select'); eq(A().state, 'arena_select'); ok(/KAHLER FARMS/.test(html()) && /CADILLAC, MICHIGAN/.test(html()) && /thirteen extraordinary idiots/.test(html())); eq((html().match(/class="arena/g) || []).length, 1, 'exactly one arena');
  menu().act('go', 'lobby'); eq(A().state, 'lobby'); ok(/START BATTLE/.test(html()) && /Team Battle/.test(html()) && /Friendly fire/.test(html()));
  menu().back(); eq(A().state, 'arena_select'); menu().back(); eq(A().state, 'character_select'); eq(A().mc.slots[0].character, 'grey_llama', 'selections survive going back'); menu().act('go', 'arena_select'); menu().act('go', 'lobby');
});
t('START BATTLE -> loading screen (title, arena, fighters, tip, real progress) -> arena intro -> match with the configured rules', () => {
  menu().act('launch', 'battle'); eq(A().state, 'loading'); ok(/THE LLAMA GAMES: LLAMA ROYALE/.test(html()) && /KAHLER FARMS/.test(html()) && /TIP/.test(html()) && /Schneeburg Gaming/.test(html()));
  let seen = []; for (let i = 0; i < 12 && A().state === 'loading'; i++) { frames(1); const p = /(\d+)%<\/span>/.exec(html()); if (p) seen.push(+p[1]); }
  ok(seen.indexOf(35) >= 0 && seen.indexOf(80) >= 0, 'progress steps ' + seen.join(',')); eq(A().state, 'arena_intro'); eq(G.game.scene, 'battle'); eq(G.audio.music.want(), 'battle', 'loading -> arena intro starts the battle playlist (this transition does not go through onState)');
  const m = G.game.match; eq(m.fighters.length, 4); eq(m.fighters[0].character, 'grey_llama'); eq(m.fighters[0].controller, 'human'); eq(m.fighters[1].character, 'blue_llama'); eq(m.fighters.map(f => f.team).join(''), '1122');
  ok(m.fighters.every(f => f.stocks === 2)); eq(m.cfg.friendlyFire, true); ok(m.farm.on); eq(m.fighters[1].difficulty, 'hard'); eq(m.frame, 0, 'nobody moves during the intro');
  frames(60); eq(m.frame, 0, 'bots cannot act before FIGHT!'); frames(600); eq(A().state, 'match'); ok(m.frame > 0); eq(G.audio.music.want(), 'battle'); eq(env.els.app.style.display, 'none');
});
t('pause stops everything; resume continues; restart asks first', () => {
  const m = G.game.match; (env.winL.blur || []).forEach(fn => fn({})); eq(A().state, 'paused'); for (const l of ['RESUME', 'RESTART MATCH', 'SETTINGS', 'RETURN TO CHARACTER SELECTION', 'RETURN TO MAIN MENU']) ok(html().indexOf(l) >= 0, l);
  const f0 = m.frame, c0 = m.clock; frames(40); eq(m.frame, f0); eq(m.clock, c0); ok(/MUSIC: ON/.test(html()) && /SOUND: ON/.test(html()), 'pause menu shows the Music and Sound switches'); menu().act('quick', 'soundOn'); eq(G.settings.soundOn, false); ok(/SOUND: OFF/.test(html())); menu().act('quick', 'soundOn'); eq(G.settings.soundOn, true);
  menu().act('go', 'settings'); eq(A().state, 'settings'); frames(5); eq(m.frame, f0); menu().act('setCancel'); eq(A().state, 'paused'); eq(G.audio.music.want(), 'battle', 'settings opened from the pause menu keep the battle playlist');
  menu().act('askRestart'); ok(/RESTART MATCH\?/.test(html())); menu().act('dlgNo'); eq(A().state, 'paused');
  menu().act('resume'); eq(A().state, 'match'); frames(10); ok(m.frame > f0); eq(G.audio.music.want(), 'battle', 'the battle playlist plays during the match');
});
t('match end -> GAME! -> victory ceremony (podium, placements, phases) -> results -> statistics; REMATCH reuses the configuration and resets the world', () => {
  let m = G.game.match; m.fighters[0].stats.kos = 2; const c0 = G.profile.career.matches;
  for (const id of [2, 3]) { m.fighters[id].stocks = 1; m.fighters[id].lastHit = { by: 0, t: m.frame }; G.sim.respawn(m, m.fighters[id]); } frames(3);
  ok(m.over); eq(A().state, 'victory'); ok(/GAME!/.test(html())); eq(m.final.winnerTeam, 1); eq(G.profile.career.matches, c0 + 1, 'career recorded');
  const before = JSON.stringify(m.final); frames(100); eq(G.game.scene, 'ceremony'); ok(G.ceremony.active); eq(G.ceremony.slots.length, 4, 'every participant on the podium set');
  eq(G.ceremony.slots.filter(s => s.tier === 1).length, 2, 'the winning team shares the gold tier'); eq(G.ceremony.slots.filter(s => s.tier === 2).length, 2);
  const seen = []; for (let i = 0; i < 60 * 14 && A().state === 'victory'; i++) { frames(1); const ph = G.ceremony.phase; if (ph && seen[seen.length - 1] !== ph) seen.push(ph); }
  eq(seen.join(), 'winner,podium,roster,last,champion'); eq(A().state, 'results', 'ceremony ends on the results'); eq(JSON.stringify(m.final), before, 'results never change');
  for (const l of ['REMATCH', 'CHANGE CHARACTERS', 'CHANGE MATCH RULES', 'CHANGE ARENA', 'VIEW DETAILED STATISTICS', 'RETURN TO MAIN MENU', 'WINNING TEAM', 'Golden Llama']) ok(html().indexOf(l) >= 0, l);
  eq(menu().results.rows.length, 4); eq(menu().results.rows.find(r => r.id === 0).kos, 4); ok(/class="[^"]*gold/.test(html()));
  eq(G.audio.music.want(), 'victory', 'the Main Theme returns for the victory sequence and results'); menu().act('rowToggle', '0'); ok(/Strongest launch/.test(html()), 'row expands'); menu().act('go', 'stats'); eq(A().state, 'stats'); ok(/Your career/.test(html()) && /AI fighters/.test(html()) && /Airborne/.test(html())); keydown('Escape'); eq(A().state, 'results'); eq(G.game.scene, 'ceremony');
  menu().act('launch', 'rematch'); frames(12); m = G.game.match; ok(!m.over); eq(G.game.scene, 'battle'); eq(m.fighters[0].character, 'grey_llama'); eq(m.fighters.map(f => f.team).join(''), '1122'); ok(m.fighters.every(f => f.stocks === 2 && f.dmg === 0)); eq(m.entities.length, 0); eq(m.hazards.length, 0); ok(!G.ceremony.match, 'ceremony disposed');
  frames(700); eq(A().state, 'match');
});
t('the ceremony can be skipped at once; Quick results skips it entirely', () => {
  let m = G.game.match; for (const id of [2, 3]) { m.fighters[id].stocks = 1; G.sim.respawn(m, m.fighters[id]); } frames(3); ok(m.over); frames(100); eq(G.game.scene, 'ceremony');
  keydown('Space'); eq(A().state, 'results'); menu().act('launch', 'rematch'); frames(712); m = G.game.match;
  G.settings.quickResults = true; for (const id of [2, 3]) { m.fighters[id].stocks = 1; G.sim.respawn(m, m.fighters[id]); } frames(3); frames(100); eq(A().state, 'results'); eq(G.game.scene, 'battle', 'no ceremony'); G.settings.quickResults = false;
  menu().act('launch', 'rematch'); frames(712);
});
t('ceremony: all thirteen first-place celebrations and all thirteen last-place reactions run (2 and 8 fighters, duplicates)', () => {
  const errs = []; const oldErr = env.ctx.console.error; env.ctx.console.error = (...a) => errs.push(a.join(' '));
  const mkRes = chars => { const m = G.sim.createMatch({ arena: 'kahler_farms', ruleset: 'ffa', seed: 3, roster: chars.map(c => ({ character: c, controller: 'bot' })), match: { preset: 'custom', lives: 1, minutes: 0 } });
    for (let k = chars.length - 1; k >= 1; k--) { G.sim.step(m, {}); m.fighters[k].lastHit = { by: 0, t: m.frame }; G.sim.respawn(m, m.fighters[k]); } G.sim.step(m, {}); return G.results.build(m); };
  const C = G.ceremony, play = (n, fn) => { for (let i = 0; i < n; i++) { C.frame(1000 / 60); if (fn) fn(); } };
  for (const id of G.matchSetup.playable) {
    const other = id === 'neon_llama' ? 'black_llama' : 'neon_llama';
    let r = mkRes([id, other]); eq(r.rows[0].character, id); C.start(r); let ult = false, hiddenAt0 = null;
    play(60 * 3, () => { const f = C.match.fighters[0]; if ((C.match.cutscene && C.match.cutscene.owner === 0) || f.ultActive || f.tauntT > 0) ult = true; if (hiddenAt0 == null) hiddenAt0 = C.hidden.has(0); });
    const P = G.victory.profiles[id];
    if (P.first.proto === 'ult') ok(ult, id + ': first-place celebration plays its ultimate animation (or a taunt)');
    if (P.first.proto === 'late') { ok(hiddenAt0, 'Ice: the podium starts empty'); ok(!C.hidden.has(0), 'Ice: then he appears'); }
    r = mkRes([other, id]); C.start(r); play(60 * 9); const lastSlot = C.slots.find(s => s.row.character === id && s.react === 'last'); ok(lastSlot, id + ' gets the last-place reaction');
    if (P.last.proto === 'absent') ok(C.hidden.has(lastSlot.f.id), 'Ice: his last-place spot is empty');
    if (P.last.proto === 'dazed') eq(lastSlot.f.state, 'shield_break', id + ' dazed');
    C.dispose();
  }
  const r8 = mkRes(['neon_llama', 'neon_llama', 'grey_llama', 'blue_llama', 'fall_llama', 'ice_llama', 'white_llama', 'orange_llama']); C.start(r8); play(60 * 14);
  eq(C.slots.length, 8); eq(C.slots.filter(s => s.tier === 0).length, 5, 'places 4-8 on numbered ground spots'); ok(C.slots.every(s => isFinite(s.f.x) && Math.abs(s.f.y - s.y) < .5), 'everyone stays on their spot');
  C.dispose(); env.ctx.console.error = oldErr; eq(errs.length, 0, errs[0]);
});
t('return to main menu abandons the match after confirmation; the menu background comes back', () => {
  (env.winL.blur || []).forEach(fn => fn({})); menu().act('askMenu'); ok(/RETURN TO MAIN MENU\?/.test(html())); menu().act('dlgYes'); eq(A().state, 'main_menu'); eq(G.game.scene, 'bg'); frames(20);
});
t('settings: change, cancel discards, apply persists; restore defaults; rebinding updates the prompts', () => {
  eq(G.audio.music.want(), 'menu', 'the main menu keeps the music going'); ok(/MUSIC: ON/.test(html()) && /SOUND: ON/.test(html()), 'main menu shows the switches'); menu().act('quick', 'musicOn'); eq(G.settings.musicOn, false); ok(/MUSIC: OFF/.test(html())); eq(JSON.parse(STORE.getItem(G.save.KEY)).settings.musicOn, false, 'saved immediately'); menu().act('quick', 'musicOn'); eq(G.settings.musicOn, true); menu().act('quick', 'bogus'); menu().act('main', 'radio'); eq(A().state, 'radio'); { const h = html(); ok(/THE LLAMA GAMES: LLAMA ROYALE/.test(h) && /Original Game Soundtrack/.test(h) && /14 Tracks/.test(h) && /Produced by Schneeburg Gaming/.test(h) && /A Division of Schneeburg Industries/.test(h), 'album branding'); ok(/NOW PLAYING/.test(h) && /SHUFFLE/.test(h) && /REPEAT PLAYLIST/.test(h) && /MUSIC VOLUME/.test(h) && /data-seekbar/.test(h) && /id="rViz"/.test(h), 'player controls');
    eq((h.match(/class="trow/g) || []).length, 14, '14 numbered tracks'); ok(/The Llama Games — Main Theme/.test(h) && /Green Eggs &amp; Ham/.test(h) && /The Llama Games — Retro 8-Bit Edition/.test(h) && />01</.test(h) && />14</.test(h), 'titles and numbers'); ok(/\d:\d\d<\/em>/.test(h), 'durations'); if (process.env.LR_DUMP_RADIO) require('fs').writeFileSync(process.env.LR_DUMP_RADIO, h); }
  menu().act('radioFav', 'flood'); ok(G.profile.radio.favorites.indexOf('flood') >= 0 && JSON.parse(STORE.getItem(G.save.KEY)).radio.favorites.indexOf('flood') >= 0, 'favourite saved'); menu().act('radioFilter'); eq((html().match(/class="trow/g) || []).length, 1, 'favourites filter'); menu().act('radioFilter');
  menu().act('radioEnable', 'reclaimer'); ok(G.profile.radio.disabled.indexOf('reclaimer') >= 0 && /BATTLE OFF/.test(html())); menu().act('radioEnable', 'reclaimer'); menu().act('radioShuffle'); ok(G.profile.radio.shuffle); menu().act('radioShuffle'); menu().act('radioRepeat'); eq(G.profile.radio.repeat, 'off'); menu().act('radioRepeat'); menu().act('radioRepeat'); eq(G.profile.radio.repeat, 'all');
  menu().act('radioVol', null, -1); eq(G.settings.musicVolume, .95); ok(/95%/.test(html())); menu().act('radioVol', null, 1); menu().back(); eq(A().state, 'main_menu'); menu().act('radioFav', 'flood'); menu().act('main', 'settings'); eq(A().state, 'settings'); menu().act('setCat', 'audio'); menu().act('set', 'musicVolume', -1); menu().act('setCancel'); eq(G.settings.musicVolume, 1); eq(A().state, 'main_menu');
  menu().act('main', 'settings'); menu().act('setCat', 'gameplay'); menu().act('set', 'skipStartup', 1); menu().act('set', 'skipArenaIntro', 1); menu().act('set', 'defaultDifficulty', 1);
  menu().act('setCat', 'controls'); ok(/Jump/.test(html())); menu().act('rebind', 'ultimate'); ok(/Press a key/.test(html())); keydown('KeyQ'); ok(/Used by Ranged/.test(html()), 'conflict shown'); keydown('KeyP'); ok(!/Press a key/.test(html()));
  menu().act('setApply'); eq(G.settings.skipStartup, true); eq(G.settings.defaultDifficulty, 'hard'); eq(G.profile.bindings.ultimate[0], 'KeyP'); eq(G.hud.labelOverrides.ultimate, 'P');
  const saved = JSON.parse(store[G.save.KEY]); eq(saved.settings.skipStartup, true); eq(saved.bindings.ultimate[0], 'KeyP'); eq(saved.matchConfig.mode, 'team'); eq(saved.lastCharacter, 'grey_llama');
  menu().act('main', 'settings'); menu().act('setDefaults'); menu().act('setApply'); eq(G.settings.skipStartup, false); eq(G.profile.bindings.ultimate[0], 'KeyF');
});
t('training, roster, credits and exit all do what they say', () => {
  menu().act('main', 'roster'); eq(A().state, 'roster'); menu().act('roster', 'fall_llama'); ok(/FALL LLAMA/.test(html()) && /Strengths/.test(html()) && /Surveillance Network/.test(html()) && /Signature weapon/.test(html()) && /Ultimate/.test(html())); frames(20); eq(G.game.match.fighters[0].character, 'fall_llama'); menu().back(); eq(A().state, 'main_menu');
  menu().act('main', 'credits'); ok(/THE LLAMA GAMES: LLAMA ROYALE/.test(html()) && /Developed and published by Schneeburg Gaming\./.test(html()) && /A division of Schneeburg Industries\./.test(html()) && /Inspired by the Llama Games in Cadillac, Michigan\./.test(html())); menu().back();
  menu().act('main', 'training'); eq(A().state, 'training'); menu().act('tr', 'instantUlt', 1); menu().act('tr', 'behavior', 1); menu().act('launch', 'training'); frames(12);
  let m = G.game.match; eq(m.fighters.length, 2); ok(m.cfg.unlimitedLives && m.cfg.instantUlt); eq(m.fighters[1].behavior, 'defensive'); eq(m.meta.modeLabel, 'TRAINING'); frames(700); eq(A().state, 'match');
  (env.winL.blur || []).forEach(fn => fn({})); ok(/TRAINING OPTIONS/.test(html())); menu().act('go', 'training'); menu().act('tr', 'startDamage', 1); menu().act('launch', 'training'); frames(12); eq(G.game.match.fighters[1].dmg, 10, 'applied and reset');
  frames(700); (env.winL.blur || []).forEach(fn => fn({})); menu().act('askMenu'); menu().act('dlgYes');
  menu().act('main', 'exit'); ok(/EXIT LLAMA ROYALE\?/.test(html()) && /EXIT GAME/.test(html()) && /CANCEL/.test(html())); menu().act('dlgYes'); eq(A().state, 'title');
});
t('a full free-for-all with eight fighters and Farm Chaos runs from the menus to a result', () => {
  keydown('Enter'); menu().act('main', 'play'); menu().act('mode', 'ffa'); menu().act('preset', 'llama_games'); eq(G.matchConfig.count(A().mc), 8); menu().act('go', 'character_select'); menu().act('ready'); menu().act('go', 'arena_select'); menu().act('go', 'lobby'); menu().act('launch', 'battle'); frames(12);
  const m = G.game.match; eq(m.fighters.length, 8); ok(m.farm.on); eq(m.cfg.ultMult, 1.5); eq(m.arena.size, 'standard'); frames(1500); ok(m.frame > 600, 'simulated ' + m.frame); ok(m.fighters.every(f => isFinite(f.x)));
});

t('watch the opening again from Credits; any key skips it and returns to Credits', () => {
  if (A().state === 'match' || A().state === 'arena_intro') { frames(700); (env.winL.blur || []).forEach(fn => fn({})); menu().act('askMenu'); menu().act('dlgYes'); }
  if (A().state === 'title') keydown('Enter'); eq(A().state, 'main_menu');
  menu().act('main', 'credits'); ok(/WATCH OPENING CINEMATIC/.test(html())); menu().act('watchOpening'); eq(A().state, 'game_intro'); ok(G.opening.active); frames(240); ok(G.opening.t > 3000);
  keydown('Space'); eq(A().state, 'credits'); ok(!G.opening.active); eq(G.game.scene, 'bg'); frames(10);
});
t('second launch: the cinematic is not forced again (openingMode first launch only); "always" and "never" are honoured', () => {
  const launch = () => { const e = new Function('require', '__dirname', 'STORE', head + '; return { ctx, winL, step(ms) { now += ms; const cb = rafCb; cb(now); } };')(require, __dirname, STORE);
    const L = e.ctx.LR, f = n => { for (let i = 0; i < n; i++) e.step(1000 / 60); }, k = c => (e.winL.keydown || []).forEach(fn => fn({ code: c, preventDefault() {}, stopPropagation() {}, target: {} })); return { L, f, k }; };
  let r = launch(); r.k('Enter'); r.f(255); eq(r.L.game.app.state, 'game_intro'); ok(!r.L.opening.active, 'short title reveal instead'); r.f(90); eq(r.L.game.app.state, 'title');
  const sv = JSON.parse(store[G.save.KEY]); sv.settings.openingMode = 'always'; store[G.save.KEY] = JSON.stringify(sv);
  r = launch(); r.k('Enter'); r.f(255); ok(r.L.opening.active, 'always'); r.k('Escape'); eq(r.L.game.app.state, 'title');
  sv.settings.openingMode = 'never'; sv.seenOpening = false; store[G.save.KEY] = JSON.stringify(sv);
  r = launch(); r.k('Enter'); r.f(255); ok(!r.L.opening.active, 'never'); sv.settings.skipStartup = true; store[G.save.KEY] = JSON.stringify(sv); r = launch(); r.f(2); eq(r.L.game.app.state, 'title', 'skip all startup screens');
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
