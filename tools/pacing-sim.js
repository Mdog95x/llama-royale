/* tools/pacing-sim.js — simulated AI battles for tuning match pacing (Node, pure layers only).
   Usage: node tools/pacing-sim.js [preset|custom-json] [matches=24] [roster=neon_llama,black_llama,blue_llama,gold_llama]
   Tracks: match duration, ultimates per player, time of the first ultimate, time between ultimates, time between eliminations (lives lost),
   per-character win rate, damage dealt per player, and comeback wins (winner was a life behind the leader at some point). */
const { load } = require('../tests/harness.js');

function runMatches(LR, o) {
  const sim = LR.sim, roster = o.roster, N = o.matches || 24, seat = roster.length, out = { matches: N, dur: [], ults: [], first: [], gap: [], elim: [], dealt: [], wins: {}, comebacks: 0, wonByTime: 0, draws: 0, sd: 0, charge: {}, timeouts: 0, stocksLeft: [] };
  for (let s = 1; s <= N; s++) {
    const rot = roster.map((_, i) => roster[(i + s) % seat]);                        // rotate seats so position bias averages out
    const m = sim.createMatch({ arena: 'default', ruleset: 'ffa', seed: s * 13 + 5, roster: rot.map(c => ({ character: c, controller: 'bot' })), match: o.match });
    const br = m.fighters.map(f => LR.ai.createBrain(LR.characters.get(f.character).ai, s * 31 + f.id * 977));
    const ultT = m.fighters.map(() => []), elimT = [], worst = m.fighters.map(() => 0); let lastEl = 0;
    const cap = (o.maxMinutes || 25) * 3600;
    for (let i = 0; i < cap && !m.over; i++) {
      const it = {}; for (const f of m.fighters) if (sim.alive(f)) it[f.id] = br[f.id].think(m, f);
      sim.step(m, it);
      for (const ev of m.events) {
        if (ev.type === 'ability' && ev.slot === 'ultimate') ultT[ev.owner].push(m.clock / 60);
        else if (ev.type === 'ko') { elimT.push((m.clock - lastEl) / 60); lastEl = m.clock; }
      }
      m.events.length = 0;
      if (m.frame % 30 === 0) { const lead = Math.max(...m.fighters.map(f => sim.livesLeft(m, f))); m.fighters.forEach(f => { worst[f.id] = Math.max(worst[f.id], lead - sim.livesLeft(m, f)); }); }
    }
    if (!m.over) out.timeouts++;
    out.dur.push(m.clock / 60);
    const w = m.result && m.result.winnerId; const key = w == null ? 'none' : rot[w]; out.wins[key] = (out.wins[key] || 0) + 1;
    if (w == null) out.draws++;
    else if (worst[w] >= 1 && m.fighters.length > 2) out.comebacks++;
    if (m.result && m.result.reason === 'time') out.wonByTime++;
    if (m.suddenDeath) out.sd++;
    m.fighters.forEach(f => {
      out.ults.push(f.stats.ults); out.dealt.push(f.stats.dealt); if (ultT[f.id].length) out.first.push(ultT[f.id][0]);
      for (let k = 1; k < ultT[f.id].length; k++) out.gap.push(ultT[f.id][k] - ultT[f.id][k - 1]);
      for (const k in f.stats.charge) out.charge[k] = (out.charge[k] || 0) + f.stats.charge[k] / (N * m.fighters.length);
    });
    out.elim.push(...elimT.slice(1));
  }
  return out;
}
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, r1 = v => Math.round(v * 10) / 10;
function summarize(o) {
  const wr = {}; for (const k in o.wins) wr[k] = Math.round(o.wins[k] / o.matches * 100) + '%';
  return {
    matches: o.matches, avgDurationSec: r1(avg(o.dur)), minSec: r1(Math.min(...o.dur)), maxSec: r1(Math.max(...o.dur)),
    avgUltsPerPlayer: r1(avg(o.ults)), firstUltAvgSec: r1(avg(o.first)), avgGapBetweenUltsSec: r1(avg(o.gap)),
    avgSecBetweenEliminations: r1(avg(o.elim)), avgDamageDealtPerPlayer: Math.round(avg(o.dealt)), winRates: wr,
    comebackWins: o.comebacks + '/' + o.matches, decidedByTimer: o.wonByTime, suddenDeaths: o.sd, draws: o.draws, unfinished: o.timeouts,
    chargeSourcesPerPlayer: Object.fromEntries(Object.entries(o.charge).map(([k, v]) => [k, r1(v)]))
  };
}
exports.runMatches = runMatches; exports.summarize = summarize;

if (require.main === module) {
  const LR = load(), arg = process.argv[2] || 'competitive', n = +process.argv[3] || 24;
  const roster = (process.argv[4] || 'neon_llama,black_llama,blue_llama,gold_llama').split(',');
  const match = arg.charAt(0) === '{' ? JSON.parse(arg) : { preset: arg };
  console.log(JSON.stringify(summarize(runMatches(LR, { roster, matches: n, match })), null, 1));
}
