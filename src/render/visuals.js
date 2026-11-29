/* ==== render/visuals.js — generic entity meshes (BROWSER) ==== */
(function () {
  const LR = globalThis.LR;
  LR.render.visuals.register('orb', e => new THREE.Mesh(
    new THREE.SphereGeometry(.22, 14, 10),
    new THREE.MeshStandardMaterial({ color: e.visual.color, emissive: e.visual.color, emissiveIntensity: .5 })));
})();
