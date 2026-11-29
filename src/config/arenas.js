/* ==== config/arenas.js — arena data (collision/spawn data is PURE; `visuals` is read only by render) ==== */
(function () {
  const LR = globalThis.LR;
  LR.arenas.register('default', Object.freeze({
    id: 'default', name: 'Floating Island', selectable: false,   /* kept registered for tests; the map list offers Kahler Farms only */
   
    radius: 14, killY: -25, spawnRing: 7,
    respawn: { x: 0, y: 9, z: 0 },
    platforms: [
      { x: -6, z: 0, hw: 3, hd: 3, top: 2.6 },
      { x: 6, z: -5, hw: 3, hd: 3, top: 2.6 },
      { x: 0, z: 7, hw: 2.5, hd: 2.5, top: 5 }
    ],
    visuals: {
      background: 0x10142a, fog: { color: 0x10142a, near: 40, far: 110 },
      disc: 0x4b5580, inner: 0x5a6594, platform: 0x8a93b8, ring: 0xffd24a, stars: 500
    }
  }));
})();
