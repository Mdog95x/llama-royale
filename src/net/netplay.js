/* ==== net/netplay.js — the real network for online play: WebRTC peer-to-peer through PeerJS (BROWSER) ====
   The host opens a PeerJS peer named "llama-royale-<ROOM CODE>"; friends connect to it by code. PeerJS's free public broker only
   introduces the browsers to each other (and relays through its TURN server when a direct link is impossible); after that, game
   traffic goes straight between players. The lockstep logic itself lives in net/lockstep.js (pure, tested with a fake network).
   The PeerJS library is loaded on demand from a CDN the first time someone opens ONLINE, so offline play never depends on it. */
(function () {
  const LR = globalThis.LR, net = LR.net;
  const PREFIX = 'llama-royale-', LIB = ['https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'];
  let libP = null;
  function loadLib() {
    if (globalThis.Peer) return Promise.resolve(globalThis.Peer);
    if (libP) return libP;
    libP = new Promise((res, rej) => {
      let i = 0;
      const tryNext = () => {
        if (i >= LIB.length) { libP = null; rej(new Error('Could not load the online library. Check your internet connection.')); return; }
        const s = document.createElement('script'); s.src = LIB[i++]; s.async = true; s.crossOrigin = 'anonymous';
        s.onload = () => globalThis.Peer ? res(globalThis.Peer) : tryNext(); s.onerror = () => { s.remove(); tryNext(); };
        document.head.appendChild(s);
      };
      tryNext();
    });
    return libP;
  }
  const friendly = e => {
    const t = e && (e.type || e.message || String(e));
    if (/peer-unavailable|Could not connect to peer/i.test(t)) return 'No lobby with that code. Check the code with your host.';
    if (/network|server-error|socket/i.test(t)) return 'Could not reach the online service. Check your internet connection and try again.';
    if (/browser-incompatible/i.test(t)) return 'This browser does not support online play. Try Chrome, Edge or Firefox.';
    return 'Connection problem: ' + t;
  };

  LR.netplay = {
    prefix: PREFIX,
    /* HOST: resolves with { session, code, close() } */
    host(o) {
      return loadLib().then(Peer => new Promise((resolve, reject) => {
        let tries = 0, done = false;
        const attempt = () => {
          const code = net.roomCode(Math.random), peer = new Peer(PREFIX + code, { debug: 0 }), conns = {};
          const transport = {
            send(id, msg) { const c = conns[id]; if (c && c.open) { try { c.send(msg); } catch (e) { /* closing */ } } },
            broadcast(msg) { for (const id in conns) transport.send(id, msg); },
            close(id) { const c = conns[id]; if (c) setTimeout(() => { try { c.close(); } catch (e) { /* gone */ } }, 300); }
          };
          const session = net.createHost({ transport, code, name: o.name, buildId: LR.buildId || '', rnd: Math.random, onChange: o.onChange });
          peer.on('open', () => { done = true; resolve({ session, code, close() { try { session.close(); } catch (e) { /* ignore */ } setTimeout(() => { try { peer.destroy(); } catch (e) { /* ignore */ } }, 200); }, peer }); });
          peer.on('connection', c => {
            c.on('open', () => { conns[c.peer] = c; });
            c.on('data', d => { try { session.onMessage(c.peer, d); } catch (e) { console.error('[net] host message', e); } });
            c.on('close', () => { delete conns[c.peer]; session.drop(c.peer); });
            c.on('error', () => { delete conns[c.peer]; session.drop(c.peer); });
          });
          peer.on('error', e => {
            if (!done && e && e.type === 'unavailable-id' && tries++ < 5) { try { peer.destroy(); } catch (x) { /* ignore */ } attempt(); return; }
            if (!done) { done = true; try { peer.destroy(); } catch (x) { /* ignore */ } reject(new Error(friendly(e))); return; }
            if (o.onChange) o.onChange('neterror', friendly(e));
          });
          peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* the broker link only matters for new joiners */ } });
        };
        attempt();
      }));
    },
    /* CLIENT: resolves with { session, close() } once connected and welcomed */
    join(o) {
      const code = net.cleanCode(o.code);
      if (code.length !== 5) return Promise.reject(new Error('Room codes are 5 letters/numbers.'));
      return loadLib().then(Peer => new Promise((resolve, reject) => {
        let done = false, conn = null;
        const peer = new Peer({ debug: 0 });
        const fail = msg => { if (done) return; done = true; clearTimeout(to); try { peer.destroy(); } catch (e) { /* ignore */ } reject(new Error(msg)); };
        const to = setTimeout(() => fail('Could not reach the lobby (timed out). Check the code, or ask the host to check their connection.'), 15000);
        const session = net.createClient({ transport: { send(msg) { if (conn && conn.open) { try { conn.send(msg); } catch (e) { /* closing */ } } } }, name: o.name, buildId: LR.buildId || '',
          onChange(k, d) {
            if (!done && k === 'reject') { fail(d); return; }
            if (!done && k === 'welcome') { done = true; clearTimeout(to); resolve({ session, code, close() { try { session.leave(); } catch (e) { /* ignore */ } setTimeout(() => { try { peer.destroy(); } catch (e) { /* ignore */ } }, 200); }, peer }); }
            if (o.onChange) o.onChange(k, d);
          } });
        peer.on('open', () => {
          conn = peer.connect(PREFIX + code, { serialization: 'json', reliable: true });
          conn.on('open', () => session.hello());
          conn.on('data', d => { try { session.onMessage(d); } catch (e) { console.error('[net] client message', e); } });
          conn.on('close', () => { if (!done) fail('The host closed the connection.'); else if (o.onChange) o.onChange('closed', 'Lost connection to the host.'); });
          conn.on('error', e => { if (!done) fail(friendly(e)); });
        });
        peer.on('error', e => { if (!done) fail(friendly(e)); else if (o.onChange) o.onChange('neterror', friendly(e)); });
      }));
    }
  };
})();
