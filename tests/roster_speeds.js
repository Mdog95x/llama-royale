/* The roster's intended top speeds (units per second, measured by the tests' topSpeed helper: hold right for 80 frames from x=-12).
   Single source of truth for the per-character "nobody else's mobility changed" regression checks. Updated by the
   Nov 29 2026 roster overhaul (Blue slightly slower, Orange, White, Grey slower; Aqua faster; Black lighter but slightly slower). */
module.exports = {
  neon_llama: 12.6, black_llama: 13.99, blue_llama: 12.35, orange_llama: 11.34, gold_llama: 12.6, red_llama: 13.23, green_llama: 14.74,
  white_llama: 11.84, aqua_llama: 14.24, ice_llama: 13.1, grey_llama: 11.97
};
