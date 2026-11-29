/* ==== net/lockstep.js — online play: lobby model + host-relayed lockstep sessions (PURE) ====
   How online works (up to 8 players, one of them hosts):
     - Every player runs the SAME deterministic simulation from the same setup + seed. Only button presses travel over the network.
     - The host's game is the clock: every simulation frame it gathers the latest input of each remote player (a small queue per player,
       so a late packet just repeats that player's held buttons and never stalls the match), computes the CPU fighters, and sends the
       frame's complete input bundle to everyone. Everyone (the host too) steps the simulation with exactly that bundle.
     - Inputs are packed into small integer arrays (analog values quantised to 1/1000) so every machine reconstructs bit-identical intents.
     - Every HASH_EVERY frames clients send a state checksum. On a mismatch the host sends that player a full snapshot of its match
       state (about 10 KB) and their game snaps back into line (RESYNC), so a drift between browsers never ruins a match.
   Nothing here touches the network, timers or the DOM: a session is driven by tick calls and talks through an injected transport
   { send(peerId, msg), broadcast(msg), close(peerId) }. net/netplay.js wires that transport to WebRTC (PeerJS); tests use a fake one. */
(function () {
  const LR = globalThis.LR, sim = LR.sim;
  const net = LR.net = LR.net || {};
  net.PROTOCOL = 1;
  net.MAX_PLAYERS = 8;
  net.HASH_EVERY = 120;
  net.START_TIMEOUT = 60 * 20;              // host frames to wait for everyone's "loaded" before starting without them (as CPUs)

  /* ------------------------------------------------------------------ intents on the wire */
  const BITS = ['jump', 'attackPress', 'attackDown', 'shield', 'dodge', 'grab', 'slam', 'splash', 'special', 'special2', 'ranged', 'ultimate', 'taunt', 'rangedDown'];
  const TAPS = BITS.filter(k => k !== 'attackDown' && k !== 'shield' && k !== 'rangedDown').reduce((a, k) => a | (1 << BITS.indexOf(k)), 0);
  const AIM = 1 << BITS.length;
  const q = v => Math.round((isFinite(v) ? v : 0) * 1000);
  net.NEUTRAL = [0, 0, 0, 0, 0, 0];
  net.pack = function (n) {
    n = sim.cleanIntent(n); let bits = 0;
    for (let i = 0; i < BITS.length; i++) if (n[BITS[i]]) bits |= 1 << i;
    const a = n.aim; if (a) bits |= AIM;
    return [q(n.mx), q(n.mz), a ? q(a.x) : 0, a ? q(a.z) : 0, a ? q(a.y) : 0, bits];
  };
  net.unpack = function (p) {
    if (!Array.isArray(p) || p.length < 6) p = net.NEUTRAL;
    const n = sim.neutralIntent(), bits = p[5] | 0;
    n.mx = (p[0] | 0) / 1000; n.mz = (p[1] | 0) / 1000;
    for (let i = 0; i < BITS.length; i++) n[BITS[i]] = !!(bits & (1 << i));
    n.aim = bits & AIM ? { x: (p[2] | 0) / 1000, z: (p[3] | 0) / 1000, y: (p[4] | 0) / 1000 } : null;
    return n;
  };
  const sanitize = p => Array.isArray(p) && p.length === 6 && p.every(v => typeof v === 'number' && isFinite(v)) ? [Math.max(-1000, Math.min(1000, p[0] | 0)), Math.max(-1000, Math.min(1000, p[1] | 0)), Math.max(-1000, Math.min(1000, p[2] | 0)), Math.max(-1000, Math.min(1000, p[3] | 0)), Math.max(-1000, Math.min(1000, p[4] | 0)), (p[5] | 0) & ((AIM << 1) - 1)] : net.NEUTRAL.slice();

  /* per remote player on the host: inputs arrive with a sequence number; each frame takes one. Empty = repeat held buttons (taps never
     repeat); a backlog is drained two-at-a-time with taps OR-ed together, so a press is never lost and lag never stalls the match. */
  net.inputQueue = function () {
    let qd = [], lastSeq = -1, held = net.NEUTRAL.slice();
    return {
      push(seq, p) { seq = seq | 0; if (seq <= lastSeq) return false; lastSeq = seq; qd.push(sanitize(p)); if (qd.length > 30) qd = qd.slice(-30); return true; },
      take() {
        if (!qd.length) { const r = held.slice(); r[5] &= ~TAPS; return r; }
        let r = qd.shift();
        if (qd.length > 2) { const n = qd.shift(); r = [n[0], n[1], n[2], n[3], n[4], n[5] | (r[5] & TAPS)]; }
        held = r; return r.slice();
      },
      get backlog() { return qd.length; }
    };
  };

  /* order-independent cheap checksum of everything that matters (frame, rng, fighters, entities) */
  net.hash = function (m) {
    let h = 2166136261 >>> 0;
    const mix = v => { const s = typeof v === 'number' ? (Math.round(v * 1000) | 0) : (v ? 1 : 0); h ^= s; h = Math.imul(h, 16777619) >>> 0; };
    mix(m.frame); mix(m.rng.getState ? m.rng.getState() : 0); mix(m.entities.length);
    for (const f of m.fighters) { mix(f.x); mix(f.y); mix(f.z); mix(f.dmg); mix(f.stocks); mix(f.meter); mix(f.vx); mix(f.vz); }
    for (const e of m.entities) { mix(e.x); mix(e.z); }
    return h.toString(36);
  };

  /* ------------------------------------------------------------------ full-state snapshots (desync recovery)
     The match is plain data (no shared references) except its two seeded generators, whose states travel separately.
     Non-finite numbers survive the trip (JSON would turn Infinity into null). */
  const enc = (k, v) => k === 'rng' && typeof v === 'function' ? undefined : typeof v === 'number' && !isFinite(v) ? { $n: String(v) } : v;
  const dec = (k, v) => v && typeof v === 'object' && typeof v.$n === 'string' && Object.keys(v).length === 1 ? Number(v.$n) : v;
  net.snapshot = function (m) { return { f: m.frame, s: JSON.stringify(m, enc), r: m.rng.getState(), fr: m.farm && m.farm.rng && m.farm.rng.getState ? m.farm.rng.getState() : null }; };
  /* overwrite match m IN PLACE (the renderer and HUD keep their reference to it) */
  net.restore = function (m, snap) {
    const o = JSON.parse(snap.s, dec), rng = m.rng, frng = m.farm && m.farm.rng;
    for (const k of Object.keys(m)) if (k !== 'rng' && !(k in o)) delete m[k];
    for (const k of Object.keys(o)) m[k] = o[k];
    m.rng = rng; rng.setState(snap.r);
    if (m.farm) { m.farm.rng = frng || LR.rng(1); if (snap.fr != null) m.farm.rng.setState(snap.fr); }
    return m;
  };
  net.RESYNC_GAP = 300;                     // host frames between two snapshots to the same player

  net.roomCode = function (rnd) { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[Math.floor(rnd() * A.length) % A.length]; return s; };
  net.cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  net.cleanName = s => String(s || '').replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Llama';

  /* ------------------------------------------------------------------ lobby (host-owned, mirrored to clients) */
  const PLAY = () => LR.matchSetup.playable;
  const RULES = {
    lives: [1, 2, 3, 4, 5, 10], minutes: [3, 5, 6, 8, 10, 0], ultFreq: ['disabled', 'rare', 'standard', 'frequent', 'chaos'],
    hazards: ['off', 'farm'], arenaSize: ['auto', 'standard', 'compact'], cpus: [0, 1, 2, 3, 4, 5, 6, 7], cpuDifficulty: ['easy', 'normal', 'hard'], duplicates: [true, false]
  };
  net.RULES = RULES;
  net.createLobby = function (code, hostName, buildId) {
    return { code, buildId: buildId || '', protocol: net.PROTOCOL, players: [{ id: 'host', name: net.cleanName(hostName), character: 'random', ready: true, host: true, ping: 0 }],
      rules: { lives: 3, minutes: 6, ultFreq: 'standard', hazards: 'off', arenaSize: 'auto', cpus: 0, cpuDifficulty: 'normal', duplicates: true }, inMatch: false, round: 0 };
  };
  net.lobbyCount = L => L.players.length + Math.min(L.rules.cpus, net.MAX_PLAYERS - L.players.length);
  net.canStart = function (L) {
    if (net.lobbyCount(L) < 2) return 'Need at least 2 fighters (invite a friend or add CPUs)';
    const nr = L.players.filter(p => !p.ready).map(p => p.name); if (nr.length) return 'Waiting for: ' + nr.join(', ');
    if (!L.rules.duplicates) { const ch = L.players.map(p => p.character).filter(c => c !== 'random'); if (new Set(ch).size !== ch.length) return 'Two players picked the same llama (duplicates are off)'; }
    return null;
  };
  net.setRule = function (L, k, dir) {
    const o = RULES[k]; if (!o) return false; const i = o.indexOf(L.rules[k]);
    L.rules[k] = o[((i < 0 ? 0 : i) + (dir || 1) + o.length) % o.length];
    if (k === 'cpus' || k === 'arenaSize') L.rules.cpus = Math.min(L.rules.cpus, net.MAX_PLAYERS - L.players.length);
    return true;
  };
  /* the authoritative setup every machine builds the match from (random picks resolved here, once, by the host) */
  net.buildSetup = function (L, rnd) {
    const r = L.rules, taken = [], roster = [], names = [], owners = [];
    const pick = () => { let pool = r.duplicates ? PLAY() : PLAY().filter(id => taken.indexOf(id) < 0); if (!pool.length) pool = PLAY(); const c = pool[Math.floor(rnd() * pool.length) % pool.length]; taken.push(c); return c; };
    L.players.forEach(p => { if (p.character !== 'random') taken.push(p.character); });
    L.players.forEach(p => { const ch = p.character === 'random' || PLAY().indexOf(p.character) < 0 ? pick() : p.character; roster.push({ character: ch, controller: 'human', team: 0, name: p.name }); names.push(p.name); owners.push(p.id); });
    const cpus = Math.min(r.cpus, net.MAX_PLAYERS - L.players.length);
    for (let i = 0; i < cpus; i++) { roster.push({ character: pick(), controller: 'bot', team: 0, difficulty: r.cpuDifficulty, name: 'CPU ' + (roster.length + 1) }); names.push('CPU ' + roster.length); owners.push(null); }
    return { arena: 'kahler_farms', ruleset: 'ffa', mode: 'ffa', online: true, roster, names, owners, seed: (Math.floor(rnd() * 0x7fffffff) >>> 0) || 1,
      match: { preset: 'custom', lives: r.lives, minutes: r.minutes, ultFreq: r.ultFreq, power: 'standard', damagePct: 100, knockbackPct: 100, farmChaos: r.hazards === 'farm' ? 'normal' : 'off', arenaSize: r.arenaSize,
        friendlyFire: false, suddenDeath: true, respawnSeconds: 2, respawnInvSeconds: 2.5, props: true, keepMeterPct: 75, comeback: true } };      // the same defaults as an offline Free for All
  };

  /* ------------------------------------------------------------------ HOST session */
  /* opts: { transport, code, name, buildId, rnd, onChange(kind, data), botIntent(fighterId) -> packed } */
  net.createHost = function (opts) {
    const T = opts.transport, L = net.createLobby(opts.code, opts.name, opts.buildId);
    const peers = {};                        // peerId -> { queue, fid, loaded, hashes:{}, lastSeen }
    let match = null, setup = null, started = false, waitT = 0, hashes = {}, now = 0;
    const emit = (k, d) => { try { opts.onChange && opts.onChange(k, d); } catch (e) { /* UI errors never break the session */ } };
    const lobbyMsg = () => ({ t: 'lobby', lobby: L });
    const sync = () => { T.broadcast(lobbyMsg()); emit('lobby', L); };
    const H = {
      lobby: L, role: 'host', get setup() { return setup; }, get started() { return started; }, get inMatch() { return L.inMatch; },
      onMessage(from, msg) {
        if (!msg || typeof msg !== 'object') return; const P = peers[from];
        if (P) P.lastSeen = now;
        switch (msg.t) {
          case 'hello': {
            if (msg.protocol !== net.PROTOCOL || (L.buildId && msg.buildId !== L.buildId)) { T.send(from, { t: 'reject', reason: 'Different game version. Everyone needs to reload the page (Ctrl+F5) so you all run the same build.' }); T.close(from); return; }
            if (L.inMatch) { T.send(from, { t: 'reject', reason: 'A match is in progress. Try again when it ends.' }); T.close(from); return; }
            if (L.players.length >= net.MAX_PLAYERS) { T.send(from, { t: 'reject', reason: 'The lobby is full (8 players).' }); T.close(from); return; }
            if (L.players.some(p => p.id === from)) return;
            L.players.push({ id: from, name: net.cleanName(msg.name), character: 'random', ready: false, host: false, ping: 0 });
            L.rules.cpus = Math.min(L.rules.cpus, net.MAX_PLAYERS - L.players.length);
            peers[from] = { queue: net.inputQueue(), fid: -1, loaded: false, lastSeen: now };
            T.send(from, { t: 'welcome', you: from }); sync(); emit('joined', from); return;
          }
          case 'pick': { const p = L.players.find(x => x.id === from); if (!p || L.inMatch) return; if (msg.character === 'random' || PLAY().indexOf(msg.character) >= 0) { p.character = msg.character; sync(); } return; }
          case 'ready': { const p = L.players.find(x => x.id === from); if (!p || L.inMatch) return; p.ready = !!msg.on; sync(); return; }
          case 'name': { const p = L.players.find(x => x.id === from); if (!p) return; p.name = net.cleanName(msg.name); sync(); return; }
          case 'pong': { const p = L.players.find(x => x.id === from); if (p && typeof msg.ts === 'number') p.ping = Math.max(0, Math.round(now - msg.ts)); return; }
          case 'loaded': if (P) P.loaded = true; return;
          case 'in': if (P && started) P.queue.push(msg.s, msg.i); return;
          case 'hash': {
            if (!P || typeof msg.f !== 'number' || msg.f < (P.syncedAt || 0)) return; const mine = hashes[msg.f];
            if (mine && mine !== msg.h) {
              emit('desync', { peer: from, f: msg.f });
              if (match && (!P.lastSnap || match.frame - P.lastSnap >= net.RESYNC_GAP)) { P.lastSnap = match.frame; P.syncedAt = match.frame; T.send(from, Object.assign({ t: 'snap' }, net.snapshot(match))); emit('resync', { peer: from, f: match.frame }); }
            }
            return;
          }
          case 'bye': H.drop(from); return;
        }
      },
      /* a peer's connection closed (or it said bye) */
      drop(id) {
        const i = L.players.findIndex(p => p.id === id); if (i < 0) return;
        const name = L.players[i].name; L.players.splice(i, 1);
        const P = peers[id]; delete peers[id];
        if (L.inMatch && P && P.fid >= 0) { T.broadcast({ t: 'left', id: P.fid, name }); emit('left', { fid: P.fid, name }); }
        sync(); emit('dropped', { id, name });
      },
      setName(n) { L.players[0].name = net.cleanName(n); sync(); },
      pick(ch) { if (L.inMatch) return; L.players[0].character = ch; sync(); },
      setRule(k, dir) { if (L.inMatch) return false; const ok = net.setRule(L, k, dir); if (ok) sync(); return ok; },
      canStart: () => net.canStart(L),
      /* host pressed START: everyone loads the same setup; the match begins once all are loaded (or after a timeout) */
      start(rnd) {
        const err = net.canStart(L); if (err) return err;
        setup = net.buildSetup(L, rnd || opts.rnd || Math.random); L.inMatch = true; L.round++; started = false; waitT = 0; hashes = {};
        L.players.forEach((p, i) => { if (peers[p.id]) { peers[p.id].fid = i; peers[p.id].loaded = false; peers[p.id].queue = net.inputQueue(); } });
        for (const id in peers) T.send(id, { t: 'start', setup, you: peers[id].fid, round: L.round });
        sync(); emit('start', { setup, you: 0 }); return null;
      },
      /* host's own game finished building the match */
      loaded(m) { match = m; },
      /* called every host simulation tick while waiting: returns true once the match may begin */
      readyToGo() {
        if (started) return true; if (!match) return false; waitT++;
        const all = Object.keys(peers).every(id => peers[id].loaded || peers[id].fid < 0);
        if (all || waitT > net.START_TIMEOUT) {
          for (const id in peers) if (!peers[id].loaded && peers[id].fid >= 0) { const fid = peers[id].fid; T.send(id, { t: 'reject', reason: 'You took too long to load and were replaced by a CPU.' }); T.close(id); H.drop(id); emit('left', { fid }); }
          started = true; T.broadcast({ t: 'go' }); emit('go'); return true;
        }
        return false;
      },
      /* one simulation frame: build + broadcast the input bundle; the caller steps its own match with the returned bundle */
      frame(m, localPacked, isBot) {
        const ins = m.fighters.map(f => {
          if (!sim.alive(f)) return 0;
          if (f.id === 0) return localPacked || net.NEUTRAL;
          const owner = setup && setup.owners[f.id], P = owner && peers[owner];
          if (P && P.fid === f.id) return P.queue.take();
          return isBot(f.id) || net.NEUTRAL;                                  // CPUs and players who left (now CPUs) are computed by the host
        });
        T.broadcast({ t: 'fr', f: m.frame, ins });
        return ins;
      },
      /* after stepping: remember our checksum (for clients' reports) */
      afterStep(m) { if (m.frame % net.HASH_EVERY === 0) { hashes[m.frame] = net.hash(m); const old = m.frame - net.HASH_EVERY * 10; delete hashes[old]; } },
      endMatch() { if (!L.inMatch) return; L.inMatch = false; started = false; match = null; L.players.forEach(p => { p.ready = !!p.host; }); T.broadcast({ t: 'end' }); sync(); },
      /* wall-clock housekeeping (ms): pings, timeouts */
      tick(ms) {
        now += ms;
        if (Math.floor(now / 1000) !== Math.floor((now - ms) / 1000)) for (const id in peers) T.send(id, { t: 'ping', ts: now });
        for (const id in peers) if (now - peers[id].lastSeen > 15000) { T.close(id); H.drop(id); }
      },
      isRemoteHuman: fid => !!(setup && setup.owners[fid] && peers[setup.owners[fid]] && peers[setup.owners[fid]].fid === fid),
      close() { T.broadcast({ t: 'closed', reason: 'The host closed the lobby.' }); }
    };
    return H;
  };

  /* ------------------------------------------------------------------ CLIENT session */
  /* opts: { transport (send(msg) to host), name, buildId, onChange(kind, data) } */
  net.createClient = function (opts) {
    const T = opts.transport; let lobby = null, me = null, setup = null, you = -1, seq = 0, frames = {}, next = 0, started = false, ended = false, snap = null;
    const emit = (k, d) => { try { opts.onChange && opts.onChange(k, d); } catch (e) { /* UI errors never break the session */ } };
    const C = {
      role: 'client', get lobby() { return lobby; }, get me() { return me; }, get setup() { return setup; }, get you() { return you; }, get started() { return started; },
      hello() { T.send({ t: 'hello', protocol: net.PROTOCOL, buildId: opts.buildId || '', name: net.cleanName(opts.name) }); },
      onMessage(msg) {
        if (!msg || typeof msg !== 'object') return;
        switch (msg.t) {
          case 'welcome': me = msg.you; emit('welcome', me); return;
          case 'lobby': lobby = msg.lobby; emit('lobby', lobby); return;
          case 'reject': emit('reject', msg.reason || 'Refused by the host'); return;
          case 'closed': emit('closed', msg.reason || 'The host left'); return;
          case 'ping': T.send({ t: 'pong', ts: msg.ts }); return;
          case 'start': setup = msg.setup; you = msg.you | 0; frames = {}; next = 0; seq = 0; started = false; ended = false; snap = null; emit('start', { setup, you }); return;
          case 'snap': if (typeof msg.f === 'number' && typeof msg.s === 'string') { snap = msg; emit('desync', msg.f); } return;
          case 'go': started = true; emit('go'); return;
          case 'fr': if (typeof msg.f === 'number' && msg.f >= next && Array.isArray(msg.ins)) frames[msg.f] = msg.ins.map(p => p === 0 ? 0 : sanitize(p)); return;
          case 'left': emit('left', { fid: msg.id, name: msg.name }); return;
          case 'desync': emit('desync', msg.f); return;
          case 'end': ended = true; emit('end'); return;
        }
      },
      pick(ch) { T.send({ t: 'pick', character: ch }); },
      ready(on) { T.send({ t: 'ready', on: !!on }); },
      setName(n) { T.send({ t: 'name', name: net.cleanName(n) }); },
      loaded() { T.send({ t: 'loaded' }); },
      sendInput(packed) { if (started) T.send({ t: 'in', s: seq++, i: packed }); },
      /* frames received and not yet stepped */
      available() { if (snap) return 2; let n = 0; while (frames[next + n]) n++; return n; },
      /* the next bundle to step (in order), or null */
      pull(m) {
        if (snap && m) {                                                          // the host's exact state: jump to it, drop bundles it already covers
          if (m.frame <= snap.f) { net.restore(m, snap); for (const k in frames) if (+k < snap.f) delete frames[k]; next = snap.f; emit('resynced', snap.f); }
          snap = null;
        }
        if (m && m.frame !== next) next = m.frame; const b = frames[next]; if (!b) return null; delete frames[next]; next++; return b;
      },
      get pendingSnap() { return !!snap; },
      afterStep(m) { if (m.frame % net.HASH_EVERY === 0) T.send({ t: 'hash', f: m.frame, h: net.hash(m) }); },
      leave() { T.send({ t: 'bye' }); }
    };
    return C;
  };

  /* intents for sim.step from a bundle (same on every machine) */
  net.intentsFrom = function (m, ins) { const it = {}; for (const f of m.fighters) if (ins[f.id]) it[f.id] = net.unpack(ins[f.id]); return it; };
})();
