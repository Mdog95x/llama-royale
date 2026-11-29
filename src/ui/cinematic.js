/* ==== ui/cinematic.js — opening-cinematic overlay: letterbox, captions, name reveals, subtitles, tints, transition wipes, title (BROWSER) ====
   Driven every frame by render/opening.js with {shot, local, k, freeze, def}. DOM text is rewritten only when a shot changes;
   per-frame work is a few style writes (wipe progress, flash). Respects Settings: subtitles + size, reduced motion (fades instead of
   moving wipes), flash intensity (all flashes scale with it; 0 = none). Prototype graphics: replaced by Unreal UMG + Sequencer. */
(function () {
  const LR = globalThis.LR;
  LR.ui = LR.ui || {};
  LR.ui.createCinematicOverlay = function (root) {
    const S = LR.settings, B = LR.branding, hex = n => '#' + ('000000' + n.toString(16)).slice(-6);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    let shotId = null, E = {}, on = false, capKey = '';
    const TINT = { neon_llama: 'rgba(57,255,20,.16)', black_llama: 'rgba(255,110,20,.16)', blue_llama: 'rgba(40,90,255,.18)', orange_llama: 'rgba(255,140,30,.18)', gold_llama: 'rgba(255,200,60,.2)', red_llama: 'rgba(255,40,40,.14)', green_llama: 'rgba(120,220,40,.16)',
      white_llama: 'rgba(255,255,255,.1)', aqua_llama: 'rgba(40,220,210,.16)', ice_llama: 'rgba(140,220,255,.2)', grey_llama: 'rgba(200,210,220,.12)', blank_llama: 'rgba(40,200,100,.12)', fall_llama: 'rgba(220,110,40,.18)' };
    function build() {
      const mk = (tag, cls, parent) => { const e = document.createElement(tag); e.className = cls; (parent || root).appendChild(e); return e; };
      mk('i', 'lb t'); mk('i', 'lb b'); E.tint = mk('div', 'tint'); E.fx = mk('div', 'fx'); E.cap = mk('div', 'cap'); E.nm = mk('div', 'nm'); mk('i', '', E.nm); E.nmb = mk('b', '', E.nm);
      E.sub = mk('p', 'sub'); E.ttl = mk('div', 'ttl'); E.wipe = mk('div', 'wipe'); E.wtx = mk('span', '', E.wipe); E.fl = mk('div', 'fl');
    }
    function size() { const w = (root.parentNode && root.parentNode.clientWidth) || 900; root.style.fontSize = (w / 100) + 'px'; }
    function setShot(s, def) {
      shotId = s.id; size(); capKey = '';
      root.className = 'on k-' + s.kind + (S.reducedMotion ? ' rm' : '');
      const col = def ? hex(sig(def)) : '#F4F6F8';
      root.style.setProperty('--ac', col);
      E.tint.style.background = def ? 'radial-gradient(ellipse at 30% 100%,' + (TINT[def.id] || 'transparent') + ',transparent 70%)' : 'none';
      E.fx.className = 'fx ' + (def ? def.id : s.kind);
      E.nm.className = 'nm'; E.nmb.textContent = def ? def.name.toUpperCase() : '';
      const line = s.line || (def && def.ultimate && def.ultimate.cutscene && def.ultimate.cutscene.dialogue) || '';
      E.sub.className = 'sub'; E.sub.innerHTML = ''; if (line && LR.ui.quotes) LR.ui.quotes.log(line, 'cinematic');            // spoken lines are audio-only (no on-screen text)
      E.sub.style.fontSize = (1.7 * (S.subtitleSize || 1)) + 'em';
      E.ttl.className = 'ttl'; E.ttl.innerHTML = s.kind === 'title' ? '<small>' + esc(B.franchise.name.toUpperCase()) + '</small><h1><span>LLAMA</span> <b>ROYALE</b></h1><em>' + esc(B.game.tagline.toUpperCase()) + '</em><i class="dust"></i>' : '';
      E.wipe.className = 'wipe w-' + (s.transition || 'fade'); E.wtx.textContent = s.transition === 'stamp' ? 'RULE VIOLATION' : s.transition === 'error' ? '#ERROR!' : '';
    }
    /* the signature colour (body colour) unless it is too dark to read, then the HUD accent */
    const sig = d => { const c = d.color, lum = ((c >> 16 & 255) * .3 + (c >> 8 & 255) * .59 + (c & 255) * .11) / 255; return lum < .2 ? LR.accentOf(d) : c; };
    LR.ui.cineColor = sig;
    const flashK = () => Math.max(0, Math.min(1, S.flashIntensity == null ? 1 : S.flashIntensity));
    return {
      start() { if (!E.tint) build(); on = true; shotId = null; root.style.display = 'block'; size(); },
      stop() { on = false; root.style.display = 'none'; root.className = ''; shotId = null; },
      update(st) {
        if (!on) return; const s = st.shot, L = st.local;
        if (s.id !== shotId) setShot(s, st.def);
        /* captions (farm) */
        if (s.captions) { const c = s.captions.find(x => L >= x.at && L < x.until), key = c ? c.text : '';
          if (key !== capKey) { capKey = key; E.cap.className = 'cap' + (c ? ' on ' + c.style : ''); E.cap.innerHTML = c ? '<b>' + esc(c.text) + '</b>' + (c.sub ? '<small>' + esc(c.sub) + '</small>' : '') : ''; } }
        /* name reveal + subtitle */
        if (s.kind === 'intro') { const show = L >= s.ms * s.nameAt; if (show !== E.nm.classList.contains('on')) { E.nm.classList.toggle('on', show); } const subOn = L >= s.ms * (s.nameAt + .12); if (subOn !== E.sub.classList.contains('on')) E.sub.classList.toggle('on', subOn); }
        if (s.kind === 'title' && !E.ttl.classList.contains('on')) E.ttl.classList.add('on');
        root.classList.toggle('frz', !!st.freeze && s.kind === 'intro');
        /* transitions: cover during the last 260 ms of a shot, uncover during the first 200 ms of the next */
        const out = s.transition && s.transition !== 'none' ? Math.max(0, Math.min(1, (L - (s.ms - 260)) / 260)) : 0, inn = L < 200 && s.kind !== 'farm' ? 1 - L / 200 : 0;
        const p = Math.max(out, inn); E.wipe.style.setProperty('--p', p.toFixed(3)); E.wipe.style.opacity = p > 0 ? 1 : 0;
        /* flashes: name hit, freeze, group-shot impact */
        let fl = 0;
        if (s.kind === 'intro') { const d = L - s.ms * s.nameAt; if (d >= 0 && d < 160) fl = .45 * (1 - d / 160); }
        if (s.kind === 'group' && L >= s.boomAt && L < s.boomAt + 300) fl = Math.max(fl, .6 * (1 - (L - s.boomAt) / 300));
        if (s.kind === 'group' && L >= s.freezeAt && L < s.freezeAt + 220) fl = Math.max(fl, .8 * (1 - (L - s.freezeAt) / 220));
        if (s.kind === 'title' && L < 300) fl = Math.max(fl, .9 * (1 - L / 300));
        E.fl.style.opacity = (fl * flashK()).toFixed(3);
      },
      get shown() { return on ? shotId : null; }
    };
  };
})();
