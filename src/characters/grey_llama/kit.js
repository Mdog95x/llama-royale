/* ==== characters/grey_llama/kit.js — shared look-and-feel helpers for Grey Llama (BROWSER) ====
   Palette, cached geometry / materials, the `part` mesh recipe and the props: a firefighter's axe, a hose nozzle, a milk jug, a helmet, a cartoon fire truck and the
   cosmetic chewing NPCs. Cartoon props only; nothing graphic. Nothing here reads or changes the simulation.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, K = LR.greyKit = {};
  const PI = Math.PI;
  K.ID = 'grey_llama';
  K.C = { GREY: 0x9aa3ab, GREY2: 0xdfe4e8, DEEP: 0x4d555c, CHAR: 0x2b3036, PANTS: 0x23272c, STRIPE: 0xe8ecef, STRIPE2: 0xf2d13a, SUSP: 0x14171a, HELMET: 0x3a4047, SKIN: 0x8a9298, SKIN2: 0x6d757c,
    RAGE: 0xff3a3a, SILVER: 0xc9d2da, STEEL: 0xaab8c2, DARK: 0x1d2024, WOOD: 0x9a6a3a, RED: 0xd8332f, MILK: 0xfdfdff, GLASS: 0xdff4ff, WHITE: 0xffffff, SOCK: 0xeeeeee, SOCK2: 0xcfcfcf,
    CHIP: 0xf0c040, POP: 0xfff2c8, APPLE: 0xd83a3a, CEREAL: 0xe8a840, CRACK: 0xf0b050, CARROT: 0xf08a28, GUM: 0xff8ac0, CLOTH: 0xe05050, CLOTH2: 0x5090e0, CLOTH3: 0x60b860, TRUCK: 0xd8201c, ARC: 0x6a7380 };
  K.FOOD = { chips: 0xf0c040, gum: 0xff8ac0, popcorn: 0xfff2c8, apple: 0xd83a3a, cereal: 0xe8a840, crackers: 0xe0b878, carrot: 0xf08a28 };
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
  /* the firefighter's axe: a long handle, a red head and a pick, held in the right hand (local +y = up) */
  K.axe = function (s) {
    const g = new THREE.Group();
    K.parts([['cyl', C.WOOD, .035, .62, .035, 0, .0, 0], ['box', C.RED, .3, .22, .06, 0, .56, 0], ['box', C.STEEL, .42, .1, .05, 0, .68, 0], ['box', C.STEEL, .08, .24, .05, 0, .8, 0], ['box', C.STRIPE, .045, .1, .04, 0, -.2, 0]], g);
    g.scale.setScalar(s || 1); return g;
  };
  /* a hose nozzle (brass) with a short length of canvas hose */
  K.hose = function (s) {
    const g = new THREE.Group();
    K.parts([['cyl', C.STRIPE2, .07, .22, .07, 0, 0, 0, PI / 2, 0, 0], ['cyl', C.STEEL, .1, .06, .1, 0, 0, .14, PI / 2, 0, 0], ['cyl', C.STRIPE, .06, .4, .06, 0, -.08, -.32, PI / 2 - .3, 0, 0]], g);
    g.scale.setScalar(s || 1); return g;
  };
  /* the milk jug: a big white jug with a blue cap and a "MILK" band; the jug shows how full it is through `K.jugFill` */
  K.jug = function (s) {
    const g = new THREE.Group();
    K.parts([['cyl', C.MILK, .15, .2, .15, 0, 0, 0], ['cyl', C.MILK, .08, .06, .08, 0, .22, 0], ['cyl', 0x4d8ff0, .07, .03, .07, 0, .29, 0], ['box', 0x4d8ff0, .3, .08, .02, 0, .02, .15], ['tor', C.MILK, .07, .07, .07, .17, .1, 0, 0, PI / 2, 0]], g);
    g.scale.setScalar(s || 1); return g;
  };
  K.helmet = function () {
    const g = new THREE.Group();
    K.parts([['sph', C.HELMET, .24, .17, .24, 0, .05, 0], ['cyl', C.HELMET, .3, .02, .3, 0, -.02, 0], ['box', C.STRIPE2, .09, .06, .02, 0, .1, .22], ['box', C.STRIPE, .26, .015, .02, 0, .02, .235]], g);
    return g;
  };
  /* a cartoon fire truck (faces +z): red cab and body, white stripe, a ladder and flashing lights. Used as a falling projectile */
  K.truck = function () {
    const g = new THREE.Group();
    K.parts([['box', C.TRUCK, 1.4, .8, 3.0, 0, .9, 0], ['box', C.TRUCK, 1.3, .7, 1.0, 0, 1.55, .95], ['box', C.GLASS, 1.1, .4, .02, 0, 1.6, 1.46], ['box', C.WHITE, 1.42, .1, 3.0, 0, .9, 0], ['box', C.STEEL, .26, .1, 2.4, 0, 1.45, -.4],
      ['box', C.STEEL, 1.0, .06, .06, 0, 1.52, -.4], ['sph', C.DARK, .3, .3, .3, .75, .4, 1.0], ['sph', C.DARK, .3, .3, .3, -.75, .4, 1.0], ['sph', C.DARK, .3, .3, .3, .75, .4, -1.0], ['sph', C.DARK, .3, .3, .3, -.75, .4, -1.0],
      ['sph', 0xff5050, .12, .12, .12, .4, 2.0, 1.0, 0, 0, 0, { emissive: 0xff2020, emissiveIntensity: .8 }], ['sph', 0x5080ff, .12, .12, .12, -.4, 2.0, 1.0, 0, 0, 0, { emissive: 0x2050ff, emissiveIntensity: .8 }]], g);
    return g;
  };
  /* a cosmetic chewing NPC: a round-headed person in a bright shirt with a jaw that chews and a snack in hand. `K.npcChew` animates the jaw. */
  K.npc = function (i, food) {
    const g = new THREE.Group(), shirt = [C.CLOTH, C.CLOTH2, C.CLOTH3, 0xe0c040, 0xb060d0, 0x50c0c0][i % 6], skin = [0xf0d0b0, 0xd8a878, 0xb88058, 0xf4d8c0][i % 4];
    K.parts([['cyl', shirt, .3, .42, .22, 0, .72, 0], ['cyl', 0x3a4a6a, .26, .34, .2, 0, .3, 0], ['sph', skin, .24, .26, .24, 0, 1.28, 0], ['sph', 0x2a2a2a, .035, .035, .02, -.09, 1.34, .22], ['sph', 0x2a2a2a, .035, .035, .02, .09, 1.34, .22],
      ['box', 0x8a2a2a, .12, .05, .03, 0, 1.2, .22], ['cyl', shirt, .08, .3, .08, -.36, .74, 0, 0, 0, .2], ['cyl', shirt, .08, .3, .08, .36, .74, 0, 0, 0, -.2]], g);
    g.userData.jaw = g.children[5];
    const fc = K.FOOD[food] || C.CHIP, snack = K.part(['box', fc, .12, .16, .05, .2, 1.0, .26, 0, 0, .3]); g.add(snack); g.userData.snack = snack;
    return g;
  };
  K.npcChew = (g, t, k) => { const j = g.userData.jaw; if (j) { j.scale.y = .03 + Math.abs(Math.sin(t * .6)) * .06 * k; j.position.y = 1.2 - Math.abs(Math.sin(t * .6)) * .02 * k; } if (g.userData.snack) g.userData.snack.position.y = 1.0 + Math.sin(t * .6) * .03 * k; };
  K.lvlOf = f => (f.p && f.p.lvl) || 0;
  K.isWinner = (m, f) => m.over && m.result && m.result.winnerId === f.id && f.stocks > 0;
  K.isGrey = f => f && f.character === K.ID;
})();
