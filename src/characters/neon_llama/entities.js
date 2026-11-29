/* ==== characters/neon_llama/entities.js — Neon's world objects and event effects (BROWSER) ====
   Entity visuals: neon_wave (the Power Chord shockwave), lettuce (an iceberg wedge), croc, pt_cruiser (12 cosmetic variants, tire marks), neon_king (the King Cruiser), neon_ramp.
   Event effects: every ability beat, Momentum level-ups, and every beat of "P.T. Cruisers Attack!" (lane warnings are ALWAYS visible floor markers, drawn before a car spawns).
   Cartoon only; neon green. Cached geometry; particles go through the shared pooled fx. Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.neonKit, C = K.C, PI = Math.PI;
  const { clamp, ease, add, SPH, CYL, BOX } = K;
  const on = R.onEvent, ring = (c, x, y, z, col, a, b, l, o) => c.fx.ring('ground', x, Math.max(.06, (y || 0) + .08), z, col, a, b, l, o);
  const shake = (c, v) => { if (c.shock) c.shock.v = Math.max(c.shock.v, v); };
  const NG = [C.NEON, C.NEON2, C.MINT, C.WHITE];

  /* ---------------------------------------------------------------- entity visuals */
  /* the Power Chord wave: a thin vertical ring (a "speaker pulse") travelling forward, with stacked echoes. Bigger and brighter at higher Momentum levels. */
  R.visuals.register('neon_wave', e => {
    const v = e.visual || {}, root = new THREE.Group(), lvl = v.lvl || 0, emp = !!v.emp, rings = [];
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.9 + i * .22, .07 + lvl * .015, 8, 28), add(i === 0 ? C.NEON : C.NEON2, .85 - i * .22)); r.userData.i = i; root.add(r); rings.push(r); }
    const core = new THREE.Mesh(SPH(), add(emp ? C.WHITE : C.MINT, .35)); core.scale.set(.5, .5, .5); root.add(core);
    root.userData.update = (en, c) => {
      root.rotation.y = Math.atan2(en.vx || 0, en.vz || 1); const k = clamp(en.age / (v.life || 34), 0, 1);
      rings.forEach((r, i) => { const s = 1 + (i * .12) + Math.sin(en.age * .5 + i) * .06 + k * (.3 + lvl * .1); r.scale.set(s, s, 1); r.position.z = -i * .35; r.material.opacity = (.85 - i * .22) * (1 - k * .5); });
      core.scale.setScalar(.45 + Math.sin(en.age * .8) * .08 + (emp ? .25 : 0));
      if (c.frame % 2 === 0) c.fx.puff(en.x, en.y, en.z, emp ? C.WHITE : C.NEON, .26 + lvl * .04, .28, 0);
    };
    root.userData.dispose = () => { rings.forEach(r => { r.geometry.dispose(); r.material.dispose(); }); core.material.dispose(); };
    return root;
  });
  R.visuals.register('lettuce', e => {
    const v = e.visual || {}, root = new THREE.Group(), l = K.lettuce(1.6); root.add(l);
    root.userData.update = (en, c) => { l.rotation.set(en.age * (v.spin ? .35 : .2), en.age * .15, en.age * .3); if (c.frame % 3 === 0) c.fx.puff(en.x, en.y, en.z, C.LETTUCE, .14, .25, 0); };
    root.userData.dispose = () => { };
    return root;
  });
  R.visuals.register('croc', e => {
    const v = e.visual || {}, root = new THREE.Group(), cr = K.croc(v.variant); cr.scale.setScalar(1.5); root.add(cr);
    root.userData.update = (en, c) => { cr.rotation.set(en.age * .28, en.age * .12, en.age * .2); if (c.frame % 4 === 0) c.fx.puff(en.x, en.y, en.z, K.CROC[(v.variant || 0) % 6], .12, .25, 0); };
    root.userData.dispose = () => { };
    return root;
  });
  /* the P.T. Cruiser: faces its velocity; wheels spin; tire marks while driving on a floor; hop cars bounce; a platform-lane car is just the same car on a platform */
  R.visuals.register('pt_cruiser', e => {
    const v = e.visual || {}, root = new THREE.Group(), car = K.cruiser(v.variant, 1.05); root.add(car);
    root.userData.update = (en, c) => {
      const sp = Math.hypot(en.vx || 0, en.vz || 0), yaw = Math.atan2(en.vx || 0, en.vz || 1); car.rotation.y = yaw; K.spinWheels(car, en.age * .9);
      car.rotation.x = v.hop ? Math.sin(en.age * .35) * .06 : 0; car.position.y = v.hop ? Math.abs(Math.sin(en.age * .18)) * .0 : 0;
      if (sp > .05 && c.frame % 3 === 0 && root.parent) { const sx = Math.cos(yaw) * .92, sz = -Math.sin(yaw) * .92; K.mark(root.parent, en.x + sx, en.y, en.z + sz, yaw, c.frame); K.mark(root.parent, en.x - sx, en.y, en.z - sz, yaw, c.frame); }
      if (c.frame % 2 === 0) c.fx.puff(en.x - Math.sin(yaw) * 1.9, en.y + .3, en.z - Math.cos(yaw) * 1.9, 0x667766, .3, .35, .4);
      if (en.age < 8) root.scale.setScalar(.6 + .4 * ease(en.age / 8)); else root.scale.setScalar(1);
    };
    root.userData.dispose = () => { };
    return root;
  });
  /* the King Cruiser: an enormous neon-green car falling off the ramp onto the warned circle */
  R.visuals.register('neon_king', e => {
    const root = new THREE.Group(), car = K.cruiser(0, 3.4), glow = new THREE.Mesh(SPH(), add(C.NEON, .22)); glow.scale.set(3.6, 2.6, 5.4); glow.position.y = 2.2; root.add(car); root.add(glow);
    const hl = new THREE.PointLight(C.NEON, 1.4, 22); hl.position.y = 3; root.add(hl);
    root.userData.update = (en, c) => { car.rotation.y = Math.atan2(en.vx || 0, en.vz || 1); car.rotation.x = clamp((en.vy || 0) * -1.6, -.9, .9); glow.material.opacity = .18 + Math.sin(en.age * .4) * .06; K.spinWheels(car, en.age * .5);
      if (c.frame % 2 === 0) c.fx.puff(en.x, en.y + 1.5, en.z, C.NEON, .8, .45, 0); };
    root.userData.dispose = () => { glow.material.dispose(); };
    return root;
  });
  R.visuals.register('neon_ramp', e => {
    const root = new THREE.Group(), w = new THREE.Mesh(BOX(), K.std(0x2a2f33, { roughness: .6 })); w.scale.set(7, .5, 9); w.rotation.x = -.5; w.position.y = 4.4; root.add(w);
    const edge = new THREE.Mesh(BOX(), add(C.NEON, .8)); edge.scale.set(7.2, .12, .2); edge.position.set(0, 5.3, 3.6); edge.rotation.x = -.5; root.add(edge);
    [-1, 1].forEach(s => { const leg = new THREE.Mesh(BOX(), K.std(0x3a4046)); leg.scale.set(.4, 4.4, .4); leg.position.set(s * 3.2, 2.2, -2.5); root.add(leg); });
    root.userData.update = (en, c) => { root.rotation.y = e.yaw || en.yaw || 0; edge.material.opacity = .5 + Math.sin(en.age * .3) * .3; if (en.age < 12) root.scale.setScalar(.2 + .8 * ease(en.age / 12)); };
    root.userData.dispose = () => { edge.material.dispose(); };
    return root;
  });

  /* ---------------------------------------------------------------- hit effect recipes */
  const HF = R.hitFx;
  HF.neon_1 = { n: 4, c: [C.NEON, C.WHITE], size: .08, ring: .6, rc: C.NEON }; HF.neon_2 = { n: 8, c: [C.NEON, C.NEON2, C.WHITE], size: .1, ring: 1.0, rc: C.NEON2 };
  HF.neon_3 = { n: 14, c: [C.NEON, C.MINT, C.WHITE], size: .14, ring: 1.8, rc: C.NEON }; HF.neon_chord = { n: 14, c: [C.NEON, C.NEON2, C.WHITE], size: .13, ring: 2.4, rc: C.NEON };
  HF.neon_lettuce = { n: 8, c: [C.LETTUCE, C.LETTUCE2, C.LETTUCE3], size: .13, ring: 1.0, rc: C.LETTUCE2 }; HF.neon_croc = { n: 9, c: K.CROC.concat([C.WHITE]), size: .12, ring: 1.1, rc: C.PINK };
  HF.neon_boost = { n: 8, c: [C.NEON, C.WHITE], size: .1, ring: 1.6, rc: C.NEON }; HF.neon_wave = { n: 12, c: [C.NEON, C.WHITE, C.MINT], size: .12, ring: 2.8, rc: C.MINT };
  HF.neon_car = { n: 18, c: [C.NEON, C.CHROME, C.YEL, C.WHITE], size: .2, ring: 2.8, rc: C.NEON2 }; HF.neon_king = { n: 90, c: [C.NEON, C.LETTUCE, C.WHITE, C.YEL, C.PINK], size: .3, ring: 9, rc: C.NEON };

  /* ---------------------------------------------------------------- Momentum and the small beats */
  const LV = [C.WHITE, C.NEON2, C.NEON, C.WHITE];
  on('mom_gain', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 1, { color: [C.NEON], speed: .6, up: 1, size: .05, life: .35, grav: -1 }); });
  on('mom_level', (ev, c) => { if (ev.up) { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, LV[ev.level] || C.NEON, .3, 1.4 + ev.level * .5, .45, .5); c.fx.burst(ev.x, ev.y + 1.6, ev.z, 4 + ev.level * 3, { color: [C.NEON, C.WHITE], speed: 1.6, up: 1.6, size: .08, life: .5, grav: 1 }); } });
  on('mom_spend', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.1, ev.z, C.WHITE, .4, 2.2, .3, .5); });
  on('chord_pull', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.1, ev.z, ev.emp ? C.WHITE : C.NEON, 1.4, .3, (ev.frames || 14) / 60, .5); });
  on('chord_fire', (ev, c) => { c.fx.burst(ev.x + ev.dx, ev.y + 1.1, ev.z + ev.dz, 8 + (ev.lvl || 0) * 3, { color: [C.NEON, C.NEON2, C.WHITE], speed: 3, up: .5, size: .12, life: .35, grav: 0, dirX: ev.dx, dirZ: ev.dz, bias: 1.5 }); shake(c, .12 + (ev.emp ? .12 : 0)); });
  on('lettuce_throw', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.2, ev.z, 4, { color: [C.LETTUCE, C.LETTUCE2], speed: 1.4, up: .8, size: .08, life: .3, grav: 2 }); });
  on('croc_pull', (ev, c) => { c.fx.burst(ev.x, ev.y + 1, ev.z, 3, { color: K.CROC, speed: .6, up: .6, size: .07, life: .3, grav: 1 }); });
  on('croc_throw', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.2, ev.z, 5, { color: K.CROC, speed: 1.6, up: 1, size: .09, life: .3, grav: 2 }); });
  on('croc_bounce', (ev, c) => { c.fx.burst(ev.x, ev.y + .1, ev.z, 5, { color: K.CROC.concat([C.WHITE]), speed: 1.2, up: 1.4, size: .08, life: .3, grav: 3 }); ring(c, ev.x, ev.y, ev.z, C.PINK, .2, 1.0, .25, .4); });
  on('croc_end', (ev, c) => { c.fx.burst(ev.x, ev.y + .3, ev.z, 10, { color: K.CROC, speed: 2, up: 1.6, size: .1, life: .45, grav: 3 }); });
  on('neon_disgust', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.9, ev.z, 3, { color: ev.what === 'croc' ? [C.PINK, C.LETTUCE] : [C.LETTUCE2], speed: .5, up: 1.2, size: .08, life: .6, grav: -.4 }); });
  on('boost_pull', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + .8, ev.z, C.NEON, 1.6, .3, (ev.frames || 6) / 60, .5); });
  on('boost_launch', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + .9, ev.z, C.NEON, .3, 3, .35, .6); c.fx.burst(ev.x, ev.y + .8, ev.z, 14, { color: [C.NEON, C.WHITE, C.MINT], speed: 3.4, up: 1, size: .12, life: .4, grav: 0 }); shake(c, .2); });
  on('boost_trail', (ev, c) => { c.fx.puff(ev.x, ev.y + .8, ev.z, C.NEON, .4, .5, 0); });
  on('neon_wave', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.1, ev.z, C.MINT, .4, (ev.radius || 3) * 1.1, .4, .6); ring(c, ev.x, ev.y, ev.z, C.NEON, .4, ev.radius || 3, .4, .5); });

  /* ---------------------------------------------------------------- the ultimate */
  on('neon_lights', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.NEON, .5, 6, .8, .4); });
  on('neon_fists', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.6, ev.z, 14, { color: [C.NEON, C.WHITE], speed: 2, up: 2, size: .1, life: .6, grav: 0 }); c.fx.ring('sphere', ev.x, ev.y + 1.4, ev.z, C.NEON, .4, 3, .5, .5); });
  on('neon_feedback', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.WHITE, .3, 4.5, .7, .5); shake(c, .18); });
  on('ult_phase', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.NEON, 1, 10, .6, .5); shake(c, .22); });
  on('car_horn', (ev, c) => { shake(c, .03); });
  on('car_spawn', (ev, c) => { c.fx.burst(ev.x, ev.y + .6, ev.z, 8, { color: [C.NEON, C.WHITE, C.CHROME], speed: 2.4, up: 1, size: .14, life: .4, grav: 1, dirX: ev.dx, dirZ: ev.dz, bias: 1 }); });
  on('king_target', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.NEON, ev.radius, ev.radius, ev.frames / 60, .35); ring(c, ev.x, ev.y, ev.z, C.WHITE, ev.radius * .25, ev.radius, ev.frames / 60, .3); });
  on('neon_final_chord', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.5, ev.z, C.NEON, .5, 6, .8, .6); shake(c, .3); });
  on('king_impact', (ev, c) => {                                                                                   // green explosion, shockwave, flying lettuce and Crocs, screen shake
    c.fx.ring('ground', ev.x, ev.y + .1, ev.z, C.NEON, 1, ev.radius * 1.7, .8, .8); c.fx.ring('ground', ev.x, ev.y + .15, ev.z, C.WHITE, .5, ev.radius * 1.1, .5, .7);
    c.fx.ring('sphere', ev.x, ev.y + 1.5, ev.z, C.NEON2, .5, ev.radius * 1.2, .7, .5);
    c.fx.burst(ev.x, ev.y + 1, ev.z, 60, { color: [C.NEON, C.NEON2, C.WHITE, C.YEL], speed: 7, up: 5, size: .26, life: 1.1, grav: 3 });
    c.fx.burst(ev.x, ev.y + 1, ev.z, 26, { color: [C.LETTUCE, C.LETTUCE2, C.LETTUCE3], speed: 6, up: 7, size: .24, life: 1.5, grav: 4 });
    c.fx.burst(ev.x, ev.y + 1, ev.z, 20, { color: K.CROC, speed: 6, up: 8, size: .26, life: 1.6, grav: 4 });
    shake(c, 1.1);
  });
  on('neon_shirt', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.2, ev.z, 5, { color: [C.WHITE, C.NEON], speed: .8, up: .8, size: .06, life: .5, grav: 0 }); });
})();
