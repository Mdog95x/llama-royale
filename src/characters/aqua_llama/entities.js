/* ==== characters/aqua_llama/entities.js — Aqua Llama's world objects and event effects (BROWSER) ====
   Entity visuals: aqua_dyn (a cartoon dynamite bundle that blinks as its fuse runs out), aqua_tire (a rolling / thrown tire), aqua_car (the stunt car in flight), aqua_smoke (the Smoke Break cloud).
   Event effects: Adrenaline level-ups and spends, the dynamite lob / bounce / warning / blast, tires, Light Weight, Smoke Break, Full Send, Tire Bounce, and every beat of Highway to Hell.
   Everything is a cartoon (no realistic explosives, no graphic content); aqua-coloured blasts. All meshes use cached geometry; particles go through the shared pooled fx.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.aquaKit, C = K.C, PI = Math.PI;
  const { clamp, ease, add, SPH } = K;
  const on = R.onEvent, ring = (c, x, y, z, col, a, b, l, o) => c.fx.ring('ground', x, Math.max(.06, y + .08), z, col, a, b, l, o);
  const BL = [C.AQUA, C.AQUA2, C.WHITE, C.ORANGE];

  /* ---------------------------------------------------------------- entity visuals */
  R.visuals.register('aqua_dyn', e => {
    const v = e.visual || {}, root = new THREE.Group(), body = K.dynamite(v.big); root.add(body);
    const warn = new THREE.Mesh(SPH(), add(C.REDL, 0)); warn.scale.setScalar(.75); root.add(warn);
    root.userData.update = (en, c) => {
      const left = (v.fuse || 56) - en.age, blink = left < (v.warn || 26), fast = left < 12;
      body.rotation.set(en.age * .22, en.age * .13, 0);
      const k = blink ? (Math.floor(en.age / (fast ? 2 : 4)) % 2) : 0; warn.material.opacity = k ? .55 : 0; warn.scale.setScalar(.6 + (blink ? (1 - left / (v.warn || 26)) * .5 : 0));
      const sp = body.userData.spark; if (sp) sp.scale.setScalar(.05 + Math.abs(Math.sin(en.age * .9)) * .06);
      if (c.frame % 2 === 0) c.fx.puff(en.x, en.y + .35, en.z, C.SPARK, .08, .25, 0);
    };
    root.userData.dispose = () => { warn.material.dispose(); };
    return root;
  });
  R.visuals.register('aqua_tire', e => {
    const v = e.visual || {}, root = new THREE.Group(), t = K.tire(v.emp); root.add(t); if (v.ult) t.scale.setScalar(1.15);
    root.userData.update = (en, c) => {
      const sp = Math.hypot(en.vx, en.vz); if (sp > .005) root.rotation.y = Math.atan2(en.vx, en.vz); t.userData.spin.rotation.x += sp * 1.8 + .05;
      const lf = en.life != null ? en.life : 99; if (lf < 14) root.scale.setScalar(Math.max(.05, lf / 14));
      if (c.frame % 3 === 0 && en.y < .3) c.fx.puff(en.x, en.y + .05, en.z, C.SMOKE, .12, .25, 0);
      if (v.emp && c.frame % 3 === 0) c.fx.puff(en.x, en.y + .5, en.z, C.AQUA2, .12, .25, 0);
    };
    root.userData.dispose = () => { };
    return root;
  });
  R.visuals.register('aqua_car', e => {
    const root = new THREE.Group(), car = K.car(); car.scale.setScalar(1.3); root.add(car);
    root.userData.update = (en, c) => { root.rotation.set(en.age * .09, (en.visual && en.visual.ang) || 0, en.age * .13); if (c.frame % 2 === 0) { c.fx.puff(en.x, en.y, en.z, C.AQUA, .5, .5, 0); c.fx.burst(en.x, en.y, en.z, 2, { color: [C.ORANGE, C.SPARK], speed: 1.5, size: .16, life: .4, grav: 0 }); } };
    root.userData.dispose = () => { };
    return root;
  });
  R.visuals.register('aqua_smoke', e => {
    const v = e.visual || {}, root = new THREE.Group(), puffs = [];
    for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: C.SMOKE, transparent: true, opacity: .3, depthWrite: false })); puffs.push(s); root.add(s); }
    root.userData.update = (en, c) => {
      const lf = en.life != null ? en.life : 99, k = clamp(lf / 40, 0, 1) * clamp(en.age / 10, 0, 1), r = v.radius || 2.5;
      puffs.forEach((s, i) => { const a = en.age * .02 * (i % 2 ? 1 : -1) + i * 1.05, d = r * (.35 + (i % 3) * .2); s.position.set(Math.cos(a) * d, .5 + (i % 3) * .3 + Math.sin(en.age * .05 + i) * .12, Math.sin(a) * d); s.scale.setScalar((.7 + (i % 3) * .25) * (.6 + k * .4) * (r / 2.5)); s.material.opacity = .26 * k; });
    };
    root.userData.dispose = () => { puffs.forEach(s => s.material.dispose()); };
    return root;
  });

  /* ---------------------------------------------------------------- hit effect recipes */
  const HF = R.hitFx;
  HF.aq_1 = { n: 5, c: [C.AQUA, C.WHITE], size: .09, ring: .7, rc: C.AQUA }; HF.aq_2 = { n: 8, c: [C.AQUA, C.AQUA2, C.WHITE], size: .11, ring: 1.0, rc: C.AQUA2 };
  HF.aq_3 = { n: 10, c: [C.AQUA, C.AQUA2, C.WHITE], size: .12, ring: 1.3, rc: C.AQUA2 }; HF.aq_4 = { n: 20, c: [C.AQUA, C.AQUA2, C.WHITE, C.ORANGE], size: .16, ring: 2.4, rc: C.AQUA2 };
  HF.aq_air = { n: 7, c: [C.AQUA, C.AQUA2, C.WHITE], size: .1, ring: 1.0, rc: C.AQUA }; HF.aqua_tire = { n: 12, c: [C.RUBBER, C.AQUA, C.SMOKE], size: .13, ring: 1.6, rc: C.AQUA };
  HF.aqua_boom = { n: 30, c: BL, size: .2, ring: 3.2, rc: C.AQUA2 }; HF.aqua_fs = { n: 22, c: BL, size: .17, ring: 2.6, rc: C.AQUA2 }; HF.aqua_bounce = { n: 14, c: [C.RUBBER, C.AQUA2, C.WHITE], size: .14, ring: 2.2, rc: C.AQUA };
  HF.aqua_puke = { n: 4, c: [C.GREEN, C.FOAM], size: .09, ring: .6, rc: C.GREEN }; HF.aqua_car = { n: 24, c: BL, size: .2, ring: 3.0, rc: C.AQUA2 }; HF.aqua_crash = { n: 50, c: BL, size: .26, ring: 6, rc: C.AQUA2 };

  /* ---------------------------------------------------------------- event effects: Adrenaline and the abilities */
  on('adr_level', (ev, c) => { if (ev.up) { ring(c, ev.x, ev.y, ev.z, C.AQUA2, .5, 1.8 + ev.level * .5, .4, .55); c.fx.burst(ev.x, ev.y + 1.2, ev.z, 8 + ev.level * 4, { color: [C.AQUA, C.AQUA2, C.WHITE], speed: 2 + ev.level, up: 2.5, size: .1, life: .5, grav: 2 }); } });
  on('adr_full', (ev, c) => { const f = c.m.fighters[ev.id]; if (f) c.fx.ring('sphere', f.x, f.y + 1.2, f.z, C.RED, .4, 3.2, .4, .5); });
  on('adr_gain', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 3, { color: [C.AQUA2, C.WHITE], speed: 1.5, up: 1.5, size: .07, life: .4, grav: -1 }); });
  on('adr_spend', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.6, ev.z, 12, { color: [C.RED, C.ORANGE, C.AQUA2], speed: 3, up: 1.5, size: .1, life: .5, grav: 3 }); });
  on('adr_recover', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.AQUA2, .4, 2.4, .4, .5); });
  on('flip_land', (ev, c) => { K.burstBoom(c, ev.x, ev.y + .2, ev.z, false, { n: 10, speed: 3 }); ring(c, ev.x, ev.y, ev.z, C.AQUA, .4, 1.8, .35, .5); });
  on('adr_combo', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.AQUA2, .3, 2, .3, .5); });
  on('adr_dodge', (ev, c) => { c.fx.burst(ev.x, ev.y + 1, ev.z, 6, { color: [C.AQUA, C.AQUA2], speed: 2, size: .1, life: .4, grav: 0 }); });
  on('stunt_flip', (ev, c) => { c.fx.burst(ev.x, ev.y + .3, ev.z, 8, { color: [C.AQUA, C.AQUA2, C.WHITE], speed: 3, up: 1.5, size: .1, life: .4, grav: 1 }); });
  on('dyn_pull', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.2, ev.z, 4, { color: [C.SPARK, C.ORANGE], speed: 1.5, up: 1, size: .07, life: .4, grav: 0 }); });
  on('dyn_throw', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 6, { color: [C.SPARK, C.ORANGE, C.AQUA2], speed: 2.4, size: .09, life: .4, grav: 1, dirX: ev.dx, dirZ: ev.dz, bias: 3 }); if (ev.emp) c.fx.ring('sphere', ev.x, ev.y, ev.z, C.RED, .3, 1.4, .3, .5); if (ev.flair) c.fx.ring('sphere', ev.x, ev.y, ev.z, C.AQUA2, .3, 1.2, .3, .5); });
  on('dyn_bounce', (ev, c) => { c.fx.burst(ev.x, ev.y + .1, ev.z, 3, { color: [C.SMOKE, C.SPARK], speed: 1.4, up: 1, size: .08, life: .3, grav: 2 }); });
  on('dyn_warn', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + .3, ev.z, C.REDL, .3, 1.2, .3, .4); });
  on('dyn_fizzle', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.3, ev.z, 4, { color: [C.SMOKE, C.SPARK], speed: 1, up: 1, size: .08, life: .4, grav: -.5 }); });
  on('dyn_boom', (ev, c) => { K.burstBoom(c, ev.x, ev.y + .4, ev.z, ev.big || ev.ult); ring(c, ev.x, ev.y, ev.z, C.AQUA2, .5, ev.radius * 1.2, .4, .75); ring(c, ev.x, ev.y, ev.z, C.WHITE, .3, ev.radius * .8, .3, .5); c.fx.ring('sphere', ev.x, ev.y + .6, ev.z, C.AQUA, .4, ev.radius * 1.4, .35, .5); c.shock.v = Math.max(c.shock.v, ev.big ? .3 : ev.ult ? .18 : .22); });
  on('tire_throw', (ev, c) => { c.fx.burst(ev.x, ev.y + .3, ev.z, 5, { color: [C.SMOKE, C.AQUA], speed: 2, size: .1, life: .4, grav: 0, dirX: ev.dx, dirZ: ev.dz, bias: 3 }); });
  on('tire_bounce', (ev, c) => { c.fx.burst(ev.x, ev.y + .1, ev.z, 3, { color: [C.SMOKE, C.AQUA], speed: 1.4, up: 1.2, size: .09, life: .3, grav: 2 }); });
  on('tire_wall', (ev, c) => { c.fx.burst(ev.x, ev.y + .4, ev.z, 5, { color: [C.RUBBER, C.AQUA2, C.WHITE], speed: 2.4, up: 1.4, size: .1, life: .35, grav: 3 }); });
  on('lw_swig', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.4, ev.z, C.BEER, .3, 1.0, .3, .3); });
  on('lw_retch', (ev, c) => { const f = c.m.fighters[ev.id]; if (f) c.fx.burst(f.x + Math.sin(f.atkAng) * .5, f.y + 1.2, f.z + Math.cos(f.atkAng) * .5, 5, { color: [C.GREEN, C.FOAM], speed: 1.4, up: .6, size: .08, life: .35, grav: 4, dirX: Math.sin(f.atkAng), dirZ: Math.cos(f.atkAng), bias: 2 }); });   // a brief, cartoon retch
  on('lw_stumble', (ev, c) => { c.fx.burst(ev.x, ev.y + .3, ev.z, 8, { color: [C.SMOKE, C.AQUA], speed: 2, up: 1, size: .12, life: .4, grav: 1 }); ring(c, ev.x, ev.y, ev.z, C.GREEN, .4, 2.0, .3, .4); });
  on('smoke_puff', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.2, ev.z, 14, { color: [C.SMOKE, 0xffffff, C.AQUA2], speed: 1.6, up: .8, size: .3, life: 1.2, grav: -.3, spread: 1.2 }); ring(c, ev.x, ev.y, ev.z, C.SMOKE, .4, ev.radius || 2.5, .6, .35); });
  on('fs_toss', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 8, { color: [C.SPARK, C.ORANGE, C.RED], speed: 2.4, up: -1, size: .1, life: .4, grav: 2 }); });
  on('fs_blast', (ev, c) => { K.burstBoom(c, ev.x, ev.y + .3, ev.z, ev.emp); ring(c, ev.x, ev.y, ev.z, C.AQUA2, .5, ev.radius * 1.2, .4, .7); c.shock.v = Math.max(c.shock.v, ev.emp ? .32 : .22); });
  on('fs_trail', (ev, c) => { c.fx.puff(ev.x, ev.y + .5, ev.z, ev.lvl >= 3 ? C.AQUA2 : C.AQUA, .45, .45, 0); c.fx.burst(ev.x, ev.y + .5, ev.z, 2, { color: [C.ORANGE, C.AQUA2], speed: 1, size: .12, life: .35, grav: 0 }); });
  on('tb_start', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.AQUA, 1.4, .7, ev.frames / 60, .3); });
  on('tb_catch', (ev, c) => { c.shock.v = Math.max(c.shock.v, .18); c.fx.burst(ev.x, ev.y + .8, ev.z, 16, { color: [C.RUBBER, C.AQUA2, C.WHITE], speed: 5, size: .14, life: .5, grav: 1 }); c.fx.ring('sphere', ev.x, ev.y + .8, ev.z, C.WHITE, .4, 2.6, .3, .5); });
  on('tb_fizzle', (ev, c) => { c.fx.burst(ev.x, ev.y + .1, ev.z, 3, { color: [C.SMOKE, C.AQUA], speed: 1, up: 1, size: .09, life: .3, grav: 3 }); });
  on('aqua_gesture', (ev, c) => { if (ev.kind === 'puff') c.fx.burst(ev.x, ev.y + 1.6, ev.z, 5, { color: [C.SMOKE, 0xffffff], speed: .7, up: .8, size: .18, life: 1, grav: -.2 }); });
  on('aqua_trick', (ev, c) => { c.fx.burst(ev.x, ev.y + .8, ev.z, 4, { color: [C.AQUA, C.AQUA2], speed: 1.4, size: .08, life: .3, grav: 0 }); });

  /* ---------------------------------------------------------------- Highway to Hell */
  on('dyn_light', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.5, ev.z, 8, { color: [C.SPARK, C.ORANGE, 0xffffff], speed: 2, up: 1.4, size: .08, life: .4, grav: 1 }); });
  on('aqua_smile', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.7, ev.z, C.AQUA2, .3, 1.0, .5, .3); });
  on('dyn_throw_back', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.4, ev.z, 6, { color: [C.SPARK, C.ORANGE], speed: 2, size: .08, life: .4, grav: 1, dirX: ev.dx, dirZ: ev.dz, bias: 3 }); });
  on('car_boom', (ev, c) => { c.shock.v = Math.max(c.shock.v, .6); K.burstBoom(c, ev.x, ev.y + .6, ev.z, true, { n: 50 }); ring(c, ev.x, ev.y, ev.z, C.AQUA2, .5, 7, .6, .8); ring(c, ev.x, ev.y, ev.z, C.WHITE, .4, 4, .4, .6); c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, C.AQUA, .5, 6, .5, .5); });
  on('flip_in', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.5, ev.z, 8, { color: [C.AQUA, C.AQUA2, 0xffffff], speed: 3, size: .1, life: .5, grav: 1 }); });
  on('car_rev', (ev, c) => { c.shock.v = Math.max(c.shock.v, .2); c.fx.burst(ev.x, ev.y + .3, ev.z, 12, { color: [C.SMOKE, C.AQUA, C.ORANGE], speed: 3, up: 1, size: .22, life: .6, grav: 0 }); });
  on('car_start', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.AQUA2, .5, 4, .5, .7); c.shock.v = Math.max(c.shock.v, .25); });
  on('car_phase', (ev, c) => { c.shock.v = Math.max(c.shock.v, .3); ring(c, ev.x, ev.y, ev.z, ev.ph === 2 ? C.RED : C.ORANGE, .5, 5, .5, .7); c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, C.AQUA2, .4, 4, .4, .5); });
  on('car_skid', (ev, c) => { c.fx.puff(ev.x, ev.y + .1, ev.z, ev.ph >= 1 ? 0xffb070 : 0xdddddd, .3, .5, .1); if (ev.ph >= 1) c.fx.burst(ev.x, ev.y + .2, ev.z, 1, { color: [C.ORANGE, C.SPARK], speed: 2, up: .8, size: .08, life: .3, grav: 3 }); });
  on('car_wall', (ev, c) => { c.shock.v = Math.max(c.shock.v, .12); c.fx.burst(ev.x, ev.y + .5, ev.z, 10, { color: [C.SPARK, C.ORANGE, C.AQUA2], speed: 4, up: 1.5, size: .1, life: .4, grav: 3 }); });
  on('car_jump', (ev, c) => { c.fx.puff(ev.x, ev.y + .2, ev.z, C.SMOKE, .6, .4, 0); });
  on('car_land', (ev, c) => { c.shock.v = Math.max(c.shock.v, .1); ring(c, ev.x, ev.y, ev.z, C.AQUA, .3, 2.6, .3, .5); c.fx.burst(ev.x, ev.y + .1, ev.z, 8, { color: [C.SMOKE, C.AQUA], speed: 3, up: .8, size: .2, life: .5, grav: 0 }); });
  on('car_roll', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, C.AQUA2, .5, 2.4, .35, .5); });
  on('car_hit', (ev, c) => { c.shock.v = Math.max(c.shock.v, .18); K.burstBoom(c, ev.x, ev.y, ev.z, false, { n: 16 }); });
  on('car_warn', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.RED, ev.radius, ev.radius, ev.frames / 60, .3); ring(c, ev.x, ev.y, ev.z, 0xffffff, ev.radius * .35, ev.radius, ev.frames / 60, .35); c.fx.ring('sphere', ev.x, ev.y + 8, ev.z, C.RED, .6, 2.4, ev.frames / 60, .25); });
  on('car_ramp', (ev, c) => { c.fx.burst(ev.x, ev.y + .2, ev.z, 14, { color: [C.SMOKE, C.AQUA, C.ORANGE], speed: 4, up: 1, size: .25, life: .6, grav: 0 }); });
  on('car_launch', (ev, c) => { c.shock.v = Math.max(c.shock.v, .5); K.burstBoom(c, ev.x, ev.y + .5, ev.z, true); ring(c, ev.x, ev.y, ev.z, C.AQUA2, .5, 6, .5, .8); });
  on('car_bail', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.4, ev.z, 12, { color: [C.AQUA, C.AQUA2, 0xffffff], speed: 3, up: 3, size: .12, life: .6, grav: 3 }); });
  on('car_crash', (ev, c) => { c.shock.v = Math.max(c.shock.v, 1.0); K.burstBoom(c, ev.x, ev.y + 1, ev.z, true, { n: 80, speed: 12 }); ring(c, ev.x, ev.y, ev.z, 0xffffff, .5, ev.radius, ev.expand / 60 + .2, .9); ring(c, ev.x, ev.y, ev.z, C.AQUA2, .5, ev.radius * .8, ev.expand / 60 + .15, .7); c.fx.ring('sphere', ev.x, ev.y + 1.5, ev.z, C.AQUA, .5, ev.radius, ev.expand / 60 + .1, .6); c.fx.burst(ev.x, ev.y + 1.5, ev.z, 30, { color: [C.RUBBER, C.RIM, C.AQUA], speed: 11, up: 8, size: .3, life: 1.4, grav: 7, spread: 1.2 }); });   // the flying tires and wreckage
  on('car_wave', (ev, c) => { if (ev.k < 1) c.fx.burst(ev.x, ev.y + .3, ev.z, 3, { color: [C.AQUA2, 0xffffff], speed: 2, up: 1, size: .14, life: .35, grav: 0 }); });
  on('aqua_hero', (ev, c) => { c.fx.burst(ev.x, ev.y + 2.2, ev.z, 14, { color: [C.AQUA, C.AQUA2, 0xffffff, C.BEER], speed: 3, up: 3, size: .1, life: .9, grav: 3 }); });
})();
