/* ==== characters/aqua_llama/visuals.js — Aqua Llama's body, poses and per-fighter effects (BROWSER) ====
   Plugs into the shared registries (nothing in the shared renderer mentions Aqua Llama):
     attackPoses  aq1 punch / aq2 spin kick / aq3 backflip kick / aq4 heel strike, aq_air, aqdyn (pull, light, lob), aqtire, aqbeer (swig, retch, stumble), aqsmoke, aqsend (dynamite under his feet), aqtb (tire up)
     animations   highway_to_hell (cutscene: pull dynamite, light it, smile, throw it behind, the car appears, backflip into the seat, rev)
     poseHooks    idle gestures (puff, shrug, check a tire, stretch), taunt, victory (backflips onto a tire stack), spawn (a miniature stunt vehicle), seated in the car, ult-ready
     charFx       mechanic's shirt + AQUA TIRE badge, dark pants, boots, grease stains, the stunt car, flips (front on jump, back on double jump, side / spin / tuck tricks), trails by Adrenaline level, defeat (falls back into tires)
   Everything here is COSMETIC. Flips rotate the MODEL only (the pose `tumble` channel): the simulation's hit shapes never rotate.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.aquaKit, C = K.C, ID = K.ID, PI = Math.PI, TAU = K.TAU, H = K.H;
  const { clamp, lerp, ease, out, part, parts, SPH, add } = K;
  const A = R.attackPoses;

  /* ---------------------------------------------------------------- attack poses */
  A.aq1 = function (P, ph, p) {                   // a quick punch
    P.rate = 1; P.lR = .5; P.lS = .1; P.legA = .3; P.legB = -.3;
    if (ph === 'w') { P.rR = lerp(.5, 1.2, ease(p)); P.twist = .25 * p; }
    else if (ph === 'a') { P.rR = H; P.twist = lerp(.25, -.4, out(p)); P.lean = .2; }
    else { P.rR = lerp(H, .3, ease(p)); P.twist = lerp(-.4, 0, p); P.lean = lerp(.2, 0, p); }
  };
  A.aq2 = function (P, ph, p, a) {                // a spinning kick: the whole body turns
    P.rate = 1; P.lR = .9; P.rR = .9; P.lS = .5; P.rS = -.5; P.spin = 0;
    if (ph === 'w') { P.twist = lerp(0, .5, ease(p)); P.legA = .2; P.legB = -.4 * p; }
    else if (ph === 'a') { P.spin = lerp(0, TAU * .9, out(p)); P.legA = -1.5; P.legB = .2; P.lean = .15; }
    else { P.spin = lerp(TAU * .9, TAU, ease(p)); P.legA = lerp(-1.2, 0, p); P.lean = lerp(.1, 0, p); }
  };
  A.aq3 = function (P, ph, p) {                   // a backflip kick: flips backwards, a foot leads up
    P.rate = 1; P.lR = P.rR = 1.2; P.lS = .4; P.rS = -.4;
    if (ph === 'w') { P.lean = -.25 * p; P.legA = .5; P.legB = -.5; }
    else if (ph === 'a') { P.tumble = lerp(0, -PI * 1.2, out(p)); P.legA = -1.7; P.legB = .4; }
    else { P.tumble = lerp(-PI * 1.2, -TAU, ease(p)); P.legA = lerp(-1.0, 0, p); P.legB = lerp(.4, 0, p); }
  };
  A.aq4 = function (P, ph, p) {                   // the heel strike: leaps and brings a heel down in a big arc
    P.rate = .85; P.lR = P.rR = 1.8; P.lS = .3; P.rS = -.3;
    if (ph === 'w') { P.lean = -.3 * ease(p); P.legA = lerp(0, -1.4, ease(p)); P.legB = .3; P.hip = -.1; }
    else if (ph === 'a') { P.legA = lerp(-1.4, 1.5, out(p)); P.legB = -.3; P.lean = lerp(-.3, .55, out(p)); P.hip = -.2; }
    else { P.legA = lerp(1.5, 0, ease(p)); P.lean = lerp(.55, 0, ease(p)); P.lR = P.rR = lerp(1.8, .3, ease(p)); }
  };
  A.aq_air = function (P, ph, p) {                // an aerial kick: both legs tuck, one extends
    P.rate = 1.1; P.lR = P.rR = 1.0; P.lS = .5; P.rS = -.5; P.lean = .2;
    if (ph === 'w') { P.legA = lerp(.6, 1.2, p); P.legB = .6; }
    else if (ph === 'a') { P.legA = -1.6; P.legB = .5; P.lean = .35; }
    else { P.legA = lerp(-1.2, .3, ease(p)); P.legB = .4; }
  };
  A.aqdyn = function (P, ph, p, a) {              // Dynamite Delivery: pull a stick from the back pocket, light, wind up, lob
    const t = a.t, win = (a.move && a.move.windup) || 26; P.rate = .8; P.legA = .3; P.legB = -.3;
    if (t < 8) { P.rR = lerp(.3, -.5, t / 8); P.lean = .1 * t / 8; P.rS = -.3; }
    else if (t < win - 6) { const q = ease(clamp((t - 8) / (win - 14), 0, 1)); P.rR = lerp(.9, 2.6, q); P.lR = lerp(.4, 1.0, q); P.lean = -.2 * q; P.headX = -.1 * q; P.sway = Math.sin(t * 1.4) * .02; }
    else { P.rR = lerp(2.6, H, out(clamp((t - win + 6) / 6, 0, 1))); P.lean = lerp(-.2, .4, clamp((t - win + 6) / 6, 0, 1)); P.twist = -.3; }
  };
  A.aqtire = function (P, ph, p, a) {             // Tire Shop Special: a big tire brought up, then rolled / thrown
    const t = a.t, win = (a.move && a.move.windup) || 12; P.rate = .9; P.legA = .35; P.legB = -.35;
    if (t < win) { const q = ease(t / win); P.lR = P.rR = lerp(.5, 1.5, q); P.lS = .35; P.rS = -.35; P.lean = -.15 * q; }
    else { const q = clamp((t - win) / 8, 0, 1); P.lR = P.rR = lerp(1.5, 1.0, out(q)); P.lean = lerp(-.15, .5, out(q)); P.hip = -.15 * q; }
  };
  A.aqbeer = function (P, ph, p, a) {             // Light Weight: swig(s), a green face and a retch, then a backward stumble
    const t = a.t, win = (a.move && a.move.windup) || 34; P.rate = .7; P.legA = .1; P.legB = -.1;
    if (t < 16) { const k = Math.sin(clamp(t / 16, 0, 1) * PI); P.lR = lerp(.4, 2.5, clamp(t / 6, 0, 1)); P.headX = -.5 * k; P.lean = -.2 * k; }
    else if (t < win - 4) { const k = clamp((t - 16) / 10, 0, 1); P.lR = lerp(2.5, 1.0, k); P.headX = .5 * k + Math.sin(t * 1.2) * .08; P.lean = .4 * k; P.hip = -.12 * k; P.sway = Math.sin(t * 1.1) * .08; }                    // doubled over
    else { const k = clamp((t - win + 4) / 10, 0, 1); P.lR = P.rR = lerp(1.0, 2.0, k); P.lean = lerp(.4, -.5, ease(k)); P.legA = lerp(0, -.8, k); P.legB = lerp(0, .6, k); P.headX = lerp(.5, -.2, k); P.sway = Math.sin(t * .9) * .1; }  // the stumble
  };
  A.aqsmoke = function (P, ph, p, a) {            // Smoke Break: a long relaxed puff, then a little hop back
    const t = a.t, win = (a.move && a.move.windup) || 22; P.rate = .6; P.legA = .1; P.legB = -.1;
    if (t < win) { const q = ease(clamp(t / 10, 0, 1)); P.rR = lerp(.4, 2.2, q); P.headX = -.25 * q; P.lean = -.1 * q; }
    else { const q = clamp((t - win) / 8, 0, 1); P.rR = lerp(2.2, 1.2, q); P.rS = .3; P.headX = lerp(-.25, .1, q); P.lean = lerp(-.1, -.3, q); P.legA = .5; P.legB = -.3; }
  };
  A.aqsend = function (P, ph, p, a) {             // Full Send: dynamite tossed down, he rides the blast with spins and flips
    const t = a.t; P.rate = 1.2; P.lR = P.rR = 2.3; P.lS = .5; P.rS = -.5; P.legA = -.5; P.legB = .5;
    if (t < 5) { P.lean = -.2; P.rR = lerp(.5, 1.0, t / 5); P.lR = .4; }
    else { P.tumble = (t - 5) * -.22; P.spin = (t - 5) * .1; P.lean = .1; }
  };
  A.aqtb = function (P, ph, p, a) {               // Tire Bounce: a big tire held up in front; the fizzle bounces it on the ground
    const t = a.t, win = (a.move && a.move.windup) || 18; P.rate = .8; P.legA = .35; P.legB = -.35; P.lR = P.rR = 1.4; P.lS = .45; P.rS = -.45; P.hip = -.08;
    if (t >= win) { const q = clamp((t - win) / 12, 0, 1), b = Math.abs(Math.sin(q * PI * 2)); P.lR = P.rR = lerp(1.4, .5, q) + b * .4; P.lean = .3 * q; P.headX = .2 * q; }
  };

  /* ---------------------------------------------------------------- the cutscene (lines up with the pure timeline) */
  R.animations.register('highway_to_hell', (t, def) => {
    const c = def.ultimate.cutscene, P = { rate: .5, legA: .12, legB: -.12, rR: .3, rS: .1, lR: .3, lS: .1, hideHeld: false };
    if (t < c.pullAt) { P.lR = P.rR = .4; P.headX = .05; }
    else if (t < c.lightAt) { const q = ease(clamp((t - c.pullAt) / 14, 0, 1)); P.rR = lerp(.3, 1.6, q); P.lR = lerp(.3, 1.2, q); P.rS = P.lS = .3 * q; P.headX = .2 * q; }                                // pull a stick of dynamite
    else if (t < c.smileAt) { const q = ease(clamp((t - c.lightAt) / 8, 0, 1)); P.rR = 1.6; P.lR = lerp(1.2, 1.7, q); P.headX = .15; P.sway = Math.sin(t * .7) * .01; }                               // light it
    else if (t < c.throwAt) { P.rR = 1.5; P.lR = .6; P.headX = -.1; P.lean = -.06; P.sway = Math.sin(t * .1) * .015; }                                                                       // a big relaxed smile
    else if (t < c.boomAt) { const q = ease(clamp((t - c.throwAt) / 8, 0, 1)); P.rR = lerp(1.5, 2.8, q); P.twist = lerp(0, .7, q); P.lean = -.15 * q; P.headX = .1; }                              // over the shoulder
    else if (t < c.flipAt) { P.rR = lerp(2.8, .6, ease(clamp((t - c.boomAt) / 10, 0, 1))); P.lR = .5; P.twist = lerp(.7, 0, ease(clamp((t - c.boomAt) / 12, 0, 1))); P.headX = -.05; P.sway = Math.sin(t * .2) * .02; }
    else if (t < c.seatAt) { const q = clamp((t - c.flipAt) / (c.seatAt - c.flipAt), 0, 1); P.tumble = -TAU * ease(q); P.slide = -3.2 * ease(q); P.drop = Math.sin(q * PI) * 1.2; P.lR = P.rR = 1.7; P.legA = .8; P.legB = .8; }   // the backflip into the seat
    else { P.hip = -.3; P.legA = 1.3; P.legB = 1.3; P.lR = P.rR = 1.2; P.slide = -3.2; P.lean = .05; P.sway = Math.sin(t * 2.2) * .02; }                                                                // gripping the wheel
    return P;
  });

  /* ---------------------------------------------------------------- idle / taunt / victory / spawn / seated states */
  R.poseHooks.register(ID, (P, { rig, f, def, m }) => {
    const t = m.frame, S = rig.fxState; if (!S) return false; const p = f.p || {};
    const info = S.pose = { win: false, taunt: -1, gest: null, ready: false, seat: false };
    if (f.state === 'ult' && p.ultOn && !p.bail) {                                                            // seated in the stunt car
      info.seat = true; P.rate = .4; P.hip = -.3; P.legA = 1.3; P.legB = 1.3; P.lR = P.rR = 1.2; P.lS = .2; P.rS = -.2; P.drop = .1; P.lean = .05; P.sway = Math.sin(t * 1.6) * .02;
      if ((p.p || 0) >= 1) P.headX = -.1; return true;
    }
    if (K.isWinner(m, f)) {                                                                                  // victory: backflips onto a tire stack, hero pose
      info.win = true; const k = S.winT = (S.winT || 0) + 1; P.rate = .6;
      if (k < 50) { const q = ease(clamp(k / 44, 0, 1)); P.tumble = -TAU * q; P.drop = Math.sin(q * PI) * 1.0 + .6 * q; P.lR = P.rR = 1.7; P.legA = .8; P.legB = .8; }
      else { P.drop = .6; P.lR = 2.6; P.rR = .6; P.lS = .3; P.headX = -.1 + Math.sin(t * .08) * .03; P.legA = .15; P.legB = -.15; P.lean = -.08; P.sway = Math.sin(t * .1) * .01; }
      return true;
    } else S.winT = 0;
    if (f.tauntT > 0) {                                                                                       // taunt: a flip and a shrug "that's probably fine"
      const total = def.taunt ? def.taunt.frames : 130, q = 1 - f.tauntT / total; info.taunt = q; P.rate = .6;
      if (q < .35) { const k = ease(q / .35); P.tumble = -TAU * k; P.drop = Math.sin(k * PI) * .8; P.lR = P.rR = 1.7; P.legA = .8; P.legB = .8; }
      else { const k = Math.abs(Math.sin((q - .35) * 9)); P.lR = P.rR = .9 + k * .3; P.lS = .8; P.rS = -.8; P.headX = .12; P.lean = -.05; }
      return true;
    }
    if (f.state === 'neutral' && f.ground && Math.hypot(f.vx, f.vz) < .012 && !(f.respawnT > 0)) {
      info.ready = f.meter >= 100 && !f.ultActive;
      P.rate = .5; P.legA = .08; P.legB = -.08; P.lR = P.rR = .4; P.lS = P.rS = .15; P.lean = .02; P.sway = Math.sin(t * 1.6) * .015 + Math.sin(t * .05) * .01;                                     // easy-going bounce
      if (info.ready) { P.lR = 1.1 + Math.sin(t * .2) * .08; P.rR = .6; P.lS = .3; P.hip = -.04; }
      const g = p.gest, gt = p.gestT || 0;
      if (g && gt > 0 && !info.ready) {
        info.gest = g; const k = Math.sin(clamp(1 - gt / 120, 0, 1) * PI);
        if (g === 'puff') { P.rR = lerp(.4, 2.2, k); P.headX = -.2 * k; }
        else if (g === 'shrug') { P.lR = P.rR = lerp(.4, 1.0, k); P.lS = lerp(.1, .8, k); P.rS = -P.lS; P.headX = .1 * k; }
        else if (g === 'tire') { P.lean = .35 * k; P.rR = lerp(.4, 1.4, k); P.headX = .25 * k; P.hip = -.1 * k; }
        else { P.lR = P.rR = lerp(.4, 2.9, k); P.lean = -.15 * k; }
      }
      return true;
    }
    return false;
  });
  R.posePost.register(ID, (P, { f, m, rig }) => {
    const S = rig.fxState, t = m.frame; if (!S) return;
    if (S.pose) { S.pose.win = false; S.pose.taunt = -1; }
    const sp = Math.hypot(f.vx, f.vz);
    if (f.state === 'neutral' && f.ground && sp > .012) { P.lean += f.sprinting ? .12 : .04; P.sway += Math.sin(rig.phase) * .02; }                                     // a loose, bouncy run
    if (!f.ground && f.state === 'neutral') {
      P.lR = P.rR = 1.4; P.lS = .45; P.rS = -.45; P.legA = .5; P.legB = .1;
      const fl = S.flip; if (fl && fl.t < fl.dur) { fl.t++; const q = ease(fl.t / fl.dur); P.tumble = fl.kind === 'back' ? -TAU * q : fl.kind === 'front' ? TAU * q : fl.kind === 'tuck' ? -TAU * q * 1.0 : 0; if (fl.kind === 'spin') P.spin = fl.dir * TAU * q; if (fl.kind === 'side') { P.spin = fl.dir * TAU * q * .5; P.tumble = fl.dir * .5 * Math.sin(q * PI); } if (fl.kind === 'tuck') { P.legA = 1.4; P.legB = 1.4; } }
    }
    if (f.ground || f.state !== 'neutral') { if (S.flip && f.ground) S.flip = null; }
  });

  /* ---------------------------------------------------------------- per-fighter extras */
  function lights(S, scene, k) {                                                          // an aqua tint on the arena through the cutscene and the drive; restored exactly when it ends
    if (!S.tint && k <= 0) return; if (!scene.background || !scene.background.clone) return;
    if (!S.tint) S.tint = { bg: scene.background.clone(), fog: scene.fog ? scene.fog.color.clone() : null };
    const T = S.tint, kk = clamp(k, 0, 1);
    scene.background.copy(T.bg).lerp(S.tintBg, kk * .5); if (scene.fog && T.fog) scene.fog.color.copy(T.fog).lerp(S.tintFog, kk * .4);
    S.hemi.intensity = .6 * kk; S.spot.intensity = 1.3 * kk;
    if (k <= 0) { scene.background.copy(T.bg); if (scene.fog && T.fog) scene.fog.color.copy(T.fog); S.hemi.intensity = 0; S.spot.intensity = 0; S.tint = null; }
  }

  R.charFx.register(ID, {
    init({ rig, def, scene }) {
      const bw = def.appearance.widthMul, S = { pose: {}, def: { t: -1 }, last: { x: 0, y: 0, z: 0, ang: 0 }, spawnT: 0, flip: null, trick: 0, thrown: null, ang: 0 };
      const headG = rig.headG, armL = rig.armL, armR = rig.armR;
      /* an aqua mechanic's shirt with an AQUA TIRE badge and grease stains, dark work pants and boots */
      parts([['cyl', C.AQUA, bw * .5, .03, .31, 0, .28, 0], ['cyl', C.AQUA, bw * .5, .03, .31, 0, .88, 0], ['box', C.NAVY, .2, .1, .02, -.14, .62, .315], ['sph', C.AQUA2, .05, .05, .015, -.14, .62, .33],
        ['sph', C.GREASE, .09, .06, .02, .14, .4, .31], ['sph', C.GREASE, .06, .05, .02, -.1, .3, .31], ['sph', C.GREASE, .07, .04, .02, .06, .78, .31]], rig.upper);
      [rig.legL, rig.legR].forEach(l => parts([['cyl', C.PANTS, .17, .34, .17, 0, -.2, 0], ['box', C.BOOT, .15, .08, .24, 0, -.5, .06]], l));
      [armL, armR].forEach(a => parts([['cyl', C.AQUA, .1, .22, .1, 0, -.12, 0], ['sph', C.GREASE, .06, .05, .02, .05, -.4, .08]], a));
      S.mouth = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: 0x3b1d1d })); S.mouth.position.set(0, .035, .226); S.mouth.scale.set(.07, .016, .014); headG.add(S.mouth);
      S.cap = parts([['cyl', C.NAVY, .2, .05, .2, 0, .21, 0], ['box', C.NAVY, .2, .02, .12, 0, .2, .2]]); headG.add(S.cap);                                                                     // a tire-shop cap
      S.dyn = K.dynamite(false); S.dyn.scale.setScalar(.55); S.dyn.position.set(0, -.55, .12); S.dyn.rotation.x = H; S.dyn.visible = false; armR.add(S.dyn);
      S.beer = parts([['cyl', C.BEER, .06, .17, .06, 0, 0, .7], ['cyl', C.FOAM, .064, .02, .064, 0, .09, .7]]); S.beer.visible = false; armL.add(S.beer);
      S.joint = parts([['cyl', C.FOAM, .012, .12, .012, 0, 0, 0]]); S.joint.position.set(.05, -.05, .26); S.joint.rotation.x = H; S.joint.visible = false; headG.add(S.joint);
      S.tireProp = K.tire(false); S.tireProp.scale.setScalar(.8); S.tireProp.position.set(0, -.5, .55); S.tireProp.rotation.x = H; S.tireProp.visible = false; armR.add(S.tireProp);
      S.glow = new THREE.Mesh(SPH(), add(C.AQUA, 0)); S.glow.scale.set(.8, 1.2, .8); S.glow.position.y = .6; rig.group.add(S.glow);
      S.car = K.car(); S.car.scale.setScalar(1.3); S.car.visible = false; scene.add(S.car);    /* full-size muscle car (~4.2 m) */ S.mini = K.car(); S.mini.scale.setScalar(.38); S.mini.visible = false; scene.add(S.mini);
      S.stack = K.tireStack(4); S.stack.visible = false; scene.add(S.stack); S.pile = K.tireStack(3); S.pile.visible = false; scene.add(S.pile);
      S.thrownMesh = K.dynamite(true); S.thrownMesh.visible = false; scene.add(S.thrownMesh);
      S.hemi = new THREE.HemisphereLight(0xffffff, 0x0f5a60, 0); scene.add(S.hemi); S.spot = new THREE.PointLight(0x2fd6d0, 0, 28); S.spot.position.set(0, 7, 0); scene.add(S.spot);
      S.tintBg = new THREE.Color(0x0c2a30); S.tintFog = new THREE.Color(0x1a5a60); S.bodyBase = rig.bodyMat.color.clone();
      return S;
    },
    dispose({ rig, scene }) {
      const S = rig.fxState; if (!S) return;
      [S.hemi, S.spot, S.car, S.mini, S.stack, S.pile, S.thrownMesh].forEach(o => scene.remove(o));
      if (S.tint) { scene.background.copy(S.tint.bg); if (scene.fog && S.tint.fog) scene.fog.color.copy(S.tint.fog); S.tint = null; }
    },
    frame(ctx) {
      const { rig, state: S, def, f, m, fx, scene, x, y, z, ang, scl, cut, alive, evs } = ctx, t = m.frame, mine = !!cut && cut.owner === f.id, cfg = def.ultimate.cutscene, p = f.p || {}, lvl = K.lvlOf(f);
      const info = mine ? {} : (S.pose || {}), mv = f.state === 'attack' && f.act && f.act.move, mid = mv ? mv.id : '', driving = f.state === 'ult' && !!p.ultOn;
      for (const ev of evs) if (ev.id === f.id || ev.owner === f.id) {
        switch (ev.type) {
          case 'jump': S.flip = { kind: 'front', t: 0, dur: 24, dir: 1 }; break;
          case 'double_jump': S.flip = { kind: 'back', t: 0, dur: 26, dir: -1 }; break;
          case 'aqua_trick': if (ev.kind !== 'ground') S.flip = { kind: ev.kind, t: 0, dur: 26, dir: ev.dir || 1 }; break;
          case 'stunt_flip': S.flip = null; break;
          case 'dyn_pull': S.dynT = (ev.frames || 26) + 4; break;
          case 'lw_swig': S.beerT = 40; break;
          case 'smoke_open': S.jointT = (ev.frames || 22) + 10; break;
          case 'tire_pull': case 'tb_start': S.tireT = (ev.frames || 14) + 14; break;
          case 'dyn_throw_back': S.thrown = { t: 0, x0: f.x, z0: f.z, y0: f.y + 1.4, x1: ev.tx, z1: ev.tz, dur: cfg.boomAt - cfg.throwAt }; break;
          case 'car_launch': case 'car_crash': case 'car_end': S.thrown = null; break;
          case 'spawn': case 'respawn': S.def = { t: -1 }; S.spawnT = 90; rig.bodyMat.color.copy(S.bodyBase); S.pile.visible = false; break;
          case 'eliminated': S.def = { t: 0 }; break;
          case 'ko': if (f.stocks > 0) S.def = { t: -1 }; break;
        }
      }
      if (alive && f.y > -2.5) { S.last.x = x; S.last.y = y; S.last.z = z; S.last.ang = ang; }
      /* ---- props in hand ---- */
      if (S.dynT > 0) S.dynT--; if (S.beerT > 0) S.beerT--; if (S.jointT > 0) S.jointT--; if (S.tireT > 0) S.tireT--;
      const ct = mine ? cut.t : -1, cutDyn = mine && ct >= cfg.pullAt && ct < cfg.throwAt;
      S.dyn.visible = alive && (S.dynT > 0 || cutDyn || info.gest === 'stretch' && false); if (S.dyn.visible) { const sp = S.dyn.userData.spark || S.dyn.children[S.dyn.children.length - 1]; if (sp && sp.scale) sp.scale.setScalar(.05 + Math.abs(Math.sin(t * .8)) * .05); }
      S.beer.visible = alive && (S.beerT > 0 || (p.celT || 0) > 0 || (mine && false)); S.joint.visible = alive && (S.jointT > 0 || info.gest === 'puff');
      S.tireProp.visible = alive && (S.tireT > 0 || info.gest === 'tire'); S.tireProp.userData.spin.rotation.x += .1;
      if (S.joint.visible && t % 6 === 0) fx.puff(x + Math.sin(ang) * .35, y + 1.55 * scl, z + Math.cos(ang) * .35, C.SMOKE, .16, .8, -.2);
      /* ---- face: easy-going; a big grin through the cutscene smile; a green, queasy face on the beer ---- */
      const queasy = S.beerT > 0 && S.beerT < 30 || (p.celT || 0) > 40 && (p.celT || 0) < 120;
      if (mine && ct >= cfg.smileAt && ct < cfg.throwAt) S.mouth.scale.set(.1, .035, .02);
      else if (queasy) S.mouth.scale.set(.05, .04 + Math.abs(Math.sin(t * .8)) * .02, .02);
      else if (f.state === 'hitstun') S.mouth.scale.set(.04, .035, .016);
      else S.mouth.scale.set(.07, .016, .014);
      /* ---- adrenaline aura and trails ---- */
      const g = alive ? (lvl >= 3 ? .22 + Math.sin(t * .6) * .07 : lvl === 2 ? .09 : 0) : 0; S.glow.material.opacity += (g - S.glow.material.opacity) * .2; S.glow.visible = S.glow.material.opacity > .01;
      if (alive && lvl >= 1 && !f.ground && t % 3 === 0) fx.puff(x, y + .8 * scl, z, lvl >= 3 ? C.AQUA2 : C.AQUA, .2 + lvl * .06, .3, 0);
      /* ---- the stunt car: revealed behind him in the cutscene, driven by him, then it flies away ---- */
      const car = S.car, showCar = alive && ((mine && ct >= cfg.boomAt) || (driving && !p.bail));
      car.visible = showCar;
      if (showCar) {
        if (mine) car.position.set(p.cx, floorY(m, p.cx, p.cz), p.cz), car.rotation.set(0, p.cang, 0);
        else {
          const roll = (p.roll || 0) > 0 ? ease(1 - p.roll / 26) * TAU : 0, bounce = f.ground ? Math.sin(t * 1.3) * .015 : 0;
          car.position.set(x, y + bounce, z); car.rotation.set(0, p.ca != null ? p.ca : ang, roll);
        }
        const sp = driving ? (p.cs || 0) : (mine && ct >= cfg.revAt ? 0 : 0); car.userData.wheels.forEach(w => { w.userData.spin.rotation.x += sp * 2.2; });
        if (driving && f.ground && (p.cs || 0) > .2 && t % 3 === 0) fx.puff(x - Math.sin(p.ca) * 1.5, y + .15, z - Math.cos(p.ca) * 1.5, 0xbdd, .26, .5, .1);
      }
      /* the thrown dynamite flying backwards in the cutscene */
      if (S.thrown && mine) { const th = S.thrown; th.t++; const q = clamp(th.t / th.dur, 0, 1); S.thrownMesh.visible = true; S.thrownMesh.position.set(lerp(th.x0, th.x1, q), th.y0 + Math.sin(q * PI) * 2.2 - q * th.y0, lerp(th.z0, th.z1, q)); S.thrownMesh.rotation.x = th.t * .4; if (th.t % 3 === 0) fx.puff(S.thrownMesh.position.x, S.thrownMesh.position.y + .3, S.thrownMesh.position.z, C.SPARK, .1, .3, 0); if (q >= 1) { S.thrown = null; S.thrownMesh.visible = false; } }
      else if (S.thrownMesh.visible) S.thrownMesh.visible = false;
      /* ---- the mini stunt vehicle: he spawns riding a miniature stunt car, then hops off ---- */
      S.mini.visible = alive && S.spawnT > 20; if (S.spawnT > 0 && alive) { S.spawnT--; S.mini.position.set(x, y, z + 0); S.mini.rotation.set(0, ang, 0); S.mini.userData.wheels.forEach(w => { w.userData.spin.rotation.x += .3; }); if (S.spawnT === 20) fx.burst(x, y + .3, z, 8, { color: [C.AQUA, C.SMOKE, 0xffffff], speed: 2, up: 1.5, size: .16, life: .5, grav: 2 }); }
      /* ---- the aqua tint through the cutscene and the drive ---- */
      const lk = mine ? clamp((ct - cfg.lightsFrom) / 40, 0, 1) : (driving ? 1 : 0); S.lk = (S.lk || 0) + (lk - (S.lk || 0)) * .12; if (S.lk < .004) S.lk = 0;
      lights(S, scene, S.lk); if (S.lk > .1) S.spot.position.set(x, 8, z);
      /* ---- victory: standing on a tire stack ---- */
      S.stack.visible = alive && !!info.win; if (info.win) { S.stack.position.set(x, y, z); S.stack.rotation.y = ang; }
      /* ---- defeat: falls backward into a pile of tires ---- */
      if (!alive && S.def.t >= 0) {
        const d = S.def; d.t++;
        if (d.t > 400) { S.def = { t: -1 }; rig.bodyMat.color.copy(S.bodyBase); rig.group.scale.setScalar(scl); rig.group.visible = true; S.pile.visible = false; }
        else {
          const A_ = m.arena, r = Math.hypot(S.last.x, S.last.z), lim = A_.radius - 1.6, sc = r > lim ? lim / r : 1, gx = S.last.x * sc, gz = S.last.z * sc, q = ease(clamp(d.t / 24, 0, 1));
          S.pile.visible = d.t < 380; S.pile.position.set(gx - Math.sin(S.last.ang) * .9, 0, gz - Math.cos(S.last.ang) * .9); S.pile.rotation.y = S.last.ang;
          rig.group.visible = d.t < 380; rig.group.rotation.set(-q * 1.45, S.last.ang, 0); rig.group.position.set(gx - Math.sin(S.last.ang) * .5 * q, .5 * q, gz - Math.cos(S.last.ang) * .5 * q); rig.group.scale.setScalar(scl);
          rig.armL.rotation.set(2.2 * q, .3, 0); rig.armR.rotation.set(-1.6 * q, 0, -.4 * q); rig.legL.rotation.x = -.3 * q; rig.legR.rotation.x = .5 * q; rig.upper.rotation.set(0, 0, 0); rig.headG.rotation.set(.3 * q, 0, .3 * q);
          if (d.t === 24) { fx.burst(gx, .5, gz, 14, { color: [C.RUBBER, C.AQUA, C.SMOKE], speed: 3, up: 2, size: .16, life: .6, grav: 5 }); }
        }
      }
    }
  });
  function floorY(m, x, z) { const v = LR.sim.floorBelow(m, { x, y: 2, z }); return v === -Infinity ? 0 : v; }
})();
