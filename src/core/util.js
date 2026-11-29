/* ==== core/util.js — merge / freeze helpers (PURE) ==== */
(function () {
  const LR = globalThis.LR;
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  LR.util = {
    isObj,
    /* deep-merge `over` onto `base` (arrays are replaced, not merged) */
    merge(base, over) {
      const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
      for (const k in over) out[k] = (isObj(over[k]) && isObj(base && base[k])) ? LR.util.merge(base[k], over[k]) : over[k];
      return out;
    },
    deepFreeze(o) {
      if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(LR.util.deepFreeze); }
      return o;
    },
    wrapAngle(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; },
    clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  };
})();
