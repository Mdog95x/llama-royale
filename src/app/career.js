/* ==== app/career.js — persistent LOCAL career statistics (PURE; stored in the profile save, schema CAREER_STATISTICS_SCHEMA.json) ====
   Human players and AI fighters are tracked separately ({human, ai}), each overall and per character. Only offline local data:
   no accounts, no online rankings. `profiles` is keyed for future player profiles (today: one local profile 'local').
   Training matches and matches without a result are not recorded. */
(function () {
  const LR = globalThis.LR;
  const C = LR.career = {};
  const blankLine = () => ({ played: 0, wins: 0, first: 0, second: 0, third: 0, last: 0, placeSum: 0, kos: 0, falls: 0, dealt: 0, taken: 0, ults: 0, streak: 0, bestStreak: 0 });
  C.create = () => ({ schema: 'llama-royale.career/1', version: 1, profiles: { local: { human: { all: blankLine(), byCharacter: {} }, ai: { all: blankLine(), byCharacter: {} } } }, matches: 0, lastMatchFrame: null });
  const num = v => typeof v === 'number' && isFinite(v) && v >= 0 ? v : 0;
  function cleanLine(raw) { const b = blankLine(); if (!raw || typeof raw !== 'object') return b; for (const k of Object.keys(b)) b[k] = num(raw[k]); return b; }
  /* untrusted saved JSON -> valid career */
  C.clean = function (raw) {
    const c = C.create(); if (!raw || typeof raw !== 'object' || !raw.profiles || typeof raw.profiles !== 'object') return c;
    const lp = raw.profiles.local; if (!lp) return c;
    for (const side of ['human', 'ai']) { const S = lp[side]; if (!S) continue; c.profiles.local[side].all = cleanLine(S.all);
      if (S.byCharacter && typeof S.byCharacter === 'object') for (const id of Object.keys(S.byCharacter)) if (LR.matchSetup.playable.indexOf(id) >= 0) c.profiles.local[side].byCharacter[id] = cleanLine(S.byCharacter[id]); }
    c.matches = num(raw.matches); return c;
  };
  function add(L, p, lastPlace) {
    L.played++; L.placeSum += p.place; if (p.place === 1) { L.wins++; L.first++; L.streak++; L.bestStreak = Math.max(L.bestStreak, L.streak); } else L.streak = 0;
    if (p.place === 2) L.second++; if (p.place === 3) L.third++; if (p.place === lastPlace && p.place !== 1) L.last++;
    L.kos += p.stats.kos; L.falls += p.stats.falls; L.dealt += Math.round(p.stats.dealt); L.taken += Math.round(p.stats.taken); L.ults += p.stats.ults;
  }
  /* record one finished match (m.final). Returns the career (mutated). */
  C.record = function (career, final, opts) {
    if (!final || !final.placements || (opts && opts.training)) return career;
    const P = career.profiles.local, lastPlace = Math.max.apply(null, final.placements.map(p => p.place));
    for (const p of final.placements) {
      const side = p.controller === 'human' ? P.human : P.ai;
      add(side.all, p, lastPlace);
      const ch = side.byCharacter[p.character] || (side.byCharacter[p.character] = blankLine()); add(ch, p, lastPlace);
    }
    career.matches++; return career;
  };
  /* derived numbers for display */
  C.summary = function (career, side) {
    const S = career.profiles.local[side || 'human'], A = S.all, by = Object.entries(S.byCharacter);
    const most = by.slice().sort((a, b) => b[1].played - a[1].played)[0], best = by.filter(e => e[1].played >= 3).sort((a, b) => b[1].wins / b[1].played - a[1].wins / a[1].played || b[1].played - a[1].played)[0];
    return { played: A.played, wins: A.wins, winPct: A.played ? Math.round(A.wins / A.played * 1000) / 10 : 0, first: A.first, second: A.second, third: A.third, last: A.last,
      avgPlace: A.played ? Math.round(A.placeSum / A.played * 100) / 100 : null, kos: A.kos, dealt: A.dealt, ults: A.ults, bestStreak: A.bestStreak, currentStreak: A.streak,
      mostPlayed: most ? most[0] : null, mostSuccessful: best ? best[0] : null };
  };
})();
