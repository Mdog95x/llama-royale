/* ==== characters/green_llama/visuals.js — Green Llama's body, poses and per-fighter effects (BROWSER) ====
   Plugs into the shared registries (nothing in the shared renderer mentions Green Llama):
     attackPoses  gm1 / gm2 (jabs) / gm3 (spin kick) / gm4 (finisher), breakdown (huge scream wind-up), duster (dash), beer (chug + throw), propel, brace (Gas Counter)
     animations   goy_blast (cutscene: shaking, pocket search, no beer, rage up, turn, bend)
     poseHooks    idle (relaxed, then the shakes by Rage level), taunt (green_taunt), victory, the blast (bent over, aimed), relief
     posePost     fast loping stride; the SHAKES are an upper-body tremble only (movement is never affected)
     charFx       green shirt + jeans + sneakers, a beer can in hand, face states (relaxed -> twitching -> screaming), rage glow + sweat,
                  lightning around him in the ultimate, the exhaust flame while propelling, the green concert lighting, defeat pose
   Everything here is COSMETIC: the shakes never change what he does. His hit-capsule is the same as every fighter's.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.greenKit, C = K.C, ID = K.ID, PI = Math.PI, TAU = K.TAU, H = K.H;
  const { clamp, lerp, ease, out, part, parts, SPH, BOX, CYL, add } = K;
  const A = R.attackPoses;

  /* ---------------------------------------------------------------- attack poses */
  A.gm1 = function (P, ph, p) {                   // left jab
    P.rate = 1; P.rR = .5; P.rS = .1; P.legA = .3; P.legB = -.3; P.hip = -.04;
    if (ph === 'w') { P.lR = lerp(.4, 1.2, ease(p)); P.twist = .2 * p; }
    else if (ph === 'a') { P.lR = lerp(1.2, H, out(p)); P.twist = lerp(.2, -.35, p); P.lean = .18; }
    else { P.lR = lerp(H, .3, ease(p)); P.twist = lerp(-.35, 0, p); P.lean = lerp(.18, 0, p); }
  };
  A.gm2 = function (P, ph, p) {                   // right cross
    P.rate = 1; P.lR = .5; P.lS = .1; P.legA = -.3; P.legB = .3; P.hip = -.05;
    if (ph === 'w') { P.rR = lerp(.4, 1.3, ease(p)); P.twist = -.25 * p; }
    else if (ph === 'a') { P.rR = lerp(1.3, H, out(p)); P.twist = lerp(-.25, .4, p); P.lean = .22; }
    else { P.rR = lerp(H, .3, ease(p)); P.twist = lerp(.4, 0, p); P.lean = lerp(.22, 0, p); }
  };
  A.gm3 = function (P, ph, p, a) {                // spinning kick
    P.rate = .9; P.lR = P.rR = 1.2; P.lS = P.rS = .5; P.legA = 0; P.legB = 0;
    if (ph === 'w') { P.twist = -.3 * p; P.lean = -.1 * p; P.legB = -.4 * p; }
    else if (ph === 'a') { P.spin = ease(p) * TAU; P.legA = 1.6; P.legB = -.2; P.hip = -.1; P.lean = .15; }
    else { P.spin = TAU; P.legA = lerp(1.6, 0, ease(p)); P.lean = lerp(.15, 0, p); }
  };
  A.gm4 = function (P, ph, p) {                   // the launching finisher: a big hook
    P.rate = .85; P.hip = -.1; P.legA = .4; P.legB = -.4;
    if (ph === 'w') { P.rR = lerp(.4, 3.0, ease(p)); P.lR = lerp(.4, 1.0, p); P.lean = -.3 * p; P.twist = .5 * p; }
    else if (ph === 'a') { P.rR = lerp(3.0, H, out(p)); P.rS = lerp(.2, .8, p); P.lR = 1.0; P.lean = lerp(-.3, .5, out(p)); P.twist = lerp(.5, -.7, out(p)); P.hip = -.2; }
    else { P.rR = lerp(H, .3, ease(p)); P.lean = lerp(.5, .1, ease(p)); P.twist = lerp(-.7, 0, p); P.hip = lerp(-.2, 0, p); P.lR = .5; }
  };
  A.breakdown = function (P, ph, p, a) {          // Heavy Beerless Breakdown: shaking fists overhead, a scream, then the slam
    P.rate = .7; P.legA = .3; P.legB = -.3;
    if (ph === 'w') { const q = ease(p); P.lR = P.rR = lerp(.5, 3.1, q); P.lS = P.rS = .3; P.lean = -.3 * q; P.headX = -.45 * q; P.hip = -.1 * q; P.sway = Math.sin(a.t * 1.1) * .06 * q; }
    else if (ph === 'a') { P.lR = P.rR = lerp(3.1, .9, out(p)); P.lean = lerp(-.3, .8, out(p)); P.headX = .25; P.hip = -.35; P.legA = .6; P.legB = -.5; }
    else { P.lR = P.rR = lerp(.9, .3, ease(p)); P.lean = lerp(.8, .1, ease(p)); P.hip = lerp(-.35, 0, p); P.headX = .2 * (1 - p); }
  };
  A.duster = function (P, ph, p, a) {             // Crop Duster: a low sprinting lean, arms back
    P.rate = 1.1; P.lean = .6; P.hip = -.2; P.lR = P.rR = -1.0; P.lS = P.rS = .3; P.legA = .9 * Math.sin(a.t * .7); P.legB = -P.legA; P.headX = .15;
  };
  A.propel = function (P, ph, p, a) {             // Fart Propulsion: a rocket pose, bent forward, arms swept back
    P.rate = 1; P.lean = .85; P.hip = -.3; P.lR = P.rR = -1.3; P.lS = P.rS = .15; P.legA = -.3; P.legB = -.45; P.headX = -.1; P.sway = Math.sin(a.t * 1.6) * .03;
  };
  A.beer = function (P, ph, p, a) {               // Emergency Beer: crack, chug (head back), then throw the can
    const t = a.t; P.rate = .7; P.legA = .15; P.legB = -.15;
    if (t < 8) { P.lR = lerp(.3, 1.2, t / 8); P.rR = .4; }
    else if (t < 24) { const q = ease(clamp((t - 8) / 6, 0, 1)); P.lR = lerp(1.2, 2.5, q); P.headX = -.7 * q + Math.sin(t * .6) * .04; P.lean = -.22 * q; P.rR = .5; }
    else { const q = clamp((t - 24) / 5, 0, 1); P.lR = lerp(2.5, H, out(q)); P.headX = lerp(-.7, .1, q); P.lean = lerp(-.22, .25, q); P.twist = lerp(0, -.3, q); }
  };
  A.brace = function (P, ph, p, a) {              // Gas Counter: a brace, crouched with a tight face; the fizzle is a shrug
    const t = a.t, win = (a.move && a.move.windup) || 22; P.rate = .7; P.hip = -.18; P.lean = .12; P.legA = .5; P.legB = -.5; P.lR = P.rR = 1.0; P.lS = P.rS = .45; P.headX = .1;
    if (t >= win) { const q = clamp((t - win) / 8, 0, 1); P.hip = lerp(-.18, 0, q); P.lean = 0; P.lR = P.rR = lerp(1.0, 1.3, Math.sin(q * PI)); P.lS = P.rS = .6; P.headX = -.1; }                   // the shrug
  };

  /* ---------------------------------------------------------------- the cutscene (lines up with the pure timeline) */
  R.animations.register('goy_blast', (t, def) => {
    const c = def.ultimate.cutscene, P = { rate: .5, legA: .1, legB: -.1, rR: .3, rS: .12, lR: .3, lS: .12, hideHeld: false };
    const shake = Math.sin(t * 2.6) * clamp((t - c.shakeAt) / 20, 0, 1) * .05;
    P.sway = shake;
    if (t < c.pocketsAt) { P.lR = P.rR = .5; P.lean = .05; }
    else if (t < c.noBeerAt) { const k = Math.floor((t - c.pocketsAt) / 9) % 2; P.lR = k ? -.4 : .2; P.rR = k ? .2 : -.4; P.lS = P.rS = -.25; P.hip = -.05; P.headX = .15; P.lean = .12; P.legA = Math.sin(t * .5) * .1; P.legB = -P.legA; }   // patting every pocket
    else if (t < c.turnAt) { const q = ease(clamp((t - c.noBeerAt) / 10, 0, 1)); P.lR = P.rR = lerp(.2, 2.6, q); P.lS = P.rS = .6; P.headX = -.45 * q; P.lean = -.15 * q; P.sway = Math.sin(t * 3.3) * .06 * q; }          // NO BEER: arms up, shaking
    else if (t < c.bendAt) { const q = ease(clamp((t - c.turnAt) / 36, 0, 1)); P.spin = q * PI; P.lR = P.rR = lerp(2.6, .6, q); P.lean = .1 * q; P.headX = lerp(-.45, .1, q); P.sway = Math.sin(t * 3.3) * .04; }              // turns around
    else { const q = ease(clamp((t - c.bendAt) / 30, 0, 1)); P.spin = PI; P.lean = lerp(.1, 1.0, q); P.hip = -.25 * q; P.lR = P.rR = lerp(.6, -.6, q); P.lS = P.rS = .2; P.headX = -.35 * q; P.legA = .2 * q; P.legB = -.3 * q; P.sway = Math.sin(t * 3.8) * .05; }     // bends over (the camera stays tasteful)
    return P;
  });

  /* ---------------------------------------------------------------- idle / taunt / victory / ultimate states */
  R.poseHooks.register(ID, (P, { rig, f, def, m }) => {
    const t = m.frame, S = rig.fxState; if (!S) return false; const p = f.p || {}, lvl = p.lvl || 0;
    const info = S.pose = { win: false, taunt: -1, blast: false, relief: false, celebrate: false };
    if (K.isWinner(m, f)) { info.win = true; P.rate = .6; P.lR = P.rR = 2.8 + Math.sin(t * .4) * .3; P.lS = P.rS = .3; P.hip = Math.abs(Math.sin(t * .2)) * .1 - .02; P.legA = Math.sin(t * .4) * .3; P.legB = -P.legA; P.sway = Math.sin(t * .2) * .05; return true; }
    if (f.tauntT > 0) {                                                                   // a lazy "this is fine" shrug and a toot
      const total = def.taunt ? def.taunt.frames : 130, q = 1 - f.tauntT / total; info.taunt = q; P.rate = .6; P.legA = .1; P.legB = -.1;
      if (q < .35) { const k = ease(q / .35); P.lR = P.rR = lerp(.4, 1.0, k); P.lS = P.rS = lerp(.1, .7, k); P.headX = .1 * k; }
      else if (q < .6) { P.lR = P.rR = 1.0; P.lS = P.rS = .7; P.sway = Math.sin(t * .6) * .03; }
      else { const k = Math.abs(Math.sin((q - .6) * 14)); P.rR = 2.4 + k * .6; P.lR = .6; P.lean = -.08; P.hip = k * .04; }
      return true;
    }
    if (f.state === 'ult' && f.ultActive) {                                               // the blast: bent over, aiming the stream
      info.blast = true; P.rate = .5; P.lean = .95; P.hip = -.3; P.lR = P.rR = -.7; P.lS = P.rS = .2; P.headX = -.3; P.legA = .15; P.legB = -.3; P.sway = Math.sin(t * 3.9) * .05 * (1 + (p.gPh || 0)); return true;
    }
    if (f.state === 'ult') { info.relief = true; P.rate = .5; P.lR = P.rR = .35; P.lS = P.rS = .2; P.headX = Math.sin(t * .05) * .5; P.lean = -.05; P.hip = 0; return true; }       // relief: looks around
    if (f.state === 'neutral' && f.ground && Math.hypot(f.vx, f.vz) < .012 && !(f.respawnT > 0)) {
      /* idle: relaxed slouch while satisfied; the shakes build with Rage (cosmetic) */
      const sh = lvl >= 3 ? 1 : lvl >= 2 ? .6 : lvl >= 1 ? .2 : 0;
      P.rate = .5; P.hip = -.01 + (lvl >= 1 ? 0 : 0); P.legA = .06; P.legB = -.06; P.lR = P.rR = .35 + sh * .1; P.lS = P.rS = .12 + sh * .12; P.lean = lvl === 0 ? .03 : -.02;
      P.sway = Math.sin(t * (lvl >= 3 ? 4.2 : 3.0)) * (.01 + sh * .045); if (lvl >= 3) { P.headX = Math.sin(t * 5.1) * .05; P.lR += Math.sin(t * 5.7) * .25; P.rR += Math.cos(t * 6.1) * .25; }
      return true;
    }
    return false;
  });
  R.posePost.register(ID, (P, { f, m, rig }) => {
    const S = rig.fxState, p = f.p || {}, t = m.frame, lvl = p.lvl || 0; if (S && S.pose) { S.pose.win = false; S.pose.taunt = -1; }
    const sp = Math.hypot(f.vx, f.vz);
    if (f.state === 'neutral' && f.ground && sp > .012) {                                 // quick lope: shorter, faster steps
      P.legA *= 1.15; P.legB *= 1.15; P.lean += f.sprinting ? .22 : .06; P.hip += Math.abs(Math.sin(rig.phase)) * .015;
      if (lvl >= 2) P.sway += Math.sin(t * 4) * .02 * (lvl - 1);                          // the shakes carry on while moving (upper body only)
    }
    if (!f.ground && f.state === 'neutral') { if (f.vy > .02) { P.lR = 2.0; P.rR = 2.0; P.legA = .8; P.legB = .3; } }
  });

  /* ---------------------------------------------------------------- per-fighter extras */
  const _v = new THREE.Vector3();
  function lights(S, scene, k) {                                                                 // green concert lighting; restored exactly when it ends
    if (!S.tint && k <= 0) return; if (!scene.background || !scene.background.clone) return;
    if (!S.tint) S.tint = { bg: scene.background.clone(), fog: scene.fog ? scene.fog.color.clone() : null };
    const T = S.tint, kk = clamp(k, 0, 1);
    scene.background.copy(T.bg).lerp(S.tintBg, kk * .6); if (scene.fog && T.fog) scene.fog.color.copy(T.fog).lerp(S.tintFog, kk * .5);
    S.hemi.intensity = .6 * kk; S.spot.intensity = 1.5 * kk;
    if (k <= 0) { scene.background.copy(T.bg); if (scene.fog && T.fog) scene.fog.color.copy(T.fog); S.hemi.intensity = 0; S.spot.intensity = 0; S.tint = null; }
  }

  R.charFx.register(ID, {
    init({ rig, def, scene }) {
      const bw = def.appearance.widthMul, S = { pose: {}, def: { t: -1 }, last: { x: 0, y: 0, z: 0, ang: 0 }, spawnT: 0, can: 0, flame: 0, ang: 0 };
      const upper = rig.upper, headG = rig.headG, armL = rig.armL, armR = rig.armR;
      /* a relaxed green T-shirt, jeans, sneakers, a backwards cap */
      parts([['cyl', C.SHIRT, bw * .5, .03, .31, 0, .28, 0], ['cyl', C.SHIRT, bw * .5, .03, .31, 0, .88, 0], ['sph', C.YEL, .1, .1, .02, 0, .6, .31]], upper);
      [rig.legL, rig.legR].forEach(l => parts([['cyl', C.JEANS, .17, .34, .17, 0, -.2, 0], ['sph', C.WHITE, .15, .08, .22, 0, -.5, .06], ['box', C.GREEND, .14, .02, .1, 0, -.46, .16]], l));
      parts([['cyl', C.GREEN, .23, .05, .24, 0, .17, 0], ['box', C.GREEN, .2, .02, .14, 0, .15, -.22]], headG);
      /* face: eyes that twitch, a mouth that goes from a smile to a scream */
      S.mouth = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: 0x3b1d1d })); S.mouth.position.set(0, .035, .226); S.mouth.scale.set(.06, .016, .014); headG.add(S.mouth);
      S.sweat = [-1, 1].map(s => { const o = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: 0x9adfff, transparent: true, opacity: .8 })); o.scale.set(.02, .035, .02); o.position.set(s * .14, .12, .2); o.visible = false; headG.add(o); return o; });
      S.canMesh = parts([['cyl', C.CAN, .06, .17, .06, 0, 0, .7], ['cyl', C.CANG, .062, .12, .062, 0, 0, .7], ['cyl', C.FOAM, .064, .02, .064, 0, .09, .7]]); S.canMesh.visible = false; armL.add(S.canMesh);
      S.glow = new THREE.Mesh(SPH(), add(C.BOLT, 0)); S.glow.scale.set(.7, 1.1, .7); S.glow.position.y = .6; rig.group.add(S.glow);
      S.flame = new THREE.Mesh(new THREE.ConeGeometry(.2, 1, 10), add(C.FIRE, 0)); S.flame.rotation.x = -H; S.flame.visible = false; scene.add(S.flame);
      S.bolts = []; for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.06, 2.6, .06), add(C.BOLT, 0)); b.visible = false; scene.add(b); S.bolts.push(b); }
      S.hemi = new THREE.HemisphereLight(0x5aff7a, 0x0a3a1a, 0); scene.add(S.hemi); S.spot = new THREE.PointLight(0x7aff4a, 0, 24); S.spot.position.set(0, 7, 0); scene.add(S.spot);
      S.tintBg = new THREE.Color(0x082a14); S.tintFog = new THREE.Color(0x1f6a30); S.bodyBase = rig.bodyMat.color.clone();
      return S;
    },
    dispose({ rig, scene }) {
      const S = rig.fxState; if (!S) return;
      [S.flame, S.hemi, S.spot].concat(S.bolts).forEach(o => scene.remove(o));
      if (S.tint) { scene.background.copy(S.tint.bg); if (scene.fog && S.tint.fog) scene.fog.color.copy(S.tint.fog); S.tint = null; }
    },
    frame(ctx) {
      const { rig, state: S, def, f, m, fx, scene, x, y, z, ang, scl, cut, alive, evs } = ctx, t = m.frame, mine = !!cut && cut.owner === f.id, cfg = def.ultimate.cutscene, p = f.p || {}, lvl = K.lvlOf(f);
      const info = mine ? {} : (S.pose || {}), mv = f.state === 'attack' && f.act && f.act.move, mid = mv ? mv.id : '', blast = f.state === 'ult' && f.ultActive;
      for (const ev of evs) if (ev.id === f.id || ev.owner === f.id) {
        switch (ev.type) {
          case 'beer_open': S.can = ev.frames + 6; break;
          case 'spawn': case 'respawn': S.def = { t: -1 }; S.spawnT = 60; rig.bodyMat.color.copy(S.bodyBase); break;
          case 'eliminated': S.def = { t: 0 }; break;
          case 'ko': if (f.stocks > 0) S.def = { t: -1 }; break;
          case 'prop_start': S.flame = S.flame || null; S.flameT = 40; break;
        }
      }
      if (alive && f.y > -2.5) { S.last.x = x; S.last.y = y; S.last.z = z; S.last.ang = ang; }
      /* ---- face: smile -> twitch -> scream with Rage; the scream in the breakdown and the cutscene ---- */
      const ct = mine ? cut.t : -1, scream = mid === 'beerless_breakdown' || (mine && ct >= cfg.noBeerAt && ct < cfg.turnAt) || (blast && (p.gPh || 0) >= 2);
      if (scream) S.mouth.scale.set(.08, .06 + Math.abs(Math.sin(t * .6)) * .04, .02);
      else if (f.state === 'hitstun') S.mouth.scale.set(.04, .035, .016);
      else if (blast) S.mouth.scale.set(.065, .03 + Math.abs(Math.sin(t * .5)) * .02, .016);
      else if (lvl >= 3) S.mouth.scale.set(.07, .03 + Math.abs(Math.sin(t * 1.1)) * .02, .018);
      else if (lvl >= 1) S.mouth.scale.set(.06, .014, .014);
      else S.mouth.scale.set(.065, .02, .014);                                                            // a relaxed smile
      S.sweat.forEach((o, i) => { o.visible = alive && lvl >= 2 && !blast; if (o.visible) o.position.y = .12 - ((t * .004 + i * .4) % 1) * .1; });
      /* ---- the rage glow (more of it, and flickering, as Rage climbs) ---- */
      const g = alive ? (lvl >= 3 ? .22 + Math.sin(t * .6) * .06 : lvl === 2 ? .08 : 0) + (blast ? .22 : 0) : 0; S.glow.material.opacity += (g - S.glow.material.opacity) * .2; S.glow.visible = S.glow.material.opacity > .01;
      if (alive && lvl >= 3 && t % 8 === 0) fx.burst(x, y + 1.9 * scl, z, 1, { color: [C.BOLT, 0xff6a2a], speed: .8, up: 1, size: .06, life: .4, grav: 0, spread: .6 });
      /* ---- the can in his hand: Emergency Beer, the celebration, and the cutscene's ghost-memory of one is NOT shown (he has none) ---- */
      if (S.can > 0) S.can--;
      S.canMesh.visible = alive && (S.can > 0 || (p.celT > 0) || mid === 'emergency_beer');
      /* ---- the exhaust flame while propelling (a cartoon jet, cosmetic) ---- */
      const prop = alive && (mid === 'fart_propulsion' || (S.flameT > 0 && f.state === 'attack')); if (S.flameT > 0) S.flameT--;
      S.flame.visible = !!prop; S.flame.material.opacity = prop ? .5 + Math.sin(t * 1.3) * .15 : 0;
      if (prop) { const d = f.atkAng != null ? f.atkAng : ang, bx = Math.sin(d), bz = Math.cos(d); S.flame.position.set(x - bx * .9, y + .7 * scl, z - bz * .9); S.flame.rotation.set(0, d, 0); S.flame.rotateX(H); S.flame.scale.set(1, .8 + Math.random() * .5, 1); }
      /* ---- the ultimate's lightning (a few thin green bolts that flicker around the arena) ---- */
      const bolting = alive && (mine ? ct >= cfg.rageMaxAt - 4 : blast);
      S.bolts.forEach((b, i) => { b.visible = bolting && ((t + i * 7) % 11 < 4); if (b.visible) { const a = i / 4 * TAU + t * .01 + (mine ? 0 : .7), r = 2 + (i % 2) * 1.5; b.position.set(x + Math.cos(a) * r, y + 1.4, z + Math.sin(a) * r); b.rotation.z = (Math.random() - .5) * .5; b.material.opacity = .75; } });
      /* ---- green concert lighting (cutscene + blast) ---- */
      const lk = mine ? clamp((ct - cfg.lightsFrom) / 40, 0, 1) : (blast ? 1 : 0); S.lk = (S.lk || 0) + (lk - (S.lk || 0)) * .12; if (S.lk < .004) S.lk = 0;
      lights(S, scene, S.lk); if (S.lk > .1) S.spot.position.set(x, 8, z);
      /* ---- the arena goes SILENT-looking too: a quick dim during the hush, before the metal kicks in ---- */
      /* ---- spawn: a small can-pop puff ---- */
      if (S.spawnT > 0 && alive) { S.spawnT--; if (S.spawnT === 58) fx.burst(x, y + 1, z, 8, { color: [C.GREEN2, C.LIME, 0xffffff], speed: 3, size: .1, life: .5, grav: 1 }); }
      /* ---- celebrations ---- */
      if (alive && info.win && t % 4 === 0) fx.burst(x, y + 2.6, z, 3, { color: [C.GREEN2, C.LIME, C.YEL, 0xffffff], speed: 3, up: 3, size: .1, life: 1, grav: 4 });
      /* ---- defeat: face-down, a lazy wave ---- */
      if (!alive && S.def.t >= 0) {
        const d = S.def; d.t++;
        if (d.t > 400) { S.def = { t: -1 }; rig.bodyMat.color.copy(S.bodyBase); rig.group.scale.setScalar(scl); rig.group.visible = true; }
        else {
          const A_ = m.arena, r = Math.hypot(S.last.x, S.last.z), lim = A_.radius - 1.6, sc = r > lim ? lim / r : 1, gx = S.last.x * sc, gz = S.last.z * sc, q = ease(clamp(d.t / 26, 0, 1));
          rig.group.visible = d.t < 380; rig.group.rotation.set(-q * 1.45, S.last.ang, 0); rig.group.position.set(gx, .22 * q, gz); rig.group.scale.setScalar(scl);
          rig.armL.rotation.set(2.6 * q, .3, 0); rig.armR.rotation.set(-2.0 * q + Math.sin(d.t * .2) * .2 * q, 0, -.4 * q); rig.legL.rotation.x = -.5 * q; rig.legR.rotation.x = .6 * q; rig.upper.rotation.set(0, 0, 0); rig.headG.rotation.set(.3 * q, 0, .3 * q);
          if (d.t === 26) fx.ring('ground', gx, .06, gz, C.GREEN2, .3, 2.0, .5, .5);
        }
      }
    }
  });
})();
