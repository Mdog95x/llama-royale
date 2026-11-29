/* ==== characters/blank_llama/kit.js — shared look-and-feel helpers for Clear Llama (BROWSER) ====
   Palette, cached geometry/materials, canvas text sprites (spreadsheet cells, formulas, damage numbers, messages), and original cartoon props:
   laptop, calculator, oversized fantasy sword, green beer bottle (branding is a settings flag), RPG item set, teleport tablet, and the bathroom set
   (floating shelf, mirror, vanity + sink, toilet, towels, accessories). Nothing here reads or changes the simulation.
   NO RuneScape assets: every item is an original, generic fantasy-RPG prop. Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, K = LR.blankKit = {};
  const PI = Math.PI;
  K.ID = 'blank_llama';
  K.C = { GREEN: 0x3fd16a, GREEN2: 0x9ee0ae, DEEP: 0x12301a, PAPER: 0xf4f7f2, GRID: 0x9fb3a4, RED: 0xe0313a, ORANGE: 0xff8a2a, YEL: 0xffe14a, BLUE: 0x4a90d9, GREY: 0xc7ccd1, DGREY: 0x454b52,
    SHIRT: 0x5b6b7a, PANTS: 0x3b3f46, STEEL: 0xcfd8dc, GOLD: 0xf2c230, WOOD: 0x9a6a3a, WOOD2: 0x6b4423, BOTTLE: 0x1f9d3a, GLASS: 0x9fe8b0, WHITE: 0xffffff, TILE: 0xdde7ea, TILE2: 0xb9c9cf, PORC: 0xf3f6f8, RUNE: 0x7ad6ff, POTION: 0xc03aff, WATER: 0x6ac8ff };
  K.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  K.lerp = (a, b, k) => a + (b - a) * K.clamp(k, 0, 1);
  K.ease = p => p * p * (3 - 2 * p);
  K.out = p => 1 - (1 - p) * (1 - p);
  K.TAU = PI * 2; K.H = PI / 2; K.PI = PI;
  const GEO = {}, MAT = {}, C = K.C;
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
  const EM = (c, i) => ({ emissive: c, emissiveIntensity: i });

  /* ---------- the beverage: the REAL brand name is only in text; the look is a generic green bottle (configurable) ---------- */
  K.fictionalBeer = () => !!(LR.settings && LR.settings.fictionalBeer);
  K.beer = () => { const b = LR.characters.get(K.ID).beverage; return K.fictionalBeer() ? b.fictional.name : b.name; };
  K.beerText = s => String(s || '').replace(/\{beer\}/g, K.beer());

  /* ---------- text sprites (cached by text+colour); canvas may be unavailable in tests -> a blank sprite ---------- */
  const TEX = {};
  K.textTex = function (text, col, bg) {
    const key = text + '|' + col + '|' + (bg || ''); if (TEX[key]) return TEX[key];
    let t = null;
    try {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
      if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 256, 64); g.strokeStyle = '#7d9a86'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 253, 61); }
      g.font = 'bold 30px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 5; g.strokeStyle = bg ? 'rgba(255,255,255,.0)' : 'rgba(0,0,0,.75)'; if (!bg) g.strokeText(text, 128, 34);
      g.fillStyle = col || '#12301a'; g.fillText(text, 128, 34); t = new THREE.CanvasTexture(cv);
    } catch (e) { t = null; }
    return (TEX[key] = t);
  };
  K.textSprite = function (text, col, w, bg) {
    const m = new THREE.SpriteMaterial({ map: K.textTex(text, col, bg), transparent: true, depthWrite: false, depthTest: false });
    const s = new THREE.Sprite(m); s.scale.set(w || 1.6, (w || 1.6) / 4, 1); s.renderOrder = 20; return s;
  };

  /* ---------- held props (all face +z, small; the rig places them) ---------- */
  K.laptop = function (open) {                                                                       // open: 0 closed .. 1 fully open
    const g = new THREE.Group(), base = K.part(['box', C.GREY, .5, .035, .36, 0, 0, 0, 0, 0, 0, { metalness: .4, roughness: .35 }]);
    const lid = new THREE.Group(); lid.position.set(0, .02, -.18); const panel = K.part(['box', C.DGREY, .5, .34, .03, 0, .17, 0]), scr = K.part(['box', C.PAPER, .44, .28, .01, 0, .17, .02, 0, 0, 0, EM(C.GREEN2, .25)]);
    lid.add(panel); lid.add(scr); lid.rotation.x = -K.lerp(.2, 1.9, open == null ? 1 : open); g.add(base); g.add(lid); g.userData.lid = lid; g.userData.screen = scr;
    for (let i = 0; i < 4; i++) g.add(K.part(['box', C.GRID, .46, .004, .018, 0, .022, .04 + i * .05]));
    return g;
  };
  K.calculator = function (s) {
    const g = new THREE.Group();
    K.parts([['box', C.DGREY, .5, .72, .16, 0, 0, 0], ['box', C.GREEN2, .4, .18, .02, 0, .22, .09, 0, 0, 0, EM(C.GREEN, .3)]], g);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) g.add(K.part(['box', (r === 0 && c === 2) ? C.ORANGE : C.GREY, .1, .08, .02, -.13 + c * .13, -.02 - r * .11, .09]));
    g.scale.setScalar(s || 1); return g;
  };
  K.scimitar = function (s) {                                                                        // a light curved one-handed blade (original design): three angled segments, a rune-blue edge, a simple guard
    const g = new THREE.Group(), M = { metalness: .8, roughness: .25 };
    K.parts([['box', C.STEEL, .1, .5, .025, 0, .35, 0, 0, 0, 0, M], ['box', C.STEEL, .1, .42, .025, .05, .78, 0, 0, 0, -.22, M], ['box', C.STEEL, .085, .32, .025, .14, 1.12, 0, 0, 0, -.5, M],
      ['box', C.WHITE, .014, 1.1, .03, -.04, .7, 0, 0, 0, -.12, EM(C.RUNE, .7)], ['box', C.GOLD, .3, .05, .06, 0, .08, 0, 0, 0, 0, { metalness: .6 }], ['cyl', C.WOOD2, .04, .26, .04, 0, -.08, 0]], g);
    g.scale.setScalar(s || 1); return g;
  };
  K.bottle = function (empty, s) {                                                                   // a generic green longneck (no label art in the texture; the name is only ever text)
    const g = new THREE.Group(); const glass = { roughness: .15, metalness: .1, transparent: true, opacity: .9 };
    K.parts([['cyl', C.BOTTLE, .09, .24, .09, 0, 0, 0, 0, 0, 0, glass], ['cyl', C.BOTTLE, .045, .16, .045, 0, .2, 0, 0, 0, 0, glass], ['cyl', C.GOLD, .05, .02, .05, 0, .29, 0], ['box', C.PAPER, .095, .09, .095, 0, .0, 0, 0, 0, 0], ['sph', C.RED, .035, .035, .005, 0, .0, .1]], g);
    if (!empty) g.add(K.part(['cyl', 0xd89a1a, .075, .2, .075, 0, -.02, 0, 0, 0, 0, { transparent: true, opacity: .85 }])); g.scale.setScalar(s || 1); return g;
  };
  K.tablet = function () {
    const g = new THREE.Group(); K.parts([['box', 0x59606a, .34, .46, .05, 0, 0, 0, 0, 0, 0, { roughness: .8 }], ['box', C.RUNE, .26, .38, .02, 0, 0, .03, 0, 0, 0, EM(C.RUNE, .9)]], g);
    for (let i = 0; i < 4; i++) g.add(K.part(['box', C.WHITE, .1 + (i % 2) * .06, .02, .02, (i % 2 ? .03 : -.03), .12 - i * .08, .045, 0, 0, 0, EM(C.WHITE, .9)])); return g;
  };
  /* ---------- the spreadsheet (Spreadsheet Toss), the crystalline golem (RuneScape Summon) ---------- */
  K.sheet = function () {                                                                           // a sheet of paper printed with a little green grid
    const g = new THREE.Group(); K.parts([['box', C.PAPER, .62, .02, .8, 0, 0, 0, 0, 0, 0, { roughness: .9 }], ['box', C.GREEN, .62, .025, .1, 0, 0, -.35, 0, 0, 0, EM(C.GREEN, .3)]], g);
    for (let i = 0; i < 3; i++) g.add(K.part(['box', C.GRID, .012, .026, .66, -.2 + i * .2, 0, .05]));
    for (let i = 0; i < 5; i++) g.add(K.part(['box', C.GRID, .58, .026, .012, 0, 0, -.22 + i * .13]));
    return g;
  };
  K.golem = function () {                                                                           // an original crystalline golem: chunky faceted crystal limbs around a glowing rune core
    const g = new THREE.Group(), CR = { metalness: .2, roughness: .15, transparent: true, opacity: .92, emissive: C.RUNE, emissiveIntensity: .35 }, oct = () => geo('oct', () => new THREE.OctahedronGeometry(1, 0));
    const P = (s, x, y, z, rx, ry, rz, col) => { const m = new THREE.Mesh(oct(), K.std(col || 0x9fe6ff, CR)); m.scale.set(s[0], s[1], s[2]); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); return m; };
    const body = new THREE.Group(); g.add(body);
    body.add(P([.75, 1.0, .55], 0, 1.7, 0)); body.add(P([.42, .42, .42], 0, 2.85, .05, 0, .6, 0, 0xc8f4ff));                  // torso, head
    body.add(new THREE.Mesh(K.SPH(), K.add(C.RUNE, .85))); body.children[2].scale.setScalar(.22); body.children[2].position.set(0, 1.85, .45);
    [-1, 1].forEach(s => body.add(P([.18, .1, .05], s * .16, 2.9, .38, 0, 0, 0, 0xffffff)));                                   // glowing eyes
    const armL = new THREE.Group(), armR = new THREE.Group(); armL.position.set(-.95, 2.3, 0); armR.position.set(.95, 2.3, 0);
    [armL, armR].forEach(a => { a.add(P([.3, .62, .3], 0, -.55, 0)); a.add(P([.42, .42, .42], 0, -1.25, .05, .4, .4, 0, 0xc8f4ff)); body.add(a); });
    [-1, 1].forEach(s => { body.add(P([.3, .55, .3], s * .38, .55, 0)); body.add(P([.28, .2, .2], s * .52, 2.35, -.25, 0, 0, s * .6, 0x7ad6ff)); });  // legs, shoulder shards
    g.userData.armL = armL; g.userData.armR = armR; g.userData.body = body; return g;
  };
  K.tub = function () {                                                                             // a big claw-foot bathtub
    const g = new THREE.Group(); K.parts([['box', C.PORC, 2.4, .7, 1.1, 0, .55, 0], ['box', 0xbfe6f5, 2.1, .05, .85, 0, .88, 0, 0, 0, 0, { metalness: .3, roughness: .1 }], ['cyl', C.STEEL, .05, .5, .05, -1.0, 1.1, -.4, 0, 0, 0, { metalness: .8 }]], g);
    [[-1.05, -.45], [-1.05, .45], [1.05, -.45], [1.05, .45]].forEach(q => g.add(K.part(['sph', C.GOLD, .1, .14, .1, q[0], .12, q[1]]))); return g;
  };

  /* ---------- the temporary bathroom (all original, cartoon) ---------- */
  K.shelf = function (crooked) {
    const g = new THREE.Group();
    K.parts([['box', C.WOOD, 1.3, .08, .34, 0, 0, 0], ['box', C.WOOD2, 1.3, .03, .36, 0, -.055, 0], ['box', C.STEEL, .06, .16, .05, -.5, -.1, -.1], ['box', C.STEEL, .06, .16, .05, .5, -.1, -.1]], g);
    [-.5, .5].forEach(x => g.add(K.part(['cyl', C.STEEL, .018, .02, .018, x, -.04, .11])));
    if (crooked) g.rotation.z = .045; return g;
  };
  K.mirror = function () { const g = new THREE.Group(); K.parts([['box', C.GOLD, 1.0, 1.3, .06, 0, 0, 0], ['box', 0xcfe9f2, .88, 1.18, .05, 0, 0, .02, 0, 0, 0, { metalness: .9, roughness: .05 }]], g); return g; };
  K.vanity = function (s) {
    const g = new THREE.Group();
    K.parts([['box', C.WOOD, 1.7, 1.0, .75, 0, .5, 0], ['box', C.PORC, 1.8, .1, .85, 0, 1.05, 0], ['sph', C.PORC, .4, .12, .3, 0, 1.12, 0], ['cyl', C.STEEL, .035, .22, .035, 0, 1.25, -.25, 0, 0, 0, { metalness: .8 }], ['box', C.GOLD, .12, .04, .03, -.4, .72, .39], ['box', C.GOLD, .12, .04, .03, .4, .72, .39]], g);
    g.scale.setScalar(s || 1); return g;
  };
  K.toilet = function () {
    const g = new THREE.Group(); K.parts([['cyl', C.PORC, .36, .3, .36, 0, .3, .1], ['box', C.PORC, .62, .55, .22, 0, .75, -.3], ['cyl', C.PORC, .36, .06, .36, 0, .5, .1], ['box', C.STEEL, .1, .04, .06, .0, 1.06, -.3]], g); return g;
  };
  K.towel = function (col) { const g = new THREE.Group(); K.parts([['box', C.STEEL, .6, .03, .03, 0, 0, 0], ['box', col || C.BLUE, .5, .6, .04, 0, -.32, .03]], g); return g; };
  K.accessory = function (kind) {                                                                  // the Bathroom Barrage / ambient set: cosmetic variety, one behaviour
    const g = new THREE.Group();
    switch (kind) {
      case 'toilet_paper': K.parts([['cyl', C.WHITE, .17, .13, .17, 0, 0, 0], ['cyl', 0xb8a58a, .06, .14, .06, 0, 0, 0]], g); break;
      case 'shampoo': K.parts([['cyl', C.BLUE, .1, .3, .1, 0, 0, 0], ['cyl', C.WHITE, .05, .06, .05, 0, .18, 0]], g); break;
      case 'soap': K.parts([['cyl', C.GREEN2, .1, .32, .1, 0, 0, 0], ['cyl', C.STEEL, .03, .1, .03, 0, .2, 0], ['box', C.STEEL, .12, .03, .03, .05, .26, 0]], g); break;
      case 'basket': K.parts([['box', C.WOOD, .34, .2, .26, 0, 0, 0], ['box', C.WOOD2, .3, .02, .22, 0, .1, 0]], g); break;
      case 'towel': K.parts([['box', C.BLUE, .34, .08, .24, 0, 0, 0], ['box', C.WHITE, .3, .08, .22, 0, .08, 0]], g); break;
      default: K.parts([['cyl', C.PORC, .1, .14, .1, 0, 0, 0], ['cyl', C.RED, .014, .22, .014, -.03, .15, 0, 0, 0, .2], ['cyl', C.BLUE, .014, .22, .014, .03, .15, 0, 0, 0, -.2]], g); break;   // toothbrush holder
    }
    return g;
  };
  K.ACC = ['toilet_paper', 'shampoo', 'soap', 'basket', 'towel', 'brush_holder'];
  K.lvlOf = f => (f.p && f.p.lvl) || 0;
  K.isWinner = (m, f) => m.over && m.result && m.result.winnerId === f.id && f.stocks > 0;
})();
