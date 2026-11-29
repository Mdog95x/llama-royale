/* ==== characters/ice_llama/entities.js — Ice Llama's world objects and event effects (BROWSER) ====
   Entity visuals: ice_decoy (a cardboard cutout with a sign), ice_cap (a capsule in its colour), ice_table, ice_lamp (the surgery lamp's pool of light), ice_after (the "Called Into Work" afterimage),
   ice_device (malfunctioning hospital equipment), ice_syringe (a falling oversized syringe), ice_slider (a sliding table), ice_giant (the finale's giant syringe).
   Event effects: Attendance changes, teleports and decoys, every ability's beats, and every beat of The Doctor Is Out (warnings are always visible rings on the floor).
   Everything is a cartoon (no graphic content); ice-blue and white, alarm red for warnings. All meshes use cached geometry; particles go through the shared pooled fx.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.iceKit, C = K.C, PI = Math.PI;
  const { clamp, ease, add, SPH } = K;
  const on = R.onEvent, ring = (c, x, y, z, col, a, b, l, o) => c.fx.ring('ground', x, Math.max(.06, y + .08), z, col, a, b, l, o);
  const BL = [C.ICE, C.ICE2, C.WHITE, C.DEEP];
  const CAPC = K.CAP;

  /* ---------------------------------------------------------------- entity visuals */
  R.visuals.register('ice_decoy', e => {
    const v = e.visual || {}, root = new THREE.Group(), cut = K.cutout(v.sign); root.add(cut); root.rotation.y = v.yaw || 0;
    root.userData.update = (en, c) => {
      const lf = en.life != null ? en.life : 99, k = en.decoy && en.decoy.broken ? 0 : 1; cut.position.y = Math.sin(en.age * .05) * .02 * k;
      if (lf < 24) root.scale.setScalar(Math.max(.05, lf / 24)); else if (en.age < 8) root.scale.setScalar(.3 + .7 * clamp(en.age / 8, 0, 1)); else root.scale.setScalar(1);
      if (v.ult && c.frame % 10 === 0) c.fx.puff(en.x, en.y + 1.0, en.z, C.ALARM, .12, .3, 0);
    };
    root.userData.dispose = () => { };
    return root;
  });
  R.visuals.register('ice_cap', e => {
    const v = e.visual || {}, col = CAPC[v.type] || C.RED, root = new THREE.Group(), cap = K.capsule(col, v.ult ? 1.5 : 1.15); root.add(cap);
    const halo = new THREE.Mesh(SPH(), add(col, .35)); halo.scale.setScalar(v.ult ? .9 : .6); root.add(halo);
    root.userData.update = (en, c) => {
      cap.rotation.set(en.age * .28, en.age * .17, en.age * .21);
      if (c.frame % 2 === 0) c.fx.puff(en.x, en.y + .1, en.z, col, .18, .3, 0);
      if (v.ult) { const left = (v.fuse || 140) - en.age; halo.material.opacity = .3 + (left < 30 ? (Math.floor(en.age / 3) % 2) * .35 : 0); }
    };
    root.userData.dispose = () => { halo.material.dispose(); };
    return root;
  });
  R.visuals.register('ice_table', e => {
    const v = e.visual || {}, root = new THREE.Group(), tb = K.table(); root.add(tb); root.rotation.y = v.yaw || 0;
    root.userData.update = (en, c) => { const lf = en.life != null ? en.life : 99; const rise = clamp(en.age / 6, 0, 1); tb.position.y = (1 - ease(rise)) * -1.2; if (lf < 10) root.scale.setScalar(Math.max(.05, lf / 10)); };
    root.userData.dispose = () => { };
    return root;
  });
  R.visuals.register('ice_lamp', e => {
    const v = e.visual || {}, root = new THREE.Group(), lamp = K.lamp(); root.add(lamp);
    const pool = new THREE.Mesh(K.CYL(), add(C.ICE2, .25)); pool.scale.set(v.radius || 3, .02, v.radius || 3); pool.position.y = .08; root.add(pool);
    root.userData.update = (en, c) => { const lf = en.life != null ? en.life : 99, k = clamp(lf / 24, 0, 1) * clamp(en.age / 6, 0, 1); lamp.scale.setScalar(.5 + .5 * k); pool.material.opacity = .18 * k + Math.sin(en.age * .3) * .04 * k; };
    root.userData.dispose = () => { pool.material.dispose(); };
    return root;
  });
  R.visuals.register('ice_after', e => {
    const v = e.visual || {}, root = new THREE.Group(), col = new THREE.Mesh(K.CYL(), add(C.ICE2, .25)); col.scale.set(.4, 1.2, .4); col.position.y = .9; root.add(col);
    const pg = K.parts([['box', C.DARK, .12, .08, .03, 0, 1.6, 0], ['box', C.GREEN, .08, .04, .005, 0, 1.61, .02]]); root.add(pg);
    root.userData.update = (en, c) => { const lf = en.life != null ? en.life : 99, k = clamp(lf / (v.life || 44), 0, 1); col.material.opacity = .3 * k; col.scale.set(.4 * k + .1, 1.2, .4 * k + .1); pg.position.y = Math.sin(en.age * .4) * .08; if (c.frame % 6 === 0) c.fx.puff(en.x, en.y + 1.2, en.z, C.ICE2, .15, .4, 0); };
    root.userData.dispose = () => { col.material.dispose(); };
    return root;
  });
  R.visuals.register('ice_device', e => {
    const v = e.visual || {}, root = new THREE.Group(), eq = K.equip(v.kind || 'monitor'); root.add(eq); root.rotation.y = (e.yaw || 0);
    root.userData.update = (en, c) => {
      const lf = en.life != null ? en.life : 99; if (en.age < 8) root.scale.setScalar(.3 + .7 * clamp(en.age / 8, 0, 1)); else if (lf < 12) root.scale.setScalar(Math.max(.05, lf / 12)); else root.scale.setScalar(1);
      if (en.age > 60 && c.frame % 12 === 0) c.fx.burst(en.x, en.y + 1.5, en.z, 1, { color: [C.ICE2, C.ALARM], speed: 1.2, up: 1, size: .08, life: .3, grav: 2 });
    };
    root.userData.dispose = () => { };
    return root;
  });
  R.visuals.register('ice_syringe', e => {
    const root = new THREE.Group(), s = K.syringe(2.2, C.ICE); s.rotation.x = PI; s.position.y = 1.6; root.add(s);                       // needle down
    root.userData.update = (en, c) => { s.rotation.y = en.age * .1; if (c.frame % 2 === 0) c.fx.puff(en.x, en.y + 1.5, en.z, C.ICE2, .14, .25, 0); };
    root.userData.dispose = () => { };
    return root;
  });
  R.visuals.register('ice_slider', e => {
    const root = new THREE.Group(), tb = K.table(); root.add(tb); root.rotation.y = (e.visual && e.visual.yaw) || 0;
    root.userData.update = (en, c) => { tb.rotation.z = Math.sin(en.age * .4) * .04; if (c.frame % 3 === 0) c.fx.puff(en.x, en.y + .1, en.z, C.ICE2, .2, .3, 0); };
    root.userData.dispose = () => { };
    return root;
  });
  R.visuals.register('ice_giant', e => {
    const root = new THREE.Group(), s = K.syringe(6, C.ICE); s.rotation.x = PI; s.position.y = 6.5; root.add(s);
    const glow = new THREE.Mesh(SPH(), add(C.ICE2, .3)); glow.scale.set(1.4, 4, 1.4); glow.position.y = 5; root.add(glow);
    root.userData.update = (en, c) => { glow.material.opacity = .22 + Math.sin(en.age * .5) * .08; if (c.frame % 2 === 0) c.fx.puff(en.x, en.y + 3, en.z, C.ICE2, .5, .4, 0); };
    root.userData.dispose = () => { glow.material.dispose(); };
    return root;
  });

  /* ---------------------------------------------------------------- hit effect recipes */
  const HF = R.hitFx;
  HF.ice_1 = { n: 5, c: [C.ICE, C.WHITE], size: .09, ring: .7, rc: C.ICE }; HF.ice_2 = { n: 8, c: [C.ICE, C.ICE2, C.WHITE], size: .11, ring: 1.0, rc: C.ICE2 };
  HF.ice_3 = { n: 12, c: [C.ICE, C.ICE2, C.WHITE], size: .13, ring: 1.5, rc: C.ICE2 }; HF.ice_air = { n: 7, c: [C.ICE, C.WHITE], size: .1, ring: 1.0, rc: C.ICE };
  HF.ice_inject = { n: 16, c: [C.ICE, C.ICE2, C.GREEN], size: .14, ring: 1.8, rc: C.ICE2 };
  HF.ice_cap_red = { n: 12, c: [C.RED, C.WHITE], size: .14, ring: 1.6, rc: C.RED }; HF.ice_cap_blue = { n: 12, c: [C.BLUE, C.ICE2, C.WHITE], size: .14, ring: 1.6, rc: C.BLUE };
  HF.ice_cap_yellow = { n: 12, c: [C.YELLOW, C.WHITE], size: .14, ring: 1.6, rc: C.YELLOW }; HF.ice_cap_purple = { n: 16, c: [C.PURPLE, C.WHITE], size: .16, ring: 2.4, rc: C.PURPLE };
  HF.ice_cap_ult = { n: 14, c: [C.PURPLE, C.ICE2, C.WHITE], size: .16, ring: 2.0, rc: C.ICE2 };
  HF.ice_surgery = { n: 18, c: [C.STEEL, C.ICE2, C.WHITE], size: .16, ring: 2.6, rc: C.ICE2 }; HF.ice_counter = { n: 20, c: [C.ICE, C.ICE2, C.WHITE, C.ALARM], size: .16, ring: 2.4, rc: C.ICE2 };
  HF.ice_zap = { n: 18, c: [C.ICE2, C.ALARM, C.WHITE], size: .14, ring: 2.2, rc: C.ICE2 }; HF.ice_slap = { n: 10, c: [C.CARD, C.WHITE], size: .13, ring: 1.6, rc: C.CARD };
  HF.ice_syringe = { n: 22, c: [C.ICE, C.ICE2, C.WHITE], size: .17, ring: 2.6, rc: C.ICE2 }; HF.ice_table = { n: 12, c: [C.STEEL, C.WHITE], size: .14, ring: 1.6, rc: C.STEEL };
  HF.ice_slam = { n: 60, c: [C.ICE, C.ICE2, C.WHITE, C.ALARM], size: .28, ring: 7, rc: C.ICE2 };

  /* ---------------------------------------------------------------- event effects: Attendance, teleports, decoys */
  const at = (ev, c, fn) => fn(ev.x != null ? ev.x : 0, ev.y != null ? ev.y : 0, ev.z != null ? ev.z : 0);
  on('att_gain', (ev, c) => { c.fx.burst(ev.x, ev.y + .2, ev.z, 2, { color: [C.ICE2, C.WHITE], speed: 1.2, up: 1.5, size: .07, life: .4, grav: -1 }); });
  on('att_spend', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.6, ev.z, 10, { color: [C.ICE, C.ALARM, C.WHITE], speed: 2.6, up: 1.4, size: .1, life: .45, grav: 3 }); });
  on('att_level', (ev, c) => { if (ev.up) { ring(c, ev.x, ev.y, ev.z, C.ICE2, .5, 1.8 + ev.level * .5, .45, .55); c.fx.burst(ev.x, ev.y + 1.2, ev.z, 8 + ev.level * 4, { color: [C.ICE, C.ICE2, C.WHITE], speed: 2 + ev.level, up: 2.5, size: .1, life: .5, grav: 2 }); } else c.fx.burst(ev.x, ev.y + 1.2, ev.z, 5, { color: [C.STEEL, C.DARK], speed: 1, up: .6, size: .1, life: .5, grav: 1 }); });
  on('never_around', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.7, ev.z, C.ICE2, .3, 1.0, .5, .3); });
  on('ice_evade', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.GREEN, .3, 1.6, .35, .4); });
  on('tp_out', (ev, c) => { if (ev.kind === 'arrive') return; K.burstIce(c, ev.x, ev.y + 1, ev.z, false, { n: 14 }); ring(c, ev.x, ev.y, ev.z, C.ICE, .3, 1.8, .3, .55); });
  on('tp_in', (ev, c) => { K.burstIce(c, ev.x, ev.y + 1, ev.z, ev.kind === 'arrive'); ring(c, ev.x, ev.y, ev.z, C.ICE2, .4, ev.kind === 'arrive' ? 4 : 2.2, .35, .6); });
  on('ice_djump', (ev, c) => { c.fx.burst(ev.x, ev.y + .9, ev.z, 10, { color: [C.ICE, C.ICE2, C.WHITE], speed: 3, size: .12, life: .35, grav: 0 }); c.fx.ring('sphere', ev.x, ev.y + .9, ev.z, C.ICE2, .3, 1.6, .25, .5); });
  on('ice_vanish', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, C.ICE, .3, 1.2, .25, .4); });
  on('decoy_spawn', (ev, c) => { if (ev.kind === 'camera' || ev.kind === 'sign') return; c.fx.burst(ev.x, ev.y + 1, ev.z, 8, { color: [C.CARD, C.WHITE, C.ICE2], speed: 2, up: 1.5, size: .12, life: .4, grav: 2 }); ring(c, ev.x, ev.y, ev.z, C.CARD, .3, 1.4, .3, .4); });
  on('decoy_break', (ev, c) => { if (ev.kind === 'camera' || ev.kind === 'sign') return; c.fx.burst(ev.x, ev.y + 1, ev.z, 14, { color: [C.CARD, C.CARD2, C.PAPER], speed: 3.4, up: 2.5, size: .16, life: .6, grav: 5 }); });
  on('decoy_expire', (ev, c) => { if (ev.kind === 'camera' || ev.kind === 'sign') return; c.fx.burst(ev.x, ev.y + 1, ev.z, 6, { color: [C.CARD, C.PAPER], speed: 1.4, up: 1, size: .1, life: .4, grav: 1 }); });
  on('decoy_punish', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.6, ev.z, C.ALARM, .3, 1.0, .5, .5); });
  on('status_on', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, C.BLUE, .3, 1.4, .4, .5); });
  on('status_off', (ev, c) => { c.fx.burst(ev.x, ev.y + 1, ev.z, 5, { color: [C.BLUE, C.WHITE], speed: 1.6, size: .08, life: .3, grav: 0 }); });
  on('ice_gesture', (ev, c) => { if (ev.kind === 'prep') c.fx.burst(ev.x, ev.y + 1.3, ev.z, 3, { color: [C.ICE2, C.WHITE], speed: .8, up: 1.4, size: .06, life: .5, grav: 1 }); });
  on('ice_laugh', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.9, ev.z, 5, { color: [C.ICE2, C.WHITE], speed: 1, up: 1, size: .1, life: .6, grav: -.3 }); });
  on('ice_missed', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.8, ev.z, C.ICE2, .3, 1.4, .6, .35); });

  /* ---------------------------------------------------------------- abilities */
  on('inj_pull', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.2, ev.z, 4, { color: [C.ICE2, C.WHITE], speed: 1.2, up: 1, size: .07, life: .4, grav: 0 }); if (ev.emp) c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.ICE2, .3, 1.4, .3, .5); });
  on('inj_lunge', (ev, c) => { c.fx.burst(ev.x, ev.y + 1, ev.z, 8, { color: [C.ICE, C.ICE2, C.WHITE], speed: 3, size: .1, life: .35, grav: 0, dirX: ev.dx, dirZ: ev.dz, bias: 3 }); });
  on('cap_pull', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.3, ev.z, 3, { color: [CAPC[ev.kind] || C.ICE2, C.WHITE], speed: 1, up: 1, size: .07, life: .35, grav: 0 }); });
  on('cap_throw', (ev, c) => { const col = CAPC[ev.kind] || C.ICE2; c.fx.burst(ev.x, ev.y + 1.3, ev.z, 6, { color: [col, C.WHITE], speed: 2.2, size: .09, life: .35, grav: 1, dirX: ev.dx, dirZ: ev.dz, bias: 3 }); if (ev.emp) c.fx.ring('sphere', ev.x, ev.y + 1.3, ev.z, col, .3, 1.2, .3, .5); });
  on('cap_next', (ev, c) => { });
  on('surg_pull', (ev, c) => { c.fx.burst(ev.x, ev.y + 1, ev.z, 4, { color: [C.STEEL, C.WHITE], speed: 1.4, up: .8, size: .08, life: .4, grav: 1 }); });
  on('surg_swing', (ev, c) => { c.shock.v = Math.max(c.shock.v, .16); ring(c, ev.x, ev.y, ev.z, C.ICE2, .5, ev.radius * 1.1, .4, .7); c.fx.burst(ev.x, ev.y + .6, ev.z, 14, { color: [C.STEEL, C.ICE2, C.WHITE], speed: 3.6, up: 1.6, size: .13, life: .45, grav: 3 }); });
  on('surg_hit', (ev, c) => { c.shock.v = Math.max(c.shock.v, .12); });
  on('noshow_pull', (ev, c) => { c.fx.burst(ev.x, ev.y + 1, ev.z, 4, { color: [C.CARD, C.PAPER], speed: 1.2, up: 1, size: .09, life: .35, grav: 1 }); });
  on('noshow_done', (ev, c) => { K.burstIce(c, ev.x, ev.y + 1, ev.z, false, { n: 14 }); });
  on('pager_buzz', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.4, ev.z, C.GREEN, .2, 1.1, .3, .4); });
  on('work_done', (ev, c) => { K.burstIce(c, ev.x, ev.y + 1, ev.z, true); ring(c, ev.x, ev.y, ev.z, C.ICE2, .4, 2.6, .4, .65); });
  on('so_start', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.ICE2, 1.4, .8, ev.frames / 60, .25); });
  on('so_absorb', (ev, c) => { c.fx.burst(ev.x, ev.y + 1, ev.z, 12, { color: [C.CARD, C.PAPER, C.ICE2], speed: 3, up: 2, size: .14, life: .5, grav: 4 }); c.shock.v = Math.max(c.shock.v, .1); });
  on('so_counter', (ev, c) => { c.shock.v = Math.max(c.shock.v, .22); K.burstIce(c, ev.x, ev.y + 1, ev.z, true); ring(c, ev.x, ev.y, ev.z, C.ICE2, .4, 3.2, .4, .7); });
  on('so_fizzle', (ev, c) => { c.fx.burst(ev.x, ev.y + 1, ev.z, 3, { color: [C.STEEL, C.WHITE], speed: 1, up: 1, size: .08, life: .3, grav: 3 }); });

  /* ---------------------------------------------------------------- The Doctor Is Out */
  on('clip_pull', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.3, ev.z, 6, { color: [C.PAPER, C.WHITE], speed: 1.6, up: 1, size: .1, life: .5, grav: 1 }); });
  on('ult_alarm', (ev, c) => { if (ev.on) { const f = c.m.fighters[ev.id]; if (f) ring(c, f.x, f.y, f.z, C.ALARM, .5, 5, .7, .5); } });
  on('doc_sign', (ev, c) => { c.fx.burst(ev.sx, ev.sy + .6, ev.sz, 10, { color: [C.PAPER, C.CARD, C.WHITE], speed: 2.4, up: 1.4, size: .14, life: .6, grav: 3 }); ring(c, ev.sx, ev.sy, ev.sz, C.ALARM, .4, 1.8, .4, .5); });
  on('ice_vanish_big', (ev, c) => { K.burstIce(c, ev.x, ev.y + 1, ev.z, true, { n: 50 }); ring(c, ev.x, ev.y, ev.z, C.ICE2, .5, 5, .6, .8); c.shock.v = Math.max(c.shock.v, .3); });
  on('ult_phase', (ev, c) => { c.shock.v = Math.max(c.shock.v, .2); ring(c, ev.x, ev.y, ev.z, ev.ph === 3 ? C.ALARM : C.ICE2, .5, 6, .5, .6); });
  on('dev_spawn', (ev, c) => { c.fx.burst(ev.x, ev.y + 1, ev.z, 8, { color: [C.ICE2, C.WHITE, C.STEEL], speed: 2.4, up: 2, size: .12, life: .4, grav: 3 }); });
  on('dev_warn', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.ALARM, ev.radius, ev.radius, ev.frames / 60, .35); ring(c, ev.x, ev.y, ev.z, C.WHITE, ev.radius * .3, ev.radius, ev.frames / 60, .3); });
  on('dev_zap', (ev, c) => { c.shock.v = Math.max(c.shock.v, .2); c.fx.burst(ev.x, ev.y + 1, ev.z, 20, { color: [C.ICE2, C.ALARM, C.WHITE], speed: 5, up: 3, size: .14, life: .45, grav: 3 }); ring(c, ev.x, ev.y, ev.z, C.ICE2, .4, ev.radius * 1.1, .35, .7); });
  on('dec_warn', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.ALARM, ev.radius, ev.radius, ev.frames / 60, .3); });
  on('dec_slap', (ev, c) => { c.fx.burst(ev.x, ev.y + 1, ev.z, 10, { color: [C.CARD, C.PAPER, C.WHITE], speed: 4, up: 1.4, size: .13, life: .4, grav: 2 }); ring(c, ev.x, ev.y, ev.z, C.CARD, .4, ev.radius, .3, .5); });
  on('syr_warn', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.ALARM, ev.radius, ev.radius, ev.frames / 60, .38); ring(c, ev.x, ev.y, ev.z, C.WHITE, ev.radius * .35, ev.radius, ev.frames / 60, .3); });
  on('syr_hit', (ev, c) => { c.shock.v = Math.max(c.shock.v, .22); c.fx.burst(ev.x, ev.y + .4, ev.z, 20, { color: [C.ICE, C.ICE2, C.WHITE, C.GLASS], speed: 5, up: 3, size: .15, life: .5, grav: 4 }); ring(c, ev.x, ev.y, ev.z, C.ICE2, .4, ev.radius * 1.1, .35, .7); });
  on('tbl_warn', (ev, c) => { const n = 5; for (let i = 0; i <= n; i++) { const k = i / n * ev.len; ring(c, ev.x + ev.dx * k, ev.y, ev.z + ev.dz * k, C.ALARM, .9, .9, ev.frames / 60, .3); } });
  on('tbl_spawn', (ev, c) => { c.fx.burst(ev.x, ev.y + .5, ev.z, 6, { color: [C.STEEL, C.WHITE], speed: 2, up: 1, size: .12, life: .4, grav: 2 }); });
  on('cap_ult_spawn', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 6, { color: [CAPC[ev.kind] || C.ICE2, C.WHITE], speed: 1.6, size: .1, life: .4, grav: 0 }); });
  on('cap_bounce', (ev, c) => { c.fx.burst(ev.x, ev.y + .1, ev.z, 5, { color: [C.PURPLE, C.ICE2, C.WHITE], speed: 2, up: 1.4, size: .1, life: .35, grav: 3 }); });
  on('doc_target', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.ALARM, ev.radius, ev.radius, ev.frames / 60, .35); ring(c, ev.x, ev.y, ev.z, C.WHITE, ev.radius * .2, ev.radius, ev.frames / 60, .3); c.fx.ring('sphere', ev.x, ev.y + 10, ev.z, C.ALARM, .8, 3, ev.frames / 60, .2); });
  on('ice_arrive', (ev, c) => { c.shock.v = Math.max(c.shock.v, .25); K.burstIce(c, ev.x, ev.y + 1, ev.z, true, { n: 60 }); });
  on('doc_fall', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.5, ev.z, 4, { color: [C.ICE, C.ICE2, C.WHITE], speed: 1.6, up: -1, size: .12, life: .4, grav: 0 }); });
  on('doc_impact', (ev, c) => { c.shock.v = Math.max(c.shock.v, 1.0); c.fx.burst(ev.x, ev.y + .6, ev.z, 80, { color: BL.concat([C.ALARM]), speed: 11, up: 6, size: .3, life: 1.1, grav: 6, spread: 1.2 }); ring(c, ev.x, ev.y, ev.z, 0xffffff, .5, ev.radius, .6, .9); ring(c, ev.x, ev.y, ev.z, C.ICE2, .5, ev.radius * .8, .5, .7); c.fx.ring('sphere', ev.x, ev.y + 1.5, ev.z, C.ICE, .5, ev.radius, .5, .6); });
  on('ult_restore', (ev, c) => { const f = c.m.fighters[ev.id]; if (f) c.fx.ring('sphere', f.x, f.y + 1, f.z, C.ICE2, .6, 9, .6, .4); });
})();
