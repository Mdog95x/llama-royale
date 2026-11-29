/* ==== characters/ice_llama/visuals.js — Ice Llama's body, poses and per-fighter effects (BROWSER) ====
   Plugs into the shared registries (nothing in the shared renderer mentions Ice Llama):
     attackPoses  ice1 reflex hammer / ice2 stethoscope whip / ice3 medical bag, iceinj (syringe lunge), icecap (capsule toss), icesurg (surgery table slam), icenoshow (cardboard sign),
                  icepager (page and vanish), icesecond (the stance of Second Opinion), ice_air
     animations   doctor_is_out (cutscene: clipboard, alarm, the line, plant the sign, vanish), ice_taunt (marker for the taunt sign)
     poseHooks    idle gestures (pager / clipboard / laugh / syringe prep), low- and high-Attendance idles, taunt (the sign "Couldn't Make It"), victory (clipboard, shrug, he disappears),
                  the giant-syringe fall, spawn, ult-ready
     charFx       ice-blue scrubs, white lab coat with ice-blue accents, stethoscope, gloves, surgical cap, props (hammer, bag, syringes, capsule showing the NEXT colour, pager, clipboard),
                  the vanish / reappear flashes, the translucent ghost, the hospital alarm light, the planted sign, defeat (collapses on a stretcher that rolls away)
   Everything here is COSMETIC: the pose and the ghost never change a hit shape.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.iceKit, C = K.C, ID = K.ID, PI = Math.PI, TAU = K.TAU, H = K.H;
  const { clamp, lerp, ease, out, part, parts, SPH, add } = K;
  const A = R.attackPoses;

  /* ---------------------------------------------------------------- attack poses */
  A.ice1 = function (P, ph, p) {                  // the reflex hammer: a quick tap-tap
    P.rate = 1; P.lR = .4; P.lS = .1; P.legA = .25; P.legB = -.25;
    if (ph === 'w') { P.rR = lerp(.5, 1.5, ease(p)); P.twist = .2 * p; P.headX = .05; }
    else if (ph === 'a') { P.rR = lerp(1.5, H, out(p)); P.twist = lerp(.2, -.3, out(p)); P.lean = .15; }
    else { P.rR = lerp(H, .4, ease(p)); P.twist = lerp(-.3, 0, p); P.lean = lerp(.15, 0, p); }
  };
  A.ice2 = function (P, ph, p) {                  // the stethoscope whip: a sideways lash with the off arm
    P.rate = 1; P.rR = .6; P.legA = .3; P.legB = -.3;
    if (ph === 'w') { P.lR = lerp(.5, 1.0, ease(p)); P.lS = lerp(.1, 1.2, ease(p)); P.twist = .5 * p; }
    else if (ph === 'a') { P.lR = H; P.lS = lerp(1.2, -.4, out(p)); P.twist = lerp(.5, -.6, out(p)); P.lean = .12; }
    else { P.lR = lerp(H, .4, ease(p)); P.lS = lerp(-.4, .1, p); P.twist = lerp(-.6, 0, p); }
  };
  A.ice3 = function (P, ph, p) {                  // the medical bag: an overhead swing with both hands
    P.rate = .9; P.lR = P.rR = 2.4; P.lS = .15; P.rS = -.15; P.legA = .35; P.legB = -.35;
    if (ph === 'w') { P.lR = P.rR = lerp(.8, 2.9, ease(p)); P.lean = -.25 * p; }
    else if (ph === 'a') { P.lR = P.rR = lerp(2.9, .8, out(p)); P.lean = lerp(-.25, .45, out(p)); P.hip = -.1; }
    else { P.lR = P.rR = lerp(.8, .3, ease(p)); P.lean = lerp(.45, 0, ease(p)); }
  };
  A.ice_air = function (P, ph, p) {               // an aerial swing of the bag
    P.rate = 1.1; P.lR = P.rR = 1.6; P.lS = .4; P.rS = -.4; P.lean = .15; P.legA = .5; P.legB = .1;
    if (ph === 'w') { P.lR = P.rR = lerp(.6, 2.6, p); } else if (ph === 'a') { P.lR = P.rR = lerp(2.6, .7, out(p)); P.lean = .35; } else { P.lR = P.rR = lerp(.7, .3, ease(p)); }
  };
  A.iceinj = function (P, ph, p, a) {             // Experimental Injection: a huge syringe pulled out, then a thrusting lunge
    const t = a.t, win = (a.move && a.move.windup) || 24; P.rate = .8; P.legA = .3; P.legB = -.3;
    if (t < win) { const q = ease(clamp(t / win, 0, 1)); P.rR = lerp(.5, 2.4, q); P.lR = lerp(.3, 1.2, q); P.lean = -.2 * q; P.twist = .3 * q; P.headX = -.05 * q; }
    else { const q = clamp((t - win) / 8, 0, 1); P.rR = lerp(2.4, H, out(q)); P.lR = .6; P.lean = lerp(-.2, .55, out(q)); P.twist = lerp(.3, -.2, out(q)); P.legA = lerp(.3, -.9, out(q)); P.hip = -.1 * q; }
  };
  A.icecap = function (P, ph, p, a) {             // Questionable Prescription: read the label, flick the capsule
    const t = a.t, win = (a.move && a.move.windup) || 12; P.rate = .9; P.legA = .2; P.legB = -.2;
    if (t < win) { const q = ease(clamp(t / win, 0, 1)); P.lR = lerp(.4, 1.5, q); P.rR = lerp(.5, 2.3, q); P.headX = .1 * q; P.lean = -.1 * q; }
    else { const q = clamp((t - win) / 6, 0, 1); P.rR = lerp(2.3, H, out(q)); P.lR = 1.0; P.lean = lerp(-.1, .3, out(q)); P.twist = lerp(.1, -.3, out(q)); }
  };
  A.icesurg = function (P, ph, p, a) {            // Emergency Surgery: the table is wheeled in, then slammed down
    const t = a.t, win = (a.move && a.move.windup) || 18; P.rate = .8; P.legA = .4; P.legB = -.4;
    if (t < win) { const q = ease(clamp(t / win, 0, 1)); P.lR = P.rR = lerp(.5, 2.8, q); P.lean = -.3 * q; P.headX = -.1 * q; }
    else { const q = clamp((t - win) / 8, 0, 1); P.lR = P.rR = lerp(2.8, .9, out(q)); P.lean = lerp(-.3, .5, out(q)); P.hip = -.15 * q; P.legA = lerp(.4, -.4, q); }
  };
  A.icenoshow = function (P, ph, p, a) {          // No-Show: a cardboard cutout is set down, he steps out of frame
    const t = a.t, win = (a.move && a.move.windup) || 6; P.rate = 1; P.legA = .2; P.legB = -.2;
    const q = clamp(t / (win + 8), 0, 1); P.lR = lerp(.4, 1.6, q); P.rR = lerp(.4, 1.6, q); P.lean = lerp(0, .25, q); P.sway = Math.sin(t * .8) * .04;
  };
  A.icepager = function (P, ph, p, a) {           // Called Into Work: raise the pager, read it, sigh
    const t = a.t, win = (a.move && a.move.windup) || 12; P.rate = .8; P.legA = .1; P.legB = -.1;
    const q = ease(clamp(t / Math.max(6, win - 2), 0, 1)); P.rR = lerp(.4, 1.9, q); P.headX = .22 * q; P.lean = .08 * q; P.sway = Math.sin(t * 1.6) * .03 * q;
  };
  A.icesecond = function (P, ph, p, a) {          // Second Opinion: palms up, a calm "let's get a second opinion" stance
    const t = a.t; P.rate = .7; P.lR = P.rR = lerp(.4, 1.5, ease(clamp(t / 5, 0, 1))); P.lS = .5; P.rS = -.5; P.legA = .3; P.legB = -.3; P.lean = -.08; P.headX = -.05; P.sway = Math.sin(t * .5) * .015;
  };

  /* ---------------------------------------------------------------- the cutscene (lines up with the pure timeline) */
  R.animations.register('doctor_is_out', (t, def) => {
    const c = def.ultimate.cutscene, P = { rate: .5, legA: .12, legB: -.12, rR: .3, rS: .1, lR: .3, lS: .1, hideHeld: false };
    if (t < c.clipAt) { P.lR = P.rR = .4; }
    else if (t < c.alarmAt) { const q = ease(clamp((t - c.clipAt) / 18, 0, 1)); P.lR = lerp(.3, 1.5, q); P.rR = lerp(.3, 1.2, q); P.headX = .3 * q; P.lean = .06 * q; }                       // reads the oversized clipboard
    else if (t < c.lineAt) { P.lR = 1.5; P.rR = 1.2; P.headX = .3; P.sway = Math.sin(t * .6) * .03; P.lean = .06; if (t > c.alarmAt + 6) P.headX = lerp(.3, -.1, clamp((t - c.alarmAt - 6) / 10, 0, 1)); }   // the alarm: his head comes up, unbothered
    else if (t < c.signAt) { const k = Math.abs(Math.sin((t - c.lineAt) * .12)); P.lR = P.rR = .9; P.lS = .8 + k * .2; P.rS = -(.8 + k * .2); P.headX = .1; P.lean = -.04; }                       // "Sorry, boys." (a big shrug)
    else if (t < c.vanishAt) { const q = ease(clamp((t - c.signAt) / 12, 0, 1)); P.lean = .5 * q * (1 - clamp((t - c.signAt - 24) / 14, 0, 1)); P.rR = lerp(.4, 1.5, q); P.lR = .5; P.hip = -.1 * q; }   // sets the sign down
    else { P.rR = 1.8 + Math.sin((t - c.vanishAt) * .5) * .4; P.lR = .4; P.headX = -.05; }                                                                                                   // a little wave
    return P;
  });

  /* ---------------------------------------------------------------- idle / taunt / victory / spawn / giant-syringe states */
  R.poseHooks.register(ID, (P, { rig, f, def, m }) => {
    const t = m.frame, S = rig.fxState; if (!S) return false; const p = f.p || {}, lvl = K.lvlOf(f);
    const info = S.pose = { win: false, taunt: -1, gest: null, ready: false, fall: false, hide: false };
    if (f.state === 'ult' && p.ultOn !== undefined && !p.ghost) {                                                           // the giant syringe: held overhead on the fall, then the slam
      info.fall = true; P.rate = .4; P.lR = P.rR = 2.9; P.lS = .1; P.rS = -.1; P.lean = -.1; P.legA = .3; P.legB = -.3; return true;
    }
    if (K.isWinner(m, f)) {                                                                                                 // victory: examines a clipboard, shrugs, then isn't there
      info.win = true; const k = S.winT = (S.winT || 0) + 1; P.rate = .5;
      if (k < 60) { P.lR = 1.5; P.rR = 1.2; P.headX = .3; P.lean = .05; P.sway = Math.sin(t * .2) * .02; }
      else if (k < 104) { const q = Math.abs(Math.sin((k - 60) * .18)); P.lR = P.rR = .9; P.lS = .8 + q * .2; P.rS = -(.8 + q * .2); P.headX = .1; }
      else { info.hide = true; }
      return true;
    } else S.winT = 0;
    if (f.tauntT > 0) {                                                                                                      // taunt: holds up a sign reading "Couldn't Make It"
      const total = def.taunt ? def.taunt.frames : 130, q = 1 - f.tauntT / total; info.taunt = q; P.rate = .5;
      const k = ease(clamp(q / .2, 0, 1)); P.rR = lerp(.4, 2.9, k); P.lR = .5; P.headX = -.06 * k; P.sway = Math.sin(t * .35) * .02 * k; P.lean = -.04 * k;
      return true;
    }
    if (f.state === 'neutral' && f.ground && Math.hypot(f.vx, f.vz) < .012 && !(f.respawnT > 0)) {
      info.ready = f.meter >= 100 && !f.ultActive;
      P.rate = .5; P.legA = .08; P.legB = -.08; P.lR = P.rR = .4; P.lS = P.rS = .12; P.lean = .02; P.sway = Math.sin(t * 1.4) * .015;
      if (lvl === 0) { P.lean = .1; P.headX = .12; P.rate = .35; P.lR = P.rR = .25; P.sway = Math.sin(t * .6) * .02; }        // "Missing Again": tired, drooping
      else if (lvl >= 3) { P.lean = -.06; P.headX = -.06; P.lR = P.rR = .55; P.sway = Math.sin(t * 2) * .01; }            // "Rare Appearance": upright, pleased with himself
      if (info.ready) { P.rR = 1.9 + Math.sin(t * .3) * .1; P.headX = .05; }                                                // glances at an alarming pager
      const g = p.gest, gt = p.gestT || 0;
      if (g && gt > 0 && !info.ready) {
        info.gest = g; const k = Math.sin(clamp(1 - gt / 120, 0, 1) * PI);
        if (g === 'pager') { P.rR = lerp(.4, 1.9, k); P.headX = .22 * k; }
        else if (g === 'clipboard') { P.lR = lerp(.4, 1.5, k); P.rR = lerp(.4, 1.2, k); P.headX = .3 * k; }
        else if (g === 'laugh') { P.headX = -.25 * k; P.lean = -.1 * k; P.lR = P.rR = lerp(.4, .9, k); P.sway = Math.sin(t * 1.8) * .05 * k; }
        else { P.rR = lerp(.4, 1.6, k); P.lR = lerp(.4, 1.0, k); P.headX = .15 * k; }                                      // prep: flicking a syringe
      }
      return true;
    }
    return false;
  });
  R.posePost.register(ID, (P, { f, m, rig }) => {
    const S = rig.fxState; if (!S) return;
    if (S.pose) { S.pose.win = false; S.pose.taunt = -1; }
    const sp = Math.hypot(f.vx, f.vz);
    if (f.state === 'neutral' && f.ground && sp > .012) {                                                                    // hurried walk; sprinting he holds his coat shut
      P.lean += f.sprinting ? .16 : .05;
      if (f.sprinting) { P.lR = 1.0; P.lS = -.5; P.rR = .5; P.rS = -.1; }
    }
    if (!f.ground && f.state === 'neutral') { P.lR = P.rR = 1.0; P.lS = .45; P.rS = -.45; P.legA = .45; P.legB = .1; }
  });

  /* ---------------------------------------------------------------- per-fighter extras */
  function lights(S, scene, k) {                                                          // a cold, alarmed tint through the cutscene and the hospital; restored exactly when it ends
    if (!S.tint && k <= 0) return; if (!scene.background || !scene.background.clone) return;
    if (!S.tint) S.tint = { bg: scene.background.clone(), fog: scene.fog ? scene.fog.color.clone() : null };
    const T = S.tint, kk = clamp(k, 0, 1);
    scene.background.copy(T.bg).lerp(S.tintBg, kk * .5); if (scene.fog && T.fog) scene.fog.color.copy(T.fog).lerp(S.tintFog, kk * .4);
    S.hemi.intensity = .6 * kk;
    if (k <= 0) { scene.background.copy(T.bg); if (scene.fog && T.fog) scene.fog.color.copy(T.fog); S.hemi.intensity = 0; S.spot.intensity = 0; S.tint = null; }
  }
  function setGhost(S, rig, on) {                                                         // translucent: private material clones, restored exactly afterwards
    try {
      if (on === !!S.ghostOn || !rig.group || typeof rig.group.traverse !== 'function') return; S.ghostOn = on;
      if (on) { S.gm = []; rig.group.traverse(o => { if (o.isMesh && o.material && !o.userData.iceKeep) { const mt = o.material.clone ? o.material.clone() : null; if (!mt) return; mt.transparent = true; mt.opacity = .42; mt.depthWrite = false; S.gm.push([o, o.material, mt]); o.material = mt; } }); }
      else { (S.gm || []).forEach(a => { a[0].material = a[1]; if (a[2].dispose) a[2].dispose(); }); S.gm = null; }
    } catch (e) { S.ghostOn = false; }
  }

  R.charFx.register(ID, {
    init({ rig, def, scene }) {
      const bw = def.appearance.widthMul, S = { pose: {}, def: { t: -1 }, last: { x: 0, y: 0, z: 0, ang: 0 }, spawnT: 0, ang: 0, hideT: 0, ghostOn: false, signAt: null };
      const headG = rig.headG, armL = rig.armL, armR = rig.armR;
      /* ice-blue scrubs, a white lab coat with ice-blue lapels and pocket, a stethoscope and a name badge */
      parts([['cyl', C.SCRUB, bw * .5, .5, .31, 0, .58, 0], ['cyl', C.ICE2, bw * .5, .03, .31, 0, .88, 0], ['box', C.COAT, .09, .62, .5, .3, .52, 0], ['box', C.COAT, .09, .62, .5, -.3, .52, 0], ['box', C.COAT, .64, .66, .06, 0, .5, -.3],
        ['box', C.COAT, .16, .42, .05, .16, .08, -.29], ['box', C.COAT, .16, .42, .05, -.16, .08, -.29], ['box', C.ICE, .05, .6, .03, .2, .55, .3, 0, 0, -.2], ['box', C.ICE, .05, .6, .03, -.2, .55, .3, 0, 0, .2],
        ['box', C.ICE, .16, .12, .02, -.2, .35, .32], ['box', C.WHITE, .09, .06, .02, .17, .62, .32], ['tor', C.STETH, .24, .24, .24, 0, .92, .04, PI / 2, 0, 0], ['sph', C.STEEL, .06, .06, .03, .0, .62, .33]], rig.upper);
      S.tails = [rig.upper.children[rig.upper.children.length - 8], rig.upper.children[rig.upper.children.length - 7]];
      [rig.legL, rig.legR].forEach(l => parts([['cyl', C.SCRUB, .17, .34, .17, 0, -.2, 0], ['box', C.WHITE, .15, .08, .24, 0, -.5, .06]], l));
      [armL, armR].forEach(a => parts([['cyl', C.COAT, .11, .22, .11, 0, -.12, 0], ['sph', C.GLOVE, .075, .07, .075, 0, -.4, .02]], a));
      S.cap = parts([['cyl', C.SCRUB, .2, .05, .2, 0, .2, 0], ['sph', C.SCRUB, .2, .1, .2, 0, .23, -.02]]); headG.add(S.cap);                      // a surgical cap
      S.mouth = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: 0x3b1d1d })); S.mouth.position.set(0, .035, .226); S.mouth.scale.set(.07, .016, .014); headG.add(S.mouth);
      /* props */
      S.hammer = parts([['cyl', C.STEEL, .02, .22, .02, 0, 0, 0], ['sph', C.RED, .07, .05, .05, 0, .14, 0]]); S.hammer.position.set(0, -.5, .1); S.hammer.visible = false; armR.add(S.hammer);
      S.bag = parts([['box', C.DARK, .28, .2, .12, 0, 0, 0], ['box', C.RED, .1, .1, .02, 0, 0, .07], ['box', C.WHITE, .03, .1, .02, 0, 0, .08]]); S.bag.position.set(0, -.5, .2); S.bag.visible = false; armR.add(S.bag);
      S.syr = K.syringe(.7); S.syr.position.set(0, -.5, .2); S.syr.rotation.x = H; S.syr.visible = false; armR.add(S.syr);
      S.cap1 = K.capsule(C.RED, .7); S.cap1.position.set(0, -.5, .08); S.cap1.visible = false; armL.add(S.cap1);
      S.pager = parts([['box', C.DARK, .12, .08, .03, 0, 0, 0], ['box', C.GREEN, .08, .04, .005, 0, .01, .02]]); S.pager.position.set(0, -.5, .1); S.pager.visible = false; armR.add(S.pager);
      S.clip = parts([['box', C.CARD2, .3, .4, .02, 0, 0, 0], ['box', C.PAPER, .26, .34, .01, 0, 0, .012], ['box', C.STEEL, .1, .04, .02, 0, .2, .01]]); S.clip.position.set(0, -.45, .22); S.clip.rotation.x = -.4; S.clip.visible = false; armL.add(S.clip);
      S.signB = new THREE.Group(); S.signB.add(part(['cyl', C.CARD2, .02, .6, .02, 0, -.2, 0])); S.signB.add(part(['box', C.PAPER, .8, .3, .03, 0, .15, 0]));
      { const tx = K.signTex("Couldn't Make It"); if (tx) { const q = new THREE.Mesh(K.BOX(), new THREE.MeshBasicMaterial({ map: tx })); q.scale.set(.78, .26, .01); q.position.set(0, .15, .03); S.signB.add(q); } }
      S.signB.position.set(0, -.3, .15); S.signB.visible = false; armR.add(S.signB);
      S.giant = K.syringe(2.4); S.giant.position.set(0, .0, .1); S.giant.visible = false; armR.add(S.giant);
      S.glow = new THREE.Mesh(SPH(), add(C.ICE, 0)); S.glow.scale.set(.8, 1.2, .8); S.glow.position.y = .6; rig.group.add(S.glow);
      /* world props: the planted sign, the stretcher, the alarm beacons, the lights */
      S.sign = new THREE.Group(); S.sign.add(part(['cyl', C.CARD2, .04, 1.1, .04, 0, .55, 0])); S.sign.add(part(['box', C.PAPER, 1.9, .7, .06, 0, 1.4, 0]));
      { const tx = K.signTex('THE DOCTOR IS OUT'); if (tx) { const q = new THREE.Mesh(K.BOX(), new THREE.MeshBasicMaterial({ map: tx })); q.scale.set(1.84, .64, .01); q.position.set(0, 1.4, .04); S.sign.add(q); } }
      S.sign.visible = false; scene.add(S.sign);
      S.stretch = K.stretcher(); S.stretch.visible = false; scene.add(S.stretch);
      S.bea = [K.beacon(), K.beacon()]; S.bea.forEach(b => { b.visible = false; scene.add(b); });
      S.hemi = new THREE.HemisphereLight(0xffffff, 0x2a6fa0, 0); scene.add(S.hemi); S.spot = new THREE.PointLight(0xff3b4a, 0, 30); S.spot.position.set(0, 7, 0); scene.add(S.spot);
      S.tintBg = new THREE.Color(0x0a1d2e); S.tintFog = new THREE.Color(0x1a4a6a); S.bodyBase = rig.bodyMat.color.clone();
      return S;
    },
    dispose({ rig, scene }) {
      const S = rig.fxState; if (!S) return; setGhost(S, rig, false);
      [S.hemi, S.spot, S.sign, S.stretch].concat(S.bea || []).forEach(o => o && scene.remove(o));
      if (S.tint) { scene.background.copy(S.tint.bg); if (scene.fog && S.tint.fog) scene.fog.color.copy(S.tint.fog); S.tint = null; }
    },
    frame(ctx) {
      const { rig, state: S, def, f, m, fx, scene, x, y, z, ang, scl, cut, alive, evs } = ctx, t = m.frame, mine = !!cut && cut.owner === f.id, cfg = def.ultimate.cutscene, p = f.p || {}, lvl = K.lvlOf(f);
      const info = mine ? {} : (S.pose || {}), mv = f.state === 'attack' && f.act && f.act.move, mid = mv ? mv.id : '';
      for (const ev of evs) if (ev.id === f.id || ev.owner === f.id) {
        switch (ev.type) {
          case 'ice_vanish': S.hideT = 11; fx.burst(x, y + 1, z, 10, { color: [C.ICE, C.ICE2, C.WHITE], speed: 2.4, size: .12, life: .4, grav: 0 }); break;
          case 'tp_out': S.hideT = 4; break;
          case 'tp_in': S.flashT = 12; fx.burst(x, y + 1, z, 12, { color: [C.ICE, C.ICE2, C.WHITE], speed: 3, up: 1.5, size: .14, life: .45, grav: 1 }); break;
          case 'inj_pull': S.syrT = (ev.frames || 24) + 16; break;
          case 'cap_pull': S.capT = (ev.frames || 12) + 8; break;
          case 'pager_buzz': S.pagerT = (ev.frames || 12) + 6; break;
          case 'surg_pull': S.bagT = 0; break;
          case 'clip_pull': S.clipT = 90; break;
          case 'doc_sign': S.signAt = { x: ev.sx, y: ev.sy, z: ev.sz }; break;
          case 'ult_restore': S.signAt = null; break;
          case 'spawn': case 'respawn': S.def = { t: -1 }; S.spawnT = 40; S.hideT = 0; S.winT = 0; rig.bodyMat.color.copy(S.bodyBase); S.stretch.visible = false; fx.burst(x, y + 1, z, 22, { color: [C.ICE, C.ICE2, C.WHITE], speed: 4, up: 3, size: .18, life: .6, grav: 2 }); break;
          case 'eliminated': S.def = { t: 0 }; break;
          case 'ko': if (f.stocks > 0) S.def = { t: -1 }; break;
        }
      }
      if (alive && f.y > -2.5) { S.last.x = x; S.last.y = y; S.last.z = z; S.last.ang = ang; }
      for (const k of ['syrT', 'capT', 'pagerT', 'clipT', 'hideT', 'flashT', 'spawnT']) if (S[k] > 0) S[k]--;
      /* ---- ghost (the ultimate's full-control phase): translucent, hospital alarm ---- */
      const ghost = alive && !!p.ghost; setGhost(S, rig, ghost);
      /* ---- attack props ---- */
      S.hammer.visible = alive && mid === 'reflex_hammer'; S.bag.visible = alive && (mid === 'medical_bag' || mid === 'ice_air' || mid === 'emergency_surgery' && false);
      S.syr.visible = alive && (S.syrT > 0 || mid === 'experimental_injection' || info.gest === 'prep');
      S.giant.visible = alive && !!info.fall;
      S.cap1.visible = alive && lvl >= 0 && (S.capT > 0 || mid === 'questionable_prescription' || (p.nextCap && f.state === 'neutral' && f.ground));            // the NEXT colour is always visible in his off hand
      if (S.cap1.visible && p.nextCap && S.cap1.userData.col !== p.nextCap) { S.cap1.userData.col = p.nextCap; S.cap1.children.slice(0, 2).forEach(c => { if (c.material) c.material = K.std(K.CAP[p.nextCap] || C.RED); }); }
      S.pager.visible = alive && (S.pagerT > 0 || info.gest === 'pager' || info.ready);
      S.clip.visible = alive && (S.clipT > 0 || info.gest === 'clipboard' || (info.win && (S.winT || 0) < 104) || (mine && ct0(cut, cfg) >= cfg.clipAt && ct0(cut, cfg) < cfg.signAt));
      S.signB.visible = alive && info.taunt >= 0;
      /* ---- the rig: vanish / reappear / the victory exit ---- */
      const hide = !alive ? false : (S.hideT > 0 || !!info.hide || (mine && ct0(cut, cfg) >= cfg.vanishAt));
      if (alive) { rig.group.visible = !hide; S.wasHid = hide; } else if (S.wasHid) { rig.group.visible = true; S.wasHid = false; }
      if (info.hide && !S.exitDone) { S.exitDone = true; fx.burst(x, y + 1, z, 26, { color: [C.ICE, C.ICE2, C.WHITE], speed: 4, up: 2, size: .18, life: .6, grav: 1 }); }
      if (!info.hide && !info.win) S.exitDone = false;
      /* the big cutscene vanish */
      if (mine && ct0(cut, cfg) === cfg.vanishAt && !S.bigDone) { S.bigDone = true; fx.burst(x, y + 1, z, 50, { color: [C.ICE, C.ICE2, C.WHITE, C.DEEP], speed: 6, up: 3, size: .24, life: .9, grav: 1.5, spread: 1.2 }); }
      if (!mine) S.bigDone = false;
      /* ---- face ---- */
      if (f.state === 'hitstun') S.mouth.scale.set(.04, .035, .016); else if (info.gest === 'laugh' || (p.celT || 0) > 0 && lvl >= 2) S.mouth.scale.set(.1, .04, .02); else S.mouth.scale.set(.07, .016, .014);
      /* ---- aura by Attendance; flashes ---- */
      const g = alive ? (ghost ? .2 + Math.sin(t * .5) * .07 : lvl >= 3 ? .2 + Math.sin(t * .5) * .06 : lvl === 2 ? .08 : 0) + (S.flashT > 0 ? S.flashT * .03 : 0) : 0;
      S.glow.material.opacity += (g - S.glow.material.opacity) * .25; S.glow.visible = S.glow.material.opacity > .01;
      if (f.sprinting && alive && f.ground && S.tails && S.tails[0]) { const sw = Math.sin(t * .5) * .25 + .35; S.tails[0].rotation.x = sw; S.tails[1].rotation.x = sw; } else if (S.tails && S.tails[0]) { S.tails[0].rotation.x *= .8; S.tails[1].rotation.x *= .8; }
      if (info.ready && t % 14 === 0) fx.burst(x, y + 2.0 * scl, z, 2, { color: [C.ALARM, C.ICE2], speed: 1, up: 1.2, size: .1, life: .5, grav: -.5 });
      if (ghost && t % 4 === 0) fx.puff(x, y + .6 * scl, z, C.ICE2, .3, .4, 0);
      /* ---- the planted sign ---- */
      S.sign.visible = !!S.signAt && (mine ? ct0(cut, cfg) >= cfg.signAt : true);
      if (S.signAt) { S.sign.position.set(S.signAt.x, S.signAt.y, S.signAt.z); S.sign.rotation.y = S.last.ang; }
      /* ---- the alarm light and tint through the cutscene and the hospital ---- */
      const alarm = (mine && ct0(cut, cfg) >= cfg.alarmAt) || !!p.ultOn && !!p.ghost, lk = mine ? clamp((ct0(cut, cfg) - cfg.lightsFrom) / 40, 0, 1) : (alarm ? 1 : 0);
      S.lk = (S.lk || 0) + (lk - (S.lk || 0)) * .12; if (S.lk < .004) S.lk = 0; lights(S, scene, S.lk);
      if (alarm && S.spot) { S.spot.position.set(x, 8, z); S.spot.intensity = 1.3 * (.5 + .5 * Math.sin(t * .4)); S.spot.color.setHex(Math.sin(t * .4) > 0 ? 0xff3b4a : 0x7fd8ff); }
      S.bea.forEach((b, i) => { b.visible = alarm; if (alarm) { const a = t * .2 + i * PI, r = 7; b.position.set(x + Math.cos(i * PI) * r, 0, z + Math.sin(i * PI) * r * .2); b.rotation.y = a; b.children.forEach(c => { if (c.material && c.material.opacity != null && c.material.blending === THREE.AdditiveBlending) c.material.opacity = .35 + .3 * Math.sin(t * .4 + i * PI); }); } });
      if (!alarm && S.spot && S.lk === 0) S.spot.intensity = 0;
      /* ---- spawn: a quick rise in an ice burst ---- */
      if (S.spawnT > 0 && alive) rig.group.scale.setScalar(scl * (1 - S.spawnT / 40 * .25));
      /* ---- defeat: collapses on a stretcher that rolls away ---- */
      if (!alive && S.def.t >= 0) {
        const d = S.def; d.t++;
        if (d.t > 260) { S.def = { t: -1 }; rig.bodyMat.color.copy(S.bodyBase); rig.group.scale.setScalar(scl); rig.group.visible = true; S.stretch.visible = false; }
        else {
          const A_ = m.arena, r = Math.hypot(S.last.x, S.last.z), lim = A_.radius - 1.8, sc = r > lim ? lim / r : 1, gx = S.last.x * sc, gz = S.last.z * sc, q = ease(clamp(d.t / 24, 0, 1));
          const roll = Math.max(0, d.t - 60) * .05, ux = Math.sin(S.last.ang), uz = Math.cos(S.last.ang), sx = gx - ux * .9 - ux * roll * 1.2, sz = gz - uz * .9 - uz * roll * 1.2;
          S.stretch.visible = d.t < 250; S.stretch.position.set(sx, 0, sz); S.stretch.rotation.y = S.last.ang + PI / 2;
          rig.group.visible = d.t < 250; rig.group.rotation.set(-q * 1.5, S.last.ang, 0); rig.group.position.set(lerp(gx, sx + ux * .4, q), lerp(0, 1.15, q), lerp(gz, sz + uz * .4, q)); rig.group.scale.setScalar(scl);
          rig.armL.rotation.set(1.6 * q, .3, 0); rig.armR.rotation.set(-1.2 * q, 0, -.4 * q); rig.legL.rotation.x = -.2 * q; rig.legR.rotation.x = .2 * q; rig.upper.rotation.set(0, 0, 0); rig.headG.rotation.set(.2 * q, 0, .2 * q);
          if (d.t === 24) fx.burst(gx, .6, gz, 14, { color: [C.ICE, C.ICE2, C.WHITE], speed: 3, up: 2, size: .14, life: .6, grav: 4 });
        }
      }
    }
  });
  function ct0(cut, cfg) { return cut ? cut.t : -1; }
})();
