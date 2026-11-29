/* ==== core/rng.js — seedable random numbers (PURE) ====
   The simulation never calls Math.random. Every random decision goes through a seeded generator
   whose state can be saved/restored, which is what makes replays, rollback and server-authoritative
   online play possible later. */
(function () {
  const LR = globalThis.LR;
  LR.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    const r = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.getState = () => a;
    r.setState = s => { a = s >>> 0; };
    return r;
  };
})();
