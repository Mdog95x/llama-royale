/* ==== characters/grey_llama/entities.js — Grey Llama's world objects and event effects (BROWSER) ====
   Entity visuals: grey_jug (the thrown milk jug), grey_truck (the cartoon fire truck, thrown once), grey_npc (the cosmetic chewing people; they flee on transformation; the "Final Straw" one).
   Event effects: every ability's beats, Irritation level-ups, the chewing scene, the transformation, the phases and every beat of "The Last Crunch" (warnings are always visible floor rings).
   Cartoon only; silver, grey and alarm red. Cached geometry; particles go through the shared pooled fx.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.greyKit, C = K.C, PI = Math.PI;
  const { clamp, ease, add, SPH } = K;
  const on = R.onEvent, ring = (c, x, y, z, col, a, b, l, o) => c.fx.ring('ground', x, Math.max(.06, (y || 0) + .08), z, col, a, b, l, o);
  const shake = (c, v) => { if (c.shock) c.shock.v = Math.max(c.shock.v, v); };
  const BL = [C.GREY, C.GREY2, C.SILVER, C.WHITE];

  /* ---------------------------------------------------------------- entity visuals */
  R.visuals.register('grey_jug', e => {
    const root = new THREE.Group(), j = K.jug(1.5); root.add(j);
    root.userData.update = (en, c) => { j.rotation.set(en.age * .32, en.age * .1, en.age * .18); if (c.frame % 3 === 0) c.fx.puff(en.x, en.y + .1, en.z, C.MILK, .16, .3, 0); };
    root.userData.dispose = () => { };
    return root;
  });
  R.visuals.register('grey_truck', e => {
    const v = e.visual || {}, root = new THREE.Group(), tr = K.truck(); tr.scale.setScalar(2.6); root.add(tr);     // a FULL-SIZE fire truck (~9 m) next to normal fighters
    const warn = new THREE.Mesh(K.CYL(), add(0xff3030, .0)); warn.scale.set(.1, .02, .1); root.add(warn);
    root.userData.update = (en, c) => {
      tr.rotation.set(en.age * .06, Math.atan2(en.vx || 0, en.vz || 1), en.age * .05);
      if (c.frame % 2 === 0) c.fx.puff(en.x, en.y + .6, en.z, C.GREY2, .25, .3, 0);
    };
    root.userData.dispose = () => { warn.material.dispose(); };
    return root;
  });
  R.visuals.register('grey_npc', e => {
    const v = e.visual || {}, root = new THREE.Group(), g = K.npc(v.i || 0, v.food), straw = !!v.straw; g.scale.setScalar(straw ? 1.25 : 1); root.add(g);
    const ang0 = v.ang != null ? v.ang : 0; root.rotation.y = e.yaw || ang0;
    root.userData.update = (en, c) => {
      const vv = en.visual || v;
      if (vv.flee) { g.rotation.z = Math.sin(en.age * .6) * .25; g.position.y = Math.abs(Math.sin(en.age * .5)) * .15; K.npcChew(g, 0, 0); }
      else { K.npcChew(g, en.age + (v.i || 0) * 7, straw ? 1.4 : 1); g.rotation.z = Math.sin(en.age * .08 + (v.i || 0)) * .03; if (en.age < 10) root.scale.setScalar(.3 + .7 * ease(en.age / 10)); else root.scale.setScalar(1); }
      if (c.frame % 22 === (v.i || 0) % 22 && !vv.flee) c.fx.burst(en.x, en.y + 1.0, en.z, 1, { color: [K.FOOD[v.food] || C.CHIP], speed: .8, up: 1, size: .06, life: .4, grav: 3 });
    };
    root.userData.dispose = () => { };
    return root;
  });

  /* ---------------------------------------------------------------- hit effect recipes */
  const HF = R.hitFx;
  HF.grey_1 = { n: 4, c: [C.GREY, C.WHITE], size: .08, ring: .6, rc: C.GREY }; HF.grey_2 = { n: 7, c: [C.GREY, C.GREY2, C.WHITE], size: .1, ring: .9, rc: C.GREY2 };
  HF.grey_3 = { n: 12, c: [C.GREY, C.GREY2, C.WHITE], size: .13, ring: 1.4, rc: C.GREY2 }; HF.grey_axe = { n: 14, c: [C.STEEL, C.RED, C.WHITE], size: .14, ring: 1.8, rc: C.STEEL };
  HF.grey_air = { n: 8, c: [C.STEEL, C.WHITE], size: .1, ring: 1.0, rc: C.STEEL }; HF.grey_hose = { n: 3, c: [C.GLASS, C.WHITE], size: .07, ring: .5, rc: C.GLASS };
  HF.grey_sock = { n: 8, c: [C.SOCK, C.WHITE, C.GREY2], size: .1, ring: 1.0, rc: C.SOCK }; HF.grey_jet = { n: 8, c: [C.GLASS, C.WHITE], size: .1, ring: 1.3, rc: C.GLASS };
  HF.grey_counter = { n: 20, c: [C.STEEL, C.YELLOW || C.STRIPE2, C.WHITE], size: .16, ring: 2.4, rc: C.STRIPE2 }; HF.grey_jug = { n: 16, c: [C.MILK, C.WHITE, C.GLASS], size: .14, ring: 1.6, rc: C.MILK };
  HF.grey_clap = { n: 20, c: [C.GREY, C.SILVER, C.WHITE], size: .16, ring: 3.2, rc: C.SILVER }; HF.grey_truck = { n: 40, c: [C.TRUCK, C.WHITE, C.STEEL], size: .24, ring: 4.4, rc: C.TRUCK };
  HF.grey_leap = { n: 24, c: [C.GREY, C.GREY2, C.DEEP], size: .2, ring: 4.0, rc: C.GREY2 }; HF.grey_roar = { n: 24, c: [C.SILVER, C.WHITE, C.RAGE], size: .18, ring: 5.0, rc: C.SILVER };
  HF.grey_r1 = { n: 7, c: [C.GREY, C.RAGE, C.WHITE], size: .12, ring: 1.0, rc: C.GREY }; HF.grey_r2 = { n: 9, c: [C.GREY, C.RAGE, C.WHITE], size: .13, ring: 1.3, rc: C.GREY2 };
  HF.grey_r3 = { n: 14, c: [C.GREY, C.DEEP, C.WHITE], size: .16, ring: 2.0, rc: C.GREY2 }; HF.grey_r4 = { n: 20, c: [C.GREY, C.RAGE, C.WHITE], size: .2, ring: 2.8, rc: C.RAGE };
  HF.grey_slam = { n: 28, c: [C.GREY, C.DEEP, C.WHITE], size: .22, ring: 4.4, rc: C.GREY2 }; HF.grey_transform = { n: 30, c: [C.GREY, C.SILVER, C.WHITE], size: .22, ring: 6.0, rc: C.SILVER };
  HF.grey_slam_final = { n: 90, c: [C.GREY, C.DEEP, C.SILVER, C.WHITE, C.RAGE], size: .32, ring: 7, rc: C.SILVER };

  /* ---------------------------------------------------------------- Irritation, the quiet ones */
  const LV = [C.GREY2, C.SILVER, 0xe8b0a0, C.RAGE];
  on('irr_gain', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 1, { color: [C.SILVER], speed: .6, up: 1, size: .05, life: .35, grav: -1 }); });
  on('irr_level', (ev, c) => { if (ev.up) { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, LV[ev.level] || C.SILVER, .3, 1.2 + ev.level * .4, .45, .45); c.fx.burst(ev.x, ev.y + 1.6, ev.z, 3 + ev.level * 2, { color: [LV[ev.level] || C.SILVER, C.WHITE], speed: 1.4, up: 1.4, size: .08, life: .45, grav: 1 }); } });
  on('irr_set', (ev, c) => { });
  on('grey_chew', (ev, c) => { if (ev.level >= 2) c.fx.burst(ev.x, ev.y + 1.7, ev.z, 1, { color: [K.FOOD[ev.food] || C.CHIP], speed: .6, up: 1, size: .05, life: .35, grav: 2 }); });
  on('grey_pdodge', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, C.SILVER, .3, 1.4, .3, .4); });
  on('sock_look', (ev, c) => { c.fx.burst(ev.x, ev.y + .4, ev.z, 3, { color: [C.SOCK, C.GREY2], speed: .5, up: .4, size: .06, life: .5, grav: 1 }); });

  /* ---------------------------------------------------------------- abilities */
  on('axe_pull', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.3, ev.z, 4, { color: [C.STEEL, C.WHITE], speed: 1.2, up: 1, size: .07, life: .35, grav: 1 }); });
  on('hose_pull', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.2, ev.z, 3, { color: [C.GLASS, C.WHITE], speed: 1, up: .8, size: .06, life: .3, grav: 1 }); });
  on('hose_pulse', (ev, c) => {                                                                              // a spray of water along the line, not a beam: droplets + mist
    c.fx.burst(ev.x + ev.dx * 1.2, ev.y + 1.1, ev.z + ev.dz * 1.2, 5, { color: [C.GLASS, C.WHITE, 0x9ad0ff], speed: 6, up: .6, size: .12, life: .4, grav: 4, dirX: ev.dx, dirZ: ev.dz, bias: 6 });
    c.fx.puff(ev.x + ev.dx * Math.min(ev.range, 5), ev.y + 1.0, ev.z + ev.dz * Math.min(ev.range, 5), C.GLASS, .35, .3, 0);
  });
  on('hose_spent', (ev, c) => { c.fx.burst(ev.x, ev.y + 1, ev.z, 5, { color: [C.GLASS, C.WHITE], speed: 1.6, up: 1.4, size: .08, life: .4, grav: 4 }); });
  on('milk_pull', (ev, c) => { });
  on('milk_drink', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.8, ev.z, 8, { color: [C.MILK, C.WHITE], speed: 1.4, up: 1.8, size: .1, life: .6, grav: 2 }); c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.MILK, .3, 1.6, .5, .4); });
  on('sock_pull', (ev, c) => { });
  on('grey_trail', (ev, c) => { c.fx.puff(ev.x - ev.dx * .6, ev.y + .15, ev.z - ev.dz * .6, C.GREY2, .3, .3, 0); });
  on('jet_pull', (ev, c) => { });
  on('jet_launch', (ev, c) => { shake(c, .12); c.fx.burst(ev.x, ev.y + .5, ev.z, 14, { color: [C.GLASS, C.WHITE], speed: 5, up: -1, size: .14, life: .4, grav: 3, dirX: -ev.dx, dirZ: -ev.dz, bias: 4 }); c.fx.ring('sphere', ev.x, ev.y + .8, ev.z, C.GLASS, .3, 2.0, .3, .45); });
  on('jet_trail', (ev, c) => { c.fx.burst(ev.x, ev.y + .5, ev.z, 2, { color: [C.GLASS, C.WHITE], speed: 2.4, up: -.4, size: .1, life: .35, grav: 4, dirX: -ev.dx, dirZ: -ev.dz, bias: 2 }); });
  on('fp_start', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, C.STRIPE2, .4, 1.5, .3, .3); });
  on('fp_block', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.2, ev.z, ev.heavy ? 10 : 5, { color: [C.STEEL, C.STRIPE2, C.WHITE], speed: 2.4, up: 1.2, size: .1, life: .3, grav: 2 }); });
  on('fp_perfect', (ev, c) => { shake(c, .2); c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, C.STRIPE2, .4, ev.radius * 1.1, .35, .6); ring(c, ev.x, ev.y, ev.z, C.STRIPE2, .5, ev.radius, .35, .6); });
  on('enough_start', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.6, ev.z, C.RAGE, .5, 2.4, .4, .4); });
  on('enough_roar', (ev, c) => { shake(c, .35); c.fx.ring('sphere', ev.x, ev.y + 1.6, ev.z, C.SILVER, .5, ev.radius, .45, .6); ring(c, ev.x, ev.y, ev.z, C.RAGE, .5, ev.radius, .45, .6); });
  on('clap_pull', (ev, c) => { });
  on('rage_clap_wave', (ev, c) => { shake(c, .3); c.fx.ring('sphere', ev.x, ev.y + 1.4, ev.z, C.SILVER, .5, ev.radius * 1.1, .35, .6); ring(c, ev.x, ev.y, ev.z, C.GREY2, .5, ev.radius, .35, .55); c.fx.burst(ev.x, ev.y + 1.2, ev.z, 14, { color: BL, speed: 5, up: 1, size: .14, life: .4, grav: 1, dirX: ev.dx, dirZ: ev.dz, bias: 4 }); });
  on('truck_pull', (ev, c) => { c.fx.burst(ev.x, ev.y + 2.6, ev.z, 6, { color: [C.TRUCK, C.WHITE], speed: 1.6, up: 1, size: .12, life: .5, grav: 1 }); });
  on('truck_warn', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.RAGE, ev.radius, ev.radius, ev.frames / 60, .35); ring(c, ev.x, ev.y, ev.z, C.WHITE, ev.radius * .3, ev.radius, ev.frames / 60, .3); });
  on('leap_launch', (ev, c) => { shake(c, .2); c.fx.burst(ev.x, ev.y + .3, ev.z, 16, { color: [C.GREY, C.DEEP, C.GREY2], speed: 4, up: 1.5, size: .2, life: .5, grav: 3 }); ring(c, ev.x, ev.y, ev.z, C.GREY2, .5, 3.0, .35, .5); });
  on('leap_land', (ev, c) => { shake(c, .5); c.fx.burst(ev.x, ev.y + .3, ev.z, 26, { color: [C.GREY, C.DEEP, C.WHITE], speed: 6, up: 3, size: .22, life: .6, grav: 5 }); ring(c, ev.x, ev.y, ev.z, C.GREY2, .5, ev.radius, .4, .6); });
  on('form_fit', (ev, c) => { });

  /* ---------------------------------------------------------------- the chewing scene and the transformation */
  on('npc_in', (ev, c) => { c.fx.burst(ev.nx, 0.4, ev.nz, 6, { color: [C.WHITE, C.GREY2, K.FOOD[ev.food] || C.CHIP], speed: 1.6, up: 1.4, size: .1, life: .4, grav: 2 }); ring(c, 0, 0, 0, C.GREY, .1, .1, .01, 0); });
  on('grey_still', (ev, c) => { });
  on('grey_battle_fade', (ev, c) => { });
  on('grey_twitch', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.8, ev.z, 3, { color: [C.WHITE, C.SILVER], speed: .8, up: .6, size: .05, life: .25, grav: 0 }); });
  on('grey_clench', (ev, c) => { shake(c, .1); c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, C.SILVER, .3, 1.4, .8, .3); });
  on('chew_loud', (ev, c) => { shake(c, .06); });
  on('chew_silence', (ev, c) => { });
  on('grey_scream', (ev, c) => { shake(c, .5); c.fx.ring('sphere', ev.x, ev.y + 1.5, ev.z, C.RAGE, .5, 3.4, .6, .5); });
  on('grey_transform_start', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.SILVER, .5, 2.6, ev.frames / 60, .55); c.fx.burst(ev.x, ev.y + 1, ev.z, 20, { color: BL, speed: 4, up: 2, size: .16, life: .6, grav: 0 }); });
  on('grey_transform', (ev, c) => { shake(c, 1.0); c.fx.burst(ev.x, ev.y + 1.2, ev.z, 70, BL.concat([C.RAGE]).length ? { color: BL.concat([C.RAGE]), speed: 11, up: 5, size: .3, life: .9, grav: 5, spread: 1.2 } : {}); ring(c, ev.x, ev.y, ev.z, 0xffffff, .5, 7, .55, .8); c.fx.ring('sphere', ev.x, ev.y + 1.5, ev.z, C.SILVER, .5, 7, .5, .6); });
  on('ult_arena', (ev, c) => { });
  on('ult_lights', (ev, c) => { });
  on('ult_duck', (ev, c) => { });
  on('ult_beat', (ev, c) => { if (ev.i % 2 === 0) shake(c, .03); });
  on('ult_phase', (ev, c) => { shake(c, .25); ring(c, ev.x, ev.y, ev.z, ev.ph === 3 ? C.RAGE : C.SILVER, .5, 6, .5, .6); c.fx.burst(ev.x, ev.y + 1.5, ev.z, 20, { color: BL.concat([C.RAGE]), speed: 5, up: 3, size: .2, life: .6, grav: 2 }); });

  /* ---------------------------------------------------------------- The Last Crunch */
  on('grey_straw', (ev, c) => { c.fx.burst(ev.x, 1.2, ev.z, 8, { color: [C.CHIP, C.WHITE], speed: 1.6, up: 1.8, size: .1, life: .5, grav: 2 }); ring(c, ev.x, 0, ev.z, C.RAGE, .5, 1.6, .5, .45); });
  on('ult_pause', (ev, c) => { shake(c, .1); });
  on('grey_glow', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.WHITE, .4, 3.0, .8, .4); });
  on('grey_target', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.RAGE, ev.radius, ev.radius, ev.frames / 60, .35); ring(c, ev.x, ev.y, ev.z, C.WHITE, ev.radius * .3, ev.radius, ev.frames / 60, .3); c.fx.ring('sphere', ev.x, ev.y + 10, ev.z, C.RAGE, .8, 3, ev.frames / 60, .2); });
  on('ult_finale', (ev, c) => { shake(c, .15); });
  on('grey_leap_up', (ev, c) => { shake(c, .5); c.fx.burst(ev.x, ev.y + .3, ev.z, 36, { color: [C.GREY, C.DEEP, C.WHITE], speed: 8, up: 4, size: .26, life: .8, grav: 5 }); ring(c, ev.x, ev.y, ev.z, C.GREY2, .5, 5, .5, .6); });
  on('grey_fall', (ev, c) => { c.fx.burst(ev.x, ev.y + 1, ev.z, 3, { color: [C.GREY, C.SILVER, C.WHITE], speed: 1.8, up: -1, size: .14, life: .35, grav: 0 }); });
  on('grey_impact', (ev, c) => {
    shake(c, 1.4);
    c.fx.burst(ev.x, ev.y + .6, ev.z, 100, { color: BL.concat([C.DEEP, C.RAGE]), speed: 12, up: 7, size: .34, life: 1.2, grav: 6, spread: 1.2 });
    ring(c, ev.x, ev.y, ev.z, 0xffffff, .5, ev.radius, .6, .9); ring(c, ev.x, ev.y, ev.z, C.SILVER, .5, ev.radius * .8, .5, .7); c.fx.ring('sphere', ev.x, ev.y + 1.5, ev.z, C.GREY2, .5, ev.radius, .5, .6);
  });
  on('grey_shrink', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.5, ev.z, 16, { color: [C.GREY2, C.SILVER, C.WHITE], speed: 2.4, up: 2, size: .14, life: .6, grav: -.5 }); });
  on('grey_after_milk', (ev, c) => { });
  on('ult_restore', (ev, c) => { const f = c.m.fighters[ev.id]; if (f) c.fx.ring('sphere', f.x, f.y + 1, f.z, C.SILVER, .6, 9, .6, .4); });
})();
