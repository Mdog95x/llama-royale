/* ==== characters/neon_llama/visuals.js — Neon's body, poses and per-fighter effects (BROWSER) ====
   Plugs into the shared registries (nothing in the shared renderer mentions Neon Llama):
     props         pink_guitar (held electric guitar)
     attackPoses   guitar_strum (Power Chord), neon_finisher (heavy launcher), neon_croc (Croc Toss), neon_boost (Guitar Boost); jab / hook use the shared poses
     animations    guitar_strum (legacy strum), neon_ult (cutscene: raised fists, close-up, building feedback)
     poseHooks     idle, taunt (a guitar riff), victory (a guitar solo beside a neon P.T. Cruiser), ultimate-ready (electrical effects), Momentum posture
     charFx        outfit and neon glow (stronger with Momentum), disgust face, spawn (arrives in a neon P.T. Cruiser), defeat (drops the guitar), neon concert lighting, shirt adjust
   Everything here is COSMETIC. Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.neonKit, C = K.C, ID = K.ID, PI = Math.PI, TAU = K.TAU, H = K.H;
  const { clamp, lerp, ease, out, part, parts, SPH, add } = K;
  const A = R.attackPoses;

  LR.render.props.register('pink_guitar', () => {
    const g = new THREE.Group(), gt = K.guitar(1); g.add(gt);
    g.position.set(0, .95, .3); g.rotation.z = .5; return g;
  });

  /* ---------------------------------------------------------------- attack poses */
  A.guitar_strum = function (P, ph, p, a) {                       // plant, wind the strumming arm back, one big windmill strum
    const t = a.t, w = (a.move && a.move.windup) || 14; P.rate = .8; P.legA = .35; P.legB = -.35; P.prop = 'pink_guitar'; P.lS = -.1; P.lR = 1.0;
    if (t < w) { const k = ease(t / w); P.rR = lerp(.6, 3.0, k); P.rS = -.1; P.lean = -.12 * k; P.headX = -.12 * k; P.twist = .25 * k; }
    else { const k = clamp((t - w) / 6, 0, 1); P.rR = lerp(3.0, .5, out(k)); P.rS = -.15; P.lean = lerp(-.12, .3, out(k)); P.twist = lerp(.25, -.3, out(k)); P.hip = -.08; }
  };
  A.neon_finisher = function (P, ph, p) {                          // heavy launching uppercut-style finisher
    P.rate = .9; P.legA = .45; P.legB = -.4;
    if (ph === 'w') { P.rR = lerp(.2, -.6, ease(p)); P.lean = .3 * p; P.hip = -.16 * p; P.lR = .5; }
    else if (ph === 'a') { P.rR = lerp(-.6, 2.7, out(p)); P.lean = lerp(.3, -.3, out(p)); P.hip = -.08; P.lR = .6; }
    else { P.rR = lerp(2.7, .5, ease(p)); P.lean = lerp(-.3, .1, p); P.lR = .5; }
  };
  A.neon_croc = function (P, ph, p, a) {                           // winds up with a held Croc, flinging it with disgust
    const t = a.t, w = (a.move && a.move.windup) || 16; P.rate = .75; P.legA = .3; P.legB = -.3;
    if (t < w) { const k = ease(t / w); P.rR = lerp(.8, 2.8, k); P.rS = .1; P.lean = -.15 * k; P.headX = -.2 * k; P.headZ = .08 * k; P.lR = .5; }
    else { const k = clamp((t - w) / 8, 0, 1); P.rR = lerp(2.8, .4, out(k)); P.lean = lerp(-.15, .3, out(k)); P.twist = -.3 * out(k); P.lR = .5; }
  };
  A.neon_boost = function (P, ph, p, a) {                          // guitar swung down and back: a rocket-launch power slide
    const t = a.t, w = (a.move && a.move.windup) || 6; P.rate = .8; P.prop = 'pink_guitar';
    if (t < w) { P.lR = P.rR = lerp(.6, 2.4, ease(t / w)); P.hip = -.2; P.legA = .8; P.legB = .8; P.lean = -.1; }
    else { P.lR = P.rR = 2.6; P.lS = .5; P.rS = -.5; P.lean = lerp(.2, .5, clamp((t - w) / 12, 0, 1)); P.legA = -.3; P.legB = -.6; P.headX = -.2; }
  };

  /* legacy strum (kept for the standalone splash pose lookup) */
  R.animations.register('guitar_strum', t => ({ lR: .85 + Math.sin(t * .9) * .5, lS: -.1, rR: 1.1, rS: -.15, lean: .04, prop: 'pink_guitar' }));

  /* ---------------------------------------------------------------- the cutscene (lines up with the pure timeline) */
  R.animations.register('neon_ult', (t, def) => {
    const c = def.ultimate.cutscene, P = { rate: .5, legA: .2, legB: -.2, rR: .5, rS: .1, lR: .5, lS: .1, prop: 'pink_guitar' };
    const k = ease(clamp((t - c.fistsAt) / 14, 0, 1)), fb = clamp((t - c.feedbackAt) / 50, 0, 1);
    if (t < c.fistsAt) { P.lR = P.rR = lerp(.5, 1.0, ease(t / c.fistsAt)); P.lean = .06; }
    else { P.lR = P.rR = lerp(1.0, 3.0, k); P.lS = lerp(.1, .45, k); P.rS = -P.lS; P.lean = lerp(.06, -.22, k); P.headX = lerp(0, -.3, k); P.sway = Math.sin(t * (.5 + fb * 2)) * .05 * (.4 + fb); P.headZ = Math.sin(t * 1.7) * .06 * fb; if (t >= c.lineAt) { P.headX = -.45; P.lean = -.3; } }
    return P;
  });

  /* ---------------------------------------------------------------- idle / taunt / victory / ready */
  R.poseHooks.register(ID, (P, { rig, f, def, m }) => {
    const t = m.frame, S = rig.fxState; if (!S) return false; const lvl = K.lvlOf(f), info = S.pose = { win: false, taunt: -1, ready: false };
    if (K.isWinner(m, f)) {                                                                                                   // victory: a guitar solo beside a neon P.T. Cruiser
      info.win = true; const k = S.winT = (S.winT || 0) + 1; P.rate = .6; P.prop = 'pink_guitar'; P.legA = .25; P.legB = -.2; P.lean = -.18; P.headX = -.3 + Math.sin(t * .5) * .08;
      P.lR = 1.0 + Math.sin(k * .22) * .12; P.lS = -.1; P.rR = 1.2 + Math.sin(k * .7) * .7; P.rS = -.1; P.sway = Math.sin(t * .22) * .06; return true;
    } else S.winT = 0;
    if (f.tauntT > 0) {                                                                                                         // taunt: a guitar riff
      const total = def.taunt ? def.taunt.frames : 110, k = 1 - f.tauntT / total; info.taunt = k; P.rate = .7; P.prop = 'pink_guitar'; P.lR = 1.05; P.lS = -.1; P.rR = 1.2 + Math.sin(t * .9) * .6; P.rS = -.1; P.lean = -.1; P.headX = -.2 + Math.sin(t * .45) * .12; P.sway = Math.sin(t * .45) * .05; return true;
    }
    if (f.state === 'neutral' && f.ground && Math.hypot(f.vx, f.vz) < .012 && !(f.respawnT > 0)) {
      info.ready = f.meter >= 100 && !f.ultActive;
      P.rate = .5; P.legA = .08; P.legB = -.08; P.lR = P.rR = .3; P.lS = .15; P.rS = -.15; P.sway = Math.sin(t * 1.1) * .012;
      if (lvl >= 3) { P.lean = .1; P.lR = P.rR = .6; P.sway = Math.sin(t * 2.4) * .02; } else if (lvl === 2) { P.lean = .06; P.lR = P.rR = .45; } else if (lvl === 1) P.lean = .03;       // more fired up as Momentum builds
      if (info.ready) { P.rR = 1.0; P.headZ = Math.sin(t * 1.9) * .035; }
      return true;
    }
    return false;
  });
  R.posePost.register(ID, (P, { f, m, rig }) => {
    const S = rig.fxState; if (!S) return; if (S.pose) { S.pose.win = false; S.pose.taunt = -1; }
    if (S.shirtT > 0 && f.state === 'neutral') { const k = Math.sin(clamp(S.shirtT / 40, 0, 1) * PI); P.rR = lerp(P.rR, 1.1, k); P.rS = lerp(P.rS, .5, k); P.headX = lerp(P.headX || 0, .15, k); }                          // adjusts his shirt
    if (S.disgT > 0) { P.headX = (P.headX || 0) - .2; P.headZ = (P.headZ || 0) + .1; }
  });

  /* ---------------------------------------------------------------- per-fighter extras */
  function lights(S, scene, k) {                                                          // a neon concert tint (arena boundaries and opponents stay clearly visible); restored exactly
    if (!S.tint && k <= 0) return; if (!scene.background || !scene.background.clone) return;
    if (!S.tint) S.tint = { bg: scene.background.clone(), fog: scene.fog ? scene.fog.color.clone() : null };
    const T = S.tint, kk = clamp(k, 0, 1);
    scene.background.copy(T.bg).lerp(S.tintBg, kk * .4); if (scene.fog && T.fog) scene.fog.color.copy(T.fog).lerp(S.tintFog, kk * .35);
    if (k <= 0) { scene.background.copy(T.bg); if (scene.fog && T.fog) scene.fog.color.copy(T.fog); S.tint = null; }
  }
  const laneMat = () => new THREE.MeshBasicMaterial({ color: C.NEON, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

  R.charFx.register(ID, {
    init({ rig, def, scene }) {
      const bw = def.appearance.widthMul, S = { pose: {}, spawnT: 0, shirtT: 0, disgT: 0, carT: 0, lk: 0, tint: null, lanes: [], laneI: 0, drops: [], dropI: 0, lastPos: { x: 0, y: 0, z: 0, ang: 0 } };
      const headG = rig.headG;
      /* a dark band-tee with a neon trim and a neon-green stripe on each pant leg; a guitar strap across the chest */
      S.shirt = parts([['cyl', C.SHIRT, bw * .5, .46, .3, 0, .6, 0], ['cyl', C.NEON, bw * .505, .03, .305, 0, .4, 0], ['cyl', C.NEON, bw * .505, .03, .305, 0, .8, 0], ['box', C.NEON, .05, .7, .03, .12, .62, .31, 0, 0, .45, { emissive: C.NEON, emissiveIntensity: .5 }]], rig.upper);
      [rig.legL, rig.legR].forEach(l => parts([['cyl', 0x1c2224, .17, .34, .17, 0, -.2, 0], ['box', C.NEON, .02, .34, .17, .17, -.2, 0], ['box', C.DARK, .15, .08, .24, 0, -.5, .06]], l));
      S.glow = new THREE.Mesh(SPH(), add(C.NEON, 0)); S.glow.scale.set(.85, 1.25, .85); S.glow.position.y = .6; rig.group.add(S.glow);
      S.mouth = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: 0x2b1d1d })); S.mouth.position.set(0, .035, .226); S.mouth.scale.set(.07, .01, .012); S.mouth.visible = false; headG.add(S.mouth);
      /* the P.T. Cruiser that he spawns in / stands beside after winning */
      S.car = K.cruiser(0, 1); S.car.visible = false; scene.add(S.car);
      S.spotA = new THREE.PointLight(C.NEON, 0, 34); S.spotB = new THREE.PointLight(C.MINT, 0, 34); scene.add(S.spotA); scene.add(S.spotB);
      S.tintBg = new THREE.Color(0x07140a); S.tintFog = new THREE.Color(0x0e2a12);
      /* pooled floor lane markers (warnings before each car arrives) */
      for (let i = 0; i < 12; i++) { const lane = new THREE.Mesh(K.BOX(), laneMat()); lane.visible = false; scene.add(lane); const arrow = new THREE.Mesh(K.BOX(), laneMat()); arrow.visible = false; scene.add(arrow); S.lanes.push({ lane, arrow, t: 0, max: 1 }); }
      for (let i = 0; i < 3; i++) { const g = K.guitar(1); g.visible = false; scene.add(g); S.drops.push({ g, t: 0 }); }
      S.bodyBase = rig.bodyMat.color.clone();
      return S;
    },
    dispose({ rig, scene }) {
      const S = rig.fxState; if (!S) return;
      [S.spotA, S.spotB, S.car].concat(S.drops.map(d => d.g)).concat(S.lanes.map(l => l.lane)).concat(S.lanes.map(l => l.arrow)).forEach(o => o && scene.remove(o));
      if (S.tint) { scene.background.copy(S.tint.bg); if (scene.fog && S.tint.fog) scene.fog.color.copy(S.tint.fog); S.tint = null; }
      K.marksClear(scene);
    },
    frame(ctx) {
      const { rig, state: S, def, f, m, fx, scene, x, y, z, ang, scl, cut, alive, evs } = ctx, t = m.frame, mine = !!cut && cut.owner === f.id, cfg = def.ultimate.cutscene, p = f.p || {}, lvl = K.lvlOf(f);
      const info = mine ? {} : (S.pose || {}), ct = mine ? cut.t : -1, emp = p.mom != null && p.mom >= def.passive.mom.empowerAt;
      for (const ev of evs) {
        if (ev.type === 'car_warn' && ev.owner === f.id) {                                                                  // a lane marker: a bright strip along the whole lane, an arrow block at the entry
          const L = S.lanes[S.laneI++ % S.lanes.length], len = ev.len || 40, ex = ev.dx || 0, ez = ev.dz || 1, yaw = Math.atan2(ex, ez);
          L.t = L.max = Math.max(10, ev.frames || 36) + 14; L.lane.visible = L.arrow.visible = true;
          L.lane.position.set(ev.x + ex * len * .5, ev.y + .08, ev.z + ez * len * .5); L.lane.rotation.set(0, yaw, 0); L.lane.scale.set((ev.half || 1.3) * 2, .02, len);
          L.arrow.position.set(ev.x + ex * 1.2, ev.y + .12, ev.z + ez * 1.2); L.arrow.rotation.set(0, yaw, 0); L.arrow.scale.set((ev.half || 1.3) * 2.2, .04, 1.2);
        }
        if (ev.id !== f.id && ev.owner !== f.id) continue;
        switch (ev.type) {
          case 'neon_shirt': S.shirtT = 40; break;
          case 'neon_disgust': S.disgT = 50; break;
          case 'spawn': case 'respawn': S.spawnT = 50; S.carT = 50; S.winT = 0; fx.burst(x, y + 1, z, 16, { color: [C.NEON, C.NEON2, C.WHITE], speed: 3, up: 2.5, size: .14, life: .5, grav: 1 }); break;
          case 'ko': { const d = S.drops[S.dropI++ % S.drops.length]; d.t = 90; d.g.visible = true; d.g.position.set(S.lastPos.x, S.lastPos.y + 1, S.lastPos.z); d.g.rotation.set(0, S.lastPos.ang, .8); break; }          // drops the guitar
        }
      }
      if (alive && f.y > -2.5) { S.lastPos.x = x; S.lastPos.y = y; S.lastPos.z = z; S.lastPos.ang = ang; }
      for (const k of ['spawnT', 'shirtT', 'disgT', 'carT']) if (S[k] > 0) S[k]--;
      for (const d of S.drops) if (d.t > 0) { d.t--; d.g.position.y = Math.max(.1, d.g.position.y - .04); d.g.rotation.x += .03; d.g.visible = d.t > 0; }
      for (const L of S.lanes) if (L.t > 0) { L.t--; const o = (.28 + .25 * Math.sin(t * .6)) * clamp(L.t / 14, 0, 1); L.lane.material.opacity = o * .7; L.arrow.material.opacity = Math.min(.85, o * 1.6); if (L.t === 0) L.lane.visible = L.arrow.visible = false; }
      K.marksTick(t);
      /* ---- the car: drives in to the spawn point, or waits beside the winner ---- */
      const win = !!info.win, showCar = alive && (S.carT > 0 || win);
      S.car.visible = showCar;
      if (showCar) {
        const side = ang + PI / 2, off = win ? 3.4 : 0, yaw = win ? ang - .6 : ang + PI;
        if (win) { S.car.position.set(x + Math.sin(side) * off, y, z + Math.cos(side) * off); S.car.rotation.y = yaw; K.spinWheels(S.car, 0); S.car.scale.setScalar(1); }
        else { const kq = 1 - S.carT / 50; S.car.position.set(x - Math.sin(ang) * (1 + (1 - ease(kq)) * 10), y, z - Math.cos(ang) * (1 + (1 - ease(kq)) * 10)); S.car.rotation.y = ang; K.spinWheels(S.car, t * .8); S.car.scale.setScalar(1 - .0 * kq); }
      }
      /* ---- face: a disgusted mouth after the lettuce / Croc ---- */
      S.mouth.visible = alive && S.disgT > 0; if (S.mouth.visible) S.mouth.scale.set(.08, .035 + Math.sin(t * .6) * .01, .014);
      /* ---- neon glow: stronger with Momentum; electrical sparks when the ultimate is ready ---- */
      const g = alive ? (lvl >= 3 ? .2 : lvl === 2 ? .12 : lvl === 1 ? .06 : 0) + (info.ready ? .1 + Math.sin(t * .4) * .05 : 0) + (emp ? .08 : 0) : 0;
      S.glow.material.opacity += (g - S.glow.material.opacity) * .2; S.glow.visible = S.glow.material.opacity > .01;
      if (info.ready && alive && t % 6 === 0) fx.burst(x + (((t * 7) % 10) - 5) * .08, y + 1.0 + ((t * 13) % 12) * .1, z, 2, { color: [C.NEON, C.WHITE], speed: 1.6, up: .6, size: .06, life: .25, grav: 0 });
      if (emp && alive && t % 10 === 0) fx.burst(x, y + 1.4, z, 1, { color: [C.NEON2], speed: 1, up: 1, size: .07, life: .35, grav: 0 });
      /* ---- neon lighting: the cutscene's last stretch and the whole ultimate (moderate: arena edge and opponents remain visible) ---- */
      const light = (mine && ct >= cfg.lightsFrom) || (!!p.ultOn && f.ultActive), pulse = .5 + .5 * Math.sin(t * .3);
      S.lk += ((light ? 1 : 0) - S.lk) * .1; if (S.lk < .004) S.lk = 0; lights(S, scene, S.lk);
      if (S.lk > 0) { S.spotA.position.set(x + Math.cos(t * .03) * 7, 9, z + Math.sin(t * .03) * 7); S.spotB.position.set(x - Math.cos(t * .04) * 7, 9, z - Math.sin(t * .04) * 7); S.spotA.intensity = .9 * S.lk * pulse; S.spotB.intensity = .7 * S.lk * (1 - pulse * .5); }
      else { S.spotA.intensity = 0; S.spotB.intensity = 0; }
      if (S.spawnT > 0 && alive) rig.group.scale.setScalar(scl * (1 - S.spawnT / 50 * .1));
    }
  });
})();
