/* ==== characters/white_llama/kit.js — shared look-and-feel helpers for White Llama (BROWSER) ====
   Palette, cached geometry / materials, the `part` mesh recipe, and the furniture models (a few boxes and cylinders each, all pooled by shape).
   Nothing here reads or changes the simulation. Cartoon dirt only. NO technology props anywhere: furniture (his tables are GLASS), beer cans, bare hands.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, K = LR.whiteKit = {};
  const PI = Math.PI;
  K.ID = 'white_llama';
  K.C = { WHITE: 0xe8e4dc, DIRTY: 0xc9c0ac, STAIN: 0x9a7a4a, BROWN: 0x7a4a1a, WOOD: 0x8a5a2a, WOOD2: 0x6a4018, WOODL: 0xb5833f, CAN: 0xc8c8d0, CANG: 0xd2a22a, FOAM: 0xfff6dc, BEER: 0xe8a317,
    RED: 0xff3a2a, GLOW: 0xffe9b0, GLASS: 0xbfe8f4, GLASSE: 0x86c6da, STEEL: 0x9aa3ad, FLY: 0x222222, DUST: 0xb59a74, SKIN: 0xe9d8c0, JEANS: 0x4a4a52, BOOT: 0x3a2a1a };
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
  K.CONE = () => geo('cone', () => new THREE.ConeGeometry(1, 1, 10));
  K.std = (c, o) => { const k = c + JSON.stringify(o || ''); return MAT[k] || (MAT[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .8 }, o || {}))); };
  K.add = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });
  K.part = function (p) {
    const g = p[0] === 'box' ? K.BOX() : p[0] === 'cyl' ? K.CYL() : p[0] === 'cone' ? K.CONE() : K.SPH();
    const m = new THREE.Mesh(g, p[0] === 'glow' ? K.add(p[1], .6) : K.std(p[1], p[11]));
    m.scale.set(p[2], p[3], p[4]); m.position.set(p[5] || 0, p[6] || 0, p[7] || 0); m.rotation.set(p[8] || 0, p[9] || 0, p[10] || 0); return m;
  };
  K.parts = (list, into) => { const g = into || new THREE.Group(); list.forEach(p => g.add(K.part(p))); return g; };
  const W = K.C.WOOD, W2 = K.C.WOOD2;
  const GL = { transparent: true, opacity: .42, roughness: .04, metalness: .15, depthWrite: false }, ST = { roughness: .3, metalness: .7 };
  const sleg = (x, z, h) => ['cyl', K.C.STEEL, .035, h, .035, x, h / 2, z, 0, 0, 0, ST];          // thin steel legs for the glass tables
  /* furniture: [shape, colour, sx, sy, sz, x, y, z]; origin at the floor; sized in world units */
  const leg = (x, z, h, c) => ['box', c || W2, .07, h, .07, x, h / 2, z];
  K.FURN = {
    chair: [['box', W, .62, .08, .62, 0, .55, 0], ['box', W, .62, .7, .07, 0, .95, -.28], leg(-.26, -.26, .55), leg(.26, -.26, .55), leg(-.26, .26, .55), leg(.26, .26, .55)],
    coffee_table: [['box', K.C.GLASS, 1.5, .05, .9, 0, .5, 0, 0, 0, 0, GL], ['box', K.C.GLASSE, 1.52, .012, .92, 0, .526, 0, 0, 0, 0, GL], sleg(-.65, -.35, .5), sleg(.65, -.35, .5), sleg(-.65, .35, .5), sleg(.65, .35, .5), ['box', K.C.GLASS, 1.3, .03, .7, 0, .22, 0, 0, 0, 0, GL]],     // glass top + shelf, steel legs
    dining_table: [['box', K.C.GLASS, 2.4, .06, 1.3, 0, .95, 0, 0, 0, 0, GL], ['box', K.C.GLASSE, 2.42, .014, 1.32, 0, .985, 0, 0, 0, 0, GL], sleg(-1.05, -.5, .95), sleg(1.05, -.5, .95), sleg(-1.05, .5, .95), sleg(1.05, .5, .95), ['box', K.C.DIRTY, .7, .02, .5, .3, .99, .1]],     // glass top, steel legs (and a dirty smudge)
    bar_stool: [['cyl', W, .3, .07, .3, 0, 1.0, 0], leg(-.15, -.15, 1.0, K.C.CAN), leg(.15, -.15, 1.0, K.C.CAN), leg(-.15, .15, 1.0, K.C.CAN), leg(.15, .15, 1.0, K.C.CAN), ['cyl', K.C.CAN, .22, .02, .22, 0, .45, 0]],
    bench: [['box', W, 1.9, .1, .5, 0, .55, 0], leg(-.8, 0, .55), leg(.8, 0, .55), ['box', W2, 1.8, .06, .06, 0, .3, 0]],
    nightstand: [['box', W, .75, .7, .6, 0, .45, 0], ['box', W2, .65, .04, .02, 0, .55, .31], ['sph', K.C.CAN, .035, .035, .03, 0, .55, .33], leg(-.32, -.25, .1), leg(.32, -.25, .1), leg(-.32, .25, .1), leg(.32, .25, .1)]
  };
  K.C.STINK = 0x8fbf3a; K.C.STINK2 = 0x5a7a1e; K.C.FLASH = 0xffe28a; K.C.GUNM = 0x3a3d44; K.C.GUNW = 0x7a4a22;
  /* a chunky cartoon pump shotgun (no real-world model): a wooden stock + fore-end, two fat grey barrels */
  K.shotgun = function (s) { const g = K.parts([['box', K.C.GUNW, .12, .16, .5, 0, 0, -.35], ['cyl', K.C.GUNM, .05, .9, .05, -.03, .05, .3, PI / 2, 0, 0], ['cyl', K.C.GUNM, .05, .9, .05, .03, .05, .3, PI / 2, 0, 0],
    ['box', K.C.GUNW, .13, .1, .26, 0, -.04, .25], ['box', K.C.GUNM, .1, .12, .2, 0, 0, -.06]]); g.scale.setScalar(s || 1); return g; };
  K.furn = function (kind, big) { const g = K.parts(K.FURN[kind] || K.FURN.chair); if (big) g.scale.setScalar(1.25); return g; };
  K.isGlass = kind => typeof kind === 'string' && kind.indexOf('table') >= 0;                      // every table White Llama smashes is glass
  K.shards = (c, x, y, z, n, o) => c.fx.burst(x, y, z, n, Object.assign({ color: [0xffffff, K.C.GLASS, 0xe6f7ff, K.C.GLASSE], speed: 6.5, up: 3.2, size: .09, life: .75, grav: 10, spread: 1.2 }, o || {}));
  K.debris = (c, kind, x, y, z, n, o) => (K.isGlass(kind) ? K.shards : K.splinters)(c, x, y, z, n, o);
  K.splinters = (c, x, y, z, n, o) => c.fx.burst(x, y, z, n, Object.assign({ color: [W, W2, K.C.WOODL, K.C.DUST], speed: 5, up: 3, size: .13, life: .8, grav: 9, spread: 1.1 }, o || {}));
  K.dust = (c, x, y, z, n, o) => c.fx.burst(x, y, z, n, Object.assign({ color: [K.C.DUST, 0xd8c8a8, 0x8a7a5a], speed: 2, up: .8, size: .22, life: .8, grav: -.2, spread: 1.2 }, o || {}));
  K.isWhite = f => f && f.character === K.ID;
  K.lvlOf = f => (f.p && f.p.lvl) || 0;
  K.isWinner = (m, f) => m.over && m.result && m.result.winnerId === f.id && f.stocks > 0;
  K.ult = { owner: -1, on: false };
})();
