/* ==== ui/menu.js — every screen outside the battle: startup, title, menus, selection screens, loading, pause, victory, results (BROWSER) ====
   A RENDERER of the pure models: LR.app (state machine), LR.matchConfig, LR.training, LR.results, LR.save, LR.branding, LR.menuConfig.
   It never decides rules; it calls the model, re-renders, and reports to main.js through callbacks.
     - one root element (#app), font-size = 1% of the game width, so every screen scales with the resolution (1080p -> 4K, ultrawide letterboxed)
     - every interactive element carries data-act / data-arg and is focusable (data-f): mouse, keyboard and controller share ONE dispatch (`act`)
     - directional focus is geometric (nearest element in the pressed direction), so layouts can change without navigation tables
   Unreal: each `screens.<state>` function corresponds to one WBP_ widget (LR.menuConfig.widgets). */
(function () {
  const LR = globalThis.LR;
  LR.ui = LR.ui || {};
  LR.ui.createMenu = function (o) {
    const root = o.root, app = o.app, cb = o.callbacks, C = LR.menuConfig, BR = LR.branding, MC = LR.matchConfig, S = LR.settings, PR = LR.profile;
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const hex = n => '#' + ('000000' + n.toString(16)).slice(-6);
    const defOf = id => LR.characters.get(id), colorOf = id => id === 'random' ? '#9AA6B5' : hex(LR.accentOf(defOf(id)));
    const nameOf = id => id === 'random' ? 'Random' : defOf(id).name;
    const PLAY = LR.matchSetup.playable;
    const rnd = () => Math.random();
    const sound = id => { try { cb.sound(id); } catch (e) { /* audio is optional */ } };

    let expanded = {}, focusKey = null, dialog = null, boot = null, load = { p: 0, tip: '', label: '' }, results = null, victory = null, toast = null, toastT = 0;
    let csSlot = 0, csChar = PR.lastCharacter, rosterChar = PR.lastCharacter, setCat = 'graphics', draft = null, draftB = null, rebind = null, presetName = false;
    let device = 'kbm', lastHtml = '', padPrev = {}, padRepeat = 0, hoverLock = 0;
    let onName = PR.onlineName || 'Llama', onCode = '';                 // online screen text fields

    /* ------------------------------------------------------------------ small builders */
    const btn = (label, act, arg, cls, extra) => '<button class="mb ' + (cls || '') + '" data-f data-act="' + act + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') + (extra || '') + '>' + label + '</button>';
    const stepper = (label, act, arg, text, o2) => '<div class="row' + (o2 && o2.cls ? ' ' + o2.cls : '') + '" data-f data-step="1" data-act="' + act + '" data-arg="' + esc(arg) + '"><span>' + esc(label) + '</span><b><i data-dir="-1">‹</i><em>' + esc(text) + '</em><i data-dir="1">›</i></b>' + (o2 && o2.bar != null ? '<u><s style="width:' + Math.round(o2.bar * 100) + '%"></s></u>' : '') + '</div>';
    function portrait(id, cls) {
      if (id === 'random') return '<div class="mpt ' + (cls || '') + ' rnd"><svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#1b2027"/><text x="50" y="68" text-anchor="middle" font-size="60" font-weight="800" fill="#FACC15">?</text></svg></div>';
      let h; try { h = LR.ui.portraits.has(id) ? LR.ui.portraits.get(id)(defOf(id)) : null; } catch (e) { h = null; }
      if (!h) h = '<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#1b2027"/><circle cx="50" cy="42" r="24" fill="' + colorOf(id) + '"/><rect x="22" y="70" width="56" height="34" rx="14" fill="' + colorOf(id) + '"/></svg>';
      return '<div class="mpt ' + (cls || '') + '">' + h + '</div>';
    }
    const lockup = small => '<div class="lockup' + (small ? ' sm' : '') + '"><small>' + esc(BR.franchise.name.toUpperCase()) + '</small><h1><span>LLAMA</span> <b>ROYALE</b></h1>' + (small ? '' : '<em>' + esc(BR.game.tagline.toUpperCase()) + '</em>') + '</div>';
    const wordmark = (who, sub) => who.logo.asset ? '<img class="logoimg" alt="' + esc(who.name) + '" src="' + esc(who.logo.asset) + '">' : '<div class="wm ' + who.id + '"><b>' + esc(who.name.split(' ')[0].toUpperCase()) + '</b><span>' + esc(who.name.split(' ').slice(1).join(' ').toUpperCase()) + '</span></div>' + (sub ? '<small class="wsub">' + esc(sub.toUpperCase()) + '</small>' : '');
    const prompts = (extra) => { const p = device === 'pad' ? [['A', 'Select'], ['B', 'Back']] : [['Enter', 'Select'], ['Esc', 'Back']]; return (extra || []).concat(p).map(x => '<span><kbd>' + x[0] + '</kbd>' + x[1] + '</span>').join(''); };
    /* quick Music / Sound switches (main menu and pause menu): apply and save immediately, no Apply step */
    const quickBar = () => '<div class="qa">' + [['musicOn', 'MUSIC'], ['soundOn', 'SOUND']].map(([k, n]) => '<button class="qb' + (S[k] !== false ? ' on' : '') + '" data-f data-act="quick" data-arg="' + k + '">' + n + ': ' + (S[k] !== false ? 'ON' : 'OFF') + '</button>').join('') + '</div>';
    const chrome = (title, body, o2) => '<div class="scr ' + (o2 && o2.cls || '') + '"><header>' + lockup(true) + (title ? '<h2>' + esc(title) + '</h2>' : '') + '</header><main>' + body + '</main><footer><div class="pr">' + prompts(o2 && o2.prompts) + '</div><div class="brand">' + esc(BR.studio.name) + ' · ' + esc(BR.versionLabel) + '</div></footer></div>';
    const statBars = d => '<div class="stats">' + C.statBars.map(([k, label]) => { const v = d.ratings && d.ratings[k]; return v == null ? '' : '<div><span>' + label + '</span><u><s style="width:' + v * 10 + '%"></s></u><b>' + v + '</b></div>'; }).join('') + '</div>';
    /* moveset sheet (def.profile): weapon, strengths / weaknesses, combat ratings, moves by category with the player's ACTUAL key bindings */
    const bindKey = a => { const b = (PR.bindings && PR.bindings[a]) || []; return b.length ? LR.controls.pretty(b[0]) : (LR.controls.labels[a] || a); };
    const inputText = i => i === 'heavy' ? 'Hold ' + bindKey('attack') : i === 'heavyUp' ? 'Hold ' + bindKey('attack') + ' + ' + bindKey('jump') : i === 'run' ? bindKey('attack') + ' running' : i === 'passive' ? 'Passive' : i === 'shield' ? bindKey('shield') : bindKey(i);
    const MCATS = [['melee', 'Melee'], ['charged', 'Charged'], ['ranged', 'Ranged'], ['special', 'Special']], PSTATS = [['melee', 'Melee'], ['ranged', 'Ranged'], ['speed', 'Speed'], ['knockback', 'Knockback power'], ['durability', 'Durability']];
    const moveSheet = (d, full) => {
      const P = d.profile; if (!P) return statBars(d);
      const bars = '<div class="stats">' + PSTATS.map(([k, label]) => P.stats[k] == null ? '' : '<div><span>' + label + '</span><u><s style="width:' + P.stats[k] * 10 + '%"></s></u><b>' + P.stats[k] + '</b></div>').join('') + '</div>';
      const li = a => a.map(x => '<li>' + esc(x) + '</li>').join('');
      const groups = MCATS.map(([c, label]) => { const ms = P.moves.filter(x => x.cat === c); return ms.length ? '<h5>' + label + '</h5><dl class="mv">' + ms.map(x => '<dt><kbd>' + esc(inputText(x.input)) + '</kbd>' + esc(x.name) + '</dt>' + (full || c !== 'special' ? '<dd>' + esc(x.text) + '</dd>' : '')).join('') + '</dl>' : ''; }).join('');
      const ult = '<h5>Ultimate</h5><dl class="mv"><dt><kbd>' + esc(bindKey('ultimate')) + '</kbd>' + esc(d.ultimate && d.ultimate.name || '') + '</dt>' + (full ? '<dd>' + esc(d.ultimateText || '') + '</dd>' : '') + '</dl>';
      return '<p class="wpn"><span>Signature weapon</span> ' + esc(P.weapon) + '</p>' + bars + '<div class="sw"><div><h5>Strengths</h5><ul>' + li(P.strengths) + '</ul></div><div><h5>Weaknesses</h5><ul>' + li(P.weaknesses) + '</ul></div></div>' + groups + ult;
    };
    const mechanic = d => d.hudMeter && d.hudMeter.label ? d.hudMeter.label[0] + d.hudMeter.label.slice(1).toLowerCase() + ' meter' : ((d.abilityText || []).find(a => /passive/i.test(a.name)) || {}).name || '';
    const teamChip = t => t ? '<i class="tm t' + t + '">' + (t === 1 ? '●' : '▲') + ' ' + C.teamNames[t] + '</i>' : '';
    const slotLabel = (s, i) => s.type === 'human' ? 'P' + (i + 1) : 'CPU';
    const diffText = d => LR.aiDifficulty[d].label;

    /* ------------------------------------------------------------------ screens */
    const screens = {
      startup: () => boot ? '<div class="boot"></div>' : '<div class="boot gate" data-f data-act="begin"><p>' + esc(BR.game.fullTitle.toUpperCase()) + '</p><b>CLICK OR PRESS ANY KEY TO START</b><small>Sound starts with your first input (browser rule)</small></div>',
      studio_intro() {
        const st = boot && boot.steps[boot.i]; if (!st) return '<div class="boot"></div>';
        return '<div class="boot ' + st.id + '" data-k="' + boot.i + '">' + (st.id === 'parent' ? '<div class="logo lp">' + wordmark(BR.parent) + '</div>' : '<div class="logo ls">' + wordmark(BR.studio, BR.studio.relation) + '<i class="sheen"></i></div>') + '<p class="skip">Press any button to skip</p></div>';
      },
      game_intro() {
        const st = boot && boot.steps[boot.i]; if (!st) return '';
        if (st.id === 'opening') return '<div class="gi op"><p class="skip">Press any button to skip</p></div>';
        return '<div class="gi reveal" data-k="' + boot.i + '"><i class="flash big"></i>' + lockup() + '<p class="skip">Press any button to skip</p></div>';
      },
      title: () => '<div class="title"><p class="pres">' + esc(BR.presents.toUpperCase()) + '</p>' + lockup() + '<p class="press" data-f data-act="go" data-arg="main_menu">PRESS ANY BUTTON TO START</p><div class="tb l">' + esc(BR.studio.name.toUpperCase()) + ' · ' + esc(BR.studio.relation) + '</div><div class="tb r">' + esc(BR.versionLabel) + '</div></div>',
      main_menu() {
        const cur = C.mainMenu.find(m => 'main:' + m.id === focusKey) || C.mainMenu[0];
        return chrome('', '<nav class="mm">' + C.mainMenu.map(m => '<button class="mi' + (m.primary ? ' pri' : '') + '" data-f data-act="main" data-arg="' + m.id + '">' + m.label + '</button>').join('') + '<p class="desc" id="mmDesc">' + esc(cur.desc) + '</p></nav>' + quickBar(), { cls: 'main' });
      },
      /* ---- ONLINE: host or join (net/netplay.js + net/lockstep.js through cb.online) ---- */
      online() {
        const O = cb.online, st = O ? O.status() : { busy: false, error: 'Online play is not available in this build.' };
        return chrome('Online', '<div class="onl">' +
          '<section class="card"><h3>YOUR NAME</h3><input id="onName" class="tin" maxlength="16" autocomplete="off" spellcheck="false" value="' + esc(onName) + '"><p class="hint">Shown to the other players.</p></section>' +
          '<section class="card"><h3>HOST A LOBBY</h3><p>Create a room, then send the code or the invite link to up to 7 friends. You pick the rules and start the match.</p>' + btn(st.busy === 'host' ? 'CREATING…' : 'HOST LOBBY', 'onHost', null, 'pri' + (st.busy ? ' off' : '')) + '</section>' +
          '<section class="card"><h3>JOIN A LOBBY</h3><p>Type the 5-character room code your host gave you.</p><input id="onCode" class="tin code" maxlength="5" autocomplete="off" spellcheck="false" placeholder="CODE" value="' + esc(onCode) + '">' + btn(st.busy === 'join' ? 'JOINING…' : 'JOIN', 'onJoin', null, 'pri' + (st.busy ? ' off' : '')) + '</section>' +
          '</div>' + (st.error ? '<p class="err onerr">' + esc(st.error) + '</p>' : st.busy ? '<p class="hint onerr">Connecting…</p>' : '<p class="hint onerr">Everyone needs the same version of the game: reload the page before playing if it has been open a while.</p>') +
          '<div class="mbar">' + btn('BACK', 'back', null, 'ghost') + '</div>', { cls: 'onlw' });
      },
      online_lobby() {
        const O = cb.online, L = O && O.lobby(); if (!L) return chrome('Online lobby', '<p class="desc">Connecting…</p><div class="mbar">' + btn('LEAVE', 'onLeave', null, 'ghost') + '</div>');
        const host = O.role() === 'host', meId = O.meId(), me = L.players.find(p => p.id === meId) || L.players[0], N = LR.net, err = N.canStart(L);
        const cpus = Math.min(L.rules.cpus, N.MAX_PLAYERS - L.players.length);
        const rows = L.players.map(p => '<div class="opl' + (p.id === meId ? ' me' : '') + '" style="--c:' + colorOf(p.character) + '">' + portrait(p.character, 'sm') + '<b>' + esc(p.name) + (p.host ? ' <i class="crown">HOST</i>' : '') + (p.id === meId ? ' <i class="you">YOU</i>' : '') + '</b><span>' + esc(nameOf(p.character)) + '</span><em class="' + (p.ready ? 'rdy' : 'nrd') + '">' + (p.host ? '' : p.ready ? 'READY' : 'NOT READY') + '</em><small>' + (p.host ? '' : (p.ping || 0) + ' ms') + '</small></div>').join('') +
          new Array(cpus).fill(0).map((x, i) => '<div class="opl cpu"><div class="mpt sm rnd"><svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#1b2027"/><text x="50" y="66" text-anchor="middle" font-size="40" font-weight="800" fill="#9AA6B5">CPU</text></svg></div><b>CPU ' + (L.players.length + i + 1) + '</b><span>Random · ' + esc(diffText(L.rules.cpuDifficulty)) + '</span><em></em><small></small></div>').join('') +
          new Array(Math.max(0, N.MAX_PLAYERS - L.players.length - cpus)).fill(0).map(() => '<div class="opl open"><b>Open slot</b><span>Waiting for a friend…</span></div>').join('');
        const tiles = PLAY.concat(['random']).map(id => '<button class="ctile sm' + (me.character === id ? ' sel cur' : '') + '" style="--c:' + colorOf(id) + '" data-f data-act="onPick" data-arg="' + id + '">' + portrait(id) + '<span>' + esc(nameOf(id)) + '</span></button>').join('');
        const R = N.RULES, rt = { lives: v => String(v), minutes: v => v ? v + ' min' : 'Unlimited', ultFreq: v => v[0].toUpperCase() + v.slice(1), hazards: v => v === 'farm' ? 'Farm Chaos' : 'Off', arenaSize: v => v[0].toUpperCase() + v.slice(1), cpus: v => String(Math.min(v, N.MAX_PLAYERS - L.players.length)), cpuDifficulty: v => diffText(v), duplicates: v => v ? 'Allowed' : 'Off' };
        const labels = { lives: 'Lives', minutes: 'Time limit', ultFreq: 'Ultimates', hazards: 'Farm hazards', arenaSize: 'Arena size', cpus: 'CPU fighters', cpuDifficulty: 'CPU difficulty', duplicates: 'Duplicate llamas' };
        const rules = Object.keys(R).map(k => host ? stepper(labels[k], 'onRule', k, rt[k](L.rules[k])) : '<div class="row"><span>' + labels[k] + '</span><b><em>' + esc(rt[k](L.rules[k])) + '</em></b></div>').join('');
        return chrome('Online lobby', '<div class="olob"><section class="ocode"><small>ROOM CODE</small><b>' + esc(L.code) + '</b>' + btn('COPY INVITE LINK', 'onCopy', null, 'chip') + '<p class="hint">' + L.players.length + ' / ' + N.MAX_PLAYERS + ' players' + (L.inMatch ? ' · match in progress' : '') + '</p></section>' +
          '<section class="oplist">' + rows + '</section>' +
          '<section class="opick"><h3>Your llama</h3><div class="grid">' + tiles + '</div></section>' +
          '<section class="orules"><h3>Rules' + (host ? '' : ' <small>(set by the host)</small>') + '</h3>' + rules + '</section></div>' +
          '<div class="mbar">' + btn('LEAVE LOBBY', 'onLeave', null, 'ghost') + (host ? btn('START MATCH', 'onStart', null, 'pri xl' + (err ? ' off' : '')) : btn(me.ready ? 'NOT READY' : 'READY', 'onReady', null, me.ready ? 'ghost' : 'pri')) + '</div>' + (host && err ? '<p class="err">' + esc(err) + '</p>' : !host && me.ready ? '<p class="hint">Waiting for the host to start…</p>' : ''), { cls: 'olw' });
      },
      mode_select: () => chrome('Select game mode', '<div class="tiles">' + C.modeOrder.map(id => { const M = C.modes[id]; return '<button class="tile' + (M.primary ? ' pri' : '') + '" data-f data-act="mode" data-arg="' + id + '"><h3>' + esc(M.name.toUpperCase()) + '</h3><p>' + esc(M.desc) + '</p><small>' + (M.teams ? M.teams.join(' · ') : M.fighters[0] === M.fighters[1] ? M.fighters[0] + ' fighters' : M.fighters[0] + '–' + M.fighters[1] + ' fighters') + '</small></button>'; }).join('') + '</div><div class="mbar">' + btn('BACK', 'back', null, 'ghost') + '</div>'),
      match_config() {
        const c = app.mc, M = C.modes[c.mode], R = C.rules, n = MC.count(c);
        const rule = k => { const d = R[k]; if (d.teamOnly && c.mode !== 'team') return ''; if (k === 'hazardLevel' && c.rules.hazards !== 'farm') return '';
          return stepper(d.label, 'rule', k, MC.ruleText(k, c.rules[k]), d.range ? { bar: (c.rules[k] - d.range.min) / (d.range.max - d.range.min) } : null); };
        const basic = Object.keys(R).filter(k => !R[k].advanced).map(rule).join(''), adv = Object.keys(R).filter(k => R[k].advanced).map(rule).join('');
        const slots = c.slots.map((s, i) => '<div class="slot ' + s.type + '"><b class="slotn">' + (i + 1) + '</b>' +
          '<button class="chip" data-f data-act="slotType" data-arg="' + i + '">' + C.slotTypes[s.type] + '</button>' +
          (s.type === 'ai' ? '<button class="chip" data-f data-act="slotDiff" data-arg="' + i + '">' + diffText(s.difficulty) + '</button>' : s.type === 'human' ? '<span class="dev">KB + mouse</span>' : '<span class="dev dim">—</span>') +
          (c.mode === 'team' && s.type !== 'empty' ? '<button class="chip tmc t' + s.team + '" data-f data-act="slotTeam" data-arg="' + i + '">' + C.teamNames[s.team].split(' ')[0] + '</button>' : '') + '</div>').join('');
        const presets = C.presetOrder.map(id => btn(esc(C.presets[id].name), 'preset', id, 'chip' + (c.preset === id ? ' on' : ''))).join('') + PR.presets.map((p, i) => btn(esc(p.name), 'presetSaved', i, 'chip saved') + btn('×', 'presetDel', i, 'chip x', ' aria-label="Delete preset ' + esc(p.name) + '"')).join('') +
          (presetName ? '' : PR.presets.length < 8 ? btn('+ Save current', 'presetSave', null, 'chip add') : '');
        return chrome(M.name + ' · match rules', '<div class="presets"><span>Presets</span>' + presets + '</div><div class="cfg">' +
          '<section><h3>Fighters <em>' + n + '</em></h3>' + (c.mode === 'team' ? stepper('Team format', 'teamFormat', '', c.teamFormat) : c.mode === 'duel' ? '' : stepper('Number of fighters', 'count', '', String(n), { bar: (n - 2) / 6 })) + '<div class="slots">' + slots + '</div>' + stepper('All AI difficulty', 'allDiff', '', c.slots.filter(s => s.type === 'ai').every((s, _, a) => s.difficulty === a[0].difficulty) && c.slots.some(s => s.type === 'ai') ? diffText(c.slots.find(s => s.type === 'ai').difficulty) : 'Mixed') + '</section>' +
          '<section><h3>Match rules</h3>' + basic + (R.ultFreq.desc ? '<p class="hint">' + esc(R.ultFreq.desc) + '</p>' : '') + '</section>' +
          '<section><h3><button class="fold" data-f data-act="advanced">' + (c.advancedOpen ? '▾' : '▸') + ' Advanced rules</button></h3>' + (c.advancedOpen ? adv : '<p class="hint">Sudden death, respawn timing, props, duplicates, meter retention, comeback bonus and arena size.</p>') + '</section></div>' +
          '<div class="mbar">' + btn('BACK', 'back', null, 'ghost') + btn('NEXT: CHARACTERS', 'go', 'character_select', 'pri') + '</div>');
      },
      character_select() {
        const c = app.mc; if (c.slots[csSlot].type === 'empty') csSlot = c.slots.findIndex(s => s.type !== 'empty');
        const cur = csChar, d = cur === 'random' ? null : defOf(cur), act = c.slots[csSlot], errs = MC.validate(c);
        const tiles = PLAY.concat(['random']).map(id => { const users = c.slots.map((s, i) => s.type !== 'empty' && s.character === id ? i : -1).filter(i => i >= 0);
          return '<button class="ctile' + (id === cur ? ' cur' : '') + (act.character === id ? ' sel' : '') + '" style="--c:' + colorOf(id) + '" data-f data-act="char" data-arg="' + id + '">' + portrait(id) + '<span>' + esc(nameOf(id).replace(' Llama', '')) + '</span>' + (users.length ? '<i class="who">' + users.map(i => slotLabel(c.slots[i], i) === 'CPU' ? 'C' + (i + 1) : 'P' + (i + 1)).join(' ') + '</i>' : '') + '</button>'; }).join('');
        const info = d ? '<h3 style="color:' + colorOf(cur) + '">' + esc(d.name.toUpperCase()) + '</h3><small>' + esc(d.archetype || '') + '</small><p>' + esc(d.description || '') + '</p>' + moveSheet(d, false)
          : '<h3>RANDOM</h3><small>Any of the thirteen</small><p>A fighter is chosen when the battle starts.</p>';
        const cards = c.slots.map((s, i) => s.type === 'empty' ? '' : '<button class="pcard' + (i === csSlot ? ' cur' : '') + (s.ready ? ' rdy' : '') + '" style="--c:' + colorOf(s.character) + '" data-f data-act="csSlot" data-arg="' + i + '">' + portrait(s.character, 'sm') + '<b>' + slotLabel(s, i) + (s.type === 'ai' ? ' ' + (i + 1) : '') + '</b><span>' + esc(nameOf(s.character)) + '</span><small>' + (s.type === 'human' ? 'Keyboard + mouse' : 'AI · ' + diffText(s.difficulty)) + '</small>' + teamChip(s.team) + '<i class="rs">' + (s.type === 'human' ? (s.ready ? 'READY' : 'NOT READY') : 'CPU READY') + '</i></button>').join('');
        const human = act.type === 'human';
        return chrome('Choose your fighter', '<div class="cs"><div class="grid">' + tiles + '</div><div class="rot" data-rot="1"><p>Drag to rotate</p></div><aside class="info">' + info + '</aside></div><div class="cards">' + cards + '</div>' +
          '<div class="mbar">' + btn('BACK', 'back', null, 'ghost') + btn('RANDOMIZE AI', 'rndAI', null, 'ghost') + btn('RANDOMIZE ALL', 'rndAll', null, 'ghost') + btn('CLEAR', 'csClear', null, 'ghost') +
          (c.slots.some(s => s.type === 'human' && !s.ready) ? btn('READY UP', 'ready', null, 'pri') : btn('NEXT: ARENA', 'go', 'arena_select', 'pri' + (errs.length ? ' off' : ''))) + '</div>' + (errs.length && !c.slots.some(s => s.type === 'human' && !s.ready) ? '<p class="err">' + esc(errs[0]) + '</p>' : '') + '<p class="editing">Editing: <b>' + slotLabel(act, csSlot) + (human ? '' : ' ' + (csSlot + 1)) + '</b></p>', { cls: 'csel' });
      },
      arena_select() {
        const c = app.mc, ids = LR.arenas.ids().filter(id => LR.arenas.get(id).selectable);
        return chrome('Select arena', ids.map(id => { const A = LR.arenas.resolve(id, MC.count(c), c.rules.arenaSize); let svg = ''; try { svg = LR.arenaTools.previewSVG(A, 480, 300); } catch (e) { svg = ''; }
          return '<div class="arena' + (c.arena === id ? ' cur' : '') + '"><div class="arpv">' + svg + '</div><div class="arinfo"><h3>' + esc(A.name.toUpperCase()) + '</h3><small>' + esc((A.location || '').toUpperCase()) + '</small><p>“' + esc(A.description || '') + '”</p><ul><li>Players <b>' + A.players.min + '–' + A.players.max + '</b></li><li>This match <b>' + (A.size === 'compact' ? 'Compact' : 'Standard') + ' · ' + A.rect.hx * 2 + ' × ' + A.rect.hz * 2 + ' m</b></li></ul>' +
            stepper(C.rules.arenaSize.label, 'rule', 'arenaSize', MC.ruleText('arenaSize', c.rules.arenaSize)) + stepper(C.rules.hazards.label, 'rule', 'hazards', MC.ruleText('hazards', c.rules.hazards)) + '</div></div>'; }).join('') +
          '<div class="mbar">' + btn('BACK', 'back', null, 'ghost') + btn('CONFIRM ARENA', 'go', 'lobby', 'pri') + '</div>', { cls: 'asel' });
      },
      lobby() {
        const c = app.mc, errs = MC.validate(c);
        const cards = c.slots.map((s, i) => s.type === 'empty' ? '' : '<div class="pcard rdy" style="--c:' + colorOf(s.character) + '">' + portrait(s.character, 'sm') + '<b>' + slotLabel(s, i) + (s.type === 'ai' ? ' ' + (i + 1) : '') + '</b><span>' + esc(nameOf(s.character)) + '</span><small>' + (s.type === 'human' ? 'Keyboard + mouse' : 'AI · ' + diffText(s.difficulty)) + '</small>' + teamChip(s.team) + '</div>').join('');
        return chrome('Ready to battle', '<div class="lobby"><section class="sum"><h3>Match</h3><dl>' + MC.summary(c).map(r => '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>').join('') + '</dl></section><section class="go">' +
          btn('START BATTLE', 'launch', 'battle', 'pri xl' + (errs.length ? ' off' : '')) + (errs.length ? '<p class="err">' + errs.map(esc).join('<br>') + '</p>' : '') + btn('EDIT CHARACTERS', 'go', 'character_select', 'ghost') + btn('EDIT MATCH RULES', 'go', 'match_config', 'ghost') + btn('CHANGE ARENA', 'go', 'arena_select', 'ghost') + btn('BACK TO MAIN MENU', 'go', 'main_menu', 'ghost') + '</section></div><div class="cards">' + cards + '</div>');
      },
      loading() {
        const A = load.arena || LR.arenas.get('kahler_farms'); let svg = ''; try { svg = LR.arenaTools.previewSVG(load.arenaFull || LR.arenas.resolve('kahler_farms', 4), 480, 300); } catch (e) { svg = ''; }
        return '<div class="load"><div class="lt"><small>' + esc(BR.game.fullTitle.toUpperCase()) + '</small><h2>' + esc((A.name || '').toUpperCase()) + '</h2><em>' + esc((A.location || '').toUpperCase()) + '</em></div><div class="lpv">' + svg + '</div>' +
          '<div class="lf">' + (load.roster || []).map(r => '<div class="pcard" style="--c:' + colorOf(r.character) + '">' + portrait(r.character, 'sm') + '<b>' + r.tag + '</b><span>' + esc(nameOf(r.character)) + '</span>' + teamChip(r.team) + '</div>').join('') + '</div>' +
          '<div class="lb"><u><s style="width:' + Math.round(load.p * 100) + '%"></s></u><span>' + esc(load.label) + ' ' + Math.round(load.p * 100) + '%</span></div><p class="tip"><b>TIP</b> ' + esc(load.tip) + '</p><div class="tb r">' + esc(BR.studio.name) + '</div></div>';
      },
      settings() {
        if (!draft) { draft = Object.assign({}, S); draftB = JSON.parse(JSON.stringify(PR.bindings)); }
        const cat = C.settingsCategories.find(x => x.id === setCat) || C.settingsCategories[0], D = LR.controls.settings;
        const row = k => { const d = D[k], v = draft[k]; if (!d) return '';
          if (d.options) return stepper(d.label, 'set', k, k === 'defaultDifficulty' ? diffText(v) : k === 'defaultPreset' ? C.presets[v].name : k === 'openingMode' ? ({ first: 'First launch only', always: 'Every launch', never: 'Never' })[v] : v);
          if (typeof d.value === 'boolean') return stepper(d.label, 'set', k, v ? 'On' : 'Off', { cls: v ? 'on' : '' });
          const pct = d.min === 0 && d.max === 1 || k === 'renderScale'; return stepper(d.label, 'set', k, pct ? Math.round(v * 100) + '%' : String(Math.round(v * 100) / 100), { bar: (v - d.min) / (d.max - d.min) }); };
        const binds = cat.bindings ? '<h4>Keyboard and mouse bindings</h4><div class="binds">' + Object.keys(LR.controls.names).filter(a => LR.bindings.RESERVED.indexOf(a) < 0).map(a => '<div class="row bind' + (rebind && rebind.action === a ? ' cap' : '') + '" data-f data-act="rebind" data-arg="' + a + '"><span>' + esc(LR.controls.names[a]) + '</span><b><em>' + (rebind && rebind.action === a ? (rebind.conflict ? 'Used by ' + esc(rebind.conflict) + ' — press again to swap' : 'Press a key or mouse button…') : esc((draftB[a] || []).map(LR.controls.pretty).join(' / '))) + '</em></b></div>').join('') + '</div>' + btn('RESET CONTROLS TO DEFAULT', 'bindReset', null, 'ghost') : '';
        return chrome('Settings', '<div class="set"><nav>' + C.settingsCategories.map(x => '<button class="mi' + (x.id === cat.id ? ' on' : '') + '" data-f data-act="setCat" data-arg="' + x.id + '">' + x.name.toUpperCase() + '</button>').join('') + '</nav><section>' + cat.keys.map(row).join('') + (cat.actions ? btn('TOGGLE FULLSCREEN', 'fullscreen', null, 'ghost') : '') + binds + '</section></div>' +
          '<div class="mbar">' + btn('CANCEL', 'setCancel', null, 'ghost') + btn('RESTORE DEFAULTS', 'setDefaults', null, 'ghost') + btn('APPLY CHANGES', 'setApply', null, 'pri') + '</div>', { cls: 'sset' });
      },
      training() {
        const t = app.training, T = C.training, inPause = app.prev === 'paused' && cb.inMatch();
        return chrome('Training', '<div class="cfg tr"><section><h3>You</h3>' + stepper('Character', 'tr', 'character', nameOf(t.character)) + stepper('Starting damage', 'tr', 'startDamage', t.startDamage + '%', { bar: t.startDamage / T.startDamage.max }) + stepper('Instant ultimate charge', 'tr', 'instantUlt', t.instantUlt ? 'On' : 'Off') + stepper('Infinite lives', 'tr', 'infiniteLives', t.infiniteLives ? 'On' : 'Off') + stepper('Unlimited time', 'tr', 'unlimitedTime', t.unlimitedTime ? 'On' : 'Off') + '</section>' +
          '<section><h3>Opponent</h3>' + stepper('Opponent', 'tr', 'opponent', t.opponent === 'training_dummy' ? 'Training dummy' : nameOf(t.opponent)) + stepper('Behaviour', 'tr', 'behavior', T.behaviorText[t.behavior]) + (t.behavior === 'ai' ? stepper('AI difficulty', 'tr', 'difficulty', diffText(t.difficulty)) : '') + stepper('Debug information', 'tr', 'debug', t.debug ? 'On' : 'Off') + stepper('Arena', 'tr', 'arena', (LR.arenas.get(t.arena || 'kahler_farms') || {}).name || t.arena) +
          '<h3>Developer</h3>' + stepper('Ultimate test mode', 'tr', 'ultTest', t.ultTest ? 'On' : 'Off', { cls: t.ultTest ? 'on' : '' }) +
          '<p class="hint">' + (t.ultTest ? 'Ultimate test: your meter is always full (press ' + esc(bindKey('ultimate')) + '), three dummies to hit, full-size arena. In the match, [ and ] switch character.' : 'Restarting the match resets both positions.') + '</p></section></div>' +
          '<div class="mbar">' + btn('BACK', 'back', null, 'ghost') + btn(inPause ? 'APPLY AND RESET' : 'START TRAINING', 'launch', 'training', 'pri') + '</div>', { cls: inPause ? 'sset' : '' });
      },
      roster() {
        const d = defOf(rosterChar), key = a => (LR.controls.labels[a] || '');
        const riv = (d.rivalries || []).map(r => LR.characters.has(r.with) ? defOf(r.with).name : null).filter(Boolean);
        return chrome('Character roster', '<div class="ros"><nav>' + PLAY.map(id => '<button class="mi' + (id === rosterChar ? ' on' : '') + '" style="--c:' + colorOf(id) + '" data-f data-act="roster" data-arg="' + id + '">' + esc(defOf(id).name.toUpperCase()) + '</button>').join('') + '</nav><div class="rot" data-rot="1"><p>Drag to rotate</p></div><aside class="info wide">' + portrait(rosterChar, 'sm') + '<h3 style="color:' + colorOf(rosterChar) + '">' + esc(d.name.toUpperCase()) + '</h3><small>' + esc(d.archetype || '') + (d.title ? ' · ' + esc(d.title) : '') + '</small><p>' + esc(d.description || '') + '</p>' + (d.profile ? moveSheet(d, true) : statBars(d) +
          '<h4>Abilities</h4><dl class="abl">' + (d.abilityText || []).map(a => '<dt>' + esc(a.name) + '</dt><dd>' + esc(a.text) + '</dd>').join('') + '<dt>Ultimate (' + key('ultimate') + '): ' + esc(d.ultimate && d.ultimate.name || '') + '</dt><dd>' + esc(d.ultimateText || '') + '</dd></dl>') +
          (d.hudMeter ? '<h4>Unique resource</h4><p>' + esc(mechanic(d)) + (d.hudMeter.levels ? ': ' + d.hudMeter.levels.map(l => esc(l.name)).join(' → ') : '') + '</p>' : '') + (riv.length ? '<h4>Rivalries</h4><p>' + riv.map(esc).join(', ') + '</p>' : '') + '</aside></div><div class="mbar">' + btn('BACK', 'back', null, 'ghost') + '</div>', { cls: 'rost' });
      },
      radio() {
        const M = LR.audio.music, ST = LR.soundtrack, A = ST.album; if (!M) return chrome('Llama Radio', '<p class="desc">The soundtrack player is not available in this build.</p>' + '<div class="mbar">' + btn('BACK', 'back', null, 'ghost') + '</div>');
        const st = M.status(), list = M.tracks(), p = M.prefs(), shown = p.filter === 'favorites' ? list.filter(t => t.favorite) : list, vol = S.musicVolume == null ? 1 : S.musicVolume;
        const ic = { prev: '<path d="M6 5h2v14H6zM20 5v14L9 12z"/>', next: '<path d="M16 5h2v14h-2zM4 5l11 7L4 19z"/>', play: '<path d="M7 4.5v15l13-7.5z"/>', pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
          shuffle: '<path d="M3 7h3.5c1.6 0 2.7.7 3.6 2l3.8 6c.9 1.3 2 2 3.600 2H18v-2.500l4 3.500-4 3.500V19h-1c-2 0-3.500-.8-4.600-2.400L8.600 10.600C8 9.600 7.400 9 6.500 9H3zM3 17h3.500c.9 0 1.500-.4 2-1.200l.8-1.300 1.400 2.200C9.800 18.100 8.500 19 6.500 19H3zM18 5V3.500l4 3.500-4 3.500V9h-1.500c-.8 0-1.300.3-1.800 1l-.8 1.300-1.400-2.200C12.600 7.800 14 7 16 7z"/>', repeat: '<path d="M7 7h10v3l4-4-4-4v3H5v6h2zM17 17H7v-3l-4 4 4 4v-3h12v-6h-2z"/>' };
        const icon = k => '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true">' + ic[k] + '</svg>';
        const star = on => '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M12 2.500l2.900 6.200 6.600.8-4.900 4.600 1.300 6.700L12 17.500l-5.900 3.300 1.300-6.700L2.500 9.500l6.600-.8z"' + (on ? '' : ' fill="none" stroke="currentColor" stroke-width="1.800"') + '/></svg>';
        const rows = shown.map(t => '<div class="trow' + (t.current ? ' cur' : '') + (t.unavailable ? ' bad' : '') + '"><button class="trk" data-f data-act="radioPlay" data-arg="' + t.id + '"><b class="no">' + String(t.no).padStart(2, '0') + '</b><span class="tt">' + esc(t.title) + '</span>' + (t.current && !st.paused ? '<i class="eq"><s></s><s></s><s></s></i>' : '') + '<em class="du">' + (t.unavailable ? 'MISSING' : ST.fmtTime(t.duration)) + '</em></button>' +
          '<button class="tg star' + (t.favorite ? ' on' : '') + '" data-f data-act="radioFav" data-arg="' + t.id + '" title="Favourite">' + star(t.favorite) + '</button><button class="tg gp' + (t.enabled ? ' on' : '') + '" data-f data-act="radioEnable" data-arg="' + t.id + '" title="Play this track during battles">' + (t.enabled ? 'IN BATTLE' : 'BATTLE OFF') + '</button></div>').join('');
        const frac = st.duration ? Math.min(1, st.time / st.duration) : 0, bars = new Array(32).fill('<i></i>').join('');
        const np = '<section class="np"><small>NOW PLAYING' + (st.id ? ' · ' + String(st.no).padStart(2, '0') + ' / ' + A.count : '') + '</small><h3 id="rTitle">' + esc(st.title || 'Nothing playing') + '</h3><p class="alb">' + esc(A.subtitle) + '</p><div class="viz" id="rViz">' + bars + '</div>' +
          '<div class="seek" id="rSeek" data-seekbar="1" data-f data-step="1" data-act="radioSeek"><u><s id="rBar" style="width:' + (frac * 100).toFixed(2) + '%"></s></u><div class="tm"><span id="rEl">' + ST.fmtTime(st.time) + '</span><span id="rRem">-' + ST.fmtTime(Math.max(0, st.duration - st.time)) + '</span></div></div>' +
          '<div class="ctl"><button class="cb' + (p.shuffle ? ' on' : '') + '" data-f data-act="radioShuffle" title="Shuffle">' + icon('shuffle') + '<span>SHUFFLE</span></button><button class="cb" data-f data-act="radioPrev" title="Previous">' + icon('prev') + '</button><button class="cb big" id="rPlay" data-f data-act="radioToggle" title="Play / pause">' + icon(st.paused ? 'play' : 'pause') + '</button><button class="cb" data-f data-act="radioNext" title="Next">' + icon('next') + '</button>' +
          '<button class="cb' + (p.repeat !== 'off' ? ' on' : '') + '" data-f data-act="radioRepeat" title="Repeat">' + icon('repeat') + '<span>REPEAT ' + (p.repeat === 'one' ? 'TRACK' : p.repeat === 'all' ? 'PLAYLIST' : 'OFF') + '</span></button></div>' +
          '<div class="vol" id="rVol" data-volbar="1" data-f data-step="1" data-act="radioVol"><span>MUSIC VOLUME</span><u><s style="width:' + Math.round(vol * 100) + '%"></s></u><em>' + Math.round(vol * 100) + '%</em></div></section>';
        const head = '<div class="alb2"><small>' + esc(A.heading) + '</small><h2>' + esc(A.title) + '</h2><p>' + esc(A.countText) + ' · ' + esc(A.producedBy) + ' · ' + esc(A.relation) + '</p></div>';
        const lst = '<section class="tl"><div class="tlh"><b>SOUNDTRACK</b><button class="cb sm' + (p.filter === 'favorites' ? ' on' : '') + '" data-f data-act="radioFilter">' + star(p.filter === 'favorites') + '<span>' + (p.filter === 'favorites' ? 'FAVOURITES' : 'ALL TRACKS') + '</span></button></div><div class="tls">' + (rows || '<p class="desc">No favourites yet. Press the star next to a track.</p>') + '</div><p class="note">IN BATTLE decides which tracks the in-game playlist can pick. The music keeps playing through the menus.</p></section>';
        return chrome('Llama Radio', head + '<div class="radio">' + np + lst + '</div><div class="mbar">' + btn('BACK', 'back', null, 'ghost') + '</div>', { cls: 'radiow' });
      },
      credits: () => chrome('Credits', '<div class="cred">' + C.credits.map((s, i) => '<section' + (i === 0 ? ' class="top"' : '') + '><h3>' + esc(s.title) + '</h3>' + s.lines.map(l => '<p>' + esc(l) + '</p>').join('') + '</section>').join('') + '<section><h3>Version</h3><p>' + esc(BR.game.fullTitle) + ' ' + esc(BR.versionLabel) + '</p></section></div><div class="mbar">' + btn('BACK', 'back', null, 'ghost') + btn('WATCH OPENING CINEMATIC', 'watchOpening', null, 'pri') + '</div>'),
      paused() {
        if (cb.online && cb.online.inMatch()) return '<div class="pausew"><div class="panel"><small>ONLINE MATCH · ' + esc(cb.online.code()) + '</small><h2>MENU</h2><p class="hint">The match keeps running for everyone while this menu is open.</p>' + btn('RESUME', 'resume', null, 'mi pri') + btn('SETTINGS', 'go', 'settings', 'mi') + btn('LEAVE MATCH', 'onAskLeave', null, 'mi') + '</div></div>';
        const tr = cb.matchMode() === 'training';
        return '<div class="pausew"><div class="panel"><small>' + esc(BR.game.fullTitle.toUpperCase()) + '</small><h2>PAUSED</h2>' + btn('RESUME', 'resume', null, 'mi pri') + btn('RESTART MATCH', 'askRestart', null, 'mi') + btn('SETTINGS', 'go', 'settings', 'mi') + (tr ? btn('TRAINING OPTIONS', 'go', 'training', 'mi') : btn('RETURN TO CHARACTER SELECTION', 'askChars', null, 'mi')) + btn('RETURN TO MAIN MENU', 'askMenu', null, 'mi') + quickBar() + '</div></div>';
      },
      victory() {
        const r = results; if (!r) return '';
        if (victory && victory.phase === 'game') return '<div class="vic game">' + (victory.timeUp && victory.t < 800 ? '<h1 class="game time">TIME!</h1>' : '<h1 class="game">GAME!</h1>') + '</div>';
        return '<div class="vic cer"><p class="skip">Press any button to skip to the results</p></div>';
      },
      results() {
        const r = results; if (!r) return ''; const tr = cb.matchMode() === 'training', onl = cb.online && cb.online.active() && cb.matchMode() === 'online';
        const nAw = id => r.awards.filter(a => a.playerId === id).length;
        const aw = id => r.awards.filter(a => a.playerId === id).map(a => '<i class="aw" title="' + esc(a.text) + '">' + esc(a.title) + '</i>').join('');
        const head = r.draw ? 'DRAW' : r.winnerTeam ? C.teamNames[r.winnerTeam] : r.rows.filter(x => x.place === 1).map(x => x.characterName).join(' & ');
        const reason = r.reason === 'time' ? 'Time up — decided on lives, then damage' : r.suddenDeath ? 'Decided in sudden death' : r.reason === 'humans_out' ? 'All players knocked out' : r.draw ? 'No winner' : 'Last fighter standing';
        const row = x => '<tr class="' + (x.human ? 'me ' : '') + (x.medal || '') + (expanded[x.id] ? ' open' : '') + '" style="--c:' + x.color + '"><td class="plc">' + x.place + (x.tied ? '<small>=</small>' : '') + '</td><td class="ftr"><div>' + portrait(x.character, 'xs') + '<b>' + esc(x.characterName) + '</b><small>' + (x.human ? 'P' + x.playerNo + ' · Human' : 'CPU ' + x.playerNo + ' · AI ' + esc(diffText(x.difficulty || 'normal'))) + '</small>' + teamChip(x.team) + (nAw(x.id) ? '<i class="aw">' + nAw(x.id) + (nAw(x.id) > 1 ? ' awards' : ' award') + '</i>' : '') + '</div></td><td>' + (x.lives == null ? '∞' : x.lives) + '</td><td>' + x.kos + '</td><td>' + x.falls + '</td><td>' + x.dealt + '%</td><td>' + x.taken + '%</td><td>' + x.ults + '</td><td>' + x.envFalls + '</td><td>' + btn(expanded[x.id] ? '−' : '+', 'rowToggle', x.id, 'chip', ' aria-label="Details"') + '</td></tr>' +
          (expanded[x.id] ? '<tr class="det"><td></td><td colspan="9"><span>Self-eliminations <b>' + x.selfFalls + '</b></span><span>Lives lost to hazards <b>' + x.envFalls + '</b></span><span>Strongest launch <b>' + x.maxKnockback.toFixed(2) + '</b></span><span>Time on stage <b>' + x.survival + '</b></span><span>Time airborne <b>' + x.airTime + '</b></span><span>Reaction <b>' + esc(x.reaction) + '</b></span></td></tr>' : '');
        return chrome('Results', '<div class="res"><div class="rh" style="--c:' + (r.winnerCharacter ? colorOf(r.winnerCharacter) : '#FACC15') + '"><small>' + (r.draw ? 'NO WINNER' : r.winnerTeam ? 'WINNING TEAM' : 'WINNER') + '</small><h3>' + esc(head.toUpperCase()) + '</h3><em>' + esc(reason) + ' · ' + r.durationText + '</em>' +
          (r.awards.length ? '<ul class="awl">' + r.awards.map(a => '<li><b>' + esc(a.title) + '</b><span>' + esc(r.rows.find(x => x.id === a.playerId).characterName) + ' · ' + esc(a.text) + '</span></li>').join('') + '</ul>' : '') + '</div>' +
          '<div class="rtab"><table><tr><th></th><th>Fighter</th><th>Lives</th><th>KOs</th><th>Deaths</th><th>Dealt</th><th>Taken</th><th>Ultimates</th><th title="Lives lost to Kahler Farms hazards">Hazard KOs</th><th></th></tr>' + r.rows.map(row).join('') + '</table></div></div>' +
          (onl ? '<div class="mbar">' + btn('LEAVE ONLINE', 'onLeave', null, 'ghost') + btn('VIEW DETAILED STATISTICS', 'go', 'stats', 'ghost') + btn('BACK TO LOBBY', 'onBackLobby', null, 'pri') + '</div>' : '') + (onl ? '' : '<div class="mbar">' + btn('RETURN TO MAIN MENU', 'go', 'main_menu', 'ghost') + btn('VIEW DETAILED STATISTICS', 'go', 'stats', 'ghost') + (tr ? btn('TRAINING OPTIONS', 'go', 'training', 'ghost') : btn('CHANGE ARENA', 'go', 'arena_select', 'ghost') + btn('CHANGE MATCH RULES', 'go', 'match_config', 'ghost') + btn('CHANGE CHARACTERS', 'go', 'character_select', 'ghost')) + btn('REMATCH', 'launch', 'rematch', 'pri') + '</div>'), { cls: 'rscr' });
      },
      stats() {
        const r = results, CAR = LR.profile.career; if (!r) return '';
        const cols = [['Place', x => x.place + (x.tied ? '=' : '')], ['Lives', x => x.lives == null ? '∞' : x.lives], ['KOs', x => x.kos], ['Deaths', x => x.falls], ['Self-elims', x => x.selfFalls], ['Hazard KOs', x => x.envFalls], ['Dealt', x => x.dealt + '%'], ['Taken', x => x.taken + '%'], ['Ultimates', x => x.ults], ['Strongest launch', x => x.maxKnockback.toFixed(2)], ['On stage', x => x.survival], ['Airborne', x => x.airTime]];
        const car = side => { if (!CAR) return ''; const Su = LR.career.summary(CAR, side); return '<section><h3>' + (side === 'human' ? 'Your career (this device)' : 'AI fighters') + '</h3><dl>' + [['Matches', Su.played], ['Wins', Su.wins + ' (' + Su.winPct + '%)'], ['1st / 2nd / 3rd', Su.first + ' / ' + Su.second + ' / ' + Su.third], ['Last place', Su.last], ['Average placement', Su.avgPlace == null ? '—' : Su.avgPlace], ['Eliminations', Su.kos], ['Damage dealt', Su.dealt + '%'], ['Ultimates', Su.ults], ['Longest win streak', Su.bestStreak], ['Most played', Su.mostPlayed ? nameOf(Su.mostPlayed) : '—'], ['Most successful', Su.mostSuccessful ? nameOf(Su.mostSuccessful) : '— (3+ matches needed)']].map(([a, b]) => '<dt>' + a + '</dt><dd>' + esc(b) + '</dd>').join('') + '</dl></section>'; };
        return chrome('Detailed statistics', '<div class="dst"><table><tr><th>Fighter</th>' + cols.map(c => '<th>' + c[0] + '</th>').join('') + '</tr>' + r.rows.map(x => '<tr class="' + (x.medal || '') + '" style="--c:' + x.color + '"><td class="ftr"><div>' + portrait(x.character, 'xs') + '<b>' + esc(x.characterName) + '</b><small>' + (x.human ? 'P' + x.playerNo : 'CPU ' + x.playerNo) + '</small></div></td>' + cols.map(c => '<td>' + esc(c[1](x)) + '</td>').join('') + '</tr>').join('') + '</table>' +
          '<div class="car">' + car('human') + car('ai') + '</div><p class="hint">Assists and crowd-control effects are not tracked yet, so they are not shown. Career statistics are stored only on this device.</p></div><div class="mbar">' + btn('BACK TO RESULTS', 'go', 'results', 'pri') + '</div>', { cls: 'rscr' });
      }
    };
    const dialogHTML = () => !dialog ? '' : '<div class="dlg"><div class="panel"><h2>' + esc(dialog.title) + '</h2>' + (dialog.text ? '<p>' + esc(dialog.text) + '</p>' : '') + (dialog.input ? '<input id="dlgIn" maxlength="24" value="' + esc(dialog.input) + '">' : '') + '<div class="mbar">' + btn(esc(dialog.no || 'CANCEL'), 'dlgNo', null, 'ghost') + btn(esc(dialog.yes), 'dlgYes', null, 'pri') + '</div></div></div>';

    /* ------------------------------------------------------------------ render + focus */
    const DEFAULT_FOCUS = { online: 'onHost:', online_lobby: 'onStart:', main_menu: 'main:play', mode_select: 'mode:ffa', lobby: 'launch:battle', results: 'launch:rematch', stats: 'go:results', paused: 'resume:', title: 'go:main_menu', arena_select: 'go:lobby', credits: 'back:', training: 'launch:training', radio: 'radioToggle:' };
    const keyOf = el => el ? (el.dataset.act || '') + ':' + (el.dataset.arg == null ? '' : el.dataset.arg) : null;
    const focusables = () => { const scope = dialog && root.querySelector ? root.querySelector('.dlg') : root; return scope && scope.querySelectorAll ? Array.prototype.slice.call(scope.querySelectorAll('[data-f]')) : []; };
    function setFocus(el, quiet) {
      if (!el) return; const k = keyOf(el);
      focusables().forEach(e => e.classList.toggle('foc', e === el));
      if (k !== focusKey) { focusKey = k; if (!quiet) sound('ui_move'); onFocus(el); }
      if (el.scrollIntoView && !quiet) { try { el.scrollIntoView({ block: 'nearest' }); } catch (e) { /* old browsers */ } }
    }
    function onFocus(el) {
      const a = el.dataset.act, arg = el.dataset.arg;
      if (a === 'main') { const d = root.querySelector && root.querySelector('#mmDesc'); const m = C.mainMenu.find(x => x.id === arg); if (d && m) d.textContent = m.desc; }
      if (a === 'char' && arg !== csChar) { csChar = arg; cb.highlight(arg === 'random' ? null : arg); render(true); }
      if (a === 'roster' && arg !== rosterChar) { rosterChar = arg; cb.highlight(arg); render(true); }
    }
    function layout() { const w = (o.wrap && o.wrap.clientWidth) || 900; root.style.fontSize = (w / 100 * (S.textSize || 1)) + 'px'; root.classList.toggle('hc', !!S.highContrast); root.classList.toggle('redm', !!S.reducedMotion); }
    function render(keepFocus) {
      const st = app.state, fn = screens[st];
      const html = (fn ? fn() : '') + dialogHTML() + (toast ? '<div class="mtoast">' + esc(toast) + '</div>' : '');
      root.className = 'st-' + st + (dialog ? ' dlgopen' : ''); layout();
      root.style.display = st === 'match' || st === 'arena_intro' ? 'none' : 'block';
      if (html !== lastHtml) { root.innerHTML = html; lastHtml = html; wire(); }
      const list = focusables(); if (!list.length) return;
      let el = list.find(e => keyOf(e) === focusKey);
      if (!el && !keepFocus) el = list.find(e => keyOf(e) === (dialog ? 'dlgYes:' : DEFAULT_FOCUS[st])) || list.find(e => e.classList.contains('pri')) || list[0];
      if (!el) el = list[0];
      focusKey = keyOf(el); list.forEach(e => e.classList.toggle('foc', e === el));
    }
    function wire() {
      const rot = root.querySelector && root.querySelector('[data-rot]');
      if (rot && rot.addEventListener) { let drag = null; rot.addEventListener('pointerdown', e => { drag = e.clientX; }); rot.addEventListener('pointermove', e => { if (drag != null) { cb.rotate((e.clientX - drag) * .012); drag = e.clientX; } }); ['pointerup', 'pointerleave'].forEach(t => rot.addEventListener(t, () => { drag = null; })); }
      if (app.state === 'radio' && root.querySelector) { radioPointer(root.querySelector('#rSeek'), 'seek'); radioPointer(root.querySelector('#rVol'), 'vol'); }
      const inp = root.querySelector && root.querySelector('#dlgIn'); if (inp && inp.focus) { try { inp.focus(); inp.select(); } catch (e) { /* not focusable */ } }
    }
    const say = t => { toast = t; toastT = 2200; render(true); };

    /* ------------------------------------------------------------------ actions (the single dispatch) */
    function go(to) {
      if (to === 'character_select' || to === 'roster' || to === 'training') { /* preview scene */ }
      const from = app.state; if (!LR.app.go(app, to)) { sound('ui_error'); return false; }
      focusKey = null; dialog = null; rebind = null; presetName = false;
      if (to === 'settings') { draft = null; setCat = 'graphics'; }
      if (to === 'character_select') { csSlot = Math.max(0, app.mc.slots.findIndex(s => s.type === 'human')); csChar = app.mc.slots[csSlot].character === 'random' ? PR.lastCharacter : app.mc.slots[csSlot].character; }
      cb.onState(to, from); render(); return true;
    }
    function back() {
      if (rebind) { rebind = null; render(true); return; }
      if (dialog) { act('dlgNo'); return; }
      const st = app.state;
      if (st === 'paused') { act('resume'); return; }
      if (st === 'settings') { act('setCancel'); return; }
      if (st === 'stats') { sound('ui_back'); go('results'); return; }
      if (st === 'online_lobby') { act('onLeave'); return; }
      if (st === 'results' || st === 'title' || st === 'loading' || st === 'victory') return;
      const t = LR.app.backTarget(app); if (t) { sound('ui_back'); go(t); }
    }
    const persist = () => { PR.matchConfig = app.mc; PR.training = app.training; LR.saveSettings(); };
    const cycle = (list, v, dir) => list[(list.indexOf(v) + dir + list.length) % list.length];
    const ask = (title, text, yes, fn, extra) => { dialog = Object.assign({ title, text, yes, fn }, extra || {}); focusKey = 'dlgYes:'; render(); };
    const ACT = {
      go(arg) { if (arg === 'arena_select' || arg === 'lobby') { if (app.state === 'character_select' && MC.validate(app.mc).length) { sound('ui_error'); say(MC.validate(app.mc)[0]); return; } } sound('ui_select'); persist(); go(arg); },
      back() { back(); },
      radioPlay(arg) { const M = LR.audio.music; if (M && M.play(arg)) sound('ui_select'); else sound('ui_error'); render(true); },
      radioToggle() { const M = LR.audio.music; if (M) M.toggle(); sound('ui_move'); render(true); },
      radioPrev() { const M = LR.audio.music; if (M) M.prev(); sound('ui_move'); render(true); },
      radioNext() { const M = LR.audio.music; if (M) M.next(); sound('ui_move'); render(true); },
      radioShuffle() { const M = LR.audio.music; if (M) M.setShuffle(!M.prefs().shuffle); sound('ui_move'); render(true); },
      radioRepeat() { const M = LR.audio.music; if (M) M.cycleRepeat(); sound('ui_move'); render(true); },
      radioFilter() { const M = LR.audio.music; if (M) M.setFilter(M.prefs().filter === 'favorites' ? 'all' : 'favorites'); sound('ui_move'); render(true); },
      radioFav(arg) { const M = LR.audio.music; if (!M) return; const on = M.toggleFavorite(arg); sound('ui_move'); say(on ? 'Added to favourites' : 'Removed from favourites'); },
      radioEnable(arg) { const M = LR.audio.music; if (!M) return; const r = M.toggleEnabled(arg); if (r === null) { sound('ui_error'); say('At least one track must stay in the battle playlist'); return; } sound('ui_move'); render(true); },
      radioVol(arg, dir) { const v = Math.min(1, Math.max(0, Math.round(((S.musicVolume == null ? 1 : S.musicVolume) + (dir || 1) * .05) * 100) / 100)); S.musicVolume = v; if (draft) draft.musicVolume = v; LR.saveSettings(); render(true); },
      radioVolSet(arg, frac) { const v = Math.min(1, Math.max(0, Math.round(+frac * 20) / 20)); S.musicVolume = v; if (draft) draft.musicVolume = v; LR.saveSettings(); try { const b = root.querySelector('#rVol s'), t = root.querySelector('#rVol em'); if (b && b.style) b.style.width = Math.round(v * 100) + '%'; if (t) t.textContent = Math.round(v * 100) + '%'; } catch (e) { /* cosmetic */ } },       // in place: a re-render would drop the drag
      radioSeek(arg, dir) { const M = LR.audio.music; if (M) M.seekBy((dir || 1) * 5); },
      quick(arg) { if (arg !== 'musicOn' && arg !== 'soundOn') return; S[arg] = S[arg] === false; if (draft) draft[arg] = S[arg]; LR.saveSettings(); sound('ui_move'); render(true); },
      main(arg) { const m = C.mainMenu.find(x => x.id === arg); if (!m) return; sound('ui_select'); if (m.confirm === 'exit') ask('EXIT ' + BR.game.shortTitle.toUpperCase() + '?', 'Your settings are saved. The browser version returns to the title screen.', 'EXIT GAME', () => { persist(); go('title'); }); else { if (m.to === 'mode_select' && app.state === 'main_menu') { /* keep the last configuration */ } go(m.to); } },
      mode(arg) { sound('ui_select'); MC.setMode(app.mc, arg); if (S.defaultPreset && arg === 'ffa' && S.defaultPreset !== 'standard') MC.applyPreset(app.mc, S.defaultPreset); persist(); go('match_config'); },
      preset(arg) { sound('ui_select'); MC.applyPreset(app.mc, arg); persist(); render(true); },
      presetSaved(arg) { const p = PR.presets[+arg]; if (!p) return; sound('ui_select'); MC.applyPreset(app.mc, p); persist(); render(true); },
      presetDel(arg) { const p = PR.presets[+arg]; if (!p) return; ask('DELETE PRESET?', p.name, 'DELETE', () => { PR.presets.splice(+arg, 1); persist(); }); },
      presetSave() { ask('SAVE PRESET', 'Name this match configuration.', 'SAVE', () => { const el = root.querySelector && root.querySelector('#dlgIn'); const name = (el && el.value) || dialog.input; PR.presets.push(MC.toPreset(app.mc, name)); persist(); say('Preset saved'); }, { input: 'My preset ' + (PR.presets.length + 1) }); },
      rule(arg, dir) { MC.stepRule(app.mc, arg, dir || 1); sound('ui_move'); persist(); cb.onConfig && cb.onConfig(); render(true); },
      count(arg, dir) { const n = MC.count(app.mc); MC.setCount(app.mc, n + (dir || 1)); if (MC.count(app.mc) === n) sound('ui_error'); else sound('ui_move'); app.mc.preset = 'custom'; persist(); render(true); },
      teamFormat(arg, dir) { MC.setTeamFormat(app.mc, cycle(C.modes.team.teams, app.mc.teamFormat, dir || 1)); sound('ui_move'); persist(); render(true); },
      allDiff(arg, dir) { const ai = app.mc.slots.find(s => s.type === 'ai'); MC.setAllDifficulty(app.mc, cycle(C.difficulties, ai ? ai.difficulty : 'normal', dir || 1)); sound('ui_move'); persist(); render(true); },
      slotType(arg) { const i = +arg, s = app.mc.slots[i], order = ['human', 'ai', 'empty']; let t = s.type, done = false; for (let k = 0; k < 3 && !done; k++) { t = cycle(order, t, 1); if (t === s.type) break; done = MC.setSlotType(app.mc, i, t); }
        if (done) { sound('ui_move'); app.mc.preset = 'custom'; } else { sound('ui_error'); say(s.type === 'human' ? 'One local player is supported in this build' : 'That slot cannot change in this mode'); } persist(); render(true); },
      slotDiff(arg) { const s = app.mc.slots[+arg]; MC.setDifficulty(app.mc, +arg, cycle(C.difficulties, s.difficulty, 1)); sound('ui_move'); persist(); render(true); },
      slotTeam(arg) { MC.swapTeam(app.mc, +arg); sound('ui_move'); persist(); render(true); },
      advanced() { app.mc.advancedOpen = !app.mc.advancedOpen; sound('ui_move'); render(true); },
      char(arg) { const s = app.mc.slots[csSlot]; if (!MC.setCharacter(app.mc, csSlot, arg)) { sound('ui_error'); say('Duplicate characters are turned off'); return; } sound('ui_char'); csChar = arg;
        if (s.type === 'human') { if (arg !== 'random') PR.lastCharacter = arg; MC.setReady(app.mc, csSlot, true); sound('ui_ready'); } if (arg !== 'random') cb.confirmChar(arg); persist(); render(true); },
      csSlot(arg) { csSlot = +arg; const ch = app.mc.slots[csSlot].character; if (ch !== 'random' && ch !== csChar) { csChar = ch; cb.highlight(ch); } sound('ui_move'); render(true); },
      rndAI() { MC.randomize(app.mc, rnd, 'ai'); sound('ui_select'); persist(); render(true); },
      rndAll() { MC.randomize(app.mc, rnd, 'all'); const h = app.mc.slots.find(s => s.type === 'human'); if (h) { csChar = h.character; cb.highlight(csChar); } sound('ui_select'); persist(); render(true); },
      csClear() { MC.clearSelection(app.mc, csSlot); sound('ui_back'); persist(); render(true); },
      ready() { app.mc.slots.forEach((s, i) => { if (s.type === 'human') MC.setReady(app.mc, i, true); }); sound('ui_ready'); persist(); render(); },
      launch(arg) {
        if (arg === 'battle') { const e = MC.validate(app.mc); if (e.length) { sound('ui_error'); say(e[0]); return; } }
        sound('ui_launch'); persist(); const from = app.state; app.mode = arg === 'training' ? 'training' : arg === 'rematch' ? app.mode : 'battle';
        if (from === 'training' && app.prev === 'paused' && cb.inMatch()) { LR.app.go(app, 'paused'); }
        if (!LR.app.go(app, 'loading')) { sound('ui_error'); return; }
        focusKey = null; dialog = null; cb.onState('loading', from); cb.launch(arg); render();
      },
      resume() { sound('ui_back'); if (LR.app.go(app, 'match')) { cb.onState('match', 'paused'); render(); } },
      askRestart() { ask('RESTART MATCH?', 'The current match will be lost.', 'RESTART', () => ACT.launch('rematch')); },
      askChars() { ask('RETURN TO CHARACTER SELECTION?', 'The current match will be abandoned.', 'LEAVE MATCH', () => go('character_select')); },
      askMenu() { ask('RETURN TO MAIN MENU?', 'The current match will be abandoned.', 'LEAVE MATCH', () => go('main_menu')); },
      dlgYes() { const d = dialog; if (!d) return; sound('ui_select'); const fn = d.fn; fn(); if (dialog === d) { dialog = null; focusKey = null; } render(); },
      dlgNo() { dialog = null; focusKey = null; sound('ui_back'); render(); },
      setCat(arg) { setCat = arg; rebind = null; sound('ui_move'); render(true); },
      set(arg, dir) { const d = LR.controls.settings[arg]; if (!d) return; let v = draft[arg]; dir = dir || 1;
        if (d.options) v = cycle(d.options, v, dir); else if (typeof d.value === 'boolean') v = !v; else v = Math.min(d.max, Math.max(d.min, Math.round((v + dir * d.step) * 1000) / 1000));
        draft[arg] = v; sound('ui_move'); render(true); },
      rebind(arg) { rebind = { action: arg, conflict: null, code: null }; sound('ui_select'); render(true); },
      bindReset() { LR.bindings.reset(draftB); sound('ui_select'); render(true); },
      fullscreen() { sound('ui_select'); cb.fullscreen(); },
      setApply() { Object.keys(LR.controls.settings).forEach(k => { S[k] = draft[k]; }); Object.keys(draftB).forEach(a => { PR.bindings[a] = draftB[a].slice(); }); draft = null; LR.saveSettings(); cb.applySettings(); sound('ui_select'); const t = LR.app.backTarget(app); go(t); say('Settings saved'); },
      setCancel() { draft = null; draftB = null; sound('ui_back'); go(LR.app.backTarget(app)); },
      setDefaults() { draft = LR.save.settingsDefaults(); LR.bindings.reset(draftB); sound('ui_select'); say('Defaults restored — Apply to keep them'); },
      tr(arg, dir) { const t = app.training, T = C.training; dir = dir || 1;
        if (arg === 'character') { t.character = cycle(PLAY, t.character, dir); cb.highlight(t.character); } else if (arg === 'opponent') t.opponent = cycle(['training_dummy'].concat(PLAY), t.opponent, dir);
        else if (arg === 'behavior') t.behavior = cycle(T.opponentBehaviors, t.behavior, dir); else if (arg === 'difficulty') t.difficulty = cycle(C.difficulties, t.difficulty, dir);
        else if (arg === 'arena') t.arena = cycle(T.arenas, t.arena || T.arenas[0], dir);
        else if (arg === 'startDamage') t.startDamage = Math.max(0, Math.min(T.startDamage.max, t.startDamage + dir * T.startDamage.step)); else if (typeof t[arg] === 'boolean') t[arg] = !t[arg];
        sound('ui_move'); persist(); render(true); },
      watchOpening() { sound('ui_select'); watchOpening(); },
      begin() { beginBoot(); },
      rowToggle(arg) { expanded[arg] = !expanded[arg]; sound('ui_move'); render(true); },
      roster(arg) { if (arg !== rosterChar) { rosterChar = arg; cb.highlight(arg); } sound('ui_char'); cb.confirmChar(arg); render(true); },
      /* ---- online ---- */
      onHost() { const O = cb.online; if (!O || O.status().busy) return; readFields(); sound('ui_select'); PR.onlineName = onName; LR.saveSettings(); O.host(onName); render(true); },
      onJoin() { const O = cb.online; if (!O || O.status().busy) return; readFields(); if (LR.net.cleanCode(onCode).length !== 5) { sound('ui_error'); say('Enter the 5-character room code'); return; } sound('ui_select'); PR.onlineName = onName; LR.saveSettings(); O.join(onCode, onName); render(true); },
      onPick(arg) { const O = cb.online; if (!O) return; sound('ui_char'); O.pick(arg); if (arg !== 'random') cb.confirmChar(arg); render(true); },
      onReady() { const O = cb.online; if (!O) return; sound('ui_ready'); O.toggleReady(); render(true); },
      onRule(arg, dir) { const O = cb.online; if (!O) return; sound('ui_move'); O.rule(arg, dir || 1); render(true); },
      onStart() { const O = cb.online; if (!O) return; const e = O.start(); if (e) { sound('ui_error'); say(e); } else sound('ui_launch'); },
      onCopy() { const O = cb.online; if (!O) return; const url = O.inviteLink(); try { navigator.clipboard.writeText(url).then(() => say('Invite link copied — paste it to your friends'), () => say(url)); } catch (e) { say(url); } sound('ui_select'); },
      onLeave() { const O = cb.online; ask('LEAVE THE LOBBY?', O && O.role() === 'host' ? 'You are the host: everyone else will be disconnected.' : 'You can rejoin with the same code.', 'LEAVE', () => { if (O) O.leave(); go('main_menu'); }); },
      onAskLeave() { const O = cb.online; ask('LEAVE THE MATCH?', O && O.role() === 'host' ? 'You are the host: the match ends for everyone.' : 'A CPU takes over your llama for the rest of the match.', 'LEAVE', () => { if (O) O.leave(); go('main_menu'); }); },
      onBackLobby() { sound('ui_select'); go('online_lobby'); }
    };
    function readFields() { try { const a = root.querySelector('#onName'), b = root.querySelector('#onCode'); if (a) onName = LR.net.cleanName(a.value); if (b) onCode = LR.net.cleanCode(b.value); } catch (e) { /* not on the online screen */ } }
    function act(name, arg, dir) { const fn = ACT[name]; if (!fn) return false; fn(arg, dir); return true; }
    function activate(el, dir) {
      if (!el) return; if (el.classList.contains('off')) { sound('ui_error'); const e = MC.validate(app.mc); if (e.length) say(e[0]); return; }
      act(el.dataset.act, el.dataset.arg, dir);
    }

    /* ------------------------------------------------------------------ navigation */
    function move(dx, dy) {
      const list = focusables(); if (!list.length) return; const cur = list.find(e => keyOf(e) === focusKey) || list[0];
      if (dx && cur.dataset.step) { activate(cur, dx); return; }
      if (!cur.getBoundingClientRect) return;
      const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bs = 1e9;
      for (const e of list) { if (e === cur) continue; const r = e.getBoundingClientRect(); if (!r.width) continue; const x = r.left + r.width / 2 - ax, y = r.top + r.height / 2 - ay, along = dx ? x * dx : y * dy, across = dx ? Math.abs(y) : Math.abs(x);
        if (along < 4) continue; const sc = along + across * 2.6; if (sc < bs) { bs = sc; best = e; } }
      if (best) setFocus(best);
    }
    const anyKeyState = () => app.state === 'title' || app.state === 'startup' || app.state === 'studio_intro' || app.state === 'game_intro' || app.state === 'victory';
    function anyKey() {
      const st = app.state;
      if (st === 'startup' && !boot) { beginBoot(); return; }
      if (st === 'title') { sound('ui_select'); go('main_menu'); }
      else if (st === 'victory') { if (victory && victory.phase !== 'game') cb.skipVictory(); }
      else skipBoot();
    }
    const active = () => app.state !== 'match' && app.state !== 'arena_intro';
    function onKey(e) {
      if (!active()) return;
      device = 'kbm';
      if (rebind) { e.preventDefault(); e.stopPropagation(); if (e.code === 'Escape') { rebind = null; render(true); } else captureBind(e.code); return; }
      const typing = (dialog && dialog.input && e.target && e.target.id === 'dlgIn') || (!dialog && e.target && e.target.tagName === 'INPUT');
      if (typing && e.code === 'Enter' && !dialog && e.target.id === 'onCode') { e.preventDefault(); e.stopPropagation(); act('onJoin'); return; }
      if (typing && e.code !== 'Enter' && e.code !== 'Escape') { e.stopPropagation(); return; }
      e.stopPropagation(); if (e.repeat && !/^Arrow|^Key[WASD]$/.test(e.code)) return;
      if (app.state === 'loading') { e.preventDefault(); return; }
      if (anyKeyState() && !dialog) { e.preventDefault(); anyKey(); return; }
      const k = e.code;
      if (k === 'ArrowUp' || k === 'KeyW') move(0, -1); else if (k === 'ArrowDown' || k === 'KeyS') move(0, 1); else if (k === 'ArrowLeft' || k === 'KeyA') move(-1, 0); else if (k === 'ArrowRight' || k === 'KeyD') move(1, 0);
      else if (k === 'Enter' || k === 'Space' || k === 'NumpadEnter') { const el = focusables().find(x => keyOf(x) === focusKey); activate(el, 1); }
      else if (k === 'Escape' || k === 'Backspace') back();
      else if (k === 'KeyQ' || k === 'KeyE') cb.rotate(k === 'KeyQ' ? -.25 : .25);
      else return;
      e.preventDefault();
    }
    function captureBind(code) {
      const r = LR.bindings.rebind(draftB, rebind.action, code, rebind.code === code);
      if (r.ok) { rebind = null; sound('ui_ready'); } else if (r.conflict.length) { rebind.conflict = r.conflict.map(a => LR.controls.names[a].split(' (')[0]).join(', '); rebind.code = code; sound('ui_error'); } else { sound('ui_error'); }
      render(true);
    }
    function onClick(e) {
      if (!active()) return;
      let el = e.target; if (rebind && e.type === 'mousedown') { e.preventDefault(); e.stopPropagation(); captureBind('Mouse' + e.button); return; }
      if (e.type !== 'click') return;
      device = 'kbm';
      if (anyKeyState() && !dialog) { anyKey(); return; }
      let dir = 0; if (el && el.dataset && el.dataset.dir) dir = +el.dataset.dir;
      while (el && el !== root && !(el.dataset && el.dataset.act)) el = el.parentNode;
      if (!el || el === root || !el.dataset) return;
      if (dialog && !(el.closest && el.closest('.dlg'))) return;
      if (el.dataset.f != null) { focusKey = keyOf(el); }
      activate(el, dir || 1);
    }
    function onOver(e) {
      if (!active() || performance.now() < hoverLock) return; let el = e.target;
      while (el && el !== root && !(el.dataset && el.dataset.f != null)) el = el.parentNode;
      if (el && el !== root && keyOf(el) !== focusKey && !(dialog && !(el.closest && el.closest('.dlg')))) setFocus(el);
    }
    /* controller: D-pad / left stick = move, A = select, B = back, Start = select. Edge-triggered with a repeat for held directions. */
    function pollPad(dt) {
      let gp = null; try { const l = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of l) if (g && g.connected !== false && g.buttons && g.buttons.length) { gp = g; break; } } catch (e) { gp = null; }
      if (!gp) return; const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed), ax = gp.axes || [];
      const now = { u: b(12) || ax[1] < -.55, d: b(13) || ax[1] > .55, l: b(14) || ax[0] < -.55, r: b(15) || ax[0] > .55, a: b(0), b: b(1), s: b(9) };
      const edge = k => now[k] && !padPrev[k]; let any = false; for (const k in now) if (now[k]) any = true;
      if (any) device = 'pad';
      if (active()) {
        padRepeat -= dt; const held = now.u || now.d || now.l || now.r, fresh = edge('u') || edge('d') || edge('l') || edge('r');
        if (anyKeyState() && !dialog) { if (edge('a') || edge('s') || edge('b')) anyKey(); }
        else if (app.state !== 'loading') {
          if (fresh || (held && padRepeat <= 0)) { padRepeat = fresh ? 380 : 130; hoverLock = performance.now() + 400; move(now.l ? -1 : now.r ? 1 : 0, now.l || now.r ? 0 : now.u ? -1 : 1); }
          if (edge('a') || edge('s')) activate(focusables().find(x => keyOf(x) === focusKey), 1);
          if (edge('b')) back();
        }
      } else if (edge('s')) cb.padPause();
      padPrev = now;
    }
    addEventListener('keydown', onKey, true);
    root.addEventListener('input', e => { const t = e.target; if (!t) return; if (t.id === 'onName') onName = t.value.slice(0, 16); else if (t.id === 'onCode') { const v = LR.net.cleanCode(t.value); if (v !== t.value) t.value = v; onCode = v; } });
    root.addEventListener('click', onClick); root.addEventListener('mousedown', onClick); root.addEventListener('mouseover', onOver); root.addEventListener('contextmenu', e => { if (rebind && e.preventDefault) e.preventDefault(); });
    addEventListener('resize', layout);

    /* ------------------------------------------------------------------ startup sequence, victory, loading */
    /* launch: (gate for audio, only when the browser has not unlocked sound) -> studio logos -> opening cinematic or short title reveal -> title.
       openingMode: 'first' = play the cinematic until it has been seen once, 'always', 'never'. skipStartup skips everything. */
    let gateShown = false;
    function startBoot() {
      if (S.skipStartup) { app.state = 'startup'; LR.app.go(app, 'title'); cb.onState('title', 'startup'); render(); return; }
      if (cb.needsGesture && cb.needsGesture()) { gateShown = true; render(); return; }
      beginBoot();
    }
    function beginBoot() {
      cb.unlockAudio && cb.unlockAudio();
      const play = S.openingMode === 'always' || (S.openingMode !== 'never' && !PR.seenOpening);
      boot = { i: 0, t: 0, from: null, steps: C.startup.filter(s => play ? s.id !== 'reveal' : s.id !== 'opening') };
      enterBoot();
    }
    function enterBoot() {
      const st = boot.steps[boot.i]; if (app.state !== st.state) { const from = app.state; LR.app.go(app, st.state); cb.onState(st.state, from); }
      if (st.cue) sound('ui_' + st.cue); cb.onBoot(st.id); render();
    }
    function endBoot(skipped) {
      const from = app.state, back = boot && boot.from; boot = null;
      if (app.state === 'startup' || app.state === 'studio_intro') app.state = 'game_intro';
      cb.onBoot(skipped ? 'skip' : 'end');
      const to = back || 'title'; LR.app.go(app, to); focusKey = null; cb.onState(to, from); render();
    }
    function skipBoot() { if (!boot) { if (app.state === 'startup') beginBoot(); return; } sound('ui_back'); endBoot(true); }
    function watchOpening() { if (!LR.app.go(app, 'game_intro')) return; boot = { i: 0, t: 0, from: 'credits', steps: C.startup.filter(s => s.id === 'opening') }; cb.onState('game_intro', 'credits'); enterBoot(); }
    /* GAME! (or TIME! then GAME!) for 1.6 s; then main.js runs the ceremony (or goes straight to results with Quick results) */
    function startVictory(r, o) { results = r; expanded = {}; victory = { phase: 'game', t: 0, timeUp: !!r.timeUp, quick: !!(o && o.quick) }; if (LR.audio.victory) LR.audio.victory.play(r.timeUp ? 'vic_time' : 'vic_game'); render(); }
    function endVictory() { if (!victory) return; victory = null; const from = app.state; if (LR.app.go(app, 'results')) { focusKey = null; cb.onState('results', from); render(); } }
    /* Llama Radio: the structure is rendered on state changes; the clock, bar and visualiser are updated in place (no full re-render per frame) */
    let radioKey = '', radioClock = 0;
    function radioLive(dtMs) {
      if (app.state !== 'radio' || !LR.audio.music || dialog) return;
      radioClock -= dtMs; const M = LR.audio.music, st = M.status(), key = [st.id, st.paused, M.prefs().shuffle, M.prefs().repeat].join('|');
      if (key !== radioKey) { radioKey = key; render(true); return; }
      try {
        const q = id => root.querySelector && root.querySelector(id), bar = q('#rBar'), el = q('#rEl'), rem = q('#rRem'), viz = q('#rViz');
        if (bar && bar.style) bar.style.width = (st.duration ? Math.min(100, st.time / st.duration * 100) : 0).toFixed(2) + '%';
        if (el) el.textContent = LR.soundtrack.fmtTime(st.time); if (rem) rem.textContent = '-' + LR.soundtrack.fmtTime(Math.max(0, st.duration - st.time));
        if (viz && viz.children && radioClock <= 0) { radioClock = 50; const lv = M.levels(viz.children.length); for (let i = 0; i < lv.length; i++) if (viz.children[i] && viz.children[i].style) viz.children[i].style.height = Math.max(4, Math.round(lv[i] * 100)) + '%'; }
      } catch (e) { /* cosmetic */ }
    }
    function radioPointer(el, kind) {                       // click / drag on the progress bar or the volume bar
      if (!el || !el.addEventListener) return; let drag = false;
      const at = e => { const r = el.getBoundingClientRect(); return r.width ? Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) : 0; };
      const apply = e => { if (kind === 'seek') { if (LR.audio.music) LR.audio.music.seek(at(e)); } else ACT.radioVolSet(null, at(e)); };
      el.addEventListener('pointerdown', e => { drag = true; apply(e); });
      el.addEventListener('pointermove', e => { if (drag) apply(e); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => el.addEventListener(t, () => { drag = false; }));
    }
    function tick(dtMs) {
      pollPad(dtMs);
      radioLive(dtMs);
      if (toast) { toastT -= dtMs; if (toastT <= 0) { toast = null; render(true); } }
      if (boot) { boot.t += dtMs; if (boot.t >= boot.steps[boot.i].ms) { boot.i++; boot.t = 0; if (boot.i >= boot.steps.length) endBoot(false); else enterBoot(); } }
      if (victory) { const was = victory.t; victory.t += dtMs; if (victory.phase === 'game') { if (victory.timeUp && was < 800 && victory.t >= 800) { if (LR.audio.victory) LR.audio.victory.play('vic_game'); render(); } if (victory.t > LR.victory.phases[0].ms) { if (victory.quick) endVictory(); else { victory.phase = 'ceremony'; victory.t = 0; cb.onVictoryPhase('ceremony'); render(); } } } }
    }

    render();
    return {
      setOnlineCode(c) { onCode = LR.net.cleanCode(c); },
      render, tick, act, go, back, startBoot, skipBoot, startVictory, endVictory, active, say,
      setLoading(p, label, info) { load.p = p; load.label = label || ''; if (info) Object.assign(load, info); if (app.state === 'loading') render(true); },
      get device() { return device; }, get results() { return results; }, get boot() { return boot; }, get victory() { return victory; }, get focus() { return focusKey; }, get dialog() { return dialog; },
      html: () => lastHtml, charSelect: () => ({ slot: csSlot, char: csChar }), preview: () => app.state === 'roster' ? rosterChar : app.state === 'training' ? app.training.character : app.state === 'character_select' ? (csChar === 'random' ? null : csChar) : null
    };
  };
})();
