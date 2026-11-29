/* ==== characters/blank_llama/entities.js — Clear's world objects and event effects (BROWSER) ====
   Entity visuals: blank_cell (spreadsheet-cell projectile), blank_item (Grand Exchange item), blank_bottle (the thrown empty bottle), blank_glyph (teleport symbols),
   bath_prop (shelf / mirror / vanity / sink / toilet / towels; also the flying vanity), bath_acc (accessories: Bathroom Barrage + ambient flying).
   Event effects: every ability beat, Optimization, the whole Shelving Incident (bathroom build, shelf tearing, debris, plumbing spray, the WARNED collapse), the rivalry pop-ups.
   The destruction here is a PLACEHOLDER (pooled cartoon debris + shockwave rings); the production target is Unreal Chaos Destruction (see UNREAL_MIGRATION.md §4d).
   Cartoon only. Cached geometry; particles use the shared pooled fx. Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.blankKit, C = K.C, PI = Math.PI;
  const { clamp, ease, add, SPH, BOX } = K;
  const on = R.onEvent, ring = (c, x, y, z, col, a, b, l, o) => c.fx.ring('ground', x, Math.max(.06, (y || 0) + .08), z, col, a, b, l, o);
  const shake = (c, v) => { if (c.shock) c.shock.v = Math.max(c.shock.v, v); };
  const WOODS = [C.WOOD, C.WOOD2, C.GOLD], PAPERS = [C.WHITE, C.PAPER, C.GREEN2], SPL = [C.WATER, C.WHITE, C.RUNE];

  /* ---------------------------------------------------------------- entity visuals */
  R.visuals.register('blank_cell', e => {
    const v = e.visual || {}, root = new THREE.Group(), s = K.textSprite(v.text || '=SUM()', '#12301a', 1.5, '#f4f7f2'), g = new THREE.Mesh(BOX(), K.add(v.emp ? C.YEL : C.GREEN, .35));
    g.scale.set(.9, .5, .12); root.add(g); root.add(s); s.position.y = .02;
    root.userData.update = (en, c) => { root.rotation.y = Math.atan2(en.vx || 0, en.vz || 1) * 0 ; g.rotation.z = Math.sin(en.age * .3) * .08; if (c.frame % 4 === 0) c.fx.puff(en.x, en.y, en.z, v.emp ? C.YEL : C.GREEN2, .12, .22, 0); };
    root.userData.dispose = () => { g.material.dispose(); s.material.dispose(); };
    return root;
  });
  R.visuals.register('blank_item', e => {
    const v = e.visual || {}, root = new THREE.Group(), it = K.item(v.item, 1.6), glow = new THREE.Mesh(SPH(), add(v.item === 'rune' ? C.RUNE : v.item === 'potion' ? C.POTION : C.GOLD, .18));
    glow.scale.setScalar(.7); root.add(it); root.add(glow);
    root.userData.update = (en, c) => { it.rotation.set(en.age * .12, en.age * .2, en.age * (v.item === 'sword' ? .0 : .1)); if (v.item === 'sword') it.rotation.set(1.5, 0, Math.atan2(en.vx || 0, en.vz || 1)); if (c.frame % 3 === 0) c.fx.puff(en.x, en.y, en.z, v.item === 'rune' ? C.RUNE : v.item === 'potion' ? C.POTION : v.item === 'coins' ? C.GOLD : C.WHITE, .16, .3, 0); };
    root.userData.dispose = () => { glow.material.dispose(); };
    return root;
  });
  R.visuals.register('blank_bottle', e => {
    const root = new THREE.Group(), b = K.bottle(true, 2.2); root.add(b);
    root.userData.update = (en, c) => { b.rotation.set(en.age * .35, 0, en.age * .22); };
    root.userData.dispose = () => { };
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
      case 'shelf': m = K.shelf(v.crooked); m.scale.setScalar(1.6); break;
      case 'mirror': m = K.mirror(); m.scale.setScalar(1.6); break;
      case 'vanity': m = K.vanity(v.flying ? 1.1 : 1.4); break;
      case 'toilet': m = K.toilet(); m.scale.setScalar(1.5); break;
      case 'towels': m = K.towel(C.BLUE); m.scale.setScalar(1.5); break;
      case 'accessories': m = K.accessory(K.ACC[(v.i || 0) % K.ACC.length]); m.scale.setScalar(1.6); break;
      default: m = K.accessory(K.ACC[(v.i || 0) % K.ACC.length]); m.scale.setScalar(1.6);
    }
    root.add(m);
    root.userData.update = (en, c) => {
      if (v.flying) { m.rotation.set(en.age * .12, en.age * .09, en.age * .06); return; }
      root.rotation.y = en.yaw || 0; const k = clamp(en.age / 16, 0, 1); root.scale.setScalar(.2 + .8 * ease(k));          // materializes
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
  HF.blank_sword = { n: 16, c: [C.STEEL, C.RUNE, C.WHITE], size: .14, ring: 2.6, rc: C.RUNE }; HF.blank_cell = { n: 6, c: [C.GREEN, C.PAPER, C.WHITE], size: .1, ring: 1.0, rc: C.GREEN2 };
  HF.blank_rune = { n: 10, c: [C.RUNE, C.WHITE], size: .12, ring: 1.6, rc: C.RUNE }; HF.blank_item = { n: 8, c: [C.STEEL, C.WHITE, C.GOLD], size: .11, ring: 1.2, rc: C.STEEL }; HF.blank_coin = { n: 12, c: [C.GOLD, C.YEL], size: .1, ring: 1.4, rc: C.GOLD };
  HF.blank_potion = { n: 14, c: [C.POTION, C.WHITE, C.GREEN], size: .13, ring: 2.8, rc: C.POTION }; HF.blank_lobster = { n: 12, c: [C.RED, C.WHITE], size: .13, ring: 1.6, rc: C.RED }; HF.blank_bottle = { n: 8, c: [C.BOTTLE, C.GLASS, C.WHITE], size: .1, ring: 1.0, rc: C.GLASS };
  HF.blank_counter = { n: 16, c: [C.GREEN, C.WHITE, C.YEL], size: .13, ring: 2.8, rc: C.GREEN }; HF.blank_acc = { n: 8, c: [C.WHITE, C.WATER, C.BLUE], size: .1, ring: 1.0, rc: C.WATER };
  HF.blank_shelf = { n: 12, c: WOODS, size: .15, ring: 1.6, rc: C.WOOD }; HF.blank_shelf_slam = { n: 16, c: WOODS.concat([C.WHITE]), size: .18, ring: 2.8, rc: C.WOOD }; HF.blank_shelf_heavy = { n: 22, c: WOODS.concat([C.STEEL]), size: .2, ring: 3.6, rc: C.WOOD2 };
  HF.blank_vanity = { n: 40, c: WOODS.concat([C.PORC, C.WATER]), size: .26, ring: 6, rc: C.WATER }; HF.blank_break = { n: 10, c: WOODS, size: .14, ring: 1.6, rc: C.WOOD }; HF.blank_transform = { n: 30, c: [C.RED, C.ORANGE, C.WHITE], size: .2, ring: 4.2, rc: C.RED };
  HF.blank_collapse = { n: 120, c: WOODS.concat([C.PORC, C.WATER, C.WHITE, C.BOTTLE, C.RED, C.YEL]), size: .32, ring: 11, rc: C.ORANGE };

  /* ---------------------------------------------------------------- small beats */
  on('opt_level', (ev, c) => { if (ev.up) { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.GREEN, .3, 1.6 + ev.level * .5, .45, .5); c.fx.burst(ev.x, ev.y + 1.6, ev.z, 4 + ev.level * 3, { color: [C.GREEN, C.WHITE, C.PAPER], speed: 1.6, up: 1.6, size: .08, life: .5, grav: 1 }); } });
  on('opt_spend', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.1, ev.z, C.WHITE, .4, 2.2, .3, .5); });
  on('sword_pull', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.4, ev.z, ev.emp ? C.YEL : C.RUNE, 1.6, .3, (ev.frames || 26) / 60, .5); });
  on('sheet_open', (ev, c) => { c.fx.burst(ev.x + ev.dx, ev.y + 1.2, ev.z + ev.dz, 6, { color: [C.PAPER, C.GREEN, C.WHITE], speed: 1.6, up: .6, size: .1, life: .35, grav: 0 }); });
  on('sheet_aim', (ev, c) => { const n = 5; for (let i = 1; i <= n; i++) c.fx.burst(ev.x + ev.dx * ev.range * i / n * .6 + 0 * i, ev.y + 1.1, ev.z + ev.dz * ev.range * i / n * .6, 1, { color: [C.GREEN], speed: 0, up: 0, size: .08, life: .35, grav: 0 }); });
  on('sheet_done', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.6, ev.z, 5, { color: [C.GREEN, C.WHITE], speed: 1.2, up: 1.4, size: .07, life: .5, grav: 0 }); });
  on('ge_launch', (ev, c) => { c.fx.burst(ev.x + ev.dx, ev.y + 1.3, ev.z + ev.dz, 10, { color: [C.GOLD, C.RUNE, C.WHITE], speed: 2.4, up: .8, size: .1, life: .35, grav: 0, dirX: ev.dx, dirZ: ev.dz, bias: 1.2 }); shake(c, ev.emp ? .14 : .06); });
  on('ge_bounce', (ev, c) => { c.fx.burst(ev.x, ev.y + .1, ev.z, 5, { color: [C.GOLD, C.WHITE], speed: 1.2, up: 1.4, size: .08, life: .3, grav: 3 }); ring(c, ev.x, ev.y, ev.z, C.GOLD, .2, 1.0, .25, .4); });
  on('ge_end', (ev, c) => { c.fx.burst(ev.x, ev.y + .3, ev.z, 8, { color: [C.GOLD, C.WHITE], speed: 1.8, up: 1.4, size: .1, life: .4, grav: 3 }); });
  on('drink_pull', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.8, ev.z, 3, { color: [C.GLASS, C.WHITE], speed: .5, up: 1, size: .06, life: .6, grav: -.3 }); });
  on('drink_done', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.GREEN, .3, 2.2, .4, .5); c.fx.burst(ev.x, ev.y + 1.6, ev.z, 8, { color: [C.GREEN, C.YEL, C.WHITE], speed: 1.8, up: 1.8, size: .09, life: .5, grav: 0 }); });
  on('bottle_bounce', (ev, c) => { c.fx.burst(ev.x, ev.y + .1, ev.z, 6, { color: [C.GLASS, C.WHITE], speed: 1.4, up: 1.6, size: .08, life: .3, grav: 3 }); });
  on('bottle_end', (ev, c) => { c.fx.burst(ev.x, ev.y + .2, ev.z, 14, { color: [C.BOTTLE, C.GLASS, C.WHITE], speed: 2.4, up: 2, size: .1, life: .5, grav: 4 }); });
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
