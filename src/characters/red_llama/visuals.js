/* ==== characters/red_llama/visuals.js — Red Llama's body, poses and per-fighter effects (BROWSER) ====
   Plugs into the shared registries (nothing in the shared renderer mentions Red Llama):
     attackPoses  yarn1 / yarn2 / yarn3 / yarn_run / yarn_air, turnips (huge wind-up), toss, sports, dui
     animations   higher_than_corn (cutscene: speaker up, the ascent with arms spread, hover, cheeks, wide eyes, the line)
     poseHooks    idle gestures (beer / yarn / sports talk), taunt (yarn_taunt), victory touchdown, nauseated high-damage idle
     posePost     long-legged stride, fist pumps / touchdown celebrations (UPPER BODY ONLY: movement is never affected)
     charFx       lanky proportions, jersey / shorts / sneakers / headband, beer can, yarn ball, speaker, face states, sports icon,
                  bumper-car spawn + DUI car, concert lights + beat pulse, defeat tangled in yarn, corn falling out of his pockets
   Everything here is COSMETIC: the awkward look never changes what he does. His hit-capsule is the same as every fighter's.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.redKit, C = K.C, ID = K.ID, PI = Math.PI, TAU = K.TAU, H = K.H;
  const { clamp, lerp, ease, out, part, parts, SPH, BOX, CYL, add } = K;
  const LEG = 1.28, HIP = .55, LIFT = HIP * (LEG - 1);                       // legs 28% longer; the hip is raised by the same amount
  const A = R.attackPoses;

  /* ---------------------------------------------------------------- attack poses */
  const lookAt = (P, a) => { P.legA = a; P.legB = -a; };
  A.yarn1 = function (P, ph, p) {                 // quick underhand flick
    P.rate = .9; P.rR = H; P.rS = .1; P.lR = .5; lookAt(P, .25); P.hip = -.04;
    if (ph === 'w') { P.lR = lerp(.5, 2.2, ease(p)); P.lean = -.1 * p; P.twist = .25 * p; }
    else if (ph === 'a') { P.lR = lerp(2.2, H, out(p)); P.lean = .15; P.twist = lerp(.25, -.3, p); }
    else { P.lR = lerp(H, .3, ease(p)); P.twist = lerp(-.3, 0, p); P.lean = lerp(.15, 0, p); }
  };
  A.yarn2 = function (P, ph, p) {                 // sidearm sling with the other hand
    P.rate = .85; P.lR = .5; P.lS = .12; lookAt(P, .3); P.hip = -.06;
    if (ph === 'w') { P.rR = lerp(.5, H + .3, ease(p)); P.rS = lerp(.1, .9, p); P.twist = -.5 * p; P.lean = -.05; }
    else if (ph === 'a') { P.rR = H; P.rS = lerp(.9, -.2, out(p)); P.twist = lerp(-.5, .45, out(p)); P.lean = .2; }
    else { P.rR = lerp(H, .3, ease(p)); P.rS = lerp(-.2, .12, p); P.twist = lerp(.45, 0, p); P.lean = lerp(.2, 0, p); }
  };
  A.yarn3 = function (P, ph, p) {                 // big overhand wind-up with a skip
    P.rate = .8; P.lS = .1; P.rS = .1; P.hip = -.1; P.legA = .45; P.legB = -.45;
    if (ph === 'w') { P.lR = P.rR = lerp(.6, 3.0, ease(p)); P.lean = -.35 * p; P.twist = .3 * p; }
    else if (ph === 'a') { P.lR = P.rR = lerp(3.0, 1.0, out(p)); P.lean = lerp(-.35, .6, out(p)); P.twist = lerp(.3, -.5, out(p)); P.hip = -.18; }
    else { P.lR = P.rR = lerp(1.0, .3, ease(p)); P.lean = lerp(.6, .1, ease(p)); P.hip = lerp(-.18, 0, p); P.twist = lerp(-.5, 0, p); }
  };
  A.yarn_run = function (P, ph, p, a) { A.yarn1(P, ph, p); P.lean += .2; P.legA = .8 * Math.sin(a.t * .6); P.legB = -P.legA; };
  A.yarn_air = function (P, ph, p, a) { A.yarn1(P, ph, p); P.legA = .7; P.legB = .1; P.hip = -.08; P.lean -= .1; };
  A.turnips = function (P, ph, p, a) {            // Yarn Your Turnips: enormous, very theatrical wind-up (a readable, dodgeable tell)
    P.rate = .6; P.hip = -.05; P.legA = .2; P.legB = -.2;
    if (ph === 'w') { const q = ease(p); P.lR = P.rR = lerp(.5, 3.1, q); P.lean = -.5 * q + Math.sin(a.t * .9) * .03 * q; P.headX = -.35 * q; P.twist = Math.sin(p * PI * 3) * .25 * q; P.hip = -.2 * q; }
    else if (ph === 'a') { P.lR = P.rR = lerp(3.1, .8, out(p)); P.lean = lerp(-.5, .75, out(p)); P.hip = -.3; P.headX = .2; }
    else { P.lR = P.rR = lerp(.8, .3, ease(p)); P.lean = lerp(.75, .2, ease(p)); P.hip = lerp(-.3, 0, p); P.headX = .2 * (1 - p); }
  };
  A.flail = function (P, ph, p, a) {              // Yarn Your Turnips: the yarn ball whirls overhead (bigger circles with the charge), then a sweeping flail strike
    P.rate = .75; P.legA = .4; P.legB = -.4; P.hip = -.08; const t = a ? a.t : 0;
    if (ph === 'w') { P.rR = 2.9; P.rS = -.4 + Math.sin(t * .9) * .5; P.lR = .6; P.twist = Math.sin(t * .45) * .25; P.lean = -.15; P.headX = -.15; }
    else if (ph === 'a') { P.rR = lerp(2.9, .9, out(p)); P.rS = lerp(-.6, 1.0, out(p)); P.twist = lerp(.4, -.6, out(p)); P.lean = .3; P.lR = .4; }
    else { P.rR = lerp(.9, .3, ease(p)); P.rS = lerp(1.0, 0, ease(p)); P.twist = lerp(-.6, 0, ease(p)); P.lean = lerp(.3, 0, ease(p)); }
  };
  A.toss = function (P, ph, p, a) {               // quick alternating tosses
    P.rate = .85; P.legA = .3; P.legB = -.3; P.hip = -.04; const rt = (a.t >> 3) % 2;
    P.rR = rt ? H + .6 : 1.0; P.lR = rt ? 1.0 : H + .6; P.rS = P.lS = .15; P.twist = (rt ? -.2 : .2); P.lean = .05;
  };
  A.sports = function (P, ph, p, a) {             // Sports Center: a different pose for each sport
    const s = a && a.move && a.move.sport || (a && a.sport) || '', t = a ? a.t : 0;
    P.rate = .8; P.legA = .3; P.legB = -.25; P.hip = -.06;
    if (ph === 'w') { P.rR = P.lR = lerp(.8, 2.0, ease(p)) + Math.sin(t * .8) * .06; P.rS = P.lS = .2; P.lean = -.1 * p; P.twist = .2 * Math.sin(p * PI); }
    else if (ph === 'a') { P.rR = P.lR = lerp(2.0, 1.1, out(p)); P.lean = .35; P.twist = lerp(.2, -.35, out(p)); P.hip = -.14; P.legA = .6; P.legB = -.5; }
    else { P.rR = P.lR = lerp(1.1, .3, ease(p)); P.lean = lerp(.35, 0, ease(p)); P.twist = lerp(-.35, 0, p); P.hip = lerp(-.14, 0, p); }
    if (s === 'baseball' && ph !== 'r') { P.rR = P.lR = H + .1; P.twist = ph === 'a' ? lerp(.9, -.9, out(p)) : .9 * p; }
  };
  A.dui = function (P, ph, p, a) {                // he rides it: seated, both hands on an imaginary wheel
    P.rate = .6; P.hip = -.55; P.lean = .08; P.legA = -1.4; P.legB = -1.4; P.rR = P.lR = H + .1; P.rS = P.lS = .25; P.headX = -.05; P.sway = Math.sin(a.t * .5) * .05;
  };

  /* ---------------------------------------------------------------- the cutscene */
  R.animations.register('higher_than_corn', (t, def) => {
    const c = def.ultimate.cutscene, P = { rate: .5, legA: .12, legB: -.12, rR: .3, rS: .12, lR: .3, lS: .12, hideHeld: false };
    const spk = ease(clamp((t - c.speakerAt + 6) / 26, 0, 1)), up = ease(clamp((t - c.ascendAt) / 30, 0, 1));
    if (t < c.ascendAt) { P.lR = P.rR = lerp(.3, 3.0, spk); P.lS = P.rS = .1; P.lean = -.18 * spk; P.headX = -.3 * spk; P.hip = -.03 * spk; P.sway = Math.sin(t * .22) * .02 * spk; }       // hoists the speaker overhead (Creed starts)
    else if (t < c.hoverAt) { P.lR = P.rR = lerp(3.0, 2.2, up); P.lS = P.rS = lerp(.1, 1.1, up); P.headX = lerp(-.3, -.55, up); P.lean = -.12; P.legA = .1; P.legB = .1; P.sway = Math.sin(t * .3) * .03; }   // "Higher": arms spread wide, rising
    else if (t < c.cheeksAt) { P.lR = P.rR = 2.2; P.lS = P.rS = 1.1; P.headX = -.45 + Math.sin(t * .2) * .05; P.lean = -.1; P.sway = Math.sin(t * .25) * .05; P.legA = .12 + Math.sin(t * .3) * .05; P.legB = -P.legA; }   // hovering, eyes closed, feeling it
    else if (t < c.eyesAt) { const q = ease(clamp((t - c.cheeksAt) / 10, 0, 1)); P.lR = lerp(2.2, 1.2, q); P.rR = lerp(2.2, .9, q); P.lS = lerp(1.1, -.2, q); P.rS = lerp(1.1, .2, q); P.headX = lerp(-.45, .1, q); P.lean = lerp(-.1, .15, q); P.sway = Math.sin(t * .9) * .03; }   // uh-oh: cheeks puff
    else { P.lR = .8; P.rR = .5; P.lean = .22; P.headX = .1; P.hip = -.06; P.legA = .3; P.legB = -.25; P.sway = Math.sin(t * 1.1) * .04; }   // eyes wide: braced
    return P;
  });

  /* ---------------------------------------------------------------- idle gestures / taunt / victory */
  R.poseHooks.register(ID, (P, { rig, f, def, m }) => {
    const t = m.frame, S = rig.fxState; if (!S) return false; const p = f.p || {};
    const info = S.pose = { win: false, gest: null, up: 0, g: 0, taunt: -1, sick: false, pump: 0 };
    if (K.isWinner(m, f)) {                                                               // touchdown dance
      const c = t % 120; info.win = true; P.rate = .6; P.lR = P.rR = 2.9 + Math.sin(t * .35) * .3; P.lS = P.rS = .3; P.hip = Math.abs(Math.sin(t * .17)) * .12 - .02; P.legA = Math.sin(t * .35) * .35; P.legB = -P.legA; P.lean = -.06; P.headX = -.1; P.sway = Math.sin(t * .17) * .06; if (c > 100) P.spin = ease((c - 100) / 20) * TAU; return true;
    }
    if (f.tauntT > 0) {                                                                   // "I'm gonna yarn your turnips!": throws a pretend yarn, point, pump
      const total = def.taunt ? def.taunt.frames : 150, q = 1 - f.tauntT / total; info.taunt = q; P.rate = .6; P.legA = .15; P.legB = -.15;
      if (q < .3) { const k = ease(q / .3); P.rR = lerp(.4, 2.8, k); P.lR = lerp(.4, 1.3, k); P.lean = -.15 * k; P.headX = -.1 * k; }
      else if (q < .5) { const k = ease((q - .3) / .2); P.rR = lerp(2.8, H, k); P.lR = 1.3; P.lean = lerp(-.15, .25, k); P.twist = -.4 * k; }
      else { const k = Math.abs(Math.sin((q - .5) * 20)); P.rR = 2.6 + k * .5; P.lR = 2.6 + (1 - k) * .5; P.hip = k * .05; P.lean = -.05; P.legA = Math.sin(t * .4) * .2; P.legB = -P.legA; }
      return true;
    }
    if (f.state === 'neutral' && f.ground && Math.hypot(f.vx, f.vz) < .012 && !(f.respawnT > 0) && f.rangedT <= 0 && f.splashT <= 0) {
      if (p.gest && p.gestT > 0) {
        const g = t - (S.gStart != null ? S.gStart : t), up = Math.min(ease(clamp(g / 12, 0, 1)), ease(clamp(p.gestT / 12, 0, 1)));
        info.gest = p.gest; info.up = up; info.g = g; P.rate = .4;
        if (p.gest === 'beer') { P.lR = lerp(.3, 2.3, up); P.lS = .1; P.headX = -.35 * up; P.lean = -.1 * up; }
        else if (p.gest === 'yarn') { P.rR = lerp(.3, 1.6, up) + Math.sin(t * .4) * .1 * up; P.lR = lerp(.3, 1.4, up) - Math.sin(t * .4) * .1 * up; P.rS = P.lS = .5 * up; P.headX = .25 * up; P.twist = Math.sin(t * .1) * .1 * up; }
        else { P.rR = lerp(.3, 2.5, up) + Math.sin(t * .6) * .3 * up; P.lR = lerp(.3, 1.2, up); P.hip = Math.abs(Math.sin(t * .3)) * .03 * up; P.lean = -.05 * up; }     // sports talk: excited gestures
        return true;
      }
      if (f.dmg >= 120) { info.sick = true; P.rate = .35; P.lean = .22; P.headX = .25 + Math.sin(t * .05) * .05; P.lR = .5; P.rR = .5; P.hip = -.04 + Math.sin(t * .08) * .01; P.sway = Math.sin(t * .03) * .03; return true; }      // hurt: slumped and a little green
    }
    return false;
  });

  /* locomotion: long, loping legs; a small run-in-place wobble that is purely visual; fist pump / touchdown arms */
  R.posePost.register(ID, (P, { f, m, rig }) => {
    const S = rig.fxState, p = f.p || {}, t = m.frame; if (S && S.pose) { S.pose.gest = null; S.pose.win = false; S.pose.taunt = -1; S.pose.sick = false; }
    const sp = Math.hypot(f.vx, f.vz);
    if (f.state === 'neutral' && f.ground) {
      if (sp > .012) { P.legA *= 1.25; P.legB *= 1.25; P.lean += f.sprinting ? .16 : .04; P.sway += Math.sin(t * .27) * .025; P.hip += Math.abs(Math.sin(rig.phase)) * .02; P.rR += .15 * Math.sin(rig.phase); P.lR -= .15 * Math.sin(rig.phase); }
      else P.sway += Math.sin(t * .04) * .01;
    } else if (!f.ground && f.state === 'neutral') {
      if (f.vy > .02) { P.lR = 2.3; P.rR = 1.9; P.legA = 1.0; P.legB = .4; P.lean = -.1; }
      if (f.djT > 0) { const q = 1 - f.djT / 18; P.spin = ease(q) * TAU; P.lR = P.rR = 1.4; P.lS = P.rS = .7; P.legA = P.legB = .9; P.hip = -.1; }             // double jump: spin with arms wide
    }
    if (p.pumpT > 0 && f.state === 'neutral') { const q = p.pumpT / 40; P.rR = lerp(P.rR, 2.9 + Math.sin(q * 18) * .25, .85); P.rS = .2; if (S && S.pose) S.pose.pump = 1; }                // fist pump (upper body only)
    if (p.celT > 0 && f.state === 'neutral') { P.rR = P.lR = lerp(P.rR, 2.9, .85); P.lS = P.rS = .3; }
  });

  /* ---------------------------------------------------------------- per-fighter extras */
  const _v = new THREE.Vector3();
  const FACE = { mouth: 0x3b1d1d };
  function lights(S, scene, k, beat) {                                                 // red concert lighting; restored exactly when it ends
    if (!S.tint && k <= 0 && beat <= 0) return; if (!scene.background || !scene.background.clone) return;
    if (!S.tint) S.tint = { bg: scene.background.clone(), fog: scene.fog ? scene.fog.color.clone() : null };
    const T = S.tint, kk = clamp(k, 0, 1), b = clamp(beat, 0, 1);
    scene.background.copy(T.bg).lerp(S.tintBg, kk * .55).lerp(S.beatC, b * .22 * kk); if (scene.fog && T.fog) scene.fog.color.copy(T.fog).lerp(S.tintFog, kk * .5);
    S.hemi.intensity = .55 * kk + .5 * b * kk; S.spot.intensity = 1.4 * kk; S.spot.color.setHex(Math.floor(t_ % 56 / 28) ? 0xff3a3a : 0xffd24a);
    if (k <= 0 && beat <= 0) { scene.background.copy(T.bg); if (scene.fog && T.fog) scene.fog.color.copy(T.fog); S.hemi.intensity = 0; S.spot.intensity = 0; S.tint = null; }
  }
  let t_ = 0;

  R.charFx.register(ID, {
    init({ rig, def, scene }) {
      const bw = def.appearance.widthMul, S = { pose: {}, gStart: null, cheek: 0, eyes: 0, beer: 0, def: { t: -1 }, last: { x: 0, y: 0, z: 0, ang: 0 }, spawnT: 0, iconT: 0, iconSport: null, duiT: 0, kern: [], pump: 0, sip: 0, chugT: 0 };
      const upper = rig.upper, headG = rig.headG, armL = rig.armL, armR = rig.armR;
      rig.legL.scale.y = rig.legR.scale.y = LEG; rig.legL.position.y = rig.legR.position.y = HIP * LEG;
      /* jersey: number 69-free "12", gold trim, shorts, sneakers, headband, wristbands */
      const jn = new THREE.Mesh(new THREE.PlaneGeometry(.34, .34), new THREE.MeshBasicMaterial({ map: K.jerseyTex('12'), transparent: true, depthWrite: false })); jn.position.set(0, .56, .3); upper.add(jn);
      const jb = new THREE.Mesh(new THREE.PlaneGeometry(.34, .34), new THREE.MeshBasicMaterial({ map: K.jerseyTex('12'), transparent: true, depthWrite: false })); jb.position.set(0, .56, -.3); jb.rotation.y = PI; upper.add(jb);
      parts([['cyl', C.GOLD, bw * .5, .03, .31, 0, .28, 0], ['cyl', C.GOLD, bw * .5, .03, .31, 0, .88, 0], ['tor', C.WHITE, bw * .52, .36, .55, 0, .17, 0, H, 0, 0],
        ['box', C.WHITE, .5, .26, .46, 0, .06, 0], ['sph', C.BLK2, bw * .6, .1, .38, 0, .1, 0]], upper);
      [rig.legL, rig.legR].forEach(l => parts([['cyl', C.RED, .16, .12, .16, 0, -.08, 0], ['cyl', C.WHITE, .165, .02, .165, 0, -.16, 0], ['sph', C.WHITE, .15, .08, .22, 0, -.5, .06], ['box', C.RED, .14, .02, .1, 0, -.46, .16], ['cyl', C.WHITE, .115, .04, .115, 0, -.43, 0]], l));
      parts([['cyl', C.WHITE, .09, .035, .09, 0, 0, .56, H, 0, 0]], armL); parts([['cyl', C.WHITE, .09, .035, .09, 0, -.56, 0]], armR);
      parts([['cyl', C.RED, .225, .045, .245, 0, .17, .0], ['box', C.WHITE, .03, .03, .02, 0, .17, .24]], headG);
      /* face: eyes widen / mouth shapes / puffed cheeks for the ultimate */
      S.mouth = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: FACE.mouth })); S.mouth.position.set(0, .035, .226); S.mouth.scale.set(.05, .014, .014); headG.add(S.mouth);
      S.cheeks = [-1, 1].map(s => { const o = new THREE.Mesh(SPH(), rig.mats.skin); o.scale.setScalar(.001); o.position.set(s * .115, .05, .19); headG.add(o); return o; });
      S.eyeW = [-1, 1].map(s => { const o = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: 0xffffff })); o.scale.setScalar(.001); o.position.set(s * .075, .13, .22); headG.add(o); const pu = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: 0x20150a })); pu.scale.setScalar(.35); pu.position.z = .6; o.add(pu); return o; });
      S.green = new THREE.Mesh(SPH(), add(0x6ad04a, 0)); S.green.scale.set(.2, .22, .2); S.green.position.y = .11; headG.add(S.green);
      /* props: beer can (left hand), yarn ball (right hand), pocket corn, big speaker (scene object) */
      S.beer = parts([['cyl', C.CAN, .06, .17, .06, 0, 0, .7], ['cyl', C.BEER, .062, .12, .062, 0, 0, .7], ['cyl', C.WHITE, .064, .02, .064, 0, .09, .7], ['sph', C.FOAM, .06, .03, .06, 0, .105, .7]]); S.beer.visible = false; armL.add(S.beer);
      S.yarn = new THREE.Mesh(SPH(), new THREE.MeshStandardMaterial({ map: K.yarnTex(), roughness: .9 })); S.yarn.scale.setScalar(.15); S.yarn.position.set(0, -.78, .02); S.yarn.visible = false; armR.add(S.yarn);
      S.speaker = new THREE.Group(); parts([['box', C.SPK, .7, .95, .5, 0, 0, 0], ['cyl', C.BLK, .26, .08, .26, 0, .22, .27, H, 0, 0], ['cyl', C.BLK, .17, .08, .17, 0, -.2, .27, H, 0, 0], ['box', C.RED, .72, .05, .52, 0, .5, 0], ['glow', C.RED2, .5, .6, .06, 0, .05, .3]], S.speaker); S.speaker.visible = false; scene.add(S.speaker);
      S.icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.sportTex('football'), transparent: true, depthWrite: false })); S.icon.scale.set(.9, .9, 1); S.icon.visible = false; scene.add(S.icon);
      S.car = new THREE.Group(); parts([['box', C.RED2, .62, .26, 1.0, 0, .3, 0], ['box', C.GOLD, .64, .05, 1.02, 0, .42, 0], ['box', C.WHITE, .5, .2, .4, 0, .52, -.12], ['cyl', C.BLK, .12, .06, .12, .34, .16, .32, 0, 0, H], ['cyl', C.BLK, .12, .06, .12, -.34, .16, .32, 0, 0, H], ['cyl', C.BLK, .12, .06, .12, .34, .16, -.32, 0, 0, H], ['cyl', C.BLK, .12, .06, .12, -.34, .16, -.32, 0, 0, H], ['cyl', C.BLK2, .04, .9, .04, 0, .62, -.22], ['tor', C.GOLD, .66, .3, .86, 0, .08, 0, H, 0, 0]], S.car); S.car.visible = false; scene.add(S.car);
      S.tang = new THREE.Group(); for (let i = 0; i < 5; i++) S.tang.add(part(['tor', i % 2 ? C.YARN : C.YARN2, 1 + i * .06, 1, 1, 0, .3 + i * .28, 0, H + i * .3, 0, i * .5])); S.tang.visible = false; scene.add(S.tang);
      const kg = SPH(), km = add(C.CORN, .95); for (let i = 0; i < 10; i++) { const o = new THREE.Mesh(kg, km); o.scale.setScalar(.05); o.visible = false; scene.add(o); S.kern.push(o); }
      S.hemi = new THREE.HemisphereLight(0xff5a4a, 0x601020, 0); scene.add(S.hemi); S.spot = new THREE.PointLight(0xff3a3a, 0, 22); S.spot.position.set(0, 7, 0); scene.add(S.spot);
      S.tintBg = new THREE.Color(0x3a0a14); S.tintFog = new THREE.Color(0x802030); S.beatC = new THREE.Color(0xff4a52); S.bodyBase = rig.bodyMat.color.clone();
      return S;
    },
    dispose({ rig, scene }) {
      const S = rig.fxState; if (!S) return;
      [S.speaker, S.icon, S.car, S.tang, S.hemi, S.spot].forEach(o => scene.remove(o)); S.kern.forEach(o => scene.remove(o));
      if (S.tint) { scene.background.copy(S.tint.bg); if (scene.fog && S.tint.fog) scene.fog.color.copy(S.tint.fog); S.tint = null; }
      K.ult.on = false; if (K.reset) K.reset(scene);
    },
    frame(ctx) {
      const { rig, state: S, def, f, m, fx, scene, dt, x, y, z, ang, scl, cut, alive, evs } = ctx, t = m.frame, mine = !!cut && cut.owner === f.id, cfg = def.ultimate.cutscene, p = f.p || {}, lvl = K.lvlOf(f);
      t_ = t; const info = mine ? {} : (S.pose || {}), mv = f.state === 'attack' && f.act && f.act.move, mid = mv ? mv.id : '', ultBarrage = f.state === 'ult' || f.ultActive;
      if (K.tick) K.tick(m, dt, scene);
      rig.upper.position.y += LIFT; rig.legL.position.y = rig.legR.position.y = HIP * LEG;                       // lanky: raised hips, long legs
      for (const ev of evs) if (ev.id === f.id || ev.owner === f.id) {
        switch (ev.type) {
          case 'red_gesture': S.gStart = t; break;
          case 'sport_icon': S.iconT = ev.frames + 6; S.iconSport = ev.sport; S.icon.material.map = K.sportTex(ev.sport); S.icon.material.needsUpdate = true; break;
          case 'spawn': case 'respawn': S.def = { t: -1 }; S.spawnT = 90; rig.bodyMat.color.copy(S.bodyBase); break;
          case 'eliminated': S.def = { t: 0 }; break;
          case 'ko': if (f.stocks > 0) S.def = { t: -1 }; break;
          case 'cheeks': S.cheek = 1; break;
          case 'eyes': S.eyes = 1; break;
          case 'corn_stop': S.cheek = 0; S.eyes = 0; break;
        }
      }
      if (alive && f.y > -2.5) { S.last.x = x; S.last.y = y; S.last.z = z; S.last.ang = ang; }
      /* ---- face ---- */
      const hit = f.state === 'hitstun', ct = mine ? cut.t : -1, chug = false, wide = (mine && ct >= cfg.eyesAt) || ultBarrage && p.cobN != null;
      const puff = (mine && ct >= cfg.cheeksAt) ? 1 : (ultBarrage && !(p.cT > 0) ? .0 : 0); S.cheekK = (S.cheekK || 0) + ((mine && ct >= cfg.cheeksAt ? clamp((ct - cfg.cheeksAt) / 26, 0, 1) * 1.0 : 0) - (S.cheekK || 0)) * .3;
      S.cheeks.forEach(c => c.scale.setScalar(.001 + S.cheekK * .1 + (mine && ct > cfg.cheeksAt ? Math.sin(t * .8) * .006 : 0)));
      S.eyeW.forEach(e => e.scale.setScalar(.001 + (wide || (hit && alive) ? .05 : 0)));
      const singing = ultBarrage || (mine && ct > cfg.typeStart);
      if (singing) S.mouth.scale.set(.07, .05 + Math.abs(Math.sin(t * .5)) * .05, .02);
      else if (chug) S.mouth.scale.set(.05, .02, .014);
      else if (info.gest === 'sports' || mid === 'yarn_your_turnips' || f.state === 'attack') S.mouth.scale.set(.07, .04 + Math.abs(Math.sin(t * .7)) * .04, .02);
      else if (hit || info.sick) S.mouth.scale.set(.04, .035, .016);
      else S.mouth.scale.set(.06, .018, .014);
      S.green.material.opacity += ((info.sick ? .28 : 0) - S.green.material.opacity) * .1;
      /* ---- props ---- */
      S.beer.visible = false;                                                                                  // no drinking (character revisions)
      const flail = mid === 'yarn_your_turnips';
      S.yarn.visible = alive && (flail || info.gest === 'yarn' || (f.state === 'neutral' && lvl >= 1 && !info.win) || info.taunt >= 0);
      if (flail) S.yarn.scale.setScalar(.34 + .22 * ((f.act && f.act.frac) || 0));          // an OVERSIZED yarn ball on the flail, bigger with the charge
      if (S.yarn.visible && !flail) { S.yarn.scale.setScalar(.11 + lvl * .025); if (lvl >= 3 && t % 4 === 0) { S.yarn.getWorldPosition(_v); fx.burst(_v.x, _v.y, _v.z, 1, { color: [C.YARN2, C.YARN, 0xffffff], speed: .8, up: .4, size: .06, life: .5, grav: 0, spread: .8 }); } }
      /* ---- the speaker (overhead during the cutscene, set down for the barrage), concert lighting + beat pulse ---- */
      const spkOn = alive && ((mine && ct >= cfg.speakerAt) || ultBarrage);
      S.speaker.visible = !!spkOn;
      if (spkOn) {
        const raise = mine ? (ct < cfg.beerAt ? ease(clamp((ct - cfg.speakerAt) / 26, 0, 1)) : 1) : 0, pulse = Math.max(0, 1 - ((t - K.ult.beatT) / 12));
        const h = mine ? lerp(.7, 3.1 * scl, raise) : .62, back = mine ? 0 : -.9 * scl;
        S.speaker.position.set(x + Math.sin(ang) * (mine ? .0 : back), y + h + (mine ? 0 : .0), z + Math.cos(ang) * (mine ? .0 : back)); S.speaker.rotation.y = ang; S.speaker.scale.setScalar((mine ? 1.0 : 1.1) * (1 + .08 * pulse));
        S.speaker.children[1].scale.setScalar(.26 * (1 + .15 * pulse)); S.speaker.children[4].material.opacity = .2 + .5 * pulse;
      }
      if (K.ult.owner === f.id) { K.ult.on = spkOn || m.frame - K.ult.last < 4; }
      const lk = mine ? clamp((ct - cfg.lightsFrom) / 40, 0, 1) : (ultBarrage ? 1 : 0), bp = Math.max(0, 1 - ((t - K.ult.beatT) / 10)); S.lk = (S.lk || 0) + (lk - (S.lk || 0)) * .12; if (S.lk < .004) S.lk = 0;
      lights(S, scene, S.lk, bp);
      if (S.lk > .1) { S.spot.position.set(x, 8, z); }
      if (spkOn && t % 14 === 0 && (mine || ultBarrage)) fx.ring('sphere', x, y + 1.2, z, 0xff4a52, .6, 2.2, .35, .3);
      /* ---- sports icon: a clear tell above his head while a sport is being picked ---- */
      S.icon.visible = alive && S.iconT > 0; if (S.iconT > 0) { S.iconT--; S.icon.position.set(x, y + 2.9 * scl, z); const s = .9 + .15 * Math.sin(t * .4); S.icon.scale.set(s, s, 1); }
      /* ---- DUI: the cartoon bumper car shows while the move runs; it falls apart at the end (cosmetic) ---- */
      const riding = mid === 'dui_express' || mid === 'air_dui' || (mv && mv.ability === 'dui_express');
      S.car.visible = false;                                                                                   // the bumper car is retired (no DUI)
      if (riding) { S.car.position.set(x, y + .02, z); S.car.rotation.set(0, ang, Math.sin(t * .6) * .06); S.car.scale.setScalar(scl); if (t % 3 === 0) fx.burst(x - Math.sin(ang) * .6, y + .2, z - Math.cos(ang) * .6, 1, { color: [0xcccccc, 0xffffff], speed: .8, size: .2, life: .4, grav: -.2 }); }
      /* ---- spawn: a bumper car pulls in, he hops out ---- */
      if (S.spawnT > 0 && alive) { S.spawnT--; const q = S.spawnT / 90; S.car.visible = false; S.car.position.set(x, y + .02, z); S.car.rotation.y = ang + (1 - q) * .5; S.car.scale.setScalar(scl * (1 + .3 * (1 - q))); rig.upper.position.y += Math.abs(Math.sin(q * 14)) * .12 * (q < .4 ? 1 : 0); if (t % 3 === 0) fx.burst(x, y + .1, z, 2, { color: [C.RED2, C.GOLD, 0xffffff], speed: 2, up: 2, size: .08, life: .5, grav: 6 }); }
      /* ---- ult-ready: corn falls out of his pockets ---- */
      const rdy = alive && f.ultReady && !f.ultActive && !mine;
      S.kern.forEach((o, i) => { o.visible = rdy; if (!rdy) return; const q = ((t * .02 + i * .1) % 1); o.position.set(x + (i % 2 ? .22 : -.22) * Math.cos(i), y + .55 * scl - q * .55, z + .2 * Math.sin(i * 2)); o.scale.setScalar(.04 + (i % 3) * .008); });
      /* ---- celebrations: a small burst of confetti on fist pumps / touchdowns ---- */
      if (alive && info.pump && t % 6 === 0) fx.burst(x, y + 2.4 * scl, z, 2, { color: [C.RED2, C.GOLD, 0xffffff], speed: 2, up: 2, size: .08, life: .6, grav: 5 });
      if (alive && info.win && t % 4 === 0) fx.burst(x, y + 2.6, z, 3, { color: [C.RED2, C.GOLD, 0xffffff, C.CORN], speed: 3, up: 3, size: .1, life: 1, grav: 4 });
      /* ---- defeat: tangled in his own yarn ---- */
      S.tang.visible = false;
      if (!alive && S.def.t >= 0) {
        const d = S.def; d.t++;
        if (d.t > 400) { S.def = { t: -1 }; rig.bodyMat.color.copy(S.bodyBase); rig.group.scale.setScalar(scl); rig.group.visible = true; }
        else {
          const A_ = m.arena, r = Math.hypot(S.last.x, S.last.z), lim = A_.radius - 1.6, sc = r > lim ? lim / r : 1, gx = S.last.x * sc, gz = S.last.z * sc, q = ease(clamp(d.t / 26, 0, 1));
          rig.group.visible = d.t < 380; rig.group.rotation.set(-q * 1.45, S.last.ang, 0); rig.group.position.set(gx, .22 * q, gz); rig.group.scale.setScalar(scl);
          rig.armL.rotation.set(2.6 * q, .3, 0); rig.armR.rotation.set(-2.0 * q, 0, -.4 * q); rig.legL.rotation.x = -.5 * q; rig.legR.rotation.x = .6 * q; rig.upper.rotation.set(0, 0, 0); rig.upper.position.y = HIP + LIFT; rig.headG.rotation.set(.3 * q, 0, .3 * q);
          S.tang.visible = d.t >= 8; S.tang.position.set(gx, 0, gz); S.tang.rotation.y = S.last.ang; S.tang.scale.set(.7, .7 * ease(clamp((d.t - 8) / 30, 0, 1)) + .001, .7);
          if (d.t === 26) fx.ring('ground', gx, .06, gz, C.RED2, .3, 2.2, .5, .5);
        }
      }
    }
  });
})();
