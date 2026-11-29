/* ==== characters/gold_llama/visuals.js — Gold Llama's body, poses and per-fighter effects (BROWSER) ====
   Plugs into the shared registries (nothing in the shared renderer mentions Gold Llama):
     props          ak47 (the stylised rifle with gold accents he always carries)
     attackPoses    burst / burst_run / burst_air (Golden Burst), stock (Stock Market Crash), reload, sand (Pocket Sand),
                    vape (Cloud Chaser), summon (Back of the Line), retreat (Tactical Retreat)
     animations     sandstorm (ultimate cutscene: lowers the rifle, looks at the sky, last vape hit, the line)
     poseHooks      idle gestures (vape / phone / watch / stare / irritated / inspect weapon), taunt, victory (sits on sand, vaping)
     posePost       relaxed tactical walk, secure sprint, athletic jump, tactical rotation (double jump)
     charFx         tactical gear, half-lidded eyes + smirk, vape / phone / watch / magazine props, rifle aim, muzzle flash,
                    golden weapon energy at Front of the Line, sand swirl (ultimate ready + cutscene), spawn sandstorm,
                    defeat (drops the rifle, collapses into sand), victory pile, storm lighting + lightning flash
   The look is COSMETIC: nothing here is read by the simulation. Nothing involves gas or digestive humour.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.goldKit, C = K.C, ID = K.ID, PI = Math.PI, TAU = K.TAU, H = K.H;
  const { clamp, lerp, ease, out, part, parts, std, add, SPH, BOX, CYL } = K;
  const SANDS = [C.SAND, C.SAND2, C.SAND3, C.GOLD];

  /* ---------------------------------------------------------------- the AK-47 (barrel along local -y, top = +z, stock = +y) */
  function buildGun() {
    const gun = new THREE.Group();
    parts([
      ['box', C.BLK2, .07, .44, .09, 0, -.04, .02],                                   // receiver
      ['box', C.GOLD, .052, .38, .03, 0, -.06, .075],                                 // gold dust cover
      ['cyl', C.STEEL, .018, .5, .018, 0, -.58, .035, 0, 0, 0, { metalness: .6, roughness: .35 }],   // barrel
      ['cyl', C.GOLD, .026, .07, .026, 0, -.83, .035],                                // muzzle brake
      ['cyl', C.STEEL, .014, .32, .014, 0, -.42, .082],                               // gas tube
      ['box', C.WOOD, .078, .3, .105, 0, -.38, .02],                                  // handguard
      ['cyl', C.GOLD, .046, .022, .046, 0, -.52, .035],                               // gold band
      ['box', C.STEEL, .02, .03, .05, 0, -.74, .08],                                  // front sight
      ['box', C.BLK2, .055, .27, .085, 0, -.07, -.19, .35, 0, 0],                     // curved magazine
      ['box', C.GOLD, .058, .03, .088, 0, -.15, -.31, .35, 0, 0],                     // gold mag base
      ['box', C.BLK, .05, .07, .13, 0, .13, -.1, -.3, 0, 0],                          // pistol grip
      ['box', C.WOOD, .052, .3, .1, 0, .34, -.01],                                    // stock
      ['box', C.GOLD, .058, .022, .11, 0, .5, -.01]                                   // butt plate
    ], gun);
    gun.position.set(0, -.13, -.06);
    return gun;
  }
  R.props.register('ak47', () => {
    const held = new THREE.Group(), pivot = new THREE.Group(), gun = buildGun();
    pivot.position.set(0, -.69, 0); pivot.rotation.x = -.9; pivot.add(gun); held.add(pivot);
    held.userData.pivot = pivot; held.userData.gun = gun;
    return held;
  });

  /* ---------------------------------------------------------------- attack poses (phases 'w' windup, 'a' active, 'r' recovery) */
  const A = R.attackPoses;
  const strafe = a => Math.sin(a.t * .45) * .35;
  A.burst = function (P, ph, p, a) {                  // Golden Burst: aimed, left hand on the foregrip, recoil kick on the fire frames
    const kick = (ph === 'a' ? Math.sin(a.t * 2.1) * .5 + .5 : 0) * .1;
    P.rate = .8; P.rR = H + .02 - kick * .5; P.rS = .05; P.lR = H - .1; P.lS = -.32; P.twist = .22; P.lean = -.02 - kick * .6; P.hip = -.03; P.legA = strafe(a); P.legB = -strafe(a); P.headX = .02;
    if (ph === 'r') { P.rR = lerp(H, 1.1, ease(p)); P.lR = lerp(H - .1, .8, ease(p)); P.twist = lerp(.22, 0, p); }
  };
  A.burst_run = function (P, ph, p, a) {              // firing on the run: leaning into it
    A.burst(P, ph, p, a); P.lean = .22; P.hip = -.05; P.legA = .8 * Math.sin(a.t * .6); P.legB = -P.legA; P.twist = .12;
  };
  A.burst_air = function (P, ph, p, a) {              // firing in the air: knees up, a little backward recoil
    A.burst(P, ph, p, a); P.lean = -.12; P.legA = .6; P.legB = .25; P.hip = -.06; P.rate = .65;
  };
  A.stock = function (P, ph, p) {                     // Stock Market Crash: rifle held by the barrel, overhead club swing, wide open on a miss
    P.rate = .8; P.legA = .5; P.legB = -.4; P.hideHeld = false;
    if (ph === 'w') { P.lR = P.rR = lerp(2.0, 3.0, ease(p)); P.lS = P.rS = .1; P.lean = lerp(-.1, -.5, p); P.twist = lerp(0, .5, p); P.hip = -.07; }
    else if (ph === 'a') { P.lR = P.rR = lerp(3.0, .9, out(p)); P.lS = P.rS = 0; P.lean = lerp(-.5, .62, out(p)); P.twist = lerp(.5, -.5, out(p)); P.hip = -.2; }
    else { P.lR = P.rR = lerp(.9, .3, ease(p)); P.lean = lerp(.62, .25, ease(p)); P.hip = lerp(-.2, -.1, ease(p)); P.twist = lerp(-.5, -.2, p); P.headX = .2 * (1 - p); P.legA = .25; P.legB = -.2; }
  };
  A.reload = function (P, ph, p, a) {                 // mag out, mag in, charging handle, a little flourish
    P.rate = .55; P.legA = .12; P.legB = -.12; P.hip = -.03; P.lean = .04; P.rS = .12;
    P.rR = 1.15 + .15 * Math.sin(p * PI); P.lS = -.3; P.headX = .14 * Math.sin(p * PI);
    if (p < .22) { P.lR = lerp(1.05, .7, p / .22); }                                  // drop the magazine
    else if (p < .48) { const q = (p - .22) / .26; P.lR = lerp(.7, .35, Math.sin(q * PI)); P.lS = lerp(-.3, .5, Math.sin(q * PI)); }    // reach for a fresh one
    else if (p < .66) { const q = (p - .48) / .18; P.lR = lerp(.9, 1.2, q); P.lS = -.3; P.lean = .08; }                // slap it in
    else if (p < .84) { const q = (p - .66) / .18; P.lR = lerp(1.2, 1.35, Math.sin(q * PI)); P.rR += .1 * Math.sin(q * PI); }                  // rack the handle
    else { P.lR = lerp(1.2, .8, (p - .84) / .16); P.sway = Math.sin((p - .84) * 30) * .04; }
    if (ph === 'r') { P.lR = lerp(1.1, .8, p); P.rR = lerp(1.2, .9, p); }
  };
  A.sand = function (P, ph, p, a) {                   // Pocket Sand: scoop from the pocket, then a big sideways throw
    P.rate = .8; P.legA = .35; P.legB = -.3; P.rR = .9; P.rS = .15;
    if (ph === 'w') { P.lR = lerp(.3, 1.0, p); P.lS = lerp(.9, 1.2, p); P.twist = lerp(.1, .7, p); P.lean = -.08; P.hip = -.06; }
    else if (ph === 'a') { P.lR = H; P.lS = -.2; P.twist = -.5; P.lean = .22; }
    else { const q = ease(p); P.lR = lerp(H, .4, q); P.lS = lerp(-.4, .12, q); P.twist = lerp(-.55, 0, q); P.lean = lerp(.25, 0, q); P.hip = lerp(-.08, 0, q); }
  };
  A.vape = function (P, ph, p, a) {                   // Cloud Chaser: an exaggerated hit, then a huge exhale
    P.rate = .55; P.rR = .85; P.rS = .15; P.legA = .08; P.legB = -.08; P.lS = -.45;
    if (ph === 'w') { const up = ease(clamp(p * 4, 0, 1)); P.lR = lerp(.9, 2.3, up); P.headX = -.1 - .35 * ease(clamp((p - .25) / .6, 0, 1)); P.lean = -.18 * ease(clamp((p - .25) / .6, 0, 1)); P.hip = -.02; }
    else { const e = 1 - p; P.lR = lerp(.9, 2.3, e * e); P.headX = lerp(.05, -.5, e); P.lean = lerp(0, -.12, e); P.lS = lerp(-.1, -.45, e); P.hip = -.03 * e; }
  };
  A.summon = function (P, ph, p, a) {                 // Back of the Line: points, then sweeps an arm: "everybody, line up"
    P.rate = .75; P.rR = .85; P.rS = .15; P.legA = .3; P.legB = -.25;
    if (ph === 'w') { P.lR = lerp(1.0, 2.4, ease(p)); P.lS = lerp(-.1, .1, p); P.lean = -.15 * p; P.headX = -.1; P.twist = .2 * p; }
    else { const q = ease(p); P.lR = lerp(H, .5, q); P.lS = lerp(.1, -.4, q); P.twist = lerp(-.5, 0, q); P.lean = lerp(.2, 0, q); }
    if (ph === 'a') { P.lR = H; P.lS = lerp(1.0, -.5, p); P.twist = -.45; P.lean = .2; }
  };
  A.retreat = function (P, ph, p, a) {                // Tactical Retreat: a low slide, rifle held securely, looking where he came from
    P.rate = .85; P.hip = -.38; P.lean = -.4; P.legA = 1.0; P.legB = -.7; P.rR = H - .1; P.rS = .08; P.lR = H - .2; P.lS = -.3; P.twist = .35; P.headX = .08;
    if (ph === 'r') { P.hip = lerp(-.38, 0, ease(p)); P.lean = lerp(-.4, 0, ease(p)); P.legA = lerp(1.0, 0, p); P.legB = lerp(-.7, 0, p); P.twist = lerp(.35, 0, p); }
    if (a && a.air) { P.hip = -.1; P.legA = .5; P.legB = .1; P.lean = -.25; }
  };

  /* ---------------------------------------------------------------- the cutscene: lowers the rifle, looks up, last hit, "How many kids you got...?" */
  R.animations.register('sandstorm', (t, def) => {
    const C_ = def.ultimate.cutscene, P = { rate: .5, hideHeld: false, legA: .12, legB: -.12, rR: .85, rS: .15, lR: .6, lS: -.2 };
    const lowerQ = ease(clamp((t - 6) / 18, 0, 1));
    P.rR = lerp(.9, .3, lowerQ); P.rS = .12 + .1 * lowerQ;                               // lowers the weapon
    if (t < C_.vapeAt) {
      const skyQ = ease(clamp((t - 10) / 20, 0, 1));
      P.headX = -.62 * skyQ; P.lean = -.1 * skyQ; P.lR = lerp(.6, 1.0, skyQ); P.lS = .35 * skyQ; P.sway = Math.sin(t * .05) * .015; P.hip = -.01 * skyQ;
    } else if (t < C_.lineAt) {                                                           // one final, exaggerated hit
      const q = (t - C_.vapeAt) / (C_.lineAt - C_.vapeAt), up = ease(clamp(q * 5, 0, 1)) * (1 - ease(clamp((q - .8) / .2, 0, 1)));
      P.lR = lerp(1.0, 2.3, up); P.lS = lerp(.35, -.45, up); P.headX = lerp(-.62, -.35, up) - (q > .5 ? .3 * ease(clamp((q - .5) / .15, 0, 1)) : 0); P.lean = -.2 * up; P.hip = -.03 * up;
    } else {                                                                              // faces his opponents
      const q = ease(clamp((t - C_.lineAt) / 14, 0, 1)), talk = t < C_.lineAt + 60 ? Math.abs(Math.sin(t * .55)) : 0, end = ease(clamp((t - (C_.frames - 24)) / 18, 0, 1));
      P.headX = lerp(-.3, .02, q) + talk * .06; P.lean = lerp(-.1, .12, q) + .04 * end; P.lR = lerp(1.0, 1.55, q) + .12 * talk + 1.0 * end; P.lS = lerp(.3, .55, q) + .5 * end; P.rR = lerp(.4, .55, q) + 1.4 * end; P.rS = .3 + .5 * end;
      P.hip = -.02 + talk * .015; P.legA = .18; P.legB = -.18; P.twist = -.04 * q;
    }
    return P;
  });

  /* ---------------------------------------------------------------- idle gestures / taunt / victory / irritated */
  const POSE = f => f.p || {};
  R.poseHooks.register(ID, (P, { rig, f, def, m }) => {
    const t = m.frame, S = rig.fxState; if (!S) return false;
    const info = S.pose = { win: false, gest: null, up: 0, g: 0, inspect: false, taunt: -1, club: false };
    if (K.isWinner(m, f)) {                                                               // sits on a pile of sand, vaping
      info.win = true; const c = t % 360, sip = c > 80 && c < 200, up = sip ? (c < 100 ? ease((c - 80) / 20) : c > 180 ? 1 - ease((c - 180) / 20) : 1) : 0; info.up = up; info.g = c - 80;
      P.rate = .3; P.hip = -.5; P.lean = .08; P.legA = -1.4; P.legB = -1.3; P.rR = .65; P.rS = .3; P.lR = lerp(.55, 2.3, up); P.lS = lerp(.4, -.45, up); P.headX = lerp(.04, -.3, up) - (c > 140 && c < 190 ? .2 : 0); P.headZ = Math.sin(t * .03) * .05; P.hideHeld = false; return true;
    }
    if (f.tauntT > 0) {                                                                   // sets up a queue barrier, checks his watch, takes a hit
      const total = def.taunt ? def.taunt.frames : 150, q = 1 - f.tauntT / total; info.taunt = q;
      P.rate = .5; P.legA = .12; P.legB = -.1; P.rR = .85; P.rS = .15; P.hideHeld = false;
      if (q < .3) { const k = ease(q / .3); P.lR = lerp(1.0, H, k); P.lS = lerp(0, .3, k); P.lean = -.05 + .1 * k; P.twist = .2 * k; }
      else if (q < .66) { const k = ease(clamp((q - .3) / .08, 0, 1)) * (1 - ease(clamp((q - .6) / .06, 0, 1))); P.lR = lerp(1.0, 1.95, k); P.lS = lerp(.3, -.75, k); P.headX = .2 * k; P.legB = -Math.sin(t * .4) * .1 * k; P.hip = Math.abs(Math.sin(t * .3)) * .012; }
      else { const k = ease(clamp((q - .66) / .08, 0, 1)) * (1 - ease(clamp((q - .94) / .06, 0, 1))); P.lR = lerp(1.0, 2.3, k); P.lS = lerp(.1, -.45, k); P.headX = lerp(.0, -.45, k); P.lean = -.15 * k; }
      return true;
    }
    if (f.state === 'neutral' && f.ground && Math.hypot(f.vx, f.vz) < .012 && !(f.respawnT > 0) && f.rangedT <= 0 && f.splashT <= 0) {
      const p = POSE(f);
      if (p.gest && p.gestT > 0) {
        const g = t - (S.gStart != null ? S.gStart : t), up = Math.min(ease(clamp(g / 14, 0, 1)), ease(clamp(p.gestT / 14, 0, 1)));
        info.gest = p.gest; info.up = up; info.g = g; P.rate = .35; P.rR = .85; P.rS = .15; P.hideHeld = false;
        if (p.gest === 'vape') { const inh = g > 14 && g < 50, exh = g >= 50; P.lR = lerp(.95, 2.3, up); P.lS = lerp(-.3, -.45, up); P.headX = up * (inh ? -.3 : exh ? -.1 - Math.min(.35, (g - 50) * .02) : -.12); P.lean = (inh ? -.12 : -.04) * up; }
        else if (p.gest === 'phone') { P.lR = lerp(.95, 1.85, up) + Math.sin(t * .5) * .02; P.lS = lerp(-.3, -.4, up); P.headX = .38 * up; P.lean = .05 * up; P.hip = Math.sin(t * .045) * .01; }
        else if (p.gest === 'watch') { const flick = (g % 56) < 10 ? .12 : 0; P.lR = lerp(.95, 1.95, up) + flick; P.lS = lerp(-.3, -.75, up); P.headX = .22 * up; P.legB = -Math.sin(t * .33) * .09 * up; }
        else if (p.gest === 'irritated') { P.lR = lerp(.95, 1.35, up) + Math.sin(t * .5) * .18 * up; P.lS = lerp(-.3, .2, up); P.headZ = Math.sin(t * .62) * .13 * up; P.legB = -Math.sin(t * .55) * .18 * up; P.lean = -.05 * up; P.headX = -.1 * up; }
        else { P.lR = .85; P.lS = -.3; P.twist = Math.sin(t * .028) * .5 * up; P.headX = -.04 * up; P.legB = -Math.sin(t * .2) * .05 * up; P.sway = Math.sin(t * .04) * .02; }
        return true;
      }
      if (f.dmg >= 110 && def.passive && f.dmg >= def.passive.gesture.irritatedAt) {       // a long fight: he is losing patience
        info.gest = 'irritated'; info.up = 1; P.rate = .35; P.rR = .85; P.rS = .15; P.lR = 1.3 + Math.sin(t * .5) * .14; P.lS = .2; P.headZ = Math.sin(t * .6) * .1; P.legB = -Math.sin(t * .5) * .15; P.lean = -.04; return true;
      }
      const c = f.idleT % 900;
      if (c > 420 && c < 600) {                                                           // inspects his weapon
        const q = (c - 420) / 180, up = q < .15 ? ease(q / .15) : q > .85 ? 1 - ease((q - .85) / .15) : 1; info.inspect = true; info.up = up; info.g = c - 420;
        P.rate = .4; P.rR = lerp(.85, 1.4, up); P.rS = .15; P.lR = lerp(.95, 1.3, up); P.lS = lerp(-.3, -.15, up); P.headX = .32 * up; P.twist = .18 * up * Math.sin(q * 6); P.hideHeld = false; return true;
      }
    }
    return false;
  });

  /* locomotion: relaxed tactical walk (rifle low-ready), secure sprint, athletic jump, tactical rotation on the double jump */
  R.posePost.register(ID, (P, { f, m, rig }) => {
    const t = m.frame, sp = Math.hypot(f.vx, f.vz), S = rig.fxState; if (S && !S.pose) S.pose = {};
    if (S && S.pose) { S.pose.gest = null; S.pose.inspect = false; S.pose.win = false; S.pose.taunt = -1; }
    if (f.state === 'neutral' && f.ground && f.rangedT <= 0 && f.splashT <= 0) {
      const sw = Math.sin(t * .13);
      P.rR = f.sprinting ? 1.0 : .88; P.rS = f.sprinting ? .08 : .15;                      // right hand holds the rifle at the hip
      if (sp > .012) {
        if (f.sprinting) { P.lean += .1; P.lR = 1.0 + Math.sin(rig.phase) * .12; P.lS = -.2; P.headX = -.06; P.rR += .05; }                         // rifle tucked in
        else { P.lR = .8 + Math.sin(rig.phase) * .18; P.lS = -.28; P.sway += sw * .035; P.hip += .008; }
      } else { P.lR = .85 + Math.sin(t * .045) * .03; P.lS = -.28; P.sway += Math.sin(t * .03) * .012; }                                               // relaxed posture
    } else if (!f.ground && f.state === 'neutral') {
      if (f.vy > .02) { P.lR = 2.2; P.rR = 1.6; P.legA = .9; P.legB = .7; P.lean = -.08; }                                                          // athletic leap
      if (f.djT > 0) { const q = 1 - f.djT / 18; P.tumble = 0; P.spin = ease(q) * TAU; P.lR = P.rR = 1.2; P.lS = P.rS = .6; P.legA = P.legB = .9; P.hip = -.1; P.lean = .12; }   // tactical rotation
    }
  });

  /* ---------------------------------------------------------------- per-fighter extras */
  const _v = new THREE.Vector3();
  const lightScene = (S, scene, k, flash) => {                                          // golden storm lighting; restored exactly when k returns to 0
    if (!S.sceneTint && k <= 0 && flash <= 0) return;
    if (!scene.background || !scene.background.clone) return;                       // (no tintable background: skip the lighting change)
    if (!S.sceneTint) S.sceneTint = { bg: scene.background.clone(), fog: scene.fog ? scene.fog.color.clone() : null, hemi: null };
    const T = S.sceneTint, kk = clamp(k, 0, 1);
    scene.background.copy(T.bg).lerp(S.tintBg, kk * .6).lerp(S.flashC, clamp(flash, 0, 1) * .5);
    if (scene.fog && T.fog) scene.fog.color.copy(T.fog).lerp(S.tintFog, kk * .55);
    S.hemi.intensity = .75 * kk + .6 * clamp(flash, 0, 1);
    if (k <= 0 && flash <= 0) { scene.background.copy(T.bg); if (scene.fog && T.fog) scene.fog.color.copy(T.fog); S.hemi.intensity = 0; S.sceneTint = null; }
  };

  R.charFx.register(ID, {
    init({ rig, def, scene }) {
      const bw = def.appearance.widthMul, S = { pose: {}, D: 1.2, club: 0, flashT: 0, gStart: null, wasGround: true, def: { t: -1 }, last: { x: 0, y: 0, z: 0, ang: 0 }, cool: 0, spawnT: 0, breath: 0, swirl: [], clouds: 0, glowT: 0, reloadT: -1, mag: null };
      const upper = rig.upper, headG = rig.headG, armL = rig.armL;
      /* tactical rig: black chest harness with pouches and gold buckle, belt, knee pads and gold trims */
      parts([['box', C.BLK, .07, .56, .04, .14, .5, .295, 0, 0, .3], ['box', C.BLK, .07, .56, .04, -.14, .5, .295, 0, 0, -.3], ['box', C.GOLD, .06, .06, .02, 0, .42, .32],
        ['box', C.BLK2, .11, .1, .06, -.17, .27, .31], ['box', C.BLK2, .11, .1, .06, 0, .27, .315], ['box', C.BLK2, .11, .1, .06, .17, .27, .31],
        ['tor', C.BLK2, bw * .52, .36, .55, 0, .17, 0, H, 0, 0], ['box', C.GOLD, .09, .07, .02, 0, .17, .31],
        ['sph', C.GOLD, .13, .07, .13, bw / 2 + .05, .66, 0], ['sph', C.GOLD, .13, .07, .13, -(bw / 2 + .05), .66, 0]], upper);
      [rig.legL, rig.legR].forEach(l => parts([['sph', C.BLK2, .15, .1, .12, 0, -.3, .09], ['cyl', C.GOLD, .165, .03, .165, 0, -.12, 0], ['cyl', C.GOLD, .125, .03, .125, 0, -.48, 0]], l));
      /* head: tactical cap with a gold badge, headset, half-lidded eyes and a smirk */
      parts([['sph', C.BLK, .215, .15, .235, 0, .27, .02], ['box', C.BLK, .2, .02, .15, 0, .22, .26, .14, 0, 0], ['sph', C.GOLD, .035, .03, .012, 0, .31, .252],
        ['sph', C.BLK2, .03, .07, .06, .212, .12, .0], ['sph', C.BLK2, .03, .07, .06, -.212, .12, .0]], headG);
      S.lids = [-1, 1].map(s => { const o = new THREE.Mesh(BOX(), rig.mats.skin); o.scale.set(.085, .036, .07); o.position.set(s * .075, .168, .205); headG.add(o); return o; });
      S.mouth = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: 0x3b1d1d })); S.mouth.position.set(.012, .035, .226); S.mouth.scale.set(.04, .008, .012); headG.add(S.mouth);
      S.cheeks = [-1, 1].map(s => { const o = new THREE.Mesh(SPH(), rig.mats.skin); o.scale.set(.001, .001, .001); o.position.set(s * .115, .05, .19); headG.add(o); return o; });
      /* left-hand props: watch always on the wrist; vape / phone / magazine appear when used */
      parts([['cyl', C.GOLD, .088, .028, .088, 0, 0, .56, H, 0, 0], ['cyl', 0xfff0c0, .036, .012, .036, 0, .086, .56]], armL);
      S.vape = parts([['box', C.BLK2, .034, .11, .034, 0, 0, .69], ['cyl', C.GOLD, .013, .035, .013, 0, .07, .69], ['cyl', C.GOLD, .036, .012, .036, 0, -.03, .69]]); S.vape.visible = false; armL.add(S.vape);
      S.led = new THREE.Mesh(SPH(), add(0xff7a2a, 0)); S.led.scale.setScalar(.022); S.led.position.set(0, .08, .69); armL.add(S.led);
      S.phone = parts([['box', C.BLK2, .075, .012, .13, 0, 0, .72], ['box', 0x9fd8ff, .064, .004, .112, 0, .008, .72]]); S.phone.visible = false; armL.add(S.phone);
      S.mag = parts([['box', C.BLK2, .055, .27, .085, 0, 0, .69, .35, 0, 0], ['box', C.GOLD, .058, .03, .088, 0, -.13, .69]]); S.mag.visible = false; armL.add(S.mag);
      S.dmag = parts([['box', C.BLK2, .055, .27, .085, 0, 0, 0], ['box', C.GOLD, .058, .03, .088, 0, -.13, 0]]); S.dmag.visible = false; scene.add(S.dmag); S.dm = { y: 0, vy: 0, t: -1 };
      /* the rifle: flash + golden energy */
      const piv = rig.held && rig.held.userData.pivot; S.piv = piv; S.gun = rig.held && rig.held.userData.gun;
      S.flash = new THREE.Group(); parts([['glow', 0xffe27a, .1, .17, .1, 0, 0, 0], ['glow', 0xffffff, .05, .09, .05, 0, -.03, 0], ['box', 0xffd24a, .015, .26, .015, 0, -.03, 0], ['box', 0xffd24a, .26, .015, .015, 0, -.03, 0], ['box', 0xffd24a, .015, .015, .26, 0, -.03, 0]], S.flash);
      S.flash.position.set(0, -1.06, -.025); S.flash.visible = false; if (piv) piv.add(S.flash);
      S.gglow = new THREE.Mesh(SPH(), add(C.GOLD2, 0)); S.gglow.scale.set(.1, .78, .16); S.gglow.position.set(0, -.22, -.02); if (piv) piv.add(S.gglow);
      /* sand swirl at his feet (ultimate ready + cutscene), spawn funnel, victory / defeat pile, dropped rifle, taunt barrier */
      const grain = SPH(), gm = add(C.SAND3, .85);
      for (let i = 0; i < 16; i++) { const o = new THREE.Mesh(grain, gm); o.scale.setScalar(.05 + (i % 3) * .015); o.visible = false; scene.add(o); S.swirl.push(o); }
      S.spawn = new THREE.Mesh(new THREE.CylinderGeometry(1.0, .55, 2.6, 18, 1, true), new THREE.MeshBasicMaterial({ map: K.sandTex(), color: C.SAND, transparent: true, opacity: .0, depthWrite: false, side: THREE.DoubleSide })); S.spawn.visible = false; scene.add(S.spawn);
      S.pile = new THREE.Group(); parts([['sph', C.SAND2, 1.1, .42, 1.1, 0, 0, 0], ['sph', C.SAND, .8, .38, .8, .25, .1, .1], ['sph', C.SAND3, .45, .26, .45, -.3, .16, -.2]], S.pile); S.pile.visible = false; scene.add(S.pile);
      S.drop = buildGun(); S.drop.visible = false; scene.add(S.drop);
      S.barrier = new THREE.Group(); parts([['cyl', C.GOLD, .045, .5, .045, -.8, .5, 0], ['cyl', C.GOLD, .045, .5, .045, .8, .5, 0], ['sph', C.BLK, .08, .08, .08, -.8, 1.02, 0], ['sph', C.BLK, .08, .08, .08, .8, 1.02, 0], ['cyl', C.BLK2, .15, .03, .15, -.8, .02, 0], ['cyl', C.BLK2, .15, .03, .15, .8, .02, 0], ['box', C.BLK, 1.6, .035, .03, 0, .88, 0], ['box', C.GOLD, .5, .03, .035, 0, .88, 0]], S.barrier);
      S.barrier.visible = false; scene.add(S.barrier);
      /* storm lighting helpers */
      S.hemi = new THREE.HemisphereLight(0xffd070, 0x8a5a1a, 0); scene.add(S.hemi);
      S.tintBg = new THREE.Color(0x7a5a24); S.tintFog = new THREE.Color(0xc9a050); S.flashC = new THREE.Color(0xfff2c0);
      S.bodyBase = rig.bodyMat.color.clone();
      return S;
    },
    dispose({ rig, scene }) {
      const S = rig.fxState; if (!S) return;
      [S.dmag, S.spawn, S.pile, S.drop, S.barrier, S.hemi].forEach(o => scene.remove(o)); S.swirl.forEach(o => scene.remove(o));
      if (S.sceneTint) { scene.background.copy(S.sceneTint.bg); if (scene.fog && S.sceneTint.fog) scene.fog.color.copy(S.sceneTint.fog); S.sceneTint = null; }
    },
    frame(ctx) {
      const { rig, state: S, def, f, m, fx, scene, dt, x, y, z, ang, scl, cut, alive, evs } = ctx, t = m.frame, mine = !!cut && cut.owner === f.id, cfg = def.ultimate.cutscene, lvl = K.lvlOf(f), p = f.p || {};
      const info = mine ? {} : (S.pose || {}), mv = f.state === 'attack' && f.act && f.act.move, mid = mv ? mv.id : '';
      /* ---- events for this fighter ---- */
      for (const ev of evs) {
        if (ev.id === f.id || ev.owner === f.id) {
          switch (ev.type) {
            case 'gold_gesture': S.gStart = t; S.gKind = ev.kind; S.exh = false; break;
            case 'burst_shot': S.flashT = 3; break;
            case 'reload_start': S.reloadT = 0; S.dm = { y: .0, vy: .02, t: 0 }; break;
            case 'spawn': case 'respawn': S.def = { t: -1 }; S.spawnT = 70; rig.bodyMat.color.copy(S.bodyBase); break;
            case 'eliminated': S.def = { t: 0 }; break;
            case 'ko': if (f.stocks > 0) S.def = { t: -1 }; break;
            case 'vapor_release': S.exhale = 40; break;
            case 'queue_level': if (ev.up && ev.level >= 3) S.glowT = 50; break;
          }
        }
      }
      if (alive && f.y > -2.5) { S.last.x = x; S.last.y = y; S.last.z = z; S.last.ang = ang; }

      /* ---- face: half-lidded and unbothered; angry when irritated; wide-eyed when hit; the smirk changes shape ---- */
      const hit = f.state === 'hitstun', irr = info.gest === 'irritated', inh = (info.gest === 'vape' && info.g > 14 && info.g < 50) || (mid === 'cloud_chaser' && f.act.t > 6 && f.act.t < mv.windup) || (mine && cut.t > cfg.vapeAt + 6 && cut.t < cfg.vapeAt + 36) || (info.taunt > .68 && info.taunt < .8) || (info.win && info.up > .9 && info.g < 60);
      const shout = mine && cut.t > cfg.lineAt && cut.t < cfg.lineAt + 62;
      S.lids.forEach((l, i) => { const s = i ? 1 : -1; l.position.y = .168 + (hit ? .045 : shout ? .03 : 0); l.scale.y = hit ? .012 : irr ? .05 : shout ? .028 : .036; l.rotation.z = (irr ? -.4 : shout ? -.25 : .08) * s; });
      const exh = S.exhale > 0 || (info.gest === 'vape' && info.g >= 50 && info.g < 80); if (S.exhale > 0) S.exhale--;
      if (shout) { const q = Math.abs(Math.sin(t * .6)); S.mouth.scale.set(.05, .018 + q * .04, .02); S.mouth.position.x = 0; S.mouth.rotation.z = 0; }
      else if (inh) { S.mouth.scale.set(.018, .018, .014); S.mouth.position.x = 0; S.mouth.rotation.z = 0; }
      else if (exh || hit) { S.mouth.scale.set(.03, .028, .016); S.mouth.position.x = 0; S.mouth.rotation.z = 0; }
      else if (irr) { S.mouth.scale.set(.045, .008, .012); S.mouth.position.x = 0; S.mouth.rotation.z = -.18; }
      else { S.mouth.scale.set(.04, .008, .012); S.mouth.position.x = .014; S.mouth.rotation.z = .2; }              // the smirk
      const puff = inh ? 1 : 0; S.breath += (puff - S.breath) * .25;
      S.cheeks.forEach(c => c.scale.setScalar(.001 + S.breath * .06));
      if (S.breath > .2) rig.upper.scale.set(1 + S.breath * .03, 1 + S.breath * .025, 1 + S.breath * .03); else rig.upper.scale.set(1, 1, 1);        // chest expands on the inhale

      /* ---- props in hand ---- */
      const vapeUp = (info.gest === 'vape' && info.up > .1) || mid === 'cloud_chaser' || (mine && cut.t >= cfg.vapeAt - 4 && cut.t < cfg.lineAt) || (info.taunt > .66) || (info.win && info.up > .05) || (p.gest === 'vape' && S.gKind === 'vape' && f.p.gestT > 0 && f.state === 'neutral');
      const phoneUp = info.gest === 'phone' && info.up > .1;
      const magUp = mid === 'reload' && f.act.t / Math.max(1, f.act.move.windup) > .24 && f.act.t / Math.max(1, f.act.move.windup) < .62;
      S.vape.visible = alive && !!vapeUp; S.phone.visible = alive && phoneUp; S.mag.visible = alive && magUp;
      S.led.material.opacity = inh ? .85 : S.vape.visible ? .25 : 0;
      if (rig.armL.children.length) S.phone.children[1].material.opacity = 1;
      /* the vape cloud: out of the mouth on the exhale */
      if (alive && S.vape.visible) {
        const mouthY = y + 1.55 * scl, mx = x + Math.sin(ang) * .22 * scl, mz = z + Math.cos(ang) * .22 * scl;
        if (exh && t % 3 === 0) fx.burst(mx, mouthY, mz, 2, { color: [C.VAPE, 0xffffff, 0xd9d4ee], speed: 1.1, up: .5, size: .3, life: 1.5, grav: -.35, dirX: Math.sin(ang), dirZ: Math.cos(ang), bias: 1.5, spread: .25 });
        else if (inh && t % 5 === 0) fx.burst(mx, mouthY, mz, 1, { color: [0xff9a4a, 0xffffff], speed: .3, up: .2, size: .06, life: .3, grav: 0 });
      }
      if (alive && info.win && info.g > 60 && info.g < 110 && t % 3 === 0) fx.burst(x, y + 1.2 + .1 * 0, z, 1, { color: [C.VAPE, 0xffffff], speed: .7, up: .5, size: .3, life: 1.6, grav: -.3, spread: .3 });

      /* ---- rifle orientation, muzzle flash, golden energy ---- */
      const piv = S.piv;
      if (piv) {
        const club = mid === 'stock_market_crash' || f.state === 'charge', raise = -rig.armR.rotation.x;
        let beta = .38;                                                                   // angle below the horizon (low-ready)
        if (mid === 'golden_burst' || mid === 'run_burst' || mid === 'air_burst') beta = 0;
        else if (mid === 'tactical_retreat') beta = .04;
        else if (mid === 'reload') { const q = clamp(f.act.t / Math.max(1, f.act.move.windup), 0, 1); beta = -.45 * Math.sin(clamp(q * 1.1, 0, 1) * PI) + (q > .66 && q < .84 ? .12 * Math.sin((q - .66) / .18 * PI) : 0); }
        else if (mid === 'pocket_sand' || mid === 'back_of_the_line') beta = .55;
        else if (mid === 'cloud_chaser' || info.gest === 'vape' || info.gest === 'phone' || info.gest === 'watch') beta = .85;
        else if (info.inspect) beta = .1 - .35 * Math.sin(info.g * .05);
        else if (mine) beta = lerp(.38, 1.0, ease(clamp((cut.t - 6) / 18, 0, 1)));
        else if (info.win) beta = .6;
        else if (f.state === 'hitstun') beta = .6;
        S.D += ((H - beta) - S.D) * .35; S.club += ((club ? 1 : 0) - S.club) * .5;
        piv.rotation.x = S.club > .5 ? -PI : -(S.D - raise);
        S.gun.position.y = lerp(-.13, .6, S.club > .5 ? 1 : 0); piv.rotation.x = S.club > .5 ? -PI : -(S.D - raise);
        if (S.flashT > 0) { S.flashT--; S.flash.visible = true; S.flash.scale.setScalar(.8 + Math.random() * .6); S.flash.rotation.y = Math.random() * 3; } else S.flash.visible = false;
        const gl = alive && lvl >= 3 ? .26 + .12 * Math.sin(t * .22) + (S.glowT > 0 ? .2 : 0) : 0; if (S.glowT > 0) S.glowT--;
        S.gglow.material.opacity += (gl - S.gglow.material.opacity) * .2; S.gglow.visible = S.gglow.material.opacity > .01;
        if (alive && lvl >= 3 && t % 4 === 0) { S.gglow.getWorldPosition(_v); fx.burst(_v.x, _v.y, _v.z, 1, { color: [C.GOLD2, 0xffffff, C.GOLD], speed: .7, up: .9, size: .08, life: .7, grav: -.6, spread: .25 }); }
        if (rig.held) rig.held.visible = rig.held.visible && !S.dropped;
      }
      /* the dropped magazine falls to the floor on a reload */
      if (S.dm.t >= 0 && alive) { S.dm.t++; S.dm.vy -= .012; S.dm.y += S.dm.vy; if (S.dm.t === 1 && S.gun) S.gun.getWorldPosition(_v), S.dm.x = _v.x, S.dm.z = _v.z, S.dm.y = _v.y - .1; if (S.dm.y < y + .06) { S.dm.y = y + .06; S.dm.vy = 0; } S.dmag.visible = S.dm.t < 70; S.dmag.position.set(S.dm.x || x, S.dm.y, S.dm.z || z); S.dmag.rotation.set(1.3, S.dm.t * .04, .4); if (S.dm.t > 70) { S.dm.t = -1; S.dmag.visible = false; } } else S.dmag.visible = false;

      /* ---- sand swirl: ultimate ready (soft), cutscene (growing) ---- */
      const rdy = alive && f.ultReady && !f.ultActive && !mine;
      let sw = rdy ? .5 : 0; if (mine && cut.t >= cfg.swirlAt) sw = clamp(.4 + (cut.t - cfg.swirlAt) / 90, 0, 1.6);
      S.swirl.forEach((o, i) => {
        const on = sw > 0 && i < 6 + Math.floor(sw * 10); o.visible = on; if (!on) return;
        const a = t * (.07 + sw * .05) + i * TAU / 16, r = (.5 + .15 * Math.sin(t * .1 + i)) * (1 + sw * .35), h = ((t * .012 * (1 + sw) + i * .37) % 1) * (1.0 + sw * .7);
        o.position.set(x + Math.cos(a) * r, y + .08 + h, z + Math.sin(a) * r); o.scale.setScalar(.045 + (i % 3) * .015 + sw * .01);
      });
      if (sw > 0 && alive && t % 4 === 0) fx.burst(x, y + .1, z, 1, { color: SANDS, speed: 1.2, up: 1.1 + sw, size: .09, life: .7, grav: -.2, spread: .5 });

      /* ---- cutscene extras: the final hit, the line, golden light ---- */
      let tint = 0;
      if (mine) {
        const ct = cut.t;
        if (ct === cfg.swirlAt) fx.ring('ground', x, y + .06, z, C.SAND, .4, 3.5, .8, .5);
        if (ct === cfg.vapeAt + 34) S.exhale = 45;
        if (ct === cfg.lineAt) { fx.ring('ground', x, y + .08, z, C.GOLD2, .5, 8, .55, .7); fx.ring('sphere', x, y + 1.2, z, 0xffffff, .5, 4, .4, .5); fx.burst(x, y + .2, z, 40, { color: SANDS, speed: 6, size: .16, life: .9, grav: 1, up: 1.4, spread: .4 }); }
        tint = clamp((ct - 24) / 70, 0, 1) * .8;
        rig.mats.bm.emissive.setHex(ct > cfg.lineAt ? C.GOLD : 0); rig.mats.bm.emissiveIntensity = ct > cfg.lineAt ? .25 + .15 * Math.sin(ct * .3) : 1;
      }
      /* ---- storm lighting: golden light while ANY Gold's storm runs; lightning flashes ---- */
      const ST = K.storm; if (ST.flash > 0) ST.flash = Math.max(0, ST.flash - dt * 5);
      const stormK = m.frame - ST.last < 9 && ST.owner === f.id ? ST.k : 0; S.sk = (S.sk || 0) + (stormK - (S.sk || 0)) * .08; if (S.sk < .004) S.sk = 0;
      lightScene(S, scene, Math.max(S.sk * .85, tint), ST.owner === f.id ? ST.flash : 0);

      /* ---- spawn: a small golden sandstorm ---- */
      if (S.spawnT > 0 && alive) {
        S.spawnT--; const q = S.spawnT / 70;
        S.spawn.visible = true; S.spawn.position.set(x, y + 1.3, z); S.spawn.rotation.y = t * .35; S.spawn.scale.set(1 + (1 - q) * .7, 1, 1 + (1 - q) * .7); S.spawn.material.opacity = .55 * Math.sin(q * PI) * (q > .1 ? 1 : q / .1);
        rig.group.scale.setScalar(scl * (.6 + .4 * ease(clamp((1 - q) * 3, 0, 1))));
        if (t % 2 === 0) fx.burst(x, y + .2, z, 2, { color: SANDS, speed: 2.2, up: 2.2 * q + .5, size: .1, life: .6, grav: -.6, spread: .8 });
      } else S.spawn.visible = false;

      /* ---- victory: a pile of sand to sit on ---- */
      const win = info.win; S.pile.visible = !!win;
      if (win) { S.pile.position.set(x, y, z); S.pile.scale.setScalar(.8 * ease(clamp((m.frame - (S.winStart || (S.winStart = m.frame))) / 25, 0, 1)) + .01); }
      else S.winStart = 0;

      /* ---- taunt: a retractable queue barrier appears in front of him ---- */
      const tq = info.taunt;
      S.barrier.visible = alive && tq >= 0 && tq < .96;
      if (S.barrier.visible) { const k = ease(clamp(tq / .08, 0, 1)) * (1 - ease(clamp((tq - .9) / .06, 0, 1))); S.barrier.position.set(x + Math.sin(ang) * 1.5, y, z + Math.cos(ang) * 1.5); S.barrier.rotation.y = ang; S.barrier.scale.set(k + .001, k + .001, k + .001); if (tq < .09 && t % 2 === 0) fx.burst(S.barrier.position.x, y + .1, S.barrier.position.z, 2, { color: [C.GOLD, 0xffffff], speed: 1.5, size: .08, life: .3, grav: 1 }); }

      /* ---- defeat: drops the rifle, collapses into a small pile of sand ---- */
      S.drop.visible = false;
      if (!alive && S.def.t >= 0) {
        const d = S.def; d.t++;
        if (d.t > 420) { S.def = { t: -1 }; S.pile.visible = false; rig.bodyMat.color.copy(S.bodyBase); rig.group.scale.setScalar(scl); }
        else {
          const A_ = m.arena, r = Math.hypot(S.last.x, S.last.z), lim = A_.radius - 1.6, sc = r > lim ? lim / r : 1, gx = S.last.x * sc, gz = S.last.z * sc, q = ease(clamp(d.t / 24, 0, 1)), c = ease(clamp((d.t - 22) / 46, 0, 1));
          rig.group.visible = d.t < 90; rig.group.rotation.set(-q * .35, S.last.ang, 0); rig.group.position.set(gx, 0, gz); rig.group.scale.set(scl, Math.max(.001, scl * (1 - c * .97)), scl);
          rig.armL.rotation.set(H - 1.0 * q, .6 * q, 0); rig.armR.rotation.set(-.3 * q, 0, -.5 * q); rig.legL.rotation.x = -.9 * q; rig.legR.rotation.x = -.9 * q; rig.upper.rotation.set(.35 * q, 0, 0); rig.upper.position.y = .55 - .2 * q; rig.headG.rotation.set(.4 * q, 0, 0);
          rig.bodyMat.color.copy(S.bodyBase).lerp(S.sandC || (S.sandC = new THREE.Color(C.SAND)), c);
          if (rig.held) rig.held.visible = d.t < 6;
          S.drop.visible = d.t >= 6; { const fall = clamp((d.t - 6) / 14, 0, 1); S.drop.position.set(gx + Math.sin(S.last.ang) * .55, lerp(.9, .09, fall * fall), gz + Math.cos(S.last.ang) * .55); S.drop.rotation.set(lerp(-.4, H * .96, fall), S.last.ang + .6, .1); }
          S.pile.visible = d.t >= 16; S.pile.position.set(gx, 0, gz); S.pile.scale.setScalar(.01 + .75 * ease(clamp((d.t - 16) / 60, 0, 1)) * (d.t > 360 ? 1 - (d.t - 360) / 60 : 1));
          if (d.t > 22 && d.t < 80 && d.t % 2 === 0) fx.burst(gx, 1.0 * (1 - c) + .1, gz, 3, { color: SANDS, speed: 1.4, size: .1, life: .7, grav: 5, spread: .5 });
          if (d.t === 24) { fx.ring('ground', gx, .06, gz, C.SAND, .3, 2.4, .5, .6); }
        }
      }
    }
  });
})();
