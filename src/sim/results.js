/* ==== sim/results.js — AUTHORITATIVE final placements (PURE; runs once, inside the simulation, the frame the match ends) ====
   sim.finalizeResults(m) -> m.final (schema llama-royale.match-results/1, see MATCH_RESULTS_SCHEMA.json). Presentation never re-ranks.
   Ranking rules (the established victory conditions; damage dealt / KOs never override them):
     FREE FOR ALL
       1. fighters still standing rank above eliminated ones
       2. standing fighters: more lives left, then LOWER damage % (the time-limit tiebreak); the declared winner (m.result.winnerId) is always 1st
       3. eliminated fighters: later elimination ranks higher (the first one out finishes last)
          - fighters removed together when time ran out into sudden death are ordered by the lives / damage they had at that moment
       4. equal keys = a TIE: competition ranking (1, 2, 2, 4). Simultaneous eliminations (same frame) tie.
       5. a declared draw (no winner) puts every fighter still standing in a shared 1st place
     TEAMS: teams are ranked (winner first; then more members standing, more total lives, later last elimination); every member gets the TEAM
       placement. Individual stats are reported separately and never change placements.
   Once m.over is true sim.step does nothing, so no later attack, hazard or knock-out can change these results. */
(function () {
  const LR = globalThis.LR, sim = LR.sim;
  const rankOf = (list, same) => { const out = []; list.forEach((x, i) => { out.push(i > 0 && same(list[i - 1], x) ? out[i - 1] : i + 1); }); return out; };

  sim.finalizeResults = function (m) {
    if (m.final) return m.final;
    const F = m.fighters, R = m.result || { reason: 'unknown', winnerId: null }, teams = F.some(f => f.team > 0);
    const standing = f => f.stocks > 0, sdDraw = R.reason === 'draw' && R.winnerId == null && !!m.suddenDeath;     // sudden death that nobody finished: everyone still standing shares 1st
    const lives = f => standing(f) ? sim.livesLeft(m, f) : -1;
    /* comparable key per fighter: bigger is better, compared lexicographically */
    const key = f => standing(f)
      ? [2, f.id === R.winnerId ? 1 : 0, sdDraw ? 0 : lives(f), sdDraw ? 0 : -Math.round(f.dmg)]
      : [1, 0, f.outAt || 0, f.timeLives != null ? f.timeLives * 1000 - Math.round(f.timeDmg || 0) : -1e9];
    const cmp = (a, b) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return 0; };
    let placements;
    if (!teams) {
      const order = F.slice().sort((a, b) => cmp(a, b) || a.id - b.id), ranks = rankOf(order, (a, b) => cmp(a, b) === 0);
      placements = order.map((f, i) => ({ id: f.id, place: ranks[i] }));
    } else {
      const T = {};
      for (const f of F) { const t = T[f.team] || (T[f.team] = { team: f.team, members: [], up: 0, lives: 0, lastOut: 0, dmg: 0 }); t.members.push(f.id); if (standing(f)) { t.up++; t.lives += lives(f); t.dmg += f.dmg; } else t.lastOut = Math.max(t.lastOut, f.outAt || 0); }
      const tk = t => [t.team === R.winnerTeam ? 1 : 0, R.reason === 'draw' ? 0 : t.up, R.reason === 'draw' ? 0 : t.lives, R.reason === 'draw' ? 0 : -Math.round(t.dmg), R.reason === 'draw' ? 0 : t.lastOut];
      const tc = (a, b) => { const x = tk(a), y = tk(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return 0; };
      const ts = Object.values(T).sort((a, b) => tc(a, b) || a.team - b.team), tr = rankOf(ts, (a, b) => tc(a, b) === 0);
      ts.forEach((t, i) => { t.place = tr[i]; });
      placements = [];
      for (const t of ts) for (const id of t.members.slice().sort((a, b) => cmp(F[a], F[b]) || a - b)) placements.push({ id, place: t.place });
      m.finalTeams = ts.map(t => ({ team: t.team, place: t.place, members: t.members.slice() }));
    }
    const count = {}; placements.forEach(p => { count[p.place] = (count[p.place] || 0) + 1; });
    for (const p of placements) {
      const f = F[p.id], s = f.stats;
      Object.assign(p, { tied: count[p.place] > 1, character: f.character, controller: f.controller, team: f.team || 0, difficulty: f.controller === 'bot' ? f.difficulty || 'normal' : null,
        lives: m.cfg.unlimitedLives ? null : Math.max(0, f.stocks), eliminated: !standing(f), outFrame: standing(f) ? null : f.outAt || null,
        stats: { kos: s.kos, falls: s.falls, selfFalls: s.selfFalls || 0, envFalls: s.envFalls || 0, dealt: Math.round(s.dealt * 10) / 10, taken: Math.round(s.taken * 10) / 10, ults: s.ults || 0,
          maxKnockback: Math.round((s.maxKb || 0) * 1000) / 1000, airFrames: s.airFrames || 0, survivalFrames: s.aliveFrames || 0, maxDeficit: s.maxDeficit || 0 } });
    }
    const top = placements.filter(p => p.place === 1).map(p => p.id);
    m.final = {
      schema: 'llama-royale.match-results/1', frame: m.frame, durationFrames: m.clock, reason: R.reason, timeUp: R.reason === 'time' || (R.reason === 'draw' && !m.suddenDeath && m.cfg.timeFrames > 0 && m.clock >= m.cfg.timeFrames),
      suddenDeath: !!m.suddenDeath, draw: R.winnerId == null && top.length !== 1 && !(teams && R.winnerTeam), winnerIds: top, winnerTeam: teams ? (R.winnerTeam || null) : null,
      mode: teams ? 'team' : 'ffa', fighters: F.length, placements, teams: m.finalTeams || null, decisive: m.lastKO ? Object.assign({}, m.lastKO) : null
    };
    return m.final;
  };
})();
