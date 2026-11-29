/* ==== ui/hud.js — HUD, toasts, scoreboard, pause/settings menu, win screen (BROWSER) ====
   Pure presentation: reads match state + events, writes DOM. Ability names and cooldown labels come from
   the character config, key names from the control map, so nothing here is character- or key-specific.
   DOM is built once per match and only text/width is updated each frame (no per-frame innerHTML). */
(function () {
  const LR = globalThis.LR;
  LR.ui = LR.ui || {};

  LR.ui.create = function (cb) {
    const $ = id => document.getElementById(id), S = LR.settings, CT = LR.controls;
    const hint = $('hint'), winEl = $('win'), cut = $('cut'), cutS = $('cutS'), cutT = $('cutT'), cutL = $('cutL'), say = $('say'), buzz = $('buzz'), bzf = $('bzf'), bzt = $('bzt'), bza = $('bza'), bzk = $('bzk');
    const shb = $('shb'), shf = $('shf'), sht = $('sht'), meter = $('meter'), mf = $('mf'), mt = $('mt'), score = $('score'), pause = $('pause'), help = $('help');
    const hex = c => '#' + c.toString(16).padStart(6, '0');
    const key = a => CT.pretty((cb.bindings[a] || [])[0] || '?');
    let builtFor = null, scoreOn = false, scoreRows = [], lastMeter = null, lastLvl = 0, popT = 0, lastBz = '', lastV = 0, unrT = 0;

    let sayT = 0;
    /* speech-bubble caption for character voice lines (also shown when the browser can't speak) */
    /* Spoken lines are NOT shown on screen (design decision, v32). Every line a character says is recorded in LR.ui.quotes instead, as the
       catalogue for the voice-over / audio-cue production (see VOICE_LINES.json). `say` stays as the single entry point for all callers. */
    LR.ui.quotes = LR.ui.quotes || (function () { const map = new Map(); return { log(text, source) { if (!text) return; const k = String(text); const q = map.get(k) || { text: k, source: source || 'caption', count: 0 }; q.count++; map.set(k, q); }, has: t => map.has(String(t)), list: () => Array.from(map.values()) }; })();
    LR.ui.say = (text, color, ms) => { LR.ui.quotes.log(text, 'caption'); };
    const quoted = new WeakSet();

    /* character card (select screen): portrait + description + rating bars + tips */
    const RATING_LABELS = [['speed', 'Speed'], ['aerial', 'Aerial mobility'], ['power', 'Attack power'], ['attackSpeed', 'Attack speed'], ['defense', 'Defense'], ['range', 'Range'], ['recovery', 'Recovery'], ['crowdControl', 'Crowd control'], ['battlefieldControl', 'Battlefield control'], ['evasiveness', 'Evasiveness'], ['unpredictability', 'Unpredictability'], ['difficulty', 'Difficulty']];
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    function cardHTML(id) {
      const def = LR.characters.get(id), port = LR.ui.portraits.has(id) ? LR.ui.portraits.get(id)(def) : '<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#0b1030"/><circle cx="50" cy="46" r="28" fill="' + hex(LR.accentOf(def)) + '"/><text x="50" y="58" font-size="34" text-anchor="middle" fill="#000" font-weight="900">' + esc(def.name[0]) + '</text></svg>';
      let h = '<div class="pt">' + port + '</div><div class="inf"><b>' + esc(def.name) + '</b><div style="opacity:.8">' + esc(def.title || '') + '</div><div>' + esc(def.description || '') + '</div>';
      if (def.ratings) { h += '<div class="rt">'; for (const [k, l] of RATING_LABELS) if (def.ratings[k] != null) h += '<span>' + l + '</span><i><u style="width:' + def.ratings[k] * 10 + '%"></u></i>'; h += '</div>'; }
      if (def.archetype) h += '<div style="opacity:.85;font-style:italic">' + esc(def.archetype) + '</div>';
      if (def.abilityText) h += '<div class="ab">' + def.abilityText.map(a => '<div><b>' + esc(a.name) + '</b> ' + esc(a.text) + '</div>').join('') + '</div>';
      if (def.ultimateText) h += '<div class="ab"><div><b>' + esc(def.ultimate.name || 'Ultimate') + '</b> ' + esc(def.ultimateText) + '</div></div>';
      if (def.tips) h += '<ul>' + def.tips.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>';
      return h + '</div>';
    }
    function showCard(id) { const el = $('charCard'); if (!el) return; el.style.setProperty('--cc', hex(LR.accentOf(LR.characters.get(id)))); el.innerHTML = cardHTML(id); }

    /* ---- match settings (pacing): preset + the four options. Stored in LR.settings.match, applied when the match restarts ---- */
    const MO = LR.pacing.options, MP = LR.pacing.presets;
    const LBL = { lives: v => v === 'unlimited' ? 'Unlimited' : String(v), minutes: v => v ? v + ' minutes' : 'Unlimited', ultFreq: v => ({ disabled: 'Disabled', rare: 'Rare (50%)', standard: 'Standard (100%)', frequent: 'Frequent (150%)', chaos: 'Chaos (250%)' })[v], power: v => ({ low: 'Low (75%)', standard: 'Standard (100%)', high: 'High (125%)', extreme: 'Extreme (150%)' })[v] };
    const choices = (k, cur) => { const l = Array.isArray(MO[k]) ? MO[k].slice() : Object.keys(MO[k]); if (cur != null && l.indexOf(cur) < 0) l.unshift(cur); return l; };   // a preset's own value (Quick Battle = 2 lives) is shown even if not a menu choice
    function matchHTML() {
      const c = S.match, sel = (k, label) => '<label>' + label + '<select data-m="' + k + '">' + choices(k, c[k]).map(v => '<option value="' + v + '"' + (String(c[k]) === String(v) ? ' selected' : '') + '>' + LBL[k](v) + (k === 'lives' && v === 1 ? ' life' : k === 'lives' && v !== 'unlimited' ? ' lives' : '') + '</option>').join('') + '</select></label>';
      return '<b>Match settings</b><label>Preset<select data-m="preset">' + Object.keys(MP).map(id => '<option value="' + id + '"' + (c.preset === id ? ' selected' : '') + '>' + MP[id].name + '</option>').join('') + '<option value="custom"' + (c.preset === 'custom' ? ' selected' : '') + '>Custom</option></select></label>' +
        '<div class="mset">' + sel('lives', 'Starting lives') + sel('minutes', 'Match duration') + sel('ultFreq', 'Ultimate frequency') + sel('power', 'Damage &amp; knockback') + '</div>' +
        '<div class="mnote">' + (c.startDamage ? 'Everyone starts at ' + c.startDamage + '% damage. ' : '') + 'Applies when the match restarts. Out of time: most lives, then least damage, then sudden death.</div>';
    }
    function wireMatch() {
      pause.querySelectorAll('select[data-m]').forEach(el => {
        el.onchange = () => {
          const k = el.dataset.m, c = S.match;
          if (k === 'preset') { if (MP[el.value]) { const keep = { farmChaos: c.farmChaos, arenaSize: c.arenaSize }; S.match = Object.assign({ preset: el.value }, MP[el.value], keep); delete S.match.name; } else c.preset = 'custom'; }
          else { c.preset = 'custom'; c.startDamage = 0; c[k] = k === 'lives' ? (el.value === 'unlimited' ? el.value : +el.value) : k === 'minutes' ? +el.value : el.value; }
          LR.saveSettings(); const x = pause.querySelector('#matchBox'); if (x) { x.innerHTML = matchHTML(); wireMatch(); }
        };
      });
    }

    /* ---- map selection: Kahler Farms is the only arena (no placeholder maps); entry = name, location, preview, players, size, hazard setting, description ---- */
    const FC = { off: 'Off (default)', low: 'Low — about every 40 s', normal: 'Normal — about every 25 s', high: 'High — about every 14 s' }, AS = { auto: 'Automatic (compact for 2-3 players)', standard: 'Standard', compact: 'Compact' };
    function arenaHTML() {
      const c = S.match, ids = LR.arenas.ids().filter(id => LR.arenas.get(id).selectable), out = [];
      for (const id of ids) {
        const A = LR.arenas.resolve(id, 4, c.arenaSize === 'compact' || c.arenaSize === 'standard' ? c.arenaSize : 'standard'), svg = LR.arenaTools ? LR.arenaTools.previewSVG(A, 200, 164) : '';
        out.push('<div class="arenacard"><div class="apv">' + svg + '</div><div class="ainfo"><h3>' + A.name + '</h3><small>' + A.location + '</small><ul><li>Players: ' + A.players.min + '–' + A.players.max + '</li><li>Size: ' + (A.rect.hx * 2) + ' × ' + (A.rect.hz * 2) + ' m (standard) · compact ' + (LR.arenas.get(id).build('compact').rect.hx * 2) + ' × ' + (LR.arenas.get(id).build('compact').rect.hz * 2) + ' m</li><li>Hazards: ' + (FC[c.farmChaos || 'off'] || FC.off) + '</li></ul><p>' + A.description + '</p>' +
          '<label>Arena size<select data-a="arenaSize">' + Object.keys(AS).map(k => '<option value="' + k + '"' + ((c.arenaSize || 'auto') === k ? ' selected' : '') + '>' + AS[k] + '</option>').join('') + '</select></label>' +
          '<label>Farm Chaos hazards<select data-a="farmChaos">' + Object.keys(FC).map(k => '<option value="' + k + '"' + ((c.farmChaos || 'off') === k ? ' selected' : '') + '>' + FC[k] + '</option>').join('') + '</select></label>' +
          '<div class="mnote">Farm Chaos adds a tractor on a marked path, rolling hay bales, a crop sprinkler, falling hay and a runaway trailer — each with a warning and a sound cue, never aimed at a player. Applies when the match restarts.</div></div></div>');
      }
      return '<b>Arena</b>' + out.join('');
    }
    function wireArena() {
      pause.querySelectorAll('select[data-a]').forEach(el => { el.onchange = () => { S.match[el.dataset.a] = el.value; LR.saveSettings(); const x = pause.querySelector('#arenaBox'); if (x) { x.innerHTML = arenaHTML(); wireArena(); } }; });
    }

    function buildHelp() {
      help.innerHTML = '<b class="k">Mouse</b> look (click the game to capture it; <b class="k">' + key('pause') + '</b> pauses &amp; opens settings). <b class="k">' +
        ['forward', 'left', 'back', 'right'].map(key).join('') + '</b> move (camera-relative), <b class="k">' + key('jump') + '</b> jump / double jump, <b class="k">' + key('attack') +
        '</b> attack: tap for the 3-hit combo, <b>hold &amp; release for a charged heavy</b> (up to 1.5 s; while charging tap <b class="k">' + key('jump') + '</b> for an UP heavy or <b class="k">' + key('slam') + '</b> for a DOWN sweep), while sprinting for a running attack, in the air for an aerial (hold <b class="k">' + key('shield') + '</b> too for an aerial heavy spike). <b class="k">' + key('shield') +
        '</b> hold to shield (block right as you raise it for a <i>perfect shield</i>; press it just before landing from a launch to <i>tech</i>), <b class="k">' + key('dodge') + '</b> dodge (with a direction; none = backward; in the air = air dodge), <b class="k">' +
        key('grab') + '</b> grab (beats shields) then press it again with a direction to throw, <b class="k">' + key('slam') + '</b> (or <b class="k">C</b>) in the air: ground slam, <b class="k">' +
        key('splash') + '</b> / <b class="k">' + key('ranged') + '</b> / <b class="k">' + key('special') + '</b> character abilities (<b class="k">' + key('special') + '</b> only if the character has a third; <b class="k">' + key('special2') + '</b> a fourth, White Llama only), <b class="k">' + key('ultimate') + '</b> ultimate when the meter is full, <b class="k">' + key('scoreboard') +
        '</b> hold for the scoreboard, <b class="k">' + key('taunt') + '</b> taunt (Black and Blue Llama). Knock all 3 opponents off the island! Needs a computer with a keyboard and mouse.';
    }

    function buildPause() {
      let h = '<h2>Paused</h2><div><button class="btn" id="bResume">Resume</button><button class="btn alt" id="bRestart">Restart match</button></div><div class="cols"><div class="col"><b>Character</b><label>Your llama (applies when the match restarts)<select id="selChar">' +
        LR.matchSetup.playable.map(id => '<option value="' + id + '"' + (S.character === id ? ' selected' : '') + '>' + LR.characters.get(id).name + (LR.characters.get(id).title ? ' — ' + LR.characters.get(id).title : '') + '</option>').join('') +
        '</select></label><div id="charCard"></div><div id="arenaBox">' + arenaHTML() + '</div><div id="matchBox">' + matchHTML() + '</div><b>Settings</b>';
      for (const k in CT.settings) {
        const d = CT.settings[k];
        h += d.min == null ? '<label>' + d.label + '<input type="checkbox" data-k="' + k + '"' + (S[k] ? ' checked' : '') + '></label>'
          : '<label>' + d.label + '<input type="range" data-k="' + k + '" min="' + d.min + '" max="' + d.max + '" step="' + d.step + '" value="' + S[k] + '"></label>';
      }
      h += '</div><div class="col"><b>Controls</b><div class="kb">';
      for (const a in CT.names) h += '<span>' + CT.names[a] + '</span><b>' + (cb.bindings[a] || []).map(CT.pretty).filter((v, i, arr) => arr.indexOf(v) === i).join(' / ') + '</b>';
      h += '</div></div></div>';
      pause.innerHTML = h;
      $('bResume').onclick = () => cb.onResume(); $('bRestart').onclick = () => cb.onRestart();
      showCard(S.character); wireMatch(); wireArena();
      $('selChar').onchange = e => { S.character = e.target.value; LR.saveSettings(); showCard(S.character); };
      pause.querySelectorAll('input').forEach(el => {
        el.oninput = () => { const k = el.dataset.k; S[k] = el.type === 'checkbox' ? el.checked : parseFloat(el.value); LR.saveSettings(); };
      });
    }

    function build(m, localId) {
      builtFor = m; lastLvl = 0; popT = 0; lastBz = ''; lastV = 0; unrT = 0; lastMeter = null; scoreRows = [];
      const teams = m.fighters.some(f => f.team > 0) ? Object.fromEntries(m.fighters.map(f => [f.id, f.team - 1])) : null;
      bh.reset(m, localId, { teams, mode: (m.meta && m.meta.modeLabel) || (m.cfg.unlimitedLives || m.cfg.timeFrames <= 0 ? 'PRACTICE' : 'FREE FOR ALL'), arenaName: (m.arena && m.arena.name) || (LR.arenas.get(LR.matchSetup.arena) || {}).name || 'Arena', cinematic: m.arena && m.arena.intro && !S.skipArenaIntro ? { frames: m.arena.intro.frames, titles: m.arena.intro.titles } : null, skipIntro: S.matchIntro === false || !!globalThis.LR_NO_INTRO });
    }

    function renderScore(m, localId) {
      let h = '<h2 style="margin:4px">Scoreboard</h2><table><tr><th>Player</th><th>Stocks</th><th>Dmg %</th><th>KOs</th><th>Falls</th><th>Dealt</th><th>Taken</th></tr>';
      m.fighters.slice().sort((a, b) => b.stats.kos - a.stats.kos || b.stocks - a.stocks).forEach(f => {
        const def = LR.characters.get(f.character);
        h += '<tr style="color:' + hex(LR.accentOf(def)) + (f.eliminated ? ';opacity:.45' : '') + '"><td>' + (f.id === localId ? '▶ ' : '') + def.name + '</td><td>' + Math.max(0, f.stocks) + '</td><td>' + Math.round(f.dmg) + '</td><td>' + f.stats.kos + '</td><td>' + f.stats.falls + '</td><td>' + Math.round(f.stats.dealt) + '</td><td>' + Math.round(f.stats.taken) + '</td></tr>';
      });
      score.innerHTML = h + '</table>';
    }

    const bh = LR.ui.createBattleHud(cb);
    LR.ui.battleModel = () => bh.model();                  // read-only handle for tests / debugging (the model is plain data)
    buildHelp(); buildPause();

    return {
      setHint(text) { hint.textContent = text; },
      reset(m, localId) { winEl.classList.remove('on'); builtFor = null; if (m) build(m, localId); },
      introBlocking: () => bh.introBlocking(), tickIntro: dt => bh.tickIntro(dt), skipIntro: () => bh.skipIntro(), skipCinematic: () => bh.skipCinematic(), cinematic: () => bh.cinematic(), model: () => bh.model(),
      setPaused(on) { pause.classList.toggle('on', on); if (on) buildPause(); },
      setScoreboard(on) { scoreOn = on; score.classList.toggle('on', on); },
      refreshBindings() { buildHelp(); buildPause(); },

      handleEvents(evs, m, localId) { bh.handleEvents(evs, m); },

      update(m, localId) {
        if (builtFor !== m) build(m, localId);
        bh.update(m, localId);                                                         // panels, timer, feed, announcements, cooldown chips, indicators, intro (hud/model.js drives them)
        const p = m.fighters[localId], def = LR.characters.get(p.character), K = CT.labels, max = def.ultimate.meterMax, sh = def.shield.max;
        const broken = p.state === 'shield_break';
        shf.style.width = (broken ? 100 : p.sh / sh * 100) + '%'; shb.classList.toggle('broken', broken); shb.classList.toggle('low', !broken && p.sh / sh < .35);
        sht.textContent = broken ? 'SHIELD BROKEN' : 'SHIELD ' + Math.round(p.sh / sh * 100) + '%';
        /* ultimate meter: glows in the character's colour when usable; shows locked / active / off states */
        const off = m.cfg.ultMult <= 0, full = p.meter >= max, ready = !off && p.ultReady, active = !off && (p.ultActive || p.ult > 0 || (m.cutscene && m.cutscene.owner === localId));
        const u = bh.player(localId).ult, mTxt = off ? '' : u.state === 'active' ? 'ULTIMATE ACTIVE \u00B7 ' + (u.cutscene ? 'STARTING' : u.remainingText) : ready ? 'ULTIMATE READY (' + LR.hud.inputLabel(bh.model(), 'ultimate') + ')' : u.state === 'recharging' ? 'ULTIMATE RECHARGING ' + u.cooldownSec + 's' : 'ULTIMATE ' + Math.floor(p.meter / max * 100) + '%';
        if (mTxt !== lastMeter) { lastMeter = mTxt; mt.textContent = mTxt; }
        mf.style.width = ((active && !u.cutscene ? u.pctLeft : p.meter / max) * 100) + '%';                      // while the ultimate runs the bar becomes its countdown, then refills to the real meter
        meter.style.setProperty('--mc', hex(LR.accentOf(def)));
        meter.classList.toggle('full', ready); meter.classList.toggle('locked', !off && !ready && !active && full); meter.classList.toggle('active', active); meter.classList.toggle('off', off);
        /* character-specific bar (Orange Llama's Buzz Meter); never replaces the ultimate meter */
        const ICONS = { beer: '\uD83C\uDF7A', queue: '\uD83D\uDEA7', yarn: '\uD83E\uDDF6', can: '\uD83C\uDF7A', table: '\uD83E\uDE91', speedo: '\uD83C\uDFCE\uFE0F', calendar: '\uD83D\uDCC5', face: '\uD83D\uDE10', amp: '\uD83C\uDFB8', atom: '\u2622\uFE0F', sheet: '\uD83D\uDCCA', panel: '\uD83D\uDCF9' }, hm0 = def.hudMeter, alt = hm0 && hm0.alt && p.p[hm0.alt.when] ? hm0.alt : null, hm = hm0;
        buzz.classList.toggle('off', !hm); if (hm) buzz.style.setProperty('--rc', alt && alt.color || hm.color || hex(LR.accentOf(def)));
        if (hm) {
          const v = alt ? (p.p[alt.key] || 0) : (p.p[hm.key] || 0), lvl = alt ? 3 : (p.p.lvl || 0), L = hm.levels[lvl], am = hm.ammo, rl = am ? (p.p[am.reload] || 0) : 0, left = am ? (p.p[am.key] || 0) : 0;
          const emp = hm.empowerAt != null && v >= hm.empowerAt;
          if (lvl > lastLvl) popT = 70; lastLvl = lvl; if (popT > 0) popT--;
          if (v < lastV - 8 && (hm.empowerAt != null || hm.invert)) unrT = 40; lastV = v; if (unrT > 0) unrT--;                     // a big drop (an empowered ability spent some): the meter visibly unravels
          const bz = (alt ? 'A' : '') + Math.round(v) + '|' + lvl + '|' + (popT > 0 ? 1 : 0) + '|' + (emp ? 1 : 0) + '|' + (unrT > 0 ? 1 : 0) + '|' + left + '|' + (rl > 0 ? Math.ceil(rl / 4) : 0) + (hm.extra ? '|' + hm.extra.map(x => p.p[x.key] || 0).join(',') : '');
          if (bz !== lastBz) {
            lastBz = bz; bzf.style.width = (hm.invert ? 100 - v / hm.max * 100 : v / hm.max * 100) + '%';   /* invert: the can EMPTIES as Rage rises */
            bzt.dataset.ic = ICONS[hm.icon] || ICONS.beer; buzz.dataset.th = alt ? 'rage' : (hm.icon || 'beer');
            bzt.textContent = alt ? alt.label + ' ' + Math.round(v) + '% · TRANSFORMED' : popT > 0 ? L.name.toUpperCase() + '!' : hm.label + ' ' + Math.round(v) + '%' + (emp ? ' · ★ EMPOWERED' : lvl ? ' · ' + L.name : '') + (hm.extra && !alt ? '  ' + hm.extra.map(x => x.icon + (p.p[x.key] || 0)).join(' ') : '');
            buzz.classList.toggle('pop', popT > 0); buzz.classList.toggle('emp', emp); buzz.classList.toggle('unravel', unrT > 0); buzz.classList.toggle('am', !!am); buzz.classList.toggle('mk', hm.empowerAt != null);
            if (hm.empowerAt != null) bzk.style.left = hm.empowerAt / hm.max * 100 + '%';
            bza.textContent = !am ? '' : rl > 0 ? 'RELOADING' : '\u25AE ' + left + '/' + am.max; bza.className = rl > 0 ? 'rl' : am && left <= am.max * .2 ? 'lo' : '';
            buzz.className = buzz.className.replace(/ ?\bl[0-3]\b/g, '') + ' l' + lvl;
          }
        }

        cut.style.display = m.cutscene ? 'block' : 'none';
        if (!m.cutscene && cutL.classList.contains('on')) cutL.classList.remove('on');      // never leave the siren/light overlay running after a cutscene
        if (m.cutscene) {
          const c = LR.characters.get(m.fighters[m.cutscene.owner].character).ultimate.cutscene, L = c.dialogue;
          cutL.classList.toggle('on', !!c.lights && m.cutscene.t > (c.lightsFrom || 40)); cutL.classList.toggle('gold', c.lightsTheme === 'gold'); cutL.classList.toggle('red', c.lightsTheme === 'red'); cutL.classList.toggle('green', c.lightsTheme === 'green'); cutL.classList.toggle('white', c.lightsTheme === 'white'); cutL.classList.toggle('aqua', c.lightsTheme === 'aqua'); cutL.classList.toggle('ice', c.lightsTheme === 'ice'); cutL.classList.toggle('grey', c.lightsTheme === 'grey'); cutL.classList.toggle('neon', c.lightsTheme === 'neon'); cutL.classList.toggle('blank', c.lightsTheme === 'blank'); cutL.classList.toggle('fall', c.lightsTheme === 'fall');
          if (m.cutscene.t >= c.typeStart && !quoted.has(m.cutscene)) { quoted.add(m.cutscene); LR.ui.quotes.log(L, 'ultimate'); } if (cutS.textContent) cutS.textContent = '';                 // the ultimate line is voiced only (no on-screen text)
          cutT.textContent = c.title; cutT.style.color = c.accent; cutT.style.textShadow = '0 0 12px ' + c.accent + ',0 3px 6px #000';
        }
        if (scoreOn && m.frame % 6 === 0) renderScore(m, localId);

        if (m.over && !winEl.classList.contains('on')) {
          const won = m.result.winnerId === localId, why = { time: 'Time up — decided on lives, then damage', draw: 'Sudden death ended in a draw' }[m.result.reason] || '';
          winEl.innerHTML = (won ? 'You win!' : m.result.winnerId == null && m.result.reason === 'draw' ? 'Draw!' : m.fighters[localId].stocks > 0 ? 'Defeated' : 'Knocked out!') + '<small>' + (m.result.winnerId != null && !won ? LR.characters.get(m.fighters[m.result.winnerId].character).name + ' wins' : '') + (why ? (m.result.winnerId != null && !won ? ' · ' : '') + why : '') + '</small><div><button class="btn" id="bAgain">Play again (Enter)</button></div>';
          winEl.classList.add('on'); $('bAgain').onclick = () => cb.onRestart();
          if (cb.onOver) cb.onOver();
        }
      }
    };
  };
})();
