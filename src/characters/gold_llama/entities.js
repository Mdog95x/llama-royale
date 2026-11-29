/* ==== characters/gold_llama/entities.js — Gold Llama's world objects and event effects (BROWSER) ====
   Entity visuals (what the simulation's `visual.id` means for Gold):
     gold_bullet   a short golden tracer            vapor_cloud   a soft, see-through smoke screen (never opaque)
     queue_seg     two stanchions + rope + 1-2 impatient NPCs (angry variant, line-cutter)
     sand_tornado  layered translucent funnels, orbiting debris, base dust (big + warned variants for the finale)
     debris        planks / rocks / crates / sand clumps     strike_warn   ground warning decal (+ the golden bolt itself)
     sand_pile     the mounds the storm leaves behind
   Event effects: muzzle smoke, sand throw, vape release, queue dust, retreat trail, Queue level-ups, storm start / wind /
   lightning / gather / explosion / end. Everything is pooled or cached; particle use is deliberately light (the shared pool is 360).
   Nothing here is read by the simulation. Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.goldKit, C = K.C, PI = Math.PI, TAU = K.TAU, H = K.H;
  const { clamp, lerp, ease, out, part, parts, std, add, SPH, BOX, CYL, TOR } = K;
  const SANDS = [C.SAND, C.SAND2, C.SAND3, C.GOLD];
  const rnd = () => Math.random();

  /* ---------------------------------------------------------------- Golden Burst tracer */
  R.visuals.register('gold_bullet', e => {
    const root = new THREE.Group(); parts([['glow', C.GOLD2, .06, .06, .34], ['glow', 0xffffff, .03, .03, .2]], root);
    root.userData.update = (en, c) => { root.rotation.y = en.yaw; if (c.frame % 3 === 0) c.fx.puff(en.x, en.y, en.z, C.GOLD2, .09, .18, 0); };
    return root;
  });

  /* ---------------------------------------------------------------- Cloud Chaser: soft sprites, always see-through */
  R.visuals.register('vapor_cloud', e => {
    const rad = e.visual.radius, root = new THREE.Group(), puffs = [], tex = K.cloudTex();
    for (let i = 0; i < 13; i++) {
      const a = rnd() * TAU, r = Math.sqrt(rnd()) * rad * .78, sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: i % 3 ? C.VAPE : 0xd8d0f0, transparent: true, opacity: 0, depthWrite: false }));
      const s = 2.6 + rnd() * 1.6; sp.scale.set(s, s, 1); sp.position.set(Math.cos(a) * r, .5 + rnd() * 1.9, Math.sin(a) * r); root.add(sp); puffs.push({ sp, a, r, h: sp.position.y, ph: rnd() * TAU, s });
    }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(rad, 36), new THREE.MeshBasicMaterial({ color: C.VAPE, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); disc.rotation.x = -H; disc.position.y = .06; root.add(disc);
    const edge = new THREE.Mesh(new THREE.RingGeometry(rad - .12, rad, 48), new THREE.MeshBasicMaterial({ color: 0xcfc6ee, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); edge.rotation.x = -H; edge.position.y = .07; root.add(edge);
    root.userData.update = (en, c) => {
      const life0 = en.visual.life, k = clamp(en.age / 22, 0, 1) * clamp(en.life / 55, 0, 1), t = c.frame;
      puffs.forEach((q, i) => { const a = q.a + t * .004 * (i % 2 ? 1 : -1); q.sp.position.set(Math.cos(a) * q.r, q.h + Math.sin(t * .03 + q.ph) * .18, Math.sin(a) * q.r); q.sp.material.opacity = .27 * ease(k); const s = q.s * (.6 + .4 * ease(k)); q.sp.scale.set(s, s, 1); });
      disc.material.opacity = .08 * k; edge.material.opacity = .35 * k * (.7 + .3 * Math.sin(t * .1));
      if (t % 12 === 0 && k > .4) c.fx.puff(en.x + (rnd() - .5) * rad, en.y + .5 + rnd() * 1.5, en.z + (rnd() - .5) * rad, C.VAPE, .5, 1.2, .3);
    };
    root.userData.dispose = () => { puffs.forEach(q => q.sp.material.dispose()); disc.geometry.dispose(); disc.material.dispose(); edge.geometry.dispose(); edge.material.dispose(); };
    return root;
  });

  /* ---------------------------------------------------------------- Back of the Line: stanchions, rope, impatient NPCs */
  const SHIRT = [0x3a6aa8, 0xc8483a, 0x4a9a5a, 0x8a5aa8, 0xd8a030, 0x3aa8a0, 0xa83a6a, 0x6a6a74];
  const BUB_OK = ['...', 'ugh', '?', 'LOL'], BUB_ANGRY = ['#@!%', '!!', 'HEY!', '>:('];
  const bubbleMat = {}, bmat = t => bubbleMat[t] || (bubbleMat[t] = new THREE.SpriteMaterial({ map: K.bubbleTex(t), transparent: true, depthWrite: false }));
  function npc(shirt, hat) {
    const g = new THREE.Group(), arms = [];
    g.add(part(['cyl', shirt, .17, .5, .17, 0, .58, 0])); g.add(part(['sph', 0xe0b48a, .15, .17, .15, 0, 1.0, 0])); g.add(part(['cyl', 0x2a2d3a, .07, .36, .07, -.08, .18, 0])); g.add(part(['cyl', 0x2a2d3a, .07, .36, .07, .08, .18, 0]));
    if (hat) g.add(part(['sph', hat, .16, .09, .16, 0, 1.12, 0]));
    g.add(part(['sph', 0x2a1a10, .155, .08, .155, 0, 1.1, -.02]));
    [-1, 1].forEach(s => { const a = new THREE.Group(); a.position.set(s * .2, .8, 0); a.add(part(['cyl', shirt, .045, .3, .045, 0, -.15, 0])); a.add(part(['sph', 0xe0b48a, .05, .05, .05, 0, -.31, 0])); g.add(a); arms.push(a); });
    const phone = part(['box', C.BLK2, .09, .14, .015, .13, .78, .16]); g.add(phone);
    const flush = new THREE.Mesh(SPH(), add(0xff3a2a, 0)); flush.scale.set(.17, .19, .17); flush.position.y = 1.0; g.add(flush);
    g.userData = { arms, phone, flush }; return g;
  }
  R.visuals.register('queue_seg', e => {
    const v = e.visual, root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const L = 1.0;
    [-1, 1].forEach(s => { body.add(part(['cyl', C.GOLD, .04, .9, .04, s * L, .45, 0])); body.add(part(['cyl', C.BLK2, .13, .04, .13, s * L, .02, 0])); body.add(part(['sph', C.BLK, .075, .075, .075, s * L, .92, 0])); });
    const rope1 = part(['box', C.BLK, 2 * L, .035, .03, 0, .82, 0]), rope2 = part(['box', C.GOLD, 2 * L, .03, .03, 0, .56, 0]); body.add(rope1); body.add(rope2);
    const folks = [], n = 2;
    for (let i = 0; i < n; i++) { const w = npc(SHIRT[(v.i * 3 + i * 5) % SHIRT.length], i === 1 ? 0xc8483a : null); w.position.set((i - .5) * .8, 0, .85 + (i % 2) * .08); body.add(w); folks.push({ w, ph: rnd() * TAU, bx: w.position.x, bz: w.position.z }); }
    const bub = new THREE.Sprite(bmat(BUB_OK[v.i % 4])); bub.scale.set(.9, .45, 1); bub.position.set(0, 1.75, .85); body.add(bub);
    let cutAt = -1;
    root.userData.update = (en, c) => {
      const vv = en.visual, k = clamp(vv.k, 0, 1), t = c.frame, ang = vv.angry > 0;
      root.rotation.y = en.yaw; body.scale.set(1, ease(k) + .001, 1); body.visible = k > .02;
      rope1.scale.x = 2 * L * ease(clamp(k * 1.3 - .3, 0, 1)) + .001; rope2.scale.x = rope1.scale.x;
      const isCut = vv.cutter === vv.i; if (isCut && cutAt < 0) cutAt = t;
      folks.forEach((q, i) => {
        const w = q.w, U = w.userData, jig = ang ? Math.sin(t * .9 + q.ph) * .035 : 0, cutter = isCut && i === 1;
        w.position.x = q.bx + jig; w.position.y = Math.abs(Math.sin(t * (ang ? .3 : .08) + q.ph)) * (ang ? .06 : .015);
        w.position.z = cutter ? lerp(q.bz, -.55, ease(clamp((t - cutAt) / 14, 0, 1))) : q.bz;
        if (cutter) { w.position.y += Math.abs(Math.sin((t - cutAt) * .35)) * .12; w.rotation.y = lerp(0, PI, ease(clamp((t - cutAt) / 10, 0, 1))); } else w.rotation.y = 0;
        U.arms[0].rotation.x = ang || cutter ? -2.4 + Math.sin(t * .8 + q.ph) * .5 : -.5; U.arms[1].rotation.x = ang || cutter ? -2.4 + Math.cos(t * .8 + q.ph) * .5 : -.9 + Math.sin(t * .12 + q.ph) * .05;
        U.phone.visible = !(ang || cutter); U.flush.material.opacity = ang ? .35 : 0;
      });
      const want = isCut && t - cutAt < 40 ? 'CUT!' : ang ? BUB_ANGRY[vv.i % 4] : BUB_OK[vv.i % 4]; if (bub.userData.cur !== want) { bub.userData.cur = want; bub.material = bmat(want); }
      bub.position.y = isCut && t - cutAt < 40 ? 1.9 + Math.abs(Math.sin(t * .4)) * .1 : 1.75;
      bub.visible = k > .6; bub.scale.setScalar(.9 * ease(clamp((k - .6) / .4, 0, 1)) + .001);
      if (k > .02 && k < .98 && t % 5 === 0) c.fx.burst(en.x, en.y + .1, en.z, 1, { color: [C.SAND2, C.SAND3], speed: 1.3, size: .1, life: .35, grav: 3, spread: .2 });
    };
    return root;
  });

  /* ---------------------------------------------------------------- the sand tornado (small + the big finale one) */
  const LAYERS = [[.34, 1.0, .30, C.SAND], [.26, .78, .26, C.SAND2], [.18, .55, .22, C.SAND3]];
  R.visuals.register('sand_tornado', e => {
    const v = e.visual, big = !!v.big, rad = v.radius, HH = big ? 13 : 6.4, root = new THREE.Group(), body = new THREE.Group(), tex = K.sandTex(), layers = [], bits = [];
    root.add(body);
    LAYERS.forEach(([b, t, op, col], i) => {
      const mat = new THREE.MeshBasicMaterial({ map: tex, color: col, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rad * t, rad * b, HH * (1 - i * .08), 22, 1, true), mat); m.position.y = HH * (1 - i * .08) / 2; body.add(m); layers.push({ m, op, col, sp: (.16 + i * .07) * (i % 2 ? -1 : 1) });
    });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(rad * .26, rad * .1, HH, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x4a3414, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide })); core.position.y = HH / 2; body.add(core);
    const base = new THREE.Mesh(SPH(), add(C.SAND2, .24)); base.scale.set(rad * 1.5, .16, rad * 1.5); base.position.y = .12; root.add(base);
    const glow = new THREE.Mesh(SPH(), add(C.RED, 0)); glow.scale.set(rad * 1.7, HH * .55, rad * 1.7); glow.position.y = HH * .5; root.add(glow);
    for (let i = 0; i < (big ? 12 : 7); i++) { const m = part(['box', i % 2 ? 0x6b4a2a : C.SAND2, .12 + rnd() * .1, .05 + rnd() * .05, .1 + rnd() * .1]); body.add(m); bits.push({ m, h: rnd(), a: rnd() * TAU, s: .1 + rnd() * .12 }); }
    root.userData.update = (en, c) => {
      const vv = en.visual, k = clamp(vv.k, 0, 1), t = c.frame, ek = ease(k), warn = vv.warn > 0;
      body.scale.set(ek + .001, ek + .001, ek + .001); body.visible = k > .01; base.visible = k > .01; base.scale.set(rad * 1.5 * ek, .16, rad * 1.5 * ek);
      body.rotation.z = Math.sin(t * .05 + en.id) * .045; body.rotation.x = Math.cos(t * .043 + en.id) * .04;
      layers.forEach((l, i) => { l.m.rotation.y += l.sp * (warn ? 1.6 : 1); l.m.material.opacity = l.op * ek; l.m.position.x = Math.sin(t * .07 + i + en.id) * rad * .08; if (warn) l.m.material.color.setHex(i === 0 ? 0xff9a4a : l.col); else l.m.material.color.setHex(l.col); });
      bits.forEach(b => { const a = b.a + t * (.12 + b.h * .18), r = rad * (.3 + .7 * b.h) * (.7 + .3 * ek); b.m.position.set(Math.cos(a) * r, b.h * HH * .95 * ek, Math.sin(a) * r); b.m.rotation.set(t * b.s, t * b.s * .7, 0); });
      glow.material.opacity = warn ? .12 + .08 * Math.sin(t * .8) : 0;
      if (warn && t % 6 === 0 && big) c.fx.ring('ground', en.x, en.y + .08, en.z, C.RED, rad * 1.1, rad * 1.6, .25, .35);
      const every = big ? 2 : 4; if (k > .3 && t % every === 0) { const a = rnd() * TAU, r = rad * (.5 + rnd() * .6); c.fx.puff(en.x + Math.cos(a) * r, en.y + .2 + rnd() * .5, en.z + Math.sin(a) * r, rnd() < .5 ? C.SAND : C.SAND2, big ? .6 : .38, .7, 1.3); }
    };
    root.userData.dispose = () => { layers.forEach(l => { l.m.geometry.dispose(); l.m.material.dispose(); }); core.geometry.dispose(); core.material.dispose(); base.material.dispose(); glow.material.dispose(); };
    return root;
  });

  /* ---------------------------------------------------------------- flying debris */
  R.visuals.register('debris', e => {
    const v = e.visual, root = new THREE.Group(), kinds = [
      [['box', 0x7a4a24, .6, .07, .16]], [['sph', 0x6e6a60, .2, .17, .22]], [['box', 0x9a6a30, .3, .3, .3], ['box', C.GOLD, .32, .05, .32, 0, .12, 0]], [['sph', C.SAND, .22, .2, .22], ['glow', C.GOLD2, .26, .26, .26]]
    ];
    parts(kinds[v.kind % 4], root);
    root.userData.update = (en, c) => { root.rotation.set(en.age * v.spin * 1.7, en.age * v.spin, en.age * v.spin * .6); if (c.frame % 3 === 0) c.fx.puff(en.x, en.y, en.z, C.SAND2, .12, .25, 0); };
    return root;
  });

  /* ---------------------------------------------------------------- strike_warn: the ground decal that says "get out of here" + the golden bolt */
  R.visuals.register('strike_warn', e => {
    const v = e.visual, rad = v.radius, blast = v.kind === 'blast', col = blast ? 0xff5a2a : C.GOLD2, root = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(rad - (blast ? .3 : .18), rad, 48), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -H; ring.position.y = .07; root.add(ring);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(rad, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false })); fill.rotation.x = -H; fill.position.y = .065; root.add(fill);
    const timer = new THREE.Mesh(new THREE.CircleGeometry(rad, 40), new THREE.MeshBasicMaterial({ color: blast ? 0xffd24a : 0xffffff, transparent: true, opacity: .32, side: THREE.DoubleSide, depthWrite: false })); timer.rotation.x = -H; timer.position.y = .075; root.add(timer);
    const mark = new THREE.Group(); [0, 1, 2, 3].forEach(i => { const b = part(['box', col, .12, .02, rad * .38, Math.cos(i * H) * rad * .62, .09, Math.sin(i * H) * rad * .62]); b.rotation.y = -i * H; mark.add(b); }); root.add(mark);
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(rad * .06, rad * .06, 26, 8, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); pil.position.y = 13; root.add(pil);
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(14 * 3), 3));
    const bolt = new THREE.Line(bg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 })); bolt.frustumCulled = false; bolt.visible = false; root.add(bolt);
    const col2 = new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, 26, 10, 1, true), new THREE.MeshBasicMaterial({ color: C.GOLD2, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); col2.position.y = 13; col2.visible = false; root.add(col2);
    root.userData.update = (en, c) => {
      const age = en.age, q = clamp(age / v.frames, 0, 1), striking = age >= v.frames, t = c.frame, fast = Math.sin(age * (.25 + q * .9)) * .5 + .5;
      ring.visible = fill.visible = timer.visible = mark.visible = pil.visible = !striking;
      if (!striking) {
        ring.material.opacity = .45 + .5 * fast; fill.material.opacity = .08 + .16 * fast * q + .1; timer.scale.setScalar(.04 + .96 * q); mark.rotation.y = age * (blast ? .04 : .09) * (1 + q); pil.material.opacity = .06 + .16 * q;
        if (blast && age % 8 === 0) c.fx.burst(en.x + (rnd() - .5) * rad, en.y + .2, en.z + (rnd() - .5) * rad, 1, { color: [0xff9a4a, C.SAND], speed: 1, up: 3, size: .16, life: .8, grav: -1 });
      } else {
        bolt.visible = col2.visible = true; const pos = bg.attributes.position, jit = .5 + rnd() * .3;
        for (let i = 0; i < 14; i++) { const h = 26 * (1 - i / 13); pos.setXYZ(i, i === 13 ? 0 : (rnd() - .5) * jit * (i / 13 + .3) * 2.5, h, i === 13 ? 0 : (rnd() - .5) * jit * (i / 13 + .3) * 2.5); } pos.needsUpdate = true;
        bolt.material.color.setHex(t % 2 ? 0xffffff : C.GOLD2); col2.material.opacity = .25 + rnd() * .4; col2.scale.set(1 + rnd() * .5, 1, 1 + rnd() * .5);
      }
    };
    root.userData.dispose = () => { [ring, fill, timer, pil, col2].forEach(o => { o.geometry.dispose(); o.material.dispose(); }); bg.dispose(); bolt.material.dispose(); };
    return root;
  });

  /* ---------------------------------------------------------------- sand piles left behind */
  R.visuals.register('sand_pile', e => {
    const v = e.visual, root = new THREE.Group(); parts([['sph', C.SAND2, 1, .42, 1, 0, 0, 0], ['sph', C.SAND, .62, .38, .62, .25, .08, .1], ['sph', C.SAND3, .34, .26, .34, -.25, .13, -.2]], root); root.rotation.y = rnd() * TAU;
    root.userData.update = (en, c) => { const k = ease(clamp(en.age / 14, 0, 1)) * clamp(en.life / 50, 0, 1); root.scale.setScalar(Math.max(.001, v.radius * k)); if (en.age === 1) c.fx.burst(en.x, en.y + .2, en.z, 8, { color: SANDS, speed: 2.2, size: .12, life: .6, grav: 3, spread: .4 }); };
    return root;
  });

  /* ---------------------------------------------------------------- hit effect recipes */
  const HF = R.hitFx;
  HF.gold_bullet = { n: 4, c: [C.GOLD2, 0xffffff], size: .07, ring: .5, rc: C.GOLD2 };
  HF.stock = { n: 22, c: [C.GOLD, C.SAND, 0xffffff, C.WOOD], size: .15, ring: 2.5, rc: C.GOLD2 };
  HF.sand = { n: 12, c: SANDS, size: .1, ring: 1.2, rc: C.SAND };
  HF.queue = { n: 8, c: [C.GOLD, 0xffffff, C.SAND], size: .1, ring: 1.3, rc: C.GOLD };
  HF.tornado = { n: 14, c: SANDS, size: .15, ring: 2.2, rc: C.SAND };
  HF.debris = { n: 6, c: [C.SAND2, 0x6b4a2a], size: .1, ring: .9, rc: C.SAND2 };
  HF.lightning = { n: 26, c: [0xffffff, C.GOLD2, C.GOLD], size: .16, ring: 3, rc: C.GOLD2 };
  HF.sand_blast = { n: 36, c: SANDS, size: .2, ring: 4.2, rc: C.GOLD2 };

  /* ---------------------------------------------------------------- event effects */
  const on = R.onEvent, dust = (c, x, y, z, n, col, sp) => c.fx.burst(x, y, z, n, { color: col || SANDS, speed: sp || 2.5, size: .12, life: .5, grav: 3, spread: .4 });
  on('burst_shot', (ev, c) => {
    c.fx.burst(ev.x, ev.y, ev.z, 3, { color: [C.GOLD2, 0xffffff], speed: 3, size: .07, life: .22, grav: 0, dirX: ev.dx, dirZ: ev.dz, bias: 6 });
    c.fx.puff(ev.x + ev.dx * .3, ev.y, ev.z + ev.dz * .3, 0xdddddd, .16, .4, .3);
    if (ev.i === 0) c.fx.burst(ev.x - ev.dz * .3, ev.y - .1, ev.z + ev.dx * .3, 1, { color: C.GOLD, speed: 2.2, up: 2, size: .06, life: .5, grav: 9 });          // a shell casing
  });
  on('reload_done', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.2, ev.z, 5, { color: [C.GOLD2, 0xffffff], speed: 1.6, size: .07, life: .3, grav: 0 }); });
  on('sand_wind', (ev, c) => { dust(c, ev.x, ev.y + .8, ev.z, 4, SANDS, 1.2); });
  on('sand_throw', (ev, c) => {
    c.fx.burst(ev.x, ev.y, ev.z, 26, { color: SANDS, speed: 3, size: .13, life: .55, grav: 2, dirX: ev.dx, dirZ: ev.dz, bias: 11, spread: .6 });
    c.fx.ring('ground', ev.x + ev.dx * 1.6, Math.max(.06, ev.y - 1), ev.z + ev.dz * 1.6, C.SAND, .4, 2.2, .3, .35);
  });
  on('sand_hit', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 14, { color: SANDS, speed: 3.2, size: .12, life: .6, grav: 1.5, spread: 1 }); c.fx.ring('sphere', ev.x, ev.y, ev.z, C.SAND3, .3, 1.4, .3, .5); });
  on('sand_interrupt', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y, ev.z, C.GOLD2, .3, 2.6, .35, .75); c.fx.burst(ev.x, ev.y, ev.z, 18, { color: [C.GOLD2, 0xffffff, C.SAND], speed: 5, size: .11, life: .5, grav: 2 }); });
  on('vapor_release', (ev, c) => {
    c.fx.burst(ev.x, ev.y + 1, ev.z, 14, { color: [C.VAPE, 0xffffff, 0xd8d0f0], speed: 4, up: .6, size: .55, life: 1.4, grav: -.2, spread: .5 });
    c.fx.ring('ground', ev.x, ev.y + .08, ev.z, 0xcfc6ee, .5, ev.radius, .6, .45);
  });
  on('queue_summon_start', (ev, c) => { c.fx.ring('ground', ev.x, ev.y + .08, ev.z, C.GOLD, .6, 3.2, .4, .5); });
  on('queue_summon', (ev, c) => {
    c.shock.v = Math.max(c.shock.v, .12);
    for (let i = 0; i < 6; i++) { const q = (i + .5) / 6 - .5, px = ev.dz * q * ev.len, pz = -ev.dx * q * ev.len; dust(c, ev.x + px, ev.y + .15, ev.z + pz, 3, [C.SAND, C.GOLD], 2.2); }
  });
  on('queue_cut', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, 0xff4a2a, .3, 2.6, .4, .55); c.fx.burst(ev.x, ev.y + 1.4, ev.z, 14, { color: [0xff4a2a, 0xffd24a, 0xffffff], speed: 4, size: .1, life: .5, grav: 1 }); });
  on('queue_bump', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 10, { color: [C.GOLD, 0xffffff, ev.angry ? 0xff4a2a : C.SAND], speed: 4, size: .1, life: .4, grav: 3 }); });
  on('queue_end', (ev, c) => { dust(c, ev.x, .25, ev.z, 8, [C.SAND, C.GOLD], 3); });
  on('retreat', (ev, c) => { dust(c, ev.x, ev.y + .15, ev.z, 12, SANDS, 3); c.fx.ring('ground', ev.x, ev.y + .08, ev.z, C.SAND, .4, 2, .3, .4); });
  on('retreat_trail', (ev, c) => { c.fx.puff(ev.x, ev.y + .12, ev.z, C.SAND, .22, .5, .2); c.fx.puff(ev.x, ev.y + .5, ev.z, C.VAPE, .3, .7, .5); });
  on('queue_level', (ev, c) => { if (!ev.up) return; c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, C.GOLD2, .5, 2 + ev.level, .4, .55); c.fx.ring('ground', ev.x, ev.y + .08, ev.z, C.GOLD, .6, 2.4 + ev.level, .45, .5); c.fx.burst(ev.x, ev.y + 1, ev.z, 8 + ev.level * 6, { color: [C.GOLD2, C.GOLD, 0xffffff], speed: 3 + ev.level, size: .1, life: .7, grav: -.5, up: 1.4 }); });
  on('queue_empower', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, 0xffffff, .4, 3.4, .35, .7); c.fx.burst(ev.x, ev.y + 1.2, ev.z, 22, { color: [C.GOLD2, 0xffffff, C.GOLD], speed: 6, size: .12, life: .6, grav: 2 }); c.shock.v = Math.max(c.shock.v, .2); });
  on('gold_gesture', (ev, c) => { if (ev.kind === 'irritated') c.fx.burst(ev.x, ev.y + 2.0, ev.z, 3, { color: [0xff6a4a, 0xffffff], speed: 1, up: 1, size: .1, life: .5, grav: -.5 }); });

  /* ---- The Great Sandstorm ---- */
  const ST = K.storm;
  on('cutscene_start', (ev, c) => { if (ev.character === K.ID) { ST.owner = ev.owner != null ? ev.owner : ev.id; } });
  on('storm_hush', (ev, c) => { /* the arena goes quiet: the audio layer ducks, the light begins to turn gold */ });
  on('storm_start', (ev, c) => {
    ST.owner = ev.owner; ST.k = .3; ST.last = c.m.frame;
    c.fx.ring('ground', ev.x, ev.y + .1, ev.z, C.GOLD2, 1, c.m.arena.radius * 1.1, .9, .5); c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, 0xffffff, .5, 6, .5, .6);
    c.fx.burst(ev.x, ev.y + .4, ev.z, 70, { color: SANDS, speed: 11, size: .26, life: 1.3, grav: -.3, up: 2.2, spread: .7 }); c.shock.v = Math.max(c.shock.v, .7);
  });
  on('storm_wind', (ev, c) => {
    ST.owner = ev.id; ST.k = ev.k; ST.last = c.m.frame;
    const R_ = c.m.arena.radius, d = Math.hypot(ev.wx, ev.wz) || 1, n = ev.k > .5 ? 3 : 2;
    for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * R_ * .95; c.fx.burst(Math.cos(a) * r - ev.wx / d * 6, .4 + rnd() * 3.2, Math.sin(a) * r - ev.wz / d * 6, 1, { color: SANDS, speed: 1, size: .12, life: .9, grav: 0, dirX: ev.wx / d, dirZ: ev.wz / d, bias: 22, spread: .3 }); }
  });
  on('tornado_spawn', (ev, c) => { c.fx.ring('ground', ev.x, .1, ev.z, C.SAND, .5, 4.4, .55, .45); c.fx.burst(ev.x, .3, ev.z, 20, { color: SANDS, speed: 5, size: .2, life: .8, grav: -.5, up: 3 }); });
  on('lightning_warn', (ev, c) => { c.fx.ring('ground', ev.x, ev.y + .1, ev.z, C.GOLD2, ev.radius * 1.3, ev.radius, .25, .5); });
  on('lightning_strike', (ev, c) => {
    ST.flash = 1; c.fx.ring('ground', ev.x, ev.y + .1, ev.z, 0xffffff, .5, ev.radius * 1.5, .3, .8); c.fx.ring('sphere', ev.x, ev.y + .8, ev.z, C.GOLD2, .4, ev.radius * 1.3, .3, .6);
    c.fx.burst(ev.x, ev.y + .6, ev.z, 26, { color: [0xffffff, C.GOLD2, C.GOLD], speed: 8, size: .18, life: .6, grav: 3, up: 3 });
  });
  on('storm_gather', (ev, c) => { c.fx.ring('ground', ev.x, .1, ev.z, C.SAND, 9, 1.5, .8, .35); c.fx.burst(ev.x, 1, ev.z, 22, { color: SANDS, speed: -5, size: .2, life: .8, grav: 0, spread: 1.4 }); });
  on('giant_form', (ev, c) => { c.fx.ring('ground', ev.x, .1, ev.z, C.GOLD, .6, 6, .7, .5); c.fx.burst(ev.x, .5, ev.z, 26, { color: SANDS, speed: 6, size: .24, life: 1, grav: -.4, up: 3, spread: .8 }); c.shock.v = Math.max(c.shock.v, .35); });
  on('storm_warn', (ev, c) => { c.fx.ring('ground', ev.x, .12, ev.z, 0xff5a2a, ev.radius * .3, ev.radius, .5, .5); });
  on('storm_explosion', (ev, c) => {
    ST.flash = 1; const y = ev.y || 0;
    c.fx.ring('ground', ev.x, y + .12, ev.z, 0xffffff, .5, ev.radius * 1.5, .5, .85); c.fx.ring('ground', ev.x, y + .14, ev.z, C.GOLD2, .4, ev.radius * 1.9, .8, .6); c.fx.ring('sphere', ev.x, y + 2, ev.z, C.GOLD, .6, ev.radius * 1.5, .7, .55);
    c.fx.burst(ev.x, y + 1.4, ev.z, 120, { color: SANDS.concat([0xffffff]), speed: 15, size: .3, life: 1.6, grav: 4, up: 4, spread: .9 }); c.shock.v = Math.max(c.shock.v, 1);
  });
  on('storm_end', (ev, c) => { ST.k = 0; ST.last = -99; c.fx.burst(ev.x, ev.y + 1.6, ev.z, 16, { color: [C.GOLD2, C.SAND3, 0xffffff], speed: 2.5, size: .1, life: 1, grav: -.4, up: 2 }); });
})();
