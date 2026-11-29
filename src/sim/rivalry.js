/* ==== sim/rivalry.js — reusable CHARACTER RIVALRY interactions (PURE) ====
   A character definition may carry `rivalries: [{ id, with: '<character id>', when: 'ultimate' | 'always', every: [min, max], first, lines: [...], hit: { fx: [...], text, cooldown } }]`.
   While the source character's `p.ultOn` (for `when: 'ultimate'`) is true and a living fighter of the `with` character is in the match:
     * `sim.rivalry.tick(m, f)` occasionally emits `rivalry_line { rivalry, owner, id (the speaker = the rival), text }` (a seeded, cooldown-limited shout; the rival's own voice),
     * `sim.rivalry.onHit(m, f, tgt, h)` emits `rivalry_hit { rivalry, owner, id, text, count, x, y, z }` when one of the listed hit `fx` lands on the rival (a cosmetic counter).
   It is PRESENTATION ONLY: it never changes damage, knockback, timing or targeting (tests/blank.test.js compares runs with the system on and off).  State lives in `m.rivalry`. */
(function () {
  const LR = globalThis.LR, sim = LR.sim;
  const R = sim.rivalry = { enabled: true };
  const defOf = f => sim.defOf(f);
  const state = (m, id, owner) => { m.rivalry = m.rivalry || {}; const k = id + ':' + owner; return m.rivalry[k] || (m.rivalry[k] = { next: null, last: -1, count: 0, hitCd: 0 }); };
  const active = (m, f, r) => {
    if (!R.enabled || !f.p) return null;
    if (r.when === 'ultimate' && !f.p.ultOn) return null;
    return m.fighters.find(o => o !== f && o.character === r.with && sim.alive(o)) || null;
  };
  /* the rivalries of `f` that are currently live: [{ r, target }] */
  R.live = function (m, f) { const list = LR.characters.get(f.character).rivalries || []; const out = []; for (const r of list) { const t = active(m, f, r); if (t) out.push({ r, target: t }); } return out; };
  /* EVENT-TRIGGERED rivalries: `on: { types: ['exposure_on', ...], cooldown }` (+ optional `reply: { text, delay }` spoken by the rival, never a gameplay effect).
     The owner reacts when a living fighter of `with` produces one of the events (ev.id or ev.owner names that fighter). Call R.onEvent from the owner's passive onEvent. */
  R.onEvent = function (m, f, ev) {
    if (!R.enabled || !f.p) return;
    const list = LR.characters.get(f.character).rivalries || [];
    for (const r of list) {
      if (!r.on || r.on.types.indexOf(ev.type) < 0) continue;
      const who = m.fighters[ev.owner != null ? ev.owner : ev.id]; if (!who || who === f || who.character !== r.with || !sim.alive(who)) continue;
      if (r.on.ultOnly && ev.type === 'cutscene_start' && ev.character !== r.with) continue;
      const S = state(m, r.id, f.id); if (S.cd > 0 && m.frame < S.cd) continue;
      S.cd = m.frame + (r.on.cooldown || 300);
      let i = Math.floor(m.rng() * r.lines.length); if (i === S.last && r.lines.length > 1) i = (i + 1) % r.lines.length; S.last = i;
      sim.emit(m, { type: 'rivalry_line', rivalry: r.id, owner: f.id, id: f.id, text: r.lines[i], x: f.x, y: f.y, z: f.z });
      if (r.reply) { m.rivalryQ = m.rivalryQ || []; m.rivalryQ.push({ at: m.frame + (r.reply.delay || 70), rivalry: r.id, owner: f.id, id: who.id, text: r.reply.text }); }
    }
  };
  R.tick = function (m, f) {
    if (m.rivalryQ) for (let k = m.rivalryQ.length - 1; k >= 0; k--) { const q = m.rivalryQ[k]; if (q.owner === f.id && m.frame >= q.at) { m.rivalryQ.splice(k, 1); const w = m.fighters[q.id]; if (w && sim.alive(w)) sim.emit(m, { type: 'rivalry_line', rivalry: q.rivalry, owner: q.owner, id: q.id, text: q.text, reply: true, x: w.x, y: w.y, z: w.z }); } }
    const list = LR.characters.get(f.character).rivalries || [];
    for (const r of list) {
      if (r.on) continue;
      const t = active(m, f, r); if (!t) continue;
      const S = state(m, r.id, f.id);
      if (S.hitCd > 0) S.hitCd--;
      if (S.next == null) S.next = m.frame + (r.first != null ? r.first : r.every[0]);
      if (m.frame >= S.next && t.state !== 'hitstun') {
        let i = Math.floor(m.rng() * r.lines.length); if (i === S.last && r.lines.length > 1) i = (i + 1) % r.lines.length; S.last = i;
        S.next = m.frame + r.every[0] + Math.floor(m.rng() * (r.every[1] - r.every[0] + 1));
        sim.emit(m, { type: 'rivalry_line', rivalry: r.id, owner: f.id, id: t.id, text: r.lines[i], x: t.x, y: t.y, z: t.z });
      }
    }
  };
  R.onHit = function (m, f, tgt, h) {
    const list = LR.characters.get(f.character).rivalries || [];
    for (const r of list) {
      if (r.on || !r.hit || tgt.character !== r.with || !R.enabled || !f.p || (r.when === 'ultimate' && !f.p.ultOn)) continue;
      if (r.hit.fx.indexOf(h.fx) < 0) continue;
      const S = state(m, r.id, f.id); if (S.hitCd > 0) continue;
      S.hitCd = r.hit.cooldown || 30; S.count++;
      sim.emit(m, { type: 'rivalry_hit', rivalry: r.id, owner: f.id, id: tgt.id, text: r.hit.text, count: S.count, x: tgt.x, y: tgt.y + 1.8, z: tgt.z });
    }
  };
})();
