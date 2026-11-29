/* ==== sim/util.js — small helpers shared by the simulation (PURE) ==== */
(function () {
  const LR = globalThis.LR, sim = LR.sim;
  /* FORMS (generic, reusable): a character may define `forms: { name: {...overrides} }`. While `f.form` is set, sim.defOf returns the base definition with those keys replaced
     (stats, moves, special / special2 / splash / ranged / shield, body ...), so abilities, movement and combat all see the transformed kit. Cached per character + form. */
  const FORMS = new Map();
  sim.formDef = function (id, form) {
    const k = id + ':' + form; let d = FORMS.get(k);
    if (!d) { const base = LR.characters.get(id), F = base.forms && base.forms[form]; if (!F) return base; d = Object.create(base, Object.getOwnPropertyDescriptors(F)); FORMS.set(k, d); }
    return d;
  };
  /* ends a temporary form (generic): normal definition and body come back; the character's passive may clean up on the `form_end` event */
  sim.endForm = function (m, f, reason) { const form = f.form; if (!form) return; f.form = null; f.bodyR = 0; sim.emit(m, { type: 'form_end', id: f.id, form, reason: reason || 'end' }); };
  sim.defOf = f => f.form ? sim.formDef(f.character, f.form) : LR.characters.get(f.character);
  sim.alive = f => f.stocks > 0 && !(f.down > 0);      // on the stage (a fighter waiting to respawn still has stocks but is not 'alive' for targeting)
  /* Events are how the simulation talks to rendering / audio / UI without depending on them. */
  sim.emit = (m, ev) => { m.events.push(ev); };
  /* generic movement slow: the strongest factor wins while it lasts (never stacks below the strongest source) */
  sim.applySlow = function (f, factor, frames) {
    if (f.slowT <= 0 || factor <= f.slowF) f.slowF = factor;
    f.slowT = Math.max(f.slowT, frames);
  };
  /* Disgusted (White Llama): a generic, NON-STACKING attack-power debuff. A new application refreshes the duration (never beyond `frames`) and keeps the
     strongest factor; once it ends the target is immune for `immune` frames, so it can never be kept on someone permanently. White Llamas are immune. */
  sim.applyDisgust = function (m, f, o) {
    if (!f || f.stocks <= 0 || f.character === 'white_llama' || f.disgustImm > 0) return false;
    const was = f.disgustT > 0;
    f.disgustF = Math.max(was ? f.disgustF : 0, o.atk); f.disgustT = Math.max(f.disgustT, o.frames); f.disgustImm = 0; f.disgustImmFrames = o.immune || 0;
    if (!was) sim.emit(m, { type: 'disgusted', id: f.id, frames: o.frames, x: f.x, y: f.y, z: f.z });
    return !was;
  };
  /* Smoke screen: a fighter standing inside a vapour cloud (any owner's zone of kind 'vapor') cannot be picked as a target
     from farther than `sim.CONCEAL_RANGE` (auto-aim assist and bots both go through sim.nearest). */
  sim.CONCEAL_RANGE = 3.4;
  sim.concealed = function (m, o) {
    for (const e of m.entities) {
      if (e.zone && e.zone.kind === 'vapor' && e.life > 1 && Math.abs(o.y - e.y) < 2.5 && Math.hypot(o.x - e.x, o.z - e.z) < e.zone.radius) return true;
    }
    return false;
  };
  /* teams: fighter.team > 0 groups allies (0 = no team). Allies are never targeted; hits between them need cfg.friendlyFire. */
  sim.sameTeam = (a, b) => !!a && !!b && a !== b && a.team > 0 && a.team === b.team;
  sim.foesOf = (m, f) => m.fighters.filter(o => o !== f && sim.alive(o) && !sim.sameTeam(f, o));
  sim.teamsAlive = m => { const t = {}; let n = 0; for (const f of m.fighters) if (f.stocks > 0) { const k = f.team > 0 ? 't' + f.team : 'f' + f.id; if (!t[k]) { t[k] = 1; n++; } } return n; };
  sim.nearest = function (m, f) {
    let best = null, bd = 1e9;
    for (const o of m.fighters) {
      if (o === f || !sim.alive(o) || sim.sameTeam(f, o)) continue;
      const d = Math.hypot(o.x - f.x, o.z - f.z);
      if (d < bd && (d < sim.CONCEAL_RANGE || !sim.concealed(m, o))) { bd = d; best = o; }
    }
    return [best, bd];
  };
})();
