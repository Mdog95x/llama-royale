/* ==== render/renderer.js — turns match state into pixels (BROWSER) ====
   Read-only consumer of the simulation: it never changes match state. It interpolates fighters between
   fixed simulation steps, poses the rigs, shows status visuals (shield, charge, stun) and reacts to events
   (hit sparks, rings, trails, shake). Effect strength scales with the hit's strength and knockback. */
(function () {
  const LR = globalThis.LR, PI = Math.PI;

  /* per hit-strength look: spark count, colour, ring size */
  const HIT_FX = {
    light: { n: 6, c: [0xfff2b0, 0xffffff], size: .09, ring: .8, rc: 0xffffff },
    medium: { n: 10, c: [0xffc04a, 0xfff2b0], size: .11, ring: 1.3, rc: 0xffd27a },
    heavy: { n: 18, c: [0xff8a2a, 0xffc04a], size: .14, ring: 2.0, rc: 0xff9a3a },
    finisher: { n: 22, c: [0xff5a2a, 0xffb040], size: .15, ring: 2.5, rc: 0xff6a3a },
    slam: { n: 18, c: [0xffd24a, 0xffffff], size: .13, ring: 2.1, rc: 0xffd24a },
    throw: { n: 16, c: [0xff8a2a, 0xffffff], size: .13, ring: 1.8, rc: 0xffffff },
    projectile: { n: 8, c: [0xa6ff6a, 0xffffff], size: .1, ring: 1.0, rc: 0xcfff9a },
    splash: { n: 10, c: [0xff6ad5, 0xffffff], size: .11, ring: 1.4, rc: 0xff9ae5 },
    ultimate: { n: 22, c: [0xffe14a, 0xffffff], size: .15, ring: 2.5, rc: 0xffe14a }
  };

  LR.render.hitFx = HIT_FX;     // characters add recipes for their own hit `fx` tags (see characters/black_llama/visuals.js)

  LR.render.create = function (opts) {
    const mount = opts.mount, arena = opts.arena, V = arena.visuals, view = opts.view, S = LR.settings;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
    mount.insertBefore(renderer.domElement, mount.firstChild);
    const scene = new THREE.Scene();
    const themed = V.theme === 'kahler';
    if (!themed) { scene.background = new THREE.Color(V.background); scene.fog = new THREE.Fog(V.fog.color, V.fog.near, V.fog.far); }
    const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 300);

    /* --- lights + arena (unchanged look) --- */
    if (!themed) {
    scene.add(new THREE.HemisphereLight(0xbcc8ff, 0x202040, .6));
    const rim = new THREE.DirectionalLight(0x6688ff, .6); rim.position.set(-10, 8, -12); scene.add(rim);
    const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(10, 20, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 70 }); sun.shadow.bias = -.0006; scene.add(sun);
    const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: .7 });
    const R = arena.radius;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(R, R - 2, 3, 48), mat(V.disc)); disc.position.y = -1.5; disc.receiveShadow = true; scene.add(disc);
    const ring = new THREE.Mesh(new THREE.RingGeometry(R - 1.2, R - .8, 48), new THREE.MeshBasicMaterial({ color: V.ring, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = .02; scene.add(ring);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(8, 48), mat(V.inner)); inner.rotation.x = -Math.PI / 2; inner.position.y = .01; inner.receiveShadow = true; scene.add(inner);
    arena.platforms.forEach(q => { const m = new THREE.Mesh(new THREE.BoxGeometry(q.hw * 2, .4, q.hd * 2), mat(V.platform)); m.position.set(q.x, q.top - .2, q.z); m.castShadow = m.receiveShadow = true; scene.add(m); });
    const sp = []; for (let i = 0; i < V.stars; i++) { const a = Math.random() * 6.283, b = Math.random() * 3 - .6, r = 120; sp.push(Math.cos(a) * r * Math.cos(b), Math.sin(b) * r + 20, Math.sin(a) * r * Math.cos(b)); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: .6, fog: false })));
    }

    let shadowsOn = true;
    function resize() { const w = mount.clientWidth; renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * (S.renderScale || 1)); renderer.setSize(w, w * 9 / 16); }
    /* graphics settings that need the renderer: rendering resolution and shadows (called when settings are applied) */
    function applySettings() {
      resize();
      const on = S.shadows !== false; if (on !== shadowsOn) { shadowsOn = on; renderer.shadowMap.enabled = on; scene.traverse(o => { if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(mm => { mm.needsUpdate = true; }); } }); }
    }
    addEventListener('resize', resize); resize();

    const camRig = LR.render.createCameraRig(cam, arena), fx = LR.render.createEffects(scene);
    let farm = null, farmFor = null, cineWas = false, farmDirty = false;                          // Kahler Farms world (built per match: the variant and destroyed props differ)
    function buildWorld(m) {
      if (!themed) return;
      const key = m.arena.id + ':' + m.arena.size + ':' + (m.cfg.props === false ? 0 : 1);
      camRig.setArena(m.arena);
      if (farm && farmFor === key && !farmDirty) return;                 // same variant, nothing broken: keep the world (menus swap matches often)
      if (farm) { scene.remove(farm.group); farm = null; }
      farm = LR.render.buildKahler(scene, m.arena); farm.fx = fx; farmFor = key; farmDirty = false;
    }
    const rigs = new Map(), ents = new Map(), shock = { x: 0, y: 0, v: 0 };
    let localId = 0, lastMatch = null, trailClock = 0;

    const hex = c => c; const colorOf = id => LR.accentOf(LR.characters.get(id));

    /* ---------------- events -> effects ---------------- */
    function handleEvents(m, evs) {
      for (const ev of evs) {
        switch (ev.type) {
          case 'shake':
            if (ev.scope === 'involved' && ev.ids.indexOf(localId) < 0) break;
            { const a = typeof ev.amount === 'number' ? ev.amount : ev.amount && typeof ev.amount.amount === 'number' ? ev.amount.amount : 0; if (isFinite(a)) shock.v = Math.max(shock.v, a); } break;   // never let a bad amount poison the camera
          case 'vfx':
            if (ev.kind === 'ring') fx.ring('sphere', ev.x, ev.y, ev.z, ev.color, 1, 1 + ev.grow, ev.frames / 60, ev.opacity);
            break;
          case 'hit': {
            const I = LR.settings.impactFx == null ? 1 : LR.settings.impactFx;
            const F = HIT_FX[ev.fx] || HIT_FX[ev.strength] || HIT_FX.light, big = (ev.launched ? 1.4 : 1) * (ev.spot === 'sweet' ? 1.25 : ev.spot === 'sour' ? .8 : 1);
            const RK = { light: 0, projectile: 0, medium: 1, splash: 1, heavy: 2, finisher: 2, slam: 2, throw: 2, devastating: 3, ultimate: 2 }[ev.strength] || 0;
            const ac = ev.attacker != null && m.fighters[ev.attacker] ? colorOf(m.fighters[ev.attacker].character) : 0xffffff;
            /* directional sparks (thrown along the hit) + a white core flash sized by strength */
            fx.burst(ev.x, ev.y, ev.z, Math.round(F.n * big * (.6 + .4 * I) + RK * 4 * I), { color: RK >= 2 ? [].concat(F.c, ac) : F.c, speed: 4 + ev.k * 14, size: F.size, life: .45, dirX: ev.dx, dirZ: ev.dz, bias: 4 + ev.k * 12, grav: 8 });
            fx.ring('sphere', ev.x, ev.y, ev.z, F.rc, .3, F.ring * big, .22, .55);
            if (I > 0) fx.ring('sphere', ev.x, ev.y, ev.z, 0xffffff, .15, .55 + RK * .35, .09 + RK * .02, .9 * I);
            if (ev.launched) fx.ring('sphere', ev.x, ev.y, ev.z, 0xffffff, .2, F.ring * 1.8, .35, .35);
            /* heavy hits: an expanding shockwave on the ground; a full charge adds a second, character-coloured wave */
            if (RK >= 2 && I > 0) { const gy = m.fighters[ev.target] ? LR.sim.floorBelow(m, m.fighters[ev.target]) : ev.y - 1; if (gy > -50) { fx.ring('ground', ev.x, gy + .07, ev.z, 0xffffff, .5, 2.4 + RK * .8, .35, .55 * I); if (RK >= 3) fx.ring('ground', ev.x, gy + .09, ev.z, ac, .4, 4.6, .5, .6 * I); } }
            if (ev.spot === 'sweet' && I > 0) { fx.ring('sphere', ev.x, ev.y, ev.z, 0xffe14a, .25, 1.6, .2, .8); fx.burst(ev.x, ev.y, ev.z, 8, { color: [0xffe14a, 0xffffff], speed: 7, size: .08, life: .3, grav: 2 }); }
            if (ev.spike) for (let k = 0; k < 4; k++) fx.streak(ev.x + (Math.random() - .5), ev.y, ev.z + (Math.random() - .5), 0, -1, 0, -2.2, 0xffffff);   // a downward spike: streaks pointing down
            { const r = rigs.get(ev.target); if (r) r.hitFlash = 4 + RK * 2; }
            break;
          }
          case 'ult_impact': { const I = Math.max(0, (LR.settings && LR.settings.impactFx != null) ? LR.settings.impactFx : 1); if (I <= 0) break;            // a MAJOR ultimate hit: a white flash, a big shockwave, directional streaks
            const ac = LR.characters.get((m.fighters[ev.attacker] || {}).character || '') || {}, col = ac.accent || 0xffffff;
            fx.ring('sphere', ev.x, ev.y, ev.z, 0xffffff, .5, 3.8 * I, .3, .95); fx.ring('ground', ev.x, ev.y - .9, ev.z, col, .6, 6 * I, .5, .8);
            fx.burst(ev.x, ev.y, ev.z, Math.round(28 * I), { color: [0xffffff, col], speed: 9, up: 2.5, size: .15, life: .55, grav: 3, spread: 1.3 });
            if (fx.streak) for (let i = 0; i < 5; i++) fx.streak(ev.x, ev.y, ev.z, (ev.dx || 0) + (i - 2) * .15, .2, (ev.dz || 0) + (2 - i) * .1, 4, 0xffffff);
            break; }
          case 'critical': {
            const I = LR.settings.impactFx == null ? 1 : LR.settings.impactFx, ac = ev.attacker != null && m.fighters[ev.attacker] ? colorOf(m.fighters[ev.attacker].character) : 0xffe14a;
            for (let k = 0; k < Math.round(4 + 6 * I); k++) fx.bolt(ev.x, ev.y, ev.z, k % 2 ? 0xffffff : ac, 2.5 + Math.random() * 2.5);
            fx.ring('sphere', ev.x, ev.y, ev.z, 0xffffff, .4, 5.5, .45, .85); fx.ring('sphere', ev.x, ev.y, ev.z, ac, .3, 3.5, .35, .7);
            fx.burst(ev.x, ev.y, ev.z, Math.round(40 * I), { color: [0xffffff, ac, 0xffe14a], speed: 12, size: .14, life: .7, dirX: ev.dx, dirZ: ev.dz, bias: 10, grav: 2 });
            const mine = ev.target === localId || ev.attacker === localId; shock.v = Math.max(shock.v, mine ? 1.1 : .55);
            if (LR.render.onCritical) LR.render.onCritical(ev, mine);           // screen flash + speed lines overlay (main.js)
            break;
          }
          case 'charge_tier': {
            const r = rigs.get(ev.id); if (!r) break; const p = r.group.position, c = colorOf(r.characterId);
            if (ev.tier >= 3) { fx.ring('sphere', p.x, p.y + 1, p.z, 0xffffff, .5, 2.8, .3, .8); fx.ring('ground', p.x, p.y + .06, p.z, c, .4, 2.6, .4, .7); fx.burst(p.x, p.y + 1.2, p.z, 16, { color: [c, 0xffffff], speed: 4, size: .1, life: .45, grav: 0 }); }
            else fx.ring('sphere', p.x, p.y + 1, p.z, c, .5, 1.4 + ev.tier * .4, .22, .5);
            break;
          }
          case 'charge_dir': { const r = rigs.get(ev.id); if (r) { const p = r.group.position; fx.ring('ground', p.x, p.y + .06, p.z, ev.dir === 'up' ? 0x9fe0ff : ev.dir === 'down' ? 0xffb347 : 0xffffff, .3, 1.4, .2, .6); } break; }
          case 'charge_cancel': { const r = rigs.get(ev.id); if (r) { const p = r.group.position; fx.burst(p.x, p.y + 1, p.z, 5, { color: 0x9aa0aa, speed: 1.5, size: .1, life: .35, grav: 0 }); } break; }
          case 'ground_impact': case 'spike_bounce': {
            const sp = ev.speed || .4; fx.burst(ev.x, ev.y + .1, ev.z, Math.round(10 + sp * 30), { color: [0xcfc4a8, 0xe8dfc8, 0x9c8f72], speed: 3 + sp * 6, size: .18, life: .6, grav: 2, spread: .15 });
            fx.ring('ground', ev.x, ev.y + .06, ev.z, 0xe8dfc8, .4, 1.8 + sp * 3, .35, .55); if (ev.type === 'spike_bounce') fx.ring('sphere', ev.x, ev.y + .5, ev.z, 0xffffff, .2, 1.4, .18, .6);
            break;
          }
          case 'momentum_strike': fx.ring('ground', ev.x, ev.y - .9, ev.z, 0x7dff6a, .3, 1.6, .25, .6); fx.burst(ev.x, ev.y, ev.z, 8, { color: [0x7dff6a, 0xffffff], speed: 3, size: .08, life: .3, grav: 0 }); break;
          case 'tick_perfect': fx.ring('sphere', ev.x, ev.y, ev.z, ev.n >= 3 ? 0xffd84a : 0x9fe0ff, .2, .8 + ev.n * .25, .25, .8); break;
          case 'streak_spend': fx.ring('ground', ev.x, ev.y - .9, ev.z, 0x39ff14, .4, 3, .35, .8); fx.burst(ev.x, ev.y + .4, ev.z, 16, { color: [0x39ff14, 0xffffff], speed: 4, up: 2, size: .1, life: .4, grav: 2 }); break;
          case 'tangle': fx.burst(ev.x, ev.y, ev.z, 10, { color: [0xd94a8c, 0xf2c14e], speed: 1.6, size: .07, life: .5, grav: 1 }); fx.ring('sphere', ev.x, ev.y, ev.z, 0xd94a8c, .5, .9, .4, .5); break;
          case 'tech': fx.ring('ground', ev.x, ev.y + .06, ev.z, 0x9fe0ff, .3, 2.2, .3, .8); fx.burst(ev.x, ev.y + .5, ev.z, 12, { color: [0x9fe0ff, 0xffffff], speed: 3, size: .09, life: .35, grav: 0 }); break;
          case 'wall_impact': {
            const sp = ev.speed || .3; fx.burst(ev.x, ev.y, ev.z, Math.round(12 + sp * 30), { color: [0xcfc4a8, 0x8a6a4a, 0xffffff], speed: 4 + sp * 6, size: .14, life: .55, grav: 6 });
            fx.ring('sphere', ev.x, ev.y, ev.z, 0xffffff, .3, 1.6 + sp * 2, .22, .6); { const r = rigs.get(ev.id); if (r) r.hitFlash = 6; }
            break;
          }
          case 'shield_hit':
            if (ev.perfect) {
              fx.burst(ev.x, ev.y, ev.z, 26, { color: [0xffffff, 0xffe14a, 0x9fe0ff], speed: 7, size: .12, life: .55, grav: 2 });
              fx.ring('sphere', ev.x, ev.y, ev.z, 0xffffff, .5, 3.2, .35, .8); fx.ring('ground', ev.x, 0.05, ev.z, 0xffe14a, .8, 4.2, .4, .7);
            } else {
              fx.burst(ev.x, ev.y, ev.z, 7, { color: [0x7ab8ff, 0xffffff], speed: 4, size: .08, life: .35, dirX: ev.dx, dirZ: ev.dz, bias: 3 });
              fx.ring('sphere', ev.x, ev.y, ev.z, 0x7ab8ff, .4, 1.2, .18, .4);
            }
            break;
          case 'shield_break': {
            const c = m.fighters[ev.id] ? colorOf(m.fighters[ev.id].character) : 0x7ab8ff;
            fx.burst(ev.x, ev.y, ev.z, 30, { color: [c, 0xffffff, 0x7ab8ff], speed: 7, size: .15, life: .7, grav: 9 });
            fx.ring('sphere', ev.x, ev.y, ev.z, 0xffffff, .6, 3.6, .4, .6); shock.v = Math.max(shock.v, ev.id === localId ? .4 : .15); break;
          }
          case 'dodge': {
            const c = m.fighters[ev.id] ? colorOf(m.fighters[ev.id].character) : 0xffffff;
            fx.burst(ev.x, ev.y + .3, ev.z, 8, { color: [c, 0xffffff], speed: 2, size: .12, life: .35, grav: 0, spread: .4 }); break;
          }
          case 'jump': fx.burst(ev.x, ev.y + .05, ev.z, 5, { color: 0xd8dcf0, speed: 1.6, size: .1, life: .35, grav: 0, spread: .15 }); break;
          case 'double_jump': fx.ring('ground', ev.x, ev.y + .1, ev.z, 0xffffff, .3, 1.5, .3, .6); fx.burst(ev.x, ev.y, ev.z, 8, { color: 0xffffff, speed: 2, size: .09, life: .4, grav: 0 }); break;
          case 'land': if (ev.speed > .12) fx.burst(ev.x, ev.y + .05, ev.z, Math.min(12, 4 + Math.round(ev.speed * 25)), { color: 0xcfd3e6, speed: 2.4, size: .12, life: .4, grav: 1, spread: .2 }); break;
          case 'slam_start': fx.ring('sphere', ev.x, ev.y + 1, ev.z, 0xffffff, .5, 1.6, .25, .4); break;
          case 'slam_land': {
            const G = ev.fx === 'radiation';
            fx.ring('ground', ev.x, ev.y + .06, ev.z, G ? 0x7dff4f : 0xffd24a, .5, ev.radius, .4, .8); fx.ring('ground', ev.x, ev.y + .08, ev.z, G ? 0xd8ffc0 : 0xffffff, .3, ev.radius * .7, .3, .6);
            fx.burst(ev.x, ev.y + .1, ev.z, 26, { color: G ? [0x7dff4f, 0xd8ffc0, 0x3bd10f] : [0xcfd3e6, 0xffe9a8], speed: 5, size: .16, life: .6, grav: G ? 0 : 3, up: G ? 2 : 0, spread: .25 });
            if (G) fx.ring('sphere', ev.x, ev.y + .4, ev.z, 0x7dff4f, .4, ev.radius * .55, .35, .35);
            break;
          }
          case 'grab_hit': fx.burst(ev.x, ev.y, ev.z, 8, { color: 0xffffff, speed: 3, size: .09, life: .3 }); break;
          case 'throw': fx.burst(ev.x, ev.y, ev.z, 14, { color: [0xff8a2a, 0xffffff], speed: 5, size: .12, life: .4, dirX: ev.dx, dirZ: ev.dz, bias: 8 }); break;
          case 'charge_ready': { const r = rigs.get(ev.id); if (r) { const p = r.group.position; fx.ring('sphere', p.x, p.y + 1, p.z, 0xffffff, .6, 2, .25, .55); } break; }
          case 'ultimate_ready': { const r = rigs.get(ev.id); if (r) { const p = r.group.position; fx.ring('sphere', p.x, p.y + 1, p.z, 0xffe14a, .6, 3, .45, .6); fx.burst(p.x, p.y + 1, p.z, 18, { color: [0xffe14a, 0xffffff], speed: 3.5, size: .1, life: .7, grav: -1 }); } break; }
          case 'ko': {
            const r = rigs.get(ev.id); if (!r || !r.last) break; const c = colorOf(r.characterId);
            fx.burst(r.last.x, r.last.y + 1, r.last.z, 36, { color: [c, 0xffffff, 0xffe14a], speed: 9, size: .22, life: .9, grav: 1 }); fx.ring('sphere', r.last.x, r.last.y + 1, r.last.z, c, 1, 7, .6, .6); break;
          }
          case 'respawn': { fx.ring('ground', ev.x, ev.y - .5, ev.z, 0xffffff, 1, 3, .6, .6); break; }
        }
        const L = LR.render.eventListeners[ev.type];
        if (L) for (const fn of L) guard('event ' + ev.type, () => fn(ev, { m, fx, rigs, scene, colorOf, shock, localId }));
      }
    }

    function reset(m, local) {
      localId = local; lastMatch = m;
      ents.forEach(o => { if (o.userData.dispose) o.userData.dispose(); scene.remove(o); }); ents.clear(); fx.clear(); shock.v = 0; camRig.snap(); buildWorld(m);
      rigs.forEach((old, id) => {                                         // fighter counts change between matches: drop the rigs of slots that no longer exist
        if (id < m.fighters.length) return;
        scene.remove(old.group); scene.remove(old.marker); scene.remove(old.arrow); const o = LR.render.charFx.has(old.characterId) ? LR.render.charFx.get(old.characterId) : null; if (o && o.dispose) o.dispose({ rig: old, scene }); rigs.delete(id);
      });
      m.fighters.forEach(f => {
        const old = rigs.get(f.id);
        if (old && old.characterId === f.character) { old.last = old.prev = null; old.cur = null; old.frame = -1; return; }
        if (old) { scene.remove(old.group); scene.remove(old.marker); scene.remove(old.arrow); const o = LR.render.charFx.has(old.characterId) ? LR.render.charFx.get(old.characterId) : null; if (o && o.dispose) o.dispose({ rig: old, scene }); }
        const rig = LR.render.buildRig(LR.characters.get(f.character));
        rig.group.remove(rig.marker); scene.add(rig.marker); rig.group.remove(rig.arrow); scene.add(rig.arrow);
        scene.add(rig.group); rigs.set(f.id, rig);
        rig.fxState = LR.render.charFx.has(f.character) ? (LR.render.charFx.get(f.character).init({ rig, def: LR.characters.get(f.character), scene, fx }) || {}) : null;
      });
    }

    /* ---------------- fighters ---------------- */
    const tmpC = new THREE.Color(), RED = new THREE.Color(0xff3b30), WHITE = new THREE.Color(0xffffff);
    function drawFighters(m, alpha, dt, evs) {
      const cut = m.cutscene;
      for (const f of m.fighters) {
        const def = LR.characters.get(f.character), rig = rigs.get(f.id), inCut = cut && cut.owner === f.id;
        /* interpolate between the last two simulation steps */
        if (rig.frame !== m.frame) {
          rig.prev = rig.last; rig.last = { x: f.x, y: f.y, z: f.z, ang: f.ang }; rig.frame = m.frame;
          if (!rig.prev || Math.hypot(rig.last.x - rig.prev.x, rig.last.y - rig.prev.y, rig.last.z - rig.prev.z) > 3) rig.prev = rig.last;
        }
        const a = rig.prev, b = rig.last, al = Math.max(0, Math.min(1, alpha));
        const x = a.x + (b.x - a.x) * al, y = a.y + (b.y - a.y) * al, z = a.z + (b.z - a.z) * al;
        let dang = b.ang - a.ang; while (dang > PI) dang -= 2 * PI; while (dang < -PI) dang += 2 * PI;
        const ang = a.ang + dang * al; rig.ix = x; rig.iy = y; rig.iz = z;

        const alive = LR.sim.alive(f);
        rig.group.visible = alive;                       // spawn protection never hides the body (a strobing model read as 'invisible players'); it pulses a glow below instead
        rig.marker.visible = alive; rig.arrow.visible = alive && f.id === localId;

        const c = LR.render.animate(rig, f, def, m, dt, cut);
        const cf = def.ultimate.chargeFrames;           // only the generic charge-burst ultimate swells the body; custom 'ult' states (cannon) don't
        const scl = def.appearance.scale * (f.state === 'ult' && cf ? 1 + (cf - f.ult) / cf * .4 : 1) * ((f.p && f.p.giant) || 1);   // f.p.giant: an ultimate's cosmetic growth (White's Poopocalypse)
        rig.group.scale.setScalar(scl);
        rig.group.rotation.set(c.tumble - c.lie * PI / 2, ang + c.spin, 0);
        /* tumble / flips rotate around the body centre, not the feet */
        const ox = c.tumble ? -Math.sin(c.tumble) * Math.sin(ang) * scl : 0, oz = c.tumble ? -Math.sin(c.tumble) * Math.cos(ang) * scl : 0, oy = c.tumble ? (1 - Math.cos(c.tumble)) * scl : 0;
        rig.group.position.set(x + ox + Math.sin(ang) * c.slide * scl, y + oy + c.drop * scl + ((f.p && f.p.lift) || 0), z + oz + Math.cos(ang) * c.slide * scl);   // f.p.lift: a cosmetic hover (Red's 'Higher')

        /* body colour feedback: hit flash, charge heat, ultimate, dodge */
        const CC = f.state === 'charge' && LR.sim.chargeCfg ? LR.sim.chargeCfg(def, !!f.chargeAir) : LR.balance.charge;
        const glow = def.appearance.glow, cs = f.state === 'charge' ? Math.min(1, f.chargeT / CC.max) : 0, cFull = cs >= 1, acc = LR.accentOf(def);
        if (f.state === 'ult' && cf) { rig.bodyMat.emissive.setHex(0xffcc00); rig.bodyMat.emissiveIntensity = .6; }
        else if ((f.hitstop > 0 && f.state === 'hitstun') || rig.hitFlash > 0) { rig.bodyMat.emissive.setHex(0xffffff); rig.bodyMat.emissiveIntensity = .95; if (rig.hitFlash > 0) rig.hitFlash--; }   // struck: brief white flash
        else if (f.state === 'shield_break') { rig.bodyMat.emissive.setHex(0x444444); rig.bodyMat.emissiveIntensity = .5; }
        else if (cs > 0) { rig.bodyMat.emissive.setHex(cFull ? (m.frame % 6 < 3 ? 0xffffff : acc) : f.chargeT >= CC.threshold ? acc : 0x884400); rig.bodyMat.emissiveIntensity = cFull ? .95 : .2 + cs * .65; }   // character-coloured charge glow; MAX = white/colour strobe
        else if (f.state === 'dodge' && f.inv > 0) { rig.bodyMat.emissive.setHex(0x7fe0ff); rig.bodyMat.emissiveIntensity = .55; }
        else if (f.blink > 0) { rig.bodyMat.emissive.setHex(0xffffff); rig.bodyMat.emissiveIntensity = Math.floor(f.blink / 5) % 2 ? .45 : .08; }   // spawn protection: soft white pulse, body stays visible
        else if (glow) { rig.bodyMat.emissive.setHex(LR.accentOf(def)); rig.bodyMat.emissiveIntensity = glow.intensity; }
        else { rig.bodyMat.emissive.setHex(0); rig.bodyMat.emissiveIntensity = 1; }

        /* shield bubble: shrinks and turns red as durability drains; bright flash in the perfect window */
        const dur = Math.max(0, f.sh / def.shield.max);
        rig.shield.visible = f.shOn;
        if (f.shOn) {
          rig.shield.material.color.setHex(def.appearance.shieldColor != null ? def.appearance.shieldColor : LR.accentOf(def)).lerp(RED, 1 - Math.min(1, dur * 1.2));
          const perfect = f.shieldT < LR.balance.shield.perfect && f.perfectOk;
          rig.shield.material.opacity = perfect ? .7 : .2 + .22 * dur + Math.sin(m.frame * .3) * .03; if (perfect) rig.shield.material.color.copy(WHITE);
          rig.shield.scale.setScalar(.55 + .45 * dur);
        }
        /* heavy-charge aura */
        rig.aura.visible = cs > 0 && f.chargeT >= 6;
        if (rig.aura.visible) {
          const full = cFull;
          rig.aura.material.color.setHex(0xffaa22).lerp(tmpC.setHex(acc), cs); rig.aura.material.opacity = (.1 + .25 * cs) * (full ? .7 + .3 * Math.sin(m.frame) : 1);
          rig.aura.scale.setScalar(.8 + cs * .5 + Math.sin(m.frame * .4) * .03);
        }
        /* shield-break stars circle the head */
        rig.stars.visible = f.state === 'shield_break';
        if (rig.stars.visible) rig.stars.children.forEach((s, i) => { const t = m.frame * .12 + i * 2.094; s.position.set(Math.cos(t) * .45, Math.sin(m.frame * .2 + i) * .05, Math.sin(t) * .45); s.rotation.y += .1; });

        /* ground marker / readability ring and local-player arrow */
        const fl = LR.sim.floorBelow(m, f);
        rig.marker.visible = alive && fl > -1e8 && f.y - fl < 14;
        if (rig.marker.visible) {
          rig.marker.position.set(x, fl + .04, z); const k = Math.max(.5, 1 - (f.y - fl) * .04); rig.marker.scale.setScalar(k * (f.id === localId ? 1.1 : .95));
          rig.marker.material.opacity = f.id === localId ? .95 : .6;
        }
        rig.arrow.position.set(x, y + 2.55 * def.appearance.scale + Math.sin(m.frame * .1) * .08, z); rig.arrow.rotation.y = m.frame * .05;

        /* character-specific per-frame extras (flames, props in the world, status meshes) */
        if (rig.fxState) guard('fighter ' + f.character, () => LR.render.charFx.get(f.character).frame({ rig, state: rig.fxState, def, f, m, fx, scene, dt, x, y, z, ang, scl, c, cut, alive, localId, evs }));

        /* continuous trails */
        const speed = Math.hypot(f.kx, f.kz) + Math.abs(f.vy);
        if (alive && f.launched && f.state === 'hitstun' && speed > .22 && f.hitstop === 0) {
          fx.puff(x, y + 1, z, 0xd8dce6, .22 + speed * .3, .45, .3); fx.puff(x, y + 1, z, f.critT > 0 ? acc : 0xffa040, .16 + speed * .25, .3, 0);   // smoke trail (+ a coloured core after a finishing blow)
          if ((speed > .55 || f.critT > 0) && (LR.settings.impactFx == null ? 1 : LR.settings.impactFx) > 0) { const l = Math.hypot(f.kx, f.vy, f.kz) || 1; for (let k = 0; k < 2; k++) fx.streak(x + (Math.random() - .5) * .8, y + .5 + Math.random() * 1.2, z + (Math.random() - .5) * .8, f.kx / l, f.vy / l, f.kz / l, 1.6 + speed * 2.5, f.critT > 0 ? 0xffe14a : 0xffffff); }   // speed lines on extreme launches
        }
        if (alive && f.sprinting && f.ground && m.frame % 4 === 0) fx.puff(x, y + .1, z, 0xcfd3e6, .14, .3, .2);
        if (alive && f.state === 'slam' && f.act && f.act.phase === 'dive') fx.puff(x, y + 1, z, 0xffe9a8, .3, .25, 0);
        if (alive && f.state === 'dodge' && f.inv > 0) fx.puff(x, y + 1, z, LR.accentOf(def), .35, .25, 0);
        /* charging: energy is drawn IN from around the fighter, faster and denser as the charge grows */
        if (alive && cs > 0 && f.chargeT >= 4) {
          const every = cs > .66 ? 1 : cs > .33 ? 2 : 3;
          if (m.frame % every === 0) for (let k = 0; k < (cFull ? 2 : 1); k++) { const a = Math.random() * 6.283, r = 1.3 + Math.random() * .6, hy = y + .6 + Math.random() * 1.2; fx.burst(x + Math.cos(a) * r, hy, z + Math.sin(a) * r, 1, { color: [acc, 0xffffff, 0xffd27a], speed: .3, dirX: -Math.cos(a), dirZ: -Math.sin(a), bias: 3 + cs * 3, size: .06 + cs * .06, life: .3, grav: -1.5 }); }
          if (cFull && m.frame % 18 === 0) fx.ring('sphere', x, y + 1, z, acc, .9, 1.6, .3, .35);
        }
        /* swing arcs on the first active frame of every melee move (bigger and brighter for heavies) */
        if (alive && f.state === 'attack' && f.act && f.act.move && f.act.move.hit && f.act.t === f.act.move.windup + 1) {
          const a = f.act, mv = a.move, R = (mv.hit.range || 2.4) * (def.stats.reach || 1), hv = a.kind === 'heavy', col = hv ? acc : 0xffffff, I = LR.settings.impactFx == null ? 1 : LR.settings.impactFx;
          if (I > 0) {
            if (mv.id === 'heavy_up') fx.arc(x, y + 1.3, z, ang, R * .8, col, .26, 2.6, Math.PI / 2);
            else if (mv.id === 'heavy_down') fx.arc(x, y + .35, z, ang, R, col, .3, 6.2);
            else if (mv.id === 'air_heavy') fx.arc(x, y + .9, z, ang, R * .8, col, .26, 2.4, -Math.PI / 2.4);
            else if (mv.hit.shape !== 'sphere') fx.arc(x, y + 1.05, z, ang, R * (hv ? 1 : .85), col, hv ? .26 : .16, hv ? 2.8 : 2);
          }
        }
        if (alive && f.state === 'ult' && cf && m.frame % 2 === 0) fx.burst(x, y + .3, z, 2, { color: 0xffe14a, speed: 2, up: 2, size: .1, life: .5, grav: -2 });
      }
    }

    /* developer view (Settings > Gameplay, or F9): green = hurtboxes, red = active hitboxes, yellow = sweet spot, grey = wind-up.
       A pool of unit circles (LineLoops) is positioned each frame; nothing is allocated while it runs. */
    const DBG = { group: new THREE.Group(), pool: [], used: 0, circle: null };
    scene.add(DBG.group);
    function dbgCircle(x, y, z, r, color, opacity) {
      if (!DBG.circle) { const pts = []; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a))); } DBG.circle = new THREE.BufferGeometry().setFromPoints(pts); }
      let L = DBG.pool[DBG.used];
      if (!L) { L = new THREE.LineLoop(DBG.circle, new THREE.LineBasicMaterial({ transparent: true, depthTest: false })); L.renderOrder = 999; DBG.pool.push(L); DBG.group.add(L); }
      DBG.used++; L.visible = true; L.position.set(x, y, z); L.scale.set(r, 1, r); L.material.color.setHex(color); L.material.opacity = opacity == null ? .9 : opacity;
    }
    function drawHitboxes(m) {
      DBG.used = 0;
      if (LR.settings.showHitboxes) for (const f of m.fighters) {
        if (!LR.sim.alive(f)) continue;
        const def = LR.sim.defOf(f), hr = .5 + (f.bodyR || 0), inv = f.inv > 0;
        for (const h of [.05, .9, 1.8]) dbgCircle(f.x, f.y + h, f.z, hr, inv ? 0x7fe0ff : 0x3ddc84, inv ? .4 : .8);     // hurtbox (blue = invulnerable)
        const a = f.act;
        if (f.state === 'attack' && a && a.move && a.move.hit) {
          const H = a.move.hit, R = H.range * (def.stats.reach || 1), active = a.t > a.move.windup && a.t <= a.move.windup + a.move.active, col = active ? 0xff3355 : 0x888888;
          dbgCircle(f.x, f.y + .9, f.z, R, col, active ? 1 : .5);
          dbgCircle(f.x, f.y + .9 + (H.above != null ? H.above : H.vertical) * .9, f.z, R * .7, col, .5);
          dbgCircle(f.x, f.y + .9 - H.vertical * .9, f.z, R * .7, col, .5);
          if (a.kind === 'heavy' && H.sweet !== false) dbgCircle(f.x, f.y + .9, f.z, R * LR.balance.spots.sweet.within, 0xffe14a, active ? 1 : .4);
        }
      }
      for (let i = DBG.used; i < DBG.pool.length; i++) DBG.pool[i].visible = false;
    }

    /* one broken effect must never stop the frame: before this, an exception in any character/entity visual skipped
       renderer.render(), freezing the 3D view while the HTML name tags kept moving ("invisible players"). Logged once per source. */
    const guardSeen = new Set();
    function guard(src, fn) { try { fn(); } catch (e) { if (!guardSeen.has(src)) { guardSeen.add(src); console.error('[render] ' + src + ' failed:', e); } if (LR.render.onGuardError) LR.render.onGuardError(src, e); } }
    LR.render.guardErrors = guardSeen;
    function drawEntities(m, dt) {
      const seen = new Set();
      for (const e of m.entities) {
        seen.add(e.id);
        let mesh = ents.get(e.id);
        if (!mesh) { mesh = LR.render.visuals.get(e.visual.id)(e); scene.add(mesh); ents.set(e.id, mesh); }
        mesh.position.set(e.x, e.y, e.z);
        if (mesh.userData.update) guard('entity ' + e.visual.id, () => mesh.userData.update(e, { m, fx, dt, frame: m.frame }));
        else if (e.visual.spin) { mesh.rotation.x = e.age * e.visual.spin.x; mesh.rotation.z = e.age * e.visual.spin.z; }
        else mesh.rotation.y = e.yaw;
      }
      ents.forEach((mesh, id) => { if (!seen.has(id)) { if (mesh.userData.dispose) mesh.userData.dispose(); scene.remove(mesh); ents.delete(id); } });
    }

    /* alpha = how far we are between the last two sim steps (0..1); dt = real seconds since last draw */
    function draw(m, events, alpha, dt, cine) {
      if (m !== lastMatch) reset(m, localId);
      handleEvents(m, events); if (farm) { farm.handleEvents(events, m, fx); if (!farmDirty) for (const e of events) if (e.type === 'prop_break' || e.type === 'farm_warn') { farmDirty = true; break; } }
      drawFighters(m, alpha, dt, events); drawEntities(m, dt); fx.update(dt); guard('hitbox view', () => drawHitboxes(m));

      if (!isFinite(shock.v)) shock.v = 0;
      const amt = shock.v * S.shake; shock.v *= Math.pow(.85, dt * 60); if (shock.v < .01) shock.v = 0;
      let cut = null;
      if (m.cutscene) { const f = m.fighters[m.cutscene.owner]; cut = { f, t: m.cutscene.t, cfg: LR.characters.get(f.character).ultimate.cutscene }; }
      const lf = m.fighters[localId], lr = rigs.get(localId);
      if (cine && cine.pos) {
        cam.position.set(cine.pos[0], cine.pos[1], cine.pos[2]); cam.lookAt(cine.look[0], cine.look[1], cine.look[2]); cineWas = true;
        const fv = cine.fov || S.fov; if (Math.abs(cam.fov - fv) > .01) { cam.fov = fv; cam.updateProjectionMatrix(); }
        if (cine.clean) rigs.forEach(r => { r.marker.visible = false; r.arrow.visible = false; });
        if (cine.only) rigs.forEach((r, id) => { if (!cine.only.has(id)) r.group.visible = false; });       // cinematics: show only the fighters in the shot       // menu backgrounds / victory shot: no player markers
      }       // match-intro flyover
      else {
        if (cineWas) { camRig.snap(); cineWas = false; }
        camRig.update({
          focus: { x: lr.ix, y: lr.iy, z: lr.iz, alive: lf.stocks > 0 },
          foes: m.fighters.filter(o => o.id !== localId && o.stocks > 0), view, S,
          shake: { x: (Math.random() - .5) * amt, y: (Math.random() - .5) * amt }, cut, dt
        });
      }
      if (farm) farm.update(m, dt, { x: cam.position.x, y: cam.position.y, z: cam.position.z }, { x: lr.ix, y: lr.iy + 1, z: lr.iz });
      renderer.render(scene, cam);
    }

    /* world point -> normalised screen position for HUD anchoring (player indicators, floating numbers); `front` = in front of the camera */
    const pv = new THREE.Vector3();
    function project(x, y, z) { pv.set(x, y, z); pv.project(cam); return { x: (pv.x + 1) / 2, y: (1 - pv.y) / 2, front: pv.z < 1 }; }

    return { canvas: renderer.domElement, reset, draw, resize, project, applySettings, scene, fx, rigs, cam };
  };
})();
