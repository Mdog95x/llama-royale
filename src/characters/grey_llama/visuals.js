/* ==== characters/grey_llama/visuals.js — Grey Llama's body, poses and per-fighter effects (BROWSER) ====
   Plugs into the shared registries (nothing in the shared renderer mentions Grey Llama):
     attackPoses  grey1 straight punch / grey2 elbow / grey3 shoulder, greyaxe, greyhose, greymilk, greysock (slide), greyjet, grey_air, greyguard (Fireproof)
                  r1..r4 (Absolute Rage), rslam (Shut Up Slam), rclap, rtruck, rleap, renough, rair
     animations   misophonia (cutscene: stillness, the chewing, the twitch, the clench, silence, the scream)
     poseHooks    idle (low / high Irritation, the tired idle with the socks), taunt (a milk drink, staring), victory (sits, drinks milk, listens to metal), the transformed idle / sprint / jump,
                  the Final Straw and the leap, ultimate-ready (an eye twitch and grey energy)
     charFx       grey firefighter clothing (dark pants, reflective stripes, suspenders, a helmet during certain abilities), the axe / hose / milk jug props, the socks (COSMETIC ONLY),
                  the twitching eye, the neutral face, the transformed form (a muscular grey-skinned model with torn clothes, grey-and-silver lightning), concert lighting, cracks, defeat
   Everything here is COSMETIC: the pose, the scale and the socks never change a hit shape or a control. The transformed collision body comes from the simulation (f.bodyR).
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.greyKit, C = K.C, ID = K.ID, PI = Math.PI, TAU = K.TAU, H = K.H;
  const { clamp, lerp, ease, out, part, parts, SPH, add } = K;
  const A = R.attackPoses;
  const q = (a, w, t) => ease(clamp((a.t - w) / t, 0, 1));

  /* ---------------------------------------------------------------- attack poses (normal) */
  A.grey1 = function (P, ph, p) {                 // a controlled straight punch
    P.rate = 1; P.lR = .35; P.lS = .15; P.legA = .3; P.legB = -.3;
    if (ph === 'w') { P.rR = lerp(.5, 1.2, ease(p)); P.twist = .15 * p; } else if (ph === 'a') { P.rR = lerp(1.2, H, out(p)); P.twist = lerp(.15, -.25, out(p)); P.lean = .14; } else { P.rR = lerp(H, .4, ease(p)); P.twist = lerp(-.25, 0, p); P.lean = lerp(.14, 0, p); }
  };
  A.grey2 = function (P, ph, p) {                 // an elbow strike across the body
    P.rate = 1; P.rR = .5; P.legA = .3; P.legB = -.3;
    if (ph === 'w') { P.lR = lerp(.6, 1.5, ease(p)); P.lS = lerp(.3, 1.0, ease(p)); P.twist = .4 * p; } else if (ph === 'a') { P.lR = 1.5; P.lS = lerp(1.0, -.6, out(p)); P.twist = lerp(.4, -.5, out(p)); P.lean = .16; } else { P.lR = lerp(1.5, .4, ease(p)); P.lS = lerp(-.6, .2, p); P.twist = lerp(-.5, 0, p); }
  };
  A.grey3 = function (P, ph, p) {                 // the launching shoulder strike: the whole body leans in
    P.rate = .9; P.lR = P.rR = .5; P.legA = .5; P.legB = -.5;
    if (ph === 'w') { P.lean = lerp(0, -.2, ease(p)); P.twist = .5 * p; P.hip = -.05 * p; } else if (ph === 'a') { P.lean = lerp(-.2, .65, out(p)); P.twist = lerp(.5, -.4, out(p)); P.hip = -.12; P.legA = .7; P.legB = -.2; } else { P.lean = lerp(.65, 0, ease(p)); P.twist = lerp(-.4, 0, p); }
  };
  A.greyaxe = function (P, ph, p) {               // the Firefighter's Axe: a high, slow, READABLE windup, a wide sweeping swing, a vulnerable recovery
    P.rate = .8; P.legA = .35; P.legB = -.35;
    if (ph === 'w') { P.lR = P.rR = lerp(.7, 2.9, ease(p)); P.lS = .1; P.rS = -.1; P.lean = -.3 * ease(p); P.twist = .5 * p; P.sway = Math.sin(p * 20) * .01; }
    else if (ph === 'a') { P.lR = P.rR = lerp(2.9, .9, out(p)); P.twist = lerp(.5, -.9, out(p)); P.lean = lerp(-.3, .5, out(p)); P.hip = -.12; }
    else { P.lR = P.rR = lerp(.9, .3, ease(p)); P.twist = lerp(-.9, 0, p); P.lean = lerp(.5, .05, ease(p)); P.sway = Math.sin(p * 6) * .03; }
  };
  A.greyhose = function (P, ph, p, a) {           // Fire Hose: both hands on the nozzle, braced against the pressure
    const t = a.t; P.rate = .7; P.lR = P.rR = 1.35; P.lS = .12; P.rS = -.12; P.legA = .45; P.legB = -.45; P.lean = -.12; P.hip = -.06; P.headX = .05;
    if (t > (a.move && a.move.windup) || 0) P.sway = Math.sin(t * 1.9) * .02;
  };
  A.greymilk = function (P, ph, p, a) {           // Got Milk?: a long drink, the head tipped back, a perfectly neutral stare
    const t = a.t, win = (a.move && a.move.windup) || 40; P.rate = .5; P.legA = .15; P.legB = -.15; P.rR = .3;
    if (t < win) { const k = ease(clamp(t / 14, 0, 1)); P.lR = lerp(.4, 2.3, k); P.lS = .15; P.headX = -.35 * k; P.lean = -.1 * k; P.sway = Math.sin(t * .3) * .01; }
    else { const k = clamp((t - win) / 10, 0, 1); P.lR = lerp(2.3, 1.1, out(k)); P.lS = lerp(.15, .5, k); P.headX = lerp(-.35, 0, k); P.lean = lerp(-.1, .12, out(k)); }       // winds up and THROWS the empty jug
  };
  A.greysock = function (P, ph, p, a) {           // Half-Off Socks: a low slide, one leg out in front
    P.rate = .9; P.drop = -.5; P.hip = -.35; P.legA = 1.2; P.legB = -.5; P.lean = -.45; P.lR = .7; P.rR = 1.0; P.lS = .8; P.rS = -.3;
    if (ph === 'r') { const k = ease(p); P.drop = lerp(-.5, 0, k); P.hip = lerp(-.35, 0, k); P.lean = lerp(-.45, 0, k); P.legA = lerp(1.2, .1, k); P.legB = lerp(-.5, -.1, k); }
  };
  A.greyjet = function (P, ph, p, a) {            // Emergency Response: the hose braced behind, the body a rocket
    const t = a.t; P.rate = .6; P.lR = P.rR = -.9; P.lS = .3; P.rS = -.3; P.lean = lerp(.2, .95, ease(clamp(t / 8, 0, 1))); P.legA = -.6; P.legB = -.7; P.headX = .2; P.hip = -.05;
  };
  A.grey_air = function (P, ph, p) {              // an aerial ladder swing: a wide overhead arc
    P.rate = 1.1; P.lR = P.rR = 1.8; P.lS = .2; P.rS = -.2; P.legA = .5; P.legB = .1; P.lean = .15;
    if (ph === 'w') { P.lR = P.rR = lerp(.7, 2.9, p); } else if (ph === 'a') { P.lR = P.rR = lerp(2.9, .8, out(p)); P.lean = .4; } else { P.lR = P.rR = lerp(.8, .3, ease(p)); }
  };
  A.greyguard = function (P, ph, p, a) {          // Fireproof: braced behind a large shield, shoulders squared
    P.rate = .5; P.lR = P.rR = 1.75; P.lS = -.3; P.rS = .3; P.lean = -.08; P.hip = -.14; P.legA = .35; P.legB = -.35; P.headX = .05; P.sway = Math.sin(a.t * .4) * .01;
  };

  /* ---------------------------------------------------------------- attack poses (transformed) */
  A.r1 = function (P, ph, p) { P.rate = 1; P.lR = H; P.lS = -.1; P.rR = .6; P.rS = -.6; P.legA = .4; P.legB = -.4; if (ph === 'w') { P.lR = lerp(.6, 1.7, ease(p)); P.twist = .4 * p; } else if (ph === 'a') { P.lR = lerp(1.7, H, out(p)); P.twist = lerp(.4, -.5, out(p)); P.lean = .3; } else { P.lR = lerp(H, .5, ease(p)); P.twist = lerp(-.5, 0, p); P.lean = lerp(.3, .1, p); } };
  A.r2 = function (P, ph, p) { P.rate = 1; P.rR = H; P.rS = .1; P.lR = .6; P.lS = .6; P.legA = .4; P.legB = -.4; if (ph === 'w') { P.rR = lerp(.6, 1.7, ease(p)); P.twist = -.4 * p; } else if (ph === 'a') { P.rR = lerp(1.7, H, out(p)); P.twist = lerp(-.4, .5, out(p)); P.lean = .32; } else { P.rR = lerp(H, .5, ease(p)); P.twist = lerp(.5, 0, p); P.lean = lerp(.32, .1, p); } };
  A.r3 = function (P, ph, p) { P.rate = .9; P.legA = .35; P.legB = -.35; if (ph === 'w') { P.lR = P.rR = lerp(.6, 2.9, ease(p)); P.lean = -.3 * p; } else if (ph === 'a') { P.lR = P.rR = lerp(2.9, .5, out(p)); P.lean = lerp(-.3, .6, out(p)); P.hip = -.15; } else { P.lR = P.rR = lerp(.5, .3, p); P.lean = lerp(.6, .1, ease(p)); } };
  A.r4 = function (P, ph, p) { P.rate = .9; P.legA = .5; P.legB = -.4; P.lS = .3; if (ph === 'w') { P.rR = lerp(.2, -.5, ease(p)); P.lean = .3 * p; P.hip = -.15 * p; P.lR = .5; } else if (ph === 'a') { P.rR = lerp(-.5, 2.8, out(p)); P.lean = lerp(.3, -.35, out(p)); P.hip = -.1; P.lR = .8; } else { P.rR = lerp(2.8, .4, ease(p)); P.lean = lerp(-.35, 0, p); P.lR = .5; } };
  A.rslam = function (P, ph, p) { P.rate = .6; P.legA = .3; P.legB = -.3; if (ph === 'w') { P.lR = P.rR = lerp(.5, 3.0, ease(p)); P.lean = -.4 * ease(p); P.headX = -.15 * p; } else if (ph === 'a') { P.lR = P.rR = lerp(3.0, .3, out(p)); P.lean = lerp(-.4, .75, out(p)); P.hip = -.2; P.drop = -.12; P.headX = .2; } else { P.lR = P.rR = lerp(.3, .35, p); P.lean = lerp(.75, 0, ease(p)); P.hip = lerp(-.2, 0, p); } };
  A.rclap = function (P, ph, p, a) { const t = a.t, w = (a.move && a.move.windup) || 12; P.rate = .8; P.legA = .3; P.legB = -.3; if (t < w) { P.lR = P.rR = lerp(.6, 1.4, ease(t / w)); P.lS = lerp(.4, 1.3, ease(t / w)); P.rS = -P.lS; P.lean = -.1; } else { const k = clamp((t - w) / 5, 0, 1); P.lR = P.rR = 1.4; P.lS = lerp(1.3, -.15, out(k)); P.rS = -P.lS; P.lean = lerp(-.1, .3, out(k)); } };
  A.rtruck = function (P, ph, p, a) { const t = a.t, w = (a.move && a.move.windup) || 34; P.rate = .5; P.legA = .4; P.legB = -.4; if (t < w) { const k = ease(t / w); P.lR = P.rR = lerp(.5, 3.0, k); P.lS = .25; P.rS = -.25; P.lean = -.3 * k; P.headX = -.1 * k; } else { const k = clamp((t - w) / 8, 0, 1); P.lR = P.rR = lerp(3.0, 1.0, out(k)); P.lean = lerp(-.3, .5, out(k)); P.hip = -.12 * k; } };
  A.rleap = function (P, ph, p, a) { const t = a.t, w = (a.move && a.move.windup) || 10; P.rate = .8; if (t < w) { P.hip = -.3 * ease(t / w); P.drop = -.3 * ease(t / w); P.legA = .9; P.legB = .9; P.lR = P.rR = .4; P.lean = .3; } else { P.lR = P.rR = 2.4; P.lS = .3; P.rS = -.3; P.legA = .5; P.legB = .1; P.lean = .2; } };
  A.renough = function (P, ph, p, a) { P.rate = .6; P.lR = P.rR = 1.9; P.lS = -.2; P.rS = .2; P.lean = -.1; P.hip = -.16; P.legA = .4; P.legB = -.4; P.headX = -.25; P.sway = Math.sin(a.t * .8) * .03; };
  A.rair = function (P, ph, p) { P.rate = .9; P.lR = P.rR = 1.4; P.lS = P.rS = 1.2; P.legA = .5; P.legB = -.5; P.spin = ph === 'w' ? 0 : ph === 'a' ? p * TAU : TAU; if (ph === 'r') { P.lR = P.rR = lerp(1.4, .3, p); } };

  /* ---------------------------------------------------------------- the cutscene (lines up with the pure timeline) */
  R.animations.register('misophonia', (t, def) => {
    const c = def.ultimate.cutscene, P = { rate: .4, legA: .05, legB: -.05, rR: .2, rS: .1, lR: .2, lS: .1, hideHeld: false };
    if (t < c.twitchAt) { P.sway = Math.sin(t * .1) * .004; }                                                                    // perfectly, completely still
    else if (t < c.clenchAt) { const k = ease(clamp((t - c.twitchAt) / 14, 0, 1)); P.headZ = Math.sin(t * 1.6) * .04 * k; P.lS = .1 + .15 * k; P.rS = -.1 - .15 * k; }      // the eye twitch
    else if (t < c.silenceAt) { const k = ease(clamp((t - c.clenchAt) / 10, 0, 1)); P.lR = P.rR = lerp(.2, .75, k); P.lS = lerp(.1, .35, k); P.rS = -P.lS; P.lean = .12 * k; P.headX = .16 * k; P.sway = Math.sin(t * 1.5) * .03 * k; P.headZ = Math.sin(t * 2.2) * .03 * k; }   // fists clench; he trembles
    else if (t < c.transformAt) { P.lR = P.rR = .75; P.lS = .35; P.rS = -.35; P.lean = .12; P.headX = .1; P.sway = Math.sin(t * .4) * .006; }                 // the silence
    else { const k = ease(clamp((t - c.transformAt) / 10, 0, 1)); P.lR = P.rR = lerp(.75, .9, k); P.lS = lerp(.35, 1.3, k); P.rS = -P.lS; P.lean = lerp(.12, -.35, k); P.headX = lerp(.1, -.55, k); P.legA = .3; P.legB = -.3; P.sway = Math.sin(t * 2.4) * .05; }   // the scream
    return P;
  });

  /* ---------------------------------------------------------------- idle / taunt / victory / the form / the finale */
  R.poseHooks.register(ID, (P, { rig, f, def, m }) => {
    const t = m.frame, S = rig.fxState; if (!S) return false; const p = f.p || {}, lvl = K.lvlOf(f), rage = f.form === 'rage';
    const info = S.pose = { win: false, taunt: -1, tired: false, ready: false, strawStill: false, leap: false, sit: false };
    if (f.state === 'ult') {                                                                                                   // the Final Straw -> the leap
      const F = def.ultimate.finale, u = F.total - f.ult;
      if (u < F.leapAt) { info.strawStill = true; P.rate = .3; P.lR = P.rR = .5; P.lS = .45; P.rS = -.45; P.lean = .1; P.headX = u > F.pauseAt ? -.1 : .1; P.sway = Math.sin(t * 3) * .012; }
      else { info.leap = true; P.rate = .4; P.lR = P.rR = 2.9; P.lS = .2; P.rS = -.2; P.lean = -.2; P.legA = .4; P.legB = -.4; P.headX = -.3; }
      return true;
    }
    if (K.isWinner(m, f)) {                                                                                                    // victory: sits, drinks milk, listens to metal
      info.win = true; info.sit = true; const k = S.winT = (S.winT || 0) + 1; P.rate = .4; P.drop = -.55; P.hip = -.4; P.legA = P.legB = 1.45; P.lean = .08; P.lS = .15; P.rS = -.15;
      const cyc = k % 160; if (cyc < 80) { const j = ease(clamp(cyc / 14, 0, 1)) * (1 - ease(clamp((cyc - 66) / 14, 0, 1))); P.lR = lerp(.5, 2.3, j); P.headX = -.3 * j; } else { P.lR = .5; P.headX = Math.sin(t * .35) * .1; }
      P.rR = .5; P.sway = Math.sin(t * .35) * .03; return true;
    } else S.winT = 0;
    if (f.tauntT > 0) {                                                                                                         // taunt: drinks milk while staring
      const total = def.taunt ? def.taunt.frames : 130, k = 1 - f.tauntT / total; info.taunt = k; P.rate = .4; const j = ease(clamp(k / .2, 0, 1)) * (1 - ease(clamp((k - .75) / .2, 0, 1))); P.lR = lerp(.4, 2.3, j); P.headX = -.3 * j; P.rR = .35; return true;
    }
    if (f.state === 'neutral' && f.ground && Math.hypot(f.vx, f.vz) < .012 && !(f.respawnT > 0)) {
      info.ready = f.meter >= 100 && !f.ultActive;
      if (rage) { P.rate = .6; P.lR = P.rR = .3; P.lS = .75; P.rS = -.75; P.lean = .22; P.headX = .12; P.legA = .15; P.legB = -.15; P.sway = Math.sin(t * .9) * .03; return true; }          // a heaving, hunched stance
      P.rate = .45; P.legA = .06; P.legB = -.06; P.lR = P.rR = .3; P.lS = .12; P.rS = -.12; P.sway = Math.sin(t * 1.1) * .01;
      if (f.dmg >= 100) { info.tired = true; P.lean = .13; P.headX = .22; P.rate = .3; P.lR = P.rR = .15; P.sway = Math.sin(t * .5) * .02; }                   // tired: shoulders down; the socks sag
      else if (lvl >= 3) { P.lean = .08; P.lR = P.rR = .7; P.lS = .3; P.rS = -.3; P.sway = Math.sin(t * 3.1) * .012; P.headZ = Math.sin(t * 2.3) * .03; }            // fists tight, trembling
      else if (lvl === 2) { P.lean = .05; P.lR = P.rR = .45; P.lS = .2; P.rS = -.2; P.headZ = Math.sin(t * 1.7) * .015; }
      else if (lvl === 0) { P.lean = .02; P.headX = .02; }
      if (info.ready) { P.rR = .5; P.headZ = Math.sin(t * 1.9) * .035; }
      return true;
    }
    return false;
  });
  R.posePost.register(ID, (P, { f, m, rig }) => {
    const S = rig.fxState; if (!S) return; if (S.pose) { S.pose.win = false; S.pose.taunt = -1; }
    const sp = Math.hypot(f.vx, f.vz), rage = f.form === 'rage';
    if (f.state === 'neutral' && f.ground && sp > .012) { P.lean += f.sprinting ? (rage ? .3 : .12) : .04; if (rage) { P.lR = f.sprinting ? 1.1 : .6; P.rR = f.sprinting ? -.6 : .6; P.lS = .6; P.rS = -.6; } }
    if (!f.ground && f.state === 'neutral') { if (rage) { P.lR = P.rR = 1.6; P.lS = P.rS = .6; P.legA = .5; P.legB = .2; P.lean = .1; } else { P.lR = P.rR = .9; P.lS = .4; P.rS = -.4; P.legA = .4; P.legB = .1; } }
  });

  /* ---------------------------------------------------------------- per-fighter extras */
  function lights(S, scene, k) {                                                          // a subtle concert tint (arena boundaries and opponents stay clearly visible); restored exactly
    if (!S.tint && k <= 0) return; if (!scene.background || !scene.background.clone) return;
    if (!S.tint) S.tint = { bg: scene.background.clone(), fog: scene.fog ? scene.fog.color.clone() : null };
    const T = S.tint, kk = clamp(k, 0, 1);
    scene.background.copy(T.bg).lerp(S.tintBg, kk * .35); if (scene.fog && T.fog) scene.fog.color.copy(T.fog).lerp(S.tintFog, kk * .3);
    if (k <= 0) { scene.background.copy(T.bg); if (scene.fog && T.fog) scene.fog.color.copy(T.fog); S.tint = null; }
  }
  const MUSC = [['sph', C.SKIN, .56, .5, .42, 0, .72, 0], ['sph', C.SKIN, .22, .22, .22, .46, .98, 0], ['sph', C.SKIN, .22, .22, .22, -.46, .98, 0], ['sph', C.SKIN2, .3, .2, .1, .18, .88, .3], ['sph', C.SKIN2, .3, .2, .1, -.18, .88, .3], ['box', C.SKIN2, .4, .3, .06, 0, .46, .36]];

  R.charFx.register(ID, {
    init({ rig, def, scene }) {
      const bw = def.appearance.widthMul, S = { pose: {}, def: { t: -1 }, last: { x: 0, y: 0, z: 0, ang: 0 }, spawnT: 0, formK: 1, grow: 0, shrinkT: 0, glowT: 0, twitchT: 0, bolts: [], cracks: [], ci: 0, wasRage: false, lk: 0, tint: null };
      const headG = rig.headG, armL = rig.armL, armR = rig.armR;
      /* the grey jacket, reflective stripes, suspenders, a coiled hose on the back */
      S.jacket = parts([['cyl', C.GREY, bw * .5, .5, .31, 0, .58, 0], ['cyl', C.STRIPE, bw * .505, .035, .315, 0, .46, 0], ['cyl', C.STRIPE2, bw * .505, .03, .315, 0, .5, 0], ['cyl', C.STRIPE, bw * .505, .035, .315, 0, .72, 0],
        ['box', C.SUSP, .06, .6, .03, .14, .62, .3], ['box', C.SUSP, .06, .6, .03, -.14, .62, .3], ['box', C.STRIPE, .05, .6, .03, .24, .55, .3], ['box', C.STRIPE, .05, .6, .03, -.24, .55, .3], ['tor', C.STRIPE, .26, .26, .26, 0, .55, -.34, 0, 0, 0]], rig.upper);
      /* the transformed body: a muscular torso and shoulders, torn clothes. Hidden until the form is on. */
      S.musc = parts(MUSC, new THREE.Group()); S.musc.visible = false; rig.upper.add(S.musc);
      S.torn = parts([['box', C.GREY, .1, .5, .05, .4, .5, .26, 0, 0, .2], ['box', C.GREY, .08, .4, .05, -.4, .5, .26, 0, 0, -.25], ['box', C.STRIPE, .3, .03, .04, .3, .46, .3, 0, 0, .3], ['box', C.SUSP, .05, .5, .03, .12, .6, .34], ['box', C.SUSP, .05, .4, .03, -.18, .55, .34, 0, 0, .3]], new THREE.Group()); S.torn.visible = false; rig.upper.add(S.torn);
      [rig.legL, rig.legR].forEach(l => parts([['cyl', C.PANTS, .17, .34, .17, 0, -.2, 0], ['box', C.DARK, .15, .08, .24, 0, -.5, .06]], l));
      /* the socks: COSMETIC. They sit halfway down the ankle and droop more when he is tired. They never touch movement or controls. */
      S.socks = [rig.legL, rig.legR].map((l, i) => { const g = parts([['cyl', C.SOCK, .135, .09, .135, 0, 0, 0], ['cyl', C.SOCK2, .15, .025, .15, 0, .05, 0]], new THREE.Group()); g.position.set(0, -.4, 0); l.add(g); return g; });
      [armL, armR].forEach(a => parts([['cyl', C.GREY, .11, .22, .11, 0, -.12, 0], ['cyl', C.STRIPE, .115, .02, .115, 0, -.2, 0], ['sph', C.DARK, .075, .07, .075, 0, -.4, .02]], a));
      /* the face: neutral by default (the mouth is a flat line); the eye twitch and the glow are overlays */
      S.mouth = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: 0x2b1d1d })); S.mouth.position.set(0, .035, .226); S.mouth.scale.set(.07, .01, .012); headG.add(S.mouth);
      S.eyes = [-1, 1].map(s => { const e = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); e.position.set(.085 * s, .105, .2); e.scale.set(.045, .05, .02); headG.add(e); return e; });
      S.helmet = K.helmet(); S.helmet.position.y = .22; S.helmet.visible = false; headG.add(S.helmet);
      S.phones = parts([['tor', C.DARK, .22, .22, .22, 0, .12, 0, PI / 2, 0, 0], ['sph', C.DARK, .06, .09, .09, .22, .06, 0], ['sph', C.DARK, .06, .09, .09, -.22, .06, 0]], new THREE.Group()); S.phones.visible = false; headG.add(S.phones);
      /* props */
      S.axe = K.axe(1); S.axe.position.set(0, -.45, .12); S.axe.rotation.x = H; S.axe.visible = false; armR.add(S.axe);
      S.hose = K.hose(1); S.hose.position.set(0, -.45, .15); S.hose.visible = false; armR.add(S.hose);
      S.jug = K.jug(1.2); S.jug.position.set(0, -.42, .1); S.jug.visible = false; armL.add(S.jug);
      S.glow = new THREE.Mesh(SPH(), add(C.SILVER, 0)); S.glow.scale.set(.8, 1.2, .8); S.glow.position.y = .6; rig.group.add(S.glow);
      /* grey-and-silver lightning (Complete Rage): thin flickering bars */
      for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(K.BOX(), add(i % 2 ? C.SILVER : C.GREY2, .0)); b.scale.set(.04, 1.2, .04); b.visible = false; rig.group.add(b); S.bolts.push(b); }
      /* cracks left by the ground impacts: a small pool of flat dark stars */
      for (let i = 0; i < 6; i++) { const g = new THREE.Group(); for (let k = 0; k < 5; k++) g.add(part(['box', 0x15181b, .08, .02, 1.2 + (k % 3) * .5, 0, 0, 0, 0, k * 1.256, 0])); g.visible = false; scene.add(g); S.cracks.push({ g, t: 0 }); }
      S.sockG = parts([['cyl', C.SOCK, .13, .07, .13, 0, .05, 0, 0, 0, PI / 2], ['cyl', C.SOCK, .13, .07, .13, .5, .05, .2, 0, 1, PI / 2]], new THREE.Group()); S.sockG.visible = false; scene.add(S.sockG);
      S.spotA = new THREE.PointLight(0xffffff, 0, 34); S.spotB = new THREE.PointLight(0xff2a2a, 0, 34); S.spotA.position.set(0, 8, 0); S.spotB.position.set(0, 8, 0); scene.add(S.spotA); scene.add(S.spotB);
      S.tintBg = new THREE.Color(0x14161a); S.tintFog = new THREE.Color(0x2a2224); S.bodyBase = rig.bodyMat.color.clone(); S.skinCol = new THREE.Color(C.SKIN);
      S.armBase = { l: armL.scale.clone(), r: armR.scale.clone(), ll: rig.legL.scale.clone(), lr: rig.legR.scale.clone(), hd: headG.scale.clone() };
      return S;
    },
    dispose({ rig, scene }) {
      const S = rig.fxState; if (!S) return;
      [S.spotA, S.spotB, S.sockG].concat(S.cracks.map(c => c.g)).forEach(o => o && scene.remove(o));
      if (S.tint) { scene.background.copy(S.tint.bg); if (scene.fog && S.tint.fog) scene.fog.color.copy(S.tint.fog); S.tint = null; }
      rig.bodyMat.color.copy(S.bodyBase);
    },
    frame(ctx) {
      const { rig, state: S, def, f, m, fx, scene, x, y, z, ang, scl, cut, alive, evs } = ctx, t = m.frame, mine = !!cut && cut.owner === f.id, cfg = def.ultimate.cutscene, p = f.p || {}, lvl = K.lvlOf(f);
      const info = mine ? {} : (S.pose || {}), mv = f.state === 'attack' && f.act && f.act.move, mid = mv ? mv.id : '', rage = f.form === 'rage', ct = mine ? cut.t : -1;
      for (const ev of evs) if (ev.id === f.id || ev.owner === f.id) {
        switch (ev.type) {
          case 'grey_twitch': S.twitchT = 220; break;
          case 'grey_glow': S.glowT = 200; break;
          case 'grey_transform': S.grow = 1; S.shrinkT = 0; S.glowT = 0; break;
          case 'grey_shrink': S.shrinkT = ev.frames || 70; break;
          case 'form_end': S.shrinkT = 24; S.glowT = 0; break;
          case 'axe_pull': S.axeT = (ev.frames || 28) + 24; break;
          case 'hose_pull': S.hoseT = (ev.frames || 10) + 70; break;
          case 'jet_pull': S.hoseT = (ev.frames || 8) + 34; break;
          case 'milk_pull': S.milkT = (ev.frames || 40) + 26; break;
          case 'grey_after_milk': S.milkT = 60; break;
          case 'spawn': case 'respawn': S.def = { t: -1 }; S.spawnT = 40; S.winT = 0; rig.bodyMat.color.copy(S.bodyBase); S.sockG.visible = false; fx.burst(x, y + 1, z, 16, { color: [C.GREY, C.GREY2, C.WHITE], speed: 3, up: 2.5, size: .14, life: .5, grav: 2 }); break;
          case 'eliminated': S.def = { t: 0 }; break;
          case 'ko': if (f.stocks > 0) S.def = { t: -1 }; break;
          case 'hit': break;
        }
      }
      for (const ev of evs) if (ev.type === 'hit' && ev.attacker === f.id && (ev.fx === 'grey_slam' || ev.fx === 'grey_r3' || ev.fx === 'grey_slam_final' || ev.fx === 'grey_truck')) crack(S, ev.x, ev.z, ev.fx === 'grey_slam_final' ? 2.4 : 1.2);
      for (const ev of evs) if ((ev.type === 'grey_impact' || ev.type === 'leap_land') && (ev.id === f.id)) crack(S, ev.x != null ? ev.x : x, ev.z != null ? ev.z : z, ev.type === 'grey_impact' ? 3 : 1.6);
      if (alive && f.y > -2.5) { S.last.x = x; S.last.y = y; S.last.z = z; S.last.ang = ang; }
      for (const k of ['axeT', 'hoseT', 'milkT', 'spawnT', 'twitchT', 'glowT']) if (S[k] > 0) S[k]--;
      for (const c of S.cracks) if (c.t > 0) { c.t--; c.g.visible = c.t > 0; if (c.t < 60) c.g.scale.setScalar(Math.max(.01, c.t / 60) * c.s); }
      /* ---- props ---- */
      const hoseUse = mid === 'fire_hose' || mid === 'emergency_response' || S.hoseT > 0;
      S.axe.visible = alive && !rage && (mid === 'firefighters_axe' || mid === 'ladder_swing' || S.axeT > 0 || S.spawnT > 0);
      S.hose.visible = alive && !rage && hoseUse; S.helmet.visible = alive && !rage && (hoseUse || mid === 'half_off_socks' || mid === 'fireproof' || !!info.strawStill && false);
      S.jug.visible = alive && !rage && (mid === 'got_milk' || S.milkT > 0 || info.taunt >= 0 || (info.win && (S.winT || 0) % 160 < 80));
      S.phones.visible = alive && !!info.win;
      /* ---- the form: size, skin, muscle, torn clothes ---- */
      const B = rage ? def.forms.rage.body : null, want = rage ? B.scale : 1;
      const rate = rage ? (want - S.formK) * .14 : (S.shrinkT > 0 ? (1 - S.formK) / Math.max(1, S.shrinkT) * 1.3 : (1 - S.formK) * .2);
      S.formK += rate; if (Math.abs(S.formK - want) < .004) S.formK = want;
      rig.group.scale.setScalar(scl * S.formK);
      S.jacket.visible = !rage; S.musc.visible = rage; S.torn.visible = rage;
      const sk = rage ? 1 : 0; if (S.skin !== sk) { S.skin = sk; if (rage) rig.bodyMat.color.copy(S.skinCol); else rig.bodyMat.color.copy(S.bodyBase); }
      const bulk = rage ? 1.55 : 1; rig.armL.scale.set(S.armBase.l.x * bulk, S.armBase.l.y, S.armBase.l.z * bulk); rig.armR.scale.set(S.armBase.r.x * bulk, S.armBase.r.y, S.armBase.r.z * bulk);
      rig.legL.scale.set(S.armBase.ll.x * (rage ? 1.35 : 1), S.armBase.ll.y, S.armBase.ll.z * (rage ? 1.35 : 1)); rig.legR.scale.set(S.armBase.lr.x * (rage ? 1.35 : 1), S.armBase.lr.y, S.armBase.lr.z * (rage ? 1.35 : 1));
      /* ---- the socks (cosmetic): halfway down, lower still when tired; they sag and bunch */
      const droop = alive ? (info.tired || f.dmg >= 100 ? 1 : rage ? .6 : .55) : 0;
      S.socks.forEach((s, i) => { s.position.y = -.4 - .04 * droop; s.rotation.z = (i ? -1 : 1) * .12 * droop; s.scale.y = 1 + .5 * droop; s.visible = alive && !(!alive); });
      /* ---- the face ---- */
      const wide = rage || (!!mine && ct >= cfg.transformAt) || (mid === 'got_milk' ? false : f.state === 'hitstun');
      if (rage || (mine && ct >= cfg.transformAt)) S.mouth.scale.set(.11, .06, .02); else if (f.state === 'hitstun') S.mouth.scale.set(.05, .03, .016); else S.mouth.scale.set(.07, .01, .012);
      /* the eye twitch: a small repeated flick, more frequent as Irritation rises; a glow in the Final Straw */
      const tw = (S.twitchT > 0 || lvl >= 2 || info.ready) && alive && !rage, flick = tw && (t % (lvl >= 3 ? 16 : lvl === 2 ? 38 : 64)) < 3;
      rig.headG.rotation.z += flick ? Math.sin(t * 2) * .05 : 0;
      const eyeGlow = alive && (S.glowT > 0 || rage || (mine && ct >= cfg.clenchAt && ct < cfg.silenceAt)) ? (S.glowT > 0 && f.state === 'ult' ? 1 : rage ? .7 : .35) : 0;
      S.eyes.forEach(e => { e.material.opacity += (eyeGlow - e.material.opacity) * .2; e.material.color.setHex(f.state === 'ult' || S.glowT > 0 ? 0xffffff : rage ? 0xff4040 : 0xdfe4e8); e.visible = e.material.opacity > .02; });
      /* ---- aura / lightning by phase ---- */
      const ph = (p.ph != null ? p.ph : -1), complete = rage && (ph >= 1 || f.state === 'ult');
      const g = alive ? (rage ? .16 + Math.sin(t * .4) * .05 + (complete ? .12 : 0) : info.ready ? .12 + Math.sin(t * .3) * .05 : lvl >= 3 ? .08 + Math.sin(t * .6) * .03 : 0) : 0;
      S.glow.material.opacity += (g - S.glow.material.opacity) * .25; S.glow.visible = S.glow.material.opacity > .01; S.glow.scale.set(rage ? 1.0 : .8, rage ? 1.2 : 1.2, rage ? 1.0 : .8);
      S.bolts.forEach((b, i) => { const on = complete && alive && ((t + i * 5) % 6) < 3; b.visible = on; if (on) { const a = (t * .31 + i * 0.9), r = .7 + (i % 3) * .2; b.position.set(Math.cos(a) * r, .4 + ((t * 7 + i * 31) % 22) / 10, Math.sin(a) * r); b.rotation.set((i * 1.3 + t) % 3, a, (i * .7 + t * .5) % 3); b.material.opacity = .55; } });
      if (rage && alive && t % 3 === 0 && complete) fx.puff(x + (Math.random ? 0 : 0), y + 1.2 * S.formK, z, C.GREY2, .35, .25, 0);
      if (info.ready && alive && t % 14 === 0) fx.burst(x, y + 2.0 * scl, z, 2, { color: [C.SILVER, C.GREY2], speed: 1, up: 1.2, size: .1, life: .5, grav: -.5 });
      /* ---- concert lighting: the cutscene's last stretch, the transformed phases and the finale (moderate: arena edge and opponents remain visible) ---- */
      const light = (mine && ct >= cfg.lightsFrom) || (!!p.ultOn && (rage || f.state === 'ult')), pulse = .5 + .5 * Math.sin(t * (complete ? .5 : .25));
      S.lk += ((light ? 1 : 0) - S.lk) * .1; if (S.lk < .004) S.lk = 0; lights(S, scene, S.lk);
      if (S.lk > 0) { S.spotA.position.set(x + Math.cos(t * .03) * 7, 9, z + Math.sin(t * .03) * 7); S.spotB.position.set(x - Math.cos(t * .04) * 7, 9, z - Math.sin(t * .04) * 7); S.spotA.intensity = .9 * S.lk * pulse; S.spotB.intensity = (complete ? 1.1 : .7) * S.lk * (1 - pulse * .6); S.spotB.color.setHex(complete ? 0xff2a2a : 0xaab2b9); }
      else { S.spotA.intensity = 0; S.spotB.intensity = 0; }
      /* ---- spawn: carries the axe on his shoulder ---- */
      if (S.spawnT > 0 && alive) rig.group.scale.setScalar(scl * S.formK * (1 - S.spawnT / 40 * .2));
      /* ---- defeat: lies down; the socks come off ---- */
      if (!alive && S.def.t >= 0) {
        const d = S.def; d.t++;
        if (d.t > 260) { S.def = { t: -1 }; rig.bodyMat.color.copy(S.bodyBase); rig.group.scale.setScalar(scl); rig.group.visible = true; S.sockG.visible = false; S.socks.forEach(s => { s.visible = true; }); }
        else {
          const A_ = m.arena, r = Math.hypot(S.last.x, S.last.z), lim = A_.radius - 1.8, sc = r > lim ? lim / r : 1, gx = S.last.x * sc, gz = S.last.z * sc, k = ease(clamp(d.t / 24, 0, 1));
          rig.group.visible = d.t < 250; rig.group.rotation.set(-k * 1.5, S.last.ang, 0); rig.group.position.set(gx, lerp(0, .55, k), gz); rig.group.scale.setScalar(scl);
          rig.armL.rotation.set(1.6 * k, .3, 0); rig.armR.rotation.set(-1.2 * k, 0, -.4 * k); rig.legL.rotation.x = -.2 * k; rig.legR.rotation.x = .2 * k; rig.upper.rotation.set(0, 0, 0); rig.headG.rotation.set(.1 * k, 0, .2 * k);
          S.socks.forEach(s => { s.visible = d.t < 30; }); S.sockG.visible = d.t >= 30; S.sockG.position.set(gx + Math.sin(S.last.ang + 1.2) * 1.2, 0, gz + Math.cos(S.last.ang + 1.2) * 1.2);
          if (d.t === 24) fx.burst(gx, .6, gz, 10, { color: [C.GREY, C.GREY2, C.WHITE], speed: 3, up: 2, size: .14, life: .6, grav: 4 });
        }
      }
    }
  });
  function crack(S, x, z, s) { const c = S.cracks[S.ci++ % S.cracks.length]; c.t = 360; c.s = s; c.g.position.set(x, .05, z); c.g.rotation.y = (x * 7 + z * 3) % 6; c.g.scale.setScalar(s); c.g.visible = true; }
})();
