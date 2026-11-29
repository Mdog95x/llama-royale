/* ==== characters/green_llama/kit.js — shared look-and-feel helpers for Green Llama (BROWSER) ====
   Palette, cached geometry / materials, the `part` mesh recipe, canvas textures, and the small bit of state the ultimate's effects share.
   Nothing here reads or changes the simulation. Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, K = LR.greenKit = {};
  const PI = Math.PI;
  K.ID = 'green_llama';
  K.C = { GREEN: 0x4cc36b, GREEN2: 0x8affa0, GREEND: 0x1f7a3a, LIME: 0xc8f23a, GAS: 0x9ad04a, GAS2: 0xd6ff6a, YEL: 0xf2e03a, BEER: 0xe8a317, FOAM: 0xfff6dc, CAN: 0xc8c8d0,
    CANG: 0x2e9a4a, WHITE: 0xffffff, BLK: 0x1c1a1e, BLK2: 0x2b2a30, BOLT: 0xb6ff4a, FIRE: 0xffa83a, SPK: 0x2a2a32, JEANS: 0x3a4a6a, SHIRT: 0x2f8f4a };
  K.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  K.lerp = (a, b, k) => a + (b - a) * K.clamp(k, 0, 1);
  K.ease = p => p * p * (3 - 2 * p);
  K.out = p => 1 - (1 - p) * (1 - p);
  K.TAU = PI * 2; K.H = PI / 2; K.PI = PI;
  const GEO = {}, MAT = {};
  const geo = (k, mk) => GEO[k] || (GEO[k] = mk());
  K.SPH = () => geo('sph', () => new THREE.SphereGeometry(1, 14, 10));
  K.CYL = () => geo('cyl', () => new THREE.CylinderGeometry(1, 1, 1, 14));
  K.BOX = () => geo('box', () => new THREE.BoxGeometry(1, 1, 1));
  K.TOR = () => geo('tor', () => new THREE.TorusGeometry(1, .12, 8, 20));
  K.CONE = () => geo('cone', () => new THREE.ConeGeometry(1, 1, 12));
  K.std = (c, o) => { const k = c + JSON.stringify(o || ''); return MAT[k] || (MAT[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .7 }, o || {}))); };
  K.add = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });
  K.basic = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
  /* part: [shape, colour, sx, sy, sz, x, y, z, rx, ry, rz, matOpts]; 'glow' = additive sphere */
  K.part = function (p) {
    const g = p[0] === 'box' ? K.BOX() : p[0] === 'cyl' ? K.CYL() : (p[0] === 'sph' || p[0] === 'glow') ? K.SPH() : p[0] === 'cone' ? K.CONE() : K.TOR();
    const m = new THREE.Mesh(g, p[0] === 'glow' ? K.add(p[1], .6) : K.std(p[1], p[11]));
    m.scale.set(p[2], p[3], p[4]); m.position.set(p[5] || 0, p[6] || 0, p[7] || 0); m.rotation.set(p[8] || 0, p[9] || 0, p[10] || 0); return m;
  };
  K.parts = (list, into) => { const g = into || new THREE.Group(); list.forEach(p => g.add(K.part(p))); return g; };
  const TEX = {};
  K.tex = (k, mk) => TEX[k] || (TEX[k] = mk());
  K.cvTex = function (w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 2; return t; };
  K.cloudTex = () => K.tex('cloud', () => K.cvTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.5, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }));
  K.canTex = () => K.tex('can', () => K.cvTex(64, 64, (g, w, h) => {
    g.fillStyle = '#2e9a4a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff6dc'; g.fillRect(0, 22, w, 20); g.fillStyle = '#e8a317'; g.font = '900 16px Impact, Arial Black, sans-serif'; g.textAlign = 'center'; g.fillText('BEER', w / 2, 38);
  }));
  /* shared state for the ultimate's effects: written by the events (entities.js), read by the owner's charFx (visuals.js) */
  K.ult = { owner: -1, on: false, beatT: -99, last: -99, hush: false, hushUntil: -1 };
  K.isGreen = f => f && f.character === K.ID;
  K.lvlOf = f => (f.p && f.p.lvl) || 0;
  K.isWinner = (m, f) => m.over && m.result && m.result.winnerId === f.id && f.stocks > 0;
})();
