/* Final placements, tie handling, results, awards, victory profiles and career statistics (pure). Run: node tests/victory.test.js */
const { load } = require('./harness.js');
const LR = load(), sim = LR.sim, V = LR.victory, MC = LR.matchConfig;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'eq') + ': got ' + JSON.stringify(a) + ', expected ' + JSON.stringify(b)); };
const P = LR.matchSetup.playable;
const mk = (chars, match, teams) => sim.createMatch({ arena: 'kahler_farms', ruleset: 'ffa', seed: 5, roster: chars.map((c, i) => ({ character: c, controller: i === 0 ? 'human' : 'bot', team: teams ? teams[i] : 0 })), match: Object.assign({ preset: 'custom', lives: 1, minutes: 0, farmChaos: 'off' }, match || {}) });
/* knock a fighter out for real (sim.respawn = the KO path); by: fighter id, 'env', or null (self) */
const ko = (m, id, by) => { const f = m.fighters[id]; f.lastHit = by === 'env' ? { by: -1, env: true, t: m.frame } : by != null ? { by, t: m.frame } : null; sim.respawn(m, f); };
const tick = (m, n) => { for (let i = 0; i < (n || 1); i++) sim.step(m, {}); };
const places = m => m.final.placements.map(p => p.id + ':' + p.place).join(' ');
const noIntents = m => m.fighters.forEach(f => { f.inv = 1e6; });

console.log('Placements');
t('2..8 fighters, stock match: last standing 1st, then reverse elimination order, first out last; every participant placed once', () => {
  for (let n = 2; n <= 8; n++) {
    const m = mk(P.slice(0, n)); noIntents(m); const order = [];
    for (let k = n - 1; k >= 1; k--) { tick(m, 3); ko(m, k, 0); order.push(k); }
    tick(m); ok(m.over, 'over ' + n); eq(m.final.placements.length, n); eq(m.final.placements[0].id, 0); eq(m.final.placements[0].place, 1);
    for (let k = 0; k < order.length; k++) eq(m.final.placements.find(p => p.id === order[k]).place, n - k, n + ' fighters, KO #' + (k + 1));
    eq(new Set(m.final.placements.map(p => p.id)).size, n); eq(m.final.winnerIds, [0]); eq(m.final.draw, false);
  }
});
t('simultaneous eliminations (same frame) share a placement; competition ranking 1, 2, 2 / 1, 2, 3, 3', () => {
  let m = mk(P.slice(0, 3)); noIntents(m); tick(m, 2); ko(m, 1, 0); ko(m, 2, 0); tick(m); eq(places(m), '0:1 1:2 2:2'); ok(m.final.placements[1].tied && m.final.placements[2].tied);
  m = mk(P.slice(0, 4)); noIntents(m); tick(m, 2); ko(m, 3, 0); ko(m, 2, 0); tick(m, 2); ko(m, 1, 0); tick(m); eq(places(m), '0:1 1:2 2:3 3:3');
});
t('time limit: more lives first, then LOWER damage; eliminated fighters below; damage dealt / KOs never override', () => {
  const m = mk(P.slice(0, 4), { lives: 3, minutes: 3 }); noIntents(m);
  const [a, b, c, d] = m.fighters; tick(m, 2); ko(m, 3, 0); ko(m, 3, 0); ko(m, 3, 0);          // d eliminated
  ko(m, 1, 0); b.dmg = 10; c.dmg = 90; a.dmg = 50; b.stats.dealt = 999; c.stats.kos = 9;    // a: 3 lives 50%, c: 3 lives 90%, b: 2 lives
  m.clock = m.cfg.timeFrames - 1; tick(m, 2); ok(m.over); eq(m.final.reason, 'time'); eq(m.final.timeUp, true); eq(places(m), '0:1 2:2 1:3 3:4');
});
t('time limit tie -> sudden death: losers of the time-up are ordered by lives / damage at that moment; the sudden-death winner is 1st', () => {
  const m = mk(P.slice(0, 4), { lives: 3, minutes: 3 }); noIntents(m); const [a, b, c, d] = m.fighters;
  a.dmg = 20; b.dmg = 20; c.dmg = 70; ko(m, 3, 0); d.dmg = 10;                                  // a,b: 3 lives 20% (tie) -> sudden death; c: 3 lives 70%; d: 2 lives 10%
  m.clock = m.cfg.timeFrames - 1; tick(m, 2); ok(m.suddenDeath && !m.over, 'sudden death started');
  tick(m, 5); ko(m, 1, 0); tick(m); ok(m.over); eq(m.final.suddenDeath, true); eq(places(m), '0:1 1:2 2:3 3:4');
});
t('time limit tie without sudden death = a draw: the tied leaders share 1st, the rest are still ranked', () => {
  const m = mk(P.slice(0, 3), { lives: 3, minutes: 3, suddenDeath: false }); noIntents(m); m.fighters[0].dmg = 30; m.fighters[1].dmg = 30; m.fighters[2].dmg = 80;
  m.clock = m.cfg.timeFrames - 1; tick(m, 2); ok(m.over); eq(m.final.draw, true); eq(places(m), '0:1 1:1 2:3'); eq(m.final.winnerIds, [0, 1]);
});
t('sudden death that nobody finishes: the established rule (most damage dealt) names the winner; equal = shared 1st', () => {
  const m = mk(P.slice(0, 2), { lives: 3, minutes: 3 }); noIntents(m); m.clock = m.cfg.timeFrames - 1; tick(m, 2); ok(m.suddenDeath);
  m.fighters[1].stats.dealt = 40; m.sdT = m.cfg.suddenDeathCap + 1; tick(m); ok(m.over); eq(m.final.winnerIds, [1]); eq(places(m), '1:1 0:2');
});
t('duplicate characters are placed independently', () => {
  const m = mk(['neon_llama', 'neon_llama', 'neon_llama']); noIntents(m); tick(m, 2); ko(m, 2, 0); tick(m, 2); ko(m, 1, 0); tick(m);
  eq(places(m), '0:1 1:2 2:3'); ok(m.final.placements.every(p => p.character === 'neon_llama'));
});
t('self-eliminations and environmental (Farm Chaos) eliminations are recorded, credit nobody, and rank by elimination order', () => {
  const m = mk(P.slice(0, 3)); noIntents(m); tick(m, 2); ko(m, 1, 'env'); tick(m, 2); ko(m, 2, null); tick(m);
  const p1 = m.final.placements.find(p => p.id === 1), p2 = m.final.placements.find(p => p.id === 2);
  eq(p1.stats.envFalls, 1); eq(p1.stats.selfFalls, 0); eq(p2.stats.selfFalls, 1); eq(m.fighters[0].stats.kos, 0); eq(places(m), '0:1 2:2 1:3');
  const h = mk(['neon_llama', 'blue_llama'], { farmChaos: 'normal' }); const f = h.fighters[0]; f.inv = 0; const hz = sim.spawnHazard(h, 'tractor', true); f.x = hz.x; f.z = hz.z;
  for (let i = 0; i < 30 && !(f.lastHit && f.lastHit.env); i++) { tick(h); f.x = hz.x; f.z = hz.z; } ok(f.lastHit && f.lastHit.env, 'a hazard hit marks the knock-out as environmental');
});
t('team battle: teams are ranked by the victory conditions, every member gets the team placement, stats stay individual', () => {
  const m = mk(P.slice(0, 4), {}, [1, 1, 2, 2]); noIntents(m); m.fighters[2].stats.kos = 9; m.fighters[2].stats.dealt = 500;
  tick(m, 2); ko(m, 2, 0); tick(m, 2); ko(m, 3, 1); tick(m); ok(m.over); eq(m.final.winnerTeam, 1); eq(m.final.mode, 'team');
  eq(places(m).split(' ').map(x => x.split(':')[1]).join(''), '1122'); eq(m.final.teams.map(x => x.team + '@' + x.place).join(), '1@1,2@2'); eq(m.final.placements.find(p => p.id === 2).stats.kos, 9);
  const t2 = mk(P.slice(0, 4), { lives: 3, minutes: 3 }, [1, 1, 2, 2]); noIntents(t2); ko(t2, 0, 2); t2.clock = t2.cfg.timeFrames - 1; tick(t2, 2); ok(t2.over); eq(t2.final.winnerTeam, 2); eq(t2.final.placements.filter(p => p.place === 1).map(p => p.team), [2, 2]);
});
t('humans-out ending: remaining bots are still ranked by lives / damage; nobody gets a made-up win', () => {
  const m = mk(P.slice(0, 3), { lives: 3 }); noIntents(m); m.fighters[1].dmg = 80; m.fighters[2].dmg = 20; ko(m, 0, 1); ko(m, 0, 1); tick(m, 2); ko(m, 0, 1); tick(m);
  ok(m.over); eq(m.final.reason, 'humans_out'); eq(places(m), '2:1 1:2 0:3');
});
t('finalised results cannot change: the simulation stops at the end; later damage / KOs / hazards do nothing', () => {
  const m = mk(P.slice(0, 2), { farmChaos: 'high' }); noIntents(m); tick(m, 2); ko(m, 1, 0); tick(m); const snap = JSON.stringify(m.final), fr = m.frame;
  for (let i = 0; i < 300; i++) sim.step(m, { 0: Object.assign(sim.neutralIntent(), { attackPress: true }) }); eq(m.frame, fr); eq(JSON.stringify(m.final), snap); eq(sim.finalizeResults(m), m.final);
});

console.log('Results, awards, victory profiles');
t('results rows come from m.final; medals, reactions and awards (unique leader + minimum only; nothing invented)', () => {
  const m = mk(P.slice(0, 4)); noIntents(m); const [a, b, c, d] = m.fighters;
  a.stats.dealt = 220; a.stats.kos = 3; a.stats.ults = 2; b.stats.taken = 300; c.stats.selfFalls = 2; d.stats.selfFalls = 2; a.stats.maxKb = 1.2;
  tick(m, 2); ko(m, 3, 0); tick(m, 2); ko(m, 2, 0); tick(m, 2); ko(m, 1, 0); tick(m); const r = LR.results.build(m);
  eq(r.rows.map(x => x.id), [0, 1, 2, 3]); eq(r.rows.map(x => x.medal), ['gold', 'silver', 'bronze', null]); eq(r.rows.map(x => x.reaction), ['first', 'second', 'respectable', 'last']);
  const A = id => (r.awards.find(x => x.id === id) || {}).playerId; eq(A('golden_llama'), 0); eq(A('most_destructive'), 0); eq(A('executioner'), 0); eq(A('ultimate_addict'), 0); eq(A('punching_bag'), 1); eq(A('knockback_king'), 0);
  eq(A('walking_disaster'), undefined, 'a tie gives no award'); eq(A('comeback_king'), undefined, 'no verified comeback');
  ok(!r.awards.some(x => x.id === 'chaos_coordinator' || x.id === 'environmental_menace'), 'untracked awards are never given'); ok(V.unavailableAwards.length >= 2);
});
t('two fighters: the winner gets the first-place reaction, the loser the last-place reaction', () => {
  const m = mk(['grey_llama', 'ice_llama']); noIntents(m); tick(m, 2); ko(m, 1, 0); tick(m); const r = LR.results.build(m); eq(r.rows.map(x => x.reaction), ['first', 'last']);
});
t('comeback king: a winner who was 2+ lives behind the leader', () => {
  const m = mk(P.slice(0, 2), { lives: 3 }); noIntents(m); ko(m, 0, 1); tick(m, 2); ko(m, 0, 1); tick(m, 2); ko(m, 1, 0); tick(m, 2); ko(m, 1, 0); tick(m, 2); ko(m, 1, 0); tick(m);
  ok(m.over); eq(m.final.winnerIds, [0]); const r = LR.results.build(m); ok(r.awards.some(x => x.id === 'comeback_king' && x.playerId === 0));
});
t('all thirteen characters have distinct first / second / respectable / last reactions with production lists and a prototype action', () => {
  const VOC = ['ult', 'taunt', 'idle', 'sleep', 'dazed', 'hop', 'absent', 'late', 'vanish', 'smash'];
  for (const id of P) { const pr = V.profiles[id]; ok(pr, id); const k4 = ['first', 'second', 'respectable', 'last'];
    for (const k of k4) { ok(pr[k] && pr[k].final.length > 10, id + ' ' + k); ok(VOC.indexOf(pr[k].proto) >= 0, id + ' ' + k + ' proto ' + pr[k].proto); }
    eq(new Set(k4.map(k => pr[k].final)).size, 4, id + ' reactions differ'); ok(pr.first.anims.length && pr.last.anims ? true : pr.last.proto === 'absent', id + ' anims'); ok(pr.stinger && pr.stinger.root, id + ' stinger'); }
  eq(new Set(P.map(id => V.profiles[id].first.final)).size, 13, 'no two characters share a first-place celebration');
  eq(new Set(P.map(id => V.profiles[id].last.final)).size, 13, 'no two characters share a last-place reaction');
  eq(V.profiles.ice_llama.last.proto, 'absent'); ok(/SORRY, COULDN/.test(V.profiles.ice_llama.last.sign)); eq(V.profiles.grey_llama.first.line, 'Cool.'); eq(V.profiles.grey_llama.last.line, 'I’m tired.');
  ok(!/corn/i.test(V.profiles.aqua_llama.last.vfx.join()), 'Aqua does not use Red’s corn effect');
});
t('ceremony timing 10-15 s plus GAME!; phases and Unreal sequence names', () => {
  const cer = V.phases.filter(p => p.id !== 'game').reduce((s, p) => s + p.ms, 0); ok(cer >= 10000 && cer <= 15000, 'ceremony ' + cer);
  for (const s of ['LS_Victory_WinnerReveal', 'LS_Victory_PodiumReveal', 'LS_Victory_FullRoster', 'LS_Victory_LastPlace', 'LS_Victory_Master']) ok(V.phases.some(p => p.seq === s), s);
  eq(V.lastCaptions.length, 8); ok(LR.controls.settings.quickResults && LR.controls.settings.defeatCommentary);
});

console.log('Career statistics');
t('career: matches, wins, placements, average, streaks, most played / most successful; human and AI separate; persisted through the save', () => {
  let c = LR.career.create(); const run = (winner, n) => { const m = mk(['neon_llama', 'grey_llama', 'ice_llama'].slice(0, n || 3)); noIntents(m); const others = [2, 1, 0].filter(i => i < (n || 3) && i !== winner); tick(m, 2); ko(m, others[0], winner); tick(m, 2); if (others[1] != null) ko(m, others[1], winner); tick(m); LR.career.record(c, m.final); return m; };
  run(0); run(0); run(1); run(0);
  const H = LR.career.summary(c, 'human'), A = LR.career.summary(c, 'ai');
  eq(H.played, 4); eq(H.wins, 3); eq(H.winPct, 75); eq(H.first, 3); eq(H.bestStreak, 2); eq(H.currentStreak, 1); eq(H.mostPlayed, 'neon_llama'); eq(H.mostSuccessful, 'neon_llama'); ok(H.avgPlace > 1 && H.avgPlace < 2);
  eq(A.played, 8); eq(A.wins, 1); eq(c.matches, 4);
  LR.career.record(c, null); LR.career.record(c, run(0).final, { training: true }); eq(c.matches, 5, 'training is not recorded (run() recorded once already)');
  const p = LR.save.load(null, null); p.career = c; const back = LR.save.load(JSON.parse(JSON.stringify(LR.save.serialize(p))), null); eq(back.career.profiles.local.human.all.wins, c.profiles.local.human.all.wins);
  eq(LR.career.clean({ profiles: { local: { human: { all: { wins: -5, played: 'x' }, byCharacter: { hacker: {} } } } } }).profiles.local.human.all.wins, 0);
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
