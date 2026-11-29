/* ==== render/textures.js — procedural + photo textures (BROWSER) ==== */
(function () {
  const LR = globalThis.LR;

  function noise(base, speck, n) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, 128, 128); x.fillStyle = speck;
    for (let i = 0; i < n; i++) x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; return t;
  }

  function tattoo() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d'); x.fillStyle = '#e6b896'; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = 'rgba(40,48,56,.85)'; x.lineWidth = 3;
    for (let i = 0; i < 70; i++) { x.beginPath(); x.moveTo(Math.random() * 256, Math.random() * 256); x.bezierCurveTo(Math.random() * 256, Math.random() * 256, Math.random() * 256, Math.random() * 256, Math.random() * 256, Math.random() * 256); x.stroke(); }
    x.fillStyle = 'rgba(45,55,62,.55)';
    for (let i = 0; i < 25; i++) { x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 16, 0, 6.3); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }

  /* A face photo wrapped on a canvas, with an elliptical alpha feather so it blends into the head. */
  const faceCache = {};
  function face(cfg) {
    if (faceCache[cfg.id]) return faceCache[cfg.id];
    const W = cfg.canvas[0], H = cfg.canvas[1];
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
    const src = LR.assets && LR.assets.faces && LR.assets.faces[cfg.id];
    if (src) {
      const im = new Image();
      im.onload = () => {
        const x = cv.getContext('2d'); x.drawImage(im, 0, 0, W, H);
        x.globalCompositeOperation = 'destination-in'; x.save(); x.translate(W * .5, H * .5); x.scale(1, (H * .5) / (W * .5));
        const gr = x.createRadialGradient(0, 0, W * .5 * cfg.feather, 0, 0, W * .5 * .99);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = gr; x.fillRect(-W, -W, W * 2, W * 2); x.restore(); x.globalCompositeOperation = 'source-over';
        tex.needsUpdate = true;
      };
      im.src = src;
    }
    return (faceCache[cfg.id] = tex);
  }

  LR.render.textures = { noise, tattoo, face };
})();
