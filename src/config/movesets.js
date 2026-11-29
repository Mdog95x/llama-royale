/* ==== config/movesets.js — default move frame data (PURE data) ====
   LR.moveset.standard({damage, combo:[{...},{...},{...}]}) returns the full universal move list a
   character gets: 3-hit combo, charged heavy, running attack, aerial attack, ground slam, grab/throw,
   ground dodge, air dodge. Characters override any number; "entirely different" combos are just a
   different `combo` array with its own animation ids.

   Move frame data:  windup -> active -> recovery   (frames). Hits register once per target per move.
   hit.knockback: launch speed = (base + victim% * scale) / (weight * (1 + resistance)). */
(function () {
  const LR = globalThis.LR, ms = LR.ms, M = LR.util.merge;
  const r1 = x => Math.round(x * 10) / 10;

  LR.moveset = {
    standard(o) {
      o = o || {};
      const d = o.damage || 6;
      const arc = { range: 2.5, vertical: 1.8, facingDot: .2, close: .8, shape: 'arc' };
      const combo = [
        { id: 'jab', animation: 'jab', windup: 3, active: 3, recovery: 9, advance: { speed: .05, frames: 4 },
          hit: Object.assign({ damage: r1(d * .6), knockback: { base: .035, scale: .0015 }, lift: { base: .05, scale: 0 }, stun: 14, strength: 'light', shake: .1 }, arc) },
        { id: 'cross', animation: 'cross', windup: 4, active: 3, recovery: 11, advance: { speed: .06, frames: 5 },
          hit: Object.assign({ damage: r1(d * .75), knockback: { base: .05, scale: .002 }, lift: { base: .07, scale: 0 }, stun: 15, strength: 'light', shake: .15 }, arc) },
        { id: 'hook', animation: 'hook', windup: 8, active: 4, recovery: 22, advance: { speed: .08, frames: 6 },
          hit: Object.assign({ damage: r1(d * 1.35), knockback: { base: .16, scale: .0032 }, lift: { base: .20, scale: .002 }, stun: 22, strength: 'finisher', shake: .5 }, arc, { range: 2.7 }) }
      ];
      (o.combo || []).forEach((c, i) => { combo[i] = M(combo[i], c); });
      combo.forEach(mv => { mv.chainFrom = mv.chainFrom || (mv.windup + mv.active + 2); });

      const set = {
        combo,
        heavy: { id: 'heavy', animation: 'heavy', windup: 6, active: 4, recovery: 24, advance: { speed: .1, frames: 5 },
          hit: Object.assign({ damage: r1(d * 2.2), knockback: { base: .18, scale: .0035 }, lift: { base: .18, scale: .002 }, stun: 20, strength: 'heavy', shake: .45 }, arc, { range: 2.8 }) },
        run: { id: 'run_attack', animation: 'run_attack', windup: 5, active: 6, recovery: 22, cooldown: 55, advance: { speed: .26, frames: 11 },
          hit: Object.assign({ damage: r1(d * 1.3), knockback: { base: .16, scale: .0035 }, lift: { base: .16, scale: .002 }, stun: 18, strength: 'medium', shake: .3 }, arc, { range: 2.8 }) },
        air: { id: 'air_attack', animation: 'air_attack', windup: 4, active: 7, recovery: 12, cooldown: 20, landingLag: 10, advance: null,
          hit: { damage: r1(d * .9), shape: 'sphere', range: 2.3, vertical: 1.8, facingDot: -1, close: 0, knockback: { base: .12, scale: .003 }, lift: { base: .06, scale: .0015 }, stun: 16, strength: 'medium', shake: .2 } },
        slam: { id: 'slam', animation: 'slam', windup: 8, diveSpeed: -.55, minHeight: 1.2, landRecovery: 26, cooldown: 150,
          shock: { radius: 3.4, vertical: 2.2, damage: r1(d * 1.3), knockback: { base: .18, scale: .0035 }, lift: { base: .24, scale: .002 }, stun: 20, strength: 'slam', shake: .45 } },
        grab: { range: 1.9, vertical: 1.4, windup: 6, active: 3, missRecovery: 22, holdMax: 60, struggle: 6,
          throwWindup: 6, throwRecovery: 18, releaseLag: 14, immunity: 90,
          throw: { damage: 8, knockback: { base: .30, scale: .0045 }, lift: { base: .2, scale: .002 }, stun: 24, strength: 'throw', shake: .4 } },
        dodge: { invuln: ms(150), duration: 14, recovery: 10, cooldown: 36, speed: .3 },
        airDodge: { invuln: ms(150), duration: 16, recovery: 6, hover: 8, speed: .26 }
      };
      return o.override ? M(set, o.override) : set;
    },
    /* A complete standalone melee move (for special-slot moves started by the 'melee_move' ability). Missing hit fields get the standard arc. */
    melee(o) {
      const hit = Object.assign({ damage: 6, knockback: { base: .14, scale: .003 }, lift: { base: .12, scale: .0015 }, stun: 18, strength: 'medium', shake: .3,
        range: 2.6, vertical: 1.8, facingDot: .2, close: .8, shape: 'arc' }, o.hit || {});
      return Object.assign({ windup: 6, active: 5, recovery: 18, advance: null }, o, { hit });
    },
    /* Directional heavies built from a character's OWN forward heavy (its damage, weapon fx, strength), so every llama keeps its identity.
       A character can still define moves.heavyUp / heavyDown / airHeavy itself; those win.
         up    : rising strike that reaches above (launch angle ~78 deg)          -> hold JUMP while releasing a charge
         down  : low 360-degree sweep that pops foes out at a shallow angle      -> hold the slam key (Ctrl / C) while releasing
         air   : charged aerial, a downward spike (meteor) by default            -> hold attack in the air */
    directional(heavy) {
      const h = (heavy && heavy.hit) || {}, d = h.damage || 13, fx = h.fx, kb = h.knockback || { base: .18, scale: .0035 };
      const r1 = x => Math.round(x * 10) / 10;
      return {
        heavyUp: { id: 'heavy_up', animation: 'heavy_up', windup: 9, active: 5, recovery: 26, advance: { speed: .04, frames: 4 },
          hit: { damage: r1(d * .8), shape: 'sphere', range: 2.2, vertical: 1.0, above: 3.4, knockback: { base: kb.base * .85, scale: kb.scale * .9 }, lift: { base: .16, scale: .002 }, angle: 78, stun: 20, strength: 'heavy', shake: .45, fx } },
        heavyDown: { id: 'heavy_down', animation: 'heavy_down', windup: 10, active: 6, recovery: 30,
          hit: { damage: r1(d * .75), shape: 'sphere', range: 2.7, vertical: .9, knockback: { base: kb.base * .95, scale: kb.scale * .85 }, lift: { base: .08, scale: .001 }, angle: 16, stun: 20, strength: 'heavy', shake: .45, fx } },
        airHeavy: { id: 'air_heavy', animation: 'air_heavy', windup: 10, active: 5, recovery: 16, landingLag: 22, cooldown: 30,
          hit: { damage: r1(d * .7), shape: 'sphere', range: 2.1, vertical: 2.2, knockback: { base: kb.base * .7, scale: kb.scale * .75 }, lift: { base: .05, scale: 0 }, angle: -55, stun: 18, strength: 'heavy', shake: .5, fx } }
      };
    }
  };
})();
