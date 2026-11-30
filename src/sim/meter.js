/* ==== sim/meter.js — the ONE place ultimate charge is generated, kept and gated (PURE) ====
   All numbers come from LR.pacing.meter (+ the match's cfg). Characters only supply an optional
   `ultimate.chargeMult`; no character implements its own generation.
   Sources: dealt / taken damage (via sim.resolveHit), KOs, perfect shield, perfect dodge, passive trickle.
   Rules: no charge while an ultimate is running; ultimates need a full meter AND a finished 30 s cooldown;
   being behind on lives multiplies generation (comeback). */
(function () {
  const LR = globalThis.LR, sim = LR.sim, M = LR.pacing.meter;

  sim.livesLeft = (m, f) => m.cfg.unlimitedLives ? -f.stats.falls : f.stocks;
  /* extra generation for fighters behind the leader (0 / 10 % / 20 %) */
  sim.comebackMult = function (m, f) {
    if (!m.cfg.comeback) return 1;
    let lead = -1e9; for (const o of m.fighters) if (o.stocks > 0 || o === f) lead = Math.max(lead, sim.livesLeft(m, o));
    const behind = Math.max(0, lead - sim.livesLeft(m, f));
    return 1 + M.comeback[Math.min(behind, M.comeback.length - 1)];
  };
  sim.ultActive = (m, f) => !!f.ultActive || f.ult > 0 || (m.cutscene && m.cutscene.owner === f.id);
  sim.ultimateReady = (m, f) => m.cfg.ultMult > 0 && f.meter >= sim.defOf(f).ultimate.meterMax && f.ultCd <= 0 && !sim.ultActive(m, f);

  sim.addMeter = function (m, f, amount, src) {
    if (!f || !(amount > 0) || f.stocks <= 0 || f.down > 0 || m.cfg.ultMult <= 0 || sim.ultActive(m, f)) return 0;
    const u = sim.defOf(f).ultimate, g = amount * m.cfg.ultMult * (u.chargeMult == null ? 1 : u.chargeMult) * sim.comebackMult(m, f);
    const before = f.meter; f.meter = Math.min(u.meterMax, f.meter + g);
    const got = f.meter - before; f.stats.charge[src] = (f.stats.charge[src] || 0) + got; return got;
  };

  /* once per simulated frame (not during cutscenes): passive trickle + ultimate completion tracking */
  /* passives may react to this frame's events (chuckle on a dodge / KO ...); each event is offered once (flag `pc`) */
  sim.offerEvents = function (m) {
    for (const ev of m.events) {
      if (ev.pc) continue; ev.pc = 1;
      for (const f of m.fighters) {
        const d = sim.defOf(f), pi = d.passive && LR.abilities.get(d.passive.ability);
        if (pi && pi.onEvent && f.stocks > 0) pi.onEvent(m, f, ev, d.passive);
      }
    }
  };
  sim.tickMeter = function (m) {
    sim.offerEvents(m);
    for (const f of m.fighters) {
      if (f.stocks > 0 && f.down <= 0) { f.stats.aliveFrames = (f.stats.aliveFrames || 0) + 1; if (!f.ground) f.stats.airFrames = (f.stats.airFrames || 0) + 1; }   // results: survival + Frequent Flyer
      if (f.stocks <= 0) continue;
      if (f.ultActive && !(m.cutscene && m.cutscene.owner === f.id) && f.ult <= 0 && !m.entities.some(e => e.ultOf === f.id && !e.zone) && !m.emitters.some(e => e.owner === f.id && e.ability === sim.defOf(f).ultimate.ability)) {
        f.ultActive = false; f.ultCd = M.cooldown; sim.emit(m, { type: 'ultimate_end', id: f.id });
      }
      if (f.form && !f.ultActive && !(m.cutscene && m.cutscene.owner === f.id)) sim.endForm(m, f, 'ult_over');   // safety net: a transformation never outlives its ultimate (sudden death, match end, ...)
      if (m.cfg.instantUlt && f.controller === 'human' && m.cfg.ultMult > 0 && !sim.ultActive(m, f)) { f.ultCd = 0; if (f.meter < sim.defOf(f).ultimate.meterMax) sim.addMeter(m, f, 1e6, 'training'); }
      if (f.down <= 0) { if (f.ultCd > 0) f.ultCd--; if (f.evadeT > 0) f.evadeT--; sim.addMeter(m, f, M.passivePerSec / 60, 'passive'); }
    }
    scanEvades(m);
  };

  /* Perfect dodge: a fighter in the invulnerable part of a dodge while an attack (melee, grab or a hitting entity) is on top of them.
     Detected by proximity once per frame so no combat code needs to know about it; rate-limited by evadeGap. */
  function scanEvades(m) {
    for (const f of m.fighters) {
      if (f.state !== 'dodge' || f.inv <= 0 || f.evadeT > 0 || f.stocks <= 0 || f.down > 0) continue;
      let hit = false;
      for (const o of m.fighters) {
        if (o === f || o.stocks <= 0 || o.down > 0 || (o.state !== 'attack' && o.state !== 'grab' && o.state !== 'slam')) continue;
        if (Math.hypot(o.x - f.x, o.z - f.z) < 3.4 && Math.abs(o.y - f.y) < 2.5) { hit = true; break; }
      }
      if (!hit) for (const e of m.entities) {
        if (e.owner === f.id || !(e.hit || e.explode) || e.zone) continue;
        if (Math.hypot(e.x - f.x, e.z - f.z) < 1.8 && Math.abs(e.y - f.y - 1) < 2) { hit = true; break; }
      }
      if (hit) { f.evadeT = M.evadeGap; sim.addMeter(m, f, M.perfectDodge, 'dodge'); sim.emit(m, { type: 'perfect_dodge', id: f.id }); }
    }
  }
  sim.scanEvades = scanEvades;
})();
