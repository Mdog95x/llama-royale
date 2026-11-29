/* ==== characters/blank_llama/entities.js — Clear's world objects and event effects (BROWSER) ====
   Entity visuals: blank_sheet (a spinning spreadsheet), blank_golem (the crystalline golem), blank_grid (the Tactical Planning floor grid), blank_glyph (the Home Teleport rune circle),
   bath_prop (shelf / mirror / vanity / toilet / tub / towels / the tiled floor and wall; also the flying vanity), bath_acc (accessories: Bathroom Barrage + ambient flying).
   Event effects: every ability beat, Efficiency, Shelf Smash's shatter, the whole Shelving Incident (a large bathroom, shelf tearing, debris, plumbing spray, the chain reaction, the WARNED collapse).
   The destruction here is a PLACEHOLDER (pooled cartoon debris + shockwave rings); the production target is Unreal Chaos Destruction (see UNREAL_MIGRATION.md §4d).
   Cartoon only. Cached geometry; particles use the shared pooled fx. Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.blankKit, C = K.C, PI = Math.PI;
  const { clamp, ease, add, SPH, BOX } = K;
  const on = R.onEvent, ring = (c, x, y, z, col, a, b, l, o) => c.fx.ring('ground', x, Math.max(.06, (y || 0) + .08), z, col, a, b, l, o);
  const shake = (c, v) => { if (c.shock) c.shock.v = Math.max(c.shock.v, v); };
  const WOODS = [C.WOOD, C.WOOD2, C.GOLD], PAPERS = [C.WHITE, C.PAPER, C.GREEN2], SPL = [C.WATER, C.WHITE, C.RUNE];

  /* ---------------------------------------------------------------- entity visuals */
  R.visuals.register('blank_sheet', e => {                                                     // Spreadsheet Toss: a sheet of paper spinning flat like a frisbee, a green trail
    const v = e.visual || {}, root = new THREE.Group(), sh = K.sheet(), glow = new THREE.Mesh(BOX(), add(C.GREEN, .25)); sh.scale.setScalar(1.6); glow.scale.set(1.1, .03, 1.4); root.add(sh); root.add(glow);
    root.userData.update = (en, c) => { const sp = v.spin || .5; sh.rotation.set(Math.sin(en.age * .2) * .25, en.age * sp, 0); glow.rotation.y = sh.rotation.y; if (c.frame % 3 === 0) c.fx.puff(en.x, en.y, en.z, C.GREEN2, .14, .25, 0); };
    root.userData.dispose = () => { glow.material.dispose(); };
    return root;
  });
  R.visuals.register('blank_golem', e => {                                                     // RuneScape Summon: rises from a rune circle, walks, winds a punch up (visual.atk 0..1), fades out
    const v = e.visual || {}, root = new THREE.Group(), g = K.golem(), circ = new THREE.Mesh(K.TOR(), add(C.RUNE, .6)); circ.rotation.x = -PI / 2; circ.scale.setScalar(1.4); root.add(g); root.add(circ);
    g.scale.setScalar(.85);
    root.userData.update = (en, c) => {
      const V = en.visual || v, rise = clamp(en.age / 18, 0, 1), atk = V.atk || 0, walk = V.walk || 0, fade = V.fade == null ? 1 : V.fade;
      g.position.y = -2.6 * (1 - ease(rise)); g.scale.setScalar(.85 * (fade < 1 ? .6 + .4 * fade : 1)); root.rotation.y = en.yaw || 0;
      circ.material.opacity = .6 * (1 - rise) + .15; circ.rotation.z = en.age * .05;
      const ud = g.userData; ud.body.rotation.z = Math.sin(en.age * .25) * .05 * walk; ud.body.rotation.x = atk > 0 ? -.25 * atk : 0;
      ud.armR.rotation.x = atk > 0 ? -2.6 * ease(atk) : Math.sin(en.age * .25) * .4 * walk; ud.armL.rotation.x = -Math.sin(en.age * .25) * .4 * walk;
      if (c.frame % 6 === 0) c.fx.burst(en.x, en.y + 1.4, en.z, 1, { color: [C.RUNE, C.WHITE], speed: .4, up: .6, size: .07, life: .5, grav: -.2 });
    };
    root.userData.dispose = () => { circ.material.dispose(); };
    return root;
  });
  R.visuals.register('blank_grid', e => {                                                      // Tactical Planning: a glowing spreadsheet grid laid on the floor (column letters, row numbers)
    const v = e.visual || {}, r = v.radius || 3.6, root = new THREE.Group(), lines = [], N = 7, cols = 'ABCDEFG';
    const base = new THREE.Mesh(BOX(), add(C.GREEN, .14)); base.scale.set(r * 2, .01, r * 2); base.position.y = .05; root.add(base);
    for (let i = 0; i <= N; i++) { const k = -r + (2 * r) * i / N; [[.04, r * 2, k, 0], [r * 2, .04, 0, k]].forEach(q => { const l = new THREE.Mesh(BOX(), add(C.GREEN2, .55)); l.scale.set(q[0], .012, q[1]); l.position.set(q[2], .07, q[3]); root.add(l); lines.push(l); }); }
    const hdr = []; for (let i = 0; i < N; i++) { const sp = K.textSprite(cols[i], '#3fd16a', .7); sp.position.set(-r + (2 * r) * (i + .5) / N, .5, -r - .4); root.add(sp); hdr.push(sp); }
    root.userData.update = (en) => { const k = clamp(en.age / 12, 0, 1), end = clamp(((v.life || 330) - en.age) / 30, 0, 1), a = k * end; root.scale.set(.3 + .7 * ease(k), 1, .3 + .7 * ease(k)); base.material.opacity = .14 * a + .05 * Math.sin(en.age * .15) * a; lines.forEach((l, i) => { l.material.opacity = (.45 + .2 * Math.sin(en.age * .1 + i * .4)) * a; }); hdr.forEach(sp => { sp.material.opacity = a; }); };
    root.userData.dispose = () => { base.material.dispose(); lines.forEach(l => l.material.dispose()); hdr.forEach(sp => sp.material.dispose()); };
    return root;
  });
  R.visuals.register('blank_glyph', e => {
    const root = new THREE.Group(), v = e.visual || {}, ring1 = new THREE.Mesh(K.TOR(), add(C.RUNE, .7)), ring2 = new THREE.Mesh(K.TOR(), add(C.WHITE, .5));
    ring1.rotation.x = ring2.rotation.x = -PI / 2; ring1.scale.setScalar(1.0); ring2.scale.setScalar(.6); root.add(ring1); root.add(ring2);
    for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(BOX(), add(C.WHITE, .8)); s.scale.set(.1, .02, .26); s.position.set(Math.cos(i * 1.26) * .8, .05, Math.sin(i * 1.26) * .8); s.rotation.y = i * 1.26; root.add(s); }
    root.userData.update = (en) => { const k = clamp(en.age / (v.life || 70), 0, 1); ring1.rotation.z = en.age * .08; ring2.rotation.z = -en.age * .12; ring1.material.opacity = .7 * (1 - k); ring2.material.opacity = .5 * (1 - k); root.position.y = .05; };
    root.userData.dispose = () => { ring1.material.dispose(); ring2.material.dispose(); };
    return root;
  });
  /* bathroom furniture. `kind` picks the model; props sit on the floor / float on the wall line; a crooked shelf is visibly crooked (and stays so) */
  R.visuals.register('bath_prop', e => {
    const v = e.visual || {}, root = new THREE.Group(); let m;
    switch (v.kind) {
      case 'floor': {                                                                             // the bathroom's tiled floor, laid over most of the arena (a disc of tiles)
        m = new THREE.Group(); const R = v.span || 10, n = 12, tile = (2 * R) / n;
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const cx = -R + tile * (i + .5), cz = -R + tile * (j + .5); if (Math.hypot(cx, cz) > R) continue; const t = new THREE.Mesh(BOX(), K.std((i + j) % 2 ? C.TILE : 0xb9c9cf, { transparent: true, opacity: .55 })); t.scale.set(tile * .96, .03, tile * .96); t.position.set(cx, 0, cz); m.add(t); }
        break;
      }
      case 'wall': {                                                                              // the tiled wall the floating shelves hang on (low, translucent: never hides a fighter)
        m = new THREE.Group(); const W = (v.span || 10) * 2, H = 4.6;
        for (let i = 0; i < 16; i++) for (let j = 0; j < 5; j++) { const t = new THREE.Mesh(BOX(), K.std((i + j) % 2 ? C.TILE : 0xcfdfe4, { transparent: true, opacity: .32 })); t.scale.set(W / 16 * .95, H / 5 * .95, .08); t.position.set(-W / 2 + W / 16 * (i + .5), H / 5 * (j + .5), .6); m.add(t); }
        break;
      }
      case 'tub': m = K.tub(); m.scale.setScalar(1.3 * (v.scale || 1)); break;
      case 'shelf': m = K.shelf(v.crooked); m.scale.setScalar(1.6 * (v.scale || 1)); break;
      case 'mirror': m = K.mirror(); m.scale.setScalar(1.6 * (v.scale || 1)); break;
      case 'vanity': m = K.vanity((v.flying ? 1.1 : 1.4) * (v.scale || 1)); break;
      case 'toilet': m = K.toilet(); m.scale.setScalar(1.5 * (v.scale || 1)); break;
      case 'towels': m = K.towel(C.BLUE); m.scale.setScalar(1.5 * (v.scale || 1)); break;
      case 'accessories': m = K.accessory(K.ACC[(v.i || 0) % K.ACC.length]); m.scale.setScalar(1.6 * (v.scale || 1)); break;
      default: m = K.accessory(K.ACC[(v.i || 0) % K.ACC.length]); m.scale.setScalar(1.6);
    }
    root.add(m);
    root.userData.update = (en, c) => {
      if (v.flying) { m.rotation.set(en.age * .12, en.age * .09, en.age * .06); return; }
      root.rotation.y = en.yaw || 0; const k = clamp(en.age / (v.kind === 'floor' || v.kind === 'wall' ? 30 : 16), 0, 1); root.scale.setScalar(.2 + .8 * ease(k));          // materializes
      if (v.kind === 'shelf' && !v.crooked) m.position.y = Math.sin(en.age * .04 + (v.i || 0)) * .04;                       // floating shelves bob
    };
    root.userData.dispose = () => { };
    return root;
  });
  R.visuals.register('bath_acc', e => {
    const v = e.visual || {}, root = new THREE.Group(), m = K.accessory(v.kind); m.scale.setScalar(v.ambient ? 1.6 : 2.0); root.add(m);
    root.userData.update = (en, c) => { m.rotation.set(en.age * .2, en.age * .13, en.age * .17); if (c.frame % 5 === 0 && !v.ambient) c.fx.puff(en.x, en.y, en.z, C.WHITE, .12, .22, 0); };
    root.userData.dispose = () => { };
    return root;
  });

  /* ---------------------------------------------------------------- hit effect recipes */
  const HF = R.hitFx;
  HF.blank_slash = { n: 5, c: [C.WHITE, C.RUNE || C.GREEN], size: .07, ring: .7, rc: C.RUNE || C.GREEN }; HF.blank_1 = { n: 4, c: [C.WHITE, C.GREEN], size: .08, ring: .6, rc: C.GREEN }; HF.blank_2 = { n: 7, c: [C.GREEN, C.WHITE, C.YEL], size: .1, ring: 1.0, rc: C.GREEN2 }; HF.blank_3 = { n: 12, c: [C.GREEN, C.WHITE, C.PAPER], size: .13, ring: 1.8, rc: C.GREEN };
  HF.blank_shelf_smash = { n: 16, c: WOODS.concat([C.RUNE]), size: .16, ring: 2.4, rc: C.WOOD }; HF.blank_shelf_shatter = { n: 40, c: WOODS.concat([C.STEEL, C.WHITE, C.RUNE]), size: .22, ring: 5, rc: C.YEL }; HF.blank_cell = { n: 6, c: [C.GREEN, C.PAPER, C.WHITE], size: .1, ring: 1.0, rc: C.GREEN2 };
  HF.blank_golem = { n: 18, c: [C.RUNE, C.WHITE, 0x9fe6ff], size: .16, ring: 2.8, rc: C.RUNE }; HF.blank_grid = { n: 4, c: [C.GREEN, C.GREEN2], size: .07, ring: .6, rc: C.GREEN };
  HF.blank_counter = { n: 16, c: [C.GREEN, C.WHITE, C.YEL], size: .13, ring: 2.8, rc: C.GREEN }; HF.blank_acc = { n: 8, c: [C.WHITE, C.WATER, C.BLUE], size: .1, ring: 1.0, rc: C.WATER };
  HF.blank_shelf = { n: 12, c: WOODS, size: .15, ring: 1.6, rc: C.WOOD }; HF.blank_shelf_slam = { n: 16, c: WOODS.concat([C.WHITE]), size: .18, ring: 2.8, rc: C.WOOD }; HF.blank_shelf_heavy = { n: 22, c: WOODS.concat([C.STEEL]), size: .2, ring: 3.6, rc: C.WOOD2 };
  HF.blank_vanity = { n: 40, c: WOODS.concat([C.PORC, C.WATER]), size: .26, ring: 6, rc: C.WATER }; HF.blank_break = { n: 10, c: WOODS, size: .14, ring: 1.6, rc: C.WOOD }; HF.blank_transform = { n: 30, c: [C.RED, C.ORANGE, C.WHITE], size: .2, ring: 4.2, rc: C.RED };
  HF.blank_collapse = { n: 120, c: WOODS.concat([C.PORC, C.WATER, C.WHITE, C.BOTTLE, C.RED, C.YEL]), size: .32, ring: 11, rc: C.ORANGE };

  /* ---------------------------------------------------------------- small beats */
  on('sheet_open', (ev, c) => { c.fx.burst(ev.x + ev.dx, ev.y + 1.2, ev.z + ev.dz, 6, { color: [C.PAPER, C.GREEN, C.WHITE], speed: 1.6, up: .6, size: .1, life: .35, grav: 0 }); });
  on('eff_gain', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + .2, ev.z, C.GREEN, .3, 1.4 + ev.eff / 20, .35, .5); c.fx.burst(ev.x, ev.y + .4, ev.z, 3 + ev.eff / 6, { color: [C.GREEN, C.WHITE, C.PAPER], speed: 1.4, up: 1.4, size: .07, life: .4, grav: 0 }); });
  on('eff_level', (ev, c) => { if (ev.up) { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.GREEN, .3, 1.6 + ev.level * .5, .45, .5); c.fx.burst(ev.x, ev.y + 1.6, ev.z, 4 + ev.level * 3, { color: [C.GREEN, C.WHITE, C.PAPER], speed: 1.6, up: 1.6, size: .08, life: .5, grav: 0 }); } });
  on('shelf_pull', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.3, ev.z, ev.full ? C.YEL : C.RUNE, 1.6, .3, (ev.frames || 18) / 60, ev.full ? .6 : .4); });
  on('shelf_shatter', (ev, c) => {                                                                  // the shelf explodes into planks, brackets and screws on the target
    c.fx.burst(ev.tx, ev.ty, ev.tz, 34, { color: WOODS.concat([C.STEEL, C.WHITE]), speed: 6, up: 3.6, size: .2, life: .8, grav: 5, dirX: ev.dx, dirZ: ev.dz, bias: 1.2 });
    c.fx.ring('sphere', ev.tx, ev.ty, ev.tz, C.YEL, .4, 3.6, .35, .8); ring(c, ev.tx, ev.ty - 1, ev.tz, C.WOOD, .4, 4, .45, .6); shake(c, .45);
  });
  on('sheet_toss', (ev, c) => { c.fx.burst(ev.x + ev.dx * .3, ev.y, ev.z + ev.dz * .3, 4, { color: [C.PAPER, C.GREEN], speed: 1.4, up: .4, size: .08, life: .25, grav: 0, dirX: ev.dx, dirZ: ev.dz, bias: 1 }); });
  on('golem_spawn', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.RUNE, .4, 2.6, .6, .8); c.fx.ring('sphere', ev.x, ev.y + 1.4, ev.z, C.WHITE, .3, 2.4, .4, .5); c.fx.burst(ev.x, ev.y + .5, ev.z, 24, { color: [C.RUNE, C.WHITE, 0x9fe6ff], speed: 3, up: 3.4, size: .15, life: .7, grav: 2 }); shake(c, .15); });
  on('golem_windup', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 2, ev.z, C.RUNE, 1.4, .4, (ev.frames || 20) / 60, .5); });
  on('golem_strike', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.RUNE, .3, (ev.radius || 1.9) * 1.4, .35, .7); c.fx.burst(ev.x, ev.y + .4, ev.z, 14, { color: [C.RUNE, C.WHITE, 0x9fe6ff], speed: 3.2, up: 2.2, size: .14, life: .45, grav: 4 }); shake(c, .12); });
  on('golem_end', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.4, ev.z, 26, { color: [C.RUNE, C.WHITE, 0x9fe6ff], speed: 2.6, up: 2.6, size: .15, life: .7, grav: 3 }); ring(c, ev.x, ev.y, ev.z, C.RUNE, .3, 2.2, .4, .5); });
  on('grid_place', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.GREEN, .3, ev.radius || 3.6, .4, .7); c.fx.burst(ev.x, ev.y + .3, ev.z, 14, { color: [C.GREEN, C.PAPER, C.WHITE], speed: 2.4, up: .8, size: .09, life: .45, grav: 0 }); });
  on('home_pull', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.RUNE, 1.6, .5, (ev.frames || 9) / 60 + .1, .7); c.fx.burst(ev.x, ev.y + .2, ev.z, 10, { color: [C.RUNE, C.WHITE], speed: .6, up: 3, size: .09, life: .4, grav: -1 }); });
  on('home_done', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, C.RUNE, .3, 2.2, .35, .6); c.fx.burst(ev.x, ev.y + .2, ev.z, 12, { color: [C.RUNE, C.WHITE, C.GOLD], speed: 1.2, up: 3.2, size: .1, life: .5, grav: -.5 }); });
  on('tp_out', (ev, c) => { c.fx.burst(ev.x, ev.y + 1, ev.z, 14, { color: [C.RUNE, C.WHITE], speed: 2.4, up: 1.8, size: .12, life: .45, grav: 0 }); });
  on('tp_in', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, C.RUNE, .3, 2.4, .35, .6); c.fx.burst(ev.x, ev.y + 1, ev.z, 12, { color: [C.RUNE, C.WHITE], speed: 2, up: 1.4, size: .1, life: .4, grav: 0 }); });
  on('calc_start', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.1, ev.z, C.GREEN, 1.4, 1.1, (ev.perfect || 14) / 60, .45); });
  on('calc_done', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.1, ev.z, C.GREEN, .3, ev.radius || 2.9, .45, .7); ring(c, ev.x, ev.y, ev.z, C.WHITE, .3, ev.radius || 2.9, .4, .6); c.fx.burst(ev.x, ev.y + 1.3, ev.z, 14, { color: [C.GREEN, C.WHITE, C.YEL], speed: 3, up: 1.2, size: .12, life: .4, grav: 0 }); shake(c, .18); });
  on('calc_error', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.8, ev.z, 5, { color: [C.RED], speed: 1, up: .8, size: .08, life: .4, grav: 0 }); });
  on('shelf_start', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.2, ev.z, 5, { color: WOODS, speed: 1, up: .6, size: .1, life: .3, grav: 1 }); });
  on('shelf_block', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.2, ev.z, 8, { color: WOODS, speed: 2.4, up: 1.4, size: .12, life: .4, grav: 3 }); ring(c, ev.x, ev.y, ev.z, C.WOOD, .3, 2.4, .3, .4); });
  on('shelf_break', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.3, ev.z, 20, { color: WOODS.concat([C.STEEL]), speed: 3.4, up: 2.4, size: .16, life: .6, grav: 4 }); shake(c, .15); });
  on('charge_launch', (ev, c) => { c.fx.burst(ev.x, ev.y + .6, ev.z, 12, { color: WOODS.concat([C.WHITE]), speed: 2.6, up: 1, size: .13, life: .5, grav: 2 }); ring(c, ev.x, ev.y, ev.z, C.WOOD, .3, 2.4, .3, .4); shake(c, .08); });
  on('charge_debris', (ev, c) => { c.fx.puff(ev.x, ev.y + .5, ev.z, C.WOOD, .26, .4, .2); });
  on('barrage_throw', (ev, c) => { c.fx.burst(ev.x + ev.dx, ev.y + 1.4, ev.z + ev.dz, 4, { color: [C.WHITE, C.WATER, C.BLUE], speed: 1.6, up: .6, size: .09, life: .3, grav: 1 }); });
  on('vanity_pull', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.5, ev.z, C.ORANGE, 1.8, .4, (ev.frames || 40) / 60, .55); });
  on('vanity_target', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.RED, ev.radius, ev.radius, ev.frames / 60 + .4, .45); ring(c, ev.x, ev.y, ev.z, C.WHITE, ev.radius * .3, ev.radius, ev.frames / 60, .35); });

  /* ---------------------------------------------------------------- the ultimate: cutscene beats */
  on('blank_still', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.GREEN, .5, 4, .8, .3); });
  on('bottles_appear', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.5, ev.z, 10, { color: [C.BOTTLE, C.GLASS, C.WHITE], speed: 1.2, up: 1, size: .1, life: .5, grav: 0 }); });
  on('blank_drink', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.8, ev.z, 5 + ev.n * 2, { color: [C.RED, C.ORANGE, C.GLASS], speed: 1.4, up: 1.4, size: .09, life: .5, grav: 0 }); });
  on('sheet_errors', (ev, c) => { c.fx.burst(ev.x, ev.y + 2, ev.z, 14, { color: [C.RED, C.ORANGE], speed: 2, up: 1.4, size: .12, life: .5, grav: 0 }); });
  on('laptop_slam', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.1, ev.z, C.WHITE, .3, 4, .4, .7); c.fx.burst(ev.x, ev.y + 1.2, ev.z, 20, { color: [C.WHITE, C.RED, C.GREY], speed: 4, up: 2, size: .14, life: .5, grav: 2 }); shake(c, .3); });
  on('blank_rage', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.RED, .4, 5, .7, .6); shake(c, .25); });
  on('bath_build', (ev, c) => { c.fx.ring('ground', ev.x, ev.y + .1, ev.z, C.WHITE, 1, 8, 1.0, .4); c.fx.burst(ev.x, ev.y + 2.5, ev.z, 40, { color: [C.TILE, C.WHITE, C.RUNE, C.GREEN2], speed: 3, up: 3, size: .14, life: .9, grav: 0 }); shake(c, .12); });
  on('shelf_rip', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 26, { color: WOODS.concat([C.STEEL, C.WHITE]), speed: 4, up: 3, size: .17, life: .8, grav: 4 }); c.fx.ring('sphere', ev.x, ev.y, ev.z, C.WOOD, .3, 3, .4, .6); shake(c, ev.first ? .3 : .18); });
  on('blank_drunk', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.RED, .5, ev.radius || 6, .6, .8); ring(c, ev.x, ev.y, ev.z, C.ORANGE, .5, ev.radius || 6, .6, .6); shake(c, .4); });
  on('chain_start', (ev, c) => { ring(c, ev.x, 0, ev.z, C.RED, .5, 12, .8, .4); shake(c, .3); });
  on('chain_break', (ev, c) => {                                                                    // each link of the chain reaction: a crash, debris raining down, a growing shake
    c.fx.burst(ev.x, ev.y + 1.2, ev.z, 16, { color: WOODS.concat([C.PORC, C.WATER, C.WHITE]), speed: 4.2, up: 3.6, size: .18, life: .8, grav: 5 });
    ring(c, ev.x, ev.y, ev.z, C.ORANGE, .3, 3.2, .4, .6); shake(c, .12 + .25 * (ev.n / (ev.of || 1)));
  });
  on('ult_phase', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.ORANGE, 1, 10, .6, .4); shake(c, .22); });
  /* ---------------------------------------------------------------- destruction (placeholder) */
  on('prop_break', (ev, c) => {
    const k = ev.kind, cols = k === 'toilet' || k === 'vanity' ? WOODS.concat([C.PORC, C.WATER]) : k === 'mirror' ? [C.STEEL, C.WHITE, C.RUNE] : k === 'towels' ? [C.BLUE, C.WHITE] : k === 'accessories' ? PAPERS.concat(SPL) : WOODS;
    c.fx.burst(ev.x, ev.y + .6, ev.z, k === 'shelf' ? 18 : 24, { color: cols, speed: 3.6, up: 2.8, size: .16, life: .7, grav: 4 }); c.fx.ring('ground', ev.x, (ev.y || 0) + .1, ev.z, C.WOOD, .3, 2.8, .35, .4);
    if (ev.how === 'smashed' || ev.how === 'torn') shake(c, .12);
  });
  on('shelf_new', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 8, { color: [C.RUNE, C.WHITE], speed: 1, up: 1, size: .1, life: .5, grav: 0 }); });
  on('plumbing_spray', (ev, c) => { for (let i = 0; i < 3; i++) c.fx.burst(ev.x + (i - 1) * 1.6, ev.y + 1.6, ev.z, 8, { color: SPL, speed: 3, up: 3.5, size: .1, life: .7, grav: 5 }); });
  on('last_shelf', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.YEL, .5, 2.2, .7, .4); });
  on('shelf_straighten', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 5, { color: [C.WHITE, C.YEL], speed: .8, up: .6, size: .07, life: .4, grav: 0 }); });
  on('shelf_crooked', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 4, { color: [C.RED], speed: .8, up: .8, size: .08, life: .4, grav: 0 }); });
  on('tape_out', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.3, ev.z, 3, { color: [C.YEL, C.WHITE], speed: .8, up: .6, size: .07, life: .4, grav: 0 }); });
  on('tape_measure', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.8, ev.z, 3, { color: [C.YEL], speed: .6, up: .8, size: .06, life: .6, grav: 0 }); });
  on('finale_lose', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.RED, .4, 6, .6, .7); shake(c, .35); });
  on('bath_target', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.RED, ev.radius, ev.radius, ev.frames / 60 + .3, .5); ring(c, ev.x, ev.y, ev.z, C.ORANGE, ev.radius * .3, ev.radius, ev.frames / 60, .4); ring(c, ev.x, ev.y, ev.z, C.WHITE, ev.radius * .1, ev.radius * .95, ev.frames / 60, .25); });
  on('shelf_final_rip', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.2, ev.z, 20, { color: WOODS, speed: 3, up: 3, size: .16, life: .6, grav: 3 }); shake(c, .3); });
  on('bath_collapse', (ev, c) => {                                                                                    // the cartoon explosion: shockwave, flying shelves / paper / accessories / bottles, floating spreadsheet errors, controlled screen shake
    c.fx.ring('ground', ev.x, ev.y + .1, ev.z, C.ORANGE, 1, ev.radius * 1.7, .9, .8); c.fx.ring('ground', ev.x, ev.y + .15, ev.z, C.WHITE, .5, ev.radius * 1.1, .55, .7); c.fx.ring('sphere', ev.x, ev.y + 1.6, ev.z, C.YEL, .5, ev.radius * 1.2, .7, .5);
    c.fx.burst(ev.x, ev.y + 1, ev.z, 60, { color: [C.ORANGE, C.YEL, C.WHITE, C.RED], speed: 7, up: 5, size: .28, life: 1.1, grav: 3 });
    c.fx.burst(ev.x, ev.y + 1, ev.z, 30, { color: WOODS, speed: 6, up: 7, size: .26, life: 1.5, grav: 4 }); c.fx.burst(ev.x, ev.y + 1, ev.z, 20, { color: PAPERS, speed: 5, up: 6, size: .22, life: 1.8, grav: 1.5 });
    c.fx.burst(ev.x, ev.y + 1, ev.z, 14, { color: [C.BOTTLE, C.GLASS], speed: 6, up: 7, size: .2, life: 1.5, grav: 4 }); c.fx.burst(ev.x, ev.y + 1, ev.z, 14, { color: [C.RED, C.PAPER], speed: 3, up: 4, size: .3, life: 1.6, grav: -.3 });
    shake(c, 1.0);
  });
  on('assessment', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.8, ev.z, 8, { color: [C.GREEN, C.PAPER], speed: 1, up: 1.6, size: .1, life: .7, grav: 0 }); });
  on('blank_fidget', () => { });
})();
