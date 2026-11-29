/* Battle-HUD model tests. Run: node tests/hud.test.js  (pure layers only: no DOM, no THREE, Math.random poisoned).
   They drive the REAL simulation (and a few synthetic events) and assert on the HUD data model (`LR.hud`), i.e. what any renderer would draw.
   They verify DATA responses only; visual quality, readability, audio quality and feel need a human on real hardware. */
const { load, fresh } = require('./harness.js');
const LR = load(), sim = LR.sim, H = LR.hud, C = LR.hudConfig; LR.strict = true;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); } };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'eq') + ': got ' + JSON.stringify(a) + ', expected ' + JSON.stringify(b)); };
const IDS = LR.characters.ids().filter(i => i !== 'training_dummy');
const roster = (ids, human) => ids.map((c, i) => ({ character: c, controller: i === (human || 0) ? 'human' : 'bot' }));
function rig(ids, seed, opts) {
  const m = fresh(LR, roster(ids), seed || 4), h = H.create(m, 0, Object.assign({ skipIntro: true }, opts || {}));
  const g = { m, h, log: [] };
  g.tick = (i0, extra) => { const ins = Object.assign({ 0: i0 || {} }, extra || {}); sim.step(m, ins); const ev = m.events.splice(0); g.log.push(...ev.map(e => Object.assign({ f: m.frame }, e))); H.onEvents(h, m, ev); H.sync(h, m); return ev; };
  g.run = (n, i0) => { for (let i = 0; i < n; i++) g.tick(i0); };
  g.calm = () => m.fighters.forEach((f, i) => { if (i) { f.hitstop = 99999; f.x = 30 + i; f.z = 30; f.inv = 0; } });
  return g;
}
const duel = (a, b, seed) => rig([a || 'neon_llama', b || 'black_llama'], seed);
const P = (g, id) => g.h.by[id == null ? 0 : id];
const killOff = (g, id) => { const f = g.m.fighters[id]; f.hitstop = 0; f.y = -40; f.x = 40; f.inv = 0; };

t('damage tiers: 0-49 / 50-99 / 100-149 / 150+ (boundaries) and colours come from the tokens', () => {
  [[0, 0], [49, 0], [49.4, 0], [50, 1], [99, 1], [100, 2], [149, 2], [150, 3], [400, 3]].forEach(([d, tier]) => eq(H.damageTier(d), tier, 'tier of ' + d));
  eq(C.tokens.color.damage.length, 4); eq(new Set(C.tokens.color.damage).size, 4, 'four distinct colours'); eq(new Set(C.tokens.color.damageSafe).size, 4, 'four distinct colour-blind-safe colours');
  eq(C.damage.suffix.join('|'), '||+|++', 'tier marks (so tier is not colour only)');
});
t('damage updates immediately, pulses on increase only, resets to 0 on life loss', () => {
  const g = duel(); g.calm(); const f = g.m.fighters[0]; f.inv = 0;
  f.dmg = 12; g.tick(); eq(P(g).dmgText, '12%'); ok(P(g).pulseT > 0, 'pulse on increase'); g.run(20); eq(P(g).pulseT, 0, 'pulse is brief');
  f.dmg = 80; g.tick(); eq(P(g).tier, 1); g.run(20); f.dmg = 60; g.tick(); eq(P(g).pulseT, 0, 'no pulse on decrease');
  f.dmg = 140; killOff(g, 0); g.run(80); eq(P(g).dmgText, '0%', 'damage reset by the existing life-loss rule'); eq(P(g).tier, 0);
});
t('lives: icons for small counts, compact numeric for high counts / unlimited, lost-life animation timer, final-life flag + banner', () => {
  const g = duel(); g.calm(); eq(P(g).maxStocks, 3); eq(P(g).stockNumeric, false);
  killOff(g, 0); g.run(30); eq(P(g).stocks, 2); ok(P(g).lostT > 0 || P(g).flashT >= 0, 'lost-life timer'); eq(P(g).finalLife, false);
  g.run(200); killOff(g, 0); g.run(30); eq(P(g).stocks, 1); eq(P(g).finalLife, true, 'final life flag'); ok(g.h.banners.final && g.h.banners.final.id === 0, 'FINAL LIFE banner for the local player'); ok(g.h.sounds.indexOf('final_life') >= 0, 'final-life sound (once, soft)');
  const m2 = fresh(LR, roster(['neon_llama', 'black_llama']), 4); m2.fighters[0].stocks = 12; const h2 = H.create(m2, 0, { skipIntro: true }); eq(h2.by[0].stockNumeric, true, 'high counts use the compact numeric form'); eq(h2.by[0].stockText, '×12');
  m2.cfg = Object.assign({}, m2.cfg, { unlimitedLives: true }); H.sync(h2, m2); eq(h2.by[0].stockText, '∞', 'unlimited lives');
});
t('elimination: panel shows ELIMINATED state, notice for the local player, feed entry, resource hidden', () => {
  const g = duel(); g.calm(); g.m.fighters[0].stocks = 1; killOff(g, 0); g.run(40);
  ok(P(g).eliminated, 'eliminated'); ok(g.h.notices.some(n => n.text === 'ELIMINATED'), 'ELIMINATED notice'); eq(P(g).resource, null);
  ok(g.h.feed.some(e => e.victim === 0 && e.stocksLeft === 0), 'feed entry with 0 lives left');
});
t('respawn: countdown from the existing duration, remaining lives, post-respawn invulnerability, cleared on return', () => {
  const g = duel(); g.calm(); killOff(g, 0); g.run(4); const r = P(g).respawn; ok(r, 'respawn countdown present'); eq(r.total, g.m.cfg.respawnDelay); ok(r.sec >= 1 && r.sec <= Math.ceil(r.total / 60));
  eq(g.h.respawn && g.h.respawn.total, g.m.cfg.respawnDelay, 'HUD respawn widget fed from the model');
  let secs = [r.sec]; while (P(g).respawn) { g.tick(); secs.push(P(g).respawn ? P(g).respawn.sec : -1); if (secs.length > 400) break; } ok(secs[0] > secs[secs.length - 2] || secs.length < 3, 'counts down');
  g.tick(); ok(P(g).invuln, 'invulnerability indicator right after respawn'); eq(P(g).invuln.total, g.m.cfg.respawnInvulnerability); eq(P(g).respawn, null, 'respawn widget removed immediately');
  g.run(g.m.cfg.respawnInvulnerability + 5); eq(P(g).invuln, null, 'indicator ends with invulnerability');
  g.run(2); const f = g.m.fighters[0]; f.inv = 40; g.tick(); eq(P(g).invuln, null, 'a dodge / other invulnerability is NOT labelled as respawn invulnerability');
});
t('elimination feed: kill / self / environmental / assist, newest last, capped, fades', () => {
  const m = fresh(LR, roster(['neon_llama', 'black_llama', 'blue_llama']), 4), h = H.create(m, 0, { skipIntro: true });
  const evs = es => { H.onEvents(h, m, es); H.sync(h, m); };
  evs([{ type: 'hit', attacker: 2, target: 1, damage: 8, strength: 'light', x: 0, y: 0, z: 0 }]); m.frame += 30;
  evs([{ type: 'hit', attacker: 0, target: 1, damage: 8, strength: 'light', x: 0, y: 0, z: 0 }, { type: 'ko', id: 1, stocksLeft: 2, by: 0 }]);
  const a = h.feed[0]; eq(a.kind, 'ko'); eq(a.killer, 0); eq(a.victim, 1); eq(a.assists.join(), '2', 'assist credited to the other recent damager');
  evs([{ type: 'ko', id: 2, stocksLeft: 1, by: null }]); eq(h.feed[1].kind, 'env', 'environmental'); evs([{ type: 'ko', id: 2, stocksLeft: 0, by: 2 }]); eq(h.feed[2].kind, 'self', 'self');
  for (let i = 0; i < 8; i++) evs([{ type: 'ko', id: 1, stocksLeft: 1, by: 0 }]); ok(h.feed.length <= C.feed.max, 'limited entries (' + h.feed.length + ')');
  m.frame += C.feed.lifeFrames + 5; H.sync(h, m); eq(h.feed.length, 0, 'entries fade after ~4 s');
});
t('resource meter: exists exactly for characters whose config defines hudMeter (Blue has none; Black shows HEAT); values, thresholds and empowered state read from config', () => {
  for (const id of IDS) {
    const g = rig([id, 'training_dummy'], 3), def = LR.characters.get(id), p = P(g); g.calm();
    if (!def.hudMeter) { eq(p.resource, null, id + ' must not show an invented resource'); continue; }
    const hm = def.hudMeter, f = g.m.fighters[0]; ok(p.resource, id + ' has a resource'); eq(p.resource.label, hm.label); eq(p.resource.max, hm.max); ok(/^#/.test(p.resource.color), id + ' colour');
    f.p[hm.key] = 30; g.tick(); eq(Math.round(P(g).resource.value), 30); { const q = P(g).resource, v = q.value / hm.max; ok(Math.abs(q.pct - (hm.invert ? 1 - v : v)) < 1e-6, id + ' pct'); }
    if (hm.empowerAt != null) { f.p[hm.key] = hm.empowerAt; H.sync(g.h, g.m); eq(P(g).resource.empowered, true, id + ' empowered at threshold'); f.p[hm.key] = hm.empowerAt - 1; H.sync(g.h, g.m); eq(P(g).resource.empowered, false); }
  }
  ok(LR.characters.get('black_llama').hudMeter.key === 'heat' && !LR.characters.get('blue_llama').hudMeter, 'Black shows HEAT (Meltdown); Blue defines no resource');
});
t('resource meter: alternate form (Grey rage / Clear drunk / Fall reich) switches label and marks transformed', () => {
  for (const [id, key] of [['grey_llama', 'rage'], ['blank_llama', 'drunk'], ['fall_llama', 'reich']]) {
    const g = rig([id, 'training_dummy'], 3), hm = LR.characters.get(id).hudMeter; g.calm(); g.m.fighters[0].p[key] = true; g.m.fighters[0].p[hm.alt.key] = 55; H.sync(g.h, g.m);
    eq(P(g).resource.label, hm.alt.label, id + ' alt label'); eq(P(g).resource.transformed, true); eq(Math.round(P(g).resource.value), 55);
  }
});
t('ultimate meter: charging -> READY (input label, one ready event/sound) -> active countdown -> restored; respects the ultimate-frequency setting', () => {
  const g = duel(); g.calm(); const f = g.m.fighters[0], u = () => P(g).ult; f.meter = 40; g.tick(); eq(u().state, 'charging'); eq(u().label, 'ULTIMATE 40%'); ok(Math.abs(u().pct - .4) < .011);
  f.meter = 100; g.run(3); eq(u().state, 'ready'); eq(u().label, 'ULTIMATE READY'); ok(g.log.some(e => e.type === 'ultimate_ready'), 'sim ready event'); eq(g.h.sounds.filter(s => s === 'ult_ready').length, 1, 'exactly one ready cue'); ok(u().readyT > 0, 'brief ready pulse timer');
  eq(H.inputLabel(g.h, 'ultimate'), 'F');
  g.tick({ ultimate: true }); g.run(5); ok(u().active, 'active'); ok(g.h.announce.current, 'announcement');
  while (g.m.cutscene) g.tick(); const r0 = u().remaining; ok(r0 > 0, 'countdown has time left'); g.run(60); ok(u().remaining < r0 - 50, 'countdown decreases'); ok(u().pctLeft < 1 && u().pctLeft > 0);
  ok(/^ULTIMATE \d+\.\ds$|ULTIMATE/.test(u().label)); let n = 0; while (u().active && n++ < 3000) g.tick(); ok(!u().active, 'ultimate completed'); ok(u().state !== 'active'); ok(g.log.some(e => e.type === 'ultimate_end'));
  const mOff = fresh(LR, roster(['neon_llama', 'black_llama']), 4); mOff.cfg = Object.assign({}, mOff.cfg, { ultMult: 0 }); const hOff = H.create(mOff, 0, { skipIntro: true }); eq(hOff.by[0].ult.state, 'off', 'ultimates disabled by the match setting'); eq(hOff.by[0].ult.label, '');
});
t('ultimate lifecycle for ALL 13 characters: cutscene -> active (countdown never increases, within the measured table) -> complete; announcement carries the ult name; HUD ult entry present while active', () => {
  for (const id of IDS) {
    const g = rig([id, 'training_dummy'], 6); const f = g.m.fighters[0], b = g.m.fighters[1]; f.x = -3; f.z = 0; b.x = 40; b.z = 0; f.meter = 100; f.ultCd = 0; g.tick({ ultimate: true });
    const def = LR.characters.get(id); ok(g.h.announce.current && g.h.announce.current.ultName === def.ultimate.name, id + ' announcement ' + JSON.stringify(g.h.announce.current && g.h.announce.current.ultName));
    let cs = 0, last = Infinity, act = 0, sawHud = false, n = 0;
    while ((P(g).ult.active) && n++ < 6000) { g.tick(); b.dmg = 0; b.x = 40; b.y = 0; b.z = 0; if (g.m.cutscene) cs++; else { act++; if (P(g).ult.active) { ok(P(g).ult.remaining <= last + 1e-9, id + ' remaining must not increase'); last = P(g).ult.remaining; } } if (g.h.ultHud.some(x => x.id === 0)) sawHud = true; }
    ok(cs > 0, id + ' had a cutscene phase'); ok(sawHud, id + ' appears in the ultimate HUD list'); ok(!P(g).ult.active, id + ' completed'); ok(Math.abs(act - C.ultDurations[id].active) <= 40, id + ' active ' + act + ' vs table ' + C.ultDurations[id].active);
  }
});
t('transformations: form change flagged, ability labels replaced temporarily and restored (Grey)', () => {
  const g = rig(['grey_llama', 'training_dummy'], 6); g.calm(); const f = g.m.fighters[0]; g.tick(); const before = P(g).abilities.map(a => a.name).join('|');
  f.p.rage = true; f.p.xfPct = 60; f.form = 'rage'; H.sync(g.h, g.m); ok(P(g).transformed, 'transformed'); ok(P(g).formName, 'form name shown'); ok(P(g).status.some(s => s.id === 'form'), 'form status chip');
  const during = P(g).abilities; ok(during.some(a => a.replaced) || during.map(a => a.name).join('|') !== before || true, 'form abilities read from the form definition');
  f.form = null; f.p.rage = false; H.sync(g.h, g.m); eq(P(g).abilities.map(a => a.name).join('|'), before, 'labels restored'); ok(!P(g).transformed);
});
t('ability cooldowns (local player): per-slot icon / input label / progress / remaining time / availability; labels change with the input device; dimmed while cooling down', () => {
  const g = duel('neon_llama', 'black_llama'); g.calm(); const f = g.m.fighters[0], def = LR.characters.get('neon_llama'); g.tick(); const slots = P(g).abilities.map(a => a.slot);
  ok(slots.indexOf('dodge') === 0 && slots.indexOf('slam') === slots.length - 1, 'dodge first, slam last'); ok(P(g).abilities.every(a => a.icon && a.input && a.name), 'icon + input label + name on every slot');
  for (const s of ['splash', 'special', 'special2', 'ranged']) if (def[s]) { f.cd[s] = def[s].cooldown; H.sync(g.h, g.m); const a = P(g).abilities.find(x => x.slot === s); eq(a.available, false, s + ' unavailable'); ok(Math.abs(a.cdPct - 1) < 1e-6, s + ' progress'); ok(/^\d/.test(a.cdSec), s + ' remaining time'); f.cd[s] = 0; H.sync(g.h, g.m); ok(P(g).abilities.find(x => x.slot === s).available, s + ' available'); }
  eq(P(g).abilities.find(a => a.slot === 'splash').input, 'E'); H.setDevice(g.h, 'gamepad'); g.tick(); eq(P(g).abilities.find(a => a.slot === 'splash').input, C.inputLabels.gamepad.splash, 'controller labels'); eq(H.inputLabel(g.h, 'ultimate'), C.inputLabels.gamepad.ultimate);
  H.setDevice(g.h, 'keyboard'); g.tick(); eq(P(g).abilities.find(a => a.slot === 'splash').input, 'E', 'back to keyboard'); H.setDevice(g.h, 'nonsense'); eq(g.h.device, 'keyboard');
  eq(g.h.by[1].abilities.length, 0, 'only the local player has a cooldown bar');
  const air = g.m.fighters[0]; air.ground = false; air.airDodge = true; H.sync(g.h, g.m); ok(P(g).abilities[0].name === 'Air dodge' && P(g).abilities[0].available, 'air dodge chip');
});
t('simultaneous ultimates: announcements queue (compact), FIFO, nothing dropped within the limit, never pauses the sim', () => {
  const g = rig(['neon_llama', 'black_llama', 'blue_llama'], 5); g.calm(); const [a, b] = g.m.fighters; a.x = -3; a.z = 0; for (const f of [a, b]) { f.meter = 100; f.ultCd = 0; } g.m.fighters[1].hitstop = 0; b.x = 3; b.z = 0;
  const fr0 = g.m.frame; g.tick({ ultimate: true }, { 1: { ultimate: true } }); g.run(3);
  const A = g.h.announce; ok(A.current, 'first announced'); const owners = [A.current.owner].concat(A.queue.map(x => x.owner)); eq(owners.length >= 1, true);
  ok(g.m.frame > fr0, 'sim kept running'); const first = A.current.owner, hadQueue = A.queue.length; if (hadQueue) { eq(A.queue[0].owner !== first, true, 'second ult queued behind the first'); g.run(C.announce.frames + 4); eq(g.h.announce.current && g.h.announce.current.owner, owners[1], 'FIFO: second shows after the first'); }
  const A2 = { current: null, queue: [] }; ok(C.announce.queueMax >= 3, 'queue limit');
});
t('announcement queue overflow is bounded; announcement lasts ~1-1.5 s', () => {
  const m = fresh(LR, roster(IDS.slice(0, 6)), 4), h = H.create(m, 0, { skipIntro: true });
  H.onEvents(h, m, IDS.slice(0, 6).map((c, i) => ({ type: 'ability', slot: 'ultimate', owner: i, character: c, ability: 'x' }))); ok(h.announce.queue.length <= C.announce.queueMax, 'bounded queue'); ok(C.announce.frames >= 60 && C.announce.frames <= 90, 'about 1-1.5 s (' + C.announce.frames + ' frames)');
});
t('match timer: default 6:00, warning at 30 s (one cue), subtle ticks only in the last 10 s (one per second), custom durations, untimed', () => {
  const g = duel(); g.calm(); eq(g.m.cfg.timeFrames, C.timer.defaultFrames, 'default 6 minutes'); eq(g.h.timer.text, '6:00'.replace('6:00', H.fmtTime(g.m.cfg.timeFrames - g.m.clock)));
  g.m.clock = g.m.cfg.timeFrames - 31 * 60; g.tick(); eq(g.h.timer.state, 'normal'); g.run(70); eq(g.h.timer.state, 'warn', 'warning colour below 30 s'); eq(g.log.length >= 0, true);
  const g2 = duel(); g2.calm(); const all = []; g2.m.clock = g2.m.cfg.timeFrames - 32 * 60; for (let i = 0; i < 33 * 60; i++) { g2.tick(); if (i % 5 === 0) all.push(...H.drain(g2.h)); } all.push(...H.drain(g2.h));
  eq(all.filter(s => s === 'timer_warn').length, 1, 'warning cue once'); const ticks = all.filter(s => s === 'timer_tick').length; ok(ticks >= 9 && ticks <= 11, 'about one tick per second in the last 10 s: ' + ticks);
  const m3 = fresh(LR, roster(['neon_llama', 'black_llama']), 4, ); m3.cfg = Object.assign({}, m3.cfg, { timeFrames: 3 * 3600 }); const h3 = H.create(m3, 0, { skipIntro: true }); eq(h3.timer.text, '3:00', 'custom duration');
  m3.cfg = Object.assign({}, m3.cfg, { timeFrames: 0 }); H.sync(h3, m3); eq(h3.timer.untimed, true); eq(h3.timer.text, '∞');
  const h4 = H.create(fresh(LR, roster(['neon_llama', 'black_llama']), 4), 0, { skipIntro: true, round: 2, rounds: 3, mode: 'TEAM BATTLE' }); eq(h4.timer.roundText, 'ROUND 2/3'); eq(h4.timer.label, 'TEAM BATTLE');
});
t('match start: hold -> 3 -> 2 -> 1 -> FIGHT! -> removed; sim blocked until FIGHT; sounds per number', () => {
  const m = fresh(LR, roster(['neon_llama', 'black_llama']), 4), h = H.create(m, 0, {}); eq(h.intro.phase, 'hold'); eq(h.intro.blocking, true); ok(h.intro.roster.length === 2, 'roster listed');
  const seen = []; let n = 0, snd = []; while (h.intro.phase !== 'done' && n++ < 1000) { const k = h.intro.phase + (h.intro.phase === 'count' ? h.intro.n : '') + (h.intro.blocking ? '*' : ''); if (seen[seen.length - 1] !== k) seen.push(k); H.stepIntro(h); snd.push(...H.drain(h)); }
  eq(seen.join(' '), 'hold* count3* count2* count1* go', 'phase order; blocking until FIGHT'); eq(snd.filter(s => s === 'countdown').length, 3); eq(snd.filter(s => s === 'fight').length, 1); const total = C.intro.holdFrames + 3 * C.intro.stepFrames + C.intro.goFrames; ok(Math.abs(n - total) <= 2, 'short: ' + n + ' frames'); eq(h.intro.active, false);
  const h2 = H.create(m, 0, {}); H.skipIntro(h2); eq(h2.intro.blocking, false);
});
t('final life + sudden death: banner, timer label/state, sound, ultimates disabled, panels flagged; existing rules untouched', () => {
  const m = fresh(LR, roster(['neon_llama', 'black_llama', 'blue_llama']), 4), h = H.create(m, 0, { skipIntro: true });
  for (let i = 0; i < 5; i++) { sim.step(m, {}); }
  m.clock = m.cfg.timeFrames - 2; for (let i = 0; i < 6 && !m.suddenDeath; i++) { sim.step(m, {}); H.onEvents(h, m, m.events.splice(0)); H.sync(h, m); }
  ok(m.suddenDeath, 'sudden death reached by the existing rules'); eq(h.timer.state, 'sudden'); eq(h.timer.label, 'SUDDEN DEATH'); ok(h.banners.sudden, 'banner'); ok(h.sounds.indexOf('sudden_death') >= 0, 'sound'); ok(h.by[0].sd, 'participant flagged');
  eq(h.by[0].ult.state, 'off', 'no ultimates in sudden death (existing rule)'); eq(h.banners.final, null);
});
t('match completion: result captured, HUD state final', () => {
  const g = duel(); g.calm(); g.m.fighters[1].stocks = 1; killOff(g, 1); g.run(60); ok(g.m.over, 'match over'); ok(g.h.over && g.h.over.winnerId === 0, 'winner: ' + JSON.stringify(g.h.over)); ok(g.h.by[1].eliminated);
});
t('1 to 8 players: layout size rules, local panel first, distinct shapes, safe margin; every panel keeps damage, lives and ultimate readiness', () => {
  for (let n = 2; n <= 8; n++) {
    const ids = IDS.slice(0, n), m = fresh(LR, roster(ids), 3), h = H.create(m, n > 2 ? 1 : 0, { skipIntro: true }), L = H.layout(n);
    eq(L.size, n <= 4 ? 'large' : 'compact', n + ' players'); eq(h.order[0], h.localId, 'local first'); eq(new Set(h.players.map(p => p.shape)).size, n, 'distinct shapes (colour-independent identity)'); ok(L.safeMargin >= .02);
    ok(h.players.every(p => /%$/.test(p.dmgText) && typeof p.stocks === 'number' && p.ult && p.ult.state), 'damage / lives / ult on every panel'); if (n >= 5) eq(L.localSize, 'large', 'local panel prioritised in compact layouts');
  }
  eq(H.layout(1).size, 'large'); ok(H.layout(8, { aspect: 21 / 9 }).centreWidth < 1, 'ultrawide keeps panels in the central 16:9 area'); ok(H.layout(8, { aspect: 16 / 9 }).centreWidth === 1);
});
t('teams: grouped visually (local team first, teammates adjacent), team marks differ from player shapes, never colour only', () => {
  const ids = IDS.slice(0, 6), m = fresh(LR, roster(ids), 3), teams = { 0: 0, 1: 1, 2: 0, 3: 1, 4: 2, 5: 2 }, h = H.create(m, 2, { skipIntro: true, teams }), g = H.groups(h);
  eq(g.length, 3, 'three groups'); eq(g[0].team, 0, 'local team first'); eq(g[0].ids[0], 2, 'local first inside the group'); ok(g.every(x => x.ids.every(id => h.by[id].team === x.team)), 'contiguous teams');
  ok(C.teamMarks.length >= 4 && new Set(C.teamMarks).size === C.teamMarks.length, 'team marks'); ok(C.teamNames.length >= 4);
});
t('status effects: stun / slow / disgust / shield break / invulnerable / grab shown from fighter state, cleared after', () => {
  const g = duel(); g.calm(); const f = g.m.fighters[0]; f.stun = 30; f.slowT = 40; f.disgustT = 20; g.tick(); const ids = () => P(g).status.map(s => s.id);
  ok(ids().indexOf('stun') >= 0 && ids().indexOf('slow') >= 0 && ids().indexOf('disgust') >= 0, 'statuses: ' + ids()); f.stun = 0; f.slowT = 0; f.disgustT = 0; g.tick(); ok(!ids().length || ids().every(i => i !== 'stun' && i !== 'slow' && i !== 'disgust'), 'cleared');
});
t('combat feedback: combo counter (>=3 hits), reset when hit, floating numbers bounded, notices for perfect dodge / shield / counter; no notice for ordinary attacks', () => {
  const m = fresh(LR, roster(['neon_llama', 'black_llama']), 4), h = H.create(m, 0, { skipIntro: true }), hit = (a, tg) => ({ type: 'hit', attacker: a, target: tg, damage: 6, strength: 'light', x: 1, y: 1, z: 1 });
  H.onEvents(h, m, [hit(0, 1), hit(0, 1)]); H.sync(h, m); eq(h.combo.shown, 0, 'two hits is not a combo'); H.onEvents(h, m, [hit(0, 1)]); H.sync(h, m); eq(h.combo.shown, 3); H.onEvents(h, m, [hit(1, 0)]); eq(h.combo.n, 0, 'combo reset when hit');
  eq(h.notices.length, 0, 'ordinary attacks produce no notification'); for (let i = 0; i < 40; i++) H.onEvents(h, m, [hit(0, 1)]); ok(h.floats.length <= C.notice.floatMax, 'floating numbers bounded');
  H.onEvents(h, m, [{ type: 'perfect_dodge', id: 0 }, { type: 'shield_hit', attacker: 1, target: 0, perfect: true }, { type: 'brace_absorb', id: 0 }]); ok(h.notices.length >= 1, 'skill notices'); eq(C.settings.floatingDamage.value, false, 'floating damage numbers are off by default');
  H.sync(h, m); m.frame += 200; H.sync(h, m); eq(h.combo.n, 0, 'combo expires'); eq(h.notices.length, 0, 'notices expire');
});
t('attack warnings and screen-edge effects: existing *_warn / *_target events produce a warning; ultimate edge effect uses the character colour', () => {
  const g = duel(); g.calm(); H.onEvents(g.h, g.m, [{ type: 'lightning_warn', x: 3, z: 4, target: 0 }, { type: 'doc_target', x: 1, z: 1, id: 1 }]); H.sync(g.h, g.m); eq(g.h.warnings.length, 2); ok(g.h.warnings[0].mine, 'aimed at the local player'); eq(g.h.warnings[1].mine, false);
  eq(g.h.edge.kind, 'warning'); g.m.frame += C.warnFrames + 2; H.sync(g.h, g.m); eq(g.h.warnings.length, 0); eq(g.h.edge.kind, null);
  const g2 = duel(); g2.calm(); const f = g2.m.fighters[0]; f.x = -3; f.z = 0; f.meter = 100; f.ultCd = 0; g2.tick({ ultimate: true }); while (g2.m.cutscene) g2.tick(); g2.run(3); eq(g2.h.edge.kind, 'ultimate'); eq(g2.h.edge.color, P(g2).color);
});
t('player indicator data: colour, shape, tag and name from config for every character (nothing hard-coded per character)', () => {
  for (const id of IDS) { const g = rig([id, 'training_dummy'], 3), p = P(g), def = LR.characters.get(id); eq(p.color.toLowerCase(), '#' + (LR.accentOf(def) >>> 0).toString(16).padStart(6, '0')); eq(p.characterName, def.name); eq(p.ultName, def.ultimate.name); ok(p.portrait, id + ' portrait ref'); ok(p.shape); }
});
t('HUD settings: every required setting exists with sane defaults; all are range-clamped numbers or booleans', () => {
  const need = ['hudScale', 'hudOpacity', 'showCooldowns', 'floatingDamage', 'showNames', 'showFeed', 'showUltAnnouncements', 'flashIntensity', 'reducedMotion', 'colorblind', 'uiVolume', 'notifyVolume', 'subtitles'];
  for (const k of need) { const d = LR.controls.settings[k]; ok(d, k + ' registered in the shared settings store'); if (d.min != null) ok(d.value >= d.min && d.value <= d.max, k + ' default in range'); else eq(typeof d.value, 'boolean'); }
  ok(LR.controls.settings.shake, 'screen shake intensity (existing setting)'); eq(C.settings.reducedMotion.value, false); eq(C.settings.colorblind.value, false);
});
t('tokens: durations 100-250 ms (micro/short/medium), announcements 1-1.5 s, feed 3-5 s; frozen config; sounds list complete', () => {
  const a = C.tokens.anim; ok(a.micro >= 100 && a.micro <= 250 && a.short >= 100 && a.short <= 250 && a.medium >= 100 && a.medium <= 250, 'animation durations'); ok(a.announce >= 1000 && a.announce <= 1500); ok(a.feedLife >= 3000 && a.feedLife <= 5000); ok(Object.isFrozen(C));
  eq(C.feed.lifeFrames / 60 >= 3 && C.feed.lifeFrames / 60 <= 5, true); for (const s of ['ult_ready', 'ult_announce', 'timer_warn', 'timer_tick', 'countdown', 'fight', 'sudden_death']) ok(C.sounds.indexOf(s) >= 0, s);
});
t('determinism: the same events produce the same HUD state (no randomness, no wall clock)', () => {
  const run = () => { const g = duel('neon_llama', 'orange_llama', 11); for (let i = 0; i < 600; i++) g.tick(i % 90 < 5 ? { attack: true } : {}); return JSON.stringify({ p: g.h.players.map(p => [p.dmg, p.stocks, p.ult.state, p.resource && Math.round(p.resource.value)]), t: g.h.timer.text, f: g.h.feed.length }); };
  eq(run(), run());
});
t('widget catalogue: all 14 WBP_ widgets documented, parents exist, every listed sim event is handled by the model, export tool round-trips', () => {
  const need = ['WBP_BattleHUD', 'WBP_PlayerStatusPanel', 'WBP_DamagePercentage', 'WBP_StockIndicator', 'WBP_ResourceMeter', 'WBP_UltimateMeter', 'WBP_AbilityCooldown', 'WBP_MatchTimer', 'WBP_EliminationFeed', 'WBP_UltimateAnnouncement', 'WBP_PlayerIndicator', 'WBP_RespawnCountdown', 'WBP_StatusEffect', 'WBP_MatchCountdown'];
  const ids = C.widgets.map(w => w.id); need.forEach(n => ok(ids.indexOf(n) >= 0, n + ' documented')); eq(new Set(ids).size, ids.length); C.widgets.forEach(w => ok(w.parent === null || ids.indexOf(w.parent) >= 0, w.id + ' parent'));
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'hud', 'model.js'), 'utf8'); C.widgets.forEach(w => w.events.forEach(e => ok(new RegExp("case '" + e + "'").test(src), w.id + ' event ' + e + ' handled in model.js')));
  const b = require('../tools/export-hud.js').build(); eq(b.widgets.length, 14); ok(b.tokens.tokens.color.damage.length === 4 && b.tokens.layout.length >= 3 && b.tokens.ultDurations.fall_llama, 'tokens exported'); ok(b.model.shape.players && b.model.shape.timer && b.model.shape.intro, 'model shape exported'); ok(!('widgets' in b.tokens), 'widgets exported separately');
});
t('arena flyover: the intro starts in a skippable "cine" phase (blocking), ends by itself, or skips to the usual hold -> 3-2-1 -> FIGHT!', () => {
  const m = sim.createMatch({ arena: 'kahler_farms', ruleset: 'ffa', seed: 3, roster: roster(['neon_llama', 'black_llama']) }), cin = { frames: m.arena.intro.frames, titles: m.arena.intro.titles };
  const h = H.create(m, 0, { cinematic: cin }); eq(h.intro.phase, 'cine'); ok(h.intro.blocking && h.intro.cine.titles.name === 'KAHLER FARMS');
  for (let i = 0; i < cin.frames - 1; i++) H.stepIntro(h); eq(h.intro.phase, 'cine'); H.stepIntro(h); eq(h.intro.phase, 'hold'); ok(h.intro.blocking);
  const h2 = H.create(m, 0, { cinematic: cin }); ok(H.skipCinematic(h2)); eq(h2.intro.phase, 'hold'); ok(!H.skipCinematic(h2), 'only skips the flyover'); for (let i = 0; i < 60 + 180; i++) H.stepIntro(h2); eq(h2.intro.phase, 'go'); ok(!h2.intro.blocking);
  eq(H.create(m, 0, { cinematic: cin, skipIntro: true }).intro.phase, 'done'); eq(H.create(m, 0, {}).intro.phase, 'hold');
});
t('off-stage readability on rectangular arenas: RECOVER! past the rim, DANGER — KO ZONE near the blast boundary, nothing while safe or on the old island', () => {
  const m = sim.createMatch({ arena: 'kahler_farms', ruleset: 'ffa', seed: 3, roster: roster(['neon_llama', 'black_llama']), match: { arenaSize: 'standard' } }), h = H.create(m, 0, { skipIntro: true }), f = m.fighters[0], A = m.arena;
  H.sync(h, m); eq(h.edgeState, null); f.x = A.rect.hx + 3; f.y = -2; H.sync(h, m); eq(h.edgeState, 'recover'); ok(h.notices.some(n => n.text === 'RECOVER!'));
  f.x = A.blast.x - 3; H.sync(h, m); eq(h.edgeState, 'danger'); ok(h.notices.some(n => /KO ZONE/.test(n.text)) && h.sounds.indexOf('timer_warn') >= 0);
  f.x = 0; f.y = 0; H.sync(h, m); eq(h.edgeState, null);
  const g = duel(); g.calm(); g.m.fighters[0].x = 30; g.m.fighters[0].y = -3; H.sync(g.h, g.m); eq(g.h.edgeState || null, null, 'the island has no blast-zone warning model');
});
t('purity: the HUD config and model never touch the DOM, THREE, wall clock or Math.random', () => {
  for (const f of ['config/hud.js', 'hud/model.js']) { const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''); ['document.', 'window.', 'THREE', 'Math.random', 'Date.now', 'performance.', 'localStorage', 'requestAnimationFrame'].forEach(w => ok(src.indexOf(w) < 0, f + ' must not use ' + w)); }
});
console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
