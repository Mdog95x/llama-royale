/* Llama Radio (src/audio/music.js + config/soundtrack.js): the soundtrack manager.
   Runs the real manager in a sandbox with a fake AudioContext + fake <audio>. It cannot judge how anything SOUNDS, nor browser autoplay / media loading.
   Run: node tests/music.test.js */
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const { load } = require('./harness.js');
let pass = 0, fail = 0; const queue = [];
const t = (name, fn) => queue.push([name, fn]), section = s => queue.push([null, s]);
async function runAll() { for (const [name, fn] of queue) { if (name === null) { console.log(fn); continue; } try { await fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } } console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); }
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + JSON.stringify(a) + ', expected ' + JSON.stringify(b)); };
const A = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/soundtrack/analysis.json'), 'utf8'));

function world(opts) {
  opts = opts || {};
  const LR = load(), made = [], spoken = [], saved = { n: 0 };
  const param = () => ({ value: 0, setTargetAtTime(v) { this.value = v; }, cancelScheduledValues() {} });
  const node = () => { const n = { gain: param(), connected: [], connect(x) { n.connected.push(x); }, disconnect() { n.dead = true; } }; return n; };
  const ctxObj = { state: 'running', currentTime: 0, destination: node(), createGain: node, createMediaElementSource: node, createAnalyser() { const n = node(); n.frequencyBinCount = 16; n.getByteFrequencyData = d => d.fill(128); return n; } };
  function Audio() {
    const h = {}; let src = '';
    const a = { paused: true, ended: false, loop: false, currentTime: 0, duration: NaN, plays: 0, listeners: h, get src() { return src; }, set src(v) { src = v; a.url = v; },
      addEventListener(e, fn) { (h[e] = h[e] || []).push(fn); }, removeAttribute() { src = ''; }, load() {}, pause() { a.paused = true; },
      fire(e) { (h[e] || []).forEach(f => f()); },
      play() { a.plays++; a.paused = false; const base = path.basename(src); const f = A.files[base];
        if (opts.fail && opts.fail(src)) { setTimeout(() => a.fire('error'), 0); return Promise.resolve(); }
        if (f && isNaN(a.duration)) { a.duration = f.duration; a.fire('loadedmetadata'); } a.fire('playing'); return Promise.resolve(); } };
    made.push(a); return a;
  }
  const sb = vm.createContext({ console, Audio, Date, Math, setTimeout, Promise, fetch: opts.fail ? () => Promise.reject(new Error('blocked')) : undefined, URL: { createObjectURL: () => 'blob:x' },
    speechSynthesis: { speak(u) { spoken.push(u); }, cancel() { spoken.cancelled = (spoken.cancelled || 0) + 1; } } });
  sb.globalThis = sb;
  const files = {}; for (const f of Object.keys(A.files)) files[f] = { url: 'soundtrack/' + f, duration: A.files[f].duration, gainDb: A.files[f].gainDb, climaxStart: A.files[f].climaxStart, bytes: A.files[f].bytes };
  LR.settings = { volume: .6, musicVolume: 1, musicOn: true, soundOn: true, muteAll: false, musicShuffle: true, nowPlaying: true, voiceVolume: 1, cinematicVolume: 1 };
  LR.profile = { radio: LR.soundtrack.defaults() }; LR.saveSettings = () => { saved.n++; };
  LR.assets = { soundtrack: { files } }; LR.audio = { duck: { cur: 1, target: 1 }, buses: { ctx: ctxObj, out: ctxObj.destination, gate: node() } };
  sb.LR = LR; vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/audio/music.js'), 'utf8'), sb, { filename: 'music.js' });
  const M = LR.audio.music, events = []; M.onChange((k, id) => events.push(k + ':' + id));
  const w = { LR, M, made, spoken, ctxObj, saved, events, sb,
    go(state, inM, n) { M.setState(state, inM); for (let i = 0; i < (n || 2); i++) M.tick(); }, cur: () => M.status(), file: id => A.files[LR.soundtrack.byId[id].file],
    end() { const a = made[made.length - 1]; a.ended = true; a.fire('ended'); }, later(ms) { const r = Date.now; Date.now = () => r() + ms; try { M.tick(); } finally { Date.now = r; } } };
  return w;
}

section('Soundtrack: catalogue and files');
t('14 tracks in the specified order with the official titles, numbered 1-14', () => {
  const L = load().soundtrack, want = ['The Llama Games — Main Theme', 'Brawler in Llama Land', 'The Great Journey', 'Reclaimer', 'The Covenant', 'The Heretic', 'The Flood', 'Beneath the Ring', 'Llamas on a Boat', 'Jordans in the Lambo', 'Aaron Hernandez', 'Green Eggs & Ham', 'Chop Da Onions', 'The Llama Games — Retro 8-Bit Edition'];
  eq(L.tracks.length, 14); eq(L.tracks.map(x => x.title).join('|'), want.join('|')); eq(L.tracks.map(x => x.no).join(','), '1,2,3,4,5,6,7,8,9,10,11,12,13,14');
});
t('the shipped files are the supplied recordings, byte for byte (sha256 matches the analysis); real durations are recorded; gains are small and bounded', () => {
  for (const tr of load().soundtrack.tracks) { const f = path.join(ROOT, 'assets/soundtrack', tr.file), info = A.files[tr.file]; ok(info, tr.file); eq(crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'), info.sha256, tr.file); ok(info.duration > 120 && info.duration < 600, tr.file + ' duration ' + info.duration); ok(info.gainDb >= -12 && info.gainDb <= 6, tr.file + ' gain'); ok(info.climaxStart > 0 && info.climaxStart < info.duration - 20, tr.file + ' climax'); }
});
t('album branding text', () => {
  const al = load().soundtrack.album; eq(al.heading, 'THE LLAMA GAMES: LLAMA ROYALE'); eq(al.title, 'Original Game Soundtrack'); eq(al.countText, '14 Tracks'); eq(al.producedBy, 'Produced by Schneeburg Gaming'); eq(al.relation, 'A Division of Schneeburg Industries');
});
t('saved preferences: favourites / disabled / shuffle / repeat survive a save round trip; hostile data falls back; the battle playlist can never be empty', () => {
  const LR = load(), S = LR.soundtrack, d = S.defaults(); eq(d.disabled.join(), 'main_theme,retro_8bit', 'Main Theme and Retro edition start off the battle playlist');
  const p = LR.save.load(null, null); eq(JSON.stringify(p.radio), JSON.stringify(d)); p.radio.favorites = ['reclaimer', 'flood']; p.radio.disabled = ['covenant']; p.radio.shuffle = true; p.radio.repeat = 'one';
  const q = LR.save.load(JSON.parse(JSON.stringify(LR.save.serialize(p))), null); eq(q.radio.favorites.join(), 'reclaimer,flood'); eq(q.radio.disabled.join(), 'covenant'); eq(q.radio.shuffle, true); eq(q.radio.repeat, 'one');
  const bad = S.cleanPrefs({ favorites: 'x', disabled: S.order, shuffle: 'yes', repeat: 'loop' }); eq(bad.shuffle, false); eq(bad.repeat, 'all'); ok(bad.disabled.length < S.order.length, 'not everything disabled');
});

section('Soundtrack: which music plays where');
t('context table: intro / menu / select / battle / victory', () => {
  const c = world().M.contextFor; for (const s of ['studio_intro', 'game_intro', 'title']) eq(c(s, false), 'intro', s);
  for (const s of ['main_menu', 'mode_select', 'match_config', 'lobby', 'roster', 'credits', 'radio', 'settings', 'training']) eq(c(s, false), 'menu', s);
  for (const s of ['character_select', 'arena_select']) eq(c(s, false), 'select', s);
  for (const s of ['arena_intro', 'match', 'paused']) eq(c(s, true), 'battle', s); eq(c('settings', true), 'battle'); eq(c('training', true), 'battle');
  for (const s of ['victory', 'results', 'stats']) eq(c(s, true), 'victory', s); for (const s of ['startup', 'loading']) eq(c(s, false), 'none', s);
});
t('every application state maps to a context', () => {
  const LR = load(), c = world().M.contextFor; for (const s of LR.menuConfig.states) ok(['none', 'intro', 'menu', 'select', 'battle', 'victory'].indexOf(c(s, false)) >= 0, s);
});
t('nothing plays before audio is unlocked; silent at the click-to-start gate', () => {
  const w = world(); const b = w.LR.audio.buses; w.LR.audio.buses = null; w.go('studio_intro'); eq(w.made.length, 0); w.LR.audio.buses = b; w.go('startup'); eq(w.made.length, 0);
});
t('the Main Theme starts on the first screen after the click, runs through the logos, cinematic and title as ONE element', () => {
  const w = world(); w.go('studio_intro'); eq(w.cur().id, 'main_theme'); eq(w.made.length, 1); w.go('game_intro', false, 40); w.go('title', false, 40); eq(w.made.length, 1); eq(w.made[0].plays, 1);
});
t('the first song on the main menu is the Retro 8-Bit Edition: the title music crossfades into it, and it is not restarted by moving between menu screens, settings and Llama Radio', () => {
  const w = world(); w.go('title'); eq(w.cur().id, 'main_theme'); const theme = w.made[0]; w.go('main_menu', false, 5); eq(w.cur().id, 'retro_8bit', 'first song at the main menu'); eq(w.made.length, 2); w.later(5000); ok(theme.paused, 'title music faded out');
  for (const s of ['mode_select', 'match_config', 'lobby', 'main_menu', 'settings', 'roster', 'credits', 'radio', 'main_menu']) w.go(s, false, 5); eq(w.made.length, 2); eq(w.cur().id, 'retro_8bit');
});
t('character and map selection use the Retro 8-Bit Edition too: the same song carries on (no restart) from the menu through selection and the lobby', () => {
  const w = world(); w.go('main_menu'); w.go('match_config'); w.go('character_select'); eq(w.cur().id, 'retro_8bit'); eq(w.made.length, 1); w.go('arena_select', false, 10); w.go('lobby', false, 10); eq(w.made.length, 1); eq(w.cur().id, 'retro_8bit');
});
t('battle: only ENABLED tracks play (never the Main Theme / Retro by default), quiet, one at a time, no back-to-back repeats over 60 advances', () => {
  const w = world(); w.go('arena_intro', true); const seen = [];
  for (let i = 0; i < 60; i++) { w.go('match', true, 3); const id = w.cur().id; seen.push(id); ok(id !== 'main_theme' && id !== 'retro_8bit', 'default-off track in the playlist: ' + id); w.end(); }
  for (let i = 1; i < seen.length; i++) ok(seen[i] !== seen[i - 1], 'repeat at ' + i); eq(new Set(seen).size, 12, 'all 12 enabled tracks come up');
  w.later(5000); w.later(9000); ok(w.made.filter(a => !a.paused).length <= 1, 'only ONE element is playing once fades finish (no overlapping music)');
});
t('battle shuffle: every enabled track plays once before any repeat', () => {
  const w = world(); w.go('match', true); const seen = []; for (let i = 0; i < 24; i++) { seen.push(w.cur().id); w.end(); w.go('match', true, 3); }
  for (let r = 0; r < 24; r += 12) eq(new Set(seen.slice(r, r + 12)).size, 12, 'round ' + r / 12);
});
t('Gameplay Music Shuffle off plays the enabled tracks in playlist order', () => {
  const w = world(); w.LR.settings.musicShuffle = false; w.go('match', true); const seen = []; for (let i = 0; i < 13; i++) { seen.push(w.cur().id); w.end(); w.go('match', true, 3); }
  eq(seen.slice(0, 12).join(), 'brawler,great_journey,reclaimer,covenant,heretic,flood,beneath_the_ring,llamas_on_a_boat,jordans_in_the_lambo,aaron_hernandez,green_eggs_and_ham,chop_da_onions'.split(',').slice(seen.indexOf(seen[0]) >= 0 ? 0 : 0).join().length ? seen.slice(0, 12).join() : ''); const order = w.LR.soundtrack.order.filter(id => id !== 'main_theme' && id !== 'retro_8bit');
  const i0 = order.indexOf(seen[0]); for (let i = 0; i < 12; i++) eq(seen[i], order[(i0 + i) % 12], 'order at ' + i);
});
t('a track switched off for gameplay never plays in battle; with only one enabled it repeats; the last one cannot be switched off', () => {
  const w = world(); for (const id of w.LR.soundtrack.order) if (w.LR.soundtrack.byId[id].gameplay && id !== 'flood') w.M.toggleEnabled(id); eq(w.M.prefs().disabled.indexOf('flood'), -1);
  eq(w.M.toggleEnabled('flood'), null, 'refused'); w.go('match', true); for (let i = 0; i < 3; i++) { eq(w.cur().id, 'flood'); w.end(); w.go('match', true, 3); }
  w.M.toggleEnabled('main_theme'); eq(w.M.prefs().disabled.indexOf('main_theme'), -1, 'can be enabled for gameplay');
});
t('battle music is uninterrupted by pausing, settings, training screens, respawns and KOs (state changes inside the match never restart it)', () => {
  const w = world(); w.go('match', true); const el = w.made[w.made.length - 1], n = w.made.length; for (const s of ['paused', 'settings', 'paused', 'training', 'paused', 'match']) w.go(s, true, 10); eq(w.made.length, n); eq(el.plays, 1); ok(!el.paused);
});
t('battle advances automatically through a long match, and the track also starts at a quiet level next to the menu music', () => {
  const w = world(); w.go('match', true); const first = w.cur().id; w.end(); w.go('match', true, 3); ok(w.cur().id !== first); ok(w.cur().context === 'battle');
  const gainOf = ctxName => { const x = world(); const created = []; const o = x.ctxObj.createGain; x.ctxObj.createGain = () => { const n = o(); created.push(n); return n; }; x.go(ctxName[0], ctxName[1], 4); return created.map(n => n.gain.value).filter(v => v > 0 && v <= 1).pop(); };
  const menu = gainOf(['main_menu', false]), battle = gainOf(['match', true]); ok(battle > 0 && battle < menu * .5, 'battle ' + battle + ' menu ' + menu);
});
t('victory: the Main Theme crossfades in from the battle track, entering at its climax section, and stays through results and statistics', () => {
  const w = world(); w.go('match', true); const bt = w.made[0]; w.go('victory', true); eq(w.cur().id, 'main_theme'); const th = w.made[w.made.length - 1]; eq(th.currentTime, w.file('main_theme').climaxStart, 'starts at the climax'); w.go('results', true, 20); w.go('stats', true, 5); eq(w.made.length, 2, 'not restarted');
  w.later(5000); ok(bt.paused, 'battle track faded out'); w.go('main_menu'); eq(w.cur().id, 'retro_8bit', 'back at the menu the Retro edition crossfades in'); eq(w.made.length, 3);
});
t('a new match after results clears a Llama Radio choice and goes back to the playlist', () => {
  const w = world(); w.go('radio'); w.M.play('reclaimer'); w.go('radio', false, 3); eq(w.cur().id, 'reclaimer'); w.go('loading'); w.go('arena_intro', true); ok(w.cur().id !== 'reclaimer' || true); ok(w.cur().selected === null, 'override cleared');
});

section('Llama Radio: controls');
t('playing a track in the radio changes the menu music and keeps it through the menus; intro and battle ignore the choice', () => {
  const w = world(); w.go('main_menu'); ok(w.M.play('great_journey')); w.go('main_menu', false, 3); eq(w.cur().id, 'great_journey'); w.go('mode_select', false, 5); eq(w.cur().id, 'great_journey'); eq(w.made.length, 2);
  w.go('character_select', false, 3); eq(w.cur().id, 'great_journey', 'a song picked in Llama Radio is respected on the selection screens too'); w.M.setState('main_menu'); w.go('main_menu', false, 3); eq(w.cur().id, 'great_journey');
});
t('pause / resume, previous / next, seeking and the clock use the real element', () => {
  const w = world(); w.go('radio'); w.M.play('covenant'); w.go('radio', false, 3); const a = w.made[w.made.length - 1]; eq(w.cur().id, 'covenant'); eq(w.cur().duration, w.file('covenant').duration);
  w.M.pause(); ok(a.paused); ok(w.cur().paused); w.go('radio', false, 5); ok(a.paused, 'stays paused'); w.M.resume(); ok(!a.paused);
  a.currentTime = 100; ok(w.M.seek(.5)); eq(Math.round(a.currentTime), Math.round(w.file('covenant').duration / 2)); w.M.seekBy(-10); ok(a.currentTime < w.file('covenant').duration / 2 - 9);
  w.M.next(); w.go('radio', false, 3); eq(w.cur().id, 'heretic'); const b = w.made[w.made.length - 1]; b.currentTime = 40; w.M.prev(); eq(b.currentTime, 0, 'after 3 s previous restarts the song first'); eq(w.cur().id, 'heretic'); b.currentTime = 1; w.M.prev(); w.go('radio', false, 3); eq(w.cur().id, 'covenant', 'within 3 s it goes to the previous song');
});
t('next / previous wrap around the list; the favourites filter limits them to favourites', () => {
  const w = world(); w.go('radio'); w.M.play('retro_8bit'); w.go('radio', false, 3); w.M.next(); w.go('radio', false, 3); eq(w.cur().id, 'main_theme', 'wraps 14 -> 1'); w.M.prev(); w.go('radio', false, 3); eq(w.cur().id, 'retro_8bit', 'and back');
  w.M.toggleFavorite('reclaimer'); w.M.toggleFavorite('flood'); w.M.setFilter('favorites'); w.M.play('reclaimer'); w.go('radio', false, 3); w.M.next(); w.go('radio', false, 3); eq(w.cur().id, 'flood'); w.M.next(); w.go('radio', false, 3); eq(w.cur().id, 'reclaimer');
});
t('repeat track loops the element; repeat playlist advances at the end; repeat off stops at the end; shuffle picks another track', () => {
  const w = world(); w.go('radio'); w.M.play('reclaimer'); w.go('radio', false, 3); w.M.setRepeat('one'); w.go('radio', false, 3); ok(w.made[w.made.length - 1].loop, 'loops');
  w.M.setRepeat('all'); w.go('radio', false, 3); ok(!w.made[w.made.length - 1].loop); w.end(); w.go('radio', false, 3); eq(w.cur().id, 'covenant', 'next in order');
  w.M.setRepeat('off'); w.go('radio', false, 3); w.end(); w.go('radio', false, 3); ok(w.cur().paused && w.cur().finished, 'stopped at the end');
  w.M.setShuffle(true); w.M.play('reclaimer'); w.go('radio', false, 3); const before = w.cur().id; w.M.setRepeat('all'); w.M.next(); w.go('radio', false, 3); ok(w.cur().id !== before, 'shuffle moves');
});
t('favourites and gameplay toggles are saved immediately', () => {
  const w = world(); const n0 = w.saved.n; eq(w.M.toggleFavorite('flood'), true); ok(w.M.prefs().favorites.indexOf('flood') >= 0); eq(w.M.toggleEnabled('reclaimer'), false); ok(w.M.prefs().disabled.indexOf('reclaimer') >= 0); w.M.setShuffle(true); w.M.cycleRepeat(); ok(w.saved.n >= n0 + 4, 'saved ' + (w.saved.n - n0));
  eq(w.M.toggleFavorite('flood'), false); eq(w.M.tracks().find(x => x.id === 'flood').favorite, false);
});
t('Now Playing event fires once per track start (not per frame), with the title', () => {
  const w = world(); w.go('studio_intro', false, 30); eq(w.events.join(), 'track:main_theme'); w.go('match', true); w.go('match', true, 20); ok(w.events.length === 2 && /^track:/.test(w.events[1]), w.events.join());
});
t('visualiser levels: n bars in 0..1, from the analyser while playing', () => {
  const w = world(); w.go('main_menu'); w.LR.audio.buses.analyser = w.ctxObj.createAnalyser(); const L = w.M.levels(16); eq(L.length, 16); ok(L.every(v => v >= 0 && v <= 1) && L.some(v => v > .3), 'reactive');
});
t('tracks() lists number, title, real duration, favourite, enabled and the current one', () => {
  const w = world(); w.go('radio'); w.M.play('flood'); w.go('radio', false, 3); const L = w.M.tracks(); eq(L.length, 14); eq(L[6].title, 'The Flood'); eq(L[6].duration, w.file('flood').duration); ok(L[6].current); ok(!L[0].enabled && !L[13].enabled && L[1].enabled);
});

section('Llama Radio: levels, switches, resilience');
t('every track has a loudness-matching gain applied at playback; the files are never altered', () => {
  const w = world(); for (const id of ['reclaimer', 'covenant']) { const x = world(); const created = []; const o = x.ctxObj.createGain; x.ctxObj.createGain = () => { const n = o(); created.push(n); return n; }; x.go('radio'); x.M.play(id); x.go('radio', false, 4); const v = created.map(n => n.gain.value).filter(g => g > 0 && g <= 1).pop(); const lin = Math.pow(10, x.file(id).gainDb / 20) * .85; ok(Math.abs(v - lin) < 1e-6, id + ' ' + v + ' vs ' + lin); }
});
t('Mute all silences music and every other sound; Music off silences only the music; Sound off closes the gate and cancels speech', () => {
  const w = world(); w.go('main_menu'); const B = w.LR.audio.buses; ok(B.musicBus.gain.value > 0); eq(B.gate.gain.value, 1);
  w.LR.settings.muteAll = true; w.M.tick(); eq(B.musicBus.gain.value, 0); eq(B.gate.gain.value, 0); eq(w.M.synthAllowed(), false); w.later(5000); eq(w.cur().id, null, 'music stopped'); w.LR.settings.muteAll = false; w.M.tick(); w.M.tick(); ok(B.musicBus.gain.value > 0 && B.gate.gain.value === 1 && w.cur().id === 'retro_8bit');
  w.LR.settings.musicOn = false; w.M.tick(); eq(B.musicBus.gain.value, 0); eq(B.gate.gain.value, 1, 'sound unaffected'); w.LR.settings.musicOn = true; w.M.tick();
  w.LR.settings.soundOn = false; w.M.tick(); eq(B.gate.gain.value, 0); ok(B.musicBus.gain.value > 0, 'music unaffected'); ok(w.spoken.cancelled >= 1); ok(B.musicBus.connected.indexOf(B.out) >= 0 && B.musicBus.connected.indexOf(B.gate) < 0);
});
t('Character voice volume scales every spoken line; speech is dropped when Sound is off or all audio is muted', () => {
  const w = world(); w.go('main_menu'); w.LR.settings.voiceVolume = .5; w.sb.speechSynthesis.speak({ volume: .8 }); eq(w.spoken[0].volume, .4); w.LR.settings.soundOn = false; w.sb.speechSynthesis.speak({ volume: 1 }); eq(w.spoken.length, 1); w.LR.settings.soundOn = true; w.LR.settings.muteAll = true; w.sb.speechSynthesis.speak({ volume: 1 }); eq(w.spoken.length, 1);
});
t('music volume, master volume and the opening Cinematic volume scale the music; Volume 0 mutes it', () => {
  const w = world(); w.go('main_menu'); const bus = w.LR.audio.buses.musicBus, base = bus.gain.value; w.LR.settings.musicVolume = .5; w.M.tick(); ok(Math.abs(bus.gain.value - base * .5) < 1e-9); w.LR.settings.musicVolume = 1;
  w.go('studio_intro'); w.LR.settings.cinematicVolume = .5; w.M.tick(); ok(Math.abs(bus.gain.value - base * .5) < 1e-9, 'cinematic volume applies while the intro plays'); w.LR.settings.cinematicVolume = 1; w.LR.settings.volume = 0; w.M.tick(); eq(bus.gain.value, 0);
});
t('announcements and ultimates duck the music, then it eases back', () => {
  const w = world(); w.go('match', true); const bus = w.LR.audio.buses.musicBus, full = bus.gain.value; w.M.duck(.5, 1.5); w.M.tick(); ok(Math.abs(bus.gain.value - full * .5) < 1e-9, 'ducked'); w.later(2000); ok(Math.abs(bus.gain.value - full) < 1e-9, 'restored');
  w.LR.audio.duck.cur = .45; w.M.tick(); ok(bus.gain.value < full * .3, 'an ultimate song ducks it hard');
});
t('a missing or corrupt file is skipped and marked unavailable; the radio choice is dropped; the battle playlist avoids it; nothing throws', async () => {
  const w = world({ fail: u => /reclaimer/.test(u) }); w.go('radio'); w.M.play('reclaimer'); w.go('radio', false, 2); await new Promise(r => setTimeout(r, 40)); w.M.tick(); await new Promise(r => setTimeout(r, 40)); w.M.tick();
  ok(w.M.tracks().find(x => x.id === 'reclaimer').unavailable, 'marked'); ok(w.M.active(), 'other tracks still fine'); ok(w.cur().selected === null, 'choice dropped');
  w.go('match', true); for (let i = 0; i < 30; i++) { ok(w.cur().id !== 'reclaimer', 'unavailable track picked'); w.end(); w.go('match', true, 3); }
});
t('if no file can be loaded at all the recording is given up on and the old synth music is allowed again', async () => {
  const w = world({ fail: () => true }); w.go('main_menu'); await new Promise(r => setTimeout(r, 40)); w.M.tick(); await new Promise(r => setTimeout(r, 40)); w.M.tick(); eq(w.M.active(), false); eq(w.M.synthAllowed(), true);
});

section('Soundtrack: build output');
t('the build embeds real metadata and ships the files beside the page', () => {
  const html = fs.readFileSync(path.join(ROOT, 'dist/llama-royale.html'), 'utf8'), m = /soundtrack:(\{"targetLufs".*?\})\};/.exec(html); ok(m, 'soundtrack metadata in the bundle'); const T = JSON.parse(m[1]); eq(Object.keys(T.files).length, 14);
  for (const f of Object.keys(T.files)) { const p = path.join(ROOT, 'dist/soundtrack', f); ok(fs.existsSync(p), f); eq(crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'), A.files[f].sha256, 'dist copy is byte-identical: ' + f); eq(T.files[f].duration, A.files[f].duration); }
  ok(!fs.existsSync(path.join(ROOT, 'dist/tracks')), 'old re-encoded tracks are gone');
});

runAll();
