/* ==== characters/red_llama/kit.js — shared look-and-feel helpers for Red Llama (BROWSER) ====
   Palette, cached geometry / materials, the `part` mesh recipe, canvas textures (yarn, corn, sport icons, jersey number) and the small
   piece of state the ultimate's effects share (lights, beat pulse, slow motion). Nothing here reads or changes the simulation.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, K = LR.redKit = {};
  const PI = Math.PI;
  K.ID = 'red_llama';
  K.C = { RED: 0xd8262e, RED2: 0xff4a52, REDD: 0x8a1018, YARN: 0xe0313a, YARN2: 0xff6a72, GOLD: 0xffd24a, WHITE: 0xffffff, CREAM: 0xfff3d8, BLK: 0x1c1a1e, BLK2: 0x2b2a30,
    CORN: 0xffd23a, CORN2: 0xffe680, CORND: 0xd89a10, HUSK: 0x7ab648, TURNIP: 0xd9c3e0, TURNIP2: 0x8a4a9a, LEAF: 0x4a9a3a, BEER: 0xe8a317, FOAM: 0xfff6dc, CAN: 0xc8c8d0,
    SPK: 0x2a2a32, WOOD: 0x8a5a2a, LEATHER: 0xa0522d, ICE: 0xcfe8ff, ORANGE: 0xe86a1a };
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
  /* a ball of yarn: criss-crossing strands in two reds */
  K.yarnTex = () => K.tex('yarn', () => K.cvTex(128, 128, (g, w, h) => {
    g.fillStyle = '#c4202a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { g.strokeStyle = i % 3 ? 'rgba(255,110,120,.75)' : 'rgba(110,10,20,.7)'; g.lineWidth = 3 + (i % 3); g.beginPath(); const y = (i * 11) % h; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + 26, w * .6, y - 26, w, y + 12); g.stroke(); }
    for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(255,170,175,.5)'; g.lineWidth = 2; g.beginPath(); const x = (i * 17) % w; g.moveTo(x, 0); g.bezierCurveTo(x + 24, h * .3, x - 24, h * .6, x + 8, h); g.stroke(); }
  }));
  K.cornTex = () => K.tex('corn', () => K.cvTex(64, 128, (g, w, h) => {
    g.fillStyle = '#e8b420'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 10) for (let x = (y / 10 % 2) * 6; x < w; x += 12) { g.fillStyle = (x + y) % 3 ? '#ffd23a' : '#ffe680'; g.beginPath(); g.ellipse(x + 6, y + 5, 5, 4.4, 0, 0, 6.3); g.fill(); g.strokeStyle = 'rgba(150,100,0,.5)'; g.lineWidth = 1; g.stroke(); }
  }));
  K.cloudTex = () => K.tex('cloud', () => K.cvTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.5, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }));
  K.jerseyTex = num => K.tex('jersey' + num, () => K.cvTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '900 86px Impact, Arial Black, sans-serif'; g.textAlign = 'center'; g.fillText(num, w / 2, 98);
    g.strokeStyle = '#ffd24a'; g.lineWidth = 5; g.strokeText(num, w / 2, 98); g.fillText(num, w / 2, 98);
  }));
  /* the pre-attack sports icon (a clear, readable tell): one canvas per sport */
  const PI_ = Math.PI;
  K.sportTex = sport => K.tex('sport' + sport, () => K.cvTex(128, 128, (g, w, h) => {
    g.fillStyle = 'rgba(20,20,30,.82)'; g.beginPath(); g.arc(64, 64, 58, 0, 6.3); g.fill(); g.strokeStyle = '#ffd24a'; g.lineWidth = 6; g.stroke();
    g.save(); g.translate(64, 64); g.lineWidth = 4;
    if (sport === 'football') { g.fillStyle = '#a0522d'; g.beginPath(); g.ellipse(0, 0, 38, 22, -.5, 0, 6.3); g.fill(); g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(-14, 8); g.lineTo(14, -8); g.stroke(); for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 5 - 4, i * -3 + 2); g.lineTo(i * 5 + 2, i * -3 - 4); g.stroke(); } }
    else if (sport === 'basketball') { g.fillStyle = '#e86a1a'; g.beginPath(); g.arc(0, 0, 34, 0, 6.3); g.fill(); g.strokeStyle = '#1c1a1e'; g.beginPath(); g.moveTo(-34, 0); g.lineTo(34, 0); g.moveTo(0, -34); g.lineTo(0, 34); g.stroke(); g.beginPath(); g.arc(-34, 0, 24, -1.2, 1.2); g.stroke(); g.beginPath(); g.arc(34, 0, 24, 1.9, 4.4); g.stroke(); }
    else if (sport === 'baseball') { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 32, 0, 6.3); g.fill(); g.strokeStyle = '#d8262e'; g.lineWidth = 3; g.beginPath(); g.arc(-26, 0, 22, -.9, .9); g.stroke(); g.beginPath(); g.arc(26, 0, 22, 2.2, 4.1); g.stroke(); g.strokeStyle = '#a0522d'; g.lineWidth = 9; g.beginPath(); g.moveTo(-44, 40); g.lineTo(34, -40); g.stroke(); }
    else if (sport === 'bowling') { g.fillStyle = '#2a1a4a'; g.beginPath(); g.arc(0, 0, 34, 0, 6.3); g.fill(); g.fillStyle = '#0a0a12'; [[-10, -12], [4, -16], [-2, -2]].forEach(([u, v]) => { g.beginPath(); g.arc(u, v, 5, 0, 6.3); g.fill(); }); }
    else if (sport === 'tennis') { g.fillStyle = '#d6ff3a'; g.beginPath(); g.arc(0, 0, 30, 0, 6.3); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(-34, 0, 26, -.9, .9); g.stroke(); g.beginPath(); g.arc(34, 0, 26, PI_ - .9, PI_ + .9); g.stroke(); }
    else if (sport === 'volleyball') { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 34, 0, 6.3); g.fill(); g.strokeStyle = '#2a6ad8'; g.lineWidth = 4; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(0, 0, 34, i * 2.09, i * 2.09 + 1.2); g.stroke(); } g.strokeStyle = '#f2c14e'; g.beginPath(); g.moveTo(-30, 10); g.quadraticCurveTo(0, -10, 30, 10); g.stroke(); }
    else if (sport === 'hockey') { g.fillStyle = '#1c1a1e'; g.beginPath(); g.ellipse(0, 6, 30, 14, 0, 0, 6.3); g.fill(); g.fillRect(-30, -8, 60, 14); g.fillStyle = '#444'; g.beginPath(); g.ellipse(0, -8, 30, 14, 0, 0, 6.3); g.fill(); g.strokeStyle = '#a0522d'; g.lineWidth = 7; g.beginPath(); g.moveTo(30, -44); g.lineTo(-6, 34); g.lineTo(-28, 34); g.stroke(); }
    else { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 34, 0, 6.3); g.fill(); g.fillStyle = '#1c1a1e'; for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.57; g.beginPath(); g.arc(Math.cos(a) * 22, Math.sin(a) * 22, 8, 0, 6.3); g.fill(); } g.beginPath(); g.arc(0, 0, 9, 0, 6.3); g.fill(); }
    g.restore();
  }));
  K.footprint = () => K.tex('tire', () => K.cvTex(64, 64, (g, w, h) => { g.fillStyle = 'rgba(20,20,24,.85)'; for (let i = 0; i < 8; i++) g.fillRect(8, 4 + i * 7.5, 48, 4); }));

  /* shared state for the ultimate's effects: written by the events (entities.js), read by the owner's charFx (visuals.js) */
  K.ult = { owner: -1, on: false, k: 0, beat: 0, beatT: -99, flash: 0, last: -99, slow: 0, scene: null };
  K.isRed = f => f && f.character === K.ID;
  K.lvlOf = f => (f.p && f.p.lvl) || 0;
  K.isWinner = (m, f) => m.over && m.result && m.result.winnerId === f.id && f.stocks > 0;
})();
