/* ==== characters/fall_llama/entities.js — Fall's world objects and event effects (BROWSER) ====
   Entity visuals: fall_camera (a destructible surveillance camera + its scan ring), fall_sign (a rule sign + its zone ring), fall_march (a marching group of cabin-committee
   members / loyalists on a lane; the parade float carries a giant judgmental statue of Fall).
   Event effects: every ability beat, warned lanes / targets / strikes, the soundwave, the red X, the cutscene beats, the three phases and the Final Decree (a WARNED stamp, a
   cartoon autumn explosion with flying clipboards, signs, broken cameras, leaves and debris, controlled screen shake).
   The destruction is a PLACEHOLDER (pooled cartoon debris + shockwave rings); production target: Unreal Chaos + Niagara (see UNREAL_MIGRATION.md §4e).
   Cartoon only. Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.fallKit, C = K.C, PI = Math.PI;
  const { clamp, ease, add, SPH, BOX } = K;
  const on = R.onEvent, ring = (c, x, y, z, col, a, b, l, o) => c.fx.ring('ground', x, Math.max(.06, (y || 0) + .08), z, col, a, b, l, o);
  const shake = (c, v) => { if (c.shock) c.shock.v = Math.max(c.shock.v, v); };
  const AUT = K.LEAVES, DEBRIS = [C.PAPER, C.BROWN2, C.ORANGE, C.GREY, C.GOLD];

  /* ---------------------------------------------------------------- entity visuals */
  /* FORE!: the golf ball (a dimpled white ball; a white trail that gets longer and brighter with the charge) */
  R.visuals.register('golf_ball', e => {
    const v = e.visual || {}, root = new THREE.Group(), ball = new THREE.Mesh(SPH(), new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: .5 })); ball.scale.setScalar(.2 + .06 * (v.frac || 0)); root.add(ball);
    const glow = new THREE.Mesh(SPH(), add(0xffffff, .0)); glow.scale.setScalar(.45); root.add(glow);
    root.userData.update = (en, c) => { ball.rotation.x += .5; glow.material.opacity = .12 + .25 * (v.frac || 0); const sp = Math.hypot(en.vx || 0, en.vz || 0); if (sp > .2 && c.frame % 1 === 0 && c.fx.streak) c.fx.streak(en.x, en.y, en.z, -(en.vx || 0) / sp, 0, -(en.vz || 0) / sp, .6 + 2.4 * (v.frac || 0), 0xffffff); else if (c.frame % 2 === 0) c.fx.puff(en.x, en.y, en.z, 0xffffff, .08, .2, 0); };
    root.userData.dispose = () => { ball.material.dispose(); glow.material.dispose(); };
    return root;
  });
  on('shot_fire', (ev, c) => { if (ev.kind !== 'fore') return; c.fx.burst(ev.x, ev.y, ev.z, 6 + Math.round(10 * ev.frac), { color: [0xffffff, 0x9fe07a], speed: 2 + 4 * ev.frac, size: .07, life: .3, grav: 3 }); if (ev.full) c.fx.ring('sphere', ev.x, ev.y, ev.z, 0xffffff, .2, 1.6, .2, .8); });
  on('shot_full', (ev, c) => { if (ev.kind === 'fore') c.fx.ring('sphere', ev.x, ev.y + .5, ev.z, C.GOLD, .2, 1.2, .25, .7); });
  on('golf_bounce', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 3, { color: [0xb59a6a, 0xffffff], speed: 1, up: 1, size: .05, life: .25, grav: 4 }); });
  on('golf_ricochet', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 6, { color: [0xffffff, C.GOLD], speed: 3, size: .05, life: .25, grav: 0 }); });
  R.visuals.register('fall_camera', e => {
    const v = e.visual || {}, root = new THREE.Group(), cam = K.camera(v.emp), disc = new THREE.Mesh(K.CYL(), add(v.emp ? C.GOLD : C.RED, .12)), rim = new THREE.Mesh(K.TOR(), add(v.emp ? C.GOLD : C.RED, .55));
    cam.rotation.y = v.yaw || 0; root.add(cam); const r = v.radius || 5; disc.scale.set(r, .02, r); rim.rotation.x = -PI / 2; rim.scale.set(r, r, r); disc.position.y = rim.position.y = .08; root.add(disc); root.add(rim);
    root.userData.update = (en, c) => {
      const k = clamp(en.age / 14, 0, 1), left = en.life != null ? en.life : 999; cam.scale.setScalar(.2 + .8 * ease(k));
      const sweep = Math.sin(en.age * .03) * .9; cam.userData.head.rotation.y = sweep; if (cam.userData.head.userData.led) cam.userData.head.userData.led.visible = (en.age >> 3) % 2 === 0;
      rim.material.opacity = (.35 + .2 * Math.sin(en.age * .1)) * (left < 60 ? left / 60 : 1); disc.material.opacity = .1 * (left < 60 ? left / 60 : 1);
      if (c.frame % 90 === 0) c.fx.ring('ground', en.x, en.y + .08, en.z, v.emp ? C.GOLD : C.RED, .3, r, .5, .25);
    };
    root.userData.dispose = () => { disc.material.dispose(); rim.material.dispose(); };
    return root;
  });
  R.visuals.register('fall_sign', e => {
    const v = e.visual || {}, root = new THREE.Group(), sg = K.sign(v.text || 'NO RUNNING', v.big), r = v.radius || 3.4, disc = new THREE.Mesh(K.CYL(), add(C.ORANGE, .14)), rim = new THREE.Mesh(K.TOR(), add(v.emp ? C.GOLD : C.ORANGE, .6));
    sg.rotation.y = v.yaw || 0; root.add(sg); disc.scale.set(r, .02, r); rim.rotation.x = -PI / 2; rim.scale.set(r, r, r); disc.position.y = rim.position.y = .08; root.add(disc); root.add(rim);
    root.userData.update = (en, c) => {
      const k = clamp(en.age / 14, 0, 1), left = en.life != null ? en.life : 999; sg.scale.setScalar(.2 + .8 * ease(k)); sg.userData.board.rotation.z = Math.sin(en.age * .05) * .02;
      rim.material.opacity = (.4 + .2 * Math.sin(en.age * .08)) * (left < 60 ? left / 60 : 1); disc.material.opacity = .12 * (left < 60 ? left / 60 : 1);
      if (c.frame % 20 === 0) c.fx.burst(en.x + Math.cos(en.age) * r * .8, en.y + .1, en.z + Math.sin(en.age) * r * .8, 1, { color: AUT, speed: .3, up: .8, size: .09, life: .7, grav: .2 });
    };
    root.userData.dispose = () => { disc.material.dispose(); rim.material.dispose(); };
    return root;
  });
  R.visuals.register('fall_march', e => {
    const v = e.visual || {}, root = new THREE.Group(), n = v.n || 3, kind = v.kind, items = [], half = v.half || 1.5;
    if (kind === 'float') {                                                                                  // the parade float: a platform, loudspeakers, banners and a giant judgmental statue of Fall pointing
      const fl = new THREE.Group(); K.parts([['box', C.BROWN2, half * 1.8, .6, half * 1.4, 0, .4, 0], ['box', C.BURG, half * 1.9, .12, half * 1.5, 0, .72, 0], ['cyl', C.GOLD, .9, .12, .9, 0, .85, 0]], fl);
      const st = new THREE.Group(); K.parts([['cyl', C.ORANGE, .5, 1.2, .4, 0, 2.1, 0], ['sph', C.PAPER, .38, .38, .38, 0, 3.2, 0], ['cyl', C.BURG, .3, .12, .3, 0, 3.55, 0], ['cyl', C.ORANGE, .12, 1.2, .12, .5, 3.3, .35, 1.2, 0, 0], ['cyl', C.BROWN, .16, .9, .16, -.2, 1.0, 0], ['cyl', C.BROWN, .16, .9, .16, .2, 1.0, 0]], st);
      st.add(K.part(['box', 0x2b1d1d, .26, .03, .03, 0, 3.3, .36, 0, 0, -.25])); fl.add(st);
      [-1, 1].forEach(s => { fl.add(K.part(['cone', C.GREY, .3, .5, .3, s * half * .8, 1.3, .6, K.H, 0, 0])); const b = K.banner(.9, 1.8); b.position.set(s * half * .95, 1.8, 0); b.rotation.y = K.H; fl.add(b); });
      fl.userData.st = st; root.add(fl); items.push(fl);
    }
    const mem = [];
    for (let i = 0; i < n; i++) { const mm = K.member(); const a = (i - (n - 1) / 2); mm.userData.o = a; root.add(mm); mem.push(mm); }
    root.userData.update = (en, c) => {
      root.rotation.y = v.yaw || en.yaw || 0; const sp = Math.hypot(en.vx || 0, en.vz || 0), ph = en.age * .32;
      mem.forEach((mm, i) => { const o = mm.userData.o; const lane = kind === 'float' ? (i < 2 ? -half * .9 - .5 : half * .9 + .5) : o * (kind === 'committee' ? .8 : 1.0); const row = kind === 'float' ? (i % 2) * -1.2 : (kind === 'group' ? ((i % 2) ? -.7 : .7) : 0);
        mm.position.set(lane, Math.abs(Math.sin(ph + i * .8)) * .1 * (sp > .01 ? 1 : 0), row); if (mm.userData.body) mm.userData.body.rotation.z = Math.sin(ph + i * .8) * .08; });
      if (kind === 'float' && items[0]) items[0].userData.st.rotation.y = Math.sin(en.age * .02) * .15;
      if (c.frame % 6 === 0 && kind !== 'committee') c.fx.puff(en.x, en.y + .1, en.z, C.GOLD, .12, .3, .1);
      if (c.frame % 16 === 0) c.fx.burst(en.x, en.y + 1.8, en.z, 1, { color: AUT, speed: .4, up: .6, size: .09, life: .8, grav: .4 });
    };
    root.userData.dispose = () => { };
    return root;
  });

  /* ---------------------------------------------------------------- hit effect recipes */
  const HF = R.hitFx;
  HF.fall_1 = { n: 4, c: [C.WHITE, C.ORANGE], size: .08, ring: .6, rc: C.ORANGE }; HF.fall_2 = { n: 8, c: [C.PAPER, C.ORANGE, C.WHITE], size: .1, ring: 1.0, rc: C.ORANGE2 }; HF.fall_3 = { n: 14, c: [C.BURG, C.ORANGE, C.GOLD], size: .14, ring: 2.0, rc: C.BURG2 };
  HF.fall_shout = { n: 18, c: [C.ORANGE, C.GOLD, C.WHITE], size: .14, ring: 3.0, rc: C.ORANGE }; HF.fall_counter = { n: 16, c: [C.RED, C.PAPER, C.GOLD], size: .13, ring: 2.8, rc: C.RED };
  HF.golf = { n: 8, c: [0xffffff, C.GOLD], size: .09, ring: .9, rc: 0xffffff }; HF.fall_member = { n: 5, c: [C.PAPER, C.ORANGE], size: .09, ring: .8, rc: C.ORANGE }; HF.fall_march = { n: 8, c: [C.PAPER, C.ORANGE, C.BROWN2], size: .11, ring: 1.4, rc: C.ORANGE };
  HF.fall_citation = { n: 14, c: [C.RED, C.PAPER, C.GOLD], size: .14, ring: 2.4, rc: C.RED }; HF.fall_escort = { n: 8, c: [C.BURG, C.GOLD, C.WHITE], size: .11, ring: 1.4, rc: C.BURG };
  HF.fall_sign = { n: 3, c: [C.ORANGE], size: .07, ring: 0, rc: C.ORANGE }; HF.fall_float = { n: 24, c: [C.GOLD, C.BURG, C.ORANGE, C.PAPER], size: .2, ring: 4.2, rc: C.GOLD };
  HF.fall_decree = { n: 120, c: AUT.concat([C.PAPER, C.GREY, C.GOLD, C.BROWN2]), size: .32, ring: 11, rc: C.ORANGE };

  /* ---------------------------------------------------------------- small beats */
  on('auth_level', (ev, c) => { if (ev.up) { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.ORANGE, .3, 1.8 + ev.level * .5, .45, .55); c.fx.burst(ev.x, ev.y + 1.6, ev.z, 5 + ev.level * 4, { color: AUT, speed: 1.8, up: 1.8, size: .1, life: .7, grav: .6 }); } });
  on('auth_spend', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.1, ev.z, C.BURG, .4, 2.4, .3, .5); });
  on('shout_pull', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.4, ev.z, ev.emp ? C.GOLD : C.ORANGE, 1.8, .3, (ev.frames || 28) / 60, .5); });
  on('shout_wave', (ev, c) => { const n = ev.big ? 8 : 5; for (let i = 1; i <= n; i++) c.fx.ring('sphere', ev.x + ev.dx * i * .8, ev.y + 1.4, ev.z + ev.dz * i * .8, ev.emp ? C.GOLD : C.ORANGE, .4 + i * .15, 1.2 + i * .4, .35, .5 - i * .04); shake(c, ev.big ? .25 : .12); });
  on('camera_pull', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.3, ev.z, 3, { color: [C.RED, C.WHITE], speed: .6, up: .6, size: .07, life: .4, grav: 0 }); });
  on('camera_deploy', (ev, c) => { ring(c, ev.cx, ev.cy, ev.cz, ev.emp ? C.GOLD : C.RED, ev.radius * .3, ev.radius, .5, .5); c.fx.burst(ev.cx, ev.cy + 1, ev.cz, 10, { color: [C.DGREY, C.RED, C.WHITE], speed: 2, up: 2, size: .12, life: .4, grav: 3 }); });
  on('camera_shot', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 6, { color: [C.RED, 0xffffff], speed: 2, size: .08, life: .25, grav: 0 }); });
  on('cabin_security', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y, ev.z, C.GOLD, .6, 1.6, .3, .5); });
  on('camera_detect', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.RED, 1.8, .6, .35, .6); c.fx.burst(ev.x, ev.y + 2.4, ev.z, 5, { color: [C.RED, C.WHITE], speed: 1.2, up: 1, size: .1, life: .4, grav: 0 }); });
  on('camera_broken', (ev, c) => { c.fx.burst(ev.x, ev.y + 1, ev.z, 18, { color: [C.DGREY, C.GREY, C.RED, C.WHITE], speed: 3.4, up: 3, size: .15, life: .6, grav: 4 }); shake(c, .1); });
  on('sign_pull', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.5, ev.z, 4, { color: [C.PAPER, C.ORANGE], speed: .6, up: .8, size: .08, life: .5, grav: 0 }); });
  on('sign_deploy', (ev, c) => { ring(c, ev.sx, ev.sy, ev.sz, C.ORANGE, ev.radius * .3, ev.radius, .5, .5); c.fx.burst(ev.sx, ev.sy + 1.6, ev.sz, 12, { color: [C.PAPER, C.ORANGE, C.BROWN2], speed: 2, up: 2.4, size: .13, life: .5, grav: 2 }); shake(c, ev.big ? .15 : .06); });
  on('sign_broken', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.3, ev.z, 18, { color: [C.PAPER, C.BROWN2, C.RED], speed: 3.2, up: 3, size: .15, life: .6, grav: 4 }); shake(c, .08); });
  on('rule_enter', (ev, c) => { if (ev.target != null) c.fx.ring('sphere', ev.x, ev.y + 2.2, ev.z, C.ORANGE, .3, 1.2, .35, .6); });
  on('mark_hit', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 8, { color: [C.RED, C.WHITE], speed: 1.6, up: 1.2, size: .1, life: .4, grav: 0 }); });
  on('citation_warn', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.RED, ev.radius, ev.radius, ev.frames / 60 + .2, .5); ring(c, ev.x, ev.y, ev.z, C.WHITE, ev.radius * .2, ev.radius * .95, ev.frames / 60, .3); });
  on('citation_hit', (ev, c) => { c.fx.burst(ev.x, ev.y + .8, ev.z, 14, { color: [C.RED, C.PAPER, C.GOLD], speed: 3, up: 2.6, size: .14, life: .5, grav: 3 }); ring(c, ev.x, ev.y, ev.z, C.RED, .3, 3, .35, .6); shake(c, .1); });
  on('meeting_pull', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.4, ev.z, C.BURG2, 1.6, .3, (ev.frames || 26) / 60, .5); });
  on('meeting_target', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.BURG2, ev.radius, ev.radius, ev.frames / 60 + .2, .45); ring(c, ev.x, ev.y, ev.z, C.WHITE, ev.radius * .2, ev.radius * .95, ev.frames / 60, .25); });
  on('meeting_start', (ev, c) => { c.fx.burst(ev.tx, 0, ev.tz, 3, { color: AUT, speed: .6, up: .8, size: .08, life: .5, grav: 0 }); });
  on('escort_pull', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.GOLD, 1.4, .3, (ev.frames || 6) / 60, .5); });
  on('escort_launch', (ev, c) => { c.fx.burst(ev.x, ev.y + .8, ev.z, 12, { color: [C.BURG, C.GOLD, C.WHITE], speed: 2.8, up: 1, size: .13, life: .45, grav: 1, dirX: -ev.dx, dirZ: -ev.dz, bias: 1.2 }); ring(c, ev.x, ev.y, ev.z, C.GOLD, .3, 2.4, .3, .4); shake(c, .08); });
  on('counter_start', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.1, ev.z, C.PAPER, 1.4, 1.0, (ev.perfect || 16) / 60, .45); });
  on('counter_done', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.1, ev.z, C.RED, .3, ev.radius || 2.9, .45, .7); ring(c, ev.x, ev.y, ev.z, C.PAPER, .3, ev.radius || 2.9, .4, .6); c.fx.burst(ev.x, ev.y + 1.3, ev.z, 14, { color: [C.RED, C.PAPER, C.GOLD], speed: 3, up: 1.2, size: .12, life: .4, grav: 1 }); });
  on('detail_on', (ev, c) => { c.fx.ring('sphere', ev.x || 0, 1, ev.z || 0, C.GOLD, .3, 2.2, .4, .5); });
  on('detail_hit', (ev, c) => { });
  on('detail_off', (ev, c) => { });
  on('follower_empower', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.6, ev.z, 6, { color: [C.GOLD, C.ORANGE], speed: 1.4, up: 1.6, size: .1, life: .5, grav: 0 }); });
  on('command_path', (ev, c) => { const n = Math.max(2, Math.floor(ev.len / 2)); for (let i = 0; i < n; i++) { const d = i * (ev.len / n); c.fx.burst(ev.x + ev.dx * d, ev.y + .3, ev.z + ev.dz * d, 1, { color: [C.GOLD], speed: 0, up: 0, size: .1, life: .5, grav: 0 }); } });
  /* warned lanes: two edge lines of dots + an arrow sweep */
  on('march_warn', (ev, c) => { const n = Math.floor(ev.len / 1.4), px = -ev.dz, pz = ev.dx; for (let i = 0; i <= n; i++) { const d = i * 1.4 - ev.len / 2 * 0, cx = ev.x + ev.dx * d, cz = ev.z + ev.dz * d; for (const s of [-1, 1]) c.fx.burst(cx + px * ev.half * s, ev.y + .15, cz + pz * ev.half * s, 1, { color: [C.RED, C.ORANGE], speed: 0, up: .2, size: .12, life: Math.min(.9, (ev.frames || 45) / 60), grav: 0 }); } });
  on('march_spawn', (ev, c) => { c.fx.ring('ground', ev.x, ev.y + .1, ev.z, C.GOLD, .3, 3, .4, .5); });
  on('float_enter', (ev, c) => { shake(c, .2); c.fx.ring('ground', ev.x, ev.y + .1, ev.z, C.GOLD, .5, 6, .7, .5); });

  /* ---------------------------------------------------------------- the ultimate: cutscene beats */
  on('fall_still', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.ORANGE, .5, 4, .8, .3); });
  on('monitor_appear', (ev, c) => { c.fx.burst(ev.x, ev.y + 2.4, ev.z, 8, { color: [C.SCREEN, C.WHITE], speed: 1, up: 1, size: .1, life: .5, grav: 0 }); });
  on('fall_furious', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.RED, .4, 5, .7, .6); shake(c, .22); });
  on('screens_appear', (ev, c) => { c.fx.burst(ev.x, ev.y + 3.5, ev.z, 20, { color: [C.SCREEN, C.RED], speed: 2, up: 2, size: .12, life: .6, grav: 0 }); });
  on('alarm_on', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 2.2, ev.z, C.RED, .5, 7, .6, .5); shake(c, .15); });
  on('clipboard_slam', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.1, ev.z, C.WHITE, .3, 4, .4, .7); c.fx.burst(ev.x, ev.y + 1.2, ev.z, 22, { color: [C.PAPER, C.ORANGE, C.BROWN2], speed: 4, up: 2.4, size: .14, life: .6, grav: 2 }); shake(c, .35); });
  on('uniform_change', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.3, ev.z, C.GOLD, .3, 4.5, .6, .7); shake(c, .25); });
  on('podium_appear', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.GOLD, .5, 3, .6, .5); shake(c, .15); });
  on('banners_drop', (ev, c) => { c.fx.burst(ev.x, ev.y + 4, ev.z, 30, { color: AUT.concat([C.GOLD]), speed: 2.4, up: 1, size: .16, life: 1.4, grav: .4 }); });
  on('loyalists_enter', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.ORANGE, 1, 9, .8, .4); shake(c, .2); });
  on('fall_transform', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.3, ev.z, C.ORANGE, .5, ev.radius * 1.6 || 6, .7, .7); c.fx.burst(ev.x, ev.y + 1.3, ev.z, 50, { color: AUT.concat([C.GOLD]), speed: 5, up: 4, size: .2, life: 1.0, grav: .8 }); shake(c, .4); });
  on('ult_phase', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.ORANGE, 1, 10, .6, .4); shake(c, .22); });
  on('banners_up', (ev, c) => { c.fx.burst(ev.x, ev.y + 4, ev.z, 20, { color: AUT, speed: 1.6, up: .6, size: .14, life: 1.2, grav: .3 }); });
  on('loudspeaker', (ev, c) => { if (LR.ui && LR.ui.say) LR.ui.say(ev.text, '#ffb347', 1800); });
  on('fall_order', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 3, { color: [C.GOLD, C.WHITE], speed: .6, up: .8, size: .08, life: .6, grav: 0 }); });
  on('ult_obj_gone', (ev, c) => { c.fx.burst(ev.x, ev.y + .8, ev.z, ev.kind === 'march' ? 8 : 12, { color: DEBRIS.concat(AUT), speed: 2.4, up: 2.4, size: .13, life: .6, grav: 3 }); });
  /* the Final Decree */
  on('podium_climb', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.GOLD, .3, 3, .6, .4); });
  on('declare', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.6, ev.z, C.ORANGE, .4, 8, .7, .6); shake(c, .3); });
  on('decree_target', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.RED, ev.radius, ev.radius, ev.frames / 60 + .4, .5); ring(c, ev.x, ev.y, ev.z, C.ORANGE, ev.radius * .3, ev.radius, ev.frames / 60, .4); ring(c, ev.x, ev.y, ev.z, C.WHITE, ev.radius * .1, ev.radius * .95, ev.frames / 60, .25); });
  on('stamp_drop', (ev, c) => { c.fx.burst(ev.x, 5, ev.z, 10, { color: [C.RED, C.WHITE], speed: 1, up: -1, size: .2, life: .6, grav: 4 }); });
  on('decree_impact', (ev, c) => {                                                                                      // the cartoon autumn explosion
    c.fx.ring('ground', ev.x, ev.y + .1, ev.z, C.ORANGE, 1, ev.radius * 1.7, .9, .8); c.fx.ring('ground', ev.x, ev.y + .15, ev.z, C.WHITE, .5, ev.radius * 1.1, .55, .7); c.fx.ring('sphere', ev.x, ev.y + 1.6, ev.z, C.GOLD, .5, ev.radius * 1.2, .7, .5);
    c.fx.burst(ev.x, ev.y + 1, ev.z, 60, { color: AUT, speed: 7, up: 5, size: .26, life: 1.4, grav: .8 }); c.fx.burst(ev.x, ev.y + 1, ev.z, 30, { color: [C.PAPER, C.BROWN2], speed: 6, up: 7, size: .26, life: 1.6, grav: 3 });
    c.fx.burst(ev.x, ev.y + 1, ev.z, 20, { color: [C.DGREY, C.GREY, C.RED], speed: 6, up: 7, size: .2, life: 1.5, grav: 4 }); c.fx.burst(ev.x, ev.y + 1, ev.z, 14, { color: [C.GOLD, C.WHITE], speed: 3, up: 4, size: .3, life: 1.6, grav: -.3 });
    shake(c, 1.0);
  });
  on('monitor_check', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.6, ev.z, 5, { color: [C.SCREEN, C.WHITE], speed: .8, up: 1, size: .08, life: .6, grav: 0 }); });
  on('fall_fidget', () => { });
})();
