/* ==== characters/fall_llama/kit.js — shared look-and-feel helpers for Fall Llama (BROWSER) ====
   Palette, cached geometry/materials, canvas text sprites and ORIGINAL cartoon props: clipboard, megaphone, handheld monitor, pointer, surveillance camera,
   rule signs, podium, banners (a llama silhouette ringed by autumn leaves and cameras), cabin-committee marchers, guards and the parade float.
   Entirely fictional: NO real-world uniforms, insignia, flags, salutes or slogans. Nothing here reads or changes the simulation.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, K = LR.fallKit = {};
  const PI = Math.PI;
  K.ID = 'fall_llama';
  K.C = { ORANGE: 0xd9742b, ORANGE2: 0xf29a4a, BROWN: 0x4a2c17, BROWN2: 0x6b4423, BURG: 0x7a1f2e, BURG2: 0xa83245, GOLD: 0xf2c230, PAPER: 0xf6efe0, RED: 0xe0313a, WHITE: 0xffffff, GREY: 0x9aa0a6, DGREY: 0x30343a, SCREEN: 0x6fe0a0, LEAF1: 0xd9742b, LEAF2: 0xb8321f, LEAF3: 0xe8b23a, LEAF4: 0x8a4b1f, WOOD: 0x8a5a2e, BLACK: 0x15161a };
  K.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  K.lerp = (a, b, k) => a + (b - a) * K.clamp(k, 0, 1);
  K.ease = p => p * p * (3 - 2 * p);
  K.out = p => 1 - (1 - p) * (1 - p);
  K.TAU = PI * 2; K.H = PI / 2; K.PI = PI;
  K.LEAVES = [K.C.LEAF1, K.C.LEAF2, K.C.LEAF3, K.C.LEAF4];
  const GEO = {}, MAT = {}, C = K.C;
  const geo = (k, mk) => GEO[k] || (GEO[k] = mk());
  K.SPH = () => geo('sph', () => new THREE.SphereGeometry(1, 12, 9));
  K.CYL = () => geo('cyl', () => new THREE.CylinderGeometry(1, 1, 1, 12));
  K.BOX = () => geo('box', () => new THREE.BoxGeometry(1, 1, 1));
  K.TOR = () => geo('tor', () => new THREE.TorusGeometry(1, .12, 8, 24));
  K.CONE = () => geo('cone', () => new THREE.ConeGeometry(1, 1, 12));
  K.std = (c, o) => { const k = c + JSON.stringify(o || ''); return MAT[k] || (MAT[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .6 }, o || {}))); };
  K.add = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  K.part = function (p) {
    const g = p[0] === 'box' ? K.BOX() : p[0] === 'cyl' ? K.CYL() : p[0] === 'tor' ? K.TOR() : p[0] === 'cone' ? K.CONE() : K.SPH();
    const m = new THREE.Mesh(g, p[0] === 'glow' ? K.add(p[1], .6) : K.std(p[1], p[11]));
    m.scale.set(p[2], p[3], p[4]); m.position.set(p[5] || 0, p[6] || 0, p[7] || 0); m.rotation.set(p[8] || 0, p[9] || 0, p[10] || 0); return m;
  };
  K.parts = (list, into) => { const g = into || new THREE.Group(); list.forEach(p => g.add(K.part(p))); return g; };
  const EM = (c, i) => ({ emissive: c, emissiveIntensity: i });
  K.EM = EM;

  /* ---------- text sprites (cached by text+colour); canvas may be unavailable in tests -> a blank sprite ---------- */
  const TEX = {};
  K.textTex = function (text, col, bg) {
    const key = text + '|' + col + '|' + (bg || ''); if (key in TEX) return TEX[key];
    let t = null;
    try {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d');
      if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#4a2c17'; g.lineWidth = 8; g.strokeRect(4, 4, 504, 120); }
      let size = 52; g.font = 'bold ' + size + 'px sans-serif'; while (g.measureText(text).width > 480 && size > 16) { size -= 4; g.font = 'bold ' + size + 'px sans-serif'; }
      g.textAlign = 'center'; g.textBaseline = 'middle'; if (!bg) { g.lineWidth = 9; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(text, 256, 66); }
      g.fillStyle = col || '#4a2c17'; g.fillText(text, 256, 66); t = new THREE.CanvasTexture(cv);
    } catch (e) { t = null; }
    return (TEX[key] = t);
  };
  K.textSprite = function (text, col, w, bg) {
    const m = new THREE.SpriteMaterial({ map: K.textTex(text, col, bg), transparent: true, depthWrite: false, depthTest: false });
    const s = new THREE.Sprite(m); s.scale.set(w || 1.6, (w || 1.6) / 4, 1); s.renderOrder = 20; return s;
  };
  K.textBoard = function (text, col, bg, w) {                                                       // a text plane for signs (depth tested)
    const mat = new THREE.MeshBasicMaterial({ map: K.textTex(text, col, bg), transparent: true, side: THREE.DoubleSide });
    const m = new THREE.Mesh(K.BOX(), mat); m.scale.set(w || 1.6, (w || 1.6) / 4, .02); return m;
  };

  /* ---------- held props (face +z, small; the rig places them) ---------- */
  K.clipboard = function (s) { const g = new THREE.Group(); K.parts([['box', C.BROWN2, .34, .46, .03], ['box', C.PAPER, .28, .38, .035, 0, -.01, .005], ['box', C.GREY, .12, .05, .045, 0, .22, .01]], g);
    for (let i = 0; i < 4; i++) g.add(K.part(['box', C.BURG, .2, .015, .04, 0, .12 - i * .08, .01])); g.scale.setScalar(s || 1); return g; };
  K.megaphone = function (s) { const g = new THREE.Group(); const cone = K.part(['cone', C.BURG, .2, .4, .2, 0, 0, .2, K.H, 0, 0, EM(C.BURG, .15)]); cone.rotation.x = K.H; cone.rotation.z = PI; g.add(cone);
    g.add(K.part(['cyl', C.GREY, .08, .14, .08, 0, -.04, -.05])); g.add(K.part(['box', C.DGREY, .05, .16, .05, 0, -.14, -.02])); g.scale.setScalar(s || 1); return g; };
  K.monitor = function (s) { const g = new THREE.Group(); K.parts([['box', C.DGREY, .34, .24, .05], ['box', C.SCREEN, .29, .19, .01, 0, 0, .03, 0, 0, 0, EM(C.SCREEN, .5)], ['box', C.RED, .04, .04, .012, .1, .07, .036, 0, 0, 0, EM(C.RED, .9)]], g); g.scale.setScalar(s || 1); return g; };
  K.pointer = function (s) { const g = new THREE.Group(); K.parts([['cyl', C.GREY, .015, .5, .015, 0, 0, .2, K.H, 0, 0], ['cyl', C.RED, .02, .06, .02, 0, 0, .46, K.H, 0, 0]], g); g.scale.setScalar(s || 1); return g; };

  /* ---------- the surveillance camera: a cartoon dome on a bracket; `radius` ring is drawn by the visual ---------- */
  K.camera = function (emp) {
    const g = new THREE.Group(), head = new THREE.Group();
    g.add(K.part(['cyl', C.DGREY, .5, .08, .5, 0, .04, 0])); g.add(K.part(['cyl', C.GREY, .08, 1.1, .08, 0, .6, 0]));
    head.position.set(0, 1.25, 0); K.parts([['box', C.DGREY, .55, .34, .36], ['cyl', C.BLACK, .15, .2, .15, 0, 0, .26, K.H, 0, 0], ['glow', C.RED, .06, .06, .06, .18, .12, .22]], head);
    head.userData.lens = head.children[1]; head.userData.led = head.children[2]; if (emp) head.add(K.part(['tor', C.GOLD, .45, .45, .45, 0, 0, 0, K.H, 0, 0, EM(C.GOLD, .4)]));
    g.add(head); g.userData.head = head; return g;
  };
  /* ---------- the rule sign: a board on two legs with a hazard stripe; the text is a sprite so it can be read ---------- */
  K.sign = function (text, big) {
    const g = new THREE.Group(), w = big ? 2.8 : 1.7;
    [-1, 1].forEach(s => g.add(K.part(['box', C.BROWN2, .08, 1.5, .08, s * w * .4, .75, 0])));
    const board = new THREE.Group(); board.position.set(0, 1.55, 0); board.add(K.part(['box', C.PAPER, w, w * .5, .06, 0, 0, 0, 0, 0, 0, EM(C.PAPER, .15)]));
    board.add(K.part(['box', C.RED, w * 1.02, .07, .07, 0, w * .25, 0])); board.add(K.part(['box', C.RED, w * 1.02, .07, .07, 0, -w * .25, 0]));
    const t = K.textSprite(text, '#7a1f2e', w * .92, null); t.material.depthTest = true; t.position.z = .06; board.add(t); g.add(board); g.userData.board = board; return g;
  };
  K.podium = function () { const g = new THREE.Group(); K.parts([['box', C.BROWN2, 1.5, 1.0, .9, 0, .5, 0], ['box', C.BURG, 1.6, .12, 1.0, 0, 1.04, 0], ['box', C.GOLD, .5, .5, .05, 0, .55, .46, 0, 0, 0, EM(C.GOLD, .25)]], g); return g; };
  /* the fictional emblem: a llama silhouette ringed by autumn leaves and cameras (a banner) */
  K.banner = function (w, h) {
    const g = new THREE.Group(); g.add(K.part(['box', C.BURG, w, h, .05, 0, 0, 0, 0, 0, 0, EM(C.BURG, .15)])); g.add(K.part(['box', C.GOLD, w, .08, .06, 0, h / 2 - .04, 0])); g.add(K.part(['box', C.GOLD, w, .08, .06, 0, -h / 2 + .04, 0]));
    const emb = new THREE.Group(); emb.position.z = .04;
    emb.add(K.part(['sph', C.BROWN, .16, .22, .04, 0, -.05, 0])); emb.add(K.part(['cyl', C.BROWN, .06, .3, .04, .02, .18, 0])); emb.add(K.part(['sph', C.BROWN, .1, .07, .04, .06, .35, 0])); emb.add(K.part(['cone', C.BROWN, .03, .1, .04, .03, .43, 0]));
    for (let i = 0; i < 8; i++) { const a = i / 8 * K.TAU, r = .5; emb.add(K.part([i % 2 ? 'box' : 'sph', i % 2 ? C.DGREY : K.LEAVES[i % 4], i % 2 ? .1 : .07, i % 2 ? .06 : .09, .03, Math.cos(a) * r, Math.sin(a) * r - .02, 0, 0, 0, a])); }
    emb.scale.setScalar(Math.min(w, h) * .9); g.add(emb); return g;
  };
  /* a cabin-committee member: a little llama-ish figure with a clipboard and rulebook; original look, orange vest, NO uniform of any real force */
  K.member = function (rule) {
    const g = new THREE.Group(), body = new THREE.Group(); body.userData.body = body;
    K.parts([['cyl', C.ORANGE, .26, .38, .22, 0, .55, 0], ['sph', C.PAPER, .17, .17, .17, 0, 1.05, 0], ['cyl', C.BURG, .14, .05, .14, 0, 1.2, 0], ['cyl', C.BROWN, .09, .36, .09, -.1, .2, 0], ['cyl', C.BROWN, .09, .36, .09, .1, .2, 0], ['box', C.PAPER, .2, .26, .03, .24, .65, .1], ['box', C.BURG, .16, .22, .03, -.24, .65, .1]], body);
    const brow = K.part(['box', C.BROWN, .16, .02, .02, 0, 1.1, .16]); body.add(brow); g.add(body); return g;
  };
  K.guard = function () { const g = new THREE.Group(); K.parts([['cyl', C.BURG, .3, .6, .26, 0, .7, 0], ['sph', C.PAPER, .2, .2, .2, 0, 1.25, 0], ['box', C.DGREY, .3, .06, .2, 0, 1.4, .02], ['cyl', C.BROWN, .11, .45, .11, -.12, .22, 0], ['cyl', C.BROWN, .11, .45, .11, .12, .22, 0], ['box', C.GOLD, .06, .18, .06, .32, .75, .05]], g); return g; };
  K.leaf = function (i) { const m = K.part(['sph', K.LEAVES[(i || 0) % 4], .09, .012, .12]); return m; };
})();
