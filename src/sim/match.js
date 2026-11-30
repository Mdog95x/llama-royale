/* ==== sim/match.js — match state + fixed-step update (PURE) ====
   createMatch(setup) builds the whole game state as plain data.
   step(m, intents) advances it exactly one 1/60 s tick. `intents[fighterId]` comes from input, AI or the
   network — the simulation does not know or care which.
   Nothing here touches THREE, the DOM, timers or Math.random, so the same code can run headless on a server
   and (ported) in Unity. */
(function () {
  const LR = globalThis.LR, sim = LR.sim;

  sim.createMatch = function (setup) {
    const n = setup.roster.length;
    let arena = LR.arenas.resolve(setup.arena || 'default', n, setup.match && setup.match.arenaSize);
    if (arena.props) arena = Object.assign({}, arena, { platforms: arena.platforms.slice() });      // this match's private collision list (destructible platforms are removed from it)
    const rules = LR.rulesets.get(setup.ruleset || 'ffa'), cfg = LR.pacing.resolve(setup.match);
    const seed = setup.seed != null ? setup.seed : 1;
    const rng = LR.rng(seed);
    const m = {
      frame: 0, clock: 0, seed, arena, rules, cfg, rng, suddenDeath: false, sdT: 0, ultCtx: null,
      fighters: setup.roster.map((slot, i) => sim.createFighter(slot, i, n, arena, rules)),
      entities: [], emitters: [], cutscene: null,
      events: [], nextId: 1, over: false, result: null
    };
    sim.initProps(m); sim.initFarm(m);
    m.fighters.forEach(f => { f.stocks = cfg.stocks; f.dmg = cfg.startDamage; f.inv = f.blink = cfg.spawnInvulnerability; });
    m.fighters.forEach(f => sim.emit(m, { type: 'spawn', id: f.id, character: f.character, x: f.x, y: f.y, z: f.z }));   // match start (spawn sirens, intros)
    return m;
  };

  function tickCutscene(m) {
    const c = m.cutscene;
    c.t++;
    { const f0 = m.fighters[c.owner], impl = LR.abilities.get(sim.defOf(f0).ultimate.ability); if (impl.cutsceneTick) { m.ultCtx = f0.id; impl.cutsceneTick(m, f0, sim.defOf(f0).ultimate, c.t); m.ultCtx = null; } }   // e.g. Gold's mandatory voice line
    if (c.t >= c.frames) {
      const f = m.fighters[c.owner], u = sim.defOf(f).ultimate;
      m.cutscene = null;
      m.ultCtx = f.id; LR.abilities.get(u.ability).cutsceneEnd(m, f, u); m.ultCtx = null;
    }
  }

  /* Timer ran out: most lives left, then lowest damage; a tie for first goes to sudden death. */
  function timeUp(m) {
    const live = m.fighters.filter(f => f.stocks > 0), key = f => [sim.livesLeft(m, f), -Math.round(f.dmg)];
    const cmp = (a, b) => { const x = key(a), y = key(b); return y[0] - x[0] || y[1] - x[1]; };
    live.sort(cmp);
    const top = live.filter(f => cmp(f, live[0]) === 0);
    if (m.fighters.some(f => f.team > 0)) {                                              // team match: most lives in total, then least damage in total; a tie is a draw
      const T = {}; for (const f of live) { const t = T[f.team] || (T[f.team] = { team: f.team, lives: 0, dmg: 0, best: f }); t.lives += sim.livesLeft(m, f); t.dmg += f.dmg; }
      const ts = Object.values(T).sort((a, b) => b.lives - a.lives || a.dmg - b.dmg), tie = ts.length > 1 && ts[0].lives === ts[1].lives && Math.round(ts[0].dmg) === Math.round(ts[1].dmg);
      m.over = true; m.result = tie ? { reason: 'draw', winnerId: null, winnerTeam: null } : { reason: 'time', winnerId: ts[0].best.id, winnerTeam: ts[0].team }; return;
    }
    if (top.length === 1) { m.over = true; m.result = { reason: 'time', winnerId: top[0].id }; return; }
    if (!m.cfg.suddenDeath) { m.over = true; m.result = { reason: 'draw', winnerId: null }; return; }
    m.suddenDeath = true; m.sdT = 0;
    for (const f of m.fighters) {
      if (top.indexOf(f) < 0) { if (f.stocks > 0) { f.timeLives = sim.livesLeft(m, f); f.timeDmg = f.dmg; f.stocks = 0; f.eliminated = true; f.outAt = m.frame; f.down = 0; sim.emit(m, { type: 'eliminated', id: f.id, timeUp: true }); } continue; }
      f.stocks = 1; f.dmg = m.cfg.suddenDeathDamage; f.down = 0; f.ult = 0; f.ultActive = false; f.meter = 0; f.ultReady = false;
    }
    m.cfg = Object.assign({}, m.cfg, { ultMult: 0, unlimitedLives: false });          // no ultimates in sudden death
    sim.emit(m, { type: 'sudden_death', ids: top.map(f => f.id) });
  }

  function checkEnd(m) {
    if (m.over) return;
    const alive = m.fighters.filter(f => f.stocks > 0);
    const humans = m.fighters.filter(f => f.controller === 'human');
    const humansAlive = humans.filter(f => f.stocks > 0);
    if (m.rules.endWhenAllHumansOut && humans.length && !humansAlive.length) {
      const one = sim.teamsAlive(m) === 1;
      m.over = true; m.result = { reason: 'humans_out', winnerId: one ? alive[0].id : null, winnerTeam: one && alive[0].team > 0 ? alive[0].team : null };
    } else if (alive.length <= 1 || sim.teamsAlive(m) <= 1) {
      m.over = true; m.result = { reason: 'last_standing', winnerId: alive.length ? alive[0].id : null, winnerTeam: alive.length && alive[0].team > 0 ? alive[0].team : null };
    } else if (m.suddenDeath) {
      if (m.sdT > m.cfg.suddenDeathCap) {                                                 // nobody finished it: most damage dealt, else a draw
        const best = alive.slice().sort((a, b) => b.stats.dealt - a.stats.dealt);
        m.over = true; m.result = { reason: 'draw', winnerId: best[0].stats.dealt > best[1].stats.dealt ? best[0].id : null };
      }
    } else if (m.cfg.timeFrames > 0 && m.clock >= m.cfg.timeFrames && !m.cutscene) timeUp(m);
    if (m.over) { sim.finalizeResults(m); sim.emit(m, { type: 'match_over', result: m.result, final: m.final }); }
  }

  /* frames left on the clock (null = no limit) */
  sim.timeLeft = m => m.suddenDeath || m.cfg.timeFrames <= 0 ? null : Math.max(0, m.cfg.timeFrames - m.clock);

  sim.step = function (m, intents) {
    if (m.over) return;
    m.frame++;
    if (m.cutscene) tickCutscene(m);
    else {
      m.clock++; if (m.suddenDeath) m.sdT++;
      const ev0 = m.events.length;
      for (const f of m.fighters) {
        if (f.stocks <= 0) continue;
        if (f.down > 0) { if (--f.down === 0) sim.spawnIn(m, f); }
        else sim.stepFighter(m, f, intents && intents[f.id]);
      }
      sim.tickEmitters(m);
      sim.tickEntities(m);
      sim.tickMeter(m);
      sim.tickProps(m, ev0); sim.tickFarm(m);
      sim.offerEvents(m);          // events from the meter tick (perfect_dodge, ultimate_end, form_end), props and farm hazards reach passives THIS frame
                                   // (offered next frame they were lost whenever the renderer had already taken the events: frame-rate dependent)
    }
    checkEnd(m);
  };

  /* Full authoritative state as JSON-safe data (for replays, rollback, network snapshots). */
  sim.serialize = function (m) {
    return JSON.stringify({
      frame: m.frame, fighters: m.fighters, entities: m.entities, emitters: m.emitters,
      cutscene: m.cutscene, clock: m.clock, suddenDeath: m.suddenDeath, cfg: m.cfg, over: m.over, result: m.result, nextId: m.nextId, rng: m.rng.getState()
    });
  };
})();
