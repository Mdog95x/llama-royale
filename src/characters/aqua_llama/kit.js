/* ==== characters/aqua_llama/kit.js — shared look-and-feel helpers for Aqua Llama (BROWSER) ====
   Palette, cached geometry / materials, the `part` mesh recipe, and the props: a cartoon dynamite bundle, a tire, an oversized aqua stunt car, a tire stack.
   Nothing here reads or changes the simulation. Cartoon props only (no realistic explosives, no brand logos): the shirt logo is a made-up "AQUA TIRE" badge.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, K = LR.aquaKit = {};
  const PI = Math.PI;
  K.ID = 'aqua_llama';
  K.C = { AQUA: 0x2fd6d0, AQUA2: 0x8afff2, DEEP: 0x0f8f94, NAVY: 0x16303a, PANTS: 0x2a2f38, BOOT: 0x3a2a1a, GREASE: 0x1c1c20, RUBBER: 0x1b1b1e, RIM: 0xc8d4d8, RED: 0xe0312a, REDL: 0xff6a4a,
    FUSE: 0x8a6a3a, SPARK: 0xffd24a, SMOKE: 0xb9d6d4, BEER: 0xe8a317, FOAM: 0xfff6dc, GREEN: 0x9acb5a, SKIN: 0xe9d8c0, WHITE: 0xffffff, ORANGE: 0xff8a1f };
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
  K.TOR = () => geo('tor', () => new THREE.TorusGeometry(1, .36, 8, 16));
  K.std = (c, o) => { const k = c + JSON.stringify(o || ''); return MAT[k] || (MAT[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .7 }, o || {}))); };
  K.add = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });
  K.part = function (p) {
    const g = p[0] === 'box' ? K.BOX() : p[0] === 'cyl' ? K.CYL() : p[0] === 'tor' ? K.TOR() : K.SPH();
    const m = new THREE.Mesh(g, p[0] === 'glow' ? K.add(p[1], .6) : K.std(p[1], p[11]));
    m.scale.set(p[2], p[3], p[4]); m.position.set(p[5] || 0, p[6] || 0, p[7] || 0); m.rotation.set(p[8] || 0, p[9] || 0, p[10] || 0); return m;
  };
  K.parts = (list, into) => { const g = into || new THREE.Group(); list.forEach(p => g.add(K.part(p))); return g; };
  const C = K.C;
  /* a stick-of-dynamite bundle (cartoon): three red sticks, a band, a fuse and a spark. Origin at its centre. */
  K.dynamite = function (big) {
    const g = new THREE.Group(), s = [[-.09, 0], [.09, 0], [0, .15]];
    s.forEach(o => g.add(K.part(['cyl', C.RED, .075, .42, .075, o[0], o[1], 0])));
    g.add(K.part(['cyl', 0xf2e8d0, .2, .06, .2, 0, .02, 0, 0, 0, PI / 2 * 0])); g.add(K.part(['cyl', C.FUSE, .018, .22, .018, 0, .33, 0]));
    const spark = new THREE.Mesh(K.SPH(), K.add(C.SPARK, .95)); spark.scale.setScalar(.07); spark.position.set(0, .46, 0); g.add(spark); g.userData.spark = spark;
    if (big) g.scale.setScalar(1.3);
    return g;
  };
  /* a tire: a black torus with a bright aqua hub, axle along local x */
  K.tire = function (emp) {
    const g = new THREE.Group(), spin = new THREE.Group();
    const t = new THREE.Mesh(K.TOR(), K.std(C.RUBBER, { roughness: .9 })); t.scale.set(.62, .62, .62); t.rotation.y = PI / 2; spin.add(t);
    const hub = new THREE.Mesh(K.CYL(), K.std(emp ? C.AQUA2 : C.AQUA, { roughness: .4, emissive: emp ? C.AQUA : 0x000000 })); hub.scale.set(.3, .1, .3); hub.rotation.z = PI / 2; spin.add(hub);
    g.add(spin); g.userData.spin = spin; return g;
  };
  /* the oversized aqua stunt car (a chunky arcade hot rod). Faces +z; origin at the ground. */
  K.car = function () {
    const g = new THREE.Group();
    K.parts([['box', C.AQUA, 1.5, .5, 3.2, 0, .62, 0], ['box', C.AQUA2, 1.1, .08, 3.0, 0, .9, 0], ['box', C.DEEP, 1.3, .42, 1.2, 0, 1.0, -.2, 0, 0, 0], ['box', 0x1a2a30, 1.2, .34, .08, 0, 1.02, .42],
      ['box', C.WHITE, .22, .06, 3.0, .38, .9, 0], ['box', C.WHITE, .22, .06, 3.0, -.38, .9, 0], ['box', C.RIM, 1.5, .12, .1, 0, .42, 1.62], ['box', C.RIM, 1.5, .12, .1, 0, .42, -1.62],
      ['sph', C.SPARK, .13, .13, .06, .5, .66, 1.62], ['sph', C.SPARK, .13, .13, .06, -.5, .66, 1.62], ['sph', C.REDL, .12, .1, .05, .5, .66, -1.62], ['sph', C.REDL, .12, .1, .05, -.5, .66, -1.62]], g);
    g.userData.wheels = [[.85, 1.05], [-.85, 1.05], [.85, -1.05], [-.85, -1.05]].map(p => { const w = K.tire(false); w.scale.setScalar(.95); w.position.set(p[0], .42, p[1]); g.add(w); return w; });
    return g;
  };
  K.tireStack = function (n) { const g = new THREE.Group(); for (let i = 0; i < (n || 3); i++) { const t = new THREE.Mesh(K.TOR(), K.std(C.RUBBER, { roughness: .9 })); t.scale.set(.62, .62, .62 + 0); t.rotation.x = PI / 2; t.position.y = .16 + i * .3; g.add(t); } return g; };
  K.burstBoom = (c, x, y, z, big, o) => { c.fx.burst(x, y, z, big ? 34 : 24, Object.assign({ color: [C.AQUA, C.AQUA2, C.WHITE, C.ORANGE], speed: big ? 8 : 6, up: 3.5, size: big ? .24 : .18, life: .7, grav: 5, spread: 1.1 }, o || {})); };
  K.isAqua = f => f && f.character === K.ID;
  K.lvlOf = f => (f.p && f.p.lvl) || 0;
  K.isWinner = (m, f) => m.over && m.result && m.result.winnerId === f.id && f.stocks > 0;
})();
