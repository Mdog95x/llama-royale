/* ==== characters/neon_llama/kit.js — shared look-and-feel helpers for Neon Llama (BROWSER) ====
   Palette, cached geometry/materials, the electric guitar, the P.T. Cruiser (12 cosmetic variants), the Croc, the iceberg lettuce wedge and pooled tire marks.
   Cartoon props only. Nothing here reads or changes the simulation. Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, K = LR.neonKit = {};
  const PI = Math.PI;
  K.ID = 'neon_llama';
  K.C = { NEON: 0x39ff14, NEON2: 0xb6ff4a, DEEP: 0x0f5a08, MINT: 0x00ffa0, PINK: 0xff2d95, WHITE: 0xffffff, DARK: 0x14181a, GLASS: 0x223a2a, CHROME: 0xcfd8dc, TIRE: 0x15171a,
    LETTUCE: 0xc8ef8a, LETTUCE2: 0x9bdc5a, LETTUCE3: 0x6cbf3d, CORE: 0xe8f5c0, WOOD: 0x2a1c12, YEL: 0xffe94a, ORANGE: 0xff8a2a, FLAME: 0xff5a1a, SHIRT: 0x1b1f21 };
  K.CROC = [0xff7ac8, 0x4ad0ff, 0xffd24a, 0xa0ff4a, 0xb070ff, 0xff7a4a];
  /* 12 cosmetic variants of the P.T. Cruiser: body colour, trim colour, decoration */
  K.VARIANTS = [
    { body: 0x39ff14, trim: 0x0f5a08, deco: 'stripe' }, { body: 0x00ffa0, trim: 0x064d33, deco: 'flames' }, { body: 0xb6ff4a, trim: 0x3a5a08, deco: 'woodie' }, { body: 0x1f8f3a, trim: 0xc8ff9a, deco: 'racks' },
    { body: 0xff2d95, trim: 0x5a0a32, deco: 'stripe' }, { body: 0x4ad0ff, trim: 0x0a3a5a, deco: 'flames' }, { body: 0xffe94a, trim: 0x5a4a08, deco: 'woodie' }, { body: 0xb070ff, trim: 0x2a0a5a, deco: 'racks' },
    { body: 0xff8a2a, trim: 0x5a2a08, deco: 'stripe' }, { body: 0xf0f4f2, trim: 0x39ff14, deco: 'flames' }, { body: 0x20262a, trim: 0x39ff14, deco: 'woodie' }, { body: 0xff3a3a, trim: 0xfff0a0, deco: 'racks' }];
  K.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  K.lerp = (a, b, k) => a + (b - a) * K.clamp(k, 0, 1);
  K.ease = p => p * p * (3 - 2 * p);
  K.out = p => 1 - (1 - p) * (1 - p);
  K.TAU = PI * 2; K.H = PI / 2; K.PI = PI;
  const GEO = {}, MAT = {};
  const geo = (k, mk) => GEO[k] || (GEO[k] = mk());
  K.SPH = () => geo('sph', () => new THREE.SphereGeometry(1, 12, 9));
  K.CYL = () => geo('cyl', () => new THREE.CylinderGeometry(1, 1, 1, 12));
  K.BOX = () => geo('box', () => new THREE.BoxGeometry(1, 1, 1));
  K.TOR = () => geo('tor', () => new THREE.TorusGeometry(1, .12, 8, 24));
  K.std = (c, o) => { const k = c + JSON.stringify(o || ''); return MAT[k] || (MAT[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .55 }, o || {}))); };
  K.add = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  K.part = function (p) {
    const g = p[0] === 'box' ? K.BOX() : p[0] === 'cyl' ? K.CYL() : p[0] === 'tor' ? K.TOR() : K.SPH();
    const m = new THREE.Mesh(g, p[0] === 'glow' ? K.add(p[1], .6) : K.std(p[1], p[11]));
    m.scale.set(p[2], p[3], p[4]); m.position.set(p[5] || 0, p[6] || 0, p[7] || 0); m.rotation.set(p[8] || 0, p[9] || 0, p[10] || 0); return m;
  };
  K.parts = (list, into) => { const g = into || new THREE.Group(); list.forEach(p => g.add(K.part(p))); return g; };
  const C = K.C, EM = (c, i) => ({ emissive: c, emissiveIntensity: i });

  /* a P.T. Cruiser (faces +z, ~1.8 wide, ~3.8 long): rounded retro wagon. `s` scales it; variant picks one of the 12 looks. Wheels are `userData.wheels`. */
  K.cruiser = function (variant, s) {
    const V = K.VARIANTS[((variant || 0) % K.VARIANTS.length + K.VARIANTS.length) % K.VARIANTS.length], g = new THREE.Group(), body = { roughness: .35, metalness: .25 };
    K.parts([['box', V.body, .9, .36, 1.9, 0, .72, 0, 0, 0, 0, body], ['sph', V.body, .86, .5, 1.5, 0, 1.12, -.1, 0, 0, 0, body], ['sph', V.body, .8, .34, 1.0, 0, .92, 1.25, 0, 0, 0, body],
      ['sph', C.GLASS, .76, .34, 1.1, 0, 1.2, -.05, 0, 0, 0, { roughness: .1, metalness: .4 }], ['box', V.trim, .93, .08, 1.95, 0, .52, 0], ['box', C.CHROME, .5, .14, .08, 0, .66, 1.9, 0, 0, 0, { metalness: .8 }],
      ['box', C.CHROME, .93, .06, .1, 0, .46, 1.92, 0, 0, 0, { metalness: .8 }], ['box', C.CHROME, .93, .06, .1, 0, .46, -1.92, 0, 0, 0, { metalness: .8 }]], g);
    [[-.55, .88, 1.9], [.55, .88, 1.9]].forEach(p => g.add(K.part(['sph', 0xfffbd0, .16, .13, .1, p[0], p[1], p[2], 0, 0, 0, EM(0xffffaa, .9)])));
    [[-.6, .86, -1.92], [.6, .86, -1.92]].forEach(p => g.add(K.part(['sph', 0xff3030, .12, .09, .06, p[0], p[1], p[2], 0, 0, 0, EM(0xff2020, .7)])));
    const wh = []; [[-.92, 1.2], [.92, 1.2], [-.92, -1.2], [.92, -1.2]].forEach(p => { const w = new THREE.Group(); w.position.set(p[0], .4, p[1]); w.add(K.part(['cyl', C.TIRE, .4, .26, .4, 0, 0, 0, 0, 0, PI / 2])); w.add(K.part(['cyl', C.CHROME, .22, .28, .22, 0, 0, 0, 0, 0, PI / 2, { metalness: .8 }])); g.add(w); wh.push(w); });
    g.userData.wheels = wh;
    if (V.deco === 'stripe') { g.add(K.part(['box', V.trim, .1, .02, 3.2, 0, 1.64, -.1])); g.add(K.part(['box', C.WHITE, .04, .02, 3.2, .12, 1.645, -.1])); }
    else if (V.deco === 'flames') { [-1, 1].forEach(sd => { for (let i = 0; i < 4; i++) g.add(K.part(['sph', i % 2 ? C.YEL : C.FLAME, .02, .12 - i * .018, .3 - i * .04, sd * .93, .78 + i * .01, .9 - i * .45, 0, 0, 0, EM(C.FLAME, .6)])); }); }
    else if (V.deco === 'woodie') { [-1, 1].forEach(sd => g.add(K.part(['box', 0x8a5a2a, .02, .22, 1.8, sd * .94, .78, -.2]))); }
    else if (V.deco === 'racks') { g.add(K.part(['box', C.CHROME, .7, .04, 1.2, 0, 1.68, -.15, 0, 0, 0, { metalness: .8 }])); [-1, 1].forEach(sd => { g.add(K.part(['box', C.CHROME, .03, .12, 1.1, sd * .34, 1.62, -.15])); }); }
    /* Neon's customisations (ultimate overhaul): neon underglow, glowing side strips, a big rear spoiler, side exhausts and a hood scoop on every other car */
    const NE = [0x39ff14, 0xff2bd6, 0x22e6ff, 0xffe600][((variant || 0) % 4 + 4) % 4];
    g.add(K.part(['glow', NE, 1.9, .03, 3.9, 0, .12, 0]));                                                        // underglow
    [-1, 1].forEach(sd => { g.add(K.part(['box', NE, .03, .05, 3.0, sd * .95, .58, 0, 0, 0, 0, EM(NE, 1.2)])); g.add(K.part(['cyl', C.CHROME, .08, .5, .08, sd * .6, .3, -2.05, PI / 2, 0, 0, { metalness: .9 }])); });
    g.add(K.part(['box', C.DARK, 1.7, .06, .4, 0, 1.6, -1.75])); [-1, 1].forEach(sd => g.add(K.part(['box', C.DARK, .06, .3, .2, sd * .7, 1.45, -1.75]))); g.add(K.part(['box', NE, 1.7, .02, .02, 0, 1.64, -1.56, 0, 0, 0, EM(NE, 1.2)]));   // rear spoiler with a neon edge
    if ((variant || 0) % 2 === 0) g.add(K.part(['box', C.CHROME, .4, .16, .5, 0, 1.0, 1.25, 0, 0, 0, { metalness: .8 }]));                                                   // hood scoop
    g.scale.setScalar(s || 1); return g;
  };
  K.spinWheels = (g, a) => { const w = g.userData.wheels; if (w) w.forEach(x => { x.children[0].rotation.x = a; x.children[1].rotation.x = a; }); };

  /* the electric guitar used on stage by the effects (the held one is the shared 'pink_guitar' prop) */
  K.guitar = function (s) {
    const g = new THREE.Group();
    K.parts([['sph', C.PINK, .22, .2, .05, -.12, 0, 0, 0, 0, 0, EM(C.PINK, .4)], ['sph', C.PINK, .16, .15, .05, .1, 0, 0, 0, 0, 0, EM(C.PINK, .4)], ['box', C.WOOD, .95, .06, .05, .65, 0, 0], ['box', C.DARK, .18, .09, .04, 1.2, 0, 0]], g);
    g.scale.setScalar(s || 1); return g;
  };
  /* a Croc: a bright clog with a heel strap and holes (the thing he hates) */
  K.croc = function (variant) {
    const g = new THREE.Group(), col = K.CROC[(variant || 0) % K.CROC.length];
    K.parts([['sph', col, .26, .13, .5, 0, 0, .05], ['sph', col, .2, .1, .22, 0, .1, -.16], ['box', col, .38, .05, .08, 0, .13, -.3, .5, 0, 0]], g);
    for (let i = 0; i < 4; i++) g.add(K.part(['cyl', 0x111111, .035, .03, .035, (i % 2 ? .1 : -.1), .13, .12 - i * .08]));
    g.add(K.part(['box', col, .3, .05, .05, 0, .17, -.28])); return g;
  };
  /* an iceberg-lettuce wedge: pale ribbed leaves around a white-green core */
  K.lettuce = function (s) {
    const g = new THREE.Group(), cols = [C.LETTUCE3, C.LETTUCE2, C.LETTUCE, C.CORE];
    cols.forEach((c, i) => { const m = new THREE.Mesh(K.SPH(), K.std(c, { roughness: .8 })); m.scale.set(.3 - i * .04, .22 - i * .03, .26 - i * .035); m.position.set(0, i * .03, 0); m.rotation.set(i * .5, i * 1.3, i * .4); g.add(m); });
    g.add(K.part(['box', C.CORE, .06, .3, .06, 0, 0, 0, 0, 0, .4])); g.scale.setScalar(s || 1); return g;
  };
  /* pooled tire marks (flat dark quads on the floor). K.marksTick(frame) fades and retires them; it is driven by Neon's charFx so it keeps running */
  const MARKS = []; K.MARK_MAX = 90;
  K.mark = function (scene, x, y, z, yaw, frame) {
    let k = MARKS.find(q => !q.on && q.scene === scene);
    if (!k && MARKS.length < K.MARK_MAX) { const m = new THREE.Mesh(K.BOX(), new THREE.MeshBasicMaterial({ color: 0x050607, transparent: true, opacity: 0, depthWrite: false })); m.scale.set(.22, .01, .9); scene.add(m); k = { m, on: false, scene }; MARKS.push(k); }
    if (!k) k = MARKS.reduce((a, b) => (a.t0 < b.t0 ? a : b));
    k.on = true; k.t0 = frame; k.m.visible = true; k.m.position.set(x, y + .04, z); k.m.rotation.y = yaw; k.m.material.opacity = .45;
  };
  K.marksTick = function (frame) { for (const k of MARKS) if (k.on) { const a = (frame - k.t0) / 200; if (a >= 1) { k.on = false; k.m.visible = false; } else k.m.material.opacity = .45 * (1 - a); } };
  K.marksClear = function (scene) { for (let i = MARKS.length - 1; i >= 0; i--) if (MARKS[i].scene === scene) { scene.remove(MARKS[i].m); MARKS.splice(i, 1); } };
  K.lvlOf = f => (f.p && f.p.lvl) || 0;
  K.isWinner = (m, f) => m.over && m.result && m.result.winnerId === f.id && f.stocks > 0;
  K.isNeon = f => f && f.character === K.ID;
})();
