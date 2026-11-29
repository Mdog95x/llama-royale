/* ==== characters/white_llama/visuals.js — White Llama's body, poses and per-fighter effects (BROWSER) ====
   Plugs into the shared registries (nothing in the shared renderer mentions White Llama):
     attackPoses  wp1 poke / wp2 slap / wp3 two-handed shove, wjab (charged Poopy Finger Attack), wthrow (Shotgun Temper Tantrum), wstink (Stink Cloud), wbarrage (Poopy Finger Barrage),
                  smash / throw (victory), tackle (shoulder down), dtm (hands up), hof (the Poopocalypse slam)
     animations   poopocalypse (cutscene: sniffs a finger, grins, GROWS, the fingers swell)
     poseHooks    idle gestures (inspect fingers, wipe on shirt, glance at a table), taunt, victory (smashes a table, sits on the remains), spawn (walks in with a chair), ult-ready (glowing fists)
     charFx       dirty white shirt + stains, brown fingers (they swell in the ultimate), the shotgun, a fly swarm around the hands, dirt, rage glow, fists glowing, defeat (collapses onto a table and breaks it)
   Everything here is COSMETIC. No technology props, no drinking: furniture (tables are glass), a cartoon shotgun, bare hands. All hygiene visuals are cartoon smudges, never graphic.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.whiteKit, C = K.C, ID = K.ID, PI = Math.PI, TAU = K.TAU, H = K.H;
  const { clamp, lerp, ease, out, part, parts, SPH, add } = K;
  const A = R.attackPoses;

  /* ---------------------------------------------------------------- attack poses */
  A.wp1 = function (P, ph, p) {                   // Poopy Fingers: a one-fingered poke
    P.rate = 1; P.rR = .5; P.rS = .1; P.legA = .25; P.legB = -.25;
    if (ph === 'w') { P.lR = lerp(.4, 1.1, ease(p)); P.twist = .2 * p; }
    else if (ph === 'a') { P.lR = lerp(1.1, H, out(p)); P.twist = lerp(.2, -.3, p); P.lean = .2; }
    else { P.lR = lerp(H, .3, ease(p)); P.twist = lerp(-.3, 0, p); P.lean = lerp(.2, 0, p); }
  };
  A.wp2 = function (P, ph, p) {                   // the open-handed slap
    P.rate = 1; P.lR = .5; P.lS = .1; P.legA = -.25; P.legB = .25;
    if (ph === 'w') { P.rR = lerp(.4, 1.5, ease(p)); P.rS = lerp(.1, .9, p); P.twist = -.4 * p; }
    else if (ph === 'a') { P.rR = lerp(1.5, 1.2, out(p)); P.rS = lerp(.9, -.6, out(p)); P.twist = lerp(-.4, .6, out(p)); P.lean = .12; }
    else { P.rR = lerp(1.2, .3, ease(p)); P.rS = lerp(-.6, .1, p); P.twist = lerp(.6, 0, p); P.lean = lerp(.12, 0, p); }
  };
  A.wp3 = function (P, ph, p) {                   // the two-handed shove: launches
    P.rate = .9; P.hip = -.1; P.legA = .4; P.legB = -.4;
    if (ph === 'w') { P.lR = P.rR = lerp(.4, 1.0, ease(p)); P.lS = .35; P.rS = -.35; P.lean = -.2 * p; }
    else if (ph === 'a') { P.lR = P.rR = lerp(1.0, H, out(p)); P.lS = .3; P.rS = -.3; P.lean = lerp(-.2, .55, out(p)); P.hip = -.22; }
    else { P.lR = P.rR = lerp(H, .3, ease(p)); P.lean = lerp(.55, .05, ease(p)); P.hip = lerp(-.22, 0, p); }
  };
  A.smash = function (P, ph, p, a) {              // Table Smasher: fists overhead (readable), then a huge double-fisted slam
    P.rate = .7; P.legA = .3; P.legB = -.3;
    if (ph === 'w') { const q = ease(p); P.lR = P.rR = lerp(.5, 3.2, q); P.lS = .15; P.rS = -.15; P.lean = -.32 * q; P.headX = -.4 * q; P.hip = -.1 * q; P.sway = Math.sin(a.t * 1.0) * .05 * q; }
    else if (ph === 'a') { P.lR = P.rR = lerp(3.2, .8, out(p)); P.lean = lerp(-.32, .85, out(p)); P.headX = .3; P.hip = -.4; P.legA = .6; P.legB = -.5; }
    else { P.lR = P.rR = lerp(.8, .3, ease(p)); P.lean = lerp(.85, .1, ease(p)); P.hip = lerp(-.4, 0, p); P.headX = .25 * (1 - p); }
  };
  A.wjab = function (P, ph, p, a) {              // Poopy Finger Attack: one filthy finger cocked back (readable), then a huge lunging jab
    P.rate = .9; P.rR = .4; P.rS = .1; P.legA = .35; P.legB = -.35;
    if (ph === 'w') { const q = ease(p); P.lR = lerp(.4, .6, q); P.lS = lerp(.1, -.6, q); P.twist = .45 * q; P.lean = -.15 * q; P.headX = .1; }
    else if (ph === 'a') { const q = out(p); P.lR = lerp(.6, H, q); P.lS = lerp(-.6, .05, q); P.twist = lerp(.45, -.5, q); P.lean = lerp(-.15, .55, q); P.hip = -.15 * q; P.legA = .7; P.legB = -.5; }
    else { P.lR = lerp(H, .3, ease(p)); P.twist = lerp(-.5, 0, p); P.lean = lerp(.55, 0, ease(p)); P.hip = lerp(-.15, 0, p); }
  };
  A.wthrow = function (P, ph, p, a) {            // Shotgun Temper Tantrum: shotgun up over his head in both hands, then HURLED at the ground in front of him
    P.rate = .9; P.legA = .3; P.legB = -.3;
    if (ph === 'w') { const q = ease(p); P.lR = P.rR = lerp(.6, 3.1, q); P.lS = .2; P.rS = -.2; P.lean = -.25 * q; P.headX = -.3 * q; P.sway = Math.sin(a.t * 1.4) * .05 * q; }
    else { const q = ph === 'a' ? out(p) : 1; P.lR = P.rR = lerp(3.1, .9, q); P.lean = lerp(-.25, .5, q); P.hip = -.2 * q; P.headX = .2 * q; if (ph === 'r') { P.lR = P.rR = lerp(.9, .3, ease(p)); P.lean = lerp(.5, .05, ease(p)); P.hip = lerp(-.2, 0, p); } }
  };
  A.wstink = function (P, ph, p, a) {            // Stink Cloud: arms out, a big wafting shimmy, then he fans it toward you
    P.rate = .8; P.legA = .2; P.legB = -.2; const w = Math.sin(a.t * .9);
    P.lR = P.rR = 1.3 + w * .3; P.lS = .9; P.rS = -.9; P.hip = .12 * w; P.sway = .06 * w; P.headX = -.15;
    if (ph !== 'w') { P.lR = P.rR = 1.5; P.lS = .2; P.rS = -.2; P.lean = .18; }
  };
  A.wbarrage = function (P, ph, p, a) {          // Poopy Finger Barrage: alternating rapid pokes, then the big jab (the finisher frame)
    P.rate = 1.2; P.legA = .3; P.legB = -.3; const t = a.t, k = Math.floor(t / 4) % 2, q = (t % 4) / 4;
    if (ph === 'w') { P.lR = P.rR = .7; P.twist = .1; }
    else if (ph === 'a') { P.lR = k ? lerp(.7, H, out(q)) : .7; P.rR = k ? .7 : lerp(.7, H, out(q)); P.twist = k ? -.25 : .25; P.lean = .18; }
    else { const r = ease(clamp(p * 3, 0, 1)); P.lR = lerp(.7, H, r); P.lS = .05; P.rR = .4; P.twist = lerp(.2, -.5, r); P.lean = lerp(.18, .5, r) * (1 - clamp((p - .4) / .6, 0, 1)); }
  };
  A.throw = function (P, ph, p, a) {              // a heave overhead (used by the victory / taunt)
    P.rate = .8; P.legA = .3; P.legB = -.3;
    if (ph === 'w') { const q = ease(p); P.lR = P.rR = lerp(.5, 2.3, q); P.lS = .25; P.rS = -.25; P.lean = -.2 * q; P.headX = -.15 * q; }
    else if (ph === 'a') { P.lR = P.rR = lerp(2.3, 1.3, out(p)); P.lean = lerp(-.2, .45, out(p)); P.hip = -.2; }
    else { P.lR = P.rR = lerp(1.3, .3, ease(p)); P.lean = lerp(.45, .05, ease(p)); P.hip = lerp(-.2, 0, p); }
  };
  A.tackle = function (P, ph, p, a) {             // Table Tackle: a low charge, shoulder down, arms wrapped round the table
    P.rate = 1.1; P.lean = .7; P.hip = -.25; P.lR = P.rR = 1.1; P.lS = .45; P.rS = -.45; P.legA = .9 * Math.sin(a.t * .7); P.legB = -P.legA; P.headX = .2; P.sway = Math.sin(a.t * 1.3) * .03;
  };
  A.dtm = function (P, ph, p, a) {                // Don't Touch Me: both hands up, palms out; the fizzle is a look at the hands and a shrug
    const t = a.t, win = (a.move && a.move.windup) || 20; P.rate = .7; P.hip = -.1; P.legA = .35; P.legB = -.35; P.lR = P.rR = 1.5; P.lS = .5; P.rS = -.5; P.headX = -.1;
    if (t >= win) { const q = clamp((t - win) / 10, 0, 1); P.lR = P.rR = lerp(1.5, 1.0, ease(q)); P.headX = .25 * Math.sin(q * PI); const sh = Math.sin(q * PI); P.lS = .7 * sh + .2; P.rS = -.7 * sh - .2; P.hip = 0; }
  };
  A.hof = function (P, ph, p, a) {                // the Poopocalypse slam: one giant finger raised high through the whole warning, then the slam
    const t = a.t, win = (a.move && a.move.windup) || 66;
    if (t < win) { const q = ease(clamp(t / (win * .75), 0, 1)); P.rate = .6; P.lR = P.rR = lerp(.4, 3.4, q); P.lS = P.rS = .1; P.lean = -.4 * q; P.headX = -.5 * q; P.hip = -.12 * q; P.legA = .3; P.legB = -.3; P.sway = Math.sin(t * 1.3) * .05 * q; }
    else { const q = clamp((t - win) / 12, 0, 1); P.rate = .6; P.lR = P.rR = lerp(3.4, .8, out(q)); P.lean = lerp(-.4, .95, out(q)); P.hip = -.4; P.headX = .3; P.legA = .6; P.legB = -.5; }
  };

  /* ---------------------------------------------------------------- the cutscene (lines up with the pure timeline) */
  R.animations.register('poopocalypse', (t, def) => {
    const c = def.ultimate.cutscene, P = { rate: .5, legA: .15, legB: -.15, rR: .3, rS: .1, lR: .3, lS: .1, hideHeld: false };
    if (t < c.sniffAt) { P.lR = P.rR = .4; P.lean = .05; P.headX = .1; }
    else if (t < c.grinAt) { const q = ease(clamp((t - c.sniffAt) / 12, 0, 1)); P.lR = lerp(.4, 2.5, q); P.lS = lerp(.1, -.5, q); P.rR = .45; P.headX = lerp(.1, .25, q) + Math.sin(t * .4) * .03; }       // a finger to his nose: a long, satisfied sniff
    else if (t < c.growAt) { const q = ease(clamp((t - c.grinAt) / 10, 0, 1)); P.lR = lerp(2.5, 1.6, q); P.rR = lerp(.45, 1.6, q); P.lS = .9 * q; P.rS = -.9 * q; P.headX = -.1; P.lean = -.08 * q; }         // the grin: arms out
    else if (t < c.fingersAt) { const q = ease(clamp((t - c.growAt) / (c.fingersAt - c.growAt), 0, 1)); P.lR = P.rR = lerp(1.6, 2.4, q); P.lS = .8; P.rS = -.8; P.lean = -.2 * q; P.headX = -.35 * q; P.hip = -.1 * q; P.sway = Math.sin(t * 2.2) * .04; P.legA = .35; P.legB = -.35; }   // he GROWS: flexing outward
    else { const q = ease(clamp((t - c.fingersAt) / 10, 0, 1)); P.lR = P.rR = lerp(2.4, 2.9, q); P.lS = .25; P.rS = -.25; P.lean = -.3; P.headX = -.45; P.legA = .45; P.legB = -.45; }                     // both giant poopy fingers up: the roar
    return P;
  });

  /* ---------------------------------------------------------------- idle / taunt / victory / spawn / ultimate states */
  R.poseHooks.register(ID, (P, { rig, f, def, m }) => {
    const t = m.frame, S = rig.fxState; if (!S) return false; const p = f.p || {}, lvl = K.lvlOf(f);
    const info = S.pose = { win: false, taunt: -1, gest: null, ready: false, meltdown: false };
    if (K.isWinner(m, f)) {                                                              // victory: smashes a table, sits on the remains, admires his fingers
      info.win = true; const k = S.winT = (S.winT || 0) + 1; P.rate = .6;
      if (k < 40) { const q = ease(k / 24); P.lR = P.rR = lerp(.4, 3.2, clamp(q, 0, 1)); P.lean = -.3 * clamp(q, 0, 1); }
      else if (k < 56) { const q = ease(clamp((k - 40) / 12, 0, 1)); P.lR = P.rR = lerp(3.2, .8, q); P.lean = lerp(-.3, .8, q); P.hip = -.35 * q; }
      else { P.hip = -.5; P.legA = 1.3; P.legB = 1.3; P.lean = -.05; P.lR = 1.9 + Math.sin(t * .1) * .1; P.lS = -.4; P.rR = .6; P.headX = .15 + Math.sin(t * .1) * .05; P.sway = Math.sin(t * .15) * .02; }                         // seated on the wreckage, tipping a can back
      info.sit = k >= 56; if (k === 42) S.winSmash = true; return true;
    } else S.winT = 0;
    if (f.tauntT > 0) {                                                                   // taunt: wipes fingers, sniffs them, shrugs "it's fine"
      const total = def.taunt ? def.taunt.frames : 130, q = 1 - f.tauntT / total; info.taunt = q; P.rate = .6; P.legA = .1; P.legB = -.1;
      if (q < .3) { const k = ease(q / .3); P.rR = lerp(.4, 2.0, k); P.rS = .2; P.headX = .2 * k; }
      else if (q < .6) { P.rR = 2.0; P.rS = .2; P.headX = .35; P.sway = Math.sin(t * .5) * .02; }
      else { const k = Math.abs(Math.sin((q - .6) * 12)); P.rR = 1.0; P.lR = 1.0 + k * .2; P.lS = P.rS = .7; P.headX = -.05; P.lean = -.06; }
      return true;
    }
    if (f.state === 'neutral' && f.ground && Math.hypot(f.vx, f.vz) < .012 && !(f.respawnT > 0)) {
      info.ready = f.meter >= 100 && !f.ultActive; info.meltdown = !!f.ultActive;
      const sh = lvl >= 3 ? 1 : lvl >= 2 ? .6 : lvl >= 1 ? .25 : 0;
      P.rate = .5; P.legA = .08; P.legB = -.08; P.lR = P.rR = .4; P.lS = P.rS = .15; P.lean = .04; P.sway = Math.sin(t * (lvl >= 3 ? 3.4 : 2.0)) * (.01 + sh * .03);
      if (info.ready || f.ultActive) { P.lR = P.rR = 1.1 + Math.sin(t * .2) * .08; P.lS = P.rS = .35; P.hip = -.05; }                                                                              // fists up, ready
      const g = p.gest, gt = p.gestT || 0;
      if (g && gt > 0 && !info.ready && !f.ultActive) {                                                                                                                                                 // idle gestures
        info.gest = g; const k = Math.sin(clamp(1 - gt / 120, 0, 1) * PI);
        if (g === 'fingers') { P.rR = lerp(.4, 1.9, k); P.headX = .3 * k; P.rS = .25; }
        else if (g === 'wipe') { P.rR = lerp(.4, 1.0, k); P.lR = lerp(.4, 1.0, k); P.rS = lerp(.1, .5, k); P.lS = lerp(.1, .5, k) + Math.sin(t * .6) * .1 * k; }
        else if (g === 'table') { P.headX = Math.sin(t * .08) * .3 * k; P.sway = Math.sin(t * .08) * .08 * k; }
        else { P.headX = .25 * k; P.rR = lerp(.4, 1.5, k); }
      }
      return true;
    }
    return false;
  });
  R.posePost.register(ID, (P, { f, m, rig }) => {
    const S = rig.fxState, t = m.frame, lvl = K.lvlOf(f); if (S && S.pose) { S.pose.win = false; S.pose.taunt = -1; }
    const sp = Math.hypot(f.vx, f.vz);
    if (f.state === 'neutral' && f.ground && sp > .012) {                                 // a heavy, stomping walk (moves at roster-average speed): wide stance, shoulders swaying
      P.legA *= 1.05; P.legB *= 1.05; P.lean += f.sprinting ? .2 : .08; P.sway += Math.sin(rig.phase) * .035; P.hip += Math.abs(Math.sin(rig.phase)) * .025;
      if (lvl >= 2) P.lS = P.rS = Math.max(P.lS || 0, .25 + .1 * lvl);
    }
    if (!f.ground && f.state === 'neutral' && f.vy > .02) { P.lR = P.rR = 1.9; P.legA = .6; P.legB = .2; }
  });

  /* ---------------------------------------------------------------- per-fighter extras */
  function lights(S, scene, k) {                                                          // white + red arena lighting; restored exactly when it ends
    if (!S.tint && k <= 0) return; if (!scene.background || !scene.background.clone) return;
    if (!S.tint) S.tint = { bg: scene.background.clone(), fog: scene.fog ? scene.fog.color.clone() : null };
    const T = S.tint, kk = clamp(k, 0, 1);
    scene.background.copy(T.bg).lerp(S.tintBg, kk * .55); if (scene.fog && T.fog) scene.fog.color.copy(T.fog).lerp(S.tintFog, kk * .45);
    S.hemi.intensity = .7 * kk; S.spot.intensity = 1.6 * kk;
    if (k <= 0) { scene.background.copy(T.bg); if (scene.fog && T.fog) scene.fog.color.copy(T.fog); S.hemi.intensity = 0; S.spot.intensity = 0; S.tint = null; }
  }

  R.charFx.register(ID, {
    init({ rig, def, scene }) {
      const bw = def.appearance.widthMul, S = { pose: {}, def: { t: -1 }, last: { x: 0, y: 0, z: 0, ang: 0 }, spawnT: 0, can: 0, flies: [], ang: 0 };
      const upper = rig.upper, headG = rig.headG, armL = rig.armL, armR = rig.armR;
      /* a dirty white T-shirt with stains, jeans, work boots, a brown-stained pair of hands */
      parts([['cyl', C.WHITE, bw * .5, .03, .31, 0, .28, 0], ['cyl', C.WHITE, bw * .5, .03, .31, 0, .88, 0], ['sph', C.STAIN, .09, .07, .02, -.14, .5, .31], ['sph', C.BROWN, .06, .05, .02, .18, .36, .31], ['sph', C.STAIN, .07, .05, .02, .05, .72, .31], ['sph', C.DIRTY, .16, .1, .02, 0, .2, .31]], upper);
      [rig.legL, rig.legR].forEach(l => parts([['cyl', C.JEANS, .17, .34, .17, 0, -.2, 0], ['box', C.BOOT, .15, .08, .24, 0, -.5, .06]], l));
      S.fing = [armL, armR].map(a => { const g = parts([['sph', C.BROWN, .075, .075, .075, 0, 0, 0], ['sph', C.STAIN, .05, .04, .05, .03, .04, .03], ['cyl', C.BROWN, .03, .16, .03, 0, -.08, .03]]); g.position.set(0, -.62, .02); a.add(g); return g; });   // the poopy fingers (they swell in the ultimate)
      S.gun = K.shotgun(.9); S.gun.position.set(0, -.6, .15); S.gun.rotation.x = -PI / 2; S.gun.visible = false; armR.add(S.gun);
      S.mouth = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: 0x3b1d1d })); S.mouth.position.set(0, .035, .226); S.mouth.scale.set(.06, .014, .014); headG.add(S.mouth);
      S.canMesh = parts([['cyl', C.CAN, .06, .17, .06, 0, 0, .7], ['cyl', C.CANG, .062, .12, .062, 0, 0, .7], ['cyl', C.FOAM, .064, .02, .064, 0, .09, .7]]); S.canMesh.visible = false; armL.add(S.canMesh);
      S.chair = K.furn('chair'); S.chair.scale.setScalar(.45); S.chair.position.set(0, -.2, .35); S.chair.visible = false; armR.add(S.chair);
      S.glow = new THREE.Mesh(SPH(), add(C.RED, 0)); S.glow.scale.set(.75, 1.15, .75); S.glow.position.y = .6; rig.group.add(S.glow);
      S.fistGlow = [armL, armR].map(a => { const g = new THREE.Mesh(SPH(), add(C.GLOW, 0)); g.scale.setScalar(.2); g.position.set(0, -.62, .02); g.visible = false; a.add(g); return g; });
      for (let i = 0; i < 4; i++) { const fl = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: C.FLY })); fl.scale.setScalar(.022); fl.visible = false; scene.add(fl); S.flies.push(fl); }
      S.hemi = new THREE.HemisphereLight(0xffffff, 0x5a1010, 0); scene.add(S.hemi); S.spot = new THREE.PointLight(0xff4a3a, 0, 26); S.spot.position.set(0, 7, 0); scene.add(S.spot);
      S.tintBg = new THREE.Color(0x2a1412); S.tintFog = new THREE.Color(0x5a2a22); S.bodyBase = rig.bodyMat.color.clone();
      S.deathTable = null;
      return S;
    },
    dispose({ rig, scene }) {
      const S = rig.fxState; if (!S) return;
      [S.hemi, S.spot].concat(S.flies).forEach(o => scene.remove(o)); if (S.deathTable) scene.remove(S.deathTable); K.clearTmp(scene);
      if (S.tint) { scene.background.copy(S.tint.bg); if (scene.fog && S.tint.fog) scene.fog.color.copy(S.tint.fog); S.tint = null; }
    },
    frame(ctx) {
      const { rig, state: S, def, f, m, fx, scene, x, y, z, ang, scl, cut, alive, evs } = ctx, t = m.frame, mine = !!cut && cut.owner === f.id, cfg = def.ultimate.cutscene, p = f.p || {}, lvl = K.lvlOf(f);
      const info = mine ? {} : (S.pose || {}), mv = f.state === 'attack' && f.act && f.act.move, mid = mv ? mv.id : '', meltdown = !!f.ultActive && !mine;
      for (const ev of evs) if (ev.id === f.id || ev.owner === f.id) {
        switch (ev.type) {
          case 'spawn': case 'respawn': S.def = { t: -1 }; S.spawnT = 90; rig.bodyMat.color.copy(S.bodyBase); if (S.deathTable) { scene.remove(S.deathTable); S.deathTable = null; } break;
          case 'eliminated': S.def = { t: 0 }; break;
          case 'ko': if (f.stocks > 0) S.def = { t: -1 }; break;
        }
      }
      if (alive && f.y > -2.5) { S.last.x = x; S.last.y = y; S.last.z = z; S.last.ang = ang; }
      K.tickTmp(ctx);
      /* ---- face: calm -> gritted -> roaring with Rage; roar in the smash / cutscene rage ---- */
      const ct = mine ? cut.t : -1, roar = mid === 'poopy_jab' || mid === 'poop_slam' || mid === 'shotgun_tantrum' || (mine && ct >= cfg.grinAt);
      if (roar) S.mouth.scale.set(.08, .06 + Math.abs(Math.sin(t * .6)) * .04, .02);
      else if (f.state === 'hitstun') S.mouth.scale.set(.04, .035, .016);
      else if (lvl >= 3) S.mouth.scale.set(.07, .03 + Math.abs(Math.sin(t * 1.1)) * .02, .018);
      else if (lvl >= 1) S.mouth.scale.set(.06, .016, .014);
      else S.mouth.scale.set(.06, .012, .014);
      /* ---- the red rage glow, and the glowing fists (ult ready / the meltdown / Poopy Finger Overload) ---- */
      const g = alive ? (lvl >= 3 ? .2 + Math.sin(t * .6) * .06 : lvl === 2 ? .07 : 0) + (meltdown ? .15 : 0) : 0; S.glow.material.opacity += (g - S.glow.material.opacity) * .2; S.glow.visible = S.glow.material.opacity > .01;
      const fg = alive && (info.ready || (meltdown && (p.ultPh || 0) >= 3) || (p.ultPh === 4)), fo = fg ? .55 + Math.sin(t * .4) * .15 : 0;
      S.fistGlow.forEach(o => { o.visible = fg; if (fg) { o.material.opacity = fo; o.material.color.setHex((p.ultPh || 0) >= 3 ? C.BROWN : C.GLOW); } });
      if (alive && info.ready && t % 9 === 0) fx.burst(x, y + .1, z, 2, { color: [C.WOOD, C.WOODL, C.DUST], speed: 1.2, up: 1.4, size: .08, life: .6, grav: 4, spread: .5 });          // fragments at his feet
      if (alive && lvl >= 3 && t % 10 === 0) fx.burst(x, y + 1.9 * scl, z, 1, { color: [C.RED, C.GLOW], speed: .8, up: 1, size: .06, life: .4, grav: 0, spread: .6 });
      /* ---- the can in his hand ---- */
      S.canMesh.visible = false;                                                                                     // no drinking (owner revision)
      /* ---- the shotgun (only while he winds up the tantrum) and the poopy fingers (they SWELL in the Poopocalypse) ---- */
      S.gun.visible = alive && mid === 'shotgun_tantrum' && f.act && f.act.t < (mv.windup || 16);
      const fk = mine ? 1 + 1.6 * clamp((ct - cfg.fingersAt + 10) / 14, 0, 1) : (p.ultOn ? 2.6 : (mid === 'poopy_jab' ? 1.35 : 1));
      S.fingK = (S.fingK || 1) + (fk - (S.fingK || 1)) * .2; S.fing.forEach(g => g.scale.setScalar(S.fingK));
      /* ---- spawn: walks in carrying a chair, sets it down ---- */
      S.chair.visible = alive && S.spawnT > 20; if (S.spawnT > 0 && alive) { S.spawnT--; if (S.spawnT === 20) { K.dust(ctx, x, y + .1, z, 6, { speed: 2 }); } }
      /* ---- flies buzzing round his hands, constant dirt (cartoon, cosmetic) ---- */
      S.flies.forEach((fl, i) => { fl.visible = alive; if (alive) { const a = t * (.22 + i * .07) + i * 1.7, r = .35 + (i % 2) * .15; fl.position.set(x + Math.cos(a) * r * 1.2 + Math.sin(ang) * .5, y + 1.0 * scl + Math.sin(a * 1.7) * .25 + (i % 2) * .3, z + Math.sin(a) * r + Math.cos(ang) * .5); } });
      /* ---- white + red lighting through the cutscene and the meltdown ---- */
      const lk = mine ? clamp((ct - cfg.lightsFrom) / 40, 0, 1) : (meltdown ? 1 : 0); S.lk = (S.lk || 0) + (lk - (S.lk || 0)) * .12; if (S.lk < .004) S.lk = 0;
      lights(S, scene, S.lk); if (S.lk > .1) S.spot.position.set(x, 8, z);
      /* ---- victory: a table smashed, he sits on the remains ---- */
      if (alive && info.win) { if (S.winSmash) { S.winSmash = false; K.shards(ctx, x + Math.sin(ang) * 1.6, y + .5, z + Math.cos(ang) * 1.6, 40, { speed: 8 }); } if (t % 5 === 0) fx.burst(x, y + 2.6, z, 2, { color: [C.BEER, C.FOAM, 0xffffff], speed: 2.5, up: 3, size: .09, life: .9, grav: 4 }); }
      /* ---- defeat: collapses onto a table, which breaks under him ---- */
      if (!alive && S.def.t >= 0) {
        const d = S.def; d.t++;
        if (d.t > 400) { S.def = { t: -1 }; rig.bodyMat.color.copy(S.bodyBase); rig.group.scale.setScalar(scl); rig.group.visible = true; if (S.deathTable) { scene.remove(S.deathTable); S.deathTable = null; } }
        else {
          const A_ = m.arena, r = Math.hypot(S.last.x, S.last.z), lim = A_.radius - 1.6, sc = r > lim ? lim / r : 1, gx = S.last.x * sc, gz = S.last.z * sc, q = ease(clamp(d.t / 22, 0, 1));
          if (!S.deathTable) { S.deathTable = K.furn('dining_table'); scene.add(S.deathTable); }
          const broke = d.t > 24, bk = clamp((d.t - 24) / 14, 0, 1);
          S.deathTable.visible = d.t < 380; S.deathTable.position.set(gx, 0, gz); S.deathTable.rotation.set(0, S.last.ang + PI / 2, broke ? ease(bk) * .5 : 0); S.deathTable.scale.set(1, broke ? 1 - ease(bk) * .55 : 1, 1);
          rig.group.visible = d.t < 380; rig.group.rotation.set(-q * 1.5, S.last.ang, 0); rig.group.position.set(gx, broke ? .1 : .55 * q, gz); rig.group.scale.setScalar(scl);
          rig.armL.rotation.set(2.4 * q, .3, 0); rig.armR.rotation.set(-1.8 * q, 0, -.4 * q); rig.legL.rotation.x = -.4 * q; rig.legR.rotation.x = .5 * q; rig.upper.rotation.set(0, 0, 0); rig.headG.rotation.set(.3 * q, 0, .3 * q);
          if (d.t === 24) { K.shards(ctx, gx, .6, gz, 40, { speed: 7 }); fx.ring('ground', gx, .06, gz, C.GLASS, .3, 2.4, .45, .5); }
        }
      }
    }
  });
})();
