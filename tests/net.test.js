/* Online play (net/lockstep.js) over a FAKE network: a host and up to 7 clients, each with its own copy of the match, messages delivered
   with latency + jitter (+ a burst of loss-like delay). Checks: every machine's simulation stays bit-identical to the host's for the
   whole match, presses are never lost, a player leaving turns into a CPU, lobby rules (full, version, in-match) and the intent codec. */
const { load } = require('./harness.js');
const LR = load(), sim = LR.sim, net = LR.net;
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? '  ' + extra : '')); } };
const rngOf = s => LR.rng(s);

/* ---- codec ---- */
{
  const n = Object.assign(sim.neutralIntent(), { mx: .6, mz: -.8, jump: true, shield: true, ultimate: true, aim: { x: .3141592, z: -.95, y: .2 } });
  const p = net.pack(n), u = net.unpack(p), p2 = net.pack(u);
  ok('pack -> unpack -> pack is stable (bit-identical on every machine)', JSON.stringify(p) === JSON.stringify(p2), JSON.stringify([p, p2]));
  ok('unpack restores buttons, movement and aim', u.jump && u.shield && u.ultimate && !u.dodge && Math.abs(u.mx - .6) < .002 && Math.abs(u.aim.x - .314) < .002);
  ok('garbage input becomes neutral', JSON.stringify(net.pack(net.unpack('x'))) === JSON.stringify(net.NEUTRAL));
  const Q = net.inputQueue(); Q.push(0, net.pack(Object.assign(sim.neutralIntent(), { jump: true, mx: 1 })));
  const a = net.unpack(Q.take()), b = net.unpack(Q.take());
  ok('input queue: a press is used once, then held movement repeats without the press', a.jump && !b.jump && b.mx === 1);
  for (let i = 1; i <= 8; i++) Q.push(i, net.pack(Object.assign(sim.neutralIntent(), { dodge: i === 3 })));
  let saw = 0; for (let i = 0; i < 8; i++) if (net.unpack(Q.take()).dodge) saw++;
  ok('input queue: a backlog drains faster but never drops a press', saw === 1 && Q.backlog === 0, 'saw ' + saw + ' backlog ' + Q.backlog);
  ok('input queue: duplicate / old packets are ignored', Q.push(5, net.NEUTRAL) === false);
}

/* ---- fake network ---- */
function network(seed) {
  const r = rngOf(seed); let t = 0; const q = [];
  return {
    get t() { return t; },
    sendJSON(fn, msg, base) { const lat = base + r() * 25 + (r() < .02 ? 120 : 0), copy = JSON.stringify(msg); const prev = q.length ? q[q.length - 1] : null; q.push({ at: Math.max(t + lat, 0), fn: () => fn(JSON.parse(copy)), seq: q.length }); },
    advance(ms) { t += ms; q.sort((a, b) => a.at - b.at || a.seq - b.seq); while (q.length && q[0].at <= t) q.shift().fn(); }
  };
}
/* ordered delivery per link (WebRTC reliable channels are ordered): each link keeps a running "not before" time */

function setupGame(nClients, o) {
  o = o || {};
  const N = network(o.seed || 9), base = o.latency == null ? 40 : o.latency;
  const ordered = {};                                        // per directed link: deliver in order
  const sendOrdered = (key, fn, msg) => { const L = ordered[key] || (ordered[key] = { last: 0 }); const r = Math.random(); const at = Math.max(L.last, N.t + base + (o.jitter == null ? 25 : o.jitter) * ((key.length * 7919 + N.t * 13) % 97) / 97); L.last = at; const copy = JSON.stringify(msg); pending.push({ at, fn: () => fn(JSON.parse(copy)), k: seqN++ }); };
  let pending = [], seqN = 0, now = 0;
  const flush = ms => { now += ms; pending.sort((a, b) => a.at - b.at || a.k - b.k); while (pending.length && pending[0].at <= now) pending.shift().fn(); };
  Object.defineProperty(N, 't', { get: () => now });
  const clients = {}, closed = {};
  const hostT = { send(id, msg) { if (clients[id] && !closed[id]) sendOrdered('h>' + id, m => clients[id].s.onMessage(m), msg); }, broadcast(msg) { for (const id in clients) hostT.send(id, msg); }, close(id) { closed[id] = true; } };
  const hostEvents = [];
  const host = net.createHost({ transport: hostT, code: 'ABCDE', name: 'Host', buildId: 'b1', rnd: rngOf(5), onChange: (k, d) => hostEvents.push(k) });
  for (let i = 0; i < nClients; i++) {
    const id = 'p' + i, ev = [];
    const s = net.createClient({ transport: { send: msg => { if (!closed[id]) sendOrdered(id + '>h', m => host.onMessage(id, m), msg); } }, name: 'Friend ' + i, buildId: o.badBuild === i ? 'zzz' : 'b1', onChange: (k, d) => ev.push([k, d]) });
    clients[id] = { s, ev, id };
  }
  return { N, host, hostEvents, clients, closed, flush, get now() { return now; } };
}

/* drive a full online match; each machine runs its own loop at ~60 Hz with its own render jitter */
function play(G, o) {
  o = o || {};
  const ids = Object.keys(G.clients);
  ids.forEach(id => G.clients[id].s.hello()); G.flush(400);
  const chars = LR.matchSetup.playable;
  ids.forEach((id, i) => { G.clients[id].s.pick(chars[(i + 3) % chars.length]); G.clients[id].s.ready(true); }); G.host.pick('blue_llama');
  if (o.cpus) for (let k = 0; k < o.cpus; k++) G.host.setRule('cpus', 1);
  G.host.setRule('lives', -1); G.host.setRule('lives', -1);           // 3 -> 1 life: shorter test matches
  G.flush(400);
  const err = G.host.start(rngOf(77)); if (err) return { err };
  G.flush(400);
  const setup = G.host.setup, mk = su => sim.createMatch(Object.assign({}, su, { seed: su.seed }));
  const H = { m: mk(setup), brains: {} }; G.host.loaded(H.m);
  setup.roster.forEach((r, i) => { if (r.controller === 'bot') H.brains[i] = LR.ai.createBrain(LR.characters.get(r.character).ai, setup.seed + i * 977, r.difficulty); });
  const C = {}; ids.forEach(id => { const c = G.clients[id]; if (!c.s.setup) return; C[id] = { m: mk(c.s.setup), fid: c.s.you, brain: LR.ai.createBrain(LR.characters.get(c.s.setup.roster[c.s.you].character).ai, 1234 + c.s.you, 'hard'), hashes: {}, presses: 0 }; c.s.loaded(); });
  G.flush(400);
  /* the "humans" are played by AI brains running on their own machine (realistic, varied inputs) */
  const hostBrain = LR.ai.createBrain(LR.characters.get(setup.roster[0].character).ai, 99, 'hard');
  const hostHashes = {}; let frames = 0, sentPresses = {}, leftAt = o.leaveAt || -1, leaver = o.leaver;
  for (let tick = 0; tick < (o.maxTicks || 60 * 200) && !H.m.over; tick++) {
    if (G.host.readyToGo()) {
      const f0 = H.m.fighters[0], local = sim.alive(f0) ? net.pack(hostBrain.think(H.m, f0)) : net.NEUTRAL;
      const ins = G.host.frame(H.m, local, fid => H.brains[fid] && sim.alive(H.m.fighters[fid]) ? net.pack(H.brains[fid].think(H.m, H.m.fighters[fid])) : null);
      sim.step(H.m, net.intentsFrom(H.m, ins)); H.m.events.length = 0; G.host.afterStep(H.m); hostHashes[H.m.frame] = net.hash(H.m); frames++;
    }
    for (const id in C) {
      const c = G.clients[id], X = C[id]; if (!c.s.started || G.closed[id]) continue;
      if (frames === leftAt && id === leaver) { c.s.leave(); G.closed[id] = true; continue; }
      const f = X.m.fighters[X.fid], intent = sim.alive(f) ? X.brain.think(X.m, f) : sim.neutralIntent();
      if (intent.jump) X.presses++;
      c.s.sendInput(net.pack(intent));
      const steps = tick % 7 === 3 ? 0 : tick % 7 === 4 ? 2 : 1;   // uneven local frame pacing
      for (let k = 0; k < steps + Math.max(0, c.s.available() - 3); k++) { const b = c.s.pull(X.m); if (!b) break; sim.step(X.m, net.intentsFrom(X.m, b)); X.m.events.length = 0; c.s.afterStep(X.m); X.hashes[X.m.frame] = net.hash(X.m); if (o.corrupt && o.corrupt.id === id && X.m.frame === o.corrupt.frame) { X.m.fighters[0].dmg += 37; X.m.fighters[0].x += 1.5; X.m.rng(); } }
    }
    G.host.tick(1000 / 60); G.flush(1000 / 60);
  }
  for (let k = 0; k < 120; k++) { for (const id in C) { const c = G.clients[id], X = C[id]; if (G.closed[id]) continue; let b; while ((b = c.s.pull(X.m))) { sim.step(X.m, net.intentsFrom(X.m, b)); X.m.events.length = 0; X.hashes[X.m.frame] = net.hash(X.m); } } G.flush(1000 / 60); }
  return { H, C, hostHashes, frames, setup };
}

/* ---- 1. a full 8-player match (7 friends) with latency + jitter: every machine identical, start to finish ---- */
{
  const G = setupGame(7, { latency: 45, jitter: 35 });
  const R = play(G, { maxTicks: 60 * 240 });
  ok('8 players joined the lobby', G.host.lobby.players.length === 8, G.host.lobby.players.length + ' players');
  ok('the match ran (' + R.frames + ' frames) and ended', R.frames > 600 && R.H.m.over, 'over=' + R.H.m.over);
  let bad = [];
  for (const id in R.C) { const X = R.C[id]; let compared = 0, diff = 0; for (const f in X.hashes) { if (R.hostHashes[f]) { compared++; if (R.hostHashes[f] !== X.hashes[f]) diff++; } } if (!compared || diff) bad.push(id + ' compared ' + compared + ' diff ' + diff); }
  ok('every client simulation is identical to the host on every frame', !bad.length, bad.join(' | '));
  ok('every client reached the same result', Object.values(R.C).every(X => X.m.over && JSON.stringify(X.m.result) === JSON.stringify(R.H.m.result)));
  ok('no desync reported', G.hostEvents.indexOf('desync') < 0);
  const names = R.setup.names; ok('player names travel with the setup', names[0] === 'Host' && names[1] === 'Friend 0');
}

/* ---- 1b. a client drifts out of sync (simulated: its state is corrupted mid-match): the host detects it and sends a snapshot,
   the client snaps back and is identical again for the rest of the match ---- */
{
  const G = setupGame(2, { latency: 60, jitter: 30, seed: 11 });
  const R = play(G, { maxTicks: 60 * 200, corrupt: { id: 'p0', frame: 500 } });
  const X = R.C.p0, ev = G.clients.p0.ev.map(e => e[0]);
  ok('host noticed the drift and sent a re-sync snapshot', G.hostEvents.indexOf('resync') >= 0, G.hostEvents.join(','));
  ok('the drifting client applied it', ev.indexOf('resynced') >= 0, ev.join(','));
  const at = (G.clients.p0.ev.find(e => e[0] === 'resynced') || [0, 1e9])[1];
  let compared = 0, diff = 0; for (const f in X.hashes) if (+f > at && R.hostHashes[f]) { compared++; if (R.hostHashes[f] !== X.hashes[f]) diff++; }
  ok('after the re-sync it is identical to the host on every frame (' + compared + ' frames compared)', compared > 300 && diff === 0, 'diff ' + diff);
  ok('...and reaches the same result', X.m.over && JSON.stringify(X.m.result) === JSON.stringify(R.H.m.result));
  const Y = R.C.p1; let d2 = 0; for (const f in Y.hashes) if (R.hostHashes[f] && R.hostHashes[f] !== Y.hashes[f]) d2++;
  ok('the other client was never affected', d2 === 0);
  const m = sim.createMatch(Object.assign({}, R.setup)); for (let i = 0; i < 400; i++) sim.step(m, {}); const snap = net.snapshot(m); const m2 = sim.createMatch(Object.assign({}, R.setup)); net.restore(m2, snap);
  for (let i = 0; i < 300; i++) { sim.step(m, {}); sim.step(m2, {}); }
  ok('snapshot -> restore reproduces the exact match (' + (snap.s.length / 1024).toFixed(1) + ' KB)', net.hash(m) === net.hash(m2) && JSON.stringify(m.fighters) === JSON.stringify(m2.fighters));
}

/* ---- 2. high latency + a player leaving mid-match: the match continues identically, the leaver becomes a CPU ---- */
{
  const G = setupGame(3, { latency: 120, jitter: 60, seed: 3 });
  const R = play(G, { maxTicks: 60 * 120, leaveAt: 600, leaver: 'p1' });
  ok('host saw the player leave', G.hostEvents.indexOf('left') >= 0);
  const fidLeft = R.setup.owners.indexOf('p1');
  ok('the leaver is replaced (lobby shrinks, fighter keeps playing as a CPU)', G.host.lobby.players.length === 3 && fidLeft > 0);
  let bad = []; for (const id in R.C) { if (id === 'p1') continue; const X = R.C[id]; for (const f in X.hashes) if (R.hostHashes[f] && R.hostHashes[f] !== X.hashes[f]) { bad.push(id + '@' + f); break; } }
  ok('remaining players stay identical after someone leaves', !bad.length, bad.join(' '));
}

/* ---- 3. CPUs filling the lobby + lobby rules ---- */
{
  const G = setupGame(1, { seed: 4 });
  const R = play(G, { cpus: 3, maxTicks: 60 * 60 });
  ok('CPUs fill extra slots (2 players + 3 CPUs = 5 fighters)', R.setup.roster.length === 5 && R.setup.roster.filter(r => r.controller === 'bot').length === 3);
  let diff = 0; const X = R.C.p0; for (const f in X.hashes) if (R.hostHashes[f] && R.hostHashes[f] !== X.hashes[f]) diff++;
  ok('CPU fighters (computed by the host) are identical everywhere', diff === 0);
}
{
  const G = setupGame(8, { seed: 5 });
  Object.keys(G.clients).forEach(id => G.clients[id].s.hello()); G.flush(500); G.flush(500);
  ok('a 9th player is refused: the lobby is full', G.clients.p7.ev.some(e => e[0] === 'reject') && G.host.lobby.players.length === 8);
  const G2 = setupGame(2, { badBuild: 1, seed: 6 }); Object.keys(G2.clients).forEach(id => G2.clients[id].s.hello()); G2.flush(500); G2.flush(500);
  ok('a player on a different game version is refused with a reload hint', G2.clients.p1.ev.some(e => e[0] === 'reject' && /reload/i.test(e[1])) && G2.host.lobby.players.length === 2);
  const G3 = setupGame(1, { seed: 7 }); G3.clients.p0.s.hello(); G3.flush(300);
  ok('start is blocked until everyone is ready', /Waiting for/.test(G3.host.start()));
  G3.clients.p0.s.ready(true); G3.flush(300); ok('start works once ready', G3.host.start() === null);
}
{
  const L = net.createLobby('X', 'h', 'b'); L.rules.cpus = 0;
  ok('a lone host cannot start without a friend or a CPU', /at least 2/.test(net.canStart(L)));
  net.setRule(L, 'cpus', 1); ok('...but can play against CPUs', net.canStart(L) === null);
  ok('room codes avoid look-alike characters', /^[A-HJ-NP-Z2-9]{5}$/.test(net.roomCode(Math.random)));
  ok('names are cleaned', net.cleanName('<b>  Matt   </b>') === 'bMatt /b'.replace(' ', '  ').replace('  ', ' ') || net.cleanName('<b>Matt</b>') === 'bMatt/b');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
