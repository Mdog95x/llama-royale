/* ==== characters/green_llama/entities.js — Green Llama's world objects and event effects (BROWSER) ====
   Entity visuals: gas_ball (Gas Cannon), gas_cloud (Crop Duster / Goy Blast clouds; `big` = the dense ultimate clouds).
   Event effects: rage level-ups, breakdown shockwave, Gas Cannon, Full Sprint, Slip 'N Slide, Gas Boost trail / blast, Gas Counter, and the whole
   Goy Blast (hush, pockets, lightning, the aimed stream, pulses, the squeak, the warning ring, the explosion).
   Cartoon gas only: green puffs and rings, no realistic anything. Pooled via the shared particle system; nothing here is read by the simulation.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.greenKit, C = K.C, PI = Math.PI, H = K.H;
  const { clamp, lerp, ease, part, parts, add, SPH } = K;
  const GAS = [C.GAS, C.GAS2, C.GREEN, C.LIME];

  /* ---------------------------------------------------------------- entity visuals */
  R.visuals.register('green_can', e => {
    const v = e.visual || {}, root = new THREE.Group();
    root.add(parts([['cyl', C.CAN, .12, .34, .12, 0, 0, 0], ['cyl', C.CANG, .125, .22, .125, 0, 0, 0], ['cyl', C.FOAM, .128, .04, .128, 0, .02, 0]]));
    root.userData.update = (en, c) => { root.rotation.set(en.age * .55, en.age * .3, en.age * .2); if (c.frame % 4 === 0) c.fx.puff(en.x, en.y, en.z, C.GAS2, .1, .3, 0); };
    root.userData.dispose = () => { };
    return root;
  });
  R.visuals.register('green_gas', e => {
    const v = e.visual || {}, root = new THREE.Group(), r = v.radius || 1.6, N = v.big ? 6 : 4, puffs = [];
    for (let i = 0; i < N; i++) {
      const m = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ map: K.cloudTex(), color: i % 2 ? C.GAS : C.GAS2, transparent: true, opacity: .0, depthWrite: false })); const a = i / N * K.TAU;
      m.userData = { a, rr: r * (.25 + (i % 3) * .2), ph: i * 1.3 }; puffs.push(m); root.add(m);
    }
    root.userData.update = (en, c) => {
      const life = v.life || 300, k = clamp(en.age / life, 0, 1), fade = Math.min(1, en.age / 12) * (1 - ease(clamp((k - .7) / .3, 0, 1)));
      puffs.forEach(m => { const u = m.userData; m.position.set(Math.cos(u.a + en.age * .01) * u.rr, .5 + Math.sin(en.age * .05 + u.ph) * .15, Math.sin(u.a + en.age * .01) * u.rr); m.scale.setScalar(r * (v.big ? 1.15 : .9)); m.material.opacity = .32 * fade; });
      if (c.frame % (v.big ? 5 : 9) === 0) c.fx.puff(en.x + (Math.sin(en.age) * r * .5), en.y + .5, en.z + Math.cos(en.age * 1.3) * r * .5, GAS[en.age % 4 | 0], .25, .8, .5);
    };
    root.userData.dispose = () => puffs.forEach(m => m.material.dispose());
    return root;
  });

  /* ---------------------------------------------------------------- hit effect recipes */
  const HF = R.hitFx;
  HF.green_1 = { n: 5, c: [C.GREEN2, 0xffffff], size: .08, ring: .7, rc: C.GREEN2 }; HF.green_2 = { n: 6, c: [C.GREEN2, 0xffffff], size: .09, ring: .8, rc: C.GREEN2 };
  HF.green_3 = { n: 9, c: [C.GREEN2, C.LIME, 0xffffff], size: .11, ring: 1.4, rc: C.LIME }; HF.green_4 = { n: 20, c: [C.GREEN, C.LIME, C.YEL, 0xffffff], size: .15, ring: 2.5, rc: C.LIME };
  HF.breakdown = { n: 24, c: [C.GREEN, C.LIME, C.BOLT, 0xffffff], size: .16, ring: 3.0, rc: C.BOLT }; HF.rush = { n: 9, c: [C.GREEN2, C.LIME], size: .11, ring: 1.4, rc: C.GREEN2 };
  HF.gas = { n: 3, c: GAS, size: .09, ring: .5, rc: C.GAS }; HF.can = { n: 6, c: [C.CAN, C.BEER, C.FOAM], size: .09, ring: .9, rc: C.BEER };
  HF.propulsion = { n: 14, c: [C.FIRE, C.GAS2, C.LIME], size: .13, ring: 1.8, rc: C.FIRE }; HF.counter = { n: 26, c: GAS.concat([0xffffff]), size: .17, ring: 3.4, rc: C.GAS2 };
  HF.goy = { n: 4, c: GAS, size: .08, ring: .6, rc: C.GAS };

  /* ---------------------------------------------------------------- event effects */
  const on = R.onEvent, ring = (c, x, y, z, col, a, b, l, o) => c.fx.ring('ground', x, Math.max(.06, y + .08), z, col, a, b, l, o);
  const gas = (c, x, y, z, n, o) => c.fx.burst(x, y, z, n, Object.assign({ color: GAS, speed: 2, size: .2, life: .7, grav: -.4, spread: 1.4 }, o || {}));
  on('rage_level', (ev, c) => { if (ev.up) { ring(c, ev.x, ev.y, ev.z, ev.level >= 3 ? 0xff4a2a : C.LIME, .5, 1.6 + ev.level * .3, .4, .5); c.fx.burst(ev.x, ev.y + 1.2, ev.z, 6 + ev.level * 3, { color: [C.LIME, C.YEL, 0xffffff], speed: 2 + ev.level, size: .08, life: .5, grav: 2 }); } });
  on('breakdown_windup', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.GREEN2, 3.2, .6, ev.frames / 60, .45); });
  on('breakdown_wave', (ev, c) => { const k = clamp((ev.rage || 0) / 100, 0, 1); c.shock.v = Math.max(c.shock.v, .1 + .12 * k); ring(c, ev.x, ev.y, ev.z, C.BOLT, .6, 3.4 + k * 2.2, .45, .75); ring(c, ev.x, ev.y, ev.z, C.GREEN2, .4, 2.6 + k * 1.6, .35, .55); c.fx.burst(ev.x, ev.y + .6, ev.z, 14 + k * 14 | 0, { color: [C.GREEN, C.LIME, 0xffffff], speed: 6, size: .13, life: .5, grav: 1 }); });
  on('duster_start', (ev, c) => { gas(c, ev.x, ev.y + .4, ev.z, 8, { speed: 2.4 }); });
  on('duster_cloud', (ev, c) => { gas(c, ev.x, ev.y + .5, ev.z, 3, { dirX: -ev.dx, dirZ: -ev.dz, bias: 2 }); });
  on('gas_hit', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 3, { color: GAS, speed: 1.6, size: .1, life: .4, grav: -.5 }); });
  on('prop_start', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + .8, ev.z, C.FIRE, .3, 1.6, .3, .5); gas(c, ev.x, ev.y + .6, ev.z, 10, { color: [C.FIRE, C.GAS2, C.LIME], speed: 4 }); });
  on('prop_trail', (ev, c) => { c.fx.burst(ev.x - ev.dx * .5, ev.y + .7, ev.z - ev.dz * .5, 2, { color: [C.FIRE, C.GAS2, C.GAS], speed: 1.2, size: .17, life: .55, grav: -.2, dirX: -ev.dx, dirZ: -ev.dz, bias: 3 }); });
  on('prop_blast', (ev, c) => { c.shock.v = Math.max(c.shock.v, .06); c.fx.ring('sphere', ev.x, ev.y, ev.z, C.GAS2, .5, 2.8, .3, .5); gas(c, ev.x, ev.y, ev.z, 12, { dirX: ev.dx, dirZ: ev.dz, bias: 6, speed: 3 }); });
  on('counter_start', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.1, ev.z, C.GAS2, 1.6, .7, ev.frames / 60, .3); });
  on('counter_blast', (ev, c) => { c.shock.v = Math.max(c.shock.v, .22); ring(c, ev.x, ev.y - .6, ev.z, C.GAS2, .6, ev.radius, .4, .7); c.fx.ring('sphere', ev.x, ev.y, ev.z, C.LIME, .5, ev.radius * .9, .35, .5); gas(c, ev.x, ev.y, ev.z, 26, { speed: 7, size: .25 }); });
  on('counter_fizzle', (ev, c) => { gas(c, ev.x, ev.y + .5, ev.z, 3, { speed: .8, size: .12 }); });
  on('toot', (ev, c) => { gas(c, ev.x, ev.y + .5, ev.z, 3, { speed: 1, size: .12 }); });
  on('momentum', (ev, c) => { c.fx.burst(ev.x, ev.y + .4, ev.z, 5, { color: [C.LIME, 0xffffff], speed: 3, size: .07, life: .3, grav: 0 }); });

  /* ---- the Goy Blast ---- */
  on('goy_hush', (ev, c) => { K.ult.hush = true; });
  on('goy_warmup', (ev, c) => { c.fx.burst(ev.x, ev.y + 2.2, ev.z, 6, { color: [0xffffff, 0x7dff6a], speed: 1.2, up: 1.5, size: .06, life: .4, grav: 2 }); });
  on('goy_grin', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.7, ev.z, 0x7dff6a, .2, 1.2, .3, .6); });
  on('goy_rumble', (ev, c) => { c.fx.ring('ground', ev.x, ev.y + .06, ev.z, 0x7dff6a, .4, 3.2, .5, .7); c.fx.burst(ev.x, ev.y + .8, ev.z, 18, { color: [0x7dff6a, 0x4cc36b], speed: 2.5, up: .8, size: .12, life: .6, grav: 0 }); });
  on('goy_charge', (ev, c) => { c.fx.ring('ground', ev.x, ev.y + .06, ev.z, 0x7dff6a, .3, 1.6 + ev.k * 2.4, .3, .5); c.fx.puff(ev.x, ev.y + .3, ev.z, 0x9fff7a, .5 + ev.k * .6, .5, .6); });
  on('goy_launch', (ev, c) => { c.fx.ring('ground', ev.x, ev.y + .06, ev.z, 0x7dff6a, .5, 5.5, .45, .85); c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, 0xffffff, .4, 3.2, .3, .6); c.fx.burst(ev.x, ev.y + .6, ev.z, 26, { color: [0x7dff6a, 0xf2e03a, 0xffffff], speed: 6, up: 1.4, size: .14, life: .5, grav: 1, spread: 1.2 }); if (c.shake) c.shake(.35); });
  on('goy_ram', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y, ev.z, 0xffffff, .4, 3.4, .28, .9); c.fx.ring('ground', ev.x, ev.y - .9, ev.z, 0x7dff6a, .5, 4.6, .4, .8); c.fx.burst(ev.x, ev.y, ev.z, 30, { color: [0x7dff6a, 0xffffff, 0xf2e03a], speed: 8, up: 2, size: .14, life: .5, grav: 2, spread: 1.4 }); for (let i = 0; i < 4; i++) c.fx.streak && c.fx.streak(ev.x, ev.y, ev.z, ev.dx || 0, .15, ev.dz || 0, 3.5, 0xd8ffd0); });
  on('goy_bounce', (ev, c) => { c.fx.ring('ground', ev.x, ev.y + .06, ev.z, 0x7dff6a, .5, 4, .35, .8); c.fx.burst(ev.x, ev.y + .4, ev.z, 20, { color: [0x8a7a5a, 0x7dff6a], speed: 5, up: 2.5, size: .16, life: .6, grav: 6 }); });
  on('goy_reaim', (ev, c) => { c.fx.ring('ground', ev.x, ev.y + .06, ev.z, 0xf2e03a, .3, 2.2, .3, .6); });
  on('goy_bolt', (ev, c) => { c.shock.v = Math.max(c.shock.v, .05); const hgt = 6 + Math.random() * 3; c.fx.burst(ev.x, ev.y + hgt * .5, ev.z, 5, { color: [C.BOLT, 0xffffff, C.GREEN2], speed: .6, up: 0, size: .22, life: .22, grav: 0, spread: 3 }); c.fx.ring('ground', ev.x, .08, ev.z, C.BOLT, .2, 1.1, .3, .55); });
  on('ult_beat', (ev, c) => { K.ult.beatT = c.m.frame; K.ult.last = c.m.frame; });
  on('goy_start', (ev, c) => { K.ult.hush = false; c.shock.v = Math.max(c.shock.v, .25); ring(c, ev.x, ev.y, ev.z, C.BOLT, .5, 5, .5, .7); gas(c, ev.x, ev.y + .6, ev.z, 28, { speed: 6, size: .28 }); });
  on('goy_stream', (ev, c) => {
    /* the aimed stream: layered puffs along its capsule (denser and wider through the three phases) */
    const f = ev.ph || 0, n = 2 + f * 2;
    for (let i = 0; i < n; i++) { const d = (Math.random() * .85 + .1) * ev.len, jx = (Math.random() - .5) * ev.w * 1.2, jz = (Math.random() - .5) * ev.w * 1.2;
      c.fx.burst(ev.x + ev.dx * d + jx, ev.y + .55 + Math.random() * ev.w * .5, ev.z + ev.dz * d + jz, 1, { color: f === 2 ? [C.LIME, C.GAS2, C.BOLT, C.YEL] : GAS, speed: 1.4, size: .2 + f * .09, life: .55, grav: -.5, dirX: ev.dx, dirZ: ev.dz, bias: 3 + ev.k * 4 }); }
    if (ev.t % 3 === 0) c.fx.burst(ev.x - ev.dx * .4, ev.y + .75, ev.z - ev.dz * .4, 2, { color: [C.FIRE, C.YEL, C.GAS2], speed: 2, size: .22, life: .4, grav: -.6, dirX: -ev.dx, dirZ: -ev.dz, bias: 5 });
  });
  on('goy_pulse', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.GAS2, .6, ev.radius, .4, .4); });
  on('goy_hit', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 2, { color: GAS, speed: 1.8, size: .1, life: .35, grav: -.5 }); });
  on('goy_end', (ev, c) => { K.ult.hush = false; gas(c, ev.x, ev.y + .6, ev.z, 20, { speed: 4, size: .3 }); ring(c, ev.x, ev.y, ev.z, C.GAS2, .6, 4, .6, .5); });
  on('goy_squeak', (ev, c) => { c.fx.burst(ev.x - 0, ev.y + .55, ev.z, 2, { color: [C.GAS2], speed: .6, size: .08, life: .5, grav: -.2 }); c.fx.ring('sphere', ev.x, ev.y + .55, ev.z, C.GAS2, .1, .5, .3, .4); });
  on('goy_warn', (ev, c) => { ring(c, ev.x, ev.y, ev.z, 0xff4a2a, ev.radius, ev.radius, ev.frames / 60, .28); ring(c, ev.x, ev.y, ev.z, C.YEL, ev.radius * .3, ev.radius, ev.frames / 60, .35); });
  on('goy_explosion', (ev, c) => { c.shock.v = Math.max(c.shock.v, .5); ring(c, ev.x, ev.y, ev.z, 0xffffff, .5, ev.radius, ev.expand / 60 + .2, .85); ring(c, ev.x, ev.y, ev.z, C.BOLT, .5, ev.radius * .8, .5, .6); c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, C.GAS2, .5, ev.radius * .7, .6, .5); gas(c, ev.x, ev.y + .8, ev.z, 50, { speed: 11, size: .36, life: 1 }); c.fx.burst(ev.x, ev.y + 1, ev.z, 24, { color: [C.BOLT, C.YEL, 0xffffff], speed: 10, size: .18, life: .7, grav: 3 }); });
  on('goy_wave', (ev, c) => { });
  on('goy_victory', (ev, c) => { c.fx.burst(ev.x, ev.y + 2.3, ev.z, 20, { color: [C.LIME, 0xffffff, 0xf2e03a], speed: 3, up: 3, size: .1, life: .7, grav: 4 }); });
  /* the new kit: Gas Cannon ball + burst, Full Sprint dust, Slip 'N Slide spray, Gas Boost blast, the dropkick */
  R.visuals.register('gas_ball', e => { const root = new THREE.Group(), core = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: 0x7dff6a, transparent: true, opacity: .85 })), halo = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: 0x4cc36b, transparent: true, opacity: .3, depthWrite: false }));
    core.scale.setScalar(.38); halo.scale.setScalar(.62); root.add(core); root.add(halo);
    root.userData.update = (en, c) => { const k = 1 + Math.sin(en.age * .6) * .08; core.scale.setScalar(.38 * k); halo.scale.setScalar(.62 / k); if (c.frame % 2 === 0) c.fx.puff(en.x, en.y, en.z, 0x7dff6a, .25, .45, .2); };
    root.userData.dispose = () => { core.material.dispose(); halo.material.dispose(); core.geometry.dispose(); halo.geometry.dispose(); }; return root; });
  on('explosion', (ev, c) => { if (ev.fx !== 'gas_burst') return; c.fx.ring('sphere', ev.x, ev.y, ev.z, 0x7dff6a, .4, ev.radius * 1.1, .4, .75); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; c.fx.puff(ev.x + Math.cos(a) * 1.2, ev.y + .4, ev.z + Math.sin(a) * 1.2, 0x9fff7a, 1.1, .9, .3); } c.fx.burst(ev.x, ev.y, ev.z, 22, { color: [0x7dff6a, 0x4cc36b, 0xffffff], speed: 5, up: 2, size: .14, life: .5, grav: 1 }); });
  on('full_sprint', (ev, c) => { c.fx.ring('ground', ev.x, ev.y + .06, ev.z, 0x7dff6a, .3, 2.4, .3, .7); c.fx.burst(ev.x, ev.y + .3, ev.z, 14, { color: [0x8a7a5a, 0x7dff6a], speed: 3, up: 1, size: .12, life: .4, grav: 4 }); });
  on('slip_slide', (ev, c) => { c.fx.burst(ev.x, ev.y + .2, ev.z, 16, { color: [0x8a7a5a, 0x9fd0ff, 0xffffff], speed: 3.5, up: 1.2, size: .1, life: .45, grav: 5 }); });
  on('gas_boost', (ev, c) => { c.fx.ring('ground', ev.x, ev.y + .06, ev.z, 0x7dff6a, .5, 3.4, .4, .85); for (let i = 0; i < 5; i++) c.fx.puff(ev.x + (i - 2) * .4, ev.y + .2, ev.z, 0x9fff7a, 1.0, .8, -.3); c.fx.burst(ev.x, ev.y + .3, ev.z, 24, { color: [0x7dff6a, 0xf2e03a, 0xffffff], speed: 4, up: -1, size: .14, life: .5, grav: 0 }); });
  on('dropkick_start', (ev, c) => { c.fx.ring('ground', ev.x, ev.y + .06, ev.z, 0x7dff6a, .3, 1.6, .25, .6); });
  on('cutscene_end', (ev, c) => { K.ult.hush = false; });
})();
