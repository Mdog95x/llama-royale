/* ==== characters/ice_llama/kit.js — shared look-and-feel helpers for Ice Llama (BROWSER) ====
   Palette, cached geometry / materials, the `part` mesh recipe and the props: oversized cartoon syringes, capsules, a pager, a clipboard, a cardboard cutout,
   a surgery table, hospital equipment, a stretcher and a sign. Cartoon props only; nothing graphic. Nothing here reads or changes the simulation.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, K = LR.iceKit = {};
  const PI = Math.PI;
  K.ID = 'ice_llama';
  K.C = { ICE: 0x7fd8ff, ICE2: 0xcff3ff, DEEP: 0x2a8fc4, SCRUB: 0x8fdcf5, COAT: 0xf4f8fb, COAT2: 0xd6e6ee, STETH: 0x2b2f38, GLOVE: 0x6fd0ff, GLASS: 0xdff4ff, STEEL: 0xaab8c2, DARK: 0x24323c,
    RED: 0xff4d5e, BLUE: 0x4da3ff, YELLOW: 0xffd84d, PURPLE: 0xb66bff, ALARM: 0xff3b4a, CARD: 0xc9a46a, CARD2: 0xa8854e, PAPER: 0xfff8e6, SKIN: 0xf3e3d0, WHITE: 0xffffff, GREEN: 0x59d98e };
  K.CAP = { red: 0xff4d5e, blue: 0x4da3ff, yellow: 0xffd84d, purple: 0xb66bff };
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
  /* an oversized cartoon syringe: barrel along local +y, needle at +y end. */
  K.syringe = function (s, col) {
    const g = new THREE.Group();
    K.parts([['cyl', C.GLASS, .09, .5, .09, 0, 0, 0, 0, 0, 0, { transparent: true, opacity: .75 }], ['cyl', col || C.ICE, .075, .3, .075, 0, -.08, 0], ['cyl', C.STEEL, .13, .03, .13, 0, -.5, 0], ['cyl', C.STEEL, .02, .3, .02, 0, -.64, 0],
      ['box', C.STEEL, .26, .03, .08, 0, .5, 0], ['cyl', C.STEEL, .015, .34, .015, 0, .68, 0]], g);
    g.scale.setScalar(s || 1); return g;
  };
  /* a capsule: two halves, the colour on one */
  K.capsule = function (col, s) {
    const g = new THREE.Group();
    g.add(K.part(['cyl', col, .2, .17, .2, 0, .1, 0])); g.add(K.part(['sph', col, .2, .17, .2, 0, .26, 0])); g.add(K.part(['cyl', C.WHITE, .2, .17, .2, 0, -.07, 0])); g.add(K.part(['sph', C.WHITE, .2, .17, .2, 0, -.23, 0]));
    g.scale.setScalar(s || 1); return g;
  };
  /* a cardboard cutout of a llama doctor with a sign; faces +z. A flat, cheerful placeholder. */
  K.cutout = function (sign) {
    const g = new THREE.Group();
    K.parts([['box', C.CARD, .8, 1.6, .06, 0, .95, 0], ['sph', C.CARD, .33, .4, .06, 0, 1.95, 0], ['box', C.COAT, .74, .8, .07, 0, .85, .01], ['box', C.SCRUB, .3, .5, .07, 0, 1.0, .02], ['box', C.CARD2, .3, .06, .3, 0, .03, 0],
      ['box', C.CARD2, .5, .05, .5, 0, .02, -.1], ['sph', 0x222222, .04, .04, .02, -.1, 2.0, .04], ['sph', 0x222222, .04, .04, .02, .1, 2.0, .04]], g);
    const sg = new THREE.Mesh(K.BOX(), K.std(C.PAPER)); sg.scale.set(.9, .3, .03); sg.position.set(0, 1.3, .08); g.add(sg); g.userData.sign = sg;
    if (sign) { const cv = signTex(sign); if (cv) { const t = new THREE.Mesh(K.BOX(), new THREE.MeshBasicMaterial({ map: cv })); t.scale.set(.86, .26, .01); t.position.set(0, 1.3, .1); g.add(t); } }
    return g;
  };
  function signTex(text) {
    try {
      const doc = globalThis.document; if (!doc || !doc.createElement) return null; const cv = doc.createElement('canvas'); cv.width = 256; cv.height = 80; const x = cv.getContext('2d'); if (!x) return null;
      x.fillStyle = '#fff8e6'; x.fillRect(0, 0, 256, 80); x.fillStyle = '#c2384a'; x.font = 'bold 26px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(text).slice(0, 18), 128, 40);
      const t = new THREE.CanvasTexture(cv); return t;
    } catch (e) { return null; }
  }
  K.signTex = signTex;
  /* a surgery table (steel top on a column) with a lamp arm */
  K.table = function () {
    const g = new THREE.Group();
    K.parts([['box', C.STEEL, 2.6, .14, 1.5, 0, .9, 0], ['box', C.WHITE, 2.4, .1, 1.3, 0, 1.0, 0], ['cyl', C.DARK, .14, .45, .14, 0, .45, 0], ['box', C.DARK, 1.2, .08, .8, 0, .05, 0], ['sph', C.SCRUB, .45, .13, .22, .5, 1.12, 0]], g); return g;
  };
  K.lamp = function () {
    const g = new THREE.Group();
    K.parts([['cyl', C.STEEL, .06, 1.6, .06, 0, 1.6, 0], ['cyl', C.STEEL, .6, .06, .06, .3, 3.2, 0, 0, 0, PI / 2], ['cyl', C.ICE2, .42, .1, .42, .6, 3.1, 0], ['glow', C.ICE2, .55, .55, .55, .6, 3.0, 0]], g); return g;
  };
  /* a stretcher / gurney on wheels: faces +z */
  K.stretcher = function () {
    const g = new THREE.Group();
    K.parts([['box', C.STEEL, 1.1, .1, 2.4, 0, .75, 0], ['box', C.COAT, 1.0, .12, 2.2, 0, .86, 0], ['box', C.SCRUB, 1.02, .16, .9, 0, .9, -.5], ['box', C.DARK, .1, .55, .1, .45, .45, .9], ['box', C.DARK, .1, .55, .1, -.45, .45, .9], ['box', C.DARK, .1, .55, .1, .45, .45, -.9], ['box', C.DARK, .1, .55, .1, -.45, .45, -.9],
      ['cyl', C.DARK, .13, .06, .13, .45, .12, .9, 0, 0, PI / 2], ['cyl', C.DARK, .13, .06, .13, -.45, .12, .9, 0, 0, PI / 2], ['cyl', C.DARK, .13, .06, .13, .45, .12, -.9, 0, 0, PI / 2], ['cyl', C.DARK, .13, .06, .13, -.45, .12, -.9, 0, 0, PI / 2]], g); return g;
  };
  /* hospital equipment (cartoon): monitor, iv, bed, scanner, cart, lamp */
  K.equip = function (kind) {
    const g = new THREE.Group();
    switch (kind) {
      case 'monitor': K.parts([['cyl', C.DARK, .06, .9, .06, 0, .9, 0], ['box', C.DARK, 1.0, .7, .12, 0, 1.9, 0], ['box', C.GREEN, .86, .5, .02, 0, 1.9, .07, 0, 0, 0, { emissive: C.GREEN, emissiveIntensity: .6 }], ['box', C.DARK, .6, .06, .5, 0, .05, 0]], g); break;
      case 'iv': K.parts([['cyl', C.STEEL, .035, 1.5, .035, 0, 1.5, 0], ['box', C.GLASS, .3, .5, .12, 0, 2.5, 0, 0, 0, 0, { transparent: true, opacity: .8 }], ['box', C.ICE, .24, .3, .1, 0, 2.4, 0], ['box', C.DARK, .8, .06, .08, 0, .05, 0]], g); break;
      case 'bed': K.parts([['box', C.STEEL, 1.3, .12, 2.5, 0, .8, 0], ['box', C.COAT, 1.2, .16, 2.3, 0, .94, 0], ['box', C.SCRUB, 1.22, .08, 1.2, 0, 1.06, .4], ['box', C.DARK, .12, .8, .12, .55, .4, 1.0], ['box', C.DARK, .12, .8, .12, -.55, .4, -1.0]], g); break;
      case 'scanner': K.parts([['tor', C.COAT, 1.4, 1.4, 1.4, 0, 1.5, 0], ['box', C.COAT2, 1.0, .12, 2.4, 0, .9, 0], ['box', C.DARK, 2.1, .2, 1.6, 0, .05, 0]], g); g.children[0].rotation.y = PI / 2; break;
      case 'cart': K.parts([['box', C.STEEL, 1.1, .08, .8, 0, 1.0, 0], ['box', C.STEEL, 1.1, .08, .8, 0, .55, 0], ['box', C.DARK, .06, 1.0, .06, .5, .55, .35], ['box', C.DARK, .06, 1.0, .06, -.5, .55, .35], ['box', C.RED, .3, .2, .3, .2, 1.14, 0], ['box', C.ICE, .3, .2, .3, -.2, 1.14, 0]], g); break;
      default: K.parts([['cyl', C.STEEL, .06, 1.5, .06, 0, 1.5, 0], ['cyl', C.ICE2, .5, .1, .5, 0, 3.1, 0], ['glow', C.ICE2, .6, .6, .6, 0, 3.0, 0]], g);
    }
    return g;
  };
  /* a ring of alarm light: a beacon that spins */
  K.beacon = function () { const g = new THREE.Group(); K.parts([['cyl', C.DARK, .2, .08, .2, 0, 0, 0], ['sph', C.ALARM, .18, .18, .18, 0, .15, 0, 0, 0, 0, { emissive: C.ALARM, emissiveIntensity: .8 }], ['glow', C.ALARM, .5, .5, .5, 0, .15, 0]], g); return g; };
  K.burstIce = (c, x, y, z, big, o) => c.fx.burst(x, y, z, big ? 30 : 18, Object.assign({ color: [C.ICE, C.ICE2, C.WHITE, C.DEEP], speed: big ? 7 : 5, up: 3, size: big ? .22 : .16, life: .65, grav: 4, spread: 1.1 }, o || {}));
  K.isIce = f => f && f.character === K.ID;
  K.lvlOf = f => (f.p && f.p.lvl) || 0;
  K.isWinner = (m, f) => m.over && m.result && m.result.winnerId === f.id && f.stocks > 0;
})();
