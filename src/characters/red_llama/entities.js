/* ==== characters/red_llama/entities.js — Red Llama's world objects and event effects (BROWSER) ====
   Entity visuals (what the simulation's `visual.id` means for Red):
     yarn_ball   a ball of red yarn with a trailing strand (bigger / glowing when empowered)     turnip      purple-white turnip with leaves (big = giant, wrapped = in yarn)
     sport_ball  football / basketball / baseball / hockey puck / soccer ball                    corn_kernel / corn_cob   the barrage (cartoon corn; kernels pop on the floor)
     corn_pile   the slippery piles of corn the barrage leaves behind
   Event effects: yarn throws / hits / tangles / bursts / bounces, turnips, sports, bumper-car trail + tire marks, Yarn Meter level-ups,
   the whole ultimate (speaker, the rise, cheeks, cartoon corn stream, beat pulse, Cornpocalypse flash, slow motion).
   K.tick (called once per frame from the owner's charFx) runs the cosmetic corn pool, tire marks and the slow-motion ramp.
   Nothing here is read by the simulation. Everything is pooled / cached. Visual look is UNVERIFIED by execution (no GPU / browser). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.redKit, C = K.C, PI = Math.PI, TAU = K.TAU, H = K.H;
  const { clamp, lerp, ease, part, parts, std, add, SPH, BOX, CYL, TOR } = K;
  const rnd = () => Math.random(), YC = [C.YARN, C.YARN2, 0xffffff], CC = [C.CORN, C.CORN2, C.CORND, C.HUSK];

  /* ---------------------------------------------------------------- projectiles */
  R.visuals.register('yarn_ball', e => {
    const v = e.visual, root = new THREE.Group(), r = v.size || .4;
    const ball = new THREE.Mesh(SPH(), new THREE.MeshStandardMaterial({ map: K.yarnTex(), roughness: .95 })); ball.scale.setScalar(r); root.add(ball);
    const knot = part(['sph', C.YARN2, .12, .12, .12, r * .9, r * .3, 0]); root.add(knot);
    const glow = new THREE.Mesh(SPH(), add(C.YARN2, v.emp ? .35 : v.lvl >= 2 ? .16 : 0)); glow.scale.setScalar(r * 1.35); root.add(glow);
    root.userData.update = (en, c) => {
      ball.rotation.set(en.age * v.spin, en.age * v.spin * .7, 0); knot.rotation.y = en.age * .2;
      if (c.frame % 2 === 0) c.fx.puff(en.x, en.y, en.z, YC[c.frame % 3], r * .35, .45, 0);                          // the unravelling trail
      if (v.emp && c.frame % 3 === 0) c.fx.burst(en.x, en.y, en.z, 1, { color: [C.YARN2, 0xffffff], speed: .8, size: .08, life: .4, grav: 0 });
    };
    root.userData.dispose = () => { ball.material.dispose(); glow.material.dispose(); };
    return root;
  });
  R.visuals.register('turnip', e => {
    const v = e.visual, root = new THREE.Group(), body = new THREE.Group(), s = v.big ? 1.9 : 1; root.add(body);
    parts([['sph', C.TURNIP, .21, .2, .21, 0, 0, 0], ['sph', C.TURNIP2, .215, .09, .215, 0, .1, 0], ['cone', C.TURNIP, .1, .24, .1, 0, -.22, 0, PI, 0, 0], ['cone', C.LEAF, .06, .26, .02, 0, .3, 0, 0, 0, .3], ['cone', C.LEAF, .06, .22, .02, .06, .28, 0, 0, 0, -.5], ['cone', C.LEAF, .06, .24, .02, -.05, .28, .03, .3, 0, .1]], body);
    if (v.wrapped) { parts([['tor', C.YARN, .25, .25, .25, 0, 0, 0, H, 0, 0], ['tor', C.YARN2, .25, .25, .25, 0, 0, 0, 0, 0, .8], ['tor', C.YARN, .25, .25, .25, 0, 0, 0, .4, H, 0]], body); }
    body.scale.setScalar(s);
    root.userData.update = (en, c) => { body.rotation.set(en.age * v.spin * 1.4, en.age * v.spin, en.age * v.spin * .6); if (c.frame % 3 === 0) c.fx.puff(en.x, en.y, en.z, v.wrapped ? C.YARN : C.TURNIP, .1 * s, .25, 0); };
    return root;
  });
  R.visuals.register('sport_ball', e => {
    const v = e.visual, root = new THREE.Group(), r = v.size || .3, b = new THREE.Group(); root.add(b);
    if (v.sport === 'football') parts([['sph', C.LEATHER, r * .72, r * .46, r * .46], ['box', C.WHITE, r * .05, r * .5, r * .06, 0, r * .24, 0, 0, 0, 0], ['box', C.WHITE, r * .5, r * .05, r * .06, 0, r * .0, r * .42]], b);
    else if (v.sport === 'basketball') parts([['sph', C.ORANGE, r, r, r], ['tor', C.BLK, r, r, r, 0, 0, 0, 0, 0, 0], ['tor', C.BLK, r, r, r, 0, 0, 0, H, 0, 0]], b);
    else if (v.sport === 'baseball') parts([['sph', C.WHITE, r * .8, r * .8, r * .8], ['tor', C.RED, r * .8, r * .8, r * .8, 0, 0, 0, H, 0, 0]], b);
    else if (v.sport === 'bowling') parts([['sph', 0x2a1a4a, r, r, r, 0, 0, 0, 0, 0, 0, { roughness: .15, metalness: .3 }], ['sph', 0x0a0a12, r * .14, r * .14, r * .1, -r * .3, r * .5, r * .78], ['sph', 0x0a0a12, r * .14, r * .14, r * .1, r * .1, r * .62, r * .76], ['sph', 0x0a0a12, r * .16, r * .16, r * .1, -r * .05, r * .3, r * .92]], b);
    else if (v.sport === 'tennis') parts([['sph', 0xd6ff3a, r, r, r], ['tor', 0xffffff, r * 1.0, r * 1.0, r * .2, 0, 0, 0, .5, 0, 0]], b);
    else if (v.sport === 'volleyball') parts([['sph', 0xffffff, r, r, r], ['tor', 0x2a6ad8, r, r, r * .25, 0, 0, 0, H, 0, 0], ['tor', 0xf2c14e, r, r, r * .25, 0, 0, 0, 0, H, 0], ['tor', 0x2a6ad8, r, r, r * .25, 0, 0, 0, 0, 0, H]], b);
    else parts([['sph', C.WHITE, r, r, r], ['sph', C.BLK, r * .3, r * .3, r * .3, r * .7, r * .3, 0], ['sph', C.BLK, r * .3, r * .3, r * .3, -r * .5, r * .5, r * .5], ['sph', C.BLK, r * .3, r * .3, r * .3, 0, -r * .8, r * .4]], b);
    root.userData.update = (en, c) => { b.rotation.set(en.age * .35, en.age * (v.sport === 'football' ? .5 : v.sport === 'bowling' ? .0 : .2), v.sport === 'bowling' ? en.age * .3 : en.age * .25); if (c.frame % 3 === 0) c.fx.puff(en.x, en.y, en.z, v.sport === 'hockey' ? 0xcfe8ff : 0xffffff, r * .3, .3, 0); };
    return root;
  });
  /* the TIDAL WAVE of corn: each segment is a heaving golden mound spraying kernels (the segments together form one wide wall) */
  R.visuals.register('corn_wave', e => {
    const v = e.visual || {}, root = new THREE.Group(), H0 = v.height || 3.4, mound = new THREE.Mesh(SPH(), new THREE.MeshStandardMaterial({ color: C.CORN, roughness: .7, emissive: C.CORN2, emissiveIntensity: .15 }));
    mound.scale.set(1.3, H0 * .5, 1.1); mound.position.y = H0 * .35; root.add(mound); const crest = new THREE.Mesh(SPH(), add(0xfff0a0, .5)); crest.scale.set(1.2, .35, 1.0); crest.position.y = H0 * .75; root.add(crest);
    root.userData.update = (en, c) => { const k = Math.min(1, en.age / 8) * Math.min(1, (en.life || 0) / 12); root.scale.setScalar(Math.max(.01, k)); root.rotation.y = en.yaw || 0; mound.scale.y = H0 * .5 * (1 + .1 * Math.sin(en.age * .5 + (v.k || 0)));
      if (c.frame % 2 === 0) c.fx.burst(en.x, en.y + H0 * .8, en.z, 3, { color: [C.CORN, C.CORN2, 0xffffff], speed: 2.5, up: 2.5, size: .09, life: .5, grav: 6 }); };
    root.userData.dispose = () => { mound.material.dispose(); crest.material.dispose(); };
    return root;
  });
  R.visuals.register('corn_kernel', e => {
    const root = new THREE.Group(); parts([['sph', C.CORN, .17, .26, .17], ['glow', C.CORN2, .22, .32, .22]], root);
    root.userData.update = (en) => { root.rotation.set(en.age * e.visual.spin * 2, en.age * e.visual.spin, 0); };
    return root;
  });
  R.visuals.register('corn_cob', e => {
    const root = new THREE.Group(), cob = new THREE.Group(); root.add(cob); cob.scale.setScalar(1.45);          // giant cobs (collision radius 2.1)
    const body = new THREE.Mesh(CYL(), new THREE.MeshStandardMaterial({ map: K.cornTex(), roughness: .6 })); body.scale.set(.5, 1.6, .5); body.rotation.z = H; cob.add(body);
    parts([['cone', C.HUSK, .52, .9, .52, -.92, 0, 0, 0, 0, H], ['cone', C.CORND, .5, .4, .5, .95, 0, 0, 0, 0, -H], ['cone', C.HUSK, .2, .8, .06, -1.1, .2, .1, 0, 0, 2.2]], cob);
    root.userData.update = (en, c) => { cob.rotation.set(en.age * e.visual.spin * 3, en.age * e.visual.spin, 0); if (c.frame % 2 === 0) c.fx.burst(en.x, en.y, en.z, 2, { color: CC, speed: 1.4, size: .1, life: .4, grav: 4 }); };
    root.userData.dispose = () => body.material.dispose();
    return root;
  });
  R.visuals.register('corn_pile', e => {
    const v = e.visual, root = new THREE.Group(); parts([['sph', C.CORN, v.radius * .9, .28, v.radius * .9, 0, 0, 0], ['sph', C.CORND, v.radius * .55, .25, v.radius * .55, .2, .08, .1], ['glow', C.CORN2, v.radius, .06, v.radius, 0, .12, 0]], root);
    for (let i = 0; i < 6; i++) root.add(part(['sph', i % 2 ? C.CORN2 : C.CORN, .09, .14, .09, Math.cos(i * 1.7) * v.radius * .6, .24, Math.sin(i * 1.7) * v.radius * .6]));
    root.userData.update = (en) => { root.scale.setScalar(Math.max(.001, ease(clamp(en.age / 10, 0, 1)) * clamp(en.life / 40, 0, 1))); };
    return root;
  });

  /* ---------------------------------------------------------------- hit effect recipes */
  const HF = R.hitFx;
  HF.yarn_1 = { n: 5, c: YC, size: .08, ring: .7, rc: C.YARN2 }; HF.yarn_2 = { n: 8, c: YC, size: .1, ring: 1.0, rc: C.YARN2 }; HF.yarn_3 = { n: 14, c: YC, size: .13, ring: 1.8, rc: C.YARN };
  HF.yarn_big = { n: 30, c: YC.concat([C.GOLD]), size: .18, ring: 3.2, rc: C.YARN2 }; HF.yarn_burst = { n: 20, c: YC, size: .13, ring: 3.2, rc: C.YARN2 };
  HF.turnip = { n: 8, c: [C.TURNIP, C.TURNIP2, C.LEAF], size: .1, ring: 1.0, rc: C.TURNIP }; HF.turnip_big = { n: 20, c: [C.TURNIP, C.TURNIP2, C.LEAF, 0xffffff], size: .16, ring: 2.4, rc: C.TURNIP2 };
  HF.yarn_flail = { n: 22, c: YC.concat([C.GOLD]), size: .15, ring: 2.6, rc: C.YARN2 }; HF.corn_vomit = { n: 3, c: [C.CORN, C.CORN2], size: .07, ring: .4, rc: C.CORN }; HF.tackle = { n: 18, c: [0xffffff, C.RED2, C.GOLD], size: .14, ring: 2.4, rc: 0xffffff };
  HF.corn_wave = { n: 34, c: [C.CORN, C.CORN2, 0xffffff], size: .16, ring: 3.2, rc: C.CORN };
  ['football', 'basketball', 'baseball', 'soccer', 'bowling', 'tennis', 'volleyball'].forEach(k => { HF['sport_' + k] = { n: k === 'bowling' ? 26 : k === 'tennis' ? 8 : 14, c: [0xffffff, C.GOLD, C.RED2], size: k === 'bowling' ? .18 : .12, ring: k === 'bowling' ? 3 : 1.8, rc: C.GOLD }; });
  HF.sport = { n: 14, c: [0xffffff, C.GOLD, C.RED2], size: .12, ring: 1.8, rc: C.GOLD }; HF.dui = { n: 18, c: [C.RED2, C.GOLD, 0xffffff, 0xcccccc], size: .15, ring: 2.4, rc: C.RED2 };
  HF.corn = { n: 4, c: CC, size: .07, ring: .5, rc: C.CORN }; HF.cob = { n: 22, c: CC, size: .15, ring: 2.6, rc: C.CORN }; HF.cornpocalypse = { n: 40, c: CC.concat([0xffffff]), size: .22, ring: 5, rc: C.CORN2 };

  /* ---------------------------------------------------------------- cosmetic pools + slow motion (ticked from the owner's charFx) */
  const pool = { scene: null, mesh: null, n: 0, p: [], tires: [], dum: null }, SL = { until: 0, from: 0, k: 1 };
  const CAP = 320;
  function ensurePool(scene) {
    if (pool.scene === scene && pool.mesh) return true;
    try {
      if (pool.mesh && pool.scene) pool.scene.remove(pool.mesh);
      pool.scene = scene; pool.p = []; pool.dum = new THREE.Object3D();
      if (!THREE.InstancedMesh) { pool.mesh = null; return false; }
      pool.mesh = new THREE.InstancedMesh(SPH(), new THREE.MeshBasicMaterial({ color: C.CORN }), CAP); pool.mesh.frustumCulled = false; pool.mesh.count = 0; scene.add(pool.mesh); return true;
    } catch (e) { pool.mesh = null; return false; }
  }
  K.spawnCorn = function (c, ev) {
    const n = Math.min(14, Math.max(2, ev.n >> 1));
    if (!ensurePool(c.scene)) { c.fx.burst(ev.x, ev.y, ev.z, Math.min(6, n), { color: CC, speed: 6, size: .12, life: .5, grav: 8, dirX: ev.dx, dirZ: ev.dz, bias: 9 }); return; }
    for (let i = 0; i < n && pool.p.length < CAP; i++) {
      const sp = 5 + rnd() * 8 + ev.k * 4, a = (rnd() - .5) * (.5 + ev.k * .3);
      const dx = ev.dx * Math.cos(a) - ev.dz * Math.sin(a), dz = ev.dx * Math.sin(a) + ev.dz * Math.cos(a);
      pool.p.push({ x: ev.x, y: ev.y, z: ev.z, vx: dx * sp, vy: 1 + rnd() * 4, vz: dz * sp, life: .7 + rnd() * .5, s: .05 + rnd() * .06, r: rnd() * 6 });
    }
  };
  K.tireMark = function (c, ev) {
    try {
      if (!c.scene) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(.5, .9), new THREE.MeshBasicMaterial({ map: K.footprint(), transparent: true, opacity: .55, depthWrite: false }));
      m.rotation.set(-H, 0, Math.atan2(ev.dx, ev.dz)); m.position.set(ev.x, Math.max(.06, ev.air ? 0 : ev.y + .06), ev.z); c.scene.add(m); pool.tires.push({ m, t: 0, scene: c.scene });
      if (pool.tires.length > 24) { const o = pool.tires.shift(); o.scene.remove(o.m); }
    } catch (e) { /* cosmetic */ }
  };
  K.slowMo = function (ms) { SL.until = performance.now() + ms; SL.from = performance.now(); };
  let lastTick = -1;
  K.tick = function (m, dt, scene) {
    if (m.frame === lastTick) return; lastTick = m.frame;
    /* slow motion: dip to 0.28x for `ms`, then ease back; always reset when the match is over */
    const now = performance.now(); let want = 1;
    if (m.over) { SL.until = 0; }
    else if (SL.until > now) want = .28; else if (SL.until > 0 && now < SL.until + 500) want = .28 + .72 * ((now - SL.until) / 500); else SL.until = 0;
    if (LR.timeScale != null || want !== 1) LR.timeScale = want;
    /* corn pool */
    if (pool.mesh && pool.scene === scene) {
      const d = pool.dum, g = m.arena && m.arena.floorY != null ? m.arena.floorY : 0;
      for (let i = pool.p.length - 1; i >= 0; i--) {
        const q = pool.p[i]; q.life -= dt; q.vy -= 14 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        if (q.y < g + .06) { q.y = g + .06; q.vy = Math.abs(q.vy) * .35; q.vx *= .6; q.vz *= .6; }
        if (q.life <= 0) pool.p.splice(i, 1);
      }
      pool.mesh.count = pool.p.length;
      for (let i = 0; i < pool.p.length; i++) { const q = pool.p[i]; d.position.set(q.x, q.y, q.z); d.rotation.set(q.r += dt * 6, q.r, 0); d.scale.set(q.s, q.s * 1.5, q.s); d.updateMatrix(); pool.mesh.setMatrixAt(i, d.matrix); }
      if (pool.mesh.instanceMatrix) pool.mesh.instanceMatrix.needsUpdate = true;
    }
    for (let i = pool.tires.length - 1; i >= 0; i--) { const o = pool.tires[i]; o.t += dt; o.m.material.opacity = .55 * (1 - o.t / 3); if (o.t > 3) { o.scene.remove(o.m); o.m.material.dispose(); pool.tires.splice(i, 1); } }
  };
  K.reset = function (scene) { SL.until = 0; if (LR.timeScale != null) LR.timeScale = 1; if (pool.mesh && pool.scene) { pool.scene.remove(pool.mesh); pool.mesh = null; } pool.p = []; pool.tires.forEach(o => o.scene.remove(o.m)); pool.tires = []; };

  /* ---------------------------------------------------------------- events */
  const on = R.onEvent, ring = (c, x, y, z, col, a, b, l, o) => c.fx.ring('ground', x, Math.max(.06, y + .08), z, col, a, b, l, o);
  on('yarn_throw', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, ev.heavy ? 14 : 4, { color: YC, speed: ev.heavy ? 4 : 2, size: .1, life: .4, grav: 2, dirX: ev.dx, dirZ: ev.dz, bias: 5 }); if (ev.emp) c.fx.ring('sphere', ev.x, ev.y, ev.z, C.YARN2, .3, 2, .3, .5); });
  on('yarn_hit', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 6, { color: YC, speed: 3, size: .09, life: .5, grav: 1.5 }); });
  on('yarn_tangle', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y, ev.z, C.YARN, .4, 1.6, .5, .55); c.fx.burst(ev.x, ev.y, ev.z, 12, { color: YC, speed: 1.6, size: .12, life: .8, grav: -.3, spread: 1.4 }); });
  on('yarn_empower', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.YARN2, .4, 3, .4, .6); c.fx.burst(ev.x, ev.y + 1.2, ev.z, 20, { color: YC.concat([C.GOLD]), speed: 5, size: .11, life: .6, grav: 1 }); });
  on('yarn_burst', (ev, c) => { c.shock.v = Math.max(c.shock.v, .18); ring(c, ev.x, ev.y, ev.z, C.YARN2, .6, ev.radius, .4, .55); c.fx.burst(ev.x, ev.y, ev.z, 24, { color: YC, speed: 7, size: .14, life: .7, grav: 3 }); });
  on('turnips_windup', (ev, c) => { ring(c, ev.x, ev.y, ev.z, ev.empowered ? C.GOLD : C.YARN2, 2.6, .6, ev.frames / 60, .5); });
  ['yarn', 'turnip', 'ball', 'corn', 'cob'].forEach(k => {
    on(k + '_bounce', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, k === 'cob' ? 10 : 3, { color: k === 'corn' || k === 'cob' ? CC : k === 'turnip' ? [C.TURNIP, C.LEAF] : YC, speed: 2.4, up: 1.4, size: .08, life: .3, grav: 6 }); });
    on(k + '_pop', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, k === 'cob' ? 16 : 5, { color: k === 'corn' || k === 'cob' ? CC : k === 'turnip' ? [C.TURNIP, C.LEAF] : YC, speed: 3.2, up: 1.2, size: .1, life: .5, grav: 5 }); });
  });
  on('turnip_start', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.TURNIP, .4, 1.8, .3, .4); });
  on('sport_launch', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 8, { color: [0xffffff, C.GOLD], speed: 3, size: .09, life: .3, grav: 1, dirX: ev.dx, dirZ: ev.dz, bias: 6 }); });
  on('bat_swing', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y, ev.z, 0xffffff, .3, 2.4, .25, .6); c.fx.burst(ev.x, ev.y, ev.z, 12, { color: [0xffffff, C.WOOD], speed: 6, size: .1, life: .4, grav: 2 }); });
  on('sport_hit', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 10, { color: [0xffffff, C.GOLD], speed: 4, size: .1, life: .4, grav: 2 }); });
  on('dui_trail', (ev, c) => { K.tireMark(c, ev); c.fx.puff(ev.x, ev.y + .15, ev.z, 0xcccccc, .25, .5, .2); });
  on('yarn_level', (ev, c) => { if (!ev.up) return; c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, C.YARN2, .5, 2 + ev.level, .4, .55); ring(c, ev.x, ev.y, ev.z, C.RED2, .6, 2.4 + ev.level, .45, .5); c.fx.burst(ev.x, ev.y + 1, ev.z, 8 + ev.level * 4, { color: YC.concat([C.GOLD]), speed: 3.5, size: .1, life: .6, grav: 1 }); });
  on('touchdown', (ev, c) => { c.fx.burst(ev.x, ev.y + 2, ev.z, 26, { color: [C.RED2, C.GOLD, 0xffffff, C.CORN], speed: 6, up: 5, size: .13, life: 1, grav: 5 }); c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.GOLD, .4, 3, .5, .6); });
  on('fist_pump', (ev, c) => { c.fx.burst(ev.x, ev.y + 2.4, ev.z, 8, { color: [C.RED2, C.GOLD, 0xffffff], speed: 3, up: 3, size: .09, life: .6, grav: 5 }); });

  /* ---- Higher Than Corn ---- */
  const U = K.ult;
  on('cutscene_start', (ev, c) => { if (ev.character === K.ID) { U.owner = ev.owner; U.last = c.m.frame; } });
  on('speaker_up', (ev, c) => { c.shock.v = Math.max(c.shock.v, .25); c.fx.ring('ground', ev.x, ev.y + .1, ev.z, C.RED2, .5, 4.5, .6, .5); c.fx.burst(ev.x, ev.y + 2.8, ev.z, 20, { color: [C.RED2, C.GOLD, 0xffffff], speed: 4, size: .12, life: .6, grav: 1 }); });
  on('cheeks', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.8, ev.z, C.CORN, .2, 1.4, .4, .5); });
  on('eyes', (ev, c) => { c.shock.v = Math.max(c.shock.v, .3); });
  on('ult_beat', (ev, c) => { U.beatT = c.m.frame; U.beat = ev.i; U.last = c.m.frame; });
  on('corn_start', (ev, c) => { U.owner = ev.id; U.last = c.m.frame; c.shock.v = Math.max(c.shock.v, .6); c.fx.ring('ground', ev.x, ev.y + .1, ev.z, C.CORN, .5, 5, .5, .6); K.spawnCorn(c, { x: ev.x, y: ev.y + 1.6, z: ev.z, dx: 0, dz: 1, n: 24, k: 0 }); });
  on('corn_stream', (ev, c) => { U.last = c.m.frame; K.spawnCorn(c, ev); if (ev.t % 8 === 0) c.fx.burst(ev.x, ev.y, ev.z, 2, { color: CC, speed: 3, size: .13, life: .5, grav: 6, dirX: ev.dx, dirZ: ev.dz, bias: 5 }); });
  on('cob_launch', (ev, c) => { c.shock.v = Math.max(c.shock.v, .2); c.fx.burst(ev.x, ev.y, ev.z, 14, { color: CC, speed: 5, size: .16, life: .5, grav: 4, dirX: ev.dx, dirZ: ev.dz, bias: 8 }); });
  on('corn_pile', (ev, c) => { c.fx.burst(ev.x, ev.y + .3, ev.z, 8, { color: CC, speed: 2.5, up: 2, size: .1, life: .6, grav: 6 }); });
  on('corn_stop', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.5, ev.z, 20, { color: CC, speed: 3, size: .12, life: .8, grav: 5 }); });
  on('deep_breath', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.4, ev.z, 0xffffff, 2.2, .5, .7, .35); });
  on('cornpocalypse_warn', (ev, c) => { ring(c, ev.x, ev.y, ev.z, 0xffd23a, ev.radius * .35, ev.radius, ev.frames / 60, .5); ring(c, ev.x, ev.y, ev.z, 0xff4a52, ev.radius, ev.radius * .98, ev.frames / 60, .4); });
  on('cornpocalypse', (ev, c) => {
    U.flash = 1; c.shock.v = Math.max(c.shock.v, 1); K.slowMo(1000);
    ring(c, ev.x, ev.y, ev.z, 0xffffff, .5, ev.radius * 1.2, .6, .85); ring(c, ev.x, ev.y, ev.z, C.CORN, .4, ev.radius * 1.5, .9, .6); c.fx.ring('sphere', ev.x, ev.y + 2, ev.z, C.CORN2, .6, ev.radius * 1.3, .8, .5);
    c.fx.burst(ev.x, ev.y + 1.5, ev.z, 100, { color: CC.concat([0xffffff]), speed: 14, size: .26, life: 1.4, grav: 5, up: 4, spread: .9 });
  });
  on('corn_wave', (ev, c) => { if (ev.k <= 1 && c.m.frame % 2 === 0) for (let i = 0; i < 5; i++) { const a = rnd() * TAU; c.fx.burst(ev.x + Math.cos(a) * ev.radius, ev.y + .5, ev.z + Math.sin(a) * ev.radius, 1, { color: CC, speed: 4, up: 4, size: .2, life: .7, grav: 8 }); } });
  on('red_celebrate', (ev, c) => { c.fx.burst(ev.x, ev.y + 2.4, ev.z, 20, { color: [C.RED2, C.GOLD, C.CORN, 0xffffff], speed: 5, up: 4, size: .12, life: .9, grav: 5 }); });
  on('ult_music', (ev, c) => { if (!ev.on && ev.owner === U.owner) { U.last = -99; } });
})();

(function () {
  const LR = globalThis.LR, R = LR.render, on = R.onEvent;
  on('red_ascend', (ev, c) => { c.fx.ring('ground', ev.x, (ev.y || 0) + .08, ev.z, 0xff4a52, .5, 3.2, .6, .7); c.fx.burst(ev.x, ev.y + .5, ev.z, 20, { color: [0xffd24a, 0xff4a52, 0xffffff], speed: 2, up: 3, size: .1, life: .8, grav: -1 }); });
  on('corn_tidal', (ev, c) => { c.fx.ring('ground', ev.x, (ev.y || 0) + .08, ev.z, 0xffd24a, 1, ev.width * .6, .7, .8); if (c.shock) c.shock.v = Math.max(c.shock.v, .3); });
  on('football_tackle', (ev, c) => { c.fx.burst(ev.x, ev.y + .3, ev.z, 14, { color: [0x8a7a5a, 0xffffff], speed: 3, up: 1, size: .12, life: .4, grav: 4 }); });
  on('yarn_grapple', (ev, c) => { for (let i = 0; i < 6; i++) c.fx.puff(ev.x, ev.y + 1 + i * .6, ev.z, i % 2 ? 0xd94a8c : 0xf2c14e, .12, .5, -.5); });
  on('corn_vomit', (ev, c) => { if (ev.k === 0) c.fx.ring('sphere', ev.x, ev.y, ev.z, 0xffd24a, .2, 1.0, .25, .5); c.fx.burst(ev.x, ev.y, ev.z, 4, { color: [0xffd24a, 0xfff0a0], speed: 2.5, size: .07, life: .35, grav: 5 }); });
  on('ball_ricochet', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 6, { color: [0xffffff, 0xffd24a], speed: 3, size: .07, life: .3, grav: 0 }); });
  on('bowl_wall', (ev, c) => { c.fx.ring('ground', ev.x, (ev.y || 0) + .06, ev.z, 0x2a1a4a, .3, 1.6, .3, .6); });
})();
