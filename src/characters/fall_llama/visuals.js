/* ==== characters/fall_llama/visuals.js — Fall's body, poses and per-fighter effects (BROWSER) ====
   Plugs into the shared registries (nothing in the shared renderer mentions Fall Llama):
     props         fall_clipboard, fall_megaphone, fall_monitor, fall_pointer
     attackPoses   fpoint / fclip / fmega (combo), fshout (I'm Right), fcamera, fsign, fmeeting, fescort, fcommand, fguard (counter), fdetail
     animations    fall_ult (the whole cutscene: monitor, fury, slam, outfit change, podium), fall_taunt (points and shakes his head)
     poseHooks     idle variants (reviews rules / checks camera footage / reviews a violations list at high Authority), victory (an unnecessarily long speech), defeat (blames someone else), ult podium idle
     charFx        autumn outfit + judgmental face, the commander outfit during the ultimate, authority symbols + leaves, the cutscene's monitor / intruder (cartoon-censored) / screens / podium / banners, spawn
   Everything here is COSMETIC. Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.fallKit, C = K.C, ID = K.ID, PI = Math.PI, TAU = K.TAU, H = K.H;
  const { clamp, lerp, ease, out, part, parts, SPH, add } = K;
  const A = R.attackPoses, pr = (id, mk) => R.props.register(id, mk);
  pr('fall_clipboard', () => { const g = new THREE.Group(), c = K.clipboard(1.2); c.rotation.x = -.3; g.add(c); g.position.set(-.1, .9, .35); return g; });
  pr('fall_megaphone', () => { const g = new THREE.Group(), c = K.megaphone(1.4); g.add(c); g.position.set(.1, .95, .4); return g; });
  pr('fall_monitor', () => { const g = new THREE.Group(), c = K.monitor(1.5); c.rotation.x = -.3; g.add(c); g.position.set(0, .9, .38); return g; });
  pr('fall_club', () => { const g = new THREE.Group(), c = new THREE.Group();                                       // a golf driver: grip, long steel shaft, a big black club head
    c.add(K.part(['cyl', 0x1a1a1a, .05, .3, .05, 0, -.15, 0])); c.add(K.part(['cyl', 0xc9ced6, .025, 1.25, .025, 0, -.9, 0, 0, 0, 0, { metalness: .8, roughness: .3 }]));
    c.add(K.part(['box', 0x16181c, .14, .12, .26, 0, -1.55, .08, 0, 0, 0, { metalness: .5, roughness: .4 }])); c.add(K.part(['box', 0xc9ced6, .145, .02, .27, 0, -1.6, .08, 0, 0, 0, { metalness: .9 }]));
    g.add(c); g.position.set(0, .95, .3); return g; });
  pr('fall_pointer', () => { const g = new THREE.Group(), c = K.pointer(1.5); g.add(c); g.position.set(.1, .95, .35); return g; });

  /* ---------------------------------------------------------------- attack poses */
  A.fpoint = function (P, ph, p) { P.rate = .9; P.prop = 'fall_pointer'; P.legA = .35; P.legB = -.3; P.lR = .6; if (ph === 'w') { P.rR = lerp(.6, 2.2, ease(p)); P.lean = -.05; } else if (ph === 'a') { P.rR = lerp(2.2, 2.7, out(p)); P.lean = .16; P.twist = -.2; } else { P.rR = lerp(2.7, .6, ease(p)); } };
  A.fclip = function (P, ph, p) { P.rate = .9; P.prop = 'fall_clipboard'; P.legA = .4; P.legB = -.35; P.lR = .5; if (ph === 'w') { P.rR = lerp(.6, 3.0, ease(p)); P.lean = -.15 * p; P.twist = .3 * p; } else if (ph === 'a') { P.rR = lerp(3.0, .4, out(p)); P.lean = lerp(-.15, .3, out(p)); P.twist = lerp(.3, -.4, out(p)); } else { P.rR = lerp(.4, .6, p); } };
  A.fmega = function (P, ph, p) { P.rate = .85; P.prop = 'fall_megaphone'; P.legA = .5; P.legB = -.5; P.lR = .6; if (ph === 'w') { P.rR = lerp(1.0, 3.0, ease(p)); P.twist = .6 * p; P.lean = -.2 * p; } else if (ph === 'a') { P.rR = 2.4; P.twist = lerp(.6, -.9, out(p)); P.lean = .3; } else { P.twist = lerp(-.9, 0, p); P.rR = 1.2; } };
  A.fshout = function (P, ph, p, a) { P.rate = .8; P.prop = 'fall_megaphone'; P.legA = .45; P.legB = -.45; const t = a ? a.t : 0, w = (a && a.move && a.move.windup) || 28; P.rR = P.lR = t < w ? lerp(.8, 2.2, ease(t / w)) : 2.0; P.lean = t < w ? -.2 * (t / w) : .35; P.headX = t < w ? -.25 * (t / w) : .1; P.sway = t >= w ? Math.sin(t * 3) * .03 : 0; };
  /* FORE!: the backswing (held while charging: the club rises behind his shoulder, a little wobble at full), then the swing and follow-through */
  A.fgolf_back = function (P, ph, p, a) { P.rate = .8; P.prop = 'fall_club'; P.legA = .45; P.legB = -.45; const t = a ? a.t : 0, k = ease(Math.min(1, t / 40)); P.lR = P.rR = lerp(.4, 2.9, k); P.lS = .35; P.rS = -.1; P.twist = .9 * k; P.lean = .08; P.hip = -.06 * k; if (t >= 58) P.twist += Math.sin(t * .9) * .03; };
  A.fgolf = function (P, ph, p) { P.rate = .9; P.prop = 'fall_club'; P.legA = .45; P.legB = -.45; P.lS = .35; P.rS = -.1; if (ph === 'w') { P.lR = P.rR = lerp(2.9, .2, ease(p)); P.twist = lerp(.9, -.2, ease(p)); P.lean = .12; } else { P.lR = P.rR = lerp(.2, 2.6, out(p)); P.twist = lerp(-.2, -1.0, out(p)); P.lean = -.05; P.headX = -.1; } };
  A.fcamera = function (P, ph, p, a) { P.rate = .85; P.prop = 'fall_monitor'; P.legA = .25; P.legB = -.25; P.lR = 1.6; P.lS = .2; P.rR = ph === 'w' ? lerp(.6, 2.6, ease(p)) : lerp(2.6, 1.2, out(p)); P.lean = ph === 'w' ? -.05 : .15; P.headX = .1; };
  A.fsign = function (P, ph, p) { P.rate = .8; P.prop = 'fall_clipboard'; P.legA = .3; P.legB = -.3; P.lR = P.rR = ph === 'w' ? lerp(.8, 3.0, ease(p)) : lerp(3.0, 1.2, out(p)); P.lean = ph === 'w' ? -.15 * p : .35; };
  A.fmeeting = function (P, ph, p) { P.rate = .8; P.prop = 'fall_megaphone'; P.legA = .3; P.legB = -.3; P.rR = ph === 'w' ? lerp(.8, 2.6, ease(p)) : 2.4; P.lR = 2.0; P.lS = .3; P.lean = ph === 'w' ? -.1 * p : .2; P.headX = -.1; };
  A.fescort = function (P, ph, p) { P.rate = .9; P.legA = .9; P.legB = -.9; P.lR = P.rR = 2.3; P.lS = .5; P.rS = -.5; P.lean = .4; };
  A.fcommand = function (P, ph, p) { P.rate = .85; P.prop = 'fall_pointer'; P.legA = .5; P.legB = -.5; P.rR = ph === 'w' ? lerp(.8, 2.8, ease(p)) : 2.8; P.lR = .6; P.lean = ph === 'w' ? -.1 : .25; P.twist = -.15; };
  A.fguard = function (P, ph, p, a) { P.rate = .95; P.prop = 'fall_clipboard'; P.legA = .3; P.legB = -.3; P.lR = P.rR = 1.7; P.lS = .2; P.rS = -.2; P.lean = -.06; P.headX = .08; P.headZ = Math.sin((a ? a.t : 0) * .4) * .03; };
  A.fdetail = function (P, ph, p) { P.rate = .9; P.prop = 'fall_megaphone'; P.legA = .2; P.legB = -.2; P.rR = lerp(.6, 2.5, ease(ph === 'w' ? p : 1)); P.lR = .4; P.lean = .1; };

  /* ---------------------------------------------------------------- the cutscene (lines up with the pure timeline) */
  R.animations.register('fall_ult', (t, def) => {
    const c = def.ultimate.cutscene, P = { rate: .5, legA: .05, legB: -.05, rR: .5, rS: .1, lR: .5, lS: .1, prop: null };
    if (t < c.furiousAt) { P.prop = 'fall_clipboard'; P.lR = 1.5; P.rR = 1.2 + Math.sin(t * .5) * .1; P.lean = .06; P.headX = .15; P.sway = Math.sin(t * .2) * .01; if (t > c.intruderAt) { P.rR = 2.4; P.headX = .22; P.lean = .12; } }
    else if (t < c.slamAt) { const k = clamp((t - c.furiousAt) / 20, 0, 1); P.prop = 'fall_clipboard'; P.lR = lerp(1.5, 2.6, out(k)); P.rR = 2.6 + Math.sin(t * 1.4) * .15; P.lS = P.rS = .5 * k; P.lean = -.08 * k; P.headX = -.1; P.sway = Math.sin(t * 1.9) * .05; P.legA = .25; P.legB = -.25; }
    else if (t < c.slamAt + 12) { const k = clamp((t - c.slamAt) / 8, 0, 1); P.prop = 'fall_clipboard'; P.rR = lerp(3.1, .8, out(k)); P.lR = .8; P.lean = lerp(-.2, .45, out(k)); P.headX = .2; }
    else if (t < c.podiumAt) { P.prop = 'fall_clipboard'; P.lR = P.rR = 1.6; P.lean = .05; P.legA = .1; P.legB = -.1; }
    else { const k = clamp((t - c.podiumAt) / 20, 0, 1); P.prop = 'fall_megaphone'; P.rR = lerp(1.6, 2.4, ease(k)); P.lR = lerp(1.6, .6, k); P.lean = -.1 * k; P.headX = -.15 * k; }
    return P;
  });
  R.animations.register('fall_taunt', t => ({ rate: .7, prop: 'fall_pointer', rR: 2.6 + Math.sin(t * .25) * .08, lR: .6, lean: .06, headZ: Math.sin(t * .5) * .18, headX: .1 }));    // points and shakes his head

  /* ---------------------------------------------------------------- idle variants / victory / defeat / ult podium */
  const winner = (m, f) => !!(m.over && m.winner === f.id) || (m.winner != null && m.winner === f.id);
  R.poseHooks.register(ID, (P, { rig, f, def, m }) => {
    const t = m.frame, S = rig.fxState; if (!S) return false; const p = f.p || {}, lvl = p.lvl || 0, info = S.pose = { win: false, taunt: -1, idleV: 0, ready: false };
    if (winner(m, f)) { info.win = true; const k = S.winT = (S.winT || 0) + 1; P.rate = .6; P.prop = 'fall_megaphone'; P.legA = .1; P.legB = -.1; P.rR = 2.2 + Math.sin(k * .22) * .3; P.lR = 1.0 + Math.sin(k * .17) * .4; P.lean = .08; P.headX = -.1 + Math.sin(k * .06) * .08; P.sway = Math.sin(k * .04) * .02; return true; }   // the unnecessarily long speech
    S.winT = 0;
    if (f.tauntT > 0) { info.taunt = 1 - f.tauntT / (def.taunt ? def.taunt.frames : 120); P.rate = .7; P.prop = 'fall_pointer'; P.rR = 2.6 + Math.sin(t * .25) * .08; P.lR = .6; P.headZ = Math.sin(t * .5) * .18; P.lean = .06; return true; }
    if (p.reich && f.state === 'neutral' && f.ground && Math.hypot(f.vx, f.vz) < .02) { P.rate = .5; P.prop = 'fall_megaphone'; P.legA = .08; P.legB = -.08; P.rR = 2.2; P.lR = .5; P.lean = -.05; P.headX = -.08; P.sway = Math.sin(t * .1) * .01; return true; }         // commands from the podium
    if (f.state === 'neutral' && f.ground && Math.hypot(f.vx, f.vz) < .012 && !(f.respawnT > 0) && !p.reich) {
      info.ready = f.meter >= 100 && !f.ultActive; P.rate = .45; P.legA = .05; P.legB = -.05; P.sway = Math.sin(t * .9) * .008;
      const phase = (S.idleT = (S.idleT || 0) + 1); if (phase > 600) { S.idleT = 0; S.idleVar = ((S.idleVar || 0) + 1) % 2; }
      if (lvl >= 3) { info.idleV = 3; P.prop = 'fall_clipboard'; P.lR = 1.5; P.rR = 1.4 + Math.sin(t * .35) * .12; P.headX = .14; P.headZ = Math.sin(t * .1) * .06; P.lean = .05; }   // reviews a list of violations
      else if (S.idleVar === 1) { info.idleV = 2; P.prop = 'fall_monitor'; P.lR = 1.6; P.rR = .8; P.headX = .22; P.lean = .06; }                                                   // checks camera footage
      else { info.idleV = 1; P.prop = 'fall_clipboard'; P.lR = 1.5; P.rR = 1.0; P.rS = -.1; P.headX = .15; P.lean = .05; if (Math.sin(t * .05) > .85) P.rR = 2.3; }              // reviews the rules
      if (S.fidT > 0) { const k = Math.sin(clamp(S.fidT / 40, 0, 1) * PI); P.rR = lerp(P.rR, 2.5, k); P.headZ = Math.sin(t * .5) * .1 * k; }
      if (info.ready) { P.headZ = Math.sin(t * 1.9) * .035; P.rR = 1.1; }
      return true;
    }
    S.idleT = 0; return false;
  });
  R.posePost.register(ID, (P, { f, m, rig }) => {
    const S = rig.fxState; if (!S) return; if (S.pose) { S.pose.win = false; S.pose.taunt = -1; }
    P.headX = (P.headX || 0) + .05; if (S.irrT > 0) { P.headZ = (P.headZ || 0) + .08; }                                                                                          // judgmental
    if (f.hp != null && f.respawnT > 0) { P.prop = 'fall_monitor'; P.rR = 1.2; P.headX = .3; }                                                                                   // defeat: checks the monitor, blames someone
  });

  /* ---------------------------------------------------------------- per-fighter extras */
  const fakeCensor = (g, w) => { g.add(part(['box', 0x222222, w, w, .02])); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.add(part(['box', (i + j) % 2 ? 0x888888 : 0xdddddd, w / 4, w / 4, .03, (i - 1.5) * w / 4, (j - 1.5) * w / 4, .01])); };
  R.charFx.register(ID, {
    init({ rig, def, scene }) {
      const bw = def.appearance.widthMul, S = { pose: {}, floats: [], floatI: 0, leaves: [], syms: [], spawnT: 0, irrT: 0, fidT: 0, lastPos: { x: 0, y: 0, z: 0, ang: 0 }, set: null, lk: 0, idleT: 0, idleVar: 0, cmd: false, cmdK: 0 };
      /* autumn clothing: an orange jacket with burgundy trim, dark brown trousers */
      S.jacket = parts([['cyl', C.ORANGE, bw * .52, .46, .32, 0, .6, 0], ['box', C.BURG, bw * .55, .06, .33, 0, .36, 0], ['box', C.BURG, .06, .4, .33, .26, .6, 0], ['box', C.BURG, .06, .4, .33, -.26, .6, 0]], rig.upper);
      [rig.legL, rig.legR].forEach(l => parts([['cyl', C.BROWN, .17, .34, .17, 0, -.2, 0], ['box', C.BLACK, .15, .08, .24, 0, -.5, .06]], l));
      /* the commander outfit (EXAGGERATED and fictional: gold braid, huge shoulder pads, an absurd feathered cap, a cape; no real insignia) */
      S.cmd3 = new THREE.Group(); S.cmd3.visible = false; parts([['box', C.BURG, bw * .6, .5, .36, 0, .6, 0], ['box', C.GOLD, bw * .62, .05, .37, 0, .8, 0], ['sph', C.GOLD, .2, .08, .2, .4, .88, 0], ['sph', C.GOLD, .2, .08, .2, -.4, .88, 0], ['box', C.BURG2, .7, .9, .04, 0, .5, -.2, .15, 0, 0]], S.cmd3);
      rig.upper.add(S.cmd3);
      S.cap = parts([['cyl', C.BURG, .24, .08, .24, 0, .27, 0], ['box', C.GOLD, .4, .03, .12, 0, .3, .06], ['cone', C.ORANGE, .05, .3, .05, .1, .4, 0, -.4, 0, .4]], new THREE.Group()); S.cap.visible = false; rig.headG.add(S.cap);
      S.brow = new THREE.Mesh(K.BOX(), new THREE.MeshBasicMaterial({ color: 0x2b1d1d })); S.brow.position.set(0, .1, .225); S.brow.scale.set(.22, .02, .012); S.brow.rotation.z = -.18; rig.headG.add(S.brow);        // a permanent judgmental brow
      for (let i = 0; i < 10; i++) { const l = K.leaf(i); l.visible = false; scene.add(l); S.leaves.push({ m: l, a: i * .63, y: 0 }); }
      for (let i = 0; i < 4; i++) { const s = K.textSprite(['!', 'RULES', '!!', 'NO'][i], '#d9742b', .9); s.visible = false; scene.add(s); S.syms.push(s); }
      for (let i = 0; i < 8; i++) { const s = K.textSprite('+0', '#ffffff', 1.5); s.visible = false; scene.add(s); S.floats.push({ s, t: 0, max: 1, vy: .02 }); }
      /* the cutscene set: a security monitor (with a cartoon-censored intruder), extra screens, a desk, a podium, banners */
      const d = new THREE.Group(); d.visible = false;
      d.mon = new THREE.Group(); d.mon.add(part(['box', C.DGREY, 2.8, 1.8, .12])); d.mon.add(part(['box', 0x0e1a12, 2.5, 1.5, .02, 0, 0, .07, 0, 0, 0, K.EM(C.SCREEN, .35)]));
      d.censor = new THREE.Group(); d.censor.position.set(0, -.1, .1); fakeCensor(d.censor, .7); d.mon.add(d.censor);
      d.cap = K.textSprite('CABIN CAM 3 — LIVE', '#6fe0a0', 2.2); d.cap.position.set(0, .75, .12); d.mon.add(d.cap); d.mon.position.set(0, 2.4, 0); d.add(d.mon);
      d.screens = []; for (let i = 0; i < 6; i++) { const s = new THREE.Group(); s.add(part(['box', C.DGREY, 1.1, .75, .08])); s.add(part(['box', 0x10281a, .98, .63, .02, 0, 0, .05, 0, 0, 0, K.EM(C.SCREEN, .3)])); const o = new THREE.Group(); o.position.set(0, 0, .07); fakeCensor(o, .3); s.add(o); s.position.set((i % 3 - 1) * 1.5, 1.2 + Math.floor(i / 3) * 1.0 + 2.4, -.3 - Math.floor(i / 3) * .1); s.visible = false; d.add(s); d.screens.push(s); }
      d.desk = parts([['box', C.BROWN2, 2.0, .1, 1.0, 0, 1.0, 0], ['box', C.BROWN, .1, 1.0, .9, -.9, .5, 0], ['box', C.BROWN, .1, 1.0, .9, .9, .5, 0]], new THREE.Group()); d.add(d.desk);
      d.podium = K.podium(); d.podium.visible = false; d.add(d.podium);
      d.banners = []; for (let i = 0; i < 4; i++) { const b = K.banner(1.2, 2.6); b.position.set((i - 1.5) * 2.4, 6, -2.4); b.visible = false; d.add(b); d.banners.push(b); }
      d.red = new THREE.Mesh(SPH(), add(C.RED, 0)); d.red.scale.set(3, 3, 3); d.add(d.red);
      scene.add(d); S.set = d; S.tintBg = new THREE.Color(0x2a140a); S.tintFog = new THREE.Color(0x3a1c0e); S.tint = null;
      return S;
    },
    dispose({ rig, scene }) {
      const S = rig.fxState; if (!S) return;
      [S.set].concat(S.leaves.map(c => c.m)).concat(S.syms).concat(S.floats.map(c => c.s)).forEach(o => o && scene.remove(o));
      if (S.tint) { scene.background.copy(S.tint.bg); if (scene.fog && S.tint.fog) scene.fog.color.copy(S.tint.fog); S.tint = null; }
    },
    frame(ctx) {
      const { rig, state: S, def, f, m, fx, scene, x, y, z, ang, scl, cut, alive, evs } = ctx, t = m.frame, mine = !!cut && cut.owner === f.id, cfg = def.ultimate.cutscene, p = f.p || {}, ct = mine ? cut.t : -1;
      const pop = (text, col, w, px, py, pz, life) => { const q = S.floats[S.floatI++ % S.floats.length]; q.s.material.map = K.textTex(text, col); q.s.material.needsUpdate = true; q.s.scale.set(w || 1.5, (w || 1.5) / 4, 1); q.s.position.set(px, py, pz); q.s.visible = true; q.t = q.max = life || 50; q.vy = .02; };
      for (const ev of evs) {
        if (ev.type === 'hit' && ev.attacker === f.id && ev.fx && ev.fx.indexOf('fall_') === 0 && ev.damage >= 3) pop(String(Math.round(ev.damage * 10) / 10), ev.damage >= 10 ? '#ffb347' : '#ffffff', ev.damage >= 10 ? 2 : 1.3, ev.x, ev.y + .8, ev.z, 46);
        if (ev.type === 'rivalry_hit' && ev.owner === f.id) pop(ev.text, '#ffb347', 2.6, ev.x, ev.y + .4, ev.z, 70);
        if (ev.id !== f.id && ev.owner !== f.id) continue;
        switch (ev.type) {
          case 'auth_level': if (ev.up) pop(ev.name.toUpperCase(), '#ffb347', 3, x, y + 2.7, z, 80); break;
          case 'auth_gain': if (ev.amount >= 4) pop('+' + Math.round(ev.amount) + ' AUTH', '#d9742b', 1.6, x + (((t * 7) % 10) - 5) * .1, y + 2.3, z, 40); break;
          case 'fall_notice': pop(ev.text, '#ff5a3a', 3.4, ev.x, ev.y, ev.z, 80); break;
          case 'mark_on': pop('MARKED', '#ff5a3a', 1.6, ev.x, ev.y + 2.6, ev.z, 40); break;
          case 'red_x': pop('✗', '#e0313a', 1.4, ev.x, ev.y, ev.z, 90); break;
          case 'counter_fail': pop('Nope. Still right.', '#ffb347', 2.8, x, y + 2.5, z, 60); break;
          case 'rule_enter': if (ev.target != null) pop(ev.text, '#ffb347', 3.2, ev.x, ev.y + 2.2, ev.z, 70); break;
          case 'fall_line': if (ev.group === 'rage' || ev.group === 'decree') pop(ev.text, '#ff8a2a', 3.6, x, y + 2.9, z, 70); break;
          case 'fall_fidget': S.fidT = 40; break;
          case 'spawn': case 'respawn': S.spawnT = 40; S.winT = 0; fx.burst(x, y + 1, z, 16, { color: K.LEAVES, speed: 3, up: 2.5, size: .14, life: .6, grav: 1 }); break;
          case 'ko': pop('That shouldn’t count.', '#ffb347', 3, S.lastPos.x, S.lastPos.y + 2, S.lastPos.z, 90); break;
          case 'uniform_change': fx.burst(x, y + 1.3, z, 40, { color: K.LEAVES.concat([C.GOLD]), speed: 4, up: 3, size: .2, life: .8, grav: 1 }); break;
        }
      }
      if (alive && f.y > -2.5) { S.lastPos.x = x; S.lastPos.y = y; S.lastPos.z = z; S.lastPos.ang = ang; }
      for (const k of ['spawnT', 'irrT', 'fidT']) if (S[k] > 0) S[k]--;
      for (const q of S.floats) if (q.t > 0) { q.t--; q.s.position.y += q.vy; q.s.material.opacity = clamp(q.t / 18, 0, 1); if (q.t === 0) q.s.visible = false; }
      /* ---- the outfit: the commander outfit appears when the cutscene transforms him and lasts until the Final Decree ---- */
      const cmd = (mine && ct >= cfg.transformAt) || !!p.reich || (!!p.ultOn && f.ultActive); S.jacket.visible = !cmd; S.cmd3.visible = cmd; S.cap.visible = cmd;
      /* ---- Authority atmosphere: autumn leaves from 50%, floating authority symbols at Supreme Llama ---- */
      const lvl = p.lvl || 0, nL = alive && !mine ? (lvl >= 3 || p.reich ? 10 : lvl >= 2 ? 5 : 0) : 0, nS = alive && !mine && (lvl >= 3 || p.reich) ? 4 : 0;
      S.leaves.forEach((c, i) => { const on = i < nL; c.m.visible = on; if (on) { const a = t * .03 + i * .63; c.y = (c.y + .01 + (i % 3) * .004) % 2.4; c.m.position.set(x + Math.cos(a) * (1.1 + (i % 3) * .2), y + 2.4 - c.y, z + Math.sin(a) * (1.1 + (i % 3) * .2)); c.m.rotation.set(t * .05 + i, t * .04, t * .06); } });
      S.syms.forEach((s, i) => { s.visible = i < nS; if (i < nS) { const a = -t * .025 + i * H; s.position.set(x + Math.cos(a) * 1.6, y + 2.3 + Math.sin(t * .05 + i) * .15, z + Math.sin(a) * 1.6); } });
      if (nL && t % 14 === 0) fx.burst(x, y + 1.6, z, 1, { color: K.LEAVES, speed: .6, up: .8, size: .1, life: .8, grav: .5 });
      /* ---- the cutscene set: in FRONT of him ---- */
      const D = S.set, show = mine && ct < cfg.frames; D.visible = show;
      if (show) {
        const fx0 = x + Math.sin(ang) * 3.2, fz0 = z + Math.cos(ang) * 3.2; D.position.set(fx0, y, fz0); D.rotation.y = ang + PI;
        D.mon.visible = ct >= cfg.monitorAt && ct < cfg.screensAt + 60; D.censor.visible = ct >= cfg.intruderAt; D.censor.position.x = Math.sin(t * .3) * .6; D.censor.position.y = -.1 + Math.abs(Math.sin(t * .6)) * .15;
        D.screens.forEach((s, i) => { s.visible = ct >= cfg.screensAt + i * 3; s.children[2].position.x = Math.sin(t * .2 + i) * .25; });
        D.desk.visible = ct >= cfg.furiousAt - 10 && ct < cfg.transformAt; D.desk.position.set(0, 0, -2.4);
        D.podium.visible = ct >= cfg.podiumAt; D.podium.position.set(0, 0, -3.0); D.banners.forEach((b, i) => { b.visible = ct >= cfg.bannersAt; b.position.y = 6 - K.ease(clamp((ct - cfg.bannersAt) / 24, 0, 1)) * 2.6; });
        D.red.material.opacity = ct >= cfg.alarmAt ? .06 + .05 * Math.sin(t * .4) : 0; D.red.position.set(0, 2.2, -1.5);
        if (ct === cfg.slamAt) fx.burst(x, y + 1.2, z, 16, { color: [C.PAPER, C.ORANGE, C.WHITE], speed: 4, up: 2, size: .14, life: .5, grav: 2 });
        if (ct === cfg.alarmAt || (ct > cfg.alarmAt && ct % 40 === 0)) fx.ring('sphere', x, y + 2.2, z, C.RED, .5, 4, .5, .4);
      }
      /* ---- autumn / surveillance-panel lighting: the cutscene's last stretch and the whole ultimate (moderate) ---- */
      const light = (mine && ct >= cfg.lightsFrom) || (!!p.ultOn && f.ultActive); S.lk += ((light ? 1 : 0) - S.lk) * .1; if (S.lk < .004) S.lk = 0;
      if ((S.tint || S.lk > 0) && scene.background && scene.background.clone) {
        if (!S.tint) S.tint = { bg: scene.background.clone(), fog: scene.fog ? scene.fog.color.clone() : null };
        scene.background.copy(S.tint.bg).lerp(S.tintBg, S.lk * .35); if (scene.fog && S.tint.fog) scene.fog.color.copy(S.tint.fog).lerp(S.tintFog, S.lk * .3);
        if (S.lk <= 0) { scene.background.copy(S.tint.bg); if (scene.fog && S.tint.fog) scene.fog.color.copy(S.tint.fog); S.tint = null; }
      }
      if (S.spawnT > 0 && alive) rig.group.scale.setScalar(scl * (1 - S.spawnT / 40 * .1));
    }
  });
})();
