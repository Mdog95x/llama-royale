/* ==== app/model.js — application state machine, match configuration, results and save data (PURE: no DOM, THREE or Math.random) ====
   LR.app          explicit state machine over LR.menuConfig.transitions (UE5: UGameInstanceSubsystem)
   LR.matchConfig  the ONE object every menu screen edits and the battle is created from (UE5: a replicated lobby struct / Data Asset)
   LR.training     practice configuration -> match setup
   LR.results      placements, tracked statistics and awards from a finished match
   LR.save         versioned profile data (settings, bindings, last selections, presets) with migration from older saves
   LR.bindings     rebinding helpers with conflict detection
   Randomness is always passed in (`rnd` = () => [0,1)) so this layer stays deterministic and testable. */
(function () {
  const LR = globalThis.LR, C = LR.menuConfig, PLAY = () => LR.matchSetup.playable;
  const clone = o => JSON.parse(JSON.stringify(o));
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  /* ------------------------------------------------------------------ state machine */
  const app = LR.app = {};
  app.create = function (o) { o = o || {}; return { state: 'startup', prev: null, history: [], overlayFrom: null, listeners: [], session: 0, mc: o.mc || mc.create(), training: o.training || clone(C.training.defaults), mode: 'battle' }; };
  app.can = (a, to) => (C.transitions[a.state] || []).indexOf(to) >= 0;
  /* go(to): returns true when the transition is legal (and performed). Illegal transitions change nothing. */
  app.go = function (a, to) {
    if (!app.can(a, to)) return false;
    const from = a.state;
    if ((to === 'settings') && (from === 'paused' || from === 'main_menu')) a.overlayFrom = from;
    a.prev = from; a.state = to; a.history.push(from); if (a.history.length > 40) a.history.shift();
    for (const fn of a.listeners) fn(to, from);
    return true;
  };
  /* where "Back" leads from each state (consistent, never a dead end) */
  const BACK = { online: 'main_menu', main_menu: 'title', mode_select: 'main_menu', match_config: 'mode_select', character_select: 'match_config', arena_select: 'character_select', lobby: 'arena_select', training: 'main_menu', roster: 'main_menu', credits: 'main_menu', radio: 'main_menu', paused: 'match' };
  app.backTarget = a => a.state === 'settings' ? (a.overlayFrom || 'main_menu') : a.state === 'training' && a.prev === 'paused' ? 'paused' : BACK[a.state] || null;
  app.back = a => { const t = app.backTarget(a); return t ? app.go(a, t) : false; };
  app.on = (a, fn) => { a.listeners.push(fn); };

  /* ------------------------------------------------------------------ match configuration */
  const mc = LR.matchConfig = {};
  const slot = (type, character, difficulty) => ({ type, character: character || 'random', difficulty: difficulty || 'normal', team: 0, device: type === 'human' ? 'kbm' : null, ready: type !== 'human' });
  mc.create = function (o) {
    o = o || {};
    const c = { schema: 'llama-royale.match-config/1', mode: 'ffa', preset: 'standard', teamFormat: '2v2', arena: 'kahler_farms', rules: C.ruleDefaults(), slots: [], advancedOpen: false };
    for (let i = 0; i < C.maxSlots; i++) c.slots.push(i === 0 ? slot('human', o.character || 'neon_llama') : slot(i < 4 ? 'ai' : 'empty', 'random', o.difficulty));
    return c;
  };
  mc.active = c => c.slots.filter(s => s.type !== 'empty');
  mc.count = c => mc.active(c).length;
  const ensureHuman = c => { if (!c.slots.some(s => s.type === 'human')) { const s = c.slots[0]; s.type = 'human'; s.device = 'kbm'; s.ready = false; } };
  /* resize to n fighters: fills from the first empty slot, removes from the end (never the last human) */
  mc.setCount = function (c, n) {
    const M = C.modes[c.mode]; n = Math.max(M.fighters[0], Math.min(M.fighters[1], n | 0));
    while (mc.count(c) < n) { const s = c.slots.find(x => x.type === 'empty'); if (!s) break; s.type = 'ai'; s.ready = true; s.device = null; if (!s.character) s.character = 'random'; }
    for (let i = c.slots.length - 1; i >= 0 && mc.count(c) > n; i--) { const s = c.slots[i]; if (s.type === 'ai') { s.type = 'empty'; s.team = 0; } }
    for (let i = c.slots.length - 1; i >= 0 && mc.count(c) > n; i--) { const s = c.slots[i]; if (s.type !== 'empty' && c.slots.filter(x => x.type === 'human').length + (s.type === 'human' ? -1 : 0) >= 0 && i !== 0) { s.type = 'empty'; s.team = 0; s.device = null; } }
    mc.assignTeams(c); return c;
  };
  mc.assignTeams = function (c) {
    const act = mc.active(c);
    if (c.mode !== 'team') { c.slots.forEach(s => { s.team = 0; }); return c; }
    const per = Math.ceil(act.length / 2); act.forEach((s, i) => { s.team = i < per ? 1 : 2; });
    c.slots.forEach(s => { if (s.type === 'empty') s.team = 0; });
    return c;
  };
  mc.setMode = function (c, id, o) {
    if (!own(C.modes, id)) return c;
    const M = C.modes[id]; c.mode = id; c.advancedOpen = !!M.advancedOpen;
    if (!(o && o.keepRules)) mc.applyPreset(c, M.preset === 'custom' ? 'custom' : M.preset, { keepCount: true });
    if (M.rules) Object.assign(c.rules, M.rules);
    if (id !== 'team') c.rules.friendlyFire = false;
    let n = mc.count(c); if (id === 'team') { n = +c.teamFormat[0] * 2; } else if (n < M.fighters[0] || n > M.fighters[1] || !(o && o.keepRules)) n = M.fighters[2];
    return mc.setCount(c, n);
  };
  mc.setTeamFormat = function (c, f) { if (C.modes.team.teams.indexOf(f) < 0) return c; c.teamFormat = f; if (c.mode === 'team') mc.setCount(c, +f[0] * 2); return c; };
  /* presets: built-in ids or a saved preset object {name, fighters, rules}. Every value stays editable afterwards. */
  mc.applyPreset = function (c, p, o) {
    const P = typeof p === 'string' ? C.presets[p] : p; if (!P) return c;
    c.preset = P.id || 'saved';
    if (!P.keep) { c.rules = Object.assign(C.ruleDefaults(), mc.cleanRules(P.rules || {})); if (c.mode !== 'team') c.rules.friendlyFire = false; if (C.modes[c.mode].rules) Object.assign(c.rules, C.modes[c.mode].rules); }
    if (P.fighters && !(o && o.keepCount) && c.mode !== 'team' && c.mode !== 'duel') mc.setCount(c, P.fighters);
    return c;
  };
  mc.toPreset = (c, name) => ({ id: 'saved', name: String(name || 'My preset').slice(0, 24), fighters: mc.count(c), rules: clone(c.rules) });
  /* only known keys with legal values survive (saved JSON is untrusted) */
  mc.cleanRules = function (r) {
    const out = {}; if (!r || typeof r !== 'object') return out;
    for (const k of Object.keys(C.rules)) {
      if (!own(r, k)) continue; const d = C.rules[k], v = r[k];
      if (d.toggle) { if (typeof v === 'boolean') out[k] = v; }
      else if (d.options) { if (d.options.indexOf(v) >= 0) out[k] = v; }
      else if (d.range && typeof v === 'number' && isFinite(v)) out[k] = Math.max(d.range.min, Math.min(d.range.max, v));
    }
    return out;
  };
  mc.setRule = function (c, k, v) { const r = mc.cleanRules({ [k]: v }); if (own(r, k)) { c.rules[k] = r[k]; c.preset = 'custom'; } return c; };
  /* step a rule value left / right (keyboard / controller editing) */
  mc.stepRule = function (c, k, dir) {
    const d = C.rules[k]; if (!d) return c; let v = c.rules[k];
    if (d.toggle) v = !v; else if (d.options) { const i = d.options.indexOf(v); v = d.options[(i + dir + d.options.length) % d.options.length]; } else v = Math.round((v + dir * d.range.step) * 100) / 100;
    return mc.setRule(c, k, v);
  };
  mc.ruleText = function (k, v) { const d = C.rules[k]; return d.toggle ? (v ? 'On' : 'Off') : d.text ? d.text(v) : v + (d.unit || ''); };
  mc.setSlotType = function (c, i, type, caps) {
    caps = caps || C.capabilities; const s = c.slots[i]; if (!s || ['human', 'ai', 'empty'].indexOf(type) < 0) return false;
    if (type === 'human' && s.type !== 'human' && c.slots.filter(x => x.type === 'human').length >= caps.maxLocalHumans) return false;   // needs a free input device
    if (type === 'empty' && mc.count(c) - (s.type === 'empty' ? 0 : 1) < C.modes[c.mode].fighters[0]) return false;
    if (type !== 'empty' && s.type === 'empty' && mc.count(c) >= C.modes[c.mode].fighters[1]) return false;
    if (c.mode === 'team' && (type === 'empty') !== (s.type === 'empty')) return false;                                         // team sizes come from the format
    s.type = type; s.device = type === 'human' ? mc.freeDevice(c, caps, i) : null; s.ready = type !== 'human';
    if (type === 'empty') s.team = 0; mc.assignTeams(c); return true;
  };
  mc.freeDevice = (c, caps, skip) => (caps.devices || []).find(d => !c.slots.some((s, j) => j !== skip && s.type === 'human' && s.device === d)) || null;
  mc.setCharacter = function (c, i, id) {
    const s = c.slots[i]; if (!s || s.type === 'empty') return false; if (id !== 'random' && PLAY().indexOf(id) < 0) return false;
    if (id !== 'random' && !c.rules.duplicates && c.slots.some((x, j) => j !== i && x.type !== 'empty' && x.character === id)) return false;
    s.character = id; return true;
  };
  mc.setDifficulty = (c, i, d) => { const s = c.slots[i]; if (!s || C.difficulties.indexOf(d) < 0) return false; s.difficulty = d; return true; };
  mc.setAllDifficulty = (c, d) => { if (C.difficulties.indexOf(d) < 0) return false; c.slots.forEach(s => { s.difficulty = d; }); return true; };
  mc.setReady = (c, i, on) => { const s = c.slots[i]; if (!s || s.type !== 'human') return false; s.ready = !!on; return true; };
  mc.swapTeam = (c, i) => { const s = c.slots[i]; if (c.mode !== 'team' || !s || s.type === 'empty') return false; s.team = s.team === 1 ? 2 : 1; return true; };
  const pick = (rnd, list) => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))];
  const freeChars = (c, skip) => c.rules.duplicates ? PLAY() : PLAY().filter(id => !c.slots.some((s, j) => j !== skip && s.type !== 'empty' && s.character === id));
  mc.randomize = function (c, rnd, which) {                               // which: 'ai' | 'all'  -> concrete characters now (the tiles show them)
    c.slots.forEach((s, i) => { if (s.type === 'empty' || (which === 'ai' && s.type !== 'ai')) return; s.character = 'random'; });
    c.slots.forEach((s, i) => { if (s.type === 'empty' || (which === 'ai' && s.type !== 'ai')) return; const f = freeChars(c, i); s.character = f.length ? pick(rnd, f) : 'random'; });
    return c;
  };
  mc.clearSelection = (c, i) => { const s = c.slots[i]; if (!s || s.type === 'empty') return false; s.character = 'random'; if (s.type === 'human') s.ready = false; return true; };

  /* every problem that blocks START BATTLE, as text for the lobby. [] = valid. */
  mc.validate = function (c, caps) {
    caps = caps || C.capabilities; const E = [], M = C.modes[c.mode], act = mc.active(c), n = act.length;
    if (!M) return ['Unknown game mode.'];
    if (n < M.fighters[0]) E.push(M.name + ' needs at least ' + M.fighters[0] + ' fighters.');
    if (n > M.fighters[1]) E.push(M.name + ' allows at most ' + M.fighters[1] + ' fighters.');
    const humans = act.filter(s => s.type === 'human');
    if (humans.length > caps.maxLocalHumans) E.push('This build supports ' + caps.maxLocalHumans + ' local player.');
    const dev = {}; for (const s of humans) { if (!s.device) E.push('A player has no input device.'); else if (dev[s.device]) E.push('Two players share the same input device.'); dev[s.device] = 1; }
    if (humans.some(s => !s.ready)) E.push('Waiting for every player to ready up.');
    if (!c.rules.duplicates) { const seen = {}; for (const s of act) { if (s.character === 'random') continue; if (seen[s.character]) { E.push('Duplicate characters are turned off.'); break; } seen[s.character] = 1; }
      if (n > PLAY().length) E.push('Not enough different characters.'); }
    if (c.mode === 'team') { const a = act.filter(s => s.team === 1).length, b = act.filter(s => s.team === 2).length; if (!a || !b) E.push('Both teams need at least one fighter.'); else if (a !== b) E.push('Teams must be the same size.'); }
    for (const s of act) if (s.character !== 'random' && PLAY().indexOf(s.character) < 0) E.push('Unknown character.');
    if (!LR.arenas.has(c.arena) || LR.arenas.get(c.arena).selectable === false) E.push('Choose an arena.');
    return E;
  };
  /* -> the plain setup object sim.createMatch consumes. Random picks are resolved here with `rnd`. */
  mc.toSetup = function (c, rnd) {
    const r = c.rules, taken = [], roster = [];
    mc.active(c).forEach(s => { if (s.character !== 'random') taken.push(s.character); });
    mc.active(c).forEach((s, i) => {
      let ch = s.character;
      if (ch === 'random') { let pool = r.duplicates ? PLAY() : PLAY().filter(id => taken.indexOf(id) < 0); if (!pool.length) pool = PLAY(); ch = pick(rnd, pool); taken.push(ch); }
      roster.push({ character: ch, controller: s.type === 'human' ? 'human' : 'bot', team: c.mode === 'team' ? s.team : 0, difficulty: s.difficulty, device: s.device, name: null });
    });
    return { arena: c.arena, ruleset: 'ffa', roster, mode: c.mode,
      match: { preset: 'custom', lives: r.lives, minutes: r.minutes, ultFreq: r.ultFreq, power: 'standard', damagePct: r.damagePct, knockbackPct: r.knockbackPct, farmChaos: r.hazards === 'farm' ? r.hazardLevel : 'off', arenaSize: r.arenaSize,
        friendlyFire: c.mode === 'team' && r.friendlyFire, suddenDeath: r.suddenDeath, respawnSeconds: r.respawnSeconds, respawnInvSeconds: r.respawnInvSeconds, props: r.props, keepMeterPct: r.keepMeterPct, comeback: r.comeback } };
  };
  /* lobby / loading summary rows: [label, value] */
  mc.summary = function (c) {
    const M = C.modes[c.mode], rows = [['Mode', M.name + (c.mode === 'team' ? ' · ' + c.teamFormat : '')], ['Arena', LR.arenas.get(c.arena).name], ['Fighters', String(mc.count(c))]];
    for (const k of ['lives', 'minutes', 'ultFreq', 'hazards', 'damagePct', 'knockbackPct']) rows.push([C.rules[k].label, mc.ruleText(k, c.rules[k])]);
    if (c.mode === 'team') rows.push([C.rules.friendlyFire.label, mc.ruleText('friendlyFire', c.rules.friendlyFire)]);
    const D = C.ruleDefaults(); for (const k of Object.keys(C.rules)) if (C.rules[k].advanced && c.rules[k] !== D[k] && !(k === 'hazardLevel' && c.rules.hazards !== 'farm')) rows.push([C.rules[k].label, mc.ruleText(k, c.rules[k])]);
    return rows;
  };
  /* accept a saved config (untrusted): rebuild from defaults, copy only valid parts */
  mc.restore = function (raw, o) {
    const c = mc.create(o); if (!raw || typeof raw !== 'object') return c;
    if (own(C.modes, raw.mode)) c.mode = raw.mode;
    if (C.modes.team.teams.indexOf(raw.teamFormat) >= 0) c.teamFormat = raw.teamFormat;
    Object.assign(c.rules, mc.cleanRules(raw.rules)); if (typeof raw.preset === 'string') c.preset = own(C.presets, raw.preset) ? raw.preset : 'custom';
    if (Array.isArray(raw.slots)) raw.slots.slice(0, C.maxSlots).forEach((s, i) => { if (!s || typeof s !== 'object') return; const t = c.slots[i];
      if (['human', 'ai', 'empty'].indexOf(s.type) >= 0) t.type = s.type; if (s.character === 'random' || PLAY().indexOf(s.character) >= 0) t.character = s.character; if (C.difficulties.indexOf(s.difficulty) >= 0) t.difficulty = s.difficulty; });
    let h = 0; c.slots.forEach(s => { if (s.type === 'human' && ++h > C.capabilities.maxLocalHumans) s.type = 'ai'; s.device = s.type === 'human' ? 'kbm' : null; s.ready = s.type !== 'human'; });
    ensureHuman(c); c.advancedOpen = !!C.modes[c.mode].advancedOpen;
    const M = C.modes[c.mode]; mc.setCount(c, c.mode === 'team' ? +c.teamFormat[0] * 2 : Math.max(M.fighters[0], Math.min(M.fighters[1], mc.count(c))));
    return c;
  };

  /* ------------------------------------------------------------------ training */
  const tr = LR.training = {};
  tr.clean = function (raw) {
    const D = C.training.defaults, t = clone(D); if (!raw || typeof raw !== 'object') return t;
    if (PLAY().indexOf(raw.character) >= 0) t.character = raw.character;
    if (raw.opponent === 'training_dummy' || PLAY().indexOf(raw.opponent) >= 0) t.opponent = raw.opponent;
    if (C.training.opponentBehaviors.indexOf(raw.behavior) >= 0) t.behavior = raw.behavior;
    if (C.difficulties.indexOf(raw.difficulty) >= 0) t.difficulty = raw.difficulty;
    for (const k of ['infiniteLives', 'unlimitedTime', 'instantUlt', 'debug', 'ultTest']) if (typeof raw[k] === 'boolean') t[k] = raw[k];
    if ((C.training.arenas || []).indexOf(raw.arena) >= 0) t.arena = raw.arena;
    if (typeof raw.startDamage === 'number' && isFinite(raw.startDamage)) t.startDamage = Math.max(0, Math.min(C.training.startDamage.max, raw.startDamage));
    return t;
  };
  tr.toSetup = function (t) {
    t = tr.clean(t);
    /* ULTIMATE TEST (developer): a full meter at all times (F fires it at once), three stationary training dummies spread around the arena as targets,
       infinite lives / time, either arena at full size; in the match [ and ] switch to the previous / next character (main.js). */
    if (t.ultTest) return { arena: t.arena, ruleset: 'ffa', mode: 'training', ultTest: true,
      roster: [{ character: t.character, controller: 'human' }].concat([0, 1, 2].map(() => ({ character: 'training_dummy', controller: 'bot', difficulty: 'normal', behavior: 'stationary' }))),
      match: { preset: 'custom', lives: 'unlimited', minutes: 0, ultFreq: 'standard', power: 'standard', startDamage: t.startDamage, instantUlt: true, farmChaos: 'off', arenaSize: 'standard' } };
    return { arena: t.arena || 'kahler_farms', ruleset: 'ffa', mode: 'training',
      roster: [{ character: t.character, controller: 'human' }, { character: t.opponent, controller: 'bot', difficulty: t.difficulty, behavior: t.behavior === 'ai' ? null : t.behavior }],
      match: { preset: 'custom', lives: t.infiniteLives ? 'unlimited' : 3, minutes: t.unlimitedTime ? 0 : 6, ultFreq: 'standard', power: 'standard', startDamage: t.startDamage, instantUlt: t.instantUlt, farmChaos: 'off', arenaSize: 'compact' } };
  };

  /* ------------------------------------------------------------------ results */
  const res = LR.results = {};
  const fmtTime = fr => Math.floor(fr / 3600) + ':' + ('0' + Math.floor(fr / 60) % 60).slice(-2);
  const AW_FMT = { pct: v => Math.round(v) + '%', n: v => String(v), time: v => fmtTime(v), kb: v => v.toFixed(2) };
  /* Presentation-ready results from the AUTHORITATIVE m.final (sim/results.js). Never re-ranks. Awards: LR.victory.awards (tracked stats only). */
  res.build = function (m, names) {
    const F = LR.sim.finalizeResults(m), V = LR.victory, hex = n => '#' + ('000000' + n.toString(16)).slice(-6);
    const lastPlace = Math.max.apply(null, F.placements.map(p => p.place)), count = F.placements.length;
    const rows = F.placements.map(p => { const d = LR.characters.get(p.character), f = m.fighters[p.id];
      return { id: p.id, place: p.place, tied: p.tied, character: p.character, characterName: d.name, playerNo: p.id + 1, name: (names && names[p.id]) || (p.controller === 'human' ? 'Player ' + (p.id + 1) : 'CPU ' + (p.id + 1)),
        human: p.controller === 'human', difficulty: p.difficulty, team: p.team, color: hex(LR.accentOf(d)), reaction: V.reactionFor(p.place, lastPlace, count),
        lives: p.lives, kos: p.stats.kos, falls: p.stats.falls, selfFalls: p.stats.selfFalls, envFalls: p.stats.envFalls, dealt: Math.round(p.stats.dealt), taken: Math.round(p.stats.taken), ults: p.stats.ults,
        maxKnockback: p.stats.maxKnockback, airTime: fmtTime(p.stats.airFrames), survival: fmtTime(p.stats.survivalFrames), eliminated: p.eliminated, medal: p.place === 1 ? 'gold' : p.place === 2 ? 'silver' : p.place === 3 ? 'bronze' : null }; });
    const awards = [];
    for (const A of V.awards) {
      if (A.from === 'placement') { rows.filter(r => r.place === 1 && !F.draw).forEach(r => awards.push({ id: A.id, title: A.title, playerId: r.id, text: A.desc })); continue; }
      if (A.from === 'comeback') { rows.filter(r => r.place === 1 && !F.draw).forEach(r => { const d = F.placements.find(p => p.id === r.id).stats.maxDeficit; if (d >= A.min) awards.push({ id: A.id, title: A.title, playerId: r.id, text: 'Won from ' + d + ' lives behind' }); }); continue; }
      const val = r => F.placements.find(p => p.id === r.id).stats[A.stat] || 0, sorted = rows.slice().sort((a, b) => val(b) - val(a));
      if (sorted.length < 2) continue; const v = val(sorted[0]);
      if (val(sorted[1]) === v || v < A.min) continue;                                  // unique leader + minimum, otherwise nobody gets it
      awards.push({ id: A.id, title: A.title, playerId: sorted[0].id, text: A.desc + ': ' + AW_FMT[A.fmt](v) });
    }
    const winners = rows.filter(r => r.place === 1), w = winners.length === 1 ? winners[0] : null;
    return { final: F, reason: F.reason, timeUp: F.timeUp, suddenDeath: F.suddenDeath, winnerId: w ? w.id : null, winnerIds: F.winnerIds, winnerTeam: F.winnerTeam, winnerCharacter: w ? w.character : null,
      winnerName: w ? w.characterName : null, draw: F.draw, mode: F.mode, lastPlace, durationFrames: F.durationFrames, durationText: fmtTime(F.durationFrames), rows, awards };
  };

  /* ------------------------------------------------------------------ bindings */
  const bd = LR.bindings = {};
  bd.RESERVED = ['pause'];                                                // Esc stays pause (pointer-lock release is tied to it)
  /* actions that may share a key with each other (they never act at the same time) */
  bd.conflicts = function (table) {
    const by = {}, out = [];
    for (const a of Object.keys(table)) for (const code of table[a]) (by[code] = by[code] || []).push(a);
    for (const code of Object.keys(by)) if (by[code].length > 1) out.push({ code, actions: by[code] });
    return out;
  };
  /* set the PRIMARY key of an action. Returns {ok, conflict:[actions]} — a conflicting key is refused unless `force` (then it is taken away from the other action, which keeps any secondary key). */
  bd.rebind = function (table, action, code, force) {
    if (!own(table, action) || bd.RESERVED.indexOf(action) >= 0 || typeof code !== 'string' || !code || code === 'Escape') return { ok: false, conflict: [] };
    const others = Object.keys(table).filter(a => a !== action && table[a].indexOf(code) >= 0);
    if (others.length && !force) return { ok: false, conflict: others };
    for (const a of others) { table[a] = table[a].filter(c => c !== code); if (!table[a].length) table[a] = LR.controls.defaults[a].filter(c => c !== code).slice(0, 1); }
    table[action] = [code].concat(table[action].slice(1).filter(c => c !== code));
    return { ok: true, conflict: others };
  };
  bd.reset = table => { for (const a of Object.keys(LR.controls.defaults)) table[a] = LR.controls.defaults[a].slice(); return table; };
  bd.clean = function (raw) {                                             // saved bindings (untrusted) -> full legal table
    const t = LR.controls.createBindings(); if (!raw || typeof raw !== 'object') return t;
    for (const a of Object.keys(t)) if (Array.isArray(raw[a]) && raw[a].length && raw[a].length <= 4 && raw[a].every(c => typeof c === 'string' && c.length < 24) && bd.RESERVED.indexOf(a) < 0) t[a] = raw[a].slice();
    return bd.conflicts(t).length ? LR.controls.createBindings() : t;
  };

  /* ------------------------------------------------------------------ save data */
  const sv = LR.save = { VERSION: 2, KEY: LR.branding.app.saveKey, LEGACY_KEYS: LR.branding.app.legacySaveKeys };
  sv.settingsDefaults = () => { const o = {}, D = LR.controls.settings; for (const k of Object.keys(D)) o[k] = D[k].value; return o; };
  sv.cleanSettings = function (raw) {
    const o = sv.settingsDefaults(), D = LR.controls.settings; if (!raw || typeof raw !== 'object') return o;
    for (const k of Object.keys(D)) { if (!own(raw, k)) continue; const d = D[k], v = raw[k];
      if (d.options) { if (d.options.indexOf(v) >= 0) o[k] = v; } else if (typeof d.value === 'boolean') { if (typeof v === 'boolean') o[k] = v; } else if (typeof v === 'number' && isFinite(v)) o[k] = Math.min(d.max, Math.max(d.min, v)); }
    return o;
  };
  /* load(rawCurrent, rawLegacy): both are parsed JSON (or null). Always returns a complete, valid version-2 profile.
     v1 (key 'llama-royale-settings-v1') was a flat settings object with `character` and `match` (old pacing options) inside. */
  sv.load = function (cur, legacy) {
    let src = null, from = 0;
    if (cur && typeof cur === 'object' && cur.version >= 2) { src = cur; from = cur.version; } else if (legacy && typeof legacy === 'object') { from = 1;
      const lm = legacy.match && typeof legacy.match === 'object' ? legacy.match : {};
      src = { settings: legacy, lastCharacter: legacy.character, matchConfig: { rules: { lives: lm.lives, minutes: lm.minutes, ultFreq: lm.ultFreq, hazards: lm.farmChaos && lm.farmChaos !== 'off' ? 'farm' : 'off', hazardLevel: lm.farmChaos, arenaSize: lm.arenaSize } } };
    }
    src = src || {};
    const settings = sv.cleanSettings(src.settings), lastCharacter = PLAY().indexOf(src.lastCharacter) >= 0 ? src.lastCharacter : 'neon_llama';
    const m = mc.restore(src.matchConfig, { character: lastCharacter, difficulty: settings.defaultDifficulty });
    if (from === 1 || !src.matchConfig) { if (m.slots[0].character === 'random' || from === 1) m.slots[0].character = lastCharacter; if (from === 1) m.preset = 'custom'; }
    const presets = (Array.isArray(src.presets) ? src.presets : []).slice(0, 8).filter(p => p && typeof p === 'object' && typeof p.name === 'string').map(p => ({ id: 'saved', name: p.name.slice(0, 24), fighters: Math.max(2, Math.min(8, p.fighters | 0 || 4)), rules: mc.cleanRules(p.rules) }));
    return { version: sv.VERSION, migratedFrom: from && from !== sv.VERSION ? from : null, settings, bindings: bd.clean(src.bindings), lastCharacter, matchConfig: m, training: tr.clean(src.training), presets, seenOpening: src.seenOpening === true, career: LR.career ? LR.career.clean(src.career) : null, radio: LR.soundtrack.cleanPrefs(src.radio) };
  };
  sv.serialize = p => ({ version: sv.VERSION, game: LR.branding.game.id, gameVersion: LR.version, settings: sv.cleanSettings(p.settings), bindings: p.bindings, lastCharacter: p.lastCharacter,
    matchConfig: { mode: p.matchConfig.mode, preset: p.matchConfig.preset, teamFormat: p.matchConfig.teamFormat, rules: p.matchConfig.rules, slots: p.matchConfig.slots.map(s => ({ type: s.type, character: s.character, difficulty: s.difficulty })) }, training: p.training, presets: p.presets, seenOpening: !!p.seenOpening, career: p.career || null, radio: LR.soundtrack.cleanPrefs(p.radio) });
})();
