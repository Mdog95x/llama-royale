/* ==== ui/battlehud.js — in-battle HUD renderer (BROWSER; DOM) ====
   Draws the data model in hud/model.js (`LR.hud`). Gameplay never touches this file and this file never decides
   gameplay: it feeds events + match state to the model, then writes text / classes / widths. The Unreal build replaces THIS
   file with UMG widgets (WBP_*) reading the same model (UNREAL_MIGRATION.md §4g). Widgets:
     WBP_PlayerStatusPanel  .pn      WBP_DamagePercentage .pc     WBP_StockIndicator .lv      WBP_ResourceMeter .rb / #buzz
     WBP_UltimateMeter .ub / #meter  WBP_AbilityCooldown #chips   WBP_MatchTimer #tbar        WBP_EliminationFeed #feed
     WBP_UltimateAnnouncement #ann   WBP_PlayerIndicator #indic   WBP_RespawnCountdown #rsp   WBP_StatusEffect .st
     WBP_MatchCountdown #intro       WBP_BattleHUD #hud (root; also #toast notices, #banner, #combo, #floats, #edge)
   DOM is built once per match; per frame only changed text / classes / widths are written. */
(function () {
  const LR = globalThis.LR; LR.ui = LR.ui || {};

  LR.ui.createBattleHud = function (cb) {
    const $ = id => document.getElementById(id), S = LR.settings, C = LR.hudConfig, T = C.tokens, H = LR.hud;
    const E = { root: $('hud'), panels: $('panels'), lp: $('lp'), lpb: $('lpb'), timer: $('timer'), tbar: $('tbar'), tmode: $('tmode'), tround: $('tround'), feed: $('feed'), toast: $('toast'), ann: $('ann'), banner: $('banner'),
      combo: $('combo'), indic: $('indic'), floats: $('floats'), edge: $('edge'), rsp: $('rsp'), intro: $('intro'), chips: $('chips'), wrap: $('wrap') };
    const mk = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
    const cl = (e, c, on) => e.classList.toggle(c, !!on);
    const tx = (e, v) => { if (e._v !== v) { e._v = v; e.textContent = v; } };
    const css = (e, k, v) => { if (e['_s' + k] !== v) { e['_s' + k] = v; e.style.setProperty(k, v); } };
    const reduced = () => !!S.reducedMotion;
    let h = null, R = {}, chipEls = [], chipKey = '', feedRows = [], floatEls = [], indEls = {}, annShown = null, introAcc = 0, introKey = '', lastCount = 0, lastDevice = '';
    const STEP = 1000 / (LR.STEP_HZ || 60);

    /* ---- panels ---- */
    function buildPanel(p, local) {
      const el = local ? E.lp : mk('div', 'pn', E.panels), body = local ? E.lpb : mk('div', 'pb', el), r = { p, el, local };
      if (local) { E.lpb.innerHTML = ''; }
      el.style.setProperty('--c', p.color); el.dataset.id = String(p.id); if (p.team != null) el.dataset.team = String(p.team);
      r.pt = mk('div', 'pt', body);
      try { r.pt.innerHTML = LR.ui.portraits.has(p.character) ? LR.ui.portraits.get(p.character)(LR.characters.get(p.character)) : '<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#1b2027"/><circle cx="50" cy="46" r="28" fill="' + p.color + '"/></svg>'; } catch (e) { r.pt.textContent = ''; }
      const main = mk('div', 'pm', body), n1 = mk('div', 'pn1', main), n2 = mk('div', 'pn2', main);
      r.tag = mk('span', 'tg', n1); r.nm = mk('span', 'nm', n1); r.sh = mk('span', 'sh', n1);
      r.pc = mk('b', 'pc', n2); r.mkx = mk('span', 'mkx', n2); r.lv = mk('div', 'lv', main); r.st = mk('div', 'st', main); r.stN = 0; r.icons = [];
      if (!local) { r.ub = mk('div', 'ub', el); r.ubf = mk('i', null, r.ub); r.ur = mk('span', 'ur', r.ub); r.rb = mk('div', 'rb', el); r.rbf = mk('i', null, r.rb); r.rbt = mk('span', null, r.rb); }
      r.ov = mk('div', 'ov', el);
      tx(r.nm, p.name); tx(r.sh, p.shape);
      return r;
    }
    function build(m, localId, opts) {
      h = H.create(m, localId, opts); R = {}; E.panels.innerHTML = ''; E.panels.appendChild(E.lp); annShown = null; feedRows = []; chipKey = ''; introKey = ''; E.feed.innerHTML = ''; E.indic.innerHTML = ''; indEls = {}; E.floats.innerHTML = ''; floatEls = [];
      const lay = H.layout(h.players.length, { aspect: 16 / 9 }); E.panels.className = 'n' + lay.count + (lay.count >= 5 ? ' many' : '') + (h.teams ? ' teams' : '');
      let prevKey = null;
      H.groups(h).forEach(g => { if (prevKey != null && h.teams) mk('div', 'gsep', E.panels); prevKey = g.key; g.ids.forEach(id => { R[id] = buildPanel(h.by[id], id === localId); }); });
      /* local panel must stay first in the DOM (it is the static element) */
      return h;
    }

    function renderPanel(r) {
      const p = r.p, el = r.el, cb2 = !!S.colorblind;
      tx(r.tag, (p.local ? 'YOU' : p.tag) + (p.team != null ? ' ' + C.teamMarks[p.team % C.teamMarks.length] : ''));
      tx(r.pc, p.dmgText); css(r.pc, 'color', (cb2 ? T.color.damageSafe : T.color.damage)[p.tier]); tx(r.mkx, cb2 ? p.dmgMark : '');
      cl(el, 'pulse', p.pulseT > 0 && !reduced()); cl(el, 'final', p.finalLife); cl(el, 'out', p.eliminated); cl(el, 'flash', p.flashT > 0 && !reduced()); cl(el, 'down', !!p.respawn); cl(el, 'sdp', p.sd);
      /* lives */
      if (p.stockNumeric) { if (r.icons.length) { r.lv.innerHTML = ''; r.icons = []; } if (r.lvKey !== 'n' + p.stockText) { r.lvKey = 'n' + p.stockText; r.lv.innerHTML = ''; const i = mk('i', 'sk', r.lv); r.numT = mk('span', 'sn', r.lv, p.stockText); r.numI = i; } else tx(r.numT, p.stockText); }
      else {
        if (r.icons.length !== p.maxStocks) { r.lv.innerHTML = ''; r.icons = []; r.numT = null; r.lvKey = 'i'; for (let i = 0; i < p.maxStocks; i++) r.icons.push(mk('i', 'sk', r.lv)); }
        r.icons.forEach((ic, i) => { cl(ic, 'lost', i >= p.stocks); cl(ic, 'drop', i === p.stocks && p.lostT > 0 && !reduced()); });
      }
      /* status effects */
      const sk = p.status.map(s => s.id).join(',') + '|' + (p.respawn ? 'r' + p.respawn.sec : '');
      if (sk !== r.stKey) { r.stKey = sk; r.st.innerHTML = ''; p.status.slice(0, r.local ? 4 : 2).forEach(s => { const c = mk('span', 'sc ' + s.kind, r.st, s.icon + ' ' + s.label); c.dataset.id = s.id; }); }
      tx(r.ov, p.eliminated ? 'ELIMINATED' : (!r.local && p.respawn) ? 'RESPAWN ' + p.respawn.sec : '');
      if (!r.local) {
        const u = p.ult; cl(r.ub, 'off', u.off); cl(r.ub, 'ready', u.state === 'ready'); cl(r.ub, 'active', u.state === 'active');
        css(r.ubf, 'width', ((u.state === 'active' ? u.pctLeft : u.state === 'recharging' ? 1 : u.pct) * 100).toFixed(1) + '%'); tx(r.ur, u.state === 'ready' ? '★ ULT' : u.state === 'active' ? u.remainingText : '');
        cl(r.rb, 'off', !p.resource);
        if (p.resource) { const q = p.resource; css(r.rbf, 'width', (q.pct * 100).toFixed(1) + '%'); css(r.rb, '--rc', q.color); cl(r.rb, 'emp', q.empowered); tx(r.rbt, q.label + ' ' + Math.round(q.value) + (q.empowered ? ' ★' : '')); }
      }
    }

    /* ---- local ability cooldowns (WBP_AbilityCooldown) ---- */
    function renderChips(p) {
      cl(E.chips, 'off', !S.showCooldowns);
      const ab = p.abilities, key = ab.map(a => a.slot).join(',');
      if (key !== chipKey) { chipKey = key; E.chips.innerHTML = ''; chipEls = ab.map(a => { const c = mk('div', 'ch'), f = mk('i', 'cf', c), ic = mk('b', 'ci', c, a.icon), k = mk('span', 'ck', c), n = mk('span', 'cn', c), t = mk('em', 'ct', c); E.chips.appendChild(c); c.dataset.slot = a.slot; return { c, f, ic, k, n, t }; }); }
      ab.forEach((a, i) => { const q = chipEls[i]; if (!q) return; tx(q.k, a.input); tx(q.n, a.name); tx(q.t, a.cdSec); css(q.f, '--p', String(a.cdPct.toFixed(3))); cl(q.c, 'rdy', a.available); cl(q.c, 'cd', !a.available); cl(q.c, 'emp', a.empowered); cl(q.c, 'rep', a.replaced); cl(q.c, 'air', a.slot === 'dodge' && a.name === 'Air dodge'); });
    }

    /* ---- timer ---- */
    function renderTimer() {
      const t = h.timer; tx(E.timer, t.text); tx(E.tmode, t.label); tx(E.tround, t.roundText || (t.untimed ? t.elapsedText || '' : ''));
      cl(E.tbar, 'warn', t.state === 'warn'); cl(E.tbar, 'last', t.state === 'last'); cl(E.tbar, 'sd', t.state === 'sudden');
    }

    /* ---- elimination feed ---- */
    function renderFeed() {
      cl(E.feed, 'off', !S.showFeed);
      while (feedRows.length < C.feed.max) { const d = mk('div', 'fr', E.feed); feedRows.push({ d, a: mk('b', 'fa', d), s: mk('span', 'fs', d), v: mk('b', 'fv', d), x: mk('span', 'fx', d), l: mk('em', 'fl', d) }); }
      const SYM = { ko: '⚔', env: '☠', self: '↺', timeup: '⏱' };
      feedRows.forEach((r, i) => {
        const e = h.feed[i]; r.d.style.display = e ? 'flex' : 'none'; if (!e) return;
        const v = h.by[e.victim], k = e.killer != null ? h.by[e.killer] : null;
        tx(r.a, k ? k.shape + ' ' + k.name : ''); css(r.a, 'color', k ? k.color : T.color.textDim); tx(r.s, SYM[e.kind] || '▸'); tx(r.v, v.shape + ' ' + v.name); css(r.v, 'color', v.color);
        tx(r.x, e.assists.length ? '+ ' + e.assists.map(id => h.by[id].name).join(', ') : (e.kind === 'env' ? 'fell' : e.kind === 'self' ? 'fell' : e.kind === 'timeup' ? 'time up' : ''));
        tx(r.l, e.stocksLeft <= 0 ? 'OUT' : h.by[e.victim].unlimited ? '' : '×' + e.stocksLeft); cl(r.d, 'me', e.killer === h.localId || e.victim === h.localId); cl(r.d, 'old', e.t < 50);
      });
    }

    /* ---- announcements / banners / notices ---- */
    function renderCentre() {
      const cur = h.announce.current, on = !!cur && S.showUltAnnouncements !== false;
      if (cur !== annShown) { annShown = cur; if (cur) { E.ann.innerHTML = ''; const pt = mk('div', 'ap', E.ann); try { pt.innerHTML = LR.ui.portraits.has(h.by[cur.owner].character) ? LR.ui.portraits.get(h.by[cur.owner].character)(LR.characters.get(h.by[cur.owner].character)) : ''; } catch (e) { /* no portrait */ } const tt = mk('div', 'at', E.ann); mk('small', null, tt, cur.name + (cur.local ? ' (YOU)' : '')); mk('b', null, tt, cur.ultName); css(E.ann, '--c', cur.color); } }
      cl(E.ann, 'on', on); cl(E.ann, 'more', h.announce.queue.length > 0); E.ann.dataset.q = String(h.announce.queue.length);
      const b = h.banners, fl = b.final && b.final.id === h.localId ? b.final : null;
      const bt = b.sudden ? 'SUDDEN DEATH' : fl ? 'FINAL LIFE' : ''; tx(E.banner, bt); cl(E.banner, 'on', !!bt); cl(E.banner, 'sd', !!b.sudden);
      const n = h.notices[h.notices.length - 1]; tx(E.toast, n ? n.text : ''); if (n) css(E.toast, '--tc', n.color); cl(E.toast, 'on', !!n && n.t > 8);
      tx(E.combo, h.combo.shown >= C.notice.comboMin && h.combo.t > 0 ? h.combo.shown + ' HITS' : ''); cl(E.combo, 'on', h.combo.shown >= C.notice.comboMin && h.combo.t > 0);
    }

    function renderOverlays(lp) {
      const e = h.edge, fi = S.flashIntensity == null ? 1 : S.flashIntensity; css(E.edge, '--ec', e.color || '#000'); css(E.edge, 'opacity', String(((e.intensity || 0) * .55 * fi).toFixed(2)));
      const r = lp.respawn, iv = lp.invuln; cl(E.rsp, 'on', !!(r || iv));
      if (!E.rsp._b) { E.rsp._b = mk('b', null, E.rsp); E.rsp._s = mk('small', null, E.rsp); }
      tx(E.rsp._b, r ? 'RESPAWN ' + r.sec : iv ? 'INVULNERABLE ' + iv.sec + 's' : ''); tx(E.rsp._s, r ? (lp.unlimited ? '∞ lives' : lp.stocks + (lp.stocks === 1 ? ' life left' : ' lives left')) : ''); cl(E.rsp, 'inv', !r && !!iv);
    }

    /* ---- world-anchored: player indicators, off-screen arrows, floating numbers ---- */
    function renderWorld(m) {
      const pj = cb.project; const showNames = S.showNames !== false; const pts = [];
      for (const p of h.players) {
        let d = indEls[p.id]; if (!d) { d = indEls[p.id] = { d: mk('div', 'pi', E.indic), a: mk('i', 'pa'), t: mk('span', 'pl') }; d.d.appendChild(d.a); d.d.appendChild(d.t); css(d.d, '--c', p.color); }
        const f = m.fighters[p.id], vis = f && !p.eliminated && !p.respawn && pj;
        if (!vis) { d.d.style.display = 'none'; continue; }
        let q = null; try { q = pj(f.x, f.y + 2.5, f.z); } catch (e) { q = null; }
        if (!q || typeof q.x !== 'number' || !isFinite(q.x) || !isFinite(q.y)) { d.d.style.display = 'none'; continue; }
        const I = C.indicators, mg = I.edgeMargin, mt = I.topMargin, mb = 1 - I.bottomMargin; let x = q.x, y = q.y, off = !q.front || x < mg || x > 1 - mg || y < mt || y > mb, rot = 0;
        if (off) {
          let dx = x - .5, dy = y - .5; if (!q.front) { dx = -dx; dy = -dy; } if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) dy = .5;
          const cy = (mt + mb) / 2, hy = (mb - mt) / 2; dy = y - cy; if (!q.front) dy = -dy; const s = Math.min((.5 - mg) / Math.max(1e-4, Math.abs(dx)), hy / Math.max(1e-4, Math.abs(dy))); x = .5 + dx * s; y = cy + dy * s; rot = Math.atan2(dy, dx) * 180 / Math.PI + 90;
        }
        d.d.style.display = 'block'; css(d.d, 'left', (x * 100).toFixed(2) + '%'); css(d.d, 'top', (y * 100).toFixed(2) + '%');
        cl(d.d, 'off', off); cl(d.d, 'me', p.local); css(d.a, 'transform', off ? 'rotate(' + rot.toFixed(0) + 'deg)' : 'none'); d.a.textContent = off ? '▲' : '▼';
        tx(d.t, off ? p.shape : p.local ? 'YOU' : showNames ? p.shape + ' ' + p.name : p.shape); pts.push({ d, p, x: x * 16 / 9, y, off });
      }
      for (const a of pts) { let ov = false; if (!a.p.local) for (const b of pts) if (b !== a && Math.hypot(a.x - b.x, a.y - b.y) < .08) ov = true; css(a.d.d, 'opacity', String(ov && !a.off ? T.opacity.indicatorOverlap : 1)); }
      /* floating damage numbers (off by default) */
      const show = !!S.floatingDamage && pj; while (floatEls.length < C.notice.floatMax) floatEls.push(mk('div', 'fn', E.floats));
      floatEls.forEach((el, i) => { const f = h.floats[i]; if (!f || !show) { el.style.display = 'none'; return; } let q = null; try { q = pj(f.x, f.y + 1.2, f.z); } catch (e) { q = null; } if (!q || typeof q.x !== 'number') { el.style.display = 'none'; return; } const k = 1 - f.t / f.max; el.style.display = 'block'; css(el, 'left', (q.x * 100).toFixed(1) + '%'); css(el, 'top', ((q.y - (reduced() ? 0 : k * .06)) * 100).toFixed(1) + '%'); tx(el, f.text); cl(el, 'mine', f.mine); cl(el, 'taken', f.taken); css(el, 'opacity', String(f.t < 12 ? (f.t / 12).toFixed(2) : 1)); });
    }

    /* ---- intro: arena / mode / roster, then 3-2-1-FIGHT! ---- */
    function renderIntro() {
      const I = h.intro, key = I.phase + ':' + I.n; cl(E.intro, 'on', I.phase !== 'done'); cl(E.wrap, 'cine', I.phase === 'cine'); if (key === introKey) return; introKey = key; E.intro.innerHTML = '';
      if (I.phase === 'done') return; E.intro.className = 'on ' + I.phase;
      if (I.phase === 'cine') { const T = I.cine.titles || {}; mk('h2', 'ct1', E.intro, T.name || h.arena); mk('small', 'ct2', E.intro, T.location || ''); mk('small', 'ct3', E.intro, 'Press any key to skip'); }
      else if (I.phase === 'hold') { mk('small', null, E.intro, h.mode); mk('h3', null, E.intro, h.arena || 'Arena'); const row = mk('div', 'ir', E.intro); I.roster.forEach(r => { const c = mk('span', 'ic', row, r.shape + ' ' + r.name); css(c, '--c', r.color); }); }
      else if (I.phase === 'count') mk('b', 'big', E.intro, String(I.n)); else mk('b', 'big go', E.intro, 'FIGHT!');
    }

    function detectDevice() {
      let dev = lastDevice || 'keyboard';
      try { const gp = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null; if (gp) for (const g of gp) if (g && (g.buttons.some(b => b.pressed) || g.axes.some(a => Math.abs(a) > .6))) dev = 'gamepad'; } catch (e) { /* no gamepad API */ }
      if (dev !== lastDevice) { lastDevice = dev; if (h) H.setDevice(h, dev); }
    }
    addEventListener('keydown', () => { if (lastDevice !== 'keyboard') { lastDevice = 'keyboard'; if (h) H.setDevice(h, 'keyboard'); } });

    function applySettings() {
      css(E.root, '--hs', String(S.hudScale == null ? 1 : S.hudScale)); css(E.root, '--ho', String(S.hudOpacity == null ? 1 : S.hudOpacity));
      cl(E.root, 'rm', reduced()); cl(E.root, 'cb', !!S.colorblind);
    }

    return {
      reset(m, localId, opts) { build(m, localId, opts); applySettings(); introAcc = 0; renderIntro(); },
      model: () => h,
      player: id => h && h.by[id],
      handleEvents(evs, m) { if (h) H.onEvents(h, m, evs); },
      introBlocking: () => !!(h && h.intro.blocking),
      tickIntro(dtMs) { if (!h || h.intro.phase === 'done') return; introAcc += dtMs; let n = 0; while (introAcc >= STEP - 1e-6 && n++ < 8) { introAcc -= STEP; H.stepIntro(h); } },
      skipIntro() { if (h) H.skipIntro(h); },
      skipCinematic() { return !!h && H.skipCinematic(h); },
      cinematic() { return h && h.intro.phase === 'cine' ? { t: h.intro.t + introAcc / STEP, frames: h.intro.cine.frames } : null; },
      update(m, localId) {
        if (!h) return; applySettings(); detectDevice(); H.sync(h, m);
        for (const id in R) renderPanel(R[id]);
        const lp = h.by[localId]; if (lp) { renderChips(lp); renderOverlays(lp); }
        renderTimer(); renderFeed(); renderCentre(); renderWorld(m); renderIntro();
        const snd = H.drain(h); if (snd.length && cb.audio && cb.audio.playHud) cb.audio.playHud(snd, S);
      }
    };
  };
})();
