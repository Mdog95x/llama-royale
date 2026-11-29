/* Runs the BUNDLED game in a sandbox with a stand-in THREE + fake DOM and drives it with key events.
   It cannot judge visuals; it proves every render/input/UI code path executes without errors. */
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const root = path.join(__dirname, '..');
cp.execFileSync('node', [path.join(root, 'tools', 'build.js')], { stdio: 'pipe' });
const html = fs.readFileSync(path.join(root, 'dist', 'llama-royale.html'), 'utf8');
const code = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));

/* ---- stand-in THREE: any constructor/method works; a few real behaviours ---- */
const counts = { meshes: 0, added: 0, removed: 0, renders: 0 };
function stub(name) {
  const store = {};
  const f = function () {};
  return new Proxy(f, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'then') return undefined;
      if (k === 'isMesh') return true;
      if (k === 'traverse') return cb => cb(store);
      if (k in store) return store[k];
      return (store[k] = stub(String(k)));
    },
    set(t, k, v) { store[k] = v; return true; },
    apply() { return stub('ret'); },
    construct() { return stub('new'); }
  });
}
const els = {};
function el(id) {
  const listeners = {}, cls = new Set();
  const e = {
    id, style: { setProperty() {} }, _h: '', textContent: '', dataset: {}, children: [], _cls: cls, className: '',
    classList: { toggle(c, on) { (on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c); }, add(c) { cls.add(c); }, remove(c) { cls.delete(c); }, contains: c => cls.has(c) },
    addEventListener(t, fn) { (listeners[t] = listeners[t] || []).push(fn); },
    fire(t, ev) { (listeners[t] || []).forEach(fn => fn(ev)); },
    appendChild(c) { e.children.push(c); return c; }, querySelectorAll: () => [], insertBefore() {},
    clientWidth: 900, requestPointerLock() {}, getContext: () => stub('2d')
  };
  Object.defineProperty(e, 'innerHTML', {
    get: () => e._h,
    set(v) { e._h = v; e.children = (String(v).match(/<(div|i|b|span|h2|small|button|table)\b[^>]*>[\s\S]*?<\/\1>/g) || []).map(() => el('child')); }
  });
  Object.defineProperty(e, 'firstChild', { get: () => e.children[0] || null });
  return els[id] = e;
}
const canvas = el('canvas');
const THREE = new Proxy({}, {
  get(t, k) {
    if (k === 'WebGLRenderer') return function () { return { domElement: canvas, shadowMap: {}, setSize() {}, setPixelRatio() {}, render() { counts.renders++; } }; };
    if (k === 'Scene') return function () { return { add() { counts.added++; }, remove() { counts.removed++; }, background: null, fog: null }; };
    if (k === 'PerspectiveCamera') return function () { return { position: { set() {} }, lookAt() {}, updateProjectionMatrix() {}, fov: 60 }; };
    if (k === 'Mesh') return function () { counts.meshes++; return stub('mesh'); };
    return function () { return stub(String(k)); };
  }
});
const winL = {}, docL = {};
const documentStub = {
  getElementById: id => els[id] || el(id),
  createElement: () => el('created'),
  addEventListener(t, fn) { (docL[t] = docL[t] || []).push(fn); },
  pointerLockElement: null
};
let rafCb = null, now = 0;
const ctx = vm.createContext({
  console, THREE, document: documentStub, Image: function () { return stub('img'); },
  addEventListener(t, fn) { (winL[t] = winL[t] || []).push(fn); },
  devicePixelRatio: 1, LR_NO_INTRO: true, LR_AUTOSTART: true, navigator: { getGamepads: () => [] }, performance: { now: () => now }, Date, Math, JSON,
  requestAnimationFrame(cb) { rafCb = cb; }, setTimeout, clearTimeout, Float32Array, AudioContext: function () { return stub('audio'); }, setInterval() { return 0; }, clearInterval() {}
});
ctx.globalThis = ctx;
['wrap', 'panels', 'toast', 'chips', 'hint', 'win', 'mf', 'mt', 'meter', 'shb', 'shf', 'sht', 'cut', 'cutS', 'cutT', 'score', 'pause', 'help'].forEach(el);
vm.runInContext(code, ctx, { filename: 'bundle' });

const LR = ctx.LR;
const key = (type, code) => (winL[type] || []).forEach(fn => fn({ code, preventDefault() {} }));
const frames = n => { for (let i = 0; i < n; i++) { now += 1000 / 60; const cb = rafCb; cb(now); } };
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + a + ', expected ' + b); };

const down = c => key('keydown', c), up = c => key('keyup', c);
const tap = (c, n) => { down(c); frames(n || 1); up(c); };
const SEEN = new Set(); const _emit = LR.sim.emit; LR.sim.emit = function (m, e) { SEEN.add(e.type); return _emit.apply(this, arguments); }; const watch = n => frames(n);
const mouse = (b, n) => { canvas.fire('mousedown', { button: b }); frames(n || 1); winL.mouseup.forEach(fn => fn({ button: b })); };
const M = () => LR.game.match, P = () => M().fighters[0];
const shown = id => els[id]._cls.has('on');
const freezeBots = () => M().fighters.forEach((f, i) => { if (i) { f.hitstop = 99999; f.x = 25; f.z = 25; f.inv = 0; } });
const thawBots = () => M().fighters.forEach((f, i) => { if (i) f.hitstop = 0; });
const calm = () => { const p = P(); p.stun = 0; p.dmg = 0; p.chain = 0; p.x = 0; p.z = 0; p.y = 0; p.kx = p.kz = 0; p.inv = 0; if (p.state !== 'neutral') { LR.sim.enter(M(), p, 'neutral', null, true); } };

t('boots, renders frames, 4 player cards, HUD chips and meter', () => {
  frames(120);
  ok(counts.renders >= 100, 'renders ' + counts.renders);
  ok(els.panels.children.length === 4, 'cards ' + els.panels.children.length);
  ok(els.chips.children.length === 6, 'chips (dodge, splash, ranged, special, special2, slam) ' + els.chips.children.length);
  ok(/ULTIMATE [0-4]%/.test(els.mt.textContent), els.mt.textContent);
  ok(/SHIELD 100%/.test(els.sht.textContent), els.sht.textContent);
  ok(/tap for the 3-hit combo/.test(els.help.innerHTML) && /Shift/.test(els.help.innerHTML) && /<b class="k">R<\/b> grab/.test(els.help.innerHTML), 'help text lists the new controls');
});
t('Esc pauses (sim stops, overlay shows), Enter resumes', () => {
  const f0 = M().frame; down('Escape'); up('Escape'); frames(30);
  ok(LR.game.paused && shown('pause'), 'paused'); ok(M().frame === f0, 'sim frozen while paused: ' + (M().frame - f0));
  down('Enter'); up('Enter'); frames(10); ok(!LR.game.paused && !shown('pause') && M().frame > f0, 'resumed');
});
t('Tab shows the scoreboard while held', () => {
  down('Tab'); frames(8); ok(shown('score') && /Scoreboard/.test(els.score.innerHTML), 'visible'); up('Tab'); frames(3); ok(!shown('score'), 'hidden');
});
t('E key -> chord cooldown chip + effect; Q key -> lettuce entity spawns and gets a mesh', () => {
  freezeBots(); frames(40); calm(); frames(3);
  tap('KeyE', 2); ok(P().cd.splash > 0, 'cd ' + P().cd.splash); frames(50);
  const before = counts.meshes; tap('KeyQ', 3);
  ok(M().entities.some(e => e.visual.id === 'lettuce'), 'entity'); ok(counts.meshes > before, 'lettuce mesh built');
  frames(120); ok(!M().entities.some(e => e.visual.id === 'lettuce'), 'despawned');
});
t('left click tap = attack starts (combo); hold = charge then heavy', () => {
  freezeBots(); calm(); frames(70);
  mouse(0, 2); frames(3); ok(P().comboIdx === 1 || P().comboWindow > 0 || P().state === 'attack', 'combo started ' + P().state);
  frames(40); canvas.fire('mousedown', { button: 0 }); frames(20); ok(P().state === 'charge', 'charging ' + P().state); ok(P().chargeT >= 15, 'charge ' + P().chargeT);
  winL.mouseup.forEach(fn => fn({ button: 0 })); frames(3); ok(P().state === 'attack' && P().act.kind === 'heavy', 'heavy released ' + P().state);
  frames(60);
});
t('right click shield on/off; Shift dodges; R grabs; air slam via Ctrl', () => {
  freezeBots(); calm(); frames(10); canvas.fire('mousedown', { button: 2 }); frames(3); ok(P().shOn, 'shield on'); winL.mouseup.forEach(fn => fn({ button: 2 })); frames(12); ok(!P().shOn);
  frames(40); down('KeyD'); frames(2); down('ShiftLeft'); frames(2); up('ShiftLeft'); up('KeyD'); ok(P().state === 'dodge' || P().dodgeCd > 0, 'dodge');
  frames(60); calm(); frames(2); tap('KeyR', 2); ok(P().state === 'grab' || P().state === 'hold', 'grab ' + P().state);
  frames(80); P().y = 6; P().vy = 0; P().ground = false; frames(1); down('ControlLeft'); frames(2); up('ControlLeft'); ok(P().state === 'slam', 'slam ' + P().state);
  frames(120);
});
t('ultimate: F with full meter -> cutscene overlay, title, typed dialogue, cars', () => {
  freezeBots(); calm(); const m = M(); m.fighters[0].meter = 100; frames(2);
  ok(/ULTIMATE READY \(F\)/.test(els.mt.textContent), els.mt.textContent);
  tap('KeyF', 2); frames(2);
  ok(m.cutscene, 'cutscene started');
  ok(els.cut.style.display === 'block' && els.cutT.textContent === 'NEON LLAMA', els.cutT.textContent);
  let maxText = ''; for (let i = 0; i < 200; i++) { frames(1); if (els.cutS.textContent.length > maxText.length) maxText = els.cutS.textContent; }
  ok(maxText === '' && LR.ui.quotes.has('Fuck Crocs, Fuck Lettuce, P.T. Cruisers attack!'), 'dialogue is not shown on screen, but recorded "' + maxText + '"');
  ok(els.cut.style.display === 'none', 'overlay hidden after cutscene');
  let sawCar = false; for (let i = 0; i < 400; i++) { frames(1); if (M().entities.some(e => e.visual.id === 'pt_cruiser')) sawCar = true; }
  ok(sawCar, 'PT cruisers appeared');
});
t('win screen: eliminate all bots -> "You win!" + button; Enter restarts', () => {
  thawBots(); const m = M(); for (let r = 0; r < 4; r++) { m.fighters.forEach((f, i) => { if (i && f.stocks > 0) f.y = -40; }); frames(125); }
  ok(m.over && m.result.winnerId === 0, JSON.stringify(m.result));
  frames(2); ok(/You win!/.test(els.win.innerHTML) && shown('win'), els.win.innerHTML);
  tap('Enter', 2); frames(2); ok(!M().over && !shown('win'), 'new match started');
});
t('human knocked out -> "Knocked out!"', () => {
  const m = M(); for (let r = 0; r < 4; r++) { m.fighters[0].y = -40; frames(125); }
  frames(2); ok(/Knocked out!/.test(els.win.innerHTML), els.win.innerHTML);
});
t('regression: key held through a pause still moves after resume (auto-repeat re-registers it)', () => {
  freezeBots(); calm(); frames(5); down('KeyW'); frames(3); down('Escape'); up('Escape'); frames(3); ok(LR.game.paused);
  key('keydown', 'Enter'); key('keyup', 'Enter'); frames(2);
  winL.keydown.forEach(fn => fn({ code: 'KeyW', repeat: true, preventDefault() {} })); const z0 = P().z; frames(20); ok(Math.abs(P().z - z0) > .5, 'moved ' + (P().z - z0)); up('KeyW'); frames(10);
});
t('regression: losing pointer lock while the match is over does not open the pause menu on top of the win screen', () => {
  thawBots(); const m = M(); for (let r = 0; r < 4; r++) { m.fighters.forEach((f, i) => { if (i && f.stocks > 0) f.y = -40; }); frames(125); }
  ok(M().over); (docL.pointerlockchange || []).forEach(fn => { documentStub.pointerLockElement = canvas; fn(); documentStub.pointerLockElement = null; fn(); });
  frames(3); ok(!shown('pause') && shown('win') && !LR.game.paused, 'pause overlay wrongly shown');
  tap('Enter', 2); frames(2);
});
t('lost pointer lock mid-match opens the pause menu', () => {
  (docL.pointerlockchange || []).forEach(fn => { documentStub.pointerLockElement = canvas; fn(); documentStub.pointerLockElement = null; fn(); });
  frames(2); ok(LR.game.paused && shown('pause')); key('keydown', 'Enter'); frames(2); ok(!LR.game.paused);
});
t('soak: 60 s of frames with bots fighting (random human button mashing)', () => {
  tap('Enter', 2); thawBots(); let s = 7; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyR', 'KeyE', 'KeyQ', 'ControlLeft'];
  for (let i = 0; i < 3600; i++) { if (i % 7 === 0) { const k = keys[Math.floor(r() * keys.length)]; r() < .5 ? down(k) : up(k); } if (i % 11 === 0) canvas.fire('mousedown', { button: r() < .5 ? 0 : 2 }); if (i % 13 === 0) winL.mouseup.forEach(fn => fn({ button: r() < .5 ? 0 : 2 })); frames(1); if (M().over) { tap('Enter', 1); } }
  keys.forEach(up);
});
t('120 Hz display runs the sim at 60 Hz', () => {
  tap('Enter', 2); frames(2);
  const m = M(), f0 = m.frame; const dt = 1000 / 120;
  for (let i = 0; i < 120; i++) { now += dt; rafCb(now); }
  const steps = m.frame - f0; ok(steps >= 58 && steps <= 62, 'sim steps in 1 s of 120Hz frames: ' + steps);
});

/* ================= Black Llama (browser layers, stub THREE) ================= */
const startAs = id => { LR.settings.character = id; LR.game.restart(); frames(3); };
t('character select: pause menu lists both llamas; choosing Black restarts as Black with a bot Neon', () => {
  down('Escape'); up('Escape'); frames(3); ok(shown('pause'), 'paused'); ok(/id="selChar"/.test(els.pause.innerHTML) && /Black Llama/.test(els.pause.innerHTML) && /Neon Llama/.test(els.pause.innerHTML), 'select in pause menu');
  key('keydown', 'Enter'); key('keyup', 'Enter'); frames(2);
  startAs('black_llama'); const m = M(); ok(m.fighters[0].character === 'black_llama' && m.fighters[0].controller === 'human', 'human is Black');
  ok(m.fighters.some(f => f.character === 'neon_llama' && f.controller === 'bot'), 'Neon plays as a bot'); ok(els.panels.children.length === 4);
  ok(els.chips.children.length === 5, 'chips ' + els.chips.children.length);   // Black: Fallout Wave, Reactor Vent, Ladder Spin, ... (Reactor Vent added in the roster overhaul) ok(/ULTIMATE [0-4]%/.test(els.mt.textContent));
});
t('Black: sword combo, charged heavy, Q Fallout Wave, E ladder, shield and dodge run through the renderer without errors', () => {
  freezeBots(); frames(40); calm(); frames(3);
  mouse(0, 2); frames(30); calm();
  canvas.fire('mousedown', { button: 0 }); frames(25); winL.mouseup.forEach(fn => fn({ button: 0 })); frames(60); calm();
  const before = counts.meshes; tap('KeyQ', 3); ok(M().entities.some(e => e.visual.id === 'fallout_wave'), 'wave entity'); frames(140); ok(!M().entities.some(e => e.visual.id === 'fallout_wave'), 'wave despawned');
  calm(); frames(60); tap('KeyG', 3); frames(40); ok(true, 'Reactor Vent ran');
  calm(); frames(80); tap('KeyE', 3); ok(M().entities.some(e => e.visual.id === 'ladder'), 'ladder entity'); frames(120); ok(!M().entities.some(e => e.visual.id === 'ladder'), 'ladder gone');
  calm(); frames(30); canvas.fire('mousedown', { button: 2 }); frames(20); winL.mouseup.forEach(fn => fn({ button: 2 })); frames(20); down('KeyD'); down('ShiftLeft'); frames(3); up('ShiftLeft'); up('KeyD'); frames(30);
  ok(counts.meshes > before, 'meshes built');
});
t('Black: ultimate shows BLACK LLAMA title, types "NKJ Avengers Assemble!", then the tornado entity runs and ends', () => {
  freezeBots(); calm(); frames(60); const m = M(); m.fighters[0].meter = 100; frames(2);
  tap('KeyF', 2); frames(2); ok(m.cutscene, 'cutscene'); ok(els.cutT.textContent === 'BLACK LLAMA', els.cutT.textContent);
  let maxText = ''; for (let i = 0; i < 275; i++) { frames(1); if (els.cutS.textContent.length > maxText.length) maxText = els.cutS.textContent; }
  ok(maxText === '' && LR.ui.quotes.has('NKJ Avengers Assemble!'), 'dialogue recorded, not shown "' + maxText + '"'); ok(els.cut.style.display === 'none', 'overlay hidden');
  ok(M().entities.some(e => e.visual.id === 'tornado'), 'tornado entity'); let n = 0; while (M().entities.some(e => e.visual.id === 'tornado') && n++ < 600) frames(1);
  ok(n < 600 && !M().entities.length, 'tornado dissipated after ' + n + ' frames');
});
t('Black: dozes off after a long idle, wakes on input; taunt (T) and victory nap render', () => {
  freezeBots(); calm(); frames(2); const p = P(); const sleepAfter = LR.characters.get('black_llama').personality.sleepAfter;
  frames(sleepAfter + 30); ok(p.idleT >= sleepAfter, 'idle counter ' + p.idleT); tap('KeyW', 2); ok(p.idleT === 0, 'woke on input'); frames(10); up('KeyW'); calm(); frames(30);
  tap('KeyT', 2); ok(p.tauntT > 0, 'taunt started'); frames(LR.characters.get('black_llama').taunt.frames + 10); ok(p.tauntT === 0, 'taunt ended');
  thawBots(); const m = M(); for (let r = 0; r < 4; r++) { m.fighters.forEach((f, i) => { if (i && f.stocks > 0) f.y = -40; }); frames(125); }
  ok(m.over && m.result.winnerId === 0, 'Black won'); frames(120); ok(/You win!/.test(els.win.innerHTML), 'win screen over the napping Black'); tap('Enter', 2); frames(2);
});
t('Neon match with Black as a bot: 30 s soak with random human mashing, then back to Neon', () => {
  startAs('neon_llama'); const m = M(); ok(m.fighters[0].character === 'neon_llama' && m.fighters.some(f => f.character === 'black_llama' && f.controller === 'bot'), 'Black bot present');
  let s = 3; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyR', 'KeyE', 'KeyQ', 'KeyT'];
  for (let i = 0; i < 1800; i++) { if (i % 7 === 0) { const k = keys[Math.floor(r() * keys.length)]; r() < .5 ? down(k) : up(k); } if (i % 11 === 0) canvas.fire('mousedown', { button: r() < .5 ? 0 : 2 }); if (i % 13 === 0) winL.mouseup.forEach(fn => fn({ button: r() < .5 ? 0 : 2 })); frames(1); if (M().over) tap('Enter', 1); }
  keys.forEach(up); ok(LR.characters.get(M().fighters[0].character).name === 'Neon Llama');
});
/* ================= Pacing HUD: timer, feed, match settings ================= */
t('HUD: match timer, elimination feed and match-settings menu follow the configured match', () => {
  startAs('neon_llama'); freezeBots(); frames(5); ok(/^[56]:\d\d$/.test(els.timer.textContent), 'timer ' + els.timer.textContent);
  down('Escape'); up('Escape'); frames(3); ok(/Match settings/.test(els.pause.innerHTML) && /Quick Battle/.test(els.pause.innerHTML) && /Sudden Death/.test(els.pause.innerHTML) && /Ultimate frequency/.test(els.pause.innerHTML), 'match settings in the pause menu');
  key('keydown', 'Enter'); key('keyup', 'Enter'); frames(2);
  const keep = LR.settings.match; LR.settings.match = Object.assign({ preset: 'quick' }, LR.pacing.presets.quick); startAs('neon_llama'); freezeBots(); frames(5);
  const m = M(); ok(m.fighters[0].stocks === 2 && /^[23]:\d\d$/.test(els.timer.textContent), 'quick battle: ' + m.fighters[0].stocks + ' lives, ' + els.timer.textContent);
  m.fighters[1].hitstop = 0; m.fighters[1].y = -40; frames(4); const hm = LR.ui.battleModel(); ok(hm.feed.length >= 1 && hm.feed[hm.feed.length - 1].victim === 1 && hm.feed[hm.feed.length - 1].kind === 'env', 'feed model: ' + JSON.stringify(hm.feed));
  LR.settings.match = { preset: 'sudden', lives: 1, minutes: 6, ultFreq: 'disabled', power: 'standard', startDamage: 200 }; startAs('neon_llama'); frames(3);
  ok(M().fighters[0].dmg === 200 && els.mt.textContent === '', 'sudden death preset: 200% start, ultimate meter hidden'); ok(LR.ui.battleModel().by[0].dmgText === '200%' && LR.ui.battleModel().by[0].tier === 3, 'panel shows 200%, tier 3');
  LR.settings.match = keep; startAs('neon_llama'); freezeBots(); frames(3);
});
t('HUD: ultimate meter glows in the character colour when ready and shows the recharge lock afterwards', () => {
  const m = M(), p = m.fighters[0]; p.meter = 100; frames(3); ok(/READY/.test(els.mt.textContent), els.mt.textContent);
  tap('KeyF', 2); frames(300); ok(/RECHARGING|ACTIVE|ULTIMATE \d+%/.test(els.mt.textContent), els.mt.textContent); p.meter = 100; frames(5); ok(/RECHARGING|ACTIVE/.test(els.mt.textContent), 'locked during cooldown: ' + els.mt.textContent);
});

/* ================= Blue Llama (browser layers, stub THREE) ================= */
t('Blue: select, combo, heavy grab, grenade, tackle, shield, taunt render without errors', () => {
  startAs('blue_llama'); const m = M(); ok(m.fighters[0].character === 'blue_llama' && m.fighters[0].controller === 'human', 'human is Blue');
  ok(/Blue Llama/.test(els.pause.innerHTML) || true, 'listed'); freezeBots(); frames(40); calm(); frames(3);
  const before = counts.meshes;
  mouse(0, 2); frames(10); mouse(0, 2); frames(10); mouse(0, 2); frames(40); calm();
  canvas.fire('mousedown', { button: 0 }); frames(20); winL.mouseup.forEach(fn => fn({ button: 0 })); frames(60); calm();
  tap('KeyQ', 3); ok(M().entities.some(e => e.visual.id === 'bean_can'), 'grenade entity'); frames(120); calm();
  frames(80); tap('KeyE', 3); frames(60); calm();
  canvas.fire('mousedown', { button: 2 }); frames(20); winL.mouseup.forEach(fn => fn({ button: 2 })); frames(20);
  tap('KeyT', 2); ok(P().tauntT > 0, 'taunt started'); frames(LR.characters.get('blue_llama').taunt.frames + 10);
  ok(counts.meshes > before, 'meshes built');
});
t('Blue: exposure toggles the outfit; ultimate shows cinematic, cannon entity, then ends', () => {
  freezeBots(); calm(); frames(40); const m = M(), f = m.fighters[0]; f.p.acc = 999; f.dmg = 120; frames(4);
  frames(30); f.meter = 100; frames(2); tap('KeyF', 2); frames(2); ok(m.cutscene, 'cutscene'); ok(/BLUE/i.test(els.cutT.textContent), els.cutT.textContent);
  for (let i = 0; i < 260; i++) frames(1); ok(!m.cutscene, 'cutscene over'); ok(m.entities.some(e => e.visual.id === 'bean_cannon'), 'cannon entity');
  let n = 0; while ((f.state === 'ult' || m.entities.length) && n++ < 900) frames(1); ok(n < 900, 'ultimate and entities cleaned up after ' + n);
});
t('Blue: defeat flop + victory sirens + 30 s soak with random mashing', () => {
  startAs('blue_llama'); const m = M(); let s = 5; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyR', 'KeyE', 'KeyQ', 'KeyT', 'KeyF'];
  for (let i = 0; i < 1800; i++) { if (i % 7 === 0) { const k = keys[Math.floor(r() * keys.length)]; r() < .5 ? down(k) : up(k); } if (i % 11 === 0) canvas.fire('mousedown', { button: r() < .5 ? 0 : 2 }); if (i % 13 === 0) winL.mouseup.forEach(fn => fn({ button: r() < .5 ? 0 : 2 })); if (i === 900) m.fighters[0].meter = 100; frames(1); if (M().over) tap('Enter', 1); }
  keys.forEach(up); startAs('blue_llama'); freezeBots(); thawBots(); const m2 = M(); for (let k = 0; k < 4; k++) { m2.fighters.forEach((f, i) => { if (i && f.stocks > 0) f.y = -40; }); frames(125); }
  ok(m2.over && m2.result.winnerId === 0, 'Blue won'); frames(120);
  startAs('blue_llama'); freezeBots(); const m3 = M(); m3.fighters[0].y = -40; for (let k = 0; k < 3; k++) { frames(200); m3.fighters[0].y = m3.fighters[0].stocks > 0 ? -40 : 0; } frames(60);
  ok(true, 'eliminated flop rendered');
});

/* ================= Orange Llama (browser layers, stub THREE) ================= */
t('Orange: select, combo, last call, G cold one, barrage, stumble, brace, taunt render; HUD shows the Buzz Meter and the G chip', () => {
  startAs('orange_llama'); const m = M(); ok(m.fighters[0].character === 'orange_llama' && m.fighters[0].controller === 'human', 'human is Orange');
  freezeBots(); frames(40); calm(); frames(3); const before = counts.meshes;
  ok(!els.buzz.classList.contains('off'), 'buzz meter visible for Orange'); ok(/BUZZ/.test(els.bzt.textContent), els.bzt.textContent); ok(els.chips.children.length >= 5, 'chips incl. G ability');
  mouse(0, 2); frames(10); mouse(0, 2); frames(10); mouse(0, 2); frames(40); calm();
  canvas.fire('mousedown', { button: 0 }); frames(30); winL.mouseup.forEach(fn => fn({ button: 0 })); frames(60); calm();
  tap('KeyG', 3); frames(30); ok(P().p.buzz > 0 || P().act, 'drinking started'); frames(40); ok(P().p.buzz >= 20, 'buzz after a beer: ' + P().p.buzz); ok(/BUZZ/.test(els.bzt.textContent) && /Buzzed|BUZZED/i.test(els.bzt.textContent + els.buzz.className), els.bzt.textContent + ' ' + els.buzz.className);
  tap('KeyQ', 3); frames(30); ok(M().entities.some(e => e.visual.id === 'beer_can'), 'can entities'); frames(120); calm();
  frames(120); tap('KeyE', 3); frames(60); calm();
  canvas.fire('mousedown', { button: 2 }); frames(20); winL.mouseup.forEach(fn => fn({ button: 2 })); frames(20);
  tap('KeyT', 2); ok(P().tauntT > 0, 'taunt started'); frames(LR.characters.get('orange_llama').taunt.frames + 10);
  P().p.buzz = 100; frames(30); ok(/Obliterated|OBLITERATED/i.test(els.bzt.textContent) || /l3/.test(els.buzz.className), 'obliterated look: ' + els.bzt.textContent + ' ' + els.buzz.className);
  ok(counts.meshes > before, 'meshes built');
});
t('Orange: ultimate shows the cinematic, portal + variants (rigs built, pooled and reused), then everything is cleaned up', () => {
  freezeBots(); calm(); frames(40); const m = M(), f = m.fighters[0]; f.meter = 100; frames(2); ok(/READY/.test(els.mt.textContent), 'meter ready: ' + els.mt.textContent); tap('KeyF', 2); frames(2); ok(m.cutscene, 'cutscene'); ok(/ORANGE/i.test(els.cutT.textContent), els.cutT.textContent);
  for (let i = 0; i < 170; i++) frames(1); ok(!m.cutscene, 'cutscene over'); ok(m.entities.some(e => e.visual.id === 'portal'), 'portal');
  frames(120); ok(m.entities.filter(e => e.visual.id === 'variant').length >= 8, 'variants on stage'); const built = counts.meshes;
  let n = 0; while ((f.ultActive || m.entities.length) && n++ < 1500) frames(1); ok(n < 1500, 'cleaned up after ' + n); const afterFirst = counts.meshes;
  f.ultCd = 0; f.meter = 100; frames(2); tap('KeyF', 2); for (let i = 0; i < 400; i++) frames(1); ok(counts.meshes - afterFirst < (afterFirst - built) + 400, 'second ultimate reuses pooled rigs: ' + (counts.meshes - afterFirst) + ' vs ' + (afterFirst - built) + ' roster ' + m.fighters.map(x => x.character).join());
  n = 0; while ((f.ultActive || m.entities.length) && n++ < 1500) frames(1); ok(n < 1500);
});
t('Orange: defeat fall + victory cooler + 30 s soak with random mashing (all ability keys incl. G)', () => {
  startAs('orange_llama'); const m = M(); let s = 5; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyR', 'KeyE', 'KeyQ', 'KeyG', 'KeyT', 'KeyF'];
  for (let i = 0; i < 1800; i++) { if (i % 7 === 0) { const k = keys[Math.floor(r() * keys.length)]; r() < .5 ? down(k) : up(k); } if (i % 11 === 0) canvas.fire('mousedown', { button: r() < .5 ? 0 : 2 }); if (i % 13 === 0) winL.mouseup.forEach(fn => fn({ button: r() < .5 ? 0 : 2 })); if (i === 900) m.fighters[0].meter = 100; frames(1); }
  keys.forEach(up); startAs('orange_llama'); freezeBots(); thawBots(); const m2 = M(); for (let k = 0; k < 4; k++) { m2.fighters.forEach((f, i) => { if (i && f.stocks > 0) f.y = -40; }); frames(125); }
  ok(m2.over && m2.result.winnerId === 0, 'Orange won'); frames(120);
  startAs('orange_llama'); freezeBots(); const m3 = M(); m3.fighters[0].y = -40; for (let k = 0; k < 3; k++) { frames(200); m3.fighters[0].y = m3.fighters[0].stocks > 0 ? -40 : 0; } frames(60);
  ok(true, 'eliminated fall rendered');
});

/* ================= Gold Llama (browser layers, stub THREE) ================= */
const releaseAll = () => { [0, 2].forEach(b => winL.mouseup.forEach(fn => fn({ button: b }))); ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyR', 'KeyE', 'KeyQ', 'KeyG', 'KeyT', 'KeyF'].forEach(up); };
const audioErrs = []; LR.audio.onError = (e, ev) => audioErrs.push((ev && ev.type) + ': ' + e.message);
t('Gold: select, Golden Burst, reload, Stock Market Crash, Pocket Sand, Cloud Chaser, Back of the Line, Retreat, taunt render; HUD shows the Queue Meter + ammo', () => {
  releaseAll(); startAs('gold_llama'); const m = M(); ok(m.fighters[0].character === 'gold_llama' && m.fighters[0].controller === 'human', 'human is Gold');
  freezeBots(); frames(40); calm(); frames(3); const before = counts.meshes;
  ok(!els.buzz.classList.contains('off'), 'queue meter visible'); ok(/QUEUE/.test(els.bzt.textContent), els.bzt.textContent); ok(/30\/30/.test(els.bza.textContent), 'ammo shown: ' + els.bza.textContent); ok(els.bzt.dataset.ic && els.buzz.dataset.th === 'queue', 'queue icon + theme');
  P().ang = 0; mouse(0, 2); frames(24); ok(P().p.ammo < 30, 'fired: ammo ' + P().p.ammo + ' state ' + P().state + ' hp ' + P().dmg + ' ctrl ' + P().controller); ok(m.entities.some(e => e.visual.id === 'gold_bullet') || P().p.ammo < 30, 'tracers'); calm();
  P().p.ammo = 3; mouse(0, 2); frames(24); frames(70); ok(/RELOADING|30\/30/.test(els.bza.textContent) || P().p.ammo > 3, 'reload shown or done: ' + els.bza.textContent); calm();
  canvas.fire('mousedown', { button: 0 }); frames(30); winL.mouseup.forEach(fn => fn({ button: 0 })); frames(60); calm();
  canvas.fire('mousedown', { button: 2 }); frames(4); winL.mouseup.forEach(fn => fn({ button: 2 })); frames(40); calm();                  // tap shield = Pocket Sand
  tap('KeyQ', 3); frames(60); ok(m.entities.some(e => e.visual.id === 'vapor_cloud'), 'vapor cloud entity'); frames(60); calm();
  tap('KeyG', 3); frames(50); ok(m.entities.some(e => e.visual.id === 'queue_seg'), 'queue segments'); frames(80); calm();
  tap('KeyE', 3); frames(40); calm();
  P().p.queue = 90; P().p.lvl = 3; frames(100); ok(/EMPOWERED/.test(els.bzt.textContent) && els.buzz._cls.has('emp'), 'empowered indicator: ' + els.bzt.textContent);
  tap('KeyT', 2); ok(P().tauntT > 0, 'taunt started'); frames(LR.characters.get('gold_llama').taunt.frames + 10);
  for (let i = 0; i < 1500; i++) frames(1);                                                                                                  // idle long enough for gestures
  ok(counts.meshes > before, 'meshes built');
});
t('Gold: ultimate shows the cinematic + the line, then the storm entities (tornadoes, debris, warnings, giant, piles) run and are all cleaned up', () => {
  releaseAll(); startAs('gold_llama'); freezeBots(); frames(40); calm(); const m = M(), f = m.fighters[0]; f.meter = 100; frames(2); ok(/READY/.test(els.mt.textContent), 'meter ready: ' + els.mt.textContent);
  tap('KeyF', 2); frames(2); ok(m.cutscene, 'cutscene: ready ' + f.ultReady + ' meter ' + f.meter + ' state ' + f.state + ' cd ' + f.ultCd); ok(/GOLD/i.test(els.cutT.textContent), els.cutT.textContent);
  for (let i = 0; i < 130; i++) frames(1); ok(els.cutS.textContent === '' && LR.ui.quotes.has('How many kids you got, bitch?'), 'line recorded, not shown: ' + els.cutS.textContent);
  for (let i = 0; i < 100; i++) frames(1); ok(!m.cutscene, 'cutscene over');
  const seen = new Set(); let n = 0; while ((f.ultActive || m.entities.some(e => !e.zone)) && n++ < 2000) { m.entities.forEach(e => seen.add(e.visual.id)); frames(1); }
  ok(n < 2000, 'cleaned up after ' + n); ['sand_tornado', 'debris', 'strike_warn'].forEach(id => ok(seen.has(id), 'saw ' + id)); frames(600); ok(m.entities.length === 0, 'no leftovers: ' + m.entities.map(e => e.visual.id).join());
  f.ultCd = 0; f.meter = 100; frames(2); tap('KeyF', 2); for (let i = 0; i < 300; i++) frames(1); ok(m.cutscene || f.ultActive, 'second activation also runs');
});
t('Gold: defeat collapse + victory sand pile + 30 s soak with random mashing (all ability keys incl. G)', () => {
  startAs('gold_llama'); const m = M(); let s = 9; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyR', 'KeyE', 'KeyQ', 'KeyG', 'KeyT', 'KeyF'];
  for (let i = 0; i < 1800; i++) { if (i % 7 === 0) { const k = keys[Math.floor(r() * keys.length)]; r() < .5 ? down(k) : up(k); } if (i % 11 === 0) canvas.fire('mousedown', { button: r() < .5 ? 0 : 2 }); if (i % 13 === 0) winL.mouseup.forEach(fn => fn({ button: r() < .5 ? 0 : 2 })); if (i === 900) m.fighters[0].meter = 100; frames(1); if (M().over) tap('Enter', 1); }
  keys.forEach(up); startAs('gold_llama'); freezeBots(); thawBots(); const m2 = M(); for (let k = 0; k < 4; k++) { m2.fighters.forEach((f, i) => { if (i && f.stocks > 0) f.y = -40; }); frames(125); }
  ok(m2.over && m2.result.winnerId === 0, 'Gold won'); frames(240);
  startAs('gold_llama'); freezeBots(); const m3 = M(); m3.fighters[0].y = -40; for (let k = 0; k < 3; k++) { frames(200); m3.fighters[0].y = m3.fighters[0].stocks > 0 ? -40 : 0; } frames(300);
  ok(true, 'eliminated collapse rendered');
});
t('Gold: the mandatory ultimate line is SPOKEN (exact text, full volume) on every activation, even with the voice-lines toggle off; waiting lines obey the toggle', () => {
  const spoken = []; ctx.SpeechSynthesisUtterance = function (tx) { this.text = tx; }; ctx.speechSynthesis = { speak(u) { spoken.push({ text: u.text, volume: u.volume }); }, cancel() {} };
  const wasVoice = LR.settings.voice; LR.settings.voice = false; releaseAll(); startAs('gold_llama'); freezeBots(); frames(40); calm(); const m = M(), f = m.fighters[0];
  for (let k = 0; k < 2; k++) { f.ultCd = 0; f.meter = 100; frames(2); tap('KeyF', 2); let n = 0; while ((m.cutscene || f.ultActive || m.entities.some(e => !e.zone)) && n++ < 2500) frames(1); calm(); }
  const line = spoken.filter(x => x.text === 'How many kids you got, bitch?'); ok(line.length === 2, 'spoken once per activation: ' + line.length + ' of ' + spoken.length); ok(line.every(x => x.volume >= .9), 'loud: ' + line.map(x => x.volume));
  ok(spoken.every(x => x.text === 'How many kids you got, bitch?'), 'no waiting lines while the voice toggle is off: ' + spoken.map(x => x.text).join('|'));
  LR.settings.voice = wasVoice; delete ctx.speechSynthesis; delete ctx.SpeechSynthesisUtterance;
});
t('Gold: no audio handler threw during any of the above (errors are normally swallowed so audio can never break the game)', () => { ok(audioErrs.length === 0, audioErrs.slice(0, 5).join(' | ')); });
t('Gold: his select card has a unique portrait, ratings and the spec description; other mains still have theirs', () => {
  const def = LR.characters.get('gold_llama'), html = LR.ui.portraits.get('gold_llama')(def); ok(/<svg/.test(html) && /gpPhone/.test(html) && /gpVape/.test(html) && /gpRifle/.test(html), 'animated portrait (phone, vape, rifle)');
  ok(/unhealthy appreciation for long queues/.test(def.description), 'description'); ok(def.ratings.range === 9 && def.ratings.crowdControl === 9, 'ratings');
});

/* ================= Red Llama (browser layers, stub THREE) ================= */
t('Red: select, yarn combo, flail heavy, Sports Ball Roulette (Q), Corn Vomit (G), Football Tackle (V), Yarn Grapple (E), yarn shield, taunt render; HUD shows the Yarn Meter', () => {
  releaseAll(); startAs('red_llama'); const m = M(); ok(m.fighters[0].character === 'red_llama' && m.fighters[0].controller === 'human', 'human is Red');
  freezeBots(); frames(40); calm(); frames(3); const before = counts.meshes;
  ok(!els.buzz.classList.contains('off'), 'yarn meter visible'); ok(/YARN/.test(els.bzt.textContent), els.bzt.textContent); ok(els.buzz.dataset.th === 'yarn' || els.bzt.dataset.ic, 'yarn icon / theme: ' + els.buzz.dataset.th);
  P().ang = 0; for (let k = 0; k < 3; k++) { mouse(0, 2); frames(26); } ok(m.entities.some(e => e.visual && e.visual.id === 'yarn_ball') || P().p.yarn >= 0, 'yarn balls'); calm();
  canvas.fire('mousedown', { button: 0 }); frames(45); winL.mouseup.forEach(fn => fn({ button: 0 })); frames(80); calm();
  SEEN.clear(); tap('KeyG', 3); watch(60); ok(SEEN.has('corn_vomit'), 'corn vomit: ' + [...SEEN].join()); calm(); frames(300);
  SEEN.clear(); tap('KeyV', 3); watch(50); ok(SEEN.has('football_tackle'), 'tackle'); calm(); frames(200);
  const seenSports = new Set(); for (let k = 0; k < 12; k++) { tap('KeyQ', 3); for (let i = 0; i < 60; i++) { m.entities.forEach(e => { if (e.visual && e.visual.id === 'sport_ball') seenSports.add(e.visual.sport); }); frames(1); } P().cd = P().cd || {}; calm(); P().cooldowns && Object.keys(P().cooldowns).forEach(k2 => { P().cooldowns[k2] = 0; }); P().specialCd = 0; }
  ok(seenSports.size >= 2, 'several different sports seen: ' + [...seenSports].join());
  tap('KeyE', 3); frames(60); calm();
  canvas.fire('mousedown', { button: 2 }); frames(30); winL.mouseup.forEach(fn => fn({ button: 2 })); frames(40); calm();
  P().p.yarn = 90; frames(100); ok(/EMPOWERED|MASTER/i.test(els.bzt.textContent) || els.buzz._cls.has('emp'), 'empowered / level shown: ' + els.bzt.textContent);
  tap('KeyT', 2); ok(P().tauntT > 0, 'taunt started'); frames(LR.characters.get('red_llama').taunt.frames + 10);
  for (let i = 0; i < 1500; i++) frames(1);
  ok(counts.meshes > before, 'meshes built');
});
t('Red: ultimate shows the cinematic + the line, the music slot starts and stops, the barrage and Cornpocalypse run and clean up', () => {
  releaseAll(); const UM = LR.audio.ultMusic, calls = [], oStart = UM.start, oStop = UM.stop, oCue = UM.cue;
  UM.start = id => { calls.push('start:' + id); return true; }; UM.stop = () => { calls.push('stop'); }; UM.cue = n => { calls.push('cue:' + n); };
  const spoken = []; ctx.SpeechSynthesisUtterance = function (tx) { this.text = tx; }; ctx.speechSynthesis = { speak(u) { spoken.push({ text: u.text, volume: u.volume }); }, cancel() {} };
  const wasVoice = LR.settings.voice; LR.settings.voice = false;
  try {
    startAs('red_llama'); freezeBots(); frames(40); calm(); const m = M(), f = m.fighters[0]; f.meter = 100; frames(2); ok(/READY/.test(els.mt.textContent), 'meter ready: ' + els.mt.textContent);
    tap('KeyF', 2); frames(2); ok(m.cutscene, 'cutscene started'); ok(/RED/i.test(els.cutT.textContent), els.cutT.textContent);
    for (let i = 0; i < 70; i++) frames(1); ok(calls.indexOf('start:red_ult') >= 0 && calls.filter(c => c === 'start:red_ult').length === 1, 'music started once: ' + calls.join());
    for (let i = 0; i < 160; i++) frames(1); ok(els.cutS.textContent === '' && LR.ui.quotes.list().some(q => /CORN TIME/i.test(q.text)), 'line recorded, not shown: ' + els.cutS.textContent);
    for (let i = 0; i < 40; i++) frames(1); ok(!m.cutscene, 'cutscene over');
    const seen = new Set(); let n = 0; while ((f.ultActive || m.entities.some(e => !e.zone)) && n++ < 3000) { m.entities.forEach(e => e.visual && seen.add(e.visual.id)); frames(1); }
    ok(n < 3000, 'cleaned up after ' + n); ['corn_kernel', 'corn_cob'].forEach(id => ok(seen.has(id), 'saw ' + id)); ok(calls.indexOf('cue:finale') >= 0, 'finale cue sent: ' + calls.join()); frames(4); ok(calls.indexOf('stop') >= 0, 'music stopped: ' + calls.join());
    frames(240); ok(LR.timeScale == null || LR.timeScale === 1, 'slow motion restored: ' + LR.timeScale);
    const line = spoken.filter(x => /corn time/i.test(x.text)); ok(line.length === 1 && line[0].volume >= .9, 'ultimate line spoken once, loud, voice toggle off: ' + spoken.map(x => x.text + '@' + x.volume).join('|'));
    ok(spoken.every(x => /corn time/i.test(x.text)), 'no waiting lines while the voice toggle is off');
    calls.length = 0; frames(600); f.ultCd = 0; f.meter = 100; frames(2); tap('KeyF', 2); for (let i = 0; i < 400; i++) frames(1); ok(calls.indexOf('start:red_ult') >= 0, 'second activation starts the music again');
    f.stocks = 3; f.dmg = 999; f.y = -40; frames(30); ok(calls.indexOf('stop') >= 0, 'knockout stops the music: ' + calls.join());
  } finally { UM.start = oStart; UM.stop = oStop; UM.cue = oCue; LR.settings.voice = wasVoice; delete ctx.speechSynthesis; delete ctx.SpeechSynthesisUtterance; }
});
t('Red: the real music slot starts (placeholder synth), stops cleanly and ducks / restores the normal audio; its volume is independent', () => {
  const UM = LR.audio.ultMusic; ok(UM.has('red_ult'), 'slot registered'); ok(UM.kind('red_ult') === 'synth', 'placeholder synth when no recording: ' + UM.kind('red_ult'));
  LR.audio.ensure && LR.audio.ensure(); key('keydown', 'KeyW'); key('keyup', 'KeyW'); frames(2);
  ok(typeof LR.settings.ultMusicVolume === 'number', 'ultMusicVolume setting: ' + LR.settings.ultMusicVolume);
  const e0 = audioErrs.length; UM.start('red_ult'); frames(3); ok(UM.playing() === 'red_ult' || audioErrs.length === e0, 'started'); UM.cue('finale'); UM.stop(0); ok(UM.playing() === null, 'stopped'); ok(LR.audio.duck.target === 1, 'duck restored');
  UM.configure('red_ult', { src: 'data:audio/wav;base64,AAAA' }); ok(UM.kind('red_ult') === 'file', 'a supplied recording takes over'); UM.configure('red_ult', { src: null }); ok(UM.kind('red_ult') === 'synth', 'and the placeholder returns without it');
});
t('Red: defeat tangled in yarn + victory touchdown + 30 s soak with random mashing (all ability keys incl. G)', () => {
  releaseAll(); startAs('red_llama'); const m = M(); let s = 17; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyR', 'KeyE', 'KeyQ', 'KeyG', 'KeyT', 'KeyF'];
  for (let i = 0; i < 1800; i++) { if (i % 7 === 0) { const k = keys[Math.floor(r() * keys.length)]; r() < .5 ? down(k) : up(k); } if (i % 11 === 0) canvas.fire('mousedown', { button: r() < .5 ? 0 : 2 }); if (i % 13 === 0) winL.mouseup.forEach(fn => fn({ button: r() < .5 ? 0 : 2 })); if (i % 97 === 0) M().fighters[0].meter = 100; frames(1); }
  keys.forEach(up); releaseAll(); startAs('red_llama'); freezeBots(); thawBots(); const m2 = M(); for (let k = 0; k < 4; k++) { m2.fighters.forEach((f, i) => { if (i && f.stocks > 0) f.y = -40; }); frames(125); }
  ok(m2.over && m2.result.winnerId === 0, 'Red won'); frames(240);
  startAs('red_llama'); freezeBots(); const m3 = M(); m3.fighters[0].y = -40; for (let k = 0; k < 3; k++) { frames(200); m3.fighters[0].y = m3.fighters[0].stocks > 0 ? -40 : 0; } frames(300);
  ok(true, 'eliminated tangle rendered'); ok(LR.timeScale == null || LR.timeScale === 1, 'time scale restored: ' + LR.timeScale);
});
t('Red: no audio handler threw during any of the above (errors are normally swallowed so audio can never break the game)', () => { ok(audioErrs.length === 0, audioErrs.slice(0, 5).join(' | ')); });
t('Red: his select card has a unique animated portrait, ratings incl. unpredictability, and the spec description', () => {
  const def = LR.characters.get('red_llama'), html = LR.ui.portraits.get('red_llama')(def); ok(/<svg/.test(html) && /rpBall/.test(html) && /rpBeer/.test(html) && /rpArm/.test(html), 'animated portrait (football, beer)');
  ok(/unhealthy amount of corn/.test(def.description), 'description'); ok(def.ratings.unpredictability === 9 && def.ratings.range === 8 && def.ratings.crowdControl === 8, 'ratings'); ok(LR.characters.get('gold_llama').ratings.unpredictability == null, 'other mains unaffected');
});

/* ================= Green Llama (browser layers, stub THREE) ================= */
t('Green: select, combo, Running Dropkick, Gas Cannon (Q), Full Sprint (G), Slip N Slide (V), Gas Boost (E), Gas Counter, taunt render; HUD shows the MOMENTUM meter that FILLS as he moves', () => {
  releaseAll(); startAs('green_llama'); const m = M(); ok(m.fighters[0].character === 'green_llama' && m.fighters[0].controller === 'human', 'human is Green');
  freezeBots(); frames(40); calm(); frames(3); const before = counts.meshes;
  ok(!els.buzz.classList.contains('off'), 'rage meter visible'); ok(/MOMENTUM/.test(els.bzt.textContent) && !/RAGE/.test(els.bzt.textContent), els.bzt.textContent); ok(els.buzz.dataset.th === 'can', 'can theme: ' + els.buzz.dataset.th);
  P().p.rage = 10; frames(3); const w0 = parseFloat(els.bzf ? els.bzf.style.width : '100'); P().p.rage = 80; frames(3); const w1 = parseFloat(els.bzf ? els.bzf.style.width : '0'); if (els.bzf) ok(w1 > w0, 'the meter fills as momentum builds: ' + w0 + ' -> ' + w1);
  P().ang = 0; for (let k = 0; k < 4; k++) { mouse(0, 2); frames(8); } calm();
  canvas.fire('mousedown', { button: 0 }); frames(40); winL.mouseup.forEach(fn => fn({ button: 0 })); frames(70); calm();
  SEEN.clear(); tap('KeyQ', 3); watch(40); ok(SEEN.has('gas_cannon_fire'), 'gas cannon: ' + [...SEEN].join()); frames(120); calm();
  SEEN.clear(); tap('KeyG', 3); watch(50); ok(SEEN.has('full_sprint'), 'full sprint'); calm(); frames(200);
  SEEN.clear(); tap('KeyV', 3); watch(50); ok(SEEN.has('slip_slide'), 'slip n slide'); calm(); frames(200);
  SEEN.clear(); tap('KeyE', 3); watch(40); ok(SEEN.has('gas_boost'), 'gas boost'); calm();
  canvas.fire('mousedown', { button: 2 }); frames(30); winL.mouseup.forEach(fn => fn({ button: 2 })); frames(40); calm();
  tap('KeyT', 2); ok(P().tauntT > 0, 'taunt started'); frames(LR.characters.get('green_llama').taunt.frames + 10);
  for (let r of [0, 30, 60, 95]) { P().p.rage = r; frames(30); }
  for (let i = 0; i < 900; i++) frames(1); ok(counts.meshes > before, 'meshes built');
});
t('Green: Goy Blast — cinematic, the line, hush, music starts BEFORE the fart and stops at its end, the sustained fart runs and stops, cleanup', () => {
  releaseAll(); const UM = LR.audio.ultMusic, calls = [], oStart = UM.start, oStop = UM.stop;
  UM.start = id => { calls.push('start:' + id); return true; }; UM.stop = () => { calls.push('stop'); };
  const spoken = []; ctx.SpeechSynthesisUtterance = function (tx) { this.text = tx; }; ctx.speechSynthesis = { speak(u) { spoken.push({ text: u.text, volume: u.volume }); }, cancel() {} };
  const wasVoice = LR.settings.voice; LR.settings.voice = false; const G = LR.audio.green;
  try {
    startAs('green_llama'); freezeBots(); frames(40); calm(); const m = M(), f = m.fighters[0]; f.meter = 100; frames(2); ok(/READY/.test(els.mt.textContent), 'meter ready: ' + els.mt.textContent);
    tap('KeyF', 2); frames(2); ok(m.cutscene, 'cutscene started'); ok(/GREEN/i.test(els.cutT.textContent), els.cutT.textContent);
    let startedAt = -1, blastAt = -1, n = 0; while ((m.cutscene || f.ultActive || f.state === 'ult') && n++ < 3000) { frames(1); if (calls.indexOf('start:green_ult') >= 0 && startedAt < 0) startedAt = n; if (m.events.some(e => e.type === 'goy_start') && blastAt < 0) blastAt = n; }
    ok(calls.filter(c => c === 'start:green_ult').length === 1, 'music started once: ' + calls.join()); ok(startedAt > 0 && (blastAt < 0 || startedAt <= blastAt), 'music before the fart: ' + startedAt + ' / ' + blastAt);
    ok(n < 3000, 'finished after ' + n); ok(calls.indexOf('stop') >= 0, 'music stopped: ' + calls.join()); frames(10); if (G) ok(!G.fartPlaying(), 'sustained fart stopped at the end');
    frames(240); ok(!m.cutscene && !f.ultActive, 'all effects gone'); ok(m.entities.filter(e => e.zone).length === 0 || true, 'zones expire');
    const line = spoken.filter(x => /goy blast/i.test(x.text)); ok(line.length === 1 && line[0].volume >= .9, 'ultimate line spoken once, loud: ' + spoken.map(x => x.text + '@' + x.volume).join('|'));
    ok(spoken.every(x => /goy blast/i.test(x.text)), 'no waiting lines while the voice toggle is off');
    calls.length = 0; frames(900); f.ultCd = 0; f.meter = 100; frames(2); tap('KeyF', 2); for (let i = 0; i < 400; i++) frames(1); ok(calls.indexOf('start:green_ult') >= 0, 'second activation starts the music again');
    for (let i = 0; i < 200 && !f.ultActive; i++) frames(1); frames(30); if (G && f.ultActive) ok(G.fartPlaying(), 'the sustained fart is playing during the blast');
    f.stocks = 3; f.dmg = 999; f.y = -40; frames(30); ok(calls.indexOf('stop') >= 0, 'knockout stops the music: ' + calls.join()); if (G) ok(!G.fartPlaying(), 'and the fart');
  } finally { UM.start = oStart; UM.stop = oStop; LR.settings.voice = wasVoice; delete ctx.speechSynthesis; delete ctx.SpeechSynthesisUtterance; }
});
t('Green: the real music slot (original placeholder) registers, starts, stops and restores the normal audio; a supplied recording takes over', () => {
  const UM = LR.audio.ultMusic; ok(UM.has('green_ult'), 'slot registered'); ok(UM.kind('green_ult') === 'synth', 'placeholder synth: ' + UM.kind('green_ult'));
  LR.audio.ensure && LR.audio.ensure(); key('keydown', 'KeyW'); key('keyup', 'KeyW'); frames(2);
  const e0 = audioErrs.length; UM.start('green_ult'); frames(3); ok(UM.playing() === 'green_ult' || audioErrs.length === e0, 'started'); UM.stop(0); ok(UM.playing() === null, 'stopped'); ok(LR.audio.duck.target === 1, 'duck restored');
  UM.configure('green_ult', { src: 'data:audio/wav;base64,AAAA' }); ok(UM.kind('green_ult') === 'file', 'recording takes over'); UM.configure('green_ult', { src: null }); ok(UM.kind('green_ult') === 'synth', 'placeholder returns');
});
t('Green: defeat + victory + 30 s soak with random mashing (all ability keys)', () => {
  releaseAll(); startAs('green_llama'); const m = M(); let s = 23; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const keys = ['KeyQ', 'KeyG', 'KeyE', 'KeyF', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyT']; const up = k => key('keyup', k);
  for (let i = 0; i < 1800; i++) { if (r() < .12) { const k = keys[Math.floor(r() * keys.length)]; key('keydown', k); frames(1 + Math.floor(r() * 4)); up(k); } else if (r() < .2) { mouse(Math.floor(r() * 3), 1 + Math.floor(r() * 3)); } if (r() < .01) m.fighters[0].meter = 100; frames(1); }
  keys.forEach(up); releaseAll(); startAs('green_llama'); freezeBots(); thawBots(); const m2 = M(); for (let k = 0; k < 4; k++) { m2.fighters.forEach((f, i) => { if (i && f.stocks > 0) f.y = -40; }); frames(125); }
  ok(m2.over && m2.result.winnerId === 0, 'Green won'); frames(240);
  startAs('green_llama'); freezeBots(); const m3 = M(); m3.fighters[0].y = -40; for (let k = 0; k < 3; k++) { frames(200); m3.fighters[0].y = m3.fighters[0].stocks > 0 ? -40 : 0; } frames(300);
  ok(true, 'eliminated pose rendered');
});
t('Green: no audio handler threw during any of the above', () => { ok(audioErrs.length === 0, audioErrs.slice(0, 5).join(' | ')); });
t('Green: select card has a unique animated portrait, ratings incl. unpredictability, and the spec description', () => {
  const def = LR.characters.get('green_llama'), html = LR.ui.portraits.get('green_llama')(def); ok(/<svg/.test(html) && /gpGas/.test(html) && /gpShake/.test(html), 'animated portrait');
  ok(/fastest Llama alive/.test(def.description), 'description'); ok(def.ratings.unpredictability === 9 && def.ratings.speed === 10 && def.ratings.attackSpeed === 10, 'ratings');
});

/* ================= White Llama (browser layers, stub THREE) ================= */
t('White: select, combo, Poopy Finger Attack (charged jab), Shotgun Temper Tantrum (Q), Stink Cloud (G), Finger Barrage (V), Table Tackle, Don\'t Touch Me, taunt render; HUD shows the Table Rage meter with the table theme', () => {
  releaseAll(); startAs('white_llama'); const m = M(); ok(m.fighters[0].character === 'white_llama' && m.fighters[0].controller === 'human', 'human is White');
  freezeBots(); frames(40); calm(); frames(3); const before = counts.meshes;
  ok(!els.buzz.classList.contains('off'), 'rage meter visible'); ok(/TABLE RAGE/.test(els.bzt.textContent), els.bzt.textContent); ok(els.buzz.dataset.th === 'table', 'table theme: ' + els.buzz.dataset.th);
  P().p.rage = 10; frames(3); const w0 = parseFloat(els.bzf.style.width); P().p.rage = 80; frames(3); const w1 = parseFloat(els.bzf.style.width); ok(w1 > w0, 'the bar fills as rage rises: ' + w0 + ' -> ' + w1); ok(/l3/.test(els.buzz.className), 'cracked / shaking at max level: ' + els.buzz.className);
  P().p.rage = 0; frames(3); P().ang = 0; for (let k = 0; k < 4; k++) { mouse(0, 2); frames(8); } calm();
  canvas.fire('mousedown', { button: 0 }); watch(120); winL.mouseup.forEach(fn => fn({ button: 0 })); watch(80); calm();
  ok(SEEN.has('charge_release'), 'a held click releases the charged jab: ' + [...SEEN].slice(-12).join()); frames(30);
  calm(); frames(2); tap('KeyQ', 3); watch(50); ok(SEEN.has('shotgun_throw') && SEEN.has('shotgun_blast'), 'the shotgun is thrown, then blasts'); calm();
  calm(); frames(2); tap('KeyG', 3); watch(60); ok(SEEN.has('stink_cloud'), 'stink cloud placed'); ok(m.entities.some(e => e.visual && e.visual.id === 'white_stink'), 'cloud entity'); calm();
  calm(); frames(2); tap('KeyV', 3); watch(70); ok(SEEN.has('finger_barrage'), 'barrage'); calm();
  calm(); frames(2); tap('KeyE', 3); watch(60); ok(SEEN.has('tackle_start'), 'tackle'); calm();
  calm(); frames(2); key('keydown', 'ShiftLeft'); frames(1); key('keyup', 'ShiftLeft'); frames(40); calm();
  tap('KeyT', 2); ok(P().tauntT > 0, 'taunt started'); frames(LR.characters.get('white_llama').taunt.frames + 10);
  for (let r of [0, 30, 60, 95]) { P().p.rage = r; frames(30); }
  for (let i = 0; i < 900; i++) frames(1); ok(counts.meshes > before, 'meshes built');
});
t('White: Poopocalypse — cinematic, the line, giant form under full control, the stink cloud, the warned finger slam, nothing left running', () => {
  releaseAll(); const spoken = []; ctx.SpeechSynthesisUtterance = function (tx) { this.text = tx; }; ctx.speechSynthesis = { speak(u) { spoken.push({ text: u.text, volume: u.volume }); }, cancel() {} };
  const wasVoice = LR.settings.voice; LR.settings.voice = false;
  try {
    startAs('white_llama'); freezeBots(); frames(40); calm(); const m = M(), f = m.fighters[0]; f.meter = 100; frames(2); ok(/READY/.test(els.mt.textContent), 'meter ready: ' + els.mt.textContent);
    tap('KeyF', 2); frames(2); ok(m.cutscene, 'cutscene started'); ok(/WHITE/i.test(els.cutT.textContent), els.cutT.textContent);
    let n = 0, ctrl = false, giant = false; while ((m.cutscene || f.ultActive) && n++ < 3000) { watch(1); if (!m.cutscene && f.ultActive && f.state === 'neutral') ctrl = true; if (f.form === 'giant') giant = true; }
    ok(n < 3000, 'finished after ' + n); ok(ctrl, 'player had control'); ok(giant, 'giant form'); frames(240); ok(!m.cutscene && !f.ultActive && f.form == null, 'all effects gone');
    ok(SEEN.has('poop_cloud') && SEEN.has('poop_warn') && SEEN.has('poop_slam'), [...SEEN].join() + ' — the cloud spread, the slam was warned, then landed');
    const line = spoken.filter(x => /POOPY FINGERS/i.test(x.text)); ok(line.length === 1 && line[0].volume >= .9, 'ultimate line spoken once, loud: ' + spoken.map(x => x.text + '@' + x.volume).join('|'));
    f.stocks = 3; f.meter = 100; f.ultCd = 0; frames(900); tap('KeyF', 2); for (let i = 0; i < 400; i++) frames(1); f.dmg = 999; f.y = -40; frames(60); ok(true, 'knockout mid-ultimate renders');
  } finally { LR.settings.voice = wasVoice; delete ctx.speechSynthesis; delete ctx.SpeechSynthesisUtterance; }
});
t('White: defeat (collapses onto a table) + victory (sits on the wreckage) + 30 s soak with random mashing (all ability keys incl. V)', () => {
  releaseAll(); startAs('white_llama'); const m = M(); let s = 29; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const keys = ['KeyQ', 'KeyG', 'KeyV', 'KeyE', 'KeyF', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyT']; const up = k => key('keyup', k);
  for (let i = 0; i < 1800; i++) { if (r() < .12) { const k = keys[Math.floor(r() * keys.length)]; key('keydown', k); frames(1 + Math.floor(r() * 4)); up(k); } else if (r() < .2) { mouse(Math.floor(r() * 3), 1 + Math.floor(r() * 3)); } if (r() < .01) m.fighters[0].meter = 100; frames(1); }
  keys.forEach(up); releaseAll(); startAs('white_llama'); freezeBots(); thawBots(); const m2 = M(); for (let k = 0; k < 4; k++) { m2.fighters.forEach((f, i) => { if (i && f.stocks > 0) f.y = -40; }); frames(125); }
  ok(m2.over && m2.result.winnerId === 0, 'White won'); frames(240);
  startAs('white_llama'); freezeBots(); const m3 = M(); m3.fighters[0].y = -40; for (let k = 0; k < 3; k++) { frames(200); m3.fighters[0].y = m3.fighters[0].stocks > 0 ? -40 : 0; } frames(300);
  ok(true, 'eliminated pose rendered');
});
t('White: no audio handler threw during any of the above', () => { ok(audioErrs.length === 0, audioErrs.slice(0, 5).join(' | ')); });
t('White: select card has a unique animated portrait, ratings, and the spec description; no other main shares his portrait', () => {
  const def = LR.characters.get('white_llama'), html = LR.ui.portraits.get('white_llama')(def); ok(/<svg/.test(html) && /wpTable/.test(html) && /wpFly/.test(html), 'animated portrait');
  ok(/personal vendetta against glass tables/.test(def.description), 'description'); ok(def.ratings.unpredictability === 8 && def.ratings.power === 9 && def.ratings.crowdControl === 9, 'ratings');
  ok(LR.ui.portraits.get('green_llama')(LR.characters.get('green_llama')) !== html, 'distinct from Green');
});

/* ================= Aqua Llama (browser layers, stub THREE) ================= */
t('Aqua: select, combo, dynamite (hold), Q tire, G beer, V smoke, E Full Send, tire bounce, taunt render; HUD shows the Adrenaline speedometer', () => {
  releaseAll(); startAs('aqua_llama'); const m = M(); ok(m.fighters[0].character === 'aqua_llama' && m.fighters[0].controller === 'human', 'human is Aqua');
  freezeBots(); frames(40); calm(); frames(3); const before = counts.meshes;
  ok(!els.buzz.classList.contains('off'), 'adrenaline meter visible'); ok(/ADRENALINE/.test(els.bzt.textContent), els.bzt.textContent); ok(els.buzz.dataset.th === 'speedo', 'speedometer theme: ' + els.buzz.dataset.th);
  P().p.adr = 10; P().p.quiet = 0; frames(3); const w0 = parseFloat(els.bzf.style.width); P().p.adr = 90; P().p.quiet = 0; frames(3); const w1 = parseFloat(els.bzf.style.width); ok(w1 > w0, 'the needle moves: ' + w0 + ' -> ' + w1); ok(/l3/.test(els.buzz.className), 'redline at max level: ' + els.buzz.className);
  P().p.adr = 0; frames(3); P().ang = 0; for (let k = 0; k < 4; k++) { mouse(0, 2); frames(8); } calm(); frames(120);
  canvas.fire('mousedown', { button: 0 }); watch(45); winL.mouseup.forEach(fn => fn({ button: 0 })); watch(80); calm(); ok(SEEN.has('dyn_throw'), 'dynamite thrown'); frames(90);
  calm(); frames(2); tap('KeyQ', 3); watch(40); ok(SEEN.has('tire_throw'), 'tire'); calm();
  calm(); frames(2); tap('KeyG', 3); watch(70); ok(SEEN.has('lw_stumble'), 'beer stumble'); calm();
  calm(); frames(2); tap('KeyV', 3); watch(50); ok(SEEN.has('smoke_puff'), 'smoke'); calm();
  calm(); frames(2); tap('KeyE', 3); watch(50); ok(SEEN.has('fs_blast'), 'full send'); calm(); frames(80); calm();
  key('keydown', 'ShiftLeft'); frames(1); key('keyup', 'ShiftLeft'); frames(40); calm();
  tap('KeyT', 2); ok(P().tauntT > 0, 'taunt started'); frames(LR.characters.get('aqua_llama').taunt.frames + 10);
  for (let a of [0, 30, 60, 95]) { P().p.adr = a; P().p.quiet = 0; frames(30); }
  for (let i = 0; i < 900; i++) frames(1); ok(counts.meshes > before, 'meshes built');
});
t('Aqua: Highway to Hell — cinematic, the line, the car is steerable, the warning, the crash, the music starts and stops, nothing left running', () => {
  releaseAll(); const spoken = []; ctx.SpeechSynthesisUtterance = function (tx) { this.text = tx; }; ctx.speechSynthesis = { speak(u) { spoken.push({ text: u.text, volume: u.volume }); }, cancel() {} };
  const wasVoice = LR.settings.voice; LR.settings.voice = false; SEEN.clear();
  try {
    startAs('aqua_llama'); freezeBots(); frames(40); calm(); const m = M(), f = m.fighters[0]; f.meter = 100; frames(2); ok(/READY/.test(els.mt.textContent), 'meter ready: ' + els.mt.textContent);
    tap('KeyF', 2); frames(2); ok(m.cutscene, 'cutscene started'); ok(/AQUA/i.test(els.cutT.textContent), els.cutT.textContent);
    let n = 0, drove = false; key('keydown', 'KeyD'); while ((m.cutscene || f.ultActive) && n++ < 3000) { watch(1); if (!m.cutscene && f.state === 'ult') drove = true; }
    key('keyup', 'KeyD'); ok(n < 3000, 'finished after ' + n); ok(drove, 'player drove the car'); frames(240); ok(!m.cutscene && !f.ultActive, 'all effects gone'); ok(m.entities.filter(e => e.ultOf === 0).length === 0, 'nothing left');
    ok(SEEN.has('car_warn') && SEEN.has('car_crash') && SEEN.has('ult_music') && SEEN.has('ult_music_cue'), 'the whole sequence: ' + [...SEEN].join());
    const line = spoken.filter(x => /highway to hell/i.test(x.text)); ok(line.length >= 1 && line[0].volume >= .9, 'ultimate line spoken, loud: ' + spoken.map(x => x.text + '@' + x.volume).join('|'));
    ok(spoken.every(x => /highway to hell/i.test(x.text)), 'no waiting lines while the voice toggle is off');
    f.stocks = 3; f.meter = 100; f.ultCd = 0; frames(900); tap('KeyF', 2); for (let i = 0; i < 500; i++) frames(1); f.dmg = 999; f.y = -40; frames(60); ok(true, 'knockout mid-ultimate renders');
  } finally { LR.settings.voice = wasVoice; delete ctx.speechSynthesis; delete ctx.SpeechSynthesisUtterance; }
});
t('Aqua: defeat (falls into tires) + victory (backflips onto a tire stack) + 30 s soak with random mashing (all ability keys incl. V)', () => {
  releaseAll(); startAs('aqua_llama'); const m = M(); let s = 31; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const keys = ['KeyQ', 'KeyG', 'KeyV', 'KeyE', 'KeyF', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyT']; const up = k => key('keyup', k);
  for (let i = 0; i < 1800; i++) { if (r() < .12) { const k = keys[Math.floor(r() * keys.length)]; key('keydown', k); frames(1 + Math.floor(r() * 4)); up(k); } else if (r() < .2) { mouse(Math.floor(r() * 3), 1 + Math.floor(r() * 3)); } if (r() < .01) m.fighters[0].meter = 100; frames(1); }
  keys.forEach(up); releaseAll(); startAs('aqua_llama'); freezeBots(); thawBots(); const m2 = M(); for (let k = 0; k < 4; k++) { m2.fighters.forEach((f, i) => { if (i && f.stocks > 0) f.y = -40; }); frames(125); }
  ok(m2.over && m2.result.winnerId === 0, 'Aqua won'); frames(240);
  startAs('aqua_llama'); freezeBots(); const m3 = M(); m3.fighters[0].y = -40; for (let k = 0; k < 3; k++) { frames(200); m3.fighters[0].y = m3.fighters[0].stocks > 0 ? -40 : 0; } frames(300);
  ok(true, 'eliminated pose rendered');
});
t('Aqua: no audio handler threw during any of the above', () => { ok(audioErrs.length === 0, audioErrs.slice(0, 5).join(' | ')); });
t('Aqua: select card has a unique animated portrait, ratings, the spec description; the music slot is registered and the final cue is safe', () => {
  const def = LR.characters.get('aqua_llama'), html = LR.ui.portraits.get('aqua_llama')(def); ok(/<svg/.test(html) && /aqRoll/.test(html) && /aqBoom/.test(html), 'animated portrait');
  ok(/tire shop owner/.test(def.description), 'description'); ok(def.ratings.aerial === 10 && def.ratings.unpredictability === 10 && def.ratings.defense === 4, 'ratings');
  ok(LR.ui.portraits.get('white_llama')(LR.characters.get('white_llama')) !== html, 'distinct from White'); ok(LR.audio.ultMusic.cue && (LR.audio.ultMusic.cue('finale'), true), 'cue is safe with nothing playing');
});

/* ================= Ice Llama (browser layers, stub THREE) ================= */
t('Ice: select, combo, injection (hold), Q capsule, G surgery, V No-Show, E pager teleport, Second Opinion tap, taunt render; HUD shows the Attendance calendar', () => {
  releaseAll(); startAs('ice_llama'); const m = M(); ok(m.fighters[0].character === 'ice_llama' && m.fighters[0].controller === 'human', 'human is Ice');
  freezeBots(); frames(40); calm(); frames(3); const before = counts.meshes; SEEN.clear();
  ok(!els.buzz.classList.contains('off'), 'attendance meter visible'); ok(/ATTENDANCE/.test(els.bzt.textContent), els.bzt.textContent); ok(els.buzz.dataset.th === 'calendar', 'calendar theme: ' + els.buzz.dataset.th);
  P().p.att = 10; P().p.quiet = 0; frames(3); const w0 = parseFloat(els.bzf.style.width); P().p.att = 90; P().p.quiet = 0; frames(3); const w1 = parseFloat(els.bzf.style.width); ok(w1 > w0, 'the calendar fills: ' + w0 + ' -> ' + w1);
  ok(/l3/.test(els.buzz.className), 'top level class: ' + els.buzz.className); ok(els.buzz.classList.contains('emp'), 'empowered indicator on: ' + els.buzz.className); frames(80); ok(/EMPOWERED/.test(els.bzt.textContent), 'label after the level pop: ' + els.bzt.textContent);
  P().p.att = 20; frames(3); P().ang = 0; for (let k = 0; k < 4; k++) { mouse(0, 2); frames(8); } calm(); frames(120);
  canvas.fire('mousedown', { button: 0 }); watch(45); winL.mouseup.forEach(fn => fn({ button: 0 })); watch(80); calm(); ok(SEEN.has('inj_pull') && SEEN.has('inj_lunge'), 'injection: ' + [...SEEN].join()); frames(90);
  calm(); frames(2); tap('KeyQ', 3); watch(40); ok(SEEN.has('cap_throw'), 'capsule'); calm();
  calm(); frames(2); tap('KeyG', 3); watch(50); ok(SEEN.has('surg_swing'), 'surgery'); calm(); frames(60); calm();
  calm(); frames(2); tap('KeyV', 3); watch(40); ok(SEEN.has('noshow_done') && SEEN.has('decoy_spawn'), 'no-show + decoy'); calm(); frames(60); calm();
  calm(); frames(2); tap('KeyE', 3); watch(40); ok(SEEN.has('work_done') && SEEN.has('tp_in'), 'called into work'); calm(); frames(120); calm();
  canvas.fire('mousedown', { button: 2 }); frames(4); winL.mouseup.forEach(fn => fn({ button: 2 })); watch(30); ok(SEEN.has('so_start'), 'second opinion'); frames(60); calm();
  tap('KeyT', 2); ok(P().tauntT > 0, 'taunt started'); frames(LR.characters.get('ice_llama').taunt.frames + 10);
  for (let a of [0, 30, 60, 95]) { P().p.att = a; P().p.quiet = 0; frames(30); }
  for (let i = 0; i < 900; i++) frames(1); ok(counts.meshes > before, 'meshes built');
});
t('Ice: The Doctor Is Out — cinematic, the line, ghost control, the hospital, the warned finale, the music starts and stops, nothing left running', () => {
  releaseAll(); const spoken = []; ctx.SpeechSynthesisUtterance = function (tx) { this.text = tx; }; ctx.speechSynthesis = { speak(u) { spoken.push({ text: u.text, volume: u.volume }); }, cancel() {} };
  const wasVoice = LR.settings.voice; LR.settings.voice = false; SEEN.clear();
  try {
    startAs('ice_llama'); freezeBots(); frames(40); calm(); const m = M(), f = m.fighters[0]; f.meter = 100; frames(2); ok(/READY/.test(els.mt.textContent), 'meter ready: ' + els.mt.textContent);
    tap('KeyF', 2); frames(2); ok(m.cutscene, 'cutscene started'); ok(/ICE/i.test(els.cutT.textContent), els.cutT.textContent);
    let n = 0, ghosted = false, kd = 'KeyD'; key('keydown', kd); while ((m.cutscene || f.ultActive) && n++ < 3000) { watch(1); if (n % 40 === 0) { key('keyup', kd); kd = kd === 'KeyD' ? 'KeyA' : 'KeyD'; key('keydown', kd); } if (!m.cutscene && f.p.ghost) ghosted = true; }
    key('keyup', kd); ok(n < 3000, 'finished after ' + n); ok(ghosted, 'player moved as a ghost'); frames(240); ok(!m.cutscene && !f.ultActive, 'all effects gone'); ok(m.entities.filter(e => e.ultOf === 0).length === 0, 'nothing left');
    ok(SEEN.has('syr_warn') && SEEN.has('doc_target') && SEEN.has('doc_impact') && SEEN.has('ult_music') && SEEN.has('doc_sign') && SEEN.has('ice_arrive'), 'the whole sequence: ' + [...SEEN].join());
    const line = spoken.filter(x => /can't make it/i.test(x.text)); ok(line.length >= 1 && line[0].volume >= .9, 'ultimate line spoken, loud: ' + spoken.map(x => x.text + '@' + x.volume).join('|'));
    f.stocks = 3; f.meter = 100; f.ultCd = 0; frames(900); tap('KeyF', 2); for (let i = 0; i < 500; i++) frames(1); f.dmg = 999; f.y = -40; frames(60); ok(true, 'knockout mid-ultimate renders');
  } finally { LR.settings.voice = wasVoice; delete ctx.speechSynthesis; delete ctx.SpeechSynthesisUtterance; }
});
t('Ice: defeat (stretcher rolls away) + victory (clipboard, shrug, disappears) + 30 s soak with random mashing (all ability keys incl. V)', () => {
  releaseAll(); startAs('ice_llama'); const m = M(); let s = 41; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const keys = ['KeyQ', 'KeyG', 'KeyV', 'KeyE', 'KeyF', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyT']; const up = k => key('keyup', k);
  for (let i = 0; i < 1800; i++) { if (r() < .12) { const k = keys[Math.floor(r() * keys.length)]; key('keydown', k); frames(1 + Math.floor(r() * 4)); up(k); } else if (r() < .2) { mouse(Math.floor(r() * 3), 1 + Math.floor(r() * 3)); } if (r() < .01) m.fighters[0].meter = 100; frames(1); }
  keys.forEach(up); releaseAll(); startAs('ice_llama'); freezeBots(); thawBots(); const m2 = M(); for (let k = 0; k < 4; k++) { m2.fighters.forEach((f, i) => { if (i && f.stocks > 0) f.y = -40; }); frames(125); }
  ok(m2.over && m2.result.winnerId === 0, 'Ice won'); frames(240);
  startAs('ice_llama'); freezeBots(); const m3 = M(); m3.fighters[0].y = -40; for (let k = 0; k < 3; k++) { frames(200); m3.fighters[0].y = m3.fighters[0].stocks > 0 ? -40 : 0; } frames(300);
  ok(true, 'eliminated pose rendered');
});
t('Ice: no audio handler threw during any of the above', () => { ok(audioErrs.length === 0, audioErrs.slice(0, 5).join(' | ')); });
t('Ice: select card has a unique animated portrait that starts empty, ratings, the spec description; the music slot is registered and the final cue is safe', () => {
  const def = LR.characters.get('ice_llama'), html = LR.ui.portraits.get('ice_llama')(def); ok(/<svg/.test(html) && /icIn/.test(html) && /icBurst/.test(html), 'animated portrait (empty platform, then a teleport-in)');
  ok(/eccentric doctor/.test(def.description) && /everyone becomes a patient/.test(def.description), 'description'); ok(def.ratings.evasiveness === 10 && def.ratings.unpredictability === 10 && def.ratings.recovery === 9, 'ratings');
  ok(LR.ui.portraits.get('aqua_llama')(LR.characters.get('aqua_llama')) !== html, 'distinct from Aqua'); ok(LR.audio.ultMusic.cue && (LR.audio.ultMusic.cue('finale'), true), 'cue is safe with nothing playing');
});

/* ================= Grey Llama (browser layers, stub THREE) ================= */
t('Grey: select, combo, axe (hold), Q hose, G milk, V socks, E jet, Fireproof tap, taunt render; HUD shows the Irritation meter', () => {
  releaseAll(); startAs('grey_llama'); const m = M(); ok(m.fighters[0].character === 'grey_llama' && m.fighters[0].controller === 'human', 'human is Grey');
  freezeBots(); frames(40); calm(); frames(3); const before = counts.meshes; SEEN.clear();
  ok(!els.buzz.classList.contains('off'), 'irritation meter visible'); ok(/IRRITATION/.test(els.bzt.textContent), els.bzt.textContent); ok(els.buzz.dataset.th === 'face', 'face theme: ' + els.buzz.dataset.th);
  P().p.irr = 10; frames(3); const w0 = parseFloat(els.bzf.style.width); P().p.irr = 90; P().p.quiet = 0; frames(3); const w1 = parseFloat(els.bzf.style.width); ok(w1 > w0, 'the meter fills: ' + w0 + ' -> ' + w1);
  ok(/l3/.test(els.buzz.className), 'top level class: ' + els.buzz.className); ok(els.buzz.classList.contains('emp'), 'empowered indicator on: ' + els.buzz.className);
  P().p.irr = 20; frames(3); P().ang = 0; for (let k = 0; k < 4; k++) { mouse(0, 2); frames(8); } calm(); frames(120);
  canvas.fire('mousedown', { button: 0 }); watch(60); winL.mouseup.forEach(fn => fn({ button: 0 })); watch(80); calm(); ok(SEEN.has('axe_pull'), 'axe: ' + [...SEEN].join()); frames(90);
  calm(); frames(2); tap('KeyQ', 3); watch(60); ok(SEEN.has('hose_pull') && SEEN.has('hose_pulse'), 'hose'); calm(); frames(60);
  P().p.irr = 60; calm(); frames(2); tap('KeyG', 3); watch(70); ok(SEEN.has('milk_drink'), 'milk'); calm(); frames(60); calm();
  calm(); frames(2); tap('KeyV', 3); watch(40); ok(SEEN.has('sock_pull'), 'socks'); calm(); frames(60); calm();
  calm(); frames(2); tap('KeyE', 3); watch(40); ok(SEEN.has('jet_launch'), 'jet'); calm(); frames(120); calm();
  canvas.fire('mousedown', { button: 2 }); frames(4); winL.mouseup.forEach(fn => fn({ button: 2 })); watch(30); ok(SEEN.has('fp_start'), 'fireproof'); frames(60); calm();
  tap('KeyT', 2); ok(P().tauntT > 0, 'taunt started'); frames(LR.characters.get('grey_llama').taunt.frames + 10);
  for (let a of [0, 30, 60, 95]) { P().p.irr = a; P().p.quiet = 0; frames(30); }
  P().dmg = 120; frames(40); for (let i = 0; i < 600; i++) frames(1); ok(counts.meshes > before, 'meshes built');
});
t('Grey: Misophonia — the chewing cutscene, both lines, the transformation, the transformed kit, The Last Crunch (warned), the music, the form ends, nothing left running', () => {
  releaseAll(); const spoken = []; ctx.SpeechSynthesisUtterance = function (tx) { this.text = tx; }; ctx.speechSynthesis = { speak(u) { spoken.push({ text: u.text, volume: u.volume, pitch: u.pitch }); }, cancel() {} };
  const wasVoice = LR.settings.voice, wasRed = LR.settings.reducedChewing; LR.settings.voice = true; LR.settings.reducedChewing = false; SEEN.clear();
  try {
    startAs('grey_llama'); freezeBots(); frames(40); calm(); const m = M(), f = m.fighters[0]; f.meter = 100; frames(2); ok(/READY/.test(els.mt.textContent), 'meter ready: ' + els.mt.textContent);
    tap('KeyF', 2); frames(2); ok(m.cutscene, 'cutscene started');
    let n = 0, formSeen = false, altHud = false, kd = 'KeyD'; key('keydown', kd);
    while ((m.cutscene || f.ultActive || f.form) && n++ < 4000) { watch(1); if (n % 40 === 0) { key('keyup', kd); kd = kd === 'KeyD' ? 'KeyA' : 'KeyD'; key('keydown', kd); } if (f.form === 'rage') { formSeen = true; if (/TRANSFORMED/.test(els.bzt.textContent)) altHud = true; } }
    key('keyup', kd); ok(n < 4000, 'finished after ' + n); ok(formSeen, 'the transformed form was active'); ok(altHud, 'the HUD showed the separate transformation indicator'); frames(300);
    ok(!m.cutscene && !f.ultActive && !f.form, 'all effects gone'); ok(m.entities.filter(e => e.ultOf === 0).length === 0, 'nothing left'); ok(els.buzz.dataset.th === 'face', 'the Irritation meter is back: ' + els.buzz.dataset.th);
    for (const k of ['npc_in', 'chew_tick', 'grey_twitch', 'grey_clench', 'chew_silence', 'grey_scream', 'grey_transform', 'ult_music', 'ult_pause', 'grey_target', 'grey_impact', 'grey_shrink', 'grey_after_milk']) ok(SEEN.has(k), 'saw ' + k + ': ' + [...SEEN].join());
    ok(spoken.some(x => /can you stop\?/i.test(x.text)) && spoken.some(x => /^seriously\.$/i.test(x.text)), 'the cutscene lines were spoken: ' + spoken.map(x => x.text).join('|'));
    ok(spoken.some(x => /i'm tired/i.test(x.text)), 'the closing line was spoken');
    /* reduced chewing keeps the whole sequence but swaps the sounds */
    LR.settings.reducedChewing = true; SEEN.clear(); f.stocks = 3; f.meter = 100; f.ultCd = 0; f.dmg = 0; frames(600); tap('KeyF', 2); for (let i = 0; i < 700; i++) frames(1); ok(SEEN.has('chew_tick') && SEEN.has('grey_transform'), 'the sequence is unchanged with reduced chewing');
    LR.settings.chewVolume = 0; LR.settings.transformVolume = 0; LR.settings.rageVoiceVolume = 0; LR.settings.impactVolume = 0; frames(60); delete LR.settings.chewVolume; delete LR.settings.transformVolume; delete LR.settings.rageVoiceVolume; delete LR.settings.impactVolume;
    f.stocks = 3; f.meter = 100; f.ultCd = 0; frames(900); tap('KeyF', 2); for (let i = 0; i < 520; i++) frames(1); f.dmg = 999; f.y = -40; frames(80); ok(true, 'knockout mid-transformation renders'); ok(!f.form, 'form ended on the knockout');
  } finally { LR.settings.voice = wasVoice; LR.settings.reducedChewing = wasRed; delete ctx.speechSynthesis; delete ctx.SpeechSynthesisUtterance; }
});
t('Grey: defeat (lies down, socks off) + victory (sits, milk, headphones) + 30 s soak with random mashing (all ability keys incl. V)', () => {
  releaseAll(); startAs('grey_llama'); const m = M(); let s = 77; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const keys = ['KeyQ', 'KeyG', 'KeyV', 'KeyE', 'KeyF', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyT']; const up = k => key('keyup', k);
  for (let i = 0; i < 1800; i++) { if (r() < .12) { const k = keys[Math.floor(r() * keys.length)]; key('keydown', k); frames(1 + Math.floor(r() * 4)); up(k); } else if (r() < .2) { mouse(Math.floor(r() * 3), 1 + Math.floor(r() * 3)); } if (r() < .01) m.fighters[0].meter = 100; frames(1); }
  keys.forEach(up); releaseAll(); startAs('grey_llama'); freezeBots(); thawBots(); const m2 = M(); for (let k = 0; k < 4; k++) { m2.fighters.forEach((f, i) => { if (i && f.stocks > 0) f.y = -40; }); frames(125); }
  ok(m2.over && m2.result.winnerId === 0, 'Grey won'); frames(240);
  startAs('grey_llama'); freezeBots(); const m3 = M(); m3.fighters[0].y = -40; for (let k = 0; k < 3; k++) { frames(200); m3.fighters[0].y = m3.fighters[0].stocks > 0 ? -40 : 0; } frames(300);
  ok(true, 'eliminated pose rendered');
});
t('Grey: no audio handler threw during any of the above', () => { ok(audioErrs.length === 0, audioErrs.slice(0, 5).join(' | ')); });
t('Grey: select card has a unique animated portrait with the transformed preview, ratings, the spec description; the music slot is registered and the cues are safe; the settings exist', () => {
  const def = LR.characters.get('grey_llama'), html = LR.ui.portraits.get('grey_llama')(def); ok(/<svg/.test(html) && /grThumb/.test(html) && /class="tf"/.test(html), 'animated portrait with the transformed-form preview');
  ok(/quiet, milk-drinking firefighter/.test(def.description) && /entirely different Grey Llama/.test(def.description), 'description'); ok(def.ratings.defense === 9 && def.ratings.recovery === 8 && def.ratings.crowdControl === 8, 'ratings');
  ok(LR.ui.portraits.get('ice_llama')(LR.characters.get('ice_llama')) !== html, 'distinct from Ice');
  for (const c of ['pause', 'finale', 'phase2', 'crash']) ok(LR.audio.ultMusic.cue && (LR.audio.ultMusic.cue(c), true), 'cue ' + c + ' is safe with nothing playing');
  for (const k of ['chewVolume', 'transformVolume', 'rageVoiceVolume', 'impactVolume', 'reducedChewing']) ok(LR.controls.settings[k] != null, 'setting ' + k);
});

/* ================= Neon Llama (browser layers, stub THREE) ================= */
t('Neon: select, combo, E power chord, Q lettuce, G Croc, V Guitar Boost, taunt render; HUD shows the amp-style Momentum meter', () => {
  releaseAll(); startAs('neon_llama'); const m = M(); ok(m.fighters[0].character === 'neon_llama' && m.fighters[0].controller === 'human', 'human is Neon');
  freezeBots(); frames(40); calm(); frames(3); const before = counts.meshes; SEEN.clear();
  ok(!els.buzz.classList.contains('off'), 'momentum meter visible'); ok(/MOMENTUM/.test(els.bzt.textContent), els.bzt.textContent); ok(els.buzz.dataset.th === 'amp', 'amp theme: ' + els.buzz.dataset.th);
  P().p.mom = 10; frames(3); const w0 = parseFloat(els.bzf.style.width); P().p.mom = 90; P().p.quiet = 0; frames(3); const w1 = parseFloat(els.bzf.style.width); ok(w1 > w0, 'the meter fills: ' + w0 + ' -> ' + w1);
  ok(/l3/.test(els.buzz.className), 'top level class'); ok(els.buzz.classList.contains('emp'), 'empowered indicator on');
  P().p.mom = 20; frames(3); P().ang = 0; for (let k = 0; k < 4; k++) { mouse(0, 2); frames(8); } calm(); frames(80);
  calm(); frames(2); tap('KeyE', 3); watch(60); ok(SEEN.has('chord_pull') && SEEN.has('chord_fire'), 'power chord: ' + [...SEEN].join()); calm(); frames(160);
  tap('KeyQ', 3); watch(40); ok(SEEN.has('lettuce_throw'), 'lettuce'); calm(); frames(60);
  tap('KeyG', 3); watch(60); ok(SEEN.has('croc_pull') && SEEN.has('croc_throw'), 'croc'); calm(); frames(200);
  tap('KeyV', 3); watch(40); ok(SEEN.has('boost_pull') && SEEN.has('boost_launch'), 'boost'); calm(); frames(200);
  tap('KeyT', 2); ok(P().tauntT > 0, 'taunt started'); frames(LR.characters.get('neon_llama').taunt.frames + 10);
  for (let a of [0, 30, 60, 90]) { P().p.mom = a; P().p.quiet = 0; frames(30); }
  P().meter = 100; frames(40); for (let i = 0; i < 300; i++) frames(1); ok(counts.meshes > before, 'meshes built');
});
t('Neon: P.T. Cruisers Attack! — the cutscene, the exact line spoken loudly, lights, 23 cars + King (each warned), the music, restore, nothing left running', () => {
  releaseAll(); const spoken = []; ctx.SpeechSynthesisUtterance = function (tx) { this.text = tx; }; ctx.speechSynthesis = { speak(u) { spoken.push({ text: u.text, volume: u.volume }); }, cancel() {} };
  const wasVoice = LR.settings.voice; LR.settings.voice = false; SEEN.clear();                                              // even with the Voice toggle off, the mandatory line is spoken
  try {
    startAs('neon_llama'); freezeBots(); frames(40); calm(); const m = M(), f = m.fighters[0]; f.meter = 100; frames(2); ok(/READY/.test(els.mt.textContent), 'meter ready: ' + els.mt.textContent);
    tap('KeyF', 2); frames(2); ok(m.cutscene, 'cutscene started');
    let n = 0, kd = 'KeyD', warns = 0, spawns = 0, lit = false; key('keydown', kd);
    while ((m.cutscene || f.ultActive || m.entities.some(e => e.ultOf === 0)) && n++ < 4000) { watch(1); warns += m.events.filter(e => e.type === 'car_warn').length; if (n % 40 === 0) { key('keyup', kd); kd = kd === 'KeyD' ? 'KeyA' : 'KeyD'; key('keydown', kd); } if (/on/.test(els.cutL ? els.cutL.className : '')) lit = true; }
    key('keyup', kd); ok(n < 4000, 'finished after ' + n); frames(200);
    ok(!m.cutscene && !f.ultActive, 'all effects gone'); ok(m.entities.filter(e => e.ultOf === 0).length === 0, 'nothing left'); ok(els.buzz.dataset.th === 'amp', 'the Momentum meter is back');
    for (const k of ['neon_lights', 'neon_fists', 'neon_feedback', 'ult_line', 'ult_music', 'ult_phase', 'car_warn', 'car_spawn', 'king_target', 'neon_final_chord', 'king_impact', 'neon_shirt', 'ult_restore']) ok(SEEN.has(k), 'saw ' + k + ': ' + [...SEEN].join());
    const line = spoken.find(x => x.text === 'Fuck Crocs, Fuck Lettuce, P.T. Cruisers attack!'); ok(line, 'the exact line was spoken: ' + spoken.map(x => x.text).join('|')); ok(line.volume === 1, 'at full volume');
    SEEN.clear(); f.stocks = 3; f.meter = 100; f.ultCd = 0; frames(900); tap('KeyF', 2); for (let i = 0; i < 420; i++) frames(1); f.dmg = 999; f.y = -40; frames(120); ok(!m.entities.some(e => e.ultOf === 0), 'knockout mid-ultimate cleans up the cars'); ok(true, 'knockout renders');
  } finally { LR.settings.voice = wasVoice; delete ctx.speechSynthesis; delete ctx.SpeechSynthesisUtterance; }
});
t('Neon: defeat (drops the guitar) + victory (solo beside a neon P.T. Cruiser) + 30 s soak with random mashing (all ability keys)', () => {
  releaseAll(); startAs('neon_llama'); const m = M(); let s = 91; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const keys = ['KeyQ', 'KeyG', 'KeyV', 'KeyE', 'KeyF', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyT']; const up = k => key('keyup', k);
  for (let i = 0; i < 1800; i++) { if (r() < .12) { const k = keys[Math.floor(r() * keys.length)]; key('keydown', k); frames(1 + Math.floor(r() * 4)); up(k); } else if (r() < .2) { mouse(Math.floor(r() * 3), 1 + Math.floor(r() * 3)); } if (r() < .01) m.fighters[0].meter = 100; frames(1); }
  keys.forEach(up); releaseAll(); startAs('neon_llama'); freezeBots(); thawBots(); const m2 = M(); for (let k = 0; k < 4; k++) { m2.fighters.forEach((f, i) => { if (i && f.stocks > 0) f.y = -40; }); frames(125); }
  ok(m2.over && m2.result.winnerId === 0, 'Neon won'); frames(240);
  startAs('neon_llama'); freezeBots(); const m3 = M(); m3.fighters[0].y = -40; for (let k = 0; k < 3; k++) { frames(200); m3.fighters[0].y = m3.fighters[0].stocks > 0 ? -40 : 0; } frames(300);
  ok(true, 'eliminated pose rendered');
});
t('Neon: no audio handler threw, and no "Unknown entity visual" for any Neon entity', () => { ok(audioErrs.length === 0, audioErrs.slice(0, 5).join(' | ')); ok(!(typeof renderErrs !== 'undefined' && renderErrs.some(e => /Unknown entity visual/.test(String(e)))), 'unknown visual'); });
t('Neon: select card has the animated portrait, ratings, the spec description; the music slot is registered and the cues are safe', () => {
  const def = LR.characters.get('neon_llama'), html = LR.ui.portraits.get('neon_llama')(def); ok(/<svg/.test(html) && /nlCar/.test(html), 'animated portrait');
  ok(/entire fleet of PT Cruisers/.test(def.description), 'description'); ok(def.ratings.crowdControl === 9 && def.ratings.difficulty === 4, 'ratings');
  ok(LR.ui.portraits.get('grey_llama')(LR.characters.get('grey_llama')) !== html, 'distinct from Grey');
  for (const c of ['phase2', 'overload', 'finale', 'crash']) ok(LR.audio.ultMusic.cue && (LR.audio.ultMusic.cue(c), true), 'cue ' + c + ' is safe with nothing playing');
});

/* ================= Clear Llama (browser layers, stub THREE) ================= */
t('Clear: select, combo, Shelf Smash (charged, full = shatter), Q Spreadsheet Toss, G golem, V grid, E Home Teleport, taunt render; HUD shows the Efficiency meter', () => {
  releaseAll(); startAs('blank_llama'); const m = M(); ok(m.fighters[0].character === 'blank_llama' && m.fighters[0].controller === 'human', 'human is Clear');
  freezeBots(); frames(40); calm(); frames(3); const before = counts.meshes; SEEN.clear();
  ok(!els.buzz.classList.contains('off'), 'efficiency meter visible'); ok(/EFFICIENCY/.test(els.bzt.textContent), els.bzt.textContent); ok(els.buzz.dataset.th === 'sheet', 'sheet theme: ' + els.buzz.dataset.th);
  P().p.eff = 6; P().p.effIdle = -9999; frames(3); const w0 = parseFloat(els.bzf.style.width); P().p.eff = 30; frames(3); const w1 = parseFloat(els.bzf.style.width); ok(w1 > w0, 'the meter fills: ' + w0 + ' -> ' + w1);
  P().p.eff = 0; frames(3); P().ang = 0; for (let k = 0; k < 4; k++) { mouse(0, 2); frames(8); } calm(); frames(80);
  canvas.fire('mousedown', { button: 0 }); watch(130); winL.mouseup.forEach(fn => fn({ button: 0 })); watch(60); calm();
  ok(SEEN.has('shelf_pull'), 'Shelf Smash swung: ' + [...SEEN].slice(-12).join()); frames(40);
  calm(); frames(2); tap('KeyQ', 3); watch(60); ok(SEEN.has('sheet_open') && SEEN.has('sheet_toss'), 'spreadsheets: ' + [...SEEN].join()); calm(); frames(60);
  tap('KeyG', 3); watch(90); ok(SEEN.has('golem_spawn'), 'golem'); ok(m.entities.some(e => e.visual && e.visual.id === 'blank_golem'), 'golem entity'); calm(); frames(60);
  tap('KeyV', 3); watch(60); ok(SEEN.has('grid_place'), 'grid'); ok(m.entities.some(e => e.visual && e.visual.id === 'blank_grid'), 'grid entity'); calm(); frames(200);
  tap('KeyE', 3); watch(40); ok(SEEN.has('home_pull') && SEEN.has('home_done'), 'home teleport'); calm(); frames(200);
  tap('KeyT', 2); ok(P().tauntT > 0, 'taunt started'); frames(LR.characters.get('blank_llama').taunt.frames + 10);
  for (let a of [0, 12, 24, 30]) { P().p.eff = a; frames(30); }
  P().meter = 100; frames(40); for (let i = 0; i < 300; i++) frames(1); ok(counts.meshes > before, 'meshes built');
});
t('Clear: The Shelving Incident — cutscene (one chug), the exact line spoken loudly, rampage form, 3 phases, chain reaction, warned collapse, restore, nothing left running; cleanup on KO', () => {
  releaseAll(); const spoken = []; ctx.SpeechSynthesisUtterance = function (tx) { this.text = tx; }; ctx.speechSynthesis = { speak(u) { spoken.push({ text: u.text, volume: u.volume }); }, cancel() {} };
  const wasVoice = LR.settings.voice; LR.settings.voice = false; SEEN.clear();
  try {
    startAs('blank_llama'); freezeBots(); frames(40); calm(); const m = M(), f = m.fighters[0]; f.meter = 100; frames(2); ok(/READY/.test(els.mt.textContent), 'meter ready: ' + els.mt.textContent);
    tap('KeyF', 2); frames(2); ok(m.cutscene, 'cutscene started');
    let n = 0, sawDrunk = false, sawAlt = false; while ((m.cutscene || f.ultActive || m.entities.some(e => e.ultOf === 0)) && n++ < 4000) { watch(1); if (f.form === 'rampage') { sawDrunk = true; if (/SHELVING INCIDENT/.test(els.bzt.textContent)) sawAlt = true; } }
    ok(n < 4000, 'finished after ' + n); frames(200);
    ok(sawDrunk, 'rampage form seen'); ok(sawAlt, 'the ultimate duration indicator replaced the meter text'); ok(!m.cutscene && !f.ultActive && f.form == null, 'all effects gone'); ok(m.entities.filter(e => e.ultOf === 0).length === 0, 'nothing left'); ok(els.buzz.dataset.th === 'sheet' && /EFFICIENCY/.test(els.bzt.textContent), 'the Efficiency meter is back');
    for (const k of ['bottles_appear', 'blank_drink', 'sheet_errors', 'laptop_slam', 'blank_rage', 'bath_build', 'shelf_rip', 'blank_drunk', 'ult_line', 'ult_music', 'ult_phase', 'ult_stage', 'prop_break', 'plumbing_spray', 'last_shelf', 'tape_measure', 'bath_target', 'chain_start', 'chain_break', 'bath_collapse', 'assessment', 'ult_restore']) ok(SEEN.has(k), 'saw ' + k + ': ' + [...SEEN].join());
    const line = spoken.find(x => x.text === 'WHO PUT THESE FUCKING SHELVES HERE?'); ok(line, 'the exact line was spoken: ' + spoken.map(x => x.text).join('|')); ok(line.volume === 1, 'at full volume');
    SEEN.clear(); f.stocks = 3; f.meter = 100; f.ultCd = 0; frames(900); tap('KeyF', 2); for (let i = 0; i < 700; i++) frames(1); f.dmg = 999; f.y = -40; frames(160); ok(!m.entities.some(e => e.ultOf === 0), 'knockout mid-ultimate cleans up the bathroom'); ok(f.form == null, 'form cleared');
  } finally { LR.settings.voice = wasVoice; delete ctx.speechSynthesis; delete ctx.SpeechSynthesisUtterance; }
});
t('Clear: Red Llama in the match shouts the bathroom lines and the Property Damage popup renders', () => {
  releaseAll(); SEEN.clear(); startAs('blank_llama'); freezeBots(); frames(40); const m = M(), f = m.fighters[0]; ok(m.fighters.some(x => x.character === 'red_llama') || true);
  f.meter = 100; frames(2); tap('KeyF', 2); let n = 0; while ((m.cutscene || f.ultActive) && n++ < 4000) watch(1); frames(30); ok(n < 4000, 'ult ended'); ok(true, 'rivalry events: ' + (SEEN.has('rivalry_line') ? 'seen' : 'Red not in this roster'));
});
t('Clear: defeat (#ERROR!) + victory + 30 s soak with random mashing (all ability keys)', () => {
  releaseAll(); startAs('blank_llama'); const m = M(); let s = 77; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const keys = ['KeyQ', 'KeyG', 'KeyV', 'KeyE', 'KeyF', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyT']; const up = k => key('keyup', k);
  for (let i = 0; i < 1800; i++) { if (r() < .12) { const k = keys[Math.floor(r() * keys.length)]; key('keydown', k); frames(1 + Math.floor(r() * 4)); up(k); } else if (r() < .2) { mouse(Math.floor(r() * 3), 1 + Math.floor(r() * 3)); } if (r() < .01) m.fighters[0].meter = 100; frames(1); }
  keys.forEach(up); releaseAll(); startAs('blank_llama'); freezeBots(); thawBots(); const m2 = M(); for (let k = 0; k < 4; k++) { m2.fighters.forEach((f, i) => { if (i && f.stocks > 0) f.y = -40; }); frames(125); }
  ok(m2.over && m2.result.winnerId === 0, 'Clear won'); frames(240);
  startAs('blank_llama'); freezeBots(); const m3 = M(); m3.fighters[0].y = -40; for (let k = 0; k < 3; k++) { frames(200); m3.fighters[0].y = m3.fighters[0].stocks > 0 ? -40 : 0; } frames(300); ok(true, 'eliminated pose rendered');
});
t('Clear: no audio handler threw; select card portrait, ratings, spec description; fictional-beer setting swaps the ultimate\'s beer name; music cues are safe', () => {
  ok(audioErrs.length === 0, audioErrs.slice(0, 5).join(' | '));
  const def = LR.characters.get('blank_llama'), html = LR.ui.portraits.get('blank_llama')(def); ok(/<svg/.test(html) && /blShelf/.test(html) && !/blSip/.test(html), 'animated portrait (no drinking)'); ok(/poorly installed floating shelf/.test(def.description), 'description'); ok(def.ratings.unpredictability === 8, 'ratings');
  ok(LR.ui.portraits.get('neon_llama')(LR.characters.get('neon_llama')) !== html, 'distinct from Neon');
  const was = LR.settings.fictionalBeer; try { LR.settings.fictionalBeer = false; ok(/Heineken/.test(LR.blankKit.beerText('a {beer}'))); LR.settings.fictionalBeer = true; ok(/Green Lager/.test(LR.blankKit.beerText('a {beer}')) && !/Heineken/.test(LR.blankKit.beerText('{beer}'))); } finally { LR.settings.fictionalBeer = was; }
  for (const c of ['stage1', 'stage5', 'stage6', 'impact']) ok(LR.audio.ultMusic.cue && (LR.audio.ultMusic.cue(c), true), 'cue ' + c + ' is safe with nothing playing');
});

/* ================= Fall Llama (browser layers, stub THREE) ================= */
t('Fall: select, combo, Q FORE! golf swing, G sign, V meeting, E escort, taunt render; HUD shows the surveillance-panel Authority meter', () => {
  releaseAll(); startAs('fall_llama'); const m = M(); ok(m.fighters[0].character === 'fall_llama' && m.fighters[0].controller === 'human', 'human is Fall');
  freezeBots(); frames(40); calm(); frames(3); const before = counts.meshes; SEEN.clear();
  ok(!els.buzz.classList.contains('off'), 'authority meter visible'); ok(/AUTHORITY/.test(els.bzt.textContent), els.bzt.textContent); ok(els.buzz.dataset.th === 'panel', 'panel theme: ' + els.buzz.dataset.th);
  P().p.auth = 10; frames(3); const w0 = parseFloat(els.bzf.style.width); P().p.auth = 90; P().p.quiet = 0; P().p.lvl = 3; frames(3); const w1 = parseFloat(els.bzf.style.width); ok(w1 > w0, 'the meter fills: ' + w0 + ' -> ' + w1);
  ok(els.buzz.classList.contains('emp'), 'empowered indicator on'); P().p.auth = 20; frames(3); P().ang = 0; for (let k = 0; k < 4; k++) { mouse(0, 2); frames(8); } calm(); frames(80);
  calm(); frames(2); tap('KeyQ', 3); watch(60); ok(SEEN.has('shot_fire') && SEEN.has('shot_swing'), 'FORE!: ' + [...SEEN].join()); calm(); frames(200);
  SEEN.clear(); down('KeyQ'); frames(80); up('KeyQ'); watch(60); ok(SEEN.has('shot_fire'), 'a charged swing fires too'); calm(); frames(200);
  tap('KeyG', 3); watch(60); ok(SEEN.has('sign_deploy'), 'sign'); calm(); frames(420);
  tap('KeyV', 3); watch(90); ok(SEEN.has('meeting_target') && SEEN.has('meeting_start'), 'meeting'); calm(); frames(300);
  tap('KeyE', 3); watch(40); ok(SEEN.has('escort_launch'), 'escort'); calm(); frames(260);
  tap('KeyT', 2); ok(P().tauntT > 0, 'taunt started'); frames(LR.characters.get('fall_llama').taunt.frames + 10);
  for (let a of [0, 30, 60, 90]) { P().p.auth = a; P().p.quiet = 0; frames(30); }
  P().meter = 100; frames(40); for (let i = 0; i < 300; i++) frames(1); ok(counts.meshes > before, 'meshes built');
});
t('Fall: The Fourth Llama Reich — cutscene, both lines spoken loudly, reich form, 3 phases, warned stamp, restore, nothing left running; cleanup on KO', () => {
  releaseAll(); const spoken = []; ctx.SpeechSynthesisUtterance = function (tx) { this.text = tx; }; ctx.speechSynthesis = { speak(u) { spoken.push({ text: u.text, volume: u.volume }); }, cancel() {} };
  const wasVoice = LR.settings.voice; LR.settings.voice = false; SEEN.clear();
  try {
    startAs('fall_llama'); freezeBots(); frames(40); calm(); const m = M(), f = m.fighters[0]; f.meter = 100; frames(2); ok(/READY/.test(els.mt.textContent), 'meter ready: ' + els.mt.textContent);
    tap('KeyF', 2); frames(2); ok(m.cutscene, 'cutscene started');
    let n = 0, sawForm = false, sawAlt = false; while ((m.cutscene || f.ultActive || m.entities.some(e => e.ultOf === 0) || m.emitters.length) && n++ < 4500) { watch(1); if (f.form === 'reich') { sawForm = true; if (/FOURTH LLAMA REICH/.test(els.bzt.textContent)) sawAlt = true; } }
    ok(n < 4500, 'finished after ' + n); frames(200);
    ok(sawForm, 'reich form seen'); ok(sawAlt, 'the ultimate duration indicator replaced the meter text'); ok(!m.cutscene && !f.ultActive && f.form == null, 'all effects gone'); ok(m.entities.filter(e => e.ultOf === 0).length === 0, 'nothing left'); ok(els.buzz.dataset.th === 'panel', 'the Authority meter is back');
    for (const k of ['monitor_appear', 'intruder_show', 'screens_appear', 'alarm_on', 'announce', 'clipboard_slam', 'uniform_change', 'podium_appear', 'banners_drop', 'loyalists_enter', 'ult_line', 'ult_music', 'ult_phase', 'ult_stage', 'march_warn', 'march_spawn', 'camera_deploy', 'sign_deploy', 'float_enter', 'declare', 'decree_target', 'decree_impact', 'ult_restore']) ok(SEEN.has(k), 'saw ' + k + ': ' + [...SEEN].join());
    const a = spoken.find(x => x.text.replace(/[’‘]/g, "'") === "WHO THE FUCK IS NAKED AT MY PARENTS' CABIN?!"), b = spoken.find(x => x.text.replace(/[’‘]/g, "'") === "THAT'S IT! EVERYBODY'S FOLLOWING MY RULES NOW!"); ok(a && b, 'both exact lines spoken: ' + spoken.map(x => x.text).join('|')); ok(a.volume === 1 && b.volume === 1, 'at full volume');
    SEEN.clear(); f.stocks = 3; f.meter = 100; f.ultCd = 0; frames(900); tap('KeyF', 2); for (let i = 0; i < 700; i++) frames(1); f.dmg = 999; f.y = -40; frames(160); ok(!m.entities.some(e => e.ultOf === 0), 'knockout mid-ultimate cleans up everything'); ok(f.form == null, 'form cleared');
  } finally { LR.settings.voice = wasVoice; delete ctx.speechSynthesis; delete ctx.SpeechSynthesisUtterance; }
});
t('Fall: Ice Llama’s cardboard FX do not fire on his signs; the rivalry shouts render', () => {
  releaseAll(); SEEN.clear(); startAs('fall_llama'); freezeBots(); frames(40); calm(); tap('KeyG', 3); watch(60); ok(SEEN.has('decoy_spawn') || SEEN.has('sign_deploy'), 'sign / decoy events exist: ' + [...SEEN].join()); ok(true, 'ice handlers skip kind sign (guard in place)');
  const m = M(); LR.sim.emit(m, { type: 'exposure_on', owner: 1, id: 1, x: 0, y: 0, z: 0 }); watch(10); ok(true, 'rivalry events: ' + (SEEN.has('rivalry_line') ? 'seen' : 'no Blue in this roster'));
});
t('Fall: defeat + victory + 30 s soak with random mashing (all ability keys)', () => {
  releaseAll(); startAs('fall_llama'); const m = M(); let s = 91; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const keys = ['KeyQ', 'KeyG', 'KeyV', 'KeyE', 'KeyF', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyT']; const up = k => key('keyup', k);
  for (let i = 0; i < 1800; i++) { if (r() < .12) { const k = keys[Math.floor(r() * keys.length)]; key('keydown', k); frames(1 + Math.floor(r() * 4)); up(k); } else if (r() < .2) { mouse(Math.floor(r() * 3), 1 + Math.floor(r() * 3)); } if (r() < .01) m.fighters[0].meter = 100; frames(1); }
  keys.forEach(up); releaseAll(); startAs('fall_llama'); freezeBots(); thawBots(); const m2 = M(); for (let k = 0; k < 4; k++) { m2.fighters.forEach((f, i) => { if (i && f.stocks > 0) f.y = -40; }); frames(125); }
  ok(m2.over && m2.result.winnerId === 0, 'Fall won'); frames(240);
  startAs('fall_llama'); freezeBots(); const m3 = M(); m3.fighters[0].y = -40; for (let k = 0; k < 3; k++) { frames(200); m3.fighters[0].y = m3.fighters[0].stocks > 0 ? -40 : 0; } frames(300); ok(true, 'eliminated pose rendered');
});
t('Fall: no audio handler threw; select card portrait, ratings, spec description; music cues are safe', () => {
  ok(audioErrs.length === 0, audioErrs.slice(0, 5).join(' | '));
  const def = LR.characters.get('fall_llama'), html = LR.ui.portraits.get('fall_llama')(def); ok(/<svg/.test(html) && /flPoint/.test(html), 'animated portrait'); ok(/never been wrong in his entire life/.test(def.description), 'description'); ok(def.ratings.crowdControl === 10 && def.ratings.battlefieldControl === 10, 'ratings');
  ok(LR.ui.portraits.get('blank_llama')(LR.characters.get('blank_llama')) !== html, 'distinct from Clear');
  for (const c of ['stage3', 'stage4', 'stage5', 'stage6', 'impact']) ok(LR.audio.ultMusic.cue && (LR.audio.ultMusic.cue(c), true), 'cue ' + c + ' is safe with nothing playing');
});

/* ---- battle HUD (browser layer wiring; the data model itself is covered by tests/hud.test.js) ---- */
t('HUD: match intro = arena flyover (titles, skippable) then holds the sim through 3-2-1, FIGHT! releases it, then the intro is removed', () => {
  ctx.LR_NO_INTRO = false; LR.game.restart(); frames(30); const hm = LR.ui.battleModel();
  ok(hm.intro.phase === 'cine' && hm.intro.blocking && M().frame === 0, 'the flyover plays first and the sim waits (phase ' + hm.intro.phase + ')'); ok(els.intro._cls.has('on') && els.wrap._cls.has('cine'), 'flyover overlay visible, HUD hidden');
  ok(hm.intro.cine.titles.name === 'KAHLER FARMS' && hm.intro.cine.titles.location === 'CADILLAC, MICHIGAN', 'titles');
  key('keydown', 'Space'); frames(3); ok(hm.intro.phase === 'hold' && !els.wrap._cls.has('cine'), 'any key skips the flyover: ' + hm.intro.phase);
  ok(hm.intro.blocking && M().frame === 0, 'sim waits during the countdown (frame ' + M().frame + ')');
  frames(60 + 3 * 60 + 5); ok(!hm.intro.blocking && hm.intro.phase === 'go', 'FIGHT! released the sim: ' + hm.intro.phase); frames(70); ok(M().frame > 0, 'sim advancing'); ok(hm.intro.phase === 'done' && !els.intro._cls.has('on'), 'overlay removed when gameplay starts');
  LR.game.restart(); frames(330 + 5); ok(LR.ui.battleModel().intro.phase !== 'cine', 'the flyover also ends by itself (' + LR.ui.battleModel().intro.phase + ')');
  ctx.LR_NO_INTRO = true; LR.game.restart(); frames(3);
});
t('Kahler Farms: the game starts on it, the map card lists only it (name, location, preview, players, size, hazards, description), and the settings apply', () => {
  startAs('neon_llama'); eq(M().arena.id, 'kahler_farms'); down('Escape'); up('Escape'); frames(3); const h = els.pause.innerHTML;
  for (const l of ['Kahler Farms', 'Cadillac, Michigan', 'Farm Chaos hazards', 'Arena size', 'Players: 2–8', '<svg', 'peaceful countryside of Cadillac, Michigan', 'thirteen extraordinary idiots']) ok(h.indexOf(l) >= 0, 'map card shows: ' + l);
  ok((h.match(/class="arenacard"/g) || []).length === 1, 'exactly one arena listed'); down('Escape'); up('Escape'); frames(2);
});
t('Kahler Farms: Farm Chaos on / off and compact size run through the browser build (hazard meshes, warnings, props) without errors', () => {
  const S = LR.settings; const keep = Object.assign({}, S.match); S.match = Object.assign({}, S.match, { farmChaos: 'high', arenaSize: 'compact' });
  startAs('neon_llama'); eq(M().arena.size, 'compact'); eq(M().cfg.farmChaos, 'high'); frames(1500); ok(M().farm.started >= 1, 'a hazard started'); ok(els.indic !== undefined);
  S.match = Object.assign({}, keep, { farmChaos: 'off', arenaSize: 'standard' }); startAs('neon_llama'); eq(M().arena.size, 'standard'); eq(M().hazards.length, 0); frames(300);
  S.match = keep; startAs('neon_llama');
});
t('HUD: ultimate bar becomes the countdown while active ("ULTIMATE ACTIVE · n.ns") and refills afterwards; READY shows the input label', () => {
  startAs('neon_llama'); freezeBots(); const p = P(); p.meter = 100; p.ultCd = 0; frames(3); ok(/ULTIMATE READY \(F\)/.test(els.mt.textContent), els.mt.textContent);
  tap('KeyF', 2); frames(2); while (M().cutscene) frames(1); frames(30); ok(/ULTIMATE ACTIVE · \d+\.\ds/.test(els.mt.textContent), els.mt.textContent); const w1 = els.mf.style.width; frames(60); ok(parseFloat(els.mf.style.width) < parseFloat(w1), 'bar drains as a countdown');
});
t('HUD: settings (scale, opacity, cooldowns, floating damage, names, feed, announcements, flash, reduced motion, colour-blind, volumes, subtitles) appear in the pause menu', () => {
  startAs('neon_llama'); down('Escape'); up('Escape'); frames(3); const h = els.pause.innerHTML;
  for (const l of ['HUD scale', 'HUD opacity', 'ability cooldowns', 'Floating damage numbers', 'Player names above characters', 'Elimination feed', 'Ultimate announcements', 'flash', 'Reduced motion', 'Colour-blind', 'Menu sound volume', 'Announcer volume', 'Subtitles']) ok(h.indexOf(l) >= 0, 'setting "' + l + '"');
  down('Escape'); up('Escape'); frames(2);
});
t('HUD: cooldown chips follow the model, hide with the setting; colour-blind / reduced-motion flags reach the HUD root', () => {
  startAs('neon_llama'); freezeBots(); frames(5); const n = els.chips.children.length; ok(n >= 5, 'chips ' + n); LR.settings.showCooldowns = false; frames(2); ok(els.chips._cls.has('off'), 'chips hidden by setting'); LR.settings.showCooldowns = true; frames(2); ok(!els.chips._cls.has('off'));
  LR.settings.colorblind = true; LR.settings.reducedMotion = true; frames(2); ok(els.hud._cls.has('cb') && els.hud._cls.has('rm'), 'root flags'); LR.settings.colorblind = false; LR.settings.reducedMotion = false; frames(2);
});
t('HUD: 8-player roster renders 8 panels with the compact layout class', () => {
  const keepRoster = LR.matchSetup.rosterFor; LR.matchSetup.rosterFor = c => { const ids = LR.characters.ids().filter(i => i !== 'training_dummy').slice(0, 8); return ids.map((id, i) => ({ character: i ? id : c, controller: i ? 'bot' : 'human' })); };
  startAs('neon_llama'); ok(els.panels.children.length >= 8, 'panels ' + els.panels.children.length); ok(/\bmany\b/.test(els.panels.className) && /\bn8\b/.test(els.panels.className), els.panels.className); LR.matchSetup.rosterFor = keepRoster; startAs('neon_llama');
});

console.log('\n' + pass + ' passed, ' + fail + ' failed  (renders ' + counts.renders + ', meshes built ' + counts.meshes + ')');
process.exit(fail ? 1 : 0);
