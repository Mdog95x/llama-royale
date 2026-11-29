/* ==== main.js — the only file that knows about every layer (BROWSER) ====
   Wires: application state (LR.app) -> scenes -> simulation, input/AI -> intents -> simulation, simulation events -> render/audio/UI.
   The simulation advances in fixed 1/60 s steps (accumulator); rendering interpolates between steps, so gameplay is identical at any
   monitor refresh rate. Pausing simply stops stepping.
   SCENES (what the 3D view shows):
     'bg'      menu background: bots sparring at Kahler Farms, cinematic cameras, no HUD, no sound (cosmetic only)
     'show'    character showcase for the selection / roster / training screens: one fighter, orbit camera, drag to rotate
     'battle'  the real match (arena intro -> match -> paused -> victory -> results)
   `globalThis.LR_AUTOSTART` (tests, debugging) skips the application shell and starts a default match immediately with the legacy pause overlay. */
(function () {
  const LR = globalThis.LR, C = LR.menuConfig, MC = LR.matchConfig, S = LR.settings, AUTO = !!globalThis.LR_AUTOSTART;
  const setup = LR.matchSetup, arena = LR.arenas.get(setup.arena);
  const wrap = document.getElementById('wrap'), dbg = document.getElementById('dbg');
  const view = { yaw: 0, pitch: .45, minPitch: -.25, maxPitch: 1.4 };
  const HINT = 'Click the game to capture the mouse · Esc = pause & settings';

  const gfx = LR.render.create({ mount: wrap, arena, view });
  const audio = LR.audio.create();
  let paused = false, lastForced = 0, match = null, brains = [], localId = 0, scoreShown = false;
  let online = null, onlineBusy = false, onlineErr = null;                 // online play: { role: 'host'|'client', h (net/netplay.js handle), sess (net/lockstep.js session), code }
  let scene = AUTO ? 'battle' : 'none', lastSetup = null, loadJob = null, sceneT = 0, shot = 0, shotT = 0, showYaw = .5, showFor = null, showWant = null, showWait = 0, showVoice = 0, showTaunt = false, intro = null, vicT = 0, menu = null;
  const app = LR.app.create({ mc: LR.profile.matchConfig, training: LR.profile.training });

  const inBattle = () => scene === 'battle' && !!match;
  LR.debug = { get match() { return match; }, get app() { return app; }, get scene() { return scene; }, gfx, get localId() { return localId; }, get input() { return input; } };      // read-only playtest/debug handle (console)
  const input = LR.input.create({
    canvas: gfx.canvas, view,
    onPause(force) {
      if (!AUTO) { if (app.state === 'match' && match && !match.over && scene === 'battle') pauseApp(); return; }
      if (force === true) { lastForced = performance.now(); if (!paused && !match.over) setPaused(true); }
      else if (performance.now() - lastForced > 250) { if (paused) resume(); else setPaused(true); }
    },
    onConfirm() { if (!AUTO) return; if (match && match.over) restart(); else if (paused) resume(); },
    onLockChange(locked) { ui.setHint(locked || paused || !inBattle() ? '' : HINT); }
  });
  const ui = LR.ui.create({ bindings: input.bindings, audio, project: (x, y, z) => gfx.project(x, y, z), onResume: resume, onRestart: restart, onOver() { input.releaseLock(); } });
  ui.setHint(AUTO ? HINT : '');

  /* saved key bindings -> the live table, the HUD prompts and the controls help */
  function applyBindings() {
    const B = LR.profile.bindings, D = LR.controls.defaults, over = {};
    Object.keys(B).forEach(a => { input.bindings[a] = B[a].slice(); if (B[a][0] !== D[a][0]) over[a] = LR.controls.pretty(B[a][0]); });
    input.rebuild(); LR.hud.labelOverrides = over; if (ui.refreshBindings && AUTO) ui.refreshBindings();
  }
  function applySettings() {
    gfx.applySettings(); applyBindings();
    const say = document.getElementById('say'); if (say && say.style) say.style.zoom = S.subtitleSize || 1;
  }
  applySettings();

  /* ------------------------------------------------------------------ legacy shell (LR_AUTOSTART) */
  function setPaused(on) {
    paused = on; ui.setPaused(on); input.setEnabled(!on);
    if (on) input.releaseLock();
    ui.setHint(on || input.isLocked() ? '' : HINT);
  }
  function resume() { if (!AUTO) return; setPaused(false); input.requestLock(); }
  function restart() { if (!AUTO) { if (menu) menu.act('launch', 'rematch'); return; } start(); startView(); ui.reset(match, localId); setPaused(false); input.requestLock(); }

  /* any key / click skips the arena flyover (3-2-1-FIGHT! still plays) */
  ['keydown', 'pointerdown'].forEach(ev => addEventListener(ev, () => { if (inBattle() && ui.cinematic && ui.cinematic()) ui.skipCinematic(); }, { passive: true }));

  const newSeed = () => (Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0;
  function makeBrains(seed) { brains = match.fighters.map(f => f.controller === 'bot' ? LR.ai.createBrain(LR.characters.get(f.character).ai, seed + f.id * 977, f.difficulty, f.behavior) : null); }
  function stopMatchAudio() {
    try { if (LR.audio.farm) LR.audio.farm.stop(); if (LR.audio.ultMusic && LR.audio.ultMusic.stop) LR.audio.ultMusic.stop(0); if (globalThis.speechSynthesis && globalThis.speechSynthesis.cancel) globalThis.speechSynthesis.cancel(); } catch (e) { /* optional */ }
    if (LR.timeScale != null) LR.timeScale = 1;
  }
  /* the real match. `su` = a setup object (LR.matchConfig.toSetup / LR.training.toSetup), or null for the legacy default */
  function start(su) {
    const seed = su && su.online && su.seed ? su.seed : newSeed();
    match = su ? LR.sim.createMatch(Object.assign({}, su, { seed })) : LR.sim.createMatch(Object.assign({}, setup, { seed, match: LR.settings.match, roster: LR.matchSetup.rosterFor(LR.settings.character) }));
    if (su) match.meta = { mode: su.mode, modeLabel: su.mode === 'training' ? 'TRAINING' : (C.modes[su.mode] ? C.modes[su.mode].name.toUpperCase() : 'BATTLE') };
    localId = Math.max(0, match.fighters.findIndex(f => f.controller === 'human'));
    if (su && su.online) { localId = su.you | 0; match.meta = { mode: 'online', modeLabel: 'ONLINE' }; }
    makeBrains(seed);
    if (su && su.online && (!online || online.role !== 'host')) brains = [];            // online clients never run CPUs: the host sends their inputs
    acc = 0; scene = 'battle';
  }
  function startView() { gfx.reset(match, localId); if (LR.audio.farm) { LR.audio.farm.stop(); if (match.arena.audio) LR.audio.farm.start(match); } }

  function gatherIntents() {
    const intents = {};
    for (const f of match.fighters) {
      if (!LR.sim.alive(f)) continue;
      if (f.id === localId && (AUTO || f.controller === 'human')) intents[f.id] = input.getIntent(match, f);
      else if (brains[f.id]) intents[f.id] = brains[f.id].think(match, f);
    }
    return intents;
  }

  /* ------------------------------------------------------------------ menu scenes (cosmetic) */
  const pickN = (n, list) => { const a = list.slice(), out = []; while (out.length < n && a.length) out.push(a.splice(Math.floor(Math.random() * a.length), 1)[0]); return out; };
  function makeBg(roster, opts) {
    stopMatchAudio();
    const seed = (opts && opts.seed) || newSeed(), chars = roster || pickN(4, setup.playable);
    match = LR.sim.createMatch({ arena: 'kahler_farms', ruleset: 'ffa', seed, roster: chars.map(c => ({ character: c, controller: 'bot', difficulty: 'normal' })), match: { preset: 'custom', lives: 'unlimited', minutes: 0, ultFreq: 'rare', arenaSize: 'standard', farmChaos: (opts && opts.farm) || 'off' } });
    localId = 0; makeBrains(seed); gfx.reset(match, 0); scene = 'bg'; acc = 0; shot = Math.floor(Math.random() * 4); shotT = 0; showFor = null;
  }
  function makeShow(id) {
    stopMatchAudio();
    match = LR.sim.createMatch({ arena: 'kahler_farms', ruleset: 'ffa', seed: 7, roster: [{ character: id, controller: 'human' }, { character: 'training_dummy', controller: 'bot', behavior: 'stationary' }], match: { preset: 'custom', lives: 'unlimited', minutes: 0, ultFreq: 'disabled', arenaSize: 'standard' } });
    const f = match.fighters[0]; f.x = 0; f.z = 2; f.ang = f.faceWant = 0; f.inv = 0; f.blink = 0;
    localId = 0; brains = []; gfx.reset(match, 0); scene = 'show'; showFor = id; acc = 0;
  }
  const SHOTS = [                                                    // menu background cameras: from -> to, look-at; slow drifts around the farm
    { a: [0, 8, 30], b: [9, 6.5, 24], look: [0, 1.6, 0] },
    { a: [-30, 5, 4], b: [-24, 6, 12], look: [-14, 2.5, -10] },
    { a: [30, 7, -8], b: [24, 5.5, 4], look: [6, 1.5, -6] },
    { a: [-8, 4, 24], b: [4, 4.5, 26], look: [-12, 1.5, 6] }
  ];
  const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  function menuCam(dt, animate) {
    const st = app.state;
    if (scene === 'show') {
      const f = match.fighters[0]; if (animate && !S.reducedMotion) showYaw += dt * .12;
      return { pos: [f.x + Math.sin(showYaw) * 4.3 - .45, 1.7, f.z + Math.cos(showYaw) * 4.3], look: [f.x - .45, 1.15, f.z], fov: 46, clean: true };
    }
    if (st === 'arena_select') { const a = sceneT * .05; return { pos: [Math.sin(a) * 40, 24, Math.cos(a) * 40], look: [0, 0, 0], fov: 50, clean: true }; }
    if (animate) { shotT += dt; if (shotT > 11) { shotT = 0; shot = (shot + 1) % SHOTS.length; } }
    const s = SHOTS[shot], k = animate ? shotT / 11 : .5;
    return { pos: lerp3(s.a, s.b, k), look: s.look, fov: 52, clean: true };
  }
  /* ---- opening cinematic (render/opening.js reads config/cinematic.js; overlay ui/cinematic.js; score audio/cinemusic.js) ---- */
  const cineEl = document.getElementById('cine');
  /* ---- victory ceremony (render/ceremony.js reads config/victory.js; placements come from sim/results.js) ---- */
  const ceremony = LR.ceremony = LR.render.createCeremony({ gfx, overlay: document.getElementById('cer'), project: (x, y, z) => gfx.project(x, y, z), onEnd() { if (app.state === 'victory') menu.endVictory(); } });
  const opening = LR.opening = LR.render.createOpening({ gfx, overlay: cineEl ? LR.ui.createCinematicOverlay(cineEl) : null });

  /* ------------------------------------------------------------------ application shell */
  function pauseApp() { if (!LR.app.go(app, 'paused')) return; paused = true; input.setEnabled(false); input.releaseLock(); syncChrome(); menu.render(); }
  function syncChrome() {
    const st = app.state, hud = scene === 'battle' && (st === 'match' || st === 'arena_intro' || st === 'paused' || st === 'settings' || st === 'training');
    wrap.classList.toggle('app', !hud && !AUTO); wrap.classList.toggle('nowin', !AUTO);
    ui.setHint(st === 'match' && scene === 'battle' && !input.isLocked() ? HINT : '');
    if (dbg && dbg.style) dbg.style.display = scene === 'battle' && lastSetup && lastSetup.mode === 'training' && app.training.debug && (st === 'match' || st === 'paused') ? 'block' : 'none';
  }
  const SHOW_STATES = { character_select: 1, roster: 1, training: 1 }, KEEP_BATTLE = { paused: 1, settings: 1, training: 1, victory: 1, results: 1, stats: 1, match: 1, arena_intro: 1, loading: 1 };
  function onState(to, from) {
    if (scene === 'ceremony' && to !== 'results' && to !== 'stats' && to !== 'victory') { ceremony.dispose(); scene = 'none'; match = null; }
    if (scene === 'ceremony') { if (LR.audio.menu && to !== 'victory') LR.audio.menu.start(); syncChrome(); return; }      // results / statistics over the ceremony
    if (to === 'match' && from === 'paused') { paused = false; input.setEnabled(true); input.requestLock(); syncChrome(); return; }
    if (to === 'loading') { if (LR.audio.menu) LR.audio.menu.stop(.6); syncChrome(); return; }
    const battleUp = scene === 'battle' && !!match;
    if (battleUp && KEEP_BATTLE[to]) { paused = true; if ((to === 'results' || to === 'victory') && LR.audio.menu) LR.audio.menu.start(); syncChrome(); return; }
    /* a menu screen: make sure the right cosmetic scene is up */
    paused = false; input.setEnabled(false); input.releaseLock();
    if (LR.audio.menu && to !== 'studio_intro' && to !== 'game_intro' && to !== 'startup') LR.audio.menu.start();
    if (to === 'studio_intro' || to === 'game_intro' || to === 'startup') { /* scenes are built by onBoot */ }
    else if (SHOW_STATES[to]) { showWant = (menu && menu.preview()) || LR.profile.lastCharacter; showWait = 0; if (scene !== 'show' || showFor !== showWant) makeShow(showWant); }
    else if (scene !== 'bg' || !match) makeBg();
    if (to === 'main_menu' && !joinUsed && menu) { joinUsed = true; menu.setOnlineCode(joinParam); setTimeout(() => { if (app.state === 'main_menu') menu.go('online'); }, 0); }
    sceneT = 0; syncChrome();
  }
  function launch(kind, given) {
    const su = given ? given : kind === 'rematch' && lastSetup ? lastSetup : kind === 'training' ? LR.training.toSetup(app.training) : MC.toSetup(app.mc, Math.random);
    lastSetup = su; const A = LR.arenas.resolve(su.arena, su.roster.length, su.match.arenaSize);
    loadJob = { su, step: 0, wait: 2 };
    menu.setLoading(0, 'Preparing the arena', { arena: A, arenaFull: A, tip: C.tips[Math.floor(Math.random() * C.tips.length)], roster: su.roster.map((r, i) => ({ character: r.character, tag: r.controller === 'human' ? 'P' + (i + 1) : 'CPU ' + (i + 1), team: r.team || 0 })) });
  }
  /* real loading: each step does actual work, the bar shows real progress, nothing waits artificially */
  function runLoad() {
    const J = loadJob; if (J.wait-- > 0) return;                       // let the loading screen paint first
    if (J.step === 0) { stopMatchAudio(); start(J.su); scene = 'loading'; menu.setLoading(.35, 'Building Kahler Farms'); }
    else if (J.step === 1) { startView(); menu.setLoading(.8, 'Spawning fighters'); }
    else if (J.step === 2) { ui.reset(match, localId); view.yaw = match.fighters[localId].ang + Math.PI; menu.setLoading(1, 'Ready'); if (J.su.online && online) { if (online.role === 'host') online.sess.loaded(match); else online.sess.loaded(); } }
    else if (J.su.online && online && !(online.role === 'host' ? online.sess.readyToGo() : online.sess.started)) { if (J.step === 3) { menu.setLoading(1, 'Waiting for the other players'); J.step = 4; } return; }   // everyone starts together
    else {
      if (J.su.online) { ui.reset(match, localId); if (ui.skipCinematic) ui.skipCinematic(); }                                                      // online: no flyover, straight to 3-2-1
      loadJob = null; scene = 'battle'; paused = false; vicT = 0; audio.playHud(['ui_load_done'], S);
      if (!LR.app.go(app, ui.cinematic && ui.cinematic() ? 'arena_intro' : 'match')) LR.app.go(app, 'match');
      input.setEnabled(true); syncChrome(); menu.render(); return;      // the mouse is captured on the player's first click (browsers only allow it from a gesture)
    }
    J.step++; J.wait = 1;
  }
  /* ------------------------------------------------------------------ ONLINE (net/netplay.js transport + net/lockstep.js sessions) */
  const netNotice = (text, color) => { try { if (match && scene === 'battle') ui.handleEvents([{ type: 'net_notice', text, color }], match, localId); } catch (e) { /* HUD optional */ } try { if (menu && app.state !== 'match') menu.say(text); } catch (e) { /* menu optional */ } };
  function forceState(to) { const from = app.state; if (from === to) return; if (!LR.app.go(app, to)) { app.state = to; } if (menu) { onState(to, from); menu.render(); } }
  function endOnline(msg) {
    const was = online; online = null; onlineBusy = false; heartbeat(false);
    if (was) { try { was.h.close(); } catch (e) { /* already gone */ } }
    if (!menu) return;
    if (msg) onlineErr = msg;
    if (scene === 'battle' || app.state === 'online_lobby' || app.state === 'results' || app.state === 'stats' || app.state === 'victory' || app.state === 'loading') {
      if (scene === 'ceremony') { ceremony.dispose(); scene = 'none'; }
      loadJob = null; if (app.state === 'match' || app.state === 'arena_intro') app.state = 'paused';
      if (app.state === 'victory' || app.state === 'loading') app.state = 'results';
      menu.go('main_menu'); if (msg) setTimeout(() => menu.go('online'), 0);
    }
  }
  /* host or client: the host pressed START -> everyone builds the same match */
  function launchOnline(setup, you) {
    const su = Object.assign({}, setup, { you, mode: 'online' });
    if (scene === 'ceremony') { ceremony.dispose(); scene = 'none'; match = null; }
    loadJob = null;
    if (app.state === 'match' || app.state === 'arena_intro' || app.state === 'victory') app.state = 'results';
    if (app.state !== 'online_lobby') { const from = app.state; app.state = 'online_lobby'; onState('online_lobby', from); }
    const from = app.state; LR.app.go(app, 'loading'); onState('loading', from); launch('online', su); menu.render();
  }
  function onNet(kind, d) {
    switch (kind) {
      case 'lobby': case 'joined': if (menu && (app.state === 'online_lobby' || app.state === 'results')) menu.render(true); break;
      case 'dropped': if (d && d.name && !(online && online.sess.inMatch)) netNotice(d.name + ' left the lobby'); if (menu && app.state === 'online_lobby') menu.render(true); break;
      case 'start': launchOnline(d.setup, d.you); break;
      case 'left':
        if (online && online.role === 'host' && match && d && match.fighters[d.fid]) { const f = match.fighters[d.fid]; brains[d.fid] = LR.ai.createBrain(LR.characters.get(f.character).ai, (match.seed || 1) + d.fid * 977, 'normal'); }
        netNotice((d && d.name ? d.name : 'A player') + ' left — a CPU takes over', '#FACC15'); break;
      case 'desync': console.warn('[net] desync', d); break;                                  // recovered automatically (host snapshot), see 'resynced'
      case 'resynced': netNotice('Re-synced with the host', '#60A5FA'); break;
      case 'reject': case 'closed': endOnline(typeof d === 'string' ? d : 'Disconnected'); break;
      case 'neterror': netNotice(String(d)); break;
    }
  }
  const onlineCtl = {
    status: () => ({ busy: onlineBusy, error: onlineErr }),
    active: () => !!online, role: () => online && online.role, code: () => online ? online.code : '',
    lobby: () => online && online.sess.lobby, meId: () => online ? (online.role === 'host' ? 'host' : online.sess.me) : null,
    inMatch: () => onlineMatch(),
    inviteLink: () => (location.origin + location.pathname).replace(/index\.html$/, '') + '?join=' + (online ? online.code : ''),
    host(name) {
      if (onlineBusy || online) return; onlineBusy = 'host'; onlineErr = null;
      LR.netplay.host({ name, onChange: onNet }).then(h => { online = { role: 'host', h, sess: h.session, code: h.code }; onlineBusy = false; heartbeat(true); menu.go('online_lobby'); })
        .catch(e => { onlineBusy = false; onlineErr = e.message || String(e); menu.render(true); });
    },
    join(code, name) {
      if (onlineBusy || online) return; onlineBusy = 'join'; onlineErr = null;
      LR.netplay.join({ code, name, onChange: onNet }).then(h => { online = { role: 'client', h, sess: h.session, code: h.code }; onlineBusy = false; heartbeat(true); menu.go('online_lobby'); })
        .catch(e => { onlineBusy = false; onlineErr = e.message || String(e); menu.render(true); });
    },
    pick(ch) { if (online) online.sess.pick(ch); },
    toggleReady() { if (!online || online.role === 'host') return; const L = online.sess.lobby, me = L && L.players.find(p => p.id === online.sess.me); online.sess.ready(!(me && me.ready)); },
    rule(k, dir) { if (online && online.role === 'host') online.sess.setRule(k, dir); },
    start() { if (!online || online.role !== 'host') return 'Only the host can start'; return online.sess.start(Math.random); },
    leave() { onlineErr = null; const was = online; online = null; onlineBusy = false; heartbeat(false); if (was) { try { was.h.close(); } catch (e) { /* gone */ } } }
  };
  LR.online = onlineCtl;
  const joinParam = (() => { try { return LR.net.cleanCode(new URLSearchParams(location.search).get('join') || ''); } catch (e) { return ''; } })();
  let joinUsed = !joinParam;

  if (!AUTO) {
    menu = LR.ui.createMenu({ root: document.getElementById('app'), wrap, app, callbacks: {
      sound: id => audio.playHud([id], S), onState, launch, applySettings,
      highlight(id) { if (!id) return; showWant = id; showWait = 140; },
      confirmChar(id) { showWant = id; if (showFor !== id) showWait = 0; showTaunt = true; showVoice = 2600; },
      rotate(d) { showYaw += d; },
      fullscreen() { try { if (document.fullscreenElement) document.exitFullscreen(); else if (wrap.requestFullscreen) wrap.requestFullscreen(); } catch (e) { /* unsupported */ } },
      inMatch: () => scene === 'battle' && !!match, matchMode: () => lastSetup ? lastSetup.mode : null, online: onlineCtl,
      onBoot(id) {
        if (id === 'parent' && menu && menu.boot && menu.boot.steps.some(x => x.id === 'opening')) { opening.prepare(); scene = 'opening'; }   // built behind the black logo screens
        else if (id === 'opening') { if (LR.audio.menu) LR.audio.menu.stop(.3); opening.prepare(); scene = 'opening'; opening.start(); LR.profile.seenOpening = true; LR.saveSettings(); }
        else if (id === 'reveal') { if (scene !== 'bg') makeBg(); }
        else if (id === 'skip' || id === 'end') { const was = opening.active || scene === 'opening'; opening.skip(); opening.release(); if (was) { scene = 'none'; match = null; } }
        syncChrome();
      },
      onVictoryPhase(p) { if (p === 'ceremony') { ceremony.start(menu.results); scene = 'ceremony'; if (LR.audio.menu) LR.audio.menu.stop(.4); syncChrome(); } },
      skipVictory() { ceremony.skip(); menu.endVictory(); },
      needsGesture() { try { const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return false; const c = LR.audio.buses && LR.audio.buses.ctx; return !(c && c.state === 'running'); } catch (e) { return false; } },
      unlockAudio() { audio.playHud(['ui_move'], { uiVolume: .01, notifyVolume: .01 }); try { if (LR.audio.buses) LR.audio.buses.ctx.resume(); } catch (e) { /* no audio */ } },
      padPause() { if (app.state === 'match' && match && !match.over) pauseApp(); }
    } });
    LR.menu = menu;
  }

  /* ---- "NOW PLAYING" card (ui/nowplaying.js): every time a track begins; held back during the logos / opening cinematic and shown at the title ---- */
  const npEl = document.getElementById('np'), np = npEl && LR.ui.createNowPlaying ? LR.ui.createNowPlaying(npEl) : null;
  let npPending = null;
  const introing = () => app.state === 'startup' || app.state === 'studio_intro' || app.state === 'game_intro';
  const showNow = title => { if (!np || S.nowPlaying === false) return; try { npEl.classList.toggle('rm', !!S.reducedMotion); } catch (e) { /* ignore */ } np.show(title); };
  if (np && LR.audio.music) LR.audio.music.onChange((kind, id, t) => { if (kind !== 'track' || !t) return; if (introing()) npPending = t.title; else showNow(t.title); });

  addEventListener('blur', () => {
    if (AUTO) { if (match && !match.over && !paused) setPaused(true); } else if (app.state === 'match' && match && !match.over) pauseApp();
    if (S.muteUnfocused) { try { if (LR.audio.buses) LR.audio.buses.ctx.suspend(); } catch (e) { /* no audio yet */ } }
  });
  addEventListener('focus', () => { try { if (LR.audio.buses) LR.audio.buses.ctx.resume(); } catch (e) { /* no audio yet */ } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) return; if (AUTO) { if (match && !match.over && !paused) setPaused(true); } else if (app.state === 'match' && match && !match.over) pauseApp(); });

  /* developer hitbox view: F9 toggles it (also Settings > Gameplay) */
  /* ULTIMATE TEST mode (developer, Training): [ and ] switch to the previous / next character and restart at once */
  addEventListener('keydown', e => {
    if ((e.code !== 'BracketLeft' && e.code !== 'BracketRight') || !lastSetup || !lastSetup.ultTest || scene !== 'battle' || !match) return;
    e.preventDefault(); const P = LR.characters.ids().filter(id => id !== 'training_dummy' && LR.characters.get(id).selectable !== false && LR.characters.get(id).profile);
    const i = P.indexOf(app.training.character), d = e.code === 'BracketRight' ? 1 : -1; app.training.character = P[(i + d + P.length) % P.length];
    if (app.state === 'match') LR.app.go(app, 'paused'); menu.act('launch', 'training');
  });
  addEventListener('keydown', e => { if (e.code === 'F9') { e.preventDefault(); LR.settings.showHitboxes = !LR.settings.showHitboxes; try { LR.saveSettings(); } catch (x) { /* storage optional */ } } });
  /* finishing blow: a quick white flash + radial speed lines over the whole screen (stronger when it involves the local player) */
  /* spatial audio: pan each sound by where it is on screen (left .. right) */
  LR.audio.panOf = (x, y, z) => { try { const p = gfx.project(x, y, z); return p.front ? Math.max(-1, Math.min(1, (p.x * 2 - 1) * .85)) : 0; } catch (e) { return 0; } };
  LR.render.onCritical = (ev, mine) => {
    if (LR.settings.reducedMotion) return;
    const el = document.getElementById('critfx'); if (!el || (LR.settings.impactFx != null && LR.settings.impactFx <= 0)) return;
    el.classList.remove('on', 'mine'); void el.offsetWidth; el.classList.add('on'); if (mine) el.classList.add('mine');
  };
  const STEP = 1000 / LR.STEP_HZ;
  let last = performance.now(), acc = 0, alpha = 1;

  /* ---- ONLINE: the host steps the match and sends each frame's inputs; clients step exactly those frames (net/lockstep.js) ---- */
  const onlineMatch = () => !!(online && lastSetup && lastSetup.online && match && scene === 'battle');
  function localPacked() { const f = match.fighters[localId]; return (app.state === 'match') && f && LR.sim.alive(f) ? LR.net.pack(input.getIntent(match, f)) : LR.net.NEUTRAL; }
  function netStep(dt) {
    input.pollLook(dt / 1000); ui.tickIntro(dt);
    const N = online.sess;
    if (online.role === 'host') {
      if (ui.introBlocking() || match.over) acc = 0; else acc += dt;
      let steps = 0;
      while (acc >= STEP - 1e-6 && steps < 5) {
        const ins = N.frame(match, localPacked(), fid => { const b = brains[fid], f = match.fighters[fid]; return b && LR.sim.alive(f) ? LR.net.pack(b.think(match, f)) : null; });
        LR.sim.step(match, LR.net.intentsFrom(match, ins)); input.consumeTaps(); N.afterStep(match); acc -= STEP; steps++;
      }
      if (steps === 5) acc = 0;
    } else {
      acc += dt; let sent = 0;
      while (acc >= STEP - 1e-6 && sent < 5) { N.sendInput(localPacked()); input.consumeTaps(); acc -= STEP; sent++; }
      if (sent === 5) acc = 0;
      const n = Math.min(8, Math.max(0, N.available() - 1));           // keep one frame in hand: smooths network jitter
      let got = 0;
      for (let k = 0; k < n; k++) { const b = N.pull(match); if (!b) break; LR.sim.step(match, LR.net.intentsFrom(match, b)); N.afterStep(match); got++; }
      /* the host's game is the clock: if its tab is minimised / asleep, frames stop. Say so instead of looking frozen. */
      if (got) { if (online.stallT > 2500) netNotice('Host is back', '#4ADE80'); online.stallT = 0; }
      else if (!match.over && N.started && app.state === 'match') { const was = online.stallT || 0; online.stallT = was + dt; if (was < 2500 && online.stallT >= 2500) netNotice('Waiting for the host… (their game window may be minimised)', '#FACC15'); }
    }
    alpha = 1;
  }
  function battleFrame(dt) {
    if (onlineMatch()) netStep(dt);
    else if (!paused) {
      input.pollLook(dt / 1000);
      ui.tickIntro(dt);                                                  // flyover + 3-2-1-FIGHT! (HUD state machine)
      const simDt = ui.introBlocking() ? 0 : dt;                         // the sim waits for FIGHT! (bots included)
      if (!simDt) acc = 0;
      acc += simDt * (LR.timeScale == null ? 1 : LR.timeScale);       // LR.timeScale < 1 = slow motion (Red's Cornpocalypse); restored by its visuals
      let steps = 0;
      while (acc >= STEP - 1e-6 && steps < 5) {
        LR.sim.step(match, gatherIntents());
        input.consumeTaps();
        acc -= STEP; steps++;
      }
      if (steps === 5) acc = 0;
      alpha = Math.max(0, acc) / STEP;
    }
    const events = match.events.splice(0);
    audio.handleEvents(events, match); if (LR.audio.farm) LR.audio.farm.tick(match, events, dt / 1000);
    ui.handleEvents(events, match, localId);
    const sb = input.isHeld('scoreboard') && !paused && (AUTO || app.state === 'match'); if (sb !== scoreShown) { scoreShown = sb; ui.setScoreboard(sb); }
    const cine = ui.cinematic && ui.cinematic(); let cam = cine && match.arena.intro ? LR.arenaTools.cinematicAt(match.arena, cine.t) : null;
    if (!AUTO) {
      if (app.state === 'arena_intro' && !cine) { LR.app.go(app, 'match'); syncChrome(); }
      if (match.over && (app.state === 'match' || app.state === 'arena_intro' || (onlineMatch() && (app.state === 'paused' || app.state === 'settings')))) {                    // GAME! -> winner shot -> results
        if (app.state === 'paused' || app.state === 'settings') { app.state = 'match'; menu.render(); }
        if (app.state === 'arena_intro') LR.app.go(app, 'match');
        if (onlineMatch() && online.role === 'host') online.sess.endMatch();
        LR.app.go(app, 'victory'); paused = false; input.setEnabled(false); input.releaseLock(); stopMatchAudio();
        const res = LR.results.build(match, lastSetup && lastSetup.names); vicT = 0;
        if (lastSetup && lastSetup.mode !== 'training' && LR.profile.career) { LR.career.record(LR.profile.career, match.final); LR.saveSettings(); }
        menu.startVictory(res, { quick: !!S.quickResults }); syncChrome();
      }
      if (app.state === 'victory' && menu.victory && menu.victory.phase === 'game') {          // GAME!: the final frame, frozen; slow push toward the decisive knock-out
        vicT += dt / 1000; const d = match.final && match.final.decisive, w = match.final ? match.fighters[match.final.winnerIds[0]] : null, P = d || (w ? { x: w.x, y: w.y, z: w.z } : { x: 0, y: 1, z: 0 }), k = Math.min(1, vicT / 1.6), dd = 7 - k * 2.2;
        cam = { pos: [P.x + 2.2, Math.max(1.2, P.y + 2.2), P.z + dd], look: [P.x, Math.max(.8, P.y + 1), P.z], fov: 48 - k * 6, clean: true };
        gfx.draw(match, events, alpha, dt / 4000, cam); ui.update(match, localId); return;                                   // particles in slow motion; the simulation has stopped
      }
      if (app.state === 'results' || app.state === 'stats') {
        vicT += dt / 1000; const r = menu.results, w = r && r.winnerId != null ? match.fighters[r.winnerId] : null, a = (S.reducedMotion ? 0 : vicT * .25) + .6;
        cam = w ? { pos: [w.x + Math.sin(w.ang + a) * 4.6, Math.max(1.4, w.y + 1.9), w.z + Math.cos(w.ang + a) * 4.6], look: [w.x, w.y + 1.1, w.z], fov: 46, clean: true } : { pos: [0, 16, 30], look: [0, 1, 0], fov: 50, clean: true };
      }
      if (dbg && dbg.style && dbg.style.display === 'block' && match.frame % 6 === 0) {
        const f = match.fighters[localId], o = match.fighters[1 - localId] || f;
        dbg.textContent = 'frame ' + match.frame + '\nyou  ' + f.state + '  ' + f.x.toFixed(1) + ', ' + f.y.toFixed(1) + ', ' + f.z.toFixed(1) + '  dmg ' + f.dmg.toFixed(0) + '%  meter ' + f.meter.toFixed(0) + '\nfoe  ' + o.state + '  dmg ' + o.dmg.toFixed(0) + '%  stun ' + (o.stun | 0) + '\nentities ' + match.entities.length;
      }
    }
    if (hiddenTick) return;                                             // background tab (online): keep the match running, skip drawing
    gfx.draw(match, events, alpha, dt / 1000, cam);
    ui.update(match, localId);
  }
  function sceneFrame(dt) {
    if (scene === 'ceremony') { ceremony.frame(dt); return; }
    if (scene === 'opening') { if (opening.active) opening.frame(dt); else if (app.state === 'studio_intro') opening.warm(dt); return; }
    if (loadJob) { runLoad(); if (scene === 'battle' || scene === 'loading') return; }
    if (!match || scene === 'loading') return;
    const st = app.state, animate = S.menuBackgrounds !== false && !S.reducedMotion;
    sceneT += dt / 1000;
    if (scene === 'show') {
      if (showWant && showWant !== showFor) { showWait -= dt; if (showWait <= 0) makeShow(showWant); }
      const d = match.fighters[1]; if (d) { d.x = -17; d.z = -13.5; d.y = 0; d.vx = d.vz = d.vy = 0; d.inv = 999; }
      const f = match.fighters[0]; f.x = 0; f.z = 2;
      acc += dt; let n = 0;
      while (acc >= STEP && n++ < 3) { const it = {}; if (showTaunt && showFor === showWant) it[0] = Object.assign(LR.sim.neutralIntent(), { taunt: true }); LR.sim.step(match, it); if (match.fighters[0].tauntT > 0 || showVoice <= 0) showTaunt = false; acc -= STEP; }
      if (n > 3) acc = 0;
      if (showVoice > 0) showVoice -= dt;
    } else if (st === 'studio_intro' || st === 'startup') {
      match.events.length = 0; return;
    } else {
      if (animate) {
        acc += dt; let n = 0;
        while (acc >= STEP && n++ < 3) {
          const it = {};
          for (const f of match.fighters) if (brains[f.id] && LR.sim.alive(f) && !it[f.id]) it[f.id] = brains[f.id].think(match, f);
          LR.sim.step(match, it); acc -= STEP;
        }
        if (n > 3) acc = 0;
      }
    }
    const events = match.events.splice(0);
    if (scene === 'show' && showVoice > 0) audio.handleEvents(events.filter(e => e.type !== 'spawn'), match);       // a short taunt sound / voice line on confirmation only
    gfx.draw(match, events, 1, dt / 1000, menuCam(dt / 1000, animate));
  }
  /* Browsers stop animation frames in background tabs. Online that would freeze the match for EVERYONE (the host is the clock; a client
     would stop sending inputs), so while an online session is open a tiny worker keeps the game ticking when the tab is hidden. */
  let hiddenTick = false, hb = null;
  function heartbeat(on) {
    if (on && !hb) { try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},16)'], { type: 'text/javascript' }))); w.onmessage = () => { if (online && (document.hidden || performance.now() - lastRaf > 120)) { hiddenTick = true; try { frame(performance.now()); } finally { hiddenTick = false; } } }; hb = w; } catch (e) { hb = null; } }
    else if (!on && hb) { try { hb.terminate(); } catch (e) { /* gone */ } hb = null; }
  }
  let lastRaf = 0;
  function loop(now) {
    lastRaf = performance.now();
    requestAnimationFrame(loop);                         // scheduled first: an error in one frame can never stop the game loop
    frame(now);
  }
  function frame(now) {
    let dt = Math.min(100, now - last); last = now;
    if (Math.abs(dt - STEP) < 2.5) dt = STEP;          // snap ~60 Hz frames so they advance exactly one step
    if (online && online.role === 'host') { try { online.sess.tick(dt); } catch (e) { console.error('[net]', e); } }
    if (AUTO) { battleFrame(dt); return; }
    try { menu.tick(dt); } catch (e) { console.error('menu', e); }
    try { if (scene === 'battle' && match && !loadJob) battleFrame(dt); else sceneFrame(dt); }
    catch (e) { console.error('frame', e); if (scene === 'opening') { opening.skip(); opening.release(); scene = 'none'; match = null; try { makeBg(); } catch (e2) { /* nothing more to do */ } } }
    /* recorded music follows the application state every frame (not only onState: the loading screen enters the match without it) */
    try { if (LR.audio.music) { LR.audio.music.setState(app.state, scene === 'battle' && !!match); LR.audio.music.tick(); } } catch (e) { /* audio is optional */ }
    if (npPending && !introing()) { const t = npPending; npPending = null; showNow(t); }
    try { if (LR.audio.menu && LR.audio.menu.playing()) LR.audio.menu.tick(app.state === 'character_select' || app.state === 'lobby' || app.state === 'results' || app.state === 'victory'); } catch (e) { /* audio is optional */ }
  }

  LR.game = { get match() { return match; }, get localId() { return localId; }, get paused() { return paused; }, get scene() { return scene; }, get app() { return app; }, restart };   // read-only-ish handle for tests/debugging
  if (AUTO) { start(); startView(); ui.reset(match, localId); }
  else { syncChrome(); menu.startBoot(); }
  requestAnimationFrame(loop);
})();
