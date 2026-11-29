/* ==== characters/gold_llama/kit.js — shared look-and-feel helpers for Gold Llama (BROWSER) ====
   Palette, cached geometry / materials, the `part` mesh recipe, canvas textures, and the tiny state that the
   storm effects share (lighting tint, lightning flash). Nothing here reads or changes the simulation.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, K = LR.goldKit = {};
  const PI = Math.PI;
  K.ID = 'gold_llama';
  K.C = { GOLD: 0xf2b632, GOLD2: 0xffd24a, GOLDD: 0xb98412, SAND: 0xe6c27a, SAND2: 0xd2a54f, SAND3: 0xf5deb0, BLK: 0x1c1a1e, BLK2: 0x2b2a30, STEEL: 0x8a8f99, WOOD: 0x5a341a, VAPE: 0xece8f6, WHITE: 0xffffff, RED: 0xff4a2a };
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
  /* streaky sand texture: repeats around a funnel so its rotation reads clearly */
  K.sandTex = () => K.tex('sand', () => { const t = K.cvTex(256, 128, (g, w, h) => {
    g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const y = Math.random() * h, x = Math.random() * w, len = 20 + Math.random() * 90, a = .12 + Math.random() * .4;
      g.strokeStyle = (i % 3 ? 'rgba(255,226,150,' : 'rgba(150,100,30,') + a + ')'; g.lineWidth = 1 + Math.random() * 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (Math.random() - .5) * 6); g.stroke();
      if (x + len > w) { g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w + len, y); g.stroke(); }
    }
  }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1); return t; });
  K.cloudTex = () => K.tex('cloud', () => K.cvTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.5, 'rgba(236,232,246,.45)'); gr.addColorStop(1, 'rgba(236,232,246,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }));
  K.bubbleTex = txt => K.tex('bub:' + txt, () => K.cvTex(128, 64, (g, w, h) => {
    g.fillStyle = 'rgba(255,255,255,.95)'; g.strokeStyle = '#222'; g.lineWidth = 4; g.beginPath(); g.moveTo(10, 8); g.lineTo(w - 10, 8); g.quadraticCurveTo(w - 4, 8, w - 4, 16); g.lineTo(w - 4, h - 22); g.quadraticCurveTo(w - 4, h - 14, w - 10, h - 14);
    g.lineTo(w / 2 + 6, h - 14); g.lineTo(w / 2, h - 4); g.lineTo(w / 2 - 6, h - 14); g.lineTo(10, h - 14); g.quadraticCurveTo(4, h - 14, 4, h - 22); g.lineTo(4, 16); g.quadraticCurveTo(4, 8, 10, 8); g.fill(); g.stroke();
    g.fillStyle = '#222'; g.font = '900 24px sans-serif'; g.textAlign = 'center'; g.fillText(txt, w / 2, 38);
  }));

  /* shared storm state, written by the storm events (entities.js) and read by the owner's charFx (visuals.js) */
  K.storm = { k: 0, last: -99, flash: 0, scene: null, bolts: [] };
  K.isGold = f => f && f.character === K.ID;
  K.lvlOf = f => (f.p && f.p.lvl) || 0;
  K.isWinner = (m, f) => m.over && m.result && m.result.winnerId === f.id && f.stocks > 0;
})();
