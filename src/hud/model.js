/* ==== hud/model.js — centralized battle-HUD data model (PURE: no THREE, no DOM, no Math.random) ====
   `LR.hud` turns match state + sim events into a plain data object (`h`) that ANY renderer draws: the browser DOM
   widgets (ui/battlehud.js) today, Unreal UMG widgets later (UNREAL_MIGRATION.md §4g). Nothing here knows how it is drawn.
     const h = LR.hud.create(m, localId, {names, teams, mode, arenaName, round, rounds})
     LR.hud.onEvents(h, m, events)   // event-driven: hits, KOs, respawns, ultimates, warnings, sudden death ...
     LR.hud.sync(h, m)               // state pull every frame: damage, stocks, resource, ult, cooldowns, timer; decays timers
     LR.hud.stepIntro(h)             // 3-2-1-FIGHT! state machine (`h.intro.blocking` = the sim should wait)
     LR.hud.drain(h)                 // returns + clears the sound ids queued since the last call
   Character data (name, colour, ult name, resource meter, cooldown labels) comes from the character definition. */
(function () {
  const LR = globalThis.LR, C = LR.hudConfig, sim = LR.sim, T = C.tokens, hud = LR.hud = {};
  const hex = n => typeof n === 'string' ? n : '#' + (n >>> 0).toString(16).padStart(6, '0');
  const sec = fr => Math.ceil(Math.max(0, fr) / 60);
  const dec = fr => (Math.max(0, fr) / 60).toFixed(1);

  hud.damageTier = d => { d = Math.round(d); const t = C.damage.tiers; return d >= t[3] ? 3 : d >= t[2] ? 2 : d >= t[1] ? 1 : 0; };
  hud.fmtTime = fr => { const s = sec(fr); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const push = (h, id) => { if (h.sounds.length < 12) h.sounds.push(id); };
  const teamOf = (h, id) => h.teams ? (h.teams[id] != null ? h.teams[id] : null) : null;

  hud.layout = function (count, opts) {
    const o = opts || {}, n = Math.max(1, count | 0), r = C.layout.find(x => n <= x.max) || C.layout[C.layout.length - 1];
    const wide = (o.aspect || 16 / 9) >= 2.2;                                               // ultrawide: keep panels in the centre 16:9 safe area
    return { count: n, size: r.size, cols: r.cols, localSize: n >= 5 ? 'large' : r.size, safeMargin: T.space.safeMargin, centreWidth: wide ? 16 / 9 / (o.aspect) : 1 };
  };

  hud.setDevice = (h, dev) => { h.device = C.inputLabels[dev] ? dev : 'keyboard'; };
  /* `hud.labelOverrides` (action -> text) carries the player's REBOUND keys so every prompt follows the bindings (keyboard device only) */
  hud.inputLabel = (h, action) => (h.device === 'keyboard' && hud.labelOverrides && hud.labelOverrides[action]) || (C.inputLabels[h.device] || C.inputLabels.keyboard)[action] || '';

  /* ---- build ---- */
  function build(h, m, f, i) {
    const def = LR.characters.get(f.character), local = f.id === h.localId;
    return { id: f.id, index: i, character: f.character, characterName: def.name, name: (h.names && h.names[f.id]) || def.name, tag: local ? 'YOU' : 'P' + (i + 1), local,
      color: hex(LR.accentOf(def)), portrait: def.portrait || f.character, shape: C.shapes[i % C.shapes.length], team: teamOf(h, f.id), ultName: (def.ultimate && def.ultimate.name) || 'Ultimate',
      dmg: Math.round(f.dmg), tier: hud.damageTier(f.dmg), pulseT: 0, stocks: f.stocks, maxStocks: Math.max(1, f.stocks), lostT: 0, flashT: 0, unlimited: false, finalLife: false, eliminated: false,
      respawn: null, invuln: null, invulnKind: null, resource: null, ult: { state: 'charging', pct: 0, ready: false, active: false, elapsed: 0, total: 0, remaining: 0, remainingSec: 0, pctLeft: 0, cooldownSec: 0, label: '', readyT: 0 },
      abilities: [], status: [], sd: false, prevMeterReady: false };
  }
  hud.create = function (m, localId, opts) {
    const o = opts || {}, h = { localId, frame: m.frame, device: 'keyboard', mode: o.mode || 'FREE FOR ALL', round: o.round || null, rounds: o.rounds || null, arena: o.arenaName || (m.arena && m.arena.name) || '',
      names: o.names || null, teams: o.teams || null, players: [], by: {}, feed: [], announce: { current: null, queue: [] }, notices: [], floats: [], combo: { n: 0, t: 0, dmg: 0, shown: 0 },
      banners: { final: null, sudden: null }, warnings: [], edge: { color: null, intensity: 0, kind: null }, respawn: null, sounds: [], over: null, hits: {}, lastKoFrame: {},
      timer: { text: '', frames: 0, state: 'normal', warn: false, last: false, sudden: false, untimed: false, tickSec: -1, label: '', sdText: '' },
      intro: { phase: o.skipIntro ? 'done' : (o.cinematic ? 'cine' : 'hold'), t: 0, n: 3, blocking: !o.skipIntro, active: !o.skipIntro, roster: [], cine: o.cinematic && !o.skipIntro ? { frames: o.cinematic.frames, titles: o.cinematic.titles } : null }, ultHud: [], settings: null };
    m.fighters.forEach((f, i) => { const p = build(h, m, f, i); h.players.push(p); h.by[f.id] = p; });
    h.intro.roster = h.players.map(p => ({ id: p.id, name: p.name, character: p.characterName, color: p.color, portrait: p.portrait, shape: p.shape, team: p.team }));
    h.order = hud.order(h); hud.sync(h, m); return h;
  };
  /* panel order: local team (or local) first, then other teams / players; teammates grouped */
  hud.order = function (h) {
    const ps = h.players.slice(), lp = h.by[h.localId], lt = lp ? lp.team : null;
    const gk = p => p.team == null ? 100 + p.index : p === lp ? -2 : (lt != null && p.team === lt) ? -1 : p.team;
    const key = p => [p.team == null ? (p === lp ? -1 : p.index) : (lt != null && p.team === lt ? -1 : p.team), p === lp ? 0 : 1, p.index];
    ps.sort((a, b) => { const x = key(a), y = key(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; });
    return ps.map(p => p.id);
  };
  hud.groups = function (h) { const g = []; hud.order(h).forEach(id => { const p = h.by[id], k = p.team == null ? 'p' + p.id : 't' + p.team; let grp = g[g.length - 1]; if (!grp || grp.key !== k) g.push(grp = { key: k, team: p.team, ids: [] }); grp.ids.push(id); }); return g; };

  /* ---- events ---- */
  const notice = (h, text, kind, color, frames) => { h.notices.push({ text, kind, color: color || T.color.text, t: frames || C.notice.frames, max: frames || C.notice.frames }); if (h.notices.length > 3) h.notices.shift(); };
  hud.onEvents = function (h, m, events) {
    const L = h.localId, F = C.feed;
    for (const e of events) {
      switch (e.type) {
        case 'net_notice': notice(h, e.text, 'info', e.color, e.frames || 180); break;          // online messages (a player left, out of sync...) injected by main.js, never by the simulation
        case 'hit': {
          const v = h.by[e.target], a = e.attacker != null ? h.by[e.attacker] : null; if (!v) break;
          if (e.attacker != null && e.attacker !== e.target && e.damage > 0) { (h.hits[e.target] = h.hits[e.target] || []).push({ id: e.attacker, f: m.frame }); if (h.hits[e.target].length > 12) h.hits[e.target].shift(); }
          if (e.damage > 0 && !e.shielded) { v.pulseT = 10;
            if (e.attacker === L && e.target !== L) { h.combo.n++; h.combo.t = C.notice.comboWindow; h.combo.dmg += e.damage; if (h.combo.n >= C.notice.comboMin) h.combo.shown = h.combo.n; }
            if (e.target === L) h.combo.n = 0;
            if (e.damage >= 1) h.floats.push({ x: e.x, y: e.y, z: e.z, text: String(Math.round(e.damage)), mine: e.attacker === L, taken: e.target === L, heavy: e.strength === 'heavy', t: C.notice.floatFrames, max: C.notice.floatFrames });
            if (h.floats.length > C.notice.floatMax) h.floats.shift(); }
          break;
        }
        case 'ko': {
          const v = h.by[e.id]; if (!v) break;
          const prior = (h.hits[e.id] || []).filter(x => m.frame - x.f <= F.assistWindow && x.id !== e.by), seen = {}, assists = [];
          for (let i = prior.length - 1; i >= 0; i--) if (!seen[prior[i].id]) { seen[prior[i].id] = 1; assists.push(prior[i].id); }
          const kind = e.by == null ? 'env' : e.by === e.id ? 'self' : 'ko';
          h.feed.push({ kind, killer: kind === 'ko' ? e.by : null, victim: e.id, assists: kind === 'ko' ? assists.slice(0, 2) : [], t: F.lifeFrames, max: F.lifeFrames, stocksLeft: e.stocksLeft }); while (h.feed.length > F.max) h.feed.shift();
          h.hits[e.id] = []; h.lastKoFrame[e.id] = m.frame; v.lostT = 40; v.flashT = 24; v.invulnKind = null; v.respawn = null;
          if (e.stocksLeft === 1 && v.maxStocks > 1 && !h.timer.sudden) { h.banners.final = { id: e.id, t: C.finalLife.bannerFrames, max: C.finalLife.bannerFrames }; if (e.id === L) push(h, 'final_life'); }
          if (e.by === L && e.id !== L) { notice(h, 'KO  ' + v.name, 'ko', v.color, 90); push(h, 'ko'); }
          if (e.id === L) h.combo.n = 0;
          break;
        }
        case 'eliminated': { const v = h.by[e.id]; if (!v) break; v.eliminated = true; if (e.timeUp) h.feed.push({ kind: 'timeup', killer: null, victim: e.id, assists: [], t: F.lifeFrames, max: F.lifeFrames, stocksLeft: 0 }); if (e.id === L) notice(h, 'ELIMINATED', 'elim', T.color.danger, 120); break; }
        case 'respawn': { const v = h.by[e.id]; if (v) { v.respawn = null; v.invulnKind = 'respawn'; v.flashT = 14; } break; }
        case 'spawn': { const v = h.by[e.id]; if (v) v.invulnKind = null; break; }
        case 'ability': if (e.slot === 'ultimate' && h.by[e.owner]) { const p = h.by[e.owner]; p.ult.elapsed = 0; p.ult.started = true; p.ult.total = (C.ultDurations[p.character] || {}).active || 600;
          const A = h.announce, a = { owner: p.id, name: p.name, character: p.characterName, ultName: p.ultName, color: p.color, portrait: p.portrait, local: p.local, t: C.announce.frames, max: C.announce.frames };
          if (!A.current) { A.current = a; push(h, 'ult_announce'); } else if (A.queue.length < C.announce.queueMax) A.queue.push(a); } break;
        case 'ultimate_ready': { const p = h.by[e.id]; if (p) { p.ult.readyT = 90; if (p.id === L) { push(h, 'ult_ready'); notice(h, 'ULTIMATE READY', 'ult', T.color.ult, 70); } } break; }
        case 'ultimate_end': { const p = h.by[e.id]; if (p) { p.ult.started = false; p.ult.elapsed = 0; } break; }
        case 'shield_break': if (e.id === L) notice(h, 'SHIELD BROKEN', 'bad', T.color.danger, 70); break;
        case 'perfect_dodge': if (e.id === L) notice(h, 'PERFECT DODGE', 'skill', T.color.good, 60); break;
        case 'shield_hit': if (e.perfect && (e.target === L)) notice(h, 'PERFECT SHIELD', 'skill', T.color.good, 60); break;
        case 'brace_absorb': if (e.id === L) notice(h, 'COUNTER', 'skill', T.color.good, 60); break;
        case 'empowered_hit': if (e.id === L) notice(h, 'EMPOWERED HIT', 'crit', T.color.warn, 56); break;
        case 'punished': if (e.id === L) notice(h, 'PUNISH', 'crit', T.color.warn, 56); break;
        case 'sudden_death': h.banners.sudden = { t: C.sudden.bannerFrames, max: C.sudden.bannerFrames }; h.timer.sudden = true; h.timer.sdIds = e.ids.slice(); (e.ids || []).forEach(id => { if (h.by[id]) h.by[id].sd = true; }); push(h, 'sudden_death'); h.banners.final = null; break;
        case 'match_over': h.over = e.result || m.result; break;
        default:
          if (C.warnEvent.test(e.type)) { const mine = !!(e.target === L || e.id === L || e.victim === L || (e.ids && e.ids.indexOf(L) >= 0)); h.warnings.push({ type: e.type, x: e.x, z: e.z, mine, owner: e.owner != null ? e.owner : e.attacker, t: C.warnFrames, max: C.warnFrames }); if (h.warnings.length > 6) h.warnings.shift(); }
      }
    }
  };

  /* ---- per-frame state pull ---- */
  function resource(p, f, def, m) {
    const hm = def.hudMeter; if (!hm) return null;
    const alt = hm.alt && f.p && f.p[hm.alt.when] ? hm.alt : null, v = alt ? (f.p[alt.key] || 0) : ((f.p && f.p[hm.key]) || 0), lvl = alt ? 3 : ((f.p && f.p.lvl) || 0), L = hm.levels && hm.levels[lvl];
    const mx = alt ? (alt.max || 100) : hm.max;                                                      // an alt bar (a transformation's duration) is a 0-100 percentage unless it says otherwise
    const emp = hm.empowerAt != null && !alt && v >= hm.empowerAt, am = hm.ammo, left = am ? (f.p[am.key] || 0) : 0, rl = am ? (f.p[am.reload] || 0) : 0;
    return { label: alt ? alt.label : hm.label, key: alt ? alt.key : hm.key, icon: hm.icon, color: alt && alt.color || hm.color || p.color, value: v, max: mx, pct: Math.max(0, Math.min(1, hm.invert && !alt ? 1 - v / mx : v / mx)), invert: !!hm.invert && !alt,
      empowerAt: hm.empowerAt != null ? hm.empowerAt : null, empowerPct: hm.empowerAt != null ? hm.empowerAt / hm.max : null, empowered: emp, transformed: !!alt, level: lvl, levelName: L ? L.name : '', ammo: am ? { left, max: am.max, reloading: rl > 0 } : null,
      extra: hm.extra ? hm.extra.map(x => ({ icon: x.icon, value: f.p[x.key] || 0 })) : null, state: alt ? 'transformed' : emp ? 'empowered' : 'normal' };
  }
  function abilities(h, f, cur, m) {
    const out = [], base = LR.characters.get(f.character), lab = a => hud.inputLabel(h, a), repl = cur !== base;
    const add = (slot, name, cd, max, avail, extra) => out.push(Object.assign({ slot, icon: C.icons[slot] || '●', input: lab(slot), name, cdFrames: cd, cdSec: cd > 0 ? (cd < 600 ? dec(cd) : String(sec(cd))) : '', cdPct: max > 0 ? Math.max(0, Math.min(1, cd / max)) : 0, available: avail && cd <= 0, replaced: false, empowered: false }, extra));
    const dd = cur.moves && cur.moves.dodge || base.moves.dodge;
    if (f.ground || f.state === 'dodge') add('dodge', 'Dodge', f.dodgeCd, dd.cooldown, true); else add('dodge', 'Air dodge', f.airDodge ? 0 : 1, 1, !!f.airDodge, { cdPct: f.airDodge ? 0 : 1, cdSec: '' });
    for (const s of ['ranged', 'splash', 'special', 'special2']) { const d = cur[s]; if (!d) continue; add(s, d.label || s, f.cd[s] || 0, d.cooldown, true, { replaced: repl && (!base[s] || base[s].label !== d.label) }); }
    if (cur.moves && cur.moves.slam) { const air = !f.ground; add('slam', 'Slam', f.slamCd, cur.moves.slam.cooldown || 1, air && !f.slamUsed, { cdPct: f.slamCd > 0 ? f.slamCd / (cur.moves.slam.cooldown || 1) : (air && f.slamUsed ? 1 : 0), situational: true }); }
    return out;
  }
  function status(f, p, m) {
    const s = [];
    if (f.state === 'shield_break') s.push({ id: 'shield_break', label: 'SHIELD BROKEN', icon: '◖', kind: 'bad', frames: 0 });
    if (f.stun > 0 && f.state !== 'shield_break') s.push({ id: 'stun', label: 'STUNNED', icon: '✳', kind: 'bad', frames: f.stun });
    if (f.slowT > 0) s.push({ id: 'slow', label: 'SLOWED', icon: '▽', kind: 'bad', frames: f.slowT });
    if (f.disgustT > 0) s.push({ id: 'disgust', label: 'DISGUSTED', icon: '☹', kind: 'bad', frames: f.disgustT });
    if (f.form) s.push({ id: 'form', label: String(f.form).toUpperCase(), icon: '◈', kind: 'form', frames: 0 });
    if (p.invuln) s.push({ id: 'invuln', label: 'INVULNERABLE', icon: '◇', kind: 'good', frames: p.invuln.frames });
    if (f.holdTarget != null && f.holdTarget >= 0) s.push({ id: 'grabbing', label: 'GRAB', icon: '✋', kind: 'info', frames: 0 });
    if (f.heldBy != null && f.heldBy >= 0) s.push({ id: 'held', label: 'GRABBED', icon: '✋', kind: 'bad', frames: 0 });
    if (f.p && f.p.empowered) s.push({ id: 'empowered', label: 'EMPOWERED', icon: '★', kind: 'good', frames: 0 });
    return s;
  }
  function ultState(h, m, p, f, def, df) {
    const u = p.ult, off = m.cfg.ultMult <= 0, max = def.ultimate.meterMax, cs = m.cutscene && m.cutscene.owner === f.id;
    const active = !off && sim.ultActive(m, f), full = f.meter >= max, ready = !off && !!f.ultReady && !active;
    if (active && !cs) u.elapsed += df;
    if (!active) { u.elapsed = 0; if (!u.started) u.total = 0; }
    if (active && !u.total) u.total = (C.ultDurations[f.character] || {}).active || 600;
    const total = Math.max(u.total, u.elapsed), left = Math.max(0, total - u.elapsed);
    Object.assign(u, { off, ready, active, cutscene: !!cs, pct: Math.max(0, Math.min(1, f.meter / max)), remaining: left, remainingSec: active ? sec(left) : 0, remainingText: active ? dec(left) + 's' : '', pctLeft: active && total ? left / total : 0, cooldownSec: full && f.ultCd > 0 ? sec(f.ultCd) : 0,
      state: off ? 'off' : active ? 'active' : ready ? 'ready' : full && f.ultCd > 0 ? 'recharging' : 'charging' });
    u.label = off ? '' : u.state === 'active' ? 'ULTIMATE ' + (cs ? 'STARTING' : dec(left) + 's') : u.state === 'ready' ? 'ULTIMATE READY' : u.state === 'recharging' ? 'RECHARGING ' + u.cooldownSec + 's' : 'ULTIMATE ' + Math.floor(u.pct * 100) + '%';
    if (u.readyT > 0) u.readyT = Math.max(0, u.readyT - df);
  }

  hud.sync = function (h, m) {
    const df = Math.max(0, m.frame - h.frame), F = C;
    h.frame = m.frame; h.mode = h.mode || 'FREE FOR ALL';
    for (const p of h.players) {
      const f = m.fighters[p.id], def = LR.characters.get(f.character), cur = sim.defOf(f), cfg = m.cfg;
      const d = Math.round(f.dmg); if (d !== p.dmg) { if (d > p.dmg) p.pulseT = Math.max(p.pulseT, 10); p.dmg = d; p.tier = hud.damageTier(d); }
      p.dmgText = d + '%'; p.dmgMark = F.damage.suffix[p.tier]; p.stocks = f.stocks; p.maxStocks = Math.max(p.maxStocks, f.stocks); p.unlimited = !!cfg.unlimitedLives;
      p.eliminated = f.stocks <= 0 || !!f.eliminated; p.finalLife = !p.unlimited && f.stocks === 1 && p.maxStocks > 1 && !p.eliminated;
      p.stockNumeric = p.unlimited || p.maxStocks > 5; p.stockText = p.unlimited ? '∞' : p.eliminated ? '0' : '×' + f.stocks;
      p.respawn = f.down > 0 && !p.eliminated ? { frames: f.down, total: cfg.respawnDelay || F.respawn.showFrames, sec: sec(f.down), pct: 1 - f.down / (cfg.respawnDelay || F.respawn.showFrames) } : null;
      p.invuln = p.invulnKind === 'respawn' && f.inv > 0 && f.down <= 0 ? { frames: f.inv, total: cfg.respawnInvulnerability, sec: dec(f.inv), pct: f.inv / (cfg.respawnInvulnerability || 1) } : null; if (!p.invuln && f.down <= 0) p.invulnKind = null;
      p.resource = p.eliminated ? null : resource(p, f, def, m);
      ultState(h, m, p, f, def, df);
      p.formName = f.form || null; p.transformed = !!f.form || !!(p.resource && p.resource.transformed);
      p.abilities = p.local ? abilities(h, f, cur, m) : []; p.status = p.eliminated ? [] : status(f, p, m);
      p.ultName = (cur.ultimate && cur.ultimate.name) || (def.ultimate && def.ultimate.name) || 'Ultimate';
      if (p.pulseT > 0) p.pulseT = Math.max(0, p.pulseT - df); if (p.lostT > 0) p.lostT = Math.max(0, p.lostT - df); if (p.flashT > 0) p.flashT = Math.max(0, p.flashT - df);
    }
    /* off-stage readability (rectangular arenas with blast zones): RECOVER! once the local fighter is past the rim, DANGER near the knockout boundary */
    { const lp = m.fighters[h.localId], A = m.arena; let st = null;
      if (lp && A && A.blast && sim.alive(lp)) {
        const off = sim.rimDist(A, lp.x, lp.z) < -.2 || lp.y < -.5, toBlast = Math.min(A.blast.x - Math.abs(lp.x), A.blast.z - Math.abs(lp.z), lp.y - A.killY);
        st = off ? (toBlast < 7 ? 'danger' : 'recover') : null;
        h.edgeDist = off ? Math.max(0, toBlast) : null;
      } else h.edgeDist = null;
      if (st !== h.edgeState) { h.edgeState = st; if (st === 'recover') notice(h, 'RECOVER!', 'warn', T.color.warn, 50); else if (st === 'danger') { notice(h, 'DANGER — KO ZONE', 'crit', T.color.danger, 60); push(h, 'timer_warn'); } } }
    /* timer */
    const T0 = h.timer, left = sim.timeLeft(m), sd = m.suddenDeath;
    T0.sudden = !!sd; T0.untimed = m.cfg.timeFrames <= 0 && !sd;
    if (sd) { const cap = m.cfg.suddenDeathCap || 0; T0.frames = cap > 0 ? Math.max(0, cap - m.sdT) : m.sdT; T0.text = cap > 0 ? hud.fmtTime(T0.frames) : hud.fmtTime(m.sdT); T0.state = 'sudden'; T0.label = 'SUDDEN DEATH'; }
    else if (T0.untimed) { T0.frames = m.clock; T0.text = '\u221E'; T0.elapsedText = hud.fmtTime(m.clock); T0.state = 'untimed'; T0.label = h.mode; }
    else { T0.frames = left; T0.text = hud.fmtTime(left); T0.warn = left <= F.timer.warnFrames; T0.last = left <= F.timer.tickFrames; T0.state = T0.last ? 'last' : T0.warn ? 'warn' : 'normal'; T0.label = h.mode; }
    T0.roundText = h.round ? 'ROUND ' + h.round + (h.rounds ? '/' + h.rounds : '') : '';
    if (!sd && !T0.untimed && !m.over) {
      const s = sec(left);
      if (T0.warn && !T0.warned && left > 0) { T0.warned = true; push(h, 'timer_warn'); }
      if (T0.last && s !== T0.tickSec && left > 0) { T0.tickSec = s; push(h, 'timer_tick'); }
    }
    /* decay */
    const dc = (a, k) => { for (const x of a) x[k || 't'] -= df; return a.filter(x => x[k || 't'] > 0); };
    h.feed = dc(h.feed); h.notices = dc(h.notices); h.floats = dc(h.floats); h.warnings = dc(h.warnings);
    if (h.combo.t > 0) { h.combo.t -= df; if (h.combo.t <= 0) { h.combo.n = 0; h.combo.dmg = 0; h.combo.shown = 0; } }
    for (const k of ['final', 'sudden']) { const b = h.banners[k]; if (b) { b.t -= df; if (b.t <= 0) h.banners[k] = null; } }
    const A = h.announce; if (A.current) { A.current.t -= df; if (A.current.t <= 0) { A.current = A.queue.shift() || null; if (A.current) push(h, 'ult_announce'); } }
    /* ultimate gameplay HUD: one framework for every ultimate (form change, buffs, temp abilities all come from the same fields) */
    h.ultHud = h.players.filter(p => p.ult.active).map(p => ({ id: p.id, color: p.color, name: p.ultName, character: p.characterName, remaining: p.ult.remaining, remainingText: p.ult.remainingText, pctLeft: p.ult.pctLeft, cutscene: p.ult.cutscene, local: p.local, form: p.formName }));
    const lp = h.by[h.localId], act = lp && lp.ult.active && !lp.ult.cutscene, warnMine = h.warnings.some(w => w.mine);
    h.edge.kind = warnMine ? 'warning' : act ? 'ultimate' : null; h.edge.color = warnMine ? T.color.danger : act ? lp.color : null; h.edge.intensity = warnMine ? 1 : act ? (lp.ult.remaining < 120 ? .9 : .5) : 0;
    h.respawn = lp && lp.respawn ? lp.respawn : null;
    return h;
  };

  /* ---- intro: 3-2-1-FIGHT! (HUD state machine; the sim waits while `blocking`) ---- */
  hud.stepIntro = function (h) {
    const I = h.intro, n = C.intro; if (I.phase === 'done') return I;
    I.t++;
    if (I.phase === 'cine') { if (I.t >= I.cine.frames) { I.phase = 'hold'; I.t = 0; } return I; }          // arena flyover (skippable), then the usual lead-in
    if (I.phase === 'hold' && I.t >= n.holdFrames) { I.phase = 'count'; I.t = 0; I.n = 3; push(h, 'countdown'); }
    else if (I.phase === 'count' && I.t >= n.stepFrames) { I.t = 0; I.n--; if (I.n <= 0) { I.phase = 'go'; I.blocking = false; push(h, 'fight'); } else push(h, 'countdown'); }
    else if (I.phase === 'go' && I.t >= n.goFrames) { I.phase = 'done'; I.active = false; }
    return I;
  };
  hud.skipCinematic = h => { const I = h.intro; if (I.phase !== 'cine') return false; I.phase = 'hold'; I.t = 0; return true; };
  hud.skipIntro = h => { h.intro.phase = 'done'; h.intro.blocking = false; h.intro.active = false; };
  hud.drain = h => { const s = h.sounds; h.sounds = []; return s; };
})();
