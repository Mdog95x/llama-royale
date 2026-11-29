/* ==== render/ceremony.js — VICTORY CEREMONY (BROWSER prototype; placements are AUTHORITATIVE data from sim/results.js) ====
   An isolated presentation: its own private simulation match holding only the participants (duplicates allowed), standing on a podium
   built in front of the barn and silo at Kahler Farms. Nothing here can touch the finished match or its results.
     game      (in the battle scene, driven by main.js) GAME! / TIME! over the frozen final frame
     winner    close-up of the winner(s): first-place reaction (real ultimate animation for most), WINNER / name
     podium    pull back: 2nd + 3rd and their reactions
     roster    pull back again: numbered markers for everyone, the remaining reactions
     last      optional close-up of last place with LAST PLACE / name / caption (Settings > Last-place commentary)
     champion  trophy raised, confetti + fireworks; then the interactive results screen (the scene keeps playing behind it)
   Reactions are LR.victory.profiles[character][first|second|respectable|last].proto (see config/victory.js); the production versions are
   Unreal work (LS_Victory_*). Overlay text here is names, placements and captions only - spoken lines are audio-only. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, STEP = 1000 / 60;
  LR.render.createCeremony = function (o) {
    const gfx = o.gfx, el = o.overlay, V = LR.victory, S = LR.settings, L = V.layout, hex = n => '#' + ('000000' + n.toString(16)).slice(-6);
    let m = null, R = null, slots = [], props = null, t = 0, active = false, phaseIdx = -1, phase = null, accum = 0, hidden = new Set(), timers = [], trophy = null, smashSlot = null, phases = [], idleLoop = false, rng = 1;
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const nameOf = id => LR.characters.get(id).name;
    const O = L.origin;

    /* ---- layout: podium tiers by placement value (1 gold, 2 silver, 3 bronze), everyone else on numbered ground spots ---- */
    function layout(rows) {
      const tierRows = { 1: [], 2: [], 3: [] }, ground = [];
      for (const r of rows) (tierRows[r.place] && r.place <= 3 ? tierRows[r.place] : ground).push(r);
      const w = p => Math.max(L.tiers[p].w, tierRows[p].length * 1.15 + .4);
      const W1 = w(1), W2 = w(2), W3 = w(3);
      const cx = { 1: 0, 2: -(W1 / 2 + W2 / 2 + .15), 3: W1 / 2 + W3 / 2 + .15 };
      const out = [], tiers = [];
      for (const p of [1, 2, 3]) {
        if (!tierRows[p].length && p !== 1) continue;
        const T = L.tiers[p], width = p === 1 ? W1 : p === 2 ? W2 : W3; tiers.push({ place: p, x: O[0] + cx[p], z: O[2], w: width, top: T.top, color: T.color });
        tierRows[p].forEach((r, i) => { const n = tierRows[p].length, x = O[0] + cx[p] + (i - (n - 1) / 2) * 1.15; out.push({ row: r, x, y: T.top, z: O[2], tier: p }); });
      }
      const gs = L.ground.row1.spacing, ng = ground.length;
      ground.forEach((r, i) => { const x = O[0] + (i - (ng - 1) / 2) * gs; out.push({ row: r, x, y: 0, z: O[2] + L.ground.row1.z, tier: 0 }); });
      return { slots: out, tiers };
    }

    /* ---- the set: podium blocks, ground markers, hay, fence, banners, trophy ---- */
    function buildSet(lay) {
      if (typeof THREE === 'undefined' || !gfx.scene) return null;
      const g = new THREE.Group(), mat = (c, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .55, metalness: .15 }, extra || {}));
      const box = (w, h, d, mt, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mt); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
      const blocks = {};
      for (const T of lay.tiers) {
        const wood = box(T.w, T.top, 1.9, mat(0x8a5a2e, { roughness: .8 }), T.x, T.top / 2, T.z);
        box(T.w + .02, .12, 1.92, mat(T.color, { metalness: .65, roughness: .3 }), T.x, T.top - .05, T.z);           // gold / silver / bronze top
        box(.5, .5, .04, mat(T.color, { metalness: .6, roughness: .35 }), T.x, T.top * .5, T.z + .97);                 // the medal plate on the front
        blocks['t' + T.place] = wood;
      }
      lay.slots.filter(s => s.tier === 0).forEach((s, i) => { const d = new THREE.Mesh(new THREE.CylinderGeometry(.6, .66, .12, 24), mat(0x3a3f47)); d.position.set(s.x, .06, s.z); d.receiveShadow = true; g.add(d); blocks['g' + s.row.id] = d; });
      /* hay, fence, banners */
      const hay = mat(0xd9b45a, { roughness: .95 });
      [[-6.2, -.4], [6.4, -.2], [-7.4, 1.8], [7.6, 2.2]].forEach(([dx, dz]) => box(1.3, .9, .9, hay, O[0] + dx, .45, O[2] + dz));
      const post = mat(0x6b4a2b, { roughness: .9 });
      for (let i = -5; i <= 5; i++) box(.12, 1.1, .12, post, O[0] + i * 1.6, .55, O[2] - 2.2);
      box(17.6, .1, .06, post, O[0], .9, O[2] - 2.2); box(17.6, .1, .06, post, O[0], .5, O[2] - 2.2);
      const banner = (text, sub, color, x) => {
        let tex = null; try { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x2 = c.getContext('2d'); x2.fillStyle = color; x2.fillRect(0, 0, 512, 256); x2.fillStyle = '#10151D'; x2.fillRect(14, 14, 484, 228);
          x2.fillStyle = color; x2.font = '800 64px "Barlow Condensed", Impact, sans-serif'; x2.textAlign = 'center'; x2.fillText(text, 256, 120); x2.fillStyle = '#F4F6F8'; x2.font = '600 34px "Barlow Condensed", sans-serif'; x2.fillText(sub, 256, 180); tex = new THREE.CanvasTexture(c); } catch (e) { tex = null; }
        const b = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), new THREE.MeshStandardMaterial({ map: tex, color: tex ? 0xffffff : 0x242d39, side: THREE.DoubleSide })); b.position.set(x, 3.1, O[2] - 2.35); g.add(b);
        box(.1, 3.6, .1, post, x - 1.75, 1.8, O[2] - 2.35); box(.1, 3.6, .1, post, x + 1.75, 1.8, O[2] - 2.35);
      };
      banner('SCHNEEBURG', 'GAMING', '#FACC15', O[0] - 5.2); banner('THE LLAMA GAMES', 'LLAMA ROYALE', '#FACC15', O[0] + 5.2);
      /* the golden llama trophy (placeholder geometry: base, cup, a llama head with ears) */
      const gold = mat(0xd4af37, { metalness: .9, roughness: .22, emissive: 0x3a2a00, emissiveIntensity: .25 }), tr = new THREE.Group();
      const add = (geo, y, x, z) => { const mm = new THREE.Mesh(geo, gold); mm.position.set(x || 0, y, z || 0); mm.castShadow = true; tr.add(mm); return mm; };
      add(new THREE.CylinderGeometry(.24, .3, .16, 20), .08); add(new THREE.CylinderGeometry(.07, .1, .32, 12), .32); add(new THREE.CylinderGeometry(.26, .1, .3, 20), .62);
      add(new THREE.BoxGeometry(.12, .36, .12), .92, 0, -.02); add(new THREE.BoxGeometry(.18, .14, .3), 1.12, 0, .06); add(new THREE.BoxGeometry(.04, .14, .04), 1.24, -.06, -.04); add(new THREE.BoxGeometry(.04, .14, .04), 1.24, .06, -.04);
      tr.position.set(O[0], lay.tiers[0].top, O[2] + .8); g.add(tr);
      gfx.scene.add(g); return { group: g, blocks, trophy: tr };
    }

    /* ---- the private presentation match ---- */
    function build(results) {
      R = results; const rows = results.rows;
      m = sim.createMatch({ arena: 'kahler_farms', ruleset: 'ffa', seed: 99, roster: rows.map(r => ({ character: r.character, controller: 'bot', difficulty: 'normal' })), match: { preset: 'custom', lives: 'unlimited', minutes: 0, ultFreq: 'standard', arenaSize: 'standard', farmChaos: 'off' } });
      m.farm.on = false;
      const lay = layout(rows.map((r, i) => Object.assign({}, r, { sid: i })));
      slots = lay.slots.map(s => ({ row: s.row, f: m.fighters[s.row.sid], x: s.x, y: s.y, z: s.z, tier: s.tier, react: s.row.reaction, prof: V.profiles[s.row.character] || V.profiles.neon_llama, done: {} }));
      slots.forEach(s => pin(s));
      gfx.reset(m, 0); props = buildSet(lay); trophy = props ? props.trophy : null;
      phases = V.phases.filter(p => p.id !== 'game' && !(p.id === 'last' && (!S.defeatCommentary || !slots.some(s => s.react === 'last'))));
    }
    function pin(s) { const f = s.f; f.x = s.x; f.z = s.z; f.y = s.y; f.vx = f.vz = f.vy = f.kx = f.kz = 0; f.ground = true; f.ang = f.faceWant = f.atkAng = 0; f.inv = 1e6; f.blink = 0; f.stun = 0; }
    const intent = x => Object.assign(sim.neutralIntent(), x);

    /* ---- one reaction (prototype vocabulary) ---- */
    function react(s, which) {
      const P = s.prof[which] || s.prof.respectable, f = s.f, a = P.proto;
      s.which = which; s.at = t;
      if (a === 'ult') { if (!m.cutscene) { f.meter = 1e6; f.ultCd = 0; let g = 0; while (!m.cutscene && g++ < 6) sim.step(m, { [f.id]: intent({ ultimate: true }) }); if (!m.cutscene) s.pending = 'taunt'; } else s.pending = 'taunt'; }
      else if (a === 'taunt') s.pending = 'taunt';
      else if (a === 'sleep') { if (LR.characters.get(f.character).personality && LR.characters.get(f.character).personality.sleepAfter) f.idleT = 1e5; else sim.enter(m, f, 'shield_break', { t: 0, total: 400 }); }
      else if (a === 'dazed') sim.enter(m, f, 'shield_break', { t: 0, total: 400 });
      else if (a === 'hop') { s.pending = 'jump'; s.hop2 = t + 220; }
      else if (a === 'absent') hidden.add(f.id);
      else if (a === 'late') { hidden.add(f.id); timers.push([t + 1500, () => { hidden.delete(f.id); burst(s, 0xbdf0ff, 40); if (LR.audio.victory) LR.audio.victory.play('vic_teleport'); }]); }
      else if (a === 'vanish') timers.push([t + 1300, () => { hidden.add(f.id); burst(s, 0xbdf0ff, 30); if (LR.audio.victory) LR.audio.victory.play('vic_teleport'); }]);
      else if (a === 'smash') { smashSlot = s; timers.push([t + 600, () => { const b = props && (props.blocks['g' + s.row.id] || props.blocks['t' + s.tier]); if (b) b.visible = false; burst(s, 0x9b6a35, 50); if (LR.audio.victory) LR.audio.victory.play('vic_smash'); }]); }
    }
    function burst(s, color, n) { if (gfx.fx) { gfx.fx.burst(s.x, s.y + .8, s.z, n || 30, { color: [color, 0xffffff], speed: 5, size: .14, life: .8, grav: .5, up: 2 }); } }
    function confetti(big) {
      if (!gfx.fx) return; const top = slots.find(s => s.row.place === 1) || slots[0], C = [0xfacc15, 0xffffff, 0xef4444, 0x3b82f6, 0x22c55e, top.prof.fx];
      for (let i = 0; i < (big ? 6 : 2); i++) gfx.fx.burst(O[0] + (rng = (rng * 9301 + 49297) % 233280) / 233280 * 10 - 5, 6 + i % 2, O[2] + 1, big ? 60 : 30, { color: C, speed: 4, size: .12, life: 2.2, grav: 1.2, up: 1 });
    }
    function fireworks() { if (!gfx.fx) return; const top = slots.find(s => s.row.place === 1) || slots[0];
      [[-6, 12, -9], [6, 13, -10], [0, 15, -12]].forEach(([dx, y, dz], i) => timers.push([t + i * 260, () => { gfx.fx.burst(O[0] + dx, y, O[2] + dz, 70, { color: [top.prof.fx, 0xfacc15, 0xffffff], speed: 9, size: .2, life: 1.3, grav: 1.4, up: 0 }); gfx.fx.ring('sphere', O[0] + dx, y, O[2] + dz, top.prof.fx, .5, 5, .6, .6); if (LR.audio.victory) LR.audio.victory.play('vic_firework'); }])); }

    /* ---- camera per phase ---- */
    const groupBox = list => { let x0 = 1e9, x1 = -1e9, y = 0, z = 0; for (const s of list) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); y = Math.max(y, s.y); z += s.z; } return { cx: (x0 + x1) / 2, span: x1 - x0, y, z: z / Math.max(1, list.length) }; };
    function camera(k) {
      const id = phase ? phase.id : 'winner', e = k * k * (3 - 2 * k), sway = S.reducedMotion ? 0 : Math.sin(t / 1400) * .25;
      const wins = slots.filter(s => s.row.place === 1);
      if (id === 'winner') { const b = groupBox(wins), d = 3.4 + b.span * .7 - e * .5; return { pos: [b.cx + .6 + sway, b.y + 1.9, O[2] + d], look: [b.cx, b.y + 1.2, O[2]], fov: 44 }; }
      if (id === 'podium') { const b = groupBox(slots.filter(s => s.tier > 0)), d = 6 + b.span * .55 + e * 1.2; return { pos: [b.cx + sway, 3.2, O[2] + d], look: [b.cx, 1.3, O[2]], fov: 48 }; }
      if (id === 'last') { const s = slots.find(x => x.react === 'last') || slots[slots.length - 1]; return { pos: [s.x + .5, s.y + 1.6, s.z + 3.2 - e * .4], look: [s.x, s.y + 1, s.z], fov: 44 }; }
      const b = groupBox(slots), d = 9 + b.span * .5 + (id === 'roster' ? e * 1.5 : 1.5); return { pos: [b.cx + sway, 4.2, O[2] + d], look: [b.cx, 1.4, O[2] + 1], fov: 50 };
    }

    /* ---- overlay: names, placements, captions (never speech) ---- */
    let markers = {}, lastHtml = '';
    function overlay() {
      if (!el) return;
      const id = phase ? phase.id : 'done', wins = slots.filter(s => s.row.place === 1), lastS = slots.find(s => s.react === 'last');
      let html = '';
      if (id === 'winner' || id === 'champion') {
        const team = R.winnerTeam ? (LR.menuConfig.teamNames[R.winnerTeam] || 'Team ' + R.winnerTeam) : null, col = wins.length ? hex(LR.ui.cineColor ? LR.ui.cineColor(LR.characters.get(wins[0].row.character)) : 0xfacc15) : '#F4F6F8';
        html = '<div class="cw" style="--c:' + col + '"><small>' + (R.draw ? 'DRAW' : team ? 'WINNING TEAM · ' + esc(team.toUpperCase()) : 'WINNER') + '</small><h1>' + wins.map(s => esc(nameOf(s.row.character).toUpperCase())).join(' <i>&amp;</i> ') + '</h1></div>';
      } else if (id === 'last' && lastS) {
        const cap = V.lastCaptions[(R.durationFrames + lastS.row.id) % V.lastCaptions.length];
        html = '<div class="cl"><small>LAST PLACE</small><h1>' + esc(nameOf(lastS.row.character).toUpperCase()) + '</h1><em>' + esc(cap) + '</em></div>';
      }
      if (html !== lastHtml) { lastHtml = html; const top = el.querySelector ? el.querySelector('.ctop') : null; if (top) top.innerHTML = html; }
      /* numbered placement markers (podium phase: tiers only; roster and later: everyone) + Ice's sign */
      const show = id === 'podium' ? s => s.tier > 0 && s.tier <= 3 : id === 'roster' || id === 'last' || id === 'champion' ? () => true : id === 'winner' ? s => s.row.place === 1 : () => false;
      for (const s of slots) {
        let mk = markers[s.row.id];
        if (!mk) { mk = markers[s.row.id] = document.createElement('div'); mk.className = 'cmk'; if (el.appendChild) el.appendChild(mk); mk.innerHTML = '<b>' + ordinal(s.row.place) + (s.row.tied ? '<i>=</i>' : '') + '</b><span>' + esc(nameOf(s.row.character)) + '</span>' + (s.prof[s.which || 'respectable'] && s.prof.last.sign && s.react === 'last' ? '<em class="sign">' + esc(s.prof.last.sign) + '</em>' : ''); mk.style.setProperty('--c', s.row.medal === 'gold' ? '#FACC15' : s.row.medal === 'silver' ? '#C9D1DB' : s.row.medal === 'bronze' ? '#D08A4C' : '#9AA6B5'); }
        const on = show(s); let p = null; if (on && o.project) p = o.project(s.x, s.y + 2.35, s.z);
        if (!on || !p || !p.front) { if (mk.style.display !== 'none') mk.style.display = 'none'; continue; }
        mk.style.display = 'block'; mk.style.left = (p.x * 100).toFixed(2) + '%'; mk.style.top = (p.y * 100).toFixed(2) + '%';
      }
    }
    const ordinal = n => n + (n % 10 === 1 && n !== 11 ? 'ST' : n % 10 === 2 && n !== 12 ? 'ND' : n % 10 === 3 && n !== 13 ? 'RD' : 'TH');

    function enterPhase(i) {
      phaseIdx = i; phase = phases[i]; if (!phase) return;
      const A = LR.audio.victory, id = phase.id;
      if (id === 'winner') { const wins = slots.filter(s => s.row.place === 1); wins.forEach((s, k) => react(s, k === 0 ? 'first' : (s.prof.first.proto === 'ult' ? 'second' : 'first'))); if (k0(wins) && A) A.stinger(wins[0].row.character); if (A) A.play('vic_cheer'); }
      else if (id === 'podium') { slots.filter(s => s.row.place === 2 || s.row.place === 3).forEach(s => react(s, s.react === 'last' ? 'last' : s.row.place === 2 ? 'second' : 'respectable')); if (A) A.play('vic_reveal'); }
      else if (id === 'roster') { slots.filter(s => s.row.place > 3).forEach(s => react(s, s.react)); if (A) A.play('vic_reveal'); }
      else if (id === 'last') { const s = slots.find(x => x.react === 'last'); if (s && s.row.place <= 3) react(s, 'last'); if (A) A.play('vic_last'); }
      else if (id === 'champion') { const w = slots.find(s => s.row.place === 1); if (trophy && w) { trophy.position.set(w.x, w.y + 1.85, w.z + .25); } confetti(true); fireworks(); if (A) { A.play('vic_trophy'); A.fanfare(); } }
    }
    const k0 = a => a.length > 0;

    function frame(dt) {
      if (!m) return false;
      t += dt;
      if (active) {
        let tt = t, i = 0; while (i < phases.length && tt >= phases[i].ms) { tt -= phases[i].ms; i++; }
        if (i >= phases.length) { active = false; idleLoop = true; hideOverlay(); if (o.onEnd) o.onEnd(); }
        else if (i !== phaseIdx) enterPhase(i);
      }
      timers = timers.filter(([at, fn]) => { if (t >= at) { try { fn(); } catch (e) { /* cosmetic */ } return false; } return true; });
      if (idleLoop && Math.floor(t / 2600) !== Math.floor((t - dt) / 2600)) confetti(false);
      accum += dt; let n = 0;
      while (accum >= STEP && n++ < 3) {
        const it = {};
        for (const s of slots) { if (s.pending === 'taunt' && s.f.state === 'neutral') { it[s.f.id] = intent({ taunt: true }); s.pending = null; } else if (s.pending === 'jump') { it[s.f.id] = intent({ jump: true }); s.pending = null; } else if (s.hop2 && t >= s.hop2) { it[s.f.id] = intent({ jump: true }); s.hop2 = 0; } }
        sim.step(m, it); accum -= STEP;
        for (const s of slots) { if (s.f.y > s.y + .05 && s.prof[s.which] && s.prof[s.which].proto === 'hop') { s.f.x = s.x; s.f.z = s.z; continue; } pin(s); }
      }
      if (n > 3) accum = 0;
      m.events.length = 0;
      const local = (() => { let tt = t; for (let i = 0; i < phaseIdx; i++) tt -= phases[i].ms; return phase ? Math.max(0, Math.min(1, tt / phase.ms)) : 1; })();
      const only = new Set(slots.filter(s => !hidden.has(s.f.id)).map(s => s.f.id));
      gfx.draw(m, [], 1, dt / 1000, Object.assign(camera(idleLoop ? 1 : local), { clean: true, only }));
      if (!idleLoop) overlay();
      if (trophy && !S.reducedMotion) trophy.rotation.y += dt / 1000 * (phase && phase.id === 'champion' ? 1.2 : .4);
      return true;
    }
    function start(results) { dispose(); build(results); t = 0; phaseIdx = -1; phase = null; active = true; idleLoop = false; hidden = new Set(); timers = []; markers = {}; lastHtml = ''; if (el) { el.innerHTML = '<div class="ctop"></div>'; el.style.display = 'block'; } }
    /* skip straight to the end state (champion pose, everyone placed) */
    function hideOverlay() { if (el) { el.style.display = 'none'; } }
    function skip() { if (!m) return; hideOverlay(); if (active) { active = false; idleLoop = true; let tt = 0; for (const p of phases) tt += p.ms; t = tt; phase = phases[phases.length - 1]; phaseIdx = phases.length - 1; const w = slots.find(s => s.row.place === 1); if (trophy && w) trophy.position.set(w.x, w.y + 1.85, w.z + .25); slots.forEach(s => { if (s.prof[s.react] && s.prof[s.react].proto === 'absent') hidden.add(s.f.id); }); } }
    function dispose() { if (props && gfx.scene) gfx.scene.remove(props.group); props = null; trophy = null; m = null; slots = []; active = false; idleLoop = false; if (el) { el.innerHTML = ''; el.style.display = 'none'; } markers = {}; }
    return { start, frame, skip, dispose, get active() { return active; }, get match() { return m; }, get phase() { return phase ? phase.id : null; }, get slots() { return slots; }, get hidden() { return hidden; }, get t() { return t; } };
  };
})();
