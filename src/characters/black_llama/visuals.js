/* ==== characters/black_llama/visuals.js — Black Llama's look-and-feel plug-ins (BROWSER) ====
   Everything character-specific the renderer needs lives here and plugs into the shared registries:
     props          nuclear_sword (always held, flaming)
     attackPoses    slash_h, slash_diag, overhead, sword_heavy, thrust, sweep          (LR.render.attackPoses)
     animations     ladder_spin, deer_taunt, sword_raise (ultimate cutscene)           (LR.render.animations)
     poseHooks      ladder / taunt / sleep / victory nap / sword slam                  (LR.render.poseHooks)
     posePost       carries the sword while walking, running, idling                   (LR.render.posePost)
     visuals        radiation_orb, ladder, tornado (with its Amish crew)               (LR.render.visuals)
     charFx         flame trails, reactor-shield rings, Zzz, pillow, deer, cutscene Amish
     hitFx / onEvent  sword sparks, radioactive explosion, tornado effects
   Nothing in the shared renderer mentions Black Llama. Visual look is unverified by execution (no GPU here). */
(function () {
  const LR = globalThis.LR, R = LR.render, PI = Math.PI, TAU = PI * 2, H = PI / 2;
  const GREEN = 0x7dff4f, FLAME = [0xff6a1a, 0xff9a2a, 0xffc04a, 0xffe27a];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * clamp(k, 0, 1);
  const ease = p => p * p * (3 - 2 * p), out = p => 1 - (1 - p) * (1 - p);

  /* ---------------------------------------------------------------- merged vertex-colour meshes (1 draw call each) */
  const _o = new THREE.Object3D();
  function mat4(x, y, z, sx, sy, sz, rx, ry, rz) {
    _o.position.set(x, y, z); _o.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz); _o.rotation.set(rx || 0, ry || 0, rz || 0); _o.updateMatrix();
    return _o.matrix.clone();
  }
  function mergeParts(parts) {
    const pos = [], nor = [], col = [], c = new THREE.Color();
    for (const p of parts) {
      const g = p.geo.clone(); g.applyMatrix4(p.mat); const ng = g.index ? g.toNonIndexed() : g;
      const pa = ng.attributes.position.array, na = ng.attributes.normal.array; c.setHex(p.col);
      for (let i = 0; i < pa.length; i++) { pos.push(pa[i]); nor.push(na[i]); }
      for (let i = 0; i < pa.length / 3; i++) col.push(c.r, c.g, c.b);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return out;
  }
  const vcMat = (rough, extra) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: rough == null ? .85 : rough }, extra || {}));

  /* ---------------------------------------------------------------- sword prop */
  R.props.register('nuclear_sword', () => {
    const g = new THREE.Group(), sw = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0xdfe6ef, roughness: .3, metalness: .35, emissive: 0xff5a10, emissiveIntensity: .45 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: .8 }), guardM = new THREE.MeshStandardMaterial({ color: 0x555566, roughness: .4, metalness: .4 });
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .26, 10), dark); grip.rotation.x = H; grip.position.z = 0; sw.add(grip);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(.3, .045, .06), guardM); guard.position.z = .14; sw.add(guard);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(.075, .018, 1.08), steel); blade.position.z = .7; sw.add(blade);
    const additive = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });
    const flames = [];
    const sleeve = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), additive(0xff7a1a, .5)); sleeve.scale.set(.12, .09, .68); sleeve.position.z = .74; sw.add(sleeve); flames.push(sleeve);
    const core = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), additive(0xffe27a, .7)); core.scale.set(.07, .05, .56); core.position.z = .74; sw.add(core); flames.push(core);
    [.45, .8, 1.15].forEach((z, i) => {
      const t = new THREE.Mesh(new THREE.ConeGeometry(.075 + i * .01, .38 + i * .08, 8), additive(i === 2 ? 0xffc04a : 0xff8a2a, .6)); t.position.set(0, .2, z); sw.add(t); flames.push(t);
    });
    const tip = new THREE.Object3D(); tip.name = 'tip'; tip.position.z = 1.26; sw.add(tip);
    sw.traverse(o => { if (o.isMesh && o.material !== sleeve.material) o.castShadow = false; });
    sw.rotation.x = .5; sw.position.y = -.69;       // grip sits in the hand; the 0.5 rad tilt is accounted for in the poses
    g.add(sw); g.userData.flames = flames; g.userData.tip = tip; g.userData.sword = sw;
    return g;
  });

  /* ---------------------------------------------------------------- melee poses (arm angles: see render/animations.js)
     The sword's blade angle (above horizontal) is  rR - 0.5 - lean  — so rR 1.0 = blade pointing forward-up. */
  const A = R.attackPoses;
  A.slash_h = function (P, ph, p) {              // quick right-to-left horizontal slash
    P.rate = .85; P.legA = .3; P.legB = -.35; P.lR = .55; P.lS = .6; P.hip = -.03;
    if (ph === 'w') { P.rR = lerp(.95, 1.05, p); P.rS = .45; P.twist = lerp(-.7, -.95, p); P.lean = .04; }
    else if (ph === 'a') { P.rR = 1.1; P.rS = lerp(.45, -.25, p); P.twist = lerp(-.95, 1.05, out(p)); P.lean = .16; }
    else { P.rR = lerp(1.1, .95, ease(p)); P.rS = lerp(-.25, .15, p); P.twist = lerp(1.0, 0, ease(p)); P.lean = lerp(.14, .02, p); }
  };
  A.slash_diag = function (P, ph, p) {           // reverse diagonal: low-left up to high-right
    P.rate = .85; P.legA = -.3; P.legB = .4; P.lR = .8; P.lS = .5;
    if (ph === 'w') { P.rR = lerp(.5, .35, p); P.rS = -.55; P.twist = lerp(.5, .85, p); P.lean = .12; P.hip = -.1; }
    else if (ph === 'a') { P.rR = lerp(.35, 1.85, out(p)); P.rS = lerp(-.55, .7, p); P.twist = lerp(.85, -.75, out(p)); P.lean = lerp(.12, -.1, p); P.hip = lerp(-.1, 0, p); }
    else { P.rR = lerp(1.85, 1.0, ease(p)); P.rS = lerp(.7, .15, p); P.twist = lerp(-.95, 0, ease(p)); P.lean = lerp(-.1, 0, p); }
  };
  A.overhead = function (P, ph, p) {             // big overhead finishing chop
    P.rate = .8; P.legA = .5; P.legB = -.35; P.lR = .5; P.lS = .5;
    if (ph === 'w') { P.rR = lerp(2.2, 2.7, p); P.rS = .15; P.lean = lerp(-.1, -.3, p); P.hip = -.06; P.lR = lerp(.9, 2.6, p); P.lS = .2; }
    else if (ph === 'a') { P.rR = lerp(2.7, 1.1, out(p)); P.rS = 0; P.lean = lerp(-.3, .42, out(p)); P.hip = -.14; P.lR = lerp(2.6, 1.1, p); P.lS = .2; }
    else { P.rR = lerp(1.1, 1.0, ease(p)); P.lean = lerp(.42, 0, ease(p)); P.hip = lerp(-.16, 0, p); P.lR = lerp(1.1, .3, p); P.lS = .15; }
  };
  A.sword_heavy = function (P, ph, p) {          // charged flaming slash: huge wind-up, wide diagonal sweep
    P.rate = .75; P.legA = .55; P.legB = -.4; P.lR = 1.0; P.lS = .8;
    if (ph === 'w') { P.rR = lerp(2.2, 2.7, p); P.rS = .7; P.twist = lerp(-.7, -1.15, p); P.lean = -.3; P.hip = -.1; }
    else if (ph === 'a') { P.rR = lerp(2.7, .9, out(p)); P.rS = lerp(.7, -.2, p); P.twist = lerp(-1.15, 1.25, out(p)); P.lean = lerp(-.3, .4, out(p)); P.hip = -.16; }
    else { P.rR = lerp(.9, 1.0, ease(p)); P.rS = .1; P.twist = lerp(1.2, 0, ease(p)); P.lean = lerp(.4, 0, ease(p)); P.hip = lerp(-.16, 0, p); }
  };
  A.thrust = function (P, ph, p) {               // lunging sword thrust while sprinting
    P.rate = .75; P.legA = .9; P.legB = -.7; P.lR = .5; P.lS = .8; P.hip = -.1;
    if (ph === 'w') { P.rR = 1.0; P.rS = .25; P.twist = -.55; P.lean = .35; }
    else if (ph === 'a') { P.rR = 1.45; P.rS = 0; P.twist = .45; P.lean = .72; }
    else { P.rR = lerp(1.45, 1.0, ease(p)); P.twist = lerp(.4, 0, p); P.lean = lerp(.7, .1, p); }
  };
  A.sweep = function (P, ph, p) {                // aerial: spinning sweeping slash
    P.rate = .65; P.lR = .7; P.lS = .7; P.rR = 1.15; P.rS = .45; P.legA = .45; P.legB = -.45; P.lean = .1;
    P.spin = ph === 'w' ? 0 : ph === 'a' ? p * TAU : TAU;
    if (ph === 'r') { P.rR = lerp(1.15, 1.0, p); P.rS = lerp(.45, .15, p); }
  };

  /* ---------------------------------------------------------------- cutscene & ability animations */
  R.animations.register('sword_raise', t => {           // 0-60 raise the flaming sword to the sky, 60-150 shout, then hold & swirl
    const q = ease(clamp(t / 50, 0, 1)), shout = t >= 55 && t < 130, shake = t > 130 ? Math.sin(t * .7) * .04 : 0;
    return { rR: lerp(.9, 1.95, q), rS: .1, lR: .5 + (shout ? Math.sin(t * .8) * .08 : 0), lS: .7, lean: -.2 - (shout ? .1 : 0) + shake, headX: shout ? -.55 : -.25 * q, hip: -.04, legA: .25, legB: -.25, hideHeld: false };
  });
  R.animations.register('ladder_spin', (t, def, f) => ({}));   // handled by the pose hook (needs the ladder entity)
  R.animations.register('deer_taunt', () => ({}));             // handled by the pose hook (needs taunt progress)

  /* ---------------------------------------------------------------- pose hook (state-specific poses) */
  function ladderOf(m, f) { for (const e of m.entities) if (e.owner === f.id && e.visual && e.visual.id === 'ladder') return e; return null; }
  function tauntProgress(f, def) { return 1 - f.tauntT / def.taunt.frames; }
  const isSleeping = (f, def) => def.personality.sleepAfter > 0 && f.idleT >= def.personality.sleepAfter && f.state === 'neutral' && f.ground && f.respawnT <= 0;
  const isWinner = (m, f) => m.over && m.result && m.result.winnerId === f.id && f.stocks > 0;
  R.isBlackSleeping = isSleeping; R.isBlackWinner = isWinner;

  R.poseHooks.register('black_llama', (P, c) => {
    const { f, def, m } = c, t = m.frame;
    if (isWinner(m, f)) {                                           // victory nap: lies down on a pillow, arms folded
      P.rate = .12; P.lie = 1; P.drop = .34; P.slide = .88; P.hideHeld = true; P.lR = .5; P.lS = .3; P.rR = .55; P.rS = .3; P.headX = .15; P.legA = P.legB = 0;
      P.hip = Math.sin(t * .03) * .01; return true;
    }
    if (f.state === 'slam') {                                       // sword driven straight down
      const a = f.act, S = def.moves.slam;
      if (a.phase === 'wind') { P.rate = .6; P.rR = 3.0; P.rS = .2; P.lR = 2.4; P.lS = .3; P.lean = -.2; P.legA = .2; P.legB = -.2; }
      else if (a.phase === 'dive') { P.rate = .75; P.rR = -.9; P.rS = .05; P.lR = 2.0; P.lS = .5; P.lean = .25; P.legA = P.legB = .4; P.headX = .15; }
      else { const q = Math.min(1, a.t / S.landRecovery); P.rate = .5; P.rR = -.9; P.rS = .05; P.lR = .8; P.lS = .9 * (1 - q) + .2; P.hip = -.34 * (1 - ease(q)); P.lean = .4 * (1 - q); P.legA = .5 * (1 - q); P.legB = -.5 * (1 - q); }
      return true;
    }
    if (f.state !== 'neutral') return false;
    if (f.splashT > 0 && def.splash.lock) {                         // Living Room Ladder: raise it, spin it, put it away
      const el = def.splash.animFrames - f.splashT, L = def.splash.ladder, e = ladderOf(m, f);
      P.hideHeld = true; P.rate = .8; P.lR = P.rR = H; P.lS = P.rS = .1; P.legA = .3; P.legB = -.3;
      if (el < L.summonFrames) { const q = el / L.summonFrames; P.lR = P.rR = lerp(2.9, H, ease(q)); P.lean = lerp(-.3, .05, q); P.hip = lerp(-.12, 0, q); }
      else if (el < L.summonFrames + L.spinFrames) { P.lean = .12; P.hip = -.05; P.legA = .55; P.legB = -.55; }
      else { const q = (el - L.summonFrames - L.spinFrames) / L.vanishFrames; P.lR = P.rR = lerp(H, .5, q); P.lS = P.rS = lerp(.1, .4, q); }
      if (e) P.spin = e.yaw - f.ang;                                // body turns with the ladder
      return true;
    }
    if (f.tauntT > 0 && def.taunt) {                                // "Deer. Again." — frustration
      const p = tauntProgress(f, def), s = Math.sin(t * .55);
      P.rate = .5; P.hideHeld = false;
      if (p < .22) { P.lR = H; P.lS = .15; P.rR = 1.0; P.rS = .2; P.headX = -.1; P.headZ = .1; P.lean = -.05; P.twist = .15; }              // spots it, points
      else if (p < .84) { P.rR = 2.35 + Math.sin(t * .6) * .35; P.rS = .35; P.lR = 1.3 + Math.sin(t * .6 + 1) * .3; P.lS = .3; P.lean = .18; P.headZ = Math.sin(t * .9) * .16; P.headX = .1; P.legA = s * .6; P.legB = -s * .6; P.hip = -Math.abs(s) * .07; }   // shaking sword & fist, stomping
      else { P.rR = .3; P.rS = .15; P.lR = .2; P.headX = .35; P.lean = .12; P.hip = -.05; }                                                    // sulks
      return true;
    }
    if (isSleeping(f, def)) {                                       // dozing off standing up, sword tip resting on the ground
      const q = clamp((f.idleT - def.personality.sleepAfter) / 50, 0, 1);
      P.rate = .1; P.lean = .3 * q + Math.sin(t * .03) * .02; P.headX = .6 * q; P.headZ = .12 * q; P.hip = -.07 * q + Math.sin(t * .03) * .008; P.rR = lerp(1.1, .1, q); P.rS = .12; P.lR = P.lR; P.legA = .08 * q; P.legB = -.08 * q;
      return true;
    }
    return false;
  });

  /* carry the sword instead of swinging a bare arm while walking / running / idling / airborne */
  R.posePost.register('black_llama', (P, c) => {
    const { f } = c;
    if (f.state === 'neutral') {
      const sp = Math.hypot(f.vx, f.vz);
      if (!f.ground) { P.rR = Math.max(P.rR, 1.5); P.rS = .35; }
      else if (sp < .012) { P.rR = 1.1 + Math.sin(c.m.frame * .045) * .03; P.rS = .16; }
      else { P.rR = (f.sprinting ? .85 : 1.1) + Math.sin(c.rig.phase) * .06; P.rS = .2; }
    }
  });

  /* ---------------------------------------------------------------- Amish crew (merged mesh, shared by tornado + cutscene) */
  let AMISH_GEO = null;
  function amishGeometry() {
    if (AMISH_GEO) return AMISH_GEO;
    const cyl = (rt, rb, h, s) => new THREE.CylinderGeometry(rt, rb, h, s || 10), sph = (r, a, b) => new THREE.SphereGeometry(r, a || 10, b || 8);
    const COAT = 0x101014, PANTS = 0x1b1b24, SKIN = 0xe0b090, HAT = 0x0a0a0c, BAND = 0x3a3a46, BURN = 0x6a3b1b;
    const parts = [
      { geo: cyl(.25, .31, .92, 12), mat: mat4(0, 1.05, 0), col: COAT },
      { geo: cyl(.13, .1, .5, 8), mat: mat4(-.11, .3, 0), col: PANTS }, { geo: cyl(.13, .1, .5, 8), mat: mat4(.11, .3, 0), col: PANTS },
      { geo: cyl(.07, .06, .55, 8), mat: mat4(-.34, 1.12, .02, 1, 1, 1, 0, 0, .18), col: COAT }, { geo: cyl(.07, .06, .55, 8), mat: mat4(.34, 1.12, .02, 1, 1, 1, 0, 0, -.18), col: COAT },
      { geo: sph(.17, 12, 10), mat: mat4(0, 1.72, 0), col: SKIN },
      { geo: cyl(.36, .36, .035, 16), mat: mat4(0, 1.83, 0), col: HAT }, { geo: cyl(.205, .215, .2, 14), mat: mat4(0, 1.94, 0), col: HAT }, { geo: cyl(.218, .218, .045, 14), mat: mat4(0, 1.87, 0), col: BAND }
    ];
    for (const sd of [-1, 1]) {                                     // exaggerated squiggly sideburns: a zig-zag chain of curls from ear to chin
      for (let i = 0; i < 8; i++) {
        const zig = (i % 2 ? 1 : -1) * .045, y = 1.78 - i * .045, x = sd * (.165 + i * .018 + zig * .6);
        parts.push({ geo: sph(.034, 6, 5), mat: mat4(x, y, .06 + (i % 2 ? .035 : 0)), col: BURN });
      }
    }
    try { AMISH_GEO = mergeParts(parts); } catch (e) { AMISH_GEO = cyl(.3, .3, 1.8, 8); }
    return AMISH_GEO;
  }
  let AMISH_MAT = null;
  const amishMat = () => AMISH_MAT || (AMISH_MAT = vcMat(.9));

  /* ---------------------------------------------------------------- tornado (funnel + Amish crew) */
  let STREAK = null;
  function streakTexture() {
    if (STREAK) return STREAK;
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
    g.clearRect(0, 0, 256, 64);
    let s = 12345; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 46; i++) { const x = rnd() * 256, w = 2 + rnd() * 9, a = .25 + rnd() * .6; g.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')'; g.fillRect(x, 0, w, 64); }
    for (let i = 0; i < 22; i++) { const x = rnd() * 256, w = 3 + rnd() * 12; g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, 0, w, 64); }
    STREAK = new THREE.CanvasTexture(cv); STREAK.wrapS = THREE.RepeatWrapping; STREAK.wrapT = THREE.ClampToEdgeWrapping;
    return STREAK;
  }

  function createTornado(radius, height, dmgRadius, crew) {
    const root = new THREE.Group(), funnel = new THREE.Group(); root.add(funnel);
    const layers = [];
    for (let i = 0; i < 5; i++) {
      const tex = streakTexture().clone(); tex.needsUpdate = true; tex.repeat.set(2 + i, 1);
      const mat = new THREE.MeshBasicMaterial({ map: tex, color: i % 2 ? 0x9fb89a : 0x6f8f6a, transparent: true, opacity: .0, side: THREE.DoubleSide, depthWrite: false });
      const h = height * (.72 + i * .07), top = dmgRadius * (.78 + i * .09), bot = .35 + i * .12;
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bot, h, 28, 1, true), mat); mesh.position.y = h / 2; funnel.add(mesh); layers.push({ mesh, mat, tex, speed: (i % 2 ? -1 : 1) * (.9 + i * .22), base: .26 - i * .03 });
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius - .25, radius, 64), new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: .0, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -H; ring.position.y = .06; root.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(dmgRadius, 40), new THREE.MeshBasicMaterial({ color: 0x4cff2a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    disc.rotation.x = -H; disc.position.y = .05; root.add(disc);
    const figs = [], geo = amishGeometry(), mat = amishMat();
    for (let i = 0; i < crew; i++) { const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.visible = false; root.add(mesh); figs.push({ mesh, a: i / crew * TAU + (i % 3) * .07, h: ((i * 5) % crew) / crew }); }

    /* set({appear, gather, swirl, funnel, time, ring}): all 0..1 except time (frames) */
    function set(s) {
      const n = figs.length;
      for (let i = 0; i < n; i++) {
        const F = figs[i], sc = clamp(s.appear * 1.6 - i / n * .6, 0, 1);
        F.mesh.visible = sc > .01; if (!F.mesh.visible) continue;
        const yL = s.swirl * height * .8 * F.h, baseR = lerp(3.6, 2.3, s.gather), fr = 1.6 + (yL / height) * 2.9, rad = lerp(baseR, fr, s.swirl);
        const ang = F.a + s.time * .028 * (.25 + .75 * s.swirl) * (1 + (i % 3) * .22);
        const px = Math.sin(ang) * rad, pz = Math.cos(ang) * rad, bob = Math.sin(s.time * .12 + i) * .12 * s.swirl;
        F.mesh.position.set(px, yL + bob - (1 - sc) * 1.8, pz);
        F.mesh.rotation.set(s.swirl * Math.sin(s.time * .09 + i * 1.3) * .35, Math.atan2(-px, -pz) + s.swirl * H, s.swirl * .5 * (i % 2 ? 1 : -1));
        F.mesh.scale.setScalar(sc * (.95 + .12 * s.swirl));
      }
      funnel.scale.set(1, Math.max(.001, s.funnel), 1);
      layers.forEach((L, i) => { L.mat.opacity = L.base * s.funnel; L.mesh.rotation.y = s.time * .05 * L.speed; L.tex.offset.x = -s.time * .004 * L.speed; });
      ring.material.opacity = .22 * (s.ring == null ? s.funnel : s.ring) * (.75 + .25 * Math.sin(s.time * .2)); disc.material.opacity = .13 * s.funnel;
      ring.rotation.z = s.time * .01;
    }
    function dispose() { layers.forEach(L => { L.tex.dispose(); L.mat.dispose(); L.mesh.geometry.dispose(); }); ring.geometry.dispose(); ring.material.dispose(); disc.geometry.dispose(); disc.material.dispose(); }
    return { root, set, dispose };
  }

  R.visuals.register('tornado', e => {
    const v = e.visual, T = createTornado(v.radius, v.height, (LR.characters.get('black_llama').ultimate.tornado.damageRadius), LR.characters.get('black_llama').ultimate.tornado.amish);
    const g = T.root; g.userData.time = 716; g.userData.dispose = T.dispose;
    g.userData.update = (en, c) => {
      g.userData.time += c.dt * 60 * 1.25; const t = g.userData.time, vi = en.visual, k = vi.k;
      let s = { appear: 1, gather: 1, swirl: 1, funnel: 1, time: t, ring: 1 };
      if (vi.phase === 'form') s = { appear: 1, gather: 1, swirl: .55 + .45 * k, funnel: .35 + .65 * k, time: t, ring: k };
      else if (vi.phase === 'dissipate') s = { appear: 1 - k, gather: 1, swirl: 1, funnel: 1 - k, time: t, ring: 1 - k };
      T.set(s);
      if (vi.phase !== 'dissipate' && c.frame % 2 === 0) {                      // debris + green motes spiralling up the funnel
        const a = Math.random() * TAU, r = 1 + Math.random() * 3.4;
        c.fx.puff(en.x + Math.sin(a) * r, en.y + .2 + Math.random() * 1.5, en.z + Math.cos(a) * r, Math.random() < .5 ? 0x8aa384 : 0x4f6048, .3, .6, 2.6);
        if (c.frame % 6 === 0) c.fx.burst(en.x + Math.sin(a) * r, en.y + 1, en.z + Math.cos(a) * r, 1, { color: GREEN, speed: 1, up: 3, size: .09, life: .7, grav: -1 });
      }
    };
    return g;
  });

  /* ---------------------------------------------------------------- Q: glowing radioactive orb */
  R.visuals.register('radiation_orb', e => {
    const g = new THREE.Group(), col = e.visual.color == null ? GREEN : e.visual.color;
    const core = new THREE.Mesh(new THREE.SphereGeometry(.2, 14, 10), new THREE.MeshBasicMaterial({ color: 0xeaffd8 })); g.add(core);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(.34, 14, 10), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(shell);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(.55, 12, 8), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(halo);
    const motes = [0, 1].map(i => { const o = new THREE.Mesh(new THREE.SphereGeometry(.06, 6, 5), new THREE.MeshBasicMaterial({ color: 0xcfff9a })); g.add(o); return o; });
    g.userData.update = (en, c) => {
      const t = c.frame * .25; shell.scale.setScalar(1 + Math.sin(t * 1.7) * .12); halo.scale.setScalar(1 + Math.sin(t * 1.1 + 1) * .18);
      motes.forEach((o, i) => { const a = t * 2 + i * PI; o.position.set(Math.cos(a) * .42, Math.sin(a * .8) * .3, Math.sin(a) * .42); });
      c.fx.puff(en.x, en.y, en.z, col, .2, .32, 0);
    };
    return g;
  });

  /* ---------------------------------------------------------------- Q: Fallout Wave (a rolling crescent of radioactive fire) */
  R.visuals.register('fallout_wave', e => {
    const g = new THREE.Group(), col = e.visual.color == null ? GREEN : e.visual.color;
    const arc = new THREE.Mesh(new THREE.TorusGeometry(.95, .22, 6, 18, PI), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .7, blending: THREE.AdditiveBlending, depthWrite: false }));
    arc.rotation.set(0, PI / 2, 0); g.add(arc);
    const fire = new THREE.Mesh(new THREE.TorusGeometry(.95, .1, 6, 18, PI), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }));
    fire.rotation.copy(arc.rotation); fire.position.y = .05; g.add(fire);
    g.userData.update = (en, c) => {
      g.rotation.y = en.yaw || 0; g.position.y = -.25;
      const k = 1 + Math.sin(c.frame * .6) * .08; arc.scale.set(k, k * (1 + Math.sin(c.frame * .9) * .1), k);
      if (c.frame % 2 === 0) { c.fx.puff(en.x, en.y - .2, en.z, FLAME[c.frame % 4], .35, .35, .9); c.fx.puff(en.x, en.y - .2, en.z, col, .3, .3, .4); }
    };
    return g;
  });

  /* ---------------------------------------------------------------- E: aluminium stepladder */
  let LADDER_GEO = null;
  function ladderParts(reach) {
    if (LADDER_GEO) return LADDER_GEO;
    const AL = 0xd2d8df, parts = [], len = reach - .5;
    parts.push({ geo: new THREE.BoxGeometry(.07, .05, len), mat: mat4(-.3, 0, .5 + len / 2), col: AL }, { geo: new THREE.BoxGeometry(.07, .05, len), mat: mat4(.3, 0, .5 + len / 2), col: AL });
    for (let z = .7; z < reach - .1; z += .46) parts.push({ geo: new THREE.BoxGeometry(.6, .035, .09), mat: mat4(0, .01, z), col: 0xb4bcc6 });
    parts.push({ geo: new THREE.BoxGeometry(.7, .05, .18), mat: mat4(0, .02, reach - .02), col: 0x8c96a2 });                    // top platform
    parts.push({ geo: new THREE.BoxGeometry(.06, .5, .06), mat: mat4(-.28, -.22, reach * .55, 1, 1, 1, .5, 0, 0), col: 0x9aa4b0 }, { geo: new THREE.BoxGeometry(.06, .5, .06), mat: mat4(.28, -.22, reach * .55, 1, 1, 1, .5, 0, 0), col: 0x9aa4b0 });   // folded rear leg
    try { LADDER_GEO = mergeParts(parts); } catch (e) { LADDER_GEO = new THREE.BoxGeometry(.7, .06, len); }
    return LADDER_GEO;
  }
  R.visuals.register('ladder', e => {
    const root = new THREE.Group(), piv = new THREE.Group(); root.add(piv);
    const mesh = new THREE.Mesh(ladderParts(e.visual.reach), vcMat(.35, { metalness: .3 })); mesh.castShadow = true; piv.add(mesh);
    root.userData.update = (en, c) => {
      const v = en.visual, k = v.k; let pitch = 0, sc = 1;
      if (v.phase === 'summon') { sc = .25 + .75 * out(k); pitch = lerp(1.35, 0, ease(k)); }       // appears standing up, lowered to horizontal
      else if (v.phase === 'spin') { pitch = Math.sin(c.frame * .5) * .03; }
      else { sc = 1 - ease(k); pitch = lerp(0, -.7, k); }
      root.position.y = en.y + 1.12 + (v.phase === 'summon' ? (1 - ease(k)) * .5 : 0);
      root.rotation.set(0, en.yaw, 0); piv.rotation.x = -pitch; root.scale.setScalar(Math.max(.01, sc));
      if (v.phase === 'spin' && c.frame % 2 === 0) c.fx.puff(en.x + Math.sin(en.yaw) * 3.4, en.y + 1.1, en.z + Math.cos(en.yaw) * 3.4, 0xe8eef5, .12, .2, 0);   // glinting tip
    };
    return root;
  });

  /* ---------------------------------------------------------------- deer (taunt) */
  let DEER_GEO = null;
  function deerGeometry() {
    if (DEER_GEO) return DEER_GEO;
    const cyl = (rt, rb, h) => new THREE.CylinderGeometry(rt, rb, h, 7), sph = r => new THREE.SphereGeometry(r, 10, 8);
    const BODY = 0x94602f, DARK = 0x5a3a1c, TAN = 0xe6d3a8, ANT = 0xcdb98c, parts = [
      { geo: sph(1), mat: mat4(0, 1.05, 0, .38, .4, .78), col: BODY }, { geo: sph(1), mat: mat4(0, .95, -.05, .32, .3, .66), col: TAN },
      { geo: cyl(.09, .13, .6), mat: mat4(0, 1.45, .62, 1, 1, 1, .6, 0, 0), col: BODY }, { geo: sph(1), mat: mat4(0, 1.78, .88, .15, .17, .26), col: BODY }, { geo: sph(1), mat: mat4(0, 1.72, 1.08, .07, .07, .1), col: 0x1a1008 },
      { geo: sph(1), mat: mat4(-.14, 1.9, .82, .05, .1, .05), col: DARK }, { geo: sph(1), mat: mat4(.14, 1.9, .82, .05, .1, .05), col: DARK }, { geo: sph(1), mat: mat4(0, 1.12, -.8, .09, .09, .09), col: 0xffffff }
    ];
    for (const sd of [-1, 1]) {
      [[.3, .62], [-.3, .62]].forEach(([z, y]) => { parts.push({ geo: cyl(.045, .035, .78), mat: mat4(sd * .22, .42, z * 1.15), col: DARK }, { geo: cyl(.05, .05, .06), mat: mat4(sd * .22, .03, z * 1.15), col: 0x111111 }); });
      parts.push({ geo: cyl(.02, .03, .55), mat: mat4(sd * .1, 2.12, .78, 1, 1, 1, 0, 0, -sd * .35), col: ANT }, { geo: cyl(.015, .02, .3), mat: mat4(sd * .26, 2.25, .78, 1, 1, 1, 0, 0, -sd * .8), col: ANT }, { geo: cyl(.015, .02, .28), mat: mat4(sd * .19, 2.42, .82, 1, 1, 1, .5, 0, -sd * .2), col: ANT }, { geo: cyl(.012, .018, .26), mat: mat4(sd * .33, 2.47, .76, 1, 1, 1, 0, 0, -sd * .5), col: ANT });
    }
    try { DEER_GEO = mergeParts(parts); } catch (e) { DEER_GEO = cyl(.3, .3, 1.5); }
    return DEER_GEO;
  }

  /* ---------------------------------------------------------------- per-fighter extras */
  function zSprite() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
    g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#cfe6ff'; g.strokeStyle = '#25406a'; g.lineWidth = 5; g.strokeText('Z', 32, 34); g.fillText('Z', 32, 34);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })); sp.visible = false; return sp;
  }
  const _v = new THREE.Vector3(), _w = new THREE.Vector3();

  R.charFx.register('black_llama', {
    init({ rig, def, scene }) {
      const S = { flames: rig.held.userData.flames, tip: rig.held.userData.tip, lastTip: null, rings: [], zs: [zSprite(), zSprite(), zSprite()], cutT: null, cutKey: 0, deerGroup: null };
      /* Reactor Shield: three crossed orbiting rings (an atom) inside the bubble */
      [0, 1, 2].forEach(i => {
        const r = new THREE.Mesh(new THREE.TorusGeometry(1.42, .022, 6, 48), new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }));
        r.rotation.set(i * PI / 3, i * PI / 3 * 1.7, 0); rig.shield.add(r); S.rings.push(r);
      });
      const core = new THREE.Mesh(new THREE.SphereGeometry(.18, 10, 8), new THREE.MeshBasicMaterial({ color: 0xd8ffc0, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false })); rig.shield.add(core); S.core = core;
      S.zs.forEach(z => scene.add(z));
      S.pillow = new THREE.Mesh(new THREE.BoxGeometry(.78, .2, .5), new THREE.MeshStandardMaterial({ color: 0xe7f0ff, roughness: .95 })); S.pillow.visible = false; scene.add(S.pillow);
      S.deer = new THREE.Mesh(deerGeometry(), vcMat(.9)); S.deer.visible = false; S.deer.castShadow = true; scene.add(S.deer);
      S.cutTornado = null;
      return S;
    },
    dispose({ rig, scene }) {
      const S = rig.fxState; if (!S) return;
      S.zs.forEach(z => scene.remove(z)); scene.remove(S.pillow); scene.remove(S.deer);
      if (S.cutTornado) { scene.remove(S.cutTornado.root); S.cutTornado.dispose(); }
    },
    frame(c) {
      const { rig, state: S, def, f, m, fx, scene, dt, x, y, z, ang, scl, cut, alive } = c, t = m.frame;
      const win = isWinner(m, f), asleep = alive && isSleeping(f, def), napping = alive && win;
      const sw = rig.held, hidden = !!(rig.cur && rig.cur.hideHeld) || !alive;

      /* --- flaming sword: flicker, boost while attacking / charging / in the ultimate; trail from the tip --- */
      const attacking = alive && f.state === 'attack' && f.act && (f.act.t >= f.act.move.windup && f.act.t < f.act.move.windup + f.act.move.active + 4);
      const heatK = f.p && f.p.hot > 0 ? (f.p.vent > 0 ? 1.9 : 1.4) : 1;
      const boost = heatK * (attacking ? 1.5 : 1) * (f.state === 'charge' ? 1 + f.chargeT / 60 : 1) * (cut && cut.owner === f.id ? 1.4 + Math.min(1, cut.t / 60) : 1);
      S.flames.forEach((fl, i) => {
        const b = fl.userData.b || (fl.userData.b = fl.scale.clone());
        if (i < 2) { const k = boost * (1 + .12 * Math.sin(t * .5 + i)); fl.scale.set(b.x * k, b.y * k, b.z * (1 + (boost - 1) * .25)); }        // glowing sleeve + core around the blade
        else { const k = 1 + .1 * Math.sin(t * .45 + i); fl.scale.set(b.x * k, b.y * (1 + .3 * Math.sin(t * .6 + i * 2)) * boost, b.z * k); }       // licking flame tongues
      });
      rig.group.updateMatrixWorld(true);
      S.tip.getWorldPosition(_v);
      if (!hidden) {
        if (S.lastTip && (attacking || f.state === 'slam' || f.state === 'charge' && f.chargeT > 14)) {
          const dx = _v.x - S.lastTip.x, dy = _v.y - S.lastTip.y, dz = _v.z - S.lastTip.z, d = Math.hypot(dx, dy, dz), n = Math.min(7, 1 + Math.floor(d / .3));
          if (d < 6) for (let i = 0; i < n; i++) { const k = (i + 1) / n; fx.puff(S.lastTip.x + dx * k, S.lastTip.y + dy * k, S.lastTip.z + dz * k, FLAME[(t + i) % 4], .2 + (attacking ? .12 : 0), .3, .3); }
          if (attacking && t % 2 === 0) fx.burst(_v.x, _v.y, _v.z, 2, { color: [0xffe27a, 0xff9a2a], speed: 2.5, size: .07, life: .4, grav: -1 });
        } else if (heatK > 1 && t % 2 === 0 && alive) fx.puff(_v.x, _v.y + .1, _v.z, FLAME[t % 4], .22 * heatK, .45, 1.6);   // a hot / melting blade throws off fire
        else if (t % 5 === 0 && alive) fx.puff(_v.x, _v.y + .1, _v.z, FLAME[t % 4], .12, .5, 1.1);          // idle embers
      }
      (S.lastTip = S.lastTip || { x: 0, y: 0, z: 0 }).x = _v.x; S.lastTip.y = _v.y; S.lastTip.z = _v.z;

      /* --- Reactor Shield rings --- */
      if (f.shOn) {
        S.rings.forEach((r, i) => { r.rotation.x += dt * (1.6 + i * .5); r.rotation.y += dt * (1.1 - i * .4); r.material.color.copy(rig.shield.material.color); });
        S.core.scale.setScalar(.9 + .25 * Math.sin(t * .35));
        if (t % 6 === 0) fx.burst(x, y + 1, z, 1, { color: [GREEN, 0xd8ffc0], speed: 1.2, size: .06, life: .5, grav: -.5 });
      }

      /* --- Zzz + pillow (dozing / victory nap) --- */
      const zz = asleep || napping;
      S.zs.forEach((sp, i) => {
        sp.visible = zz; if (!zz) return;
        const ph = ((t * .012 + i / 3) % 1), base = rig.headG.getWorldPosition(_w);
        sp.position.set(base.x + ph * .5, base.y + .35 + ph * 1.0, base.z + ph * .25); sp.scale.setScalar(.25 + ph * .35); sp.material.opacity = Math.sin(ph * PI);
      });
      S.pillow.visible = napping && rig.cur && rig.cur.lie > .5;
      if (S.pillow.visible) { rig.headG.getWorldPosition(_w); S.pillow.position.set(_w.x, .2, _w.z); S.pillow.rotation.y = ang; }

      /* --- deer taunt --- */
      const taunt = alive && f.tauntT > 0 && def.taunt && f.state === 'neutral';
      S.deer.visible = !!taunt;
      if (taunt) {
        const p = 1 - f.tauntT / def.taunt.frames, fxw = Math.sin(ang), fzw = Math.cos(ang), lx = Math.cos(ang), lz = -Math.sin(ang);
        let fwd = 3.3, lat = 1.2, bob = 0, face = ang + PI + .5;
        if (p < .22) { const q = p / .22; fwd = lerp(8, 3.4, out(q)); lat = lerp(3.5, 1.2, out(q)); bob = Math.abs(Math.sin(q * 20)) * .08; face = ang + PI - .3 + (1 - q) * .8; }
        else if (p > .84) { const q = (p - .84) / .16; fwd = lerp(3.4, 11, q * q); lat = lerp(1.2, 5, q * q); bob = Math.abs(Math.sin(q * 26)) * .18; face = ang + .6; }
        else bob = Math.sin(t * .13) * .02;
        S.deer.position.set(x + fxw * fwd + lx * lat, y + bob, z + fzw * fwd + lz * lat); S.deer.rotation.set(0, face, p > .22 && p <= .84 ? Math.sin(t * .1) * .03 : 0);
        if (p > .84 && t % 2 === 0) fx.puff(S.deer.position.x, y + .1, S.deer.position.z, 0xcfd3e6, .2, .3, .2);
      }

      /* --- ultimate cutscene: the Amish crew appears, forms a circle, then spins up into the tornado --- */
      const mine = !!cut && cut.owner === f.id;
      if (mine && !S.cutTornado) { const T = def.ultimate.tornado; S.cutTornado = createTornado(T.radius, T.height, T.damageRadius, T.amish); scene.add(S.cutTornado.root); }
      if (S.cutTornado) {
        S.cutTornado.root.visible = !!mine;
        if (mine) {
          const ct = cut.t, T = def.ultimate.tornado, sw2 = clamp((ct - 205) / 65, 0, 1), ap = clamp((ct - 95) / 45, 0, 1);
          S.cutTornado.root.position.set(x, y, z);
          S.cutTornado.set({ appear: ap, gather: clamp((ct - 170) / 45, 0, 1), swirl: .55 * sw2, funnel: .35 * clamp((ct - 215) / 55, 0, 1), time: ct * (1 + 3 * sw2) + 0, ring: 0 });
          const key = ct >= 215 ? 3 : ct >= 170 ? 2 : ct >= 95 ? 1 : 0;
          if (key > S.cutKey) {                                            // beat markers: each stage gets a flash
            S.cutKey = key; const col = key === 3 ? GREEN : 0xffe27a;
            fx.ring('ground', x, y + .08, z, col, 1, key === 3 ? 7 : 4.5, .6, .7); fx.burst(x, y + .3, z, 24, { color: [GREEN, 0xffffff, 0xff9a2a], speed: 6, size: .14, life: .8, up: 3, grav: 2 });
          }
          if (ct > 60 && ct < 100 && ct % 6 === 0) fx.ring('sphere', x, y + 1.2, z, 0xffe27a, .6, 3.2, .5, .35);   // the shout
        } else S.cutKey = 0;
      }
    }
  });

  /* ---------------------------------------------------------------- hit / explosion effect recipes */
  const HF = R.hitFx;
  HF.sword_light = { n: 9, c: [0xffe27a, 0xff9a2a, 0xffffff], size: .09, ring: 1.0, rc: 0xffb040 };
  HF.sword_heavy = { n: 22, c: [0xff6a1a, 0xffc04a, 0xffffff], size: .14, ring: 2.4, rc: 0xff8a2a };
  HF.ladder = { n: 14, c: [0xf0f4f8, 0xaab4c0, 0xffffff], size: .09, ring: 1.8, rc: 0xdfe6ee };
  HF.radiation = { n: 14, c: [GREEN, 0xd8ffc0, 0x3bd10f], size: .11, ring: 1.7, rc: GREEN };
  HF.tornado = { n: 6, c: [0x9bb08f, GREEN], size: .1, ring: 1.0, rc: 0xaed0a0 };
  HF.tornado_finish = { n: 34, c: [GREEN, 0xffffff, 0x9bb08f], size: .17, ring: 3.2, rc: GREEN };

  /* Reactor Vent + Meltdown */
  R.onEvent('reactor_vent', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, GREEN, .4, 2.6, .35, .6); c.fx.burst(ev.x, ev.y + .6, ev.z, 26, { color: [GREEN, 0xffa040, 0xffe27a], speed: 6, up: -1, size: .14, life: .5, grav: 1 }); if (c.shake) c.shake(.25); });
  R.onEvent('heat_hot', (ev, c) => { c.fx.burst(ev.x, ev.y + .5, ev.z, 14, { color: [0xffa040, 0xff5a1a, 0xffe27a], speed: 3, up: 2, size: .1, life: .45, grav: -1 }); });
  R.onEvent('meltdown', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y, ev.z, 0xff7a1a, .5, 3.6, .5, .7); c.fx.ring('ground', ev.x, .08, ev.z, GREEN, .5, 4, .6, .6); c.fx.burst(ev.x, ev.y, ev.z, 40, { color: [GREEN, 0xff7a1a, 0xffffff], speed: 7, up: 3, size: .18, life: .7, grav: 2 }); if (c.shake) c.shake(.4); });
  R.onEvent('explosion', (ev, c) => {
    if (ev.fx !== 'radiation') return;
    const fx = c.fx, G = [GREEN, 0xd8ffc0, 0x3bd10f];
    fx.burst(ev.x, ev.y, ev.z, 34, { color: G, speed: 7, size: .15, life: .7, grav: 2, up: 1.5 });
    fx.burst(ev.x, ev.y, ev.z, 10, { color: 0xffffff, speed: 3, size: .1, life: .35, grav: 0 });
    fx.ring('sphere', ev.x, ev.y, ev.z, GREEN, .5, ev.radius * 1.15, .32, .55); fx.ring('sphere', ev.x, ev.y, ev.z, 0xeaffd8, .3, ev.radius * .7, .2, .7);
    fx.ring('ground', ev.x, Math.max(.06, ev.y - .9), ev.z, GREEN, .4, ev.radius * 1.3, .45, .5);
  });
  R.onEvent('ladder_summon', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.1, ev.z, 14, { color: [0xf0f4f8, 0xaab4c0, 0xffffff], speed: 4, size: .08, life: .4, grav: 1 }); c.fx.ring('ground', ev.x, ev.y + .08, ev.z, 0xdfe6ee, .5, 2.6, .3, .6); });
  R.onEvent('tornado_start', (ev, c) => { c.fx.ring('ground', ev.x, .08, ev.z, GREEN, 1, ev.radius, .8, .6); c.fx.burst(ev.x, 1, ev.z, 30, { color: [0x9bb08f, GREEN, 0x4f6048], speed: 6, size: .2, life: 1, up: 3, grav: -1 }); });
  R.onEvent('tornado_end', (ev, c) => {
    c.fx.ring('sphere', ev.x, ev.y + 2, ev.z, GREEN, 1, ev.radius * 1.2, .55, .5); c.fx.ring('ground', ev.x, .08, ev.z, 0xffffff, 1, ev.radius * 1.3, .5, .7);
    c.fx.burst(ev.x, ev.y + 2, ev.z, 50, { color: [GREEN, 0xffffff, 0x9bb08f], speed: 11, size: .22, life: 1, grav: 1 }); c.shock.v = Math.max(c.shock.v, .7);
  });
})();
