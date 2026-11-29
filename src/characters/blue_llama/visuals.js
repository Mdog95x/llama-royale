/* ==== characters/blue_llama/visuals.js — Blue Llama's look-and-feel plug-ins (BROWSER) ====
   Everything Blue-specific the renderer needs lives here and plugs into the shared registries:
     props          baton (always held)
     attackPoses    baton_h, baton_rev, baton_overhead, baton_charge, baton_air, tackle
     animations     rip_and_raise (ultimate cutscene)
     poseHooks      idle (belt / beans / flexing / dishevelled), taunt, victory, defeat-free states, mounted cannon, spinning hold
     posePost       patrol walk, baton-drawn sprint, athletic jump, midair kick, ridiculous walk when undressed
     visuals        bean_can (grenade / shell / giant falling can with warning ring), puddle, bean_cannon
     charFx         police outfit + underwear toggle (taunt / exposure / ultimate), face expressions, riot shield,
                    spawn light-bar, cutscene cannon + giant can, victory sirens, bean splatter decals, defeat flop
     hitFx / onEvent  baton sparks, bean explosions, finale, exposure confetti, cannon smoke
     portrait       animated select-card portrait (badge flash, then a dramatic pose)
   Nothing in the shared renderer mentions Blue Llama. Nothing here involves gas or digestive humour.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, PI = Math.PI, TAU = PI * 2, H = PI / 2;
  const NAVY = 0x16307a, GOLD = 0xf2c230, SKINC = 0xe3b08c, DARKC = 0x15151c, RED = 0xff2a2a, BLU = 0x2a6bff, BEAN = 0xd9701a;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * clamp(k, 0, 1);
  const ease = p => p * p * (3 - 2 * p), out = p => 1 - (1 - p) * (1 - p);
  const isWinner = (m, f) => m.over && m.result && m.result.winnerId === f.id && f.stocks > 0;
  const dishevel = f => clamp((f.dmg - 80) / 90, 0, 1);                       // 0 fresh .. 1 a total mess
  const exposedOf = f => !!(f.p && f.p.exp > 0);
  const stillOf = f => Math.hypot(f.vx, f.vz) < .02;
  /* idle schedule (frames of standing still): plain -> adjust belt -> eat beans -> plain, repeating every 720 */
  const IDLE = { belt: [200, 380], eat: [380, 640], cycle: 720 };
  const eating = (f, m) => f.state === 'neutral' && f.ground && stillOf(f) && !(f.tauntT > 0) && f.stocks > 0 &&
    (isWinner(m, f) || (f.p && f.p.eat > 0) || (!exposedOf(f) && dishevel(f) < .2 && f.idleT % IDLE.cycle >= IDLE.eat[0] && f.idleT % IDLE.cycle < IDLE.eat[1] && f.idleT >= IDLE.eat[0]));

  /* ---------------------------------------------------------------- tiny helpers: canvas textures + merged vertex-colour meshes */
  function cvTex(w, h, draw) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv); return t;
  }
  const _o = new THREE.Object3D();
  function mat4(x, y, z, sx, sy, sz, rx, ry, rz) {
    _o.position.set(x, y, z); _o.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz); _o.rotation.set(rx || 0, ry || 0, rz || 0); _o.updateMatrix(); return _o.matrix.clone();
  }
  function mergeParts(parts) {
    const pos = [], nor = [], col = [], c = new THREE.Color();
    for (const p of parts) {
      const g = p.geo.clone(); g.applyMatrix4(p.mat); const ng = g.index ? g.toNonIndexed() : g;
      const pa = ng.attributes.position.array, na = ng.attributes.normal.array; c.setHex(p.col);
      for (let i = 0; i < pa.length; i++) { pos.push(pa[i]); nor.push(na[i]); }
      for (let i = 0; i < pa.length / 3; i++) col.push(c.r, c.g, c.b);
    }
    const o = new THREE.BufferGeometry();
    o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return o;
  }
  const std = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .7 }, o || {}));
  const additive = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });

  let TEX = {};
  const tex = (k, mk) => TEX[k] || (TEX[k] = mk());
  const beanLabel = () => tex('label', () => cvTex(256, 128, (g, w, h) => {
    g.fillStyle = '#c8321e'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4e3b0'; g.fillRect(0, 0, w, 16); g.fillRect(0, h - 16, w, 16);
    g.fillStyle = '#7a1d10'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(14 + i * 28, 30 + (i % 2) * 6, 7, 4.5, i * .5, 0, TAU); g.fill(); }
    g.fillStyle = '#fff3c8'; g.font = '900 34px Arial Black, Impact, sans-serif'; g.textAlign = 'center'; g.fillText('BAKED', w / 2, 66); g.fillText('BEANS', w / 2, 100);
    g.fillStyle = '#d9701a'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(14 + i * 28, h - 24 - (i % 2) * 5, 7, 4.5, -i * .4, 0, TAU); g.fill(); }
  }));
  const boxerTex = () => tex('boxer', () => cvTex(64, 64, (g, w, h) => {
    g.fillStyle = '#fff6f6'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8283c';
    for (const [x, y] of [[14, 14], [46, 14], [30, 38], [8, 52], [54, 50]]) { g.beginPath(); g.moveTo(x, y + 6); g.bezierCurveTo(x - 12, y - 4, x - 4, y - 12, x, y - 4); g.bezierCurveTo(x + 4, y - 12, x + 12, y - 4, x, y + 6); g.fill(); }
  }));
  const policeTex = () => tex('police', () => cvTex(256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.92)'; g.font = '900 52px Arial Black, Impact, sans-serif'; g.textAlign = 'center'; g.fillText('POLICE', w / 2, 78);
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
  }));
  const splatTex = () => tex('splat', () => cvTex(128, 128, (g, w, h) => {
    g.translate(64, 64); g.fillStyle = 'rgba(160,70,16,.92)'; g.beginPath();
    for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU, r = 34 + Math.sin(i * 2.7) * 8 + Math.cos(i * 5.1) * 5; i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(r, 0); } g.fill();
    g.fillStyle = 'rgba(120,45,10,.9)'; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 40 + (i % 3) * 7; g.beginPath(); g.ellipse(Math.cos(a) * r, Math.sin(a) * r, 5 + i % 3, 3 + i % 2, a, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(255,170,60,.5)'; g.beginPath(); g.ellipse(-8, -8, 14, 8, -.5, 0, TAU); g.fill();
  }));

  /* ---------------------------------------------------------------- props: the baton (always held) */
  R.props.register('baton', () => {
    const g = new THREE.Group(), sw = new THREE.Group(), blk = std(0x0d0d12, { roughness: .35, metalness: .25 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.034, .036, .78, 10), blk); shaft.rotation.x = H; shaft.position.z = .3; sw.add(shaft);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .2, 10), std(0xe8e8ee, { roughness: .5 })); grip.rotation.x = H; grip.position.z = -.02; sw.add(grip);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.042, 10, 8), blk); cap.position.z = .7; sw.add(cap);
    const side = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .28, 8), blk); side.position.set(.05, 0, .09); sw.add(side);
    const tip = new THREE.Object3D(); tip.name = 'tip'; tip.position.z = .74; sw.add(tip);
    sw.traverse(o => { if (o.isMesh) o.castShadow = false; });
    sw.rotation.x = .5; sw.position.y = -.69; g.add(sw); g.userData.tip = tip; g.userData.sword = sw;
    return g;
  });

  /* ---------------------------------------------------------------- melee poses (arm angles: see render/animations.js)
     Baton direction above horizontal = rR - 0.5 - lean (the held prop is tilted 0.5 rad, like the sword). */
  const A = R.attackPoses;
  A.baton_h = function (P, ph, p) {                 // quick horizontal swing, right to left
    P.rate = .85; P.legA = .3; P.legB = -.35; P.lR = .5; P.lS = .5; P.hip = -.03;
    if (ph === 'w') { P.rR = lerp(1.0, 1.1, p); P.rS = .5; P.twist = lerp(-.6, -.9, p); P.lean = .04; }
    else if (ph === 'a') { P.rR = 1.15; P.rS = lerp(.5, -.25, p); P.twist = lerp(-.9, 1.0, out(p)); P.lean = .16; }
    else { P.rR = lerp(1.15, .6, ease(p)); P.rS = lerp(-.25, .15, p); P.twist = lerp(1.0, 0, ease(p)); P.lean = lerp(.14, .02, p); }
  };
  A.baton_rev = function (P, ph, p) {               // reverse (backhand) strike, left to right, other hip forward
    P.rate = .85; P.legA = -.3; P.legB = .4; P.lR = .8; P.lS = .4; P.hip = -.04;
    if (ph === 'w') { P.rR = 1.0; P.rS = -.55; P.twist = lerp(.5, .95, p); P.lean = .06; }
    else if (ph === 'a') { P.rR = 1.2; P.rS = lerp(-.55, .8, p); P.twist = lerp(.95, -1.0, out(p)); P.lean = .15; }
    else { P.rR = lerp(1.2, .6, ease(p)); P.rS = lerp(.8, .15, p); P.twist = lerp(-1.0, 0, ease(p)); P.lean = lerp(.14, 0, p); }
  };
  A.baton_overhead = function (P, ph, p) {          // big overhead launcher
    P.rate = .8; P.legA = .5; P.legB = -.35; P.lR = .6; P.lS = .5;
    if (ph === 'w') { P.rR = lerp(2.2, 2.8, p); P.rS = .15; P.lean = lerp(-.1, -.32, p); P.hip = -.06; P.lR = lerp(1.0, 2.6, p); P.lS = .2; }
    else if (ph === 'a') { P.rR = lerp(2.8, 1.0, out(p)); P.rS = 0; P.lean = lerp(-.32, .45, out(p)); P.hip = -.15; P.lR = lerp(2.6, 1.0, p); P.lS = .2; }
    else { P.rR = lerp(1.0, .6, ease(p)); P.lean = lerp(.45, 0, ease(p)); P.hip = lerp(-.16, 0, p); P.lR = lerp(1.0, .3, p); P.lS = .15; }
  };
  A.baton_charge = function (P, ph, p) {            // sprinting baton lunge
    P.rate = .75; P.legA = .9; P.legB = -.7; P.lR = .5; P.lS = .8; P.hip = -.1;
    if (ph === 'w') { P.rR = 1.0; P.rS = .25; P.twist = -.5; P.lean = .35; }
    else if (ph === 'a') { P.rR = 1.5; P.rS = 0; P.twist = .45; P.lean = .7; }
    else { P.rR = lerp(1.5, .9, ease(p)); P.twist = lerp(.4, 0, p); P.lean = lerp(.7, .1, p); }
  };
  A.baton_air = function (P, ph, p) {               // aerial spin-swing
    P.rate = .65; P.lR = .7; P.lS = .7; P.rR = 1.2; P.rS = .5; P.legA = .45; P.legB = -.45; P.lean = .1;
    P.spin = ph === 'w' ? 0 : ph === 'a' ? p * TAU : TAU;
    if (ph === 'r') { P.rR = lerp(1.2, .8, p); P.rS = lerp(.5, .15, p); }
  };
  A.tackle = function (P, ph, p, a) {               // Officer Down: shoulder-first dive, arms forward, legs trailing
    P.rate = .8; P.hideHeld = false;
    if (ph === 'w') { P.lean = lerp(.2, .8, p); P.lR = P.rR = 1.4; P.lS = P.rS = .3; P.legA = .5; P.legB = -.6; P.hip = -.12; }
    else if (ph === 'a') { P.lean = 1.25; P.lR = P.rR = 2.4; P.lS = P.rS = .1; P.legA = -.7; P.legB = -.8; P.hip = -.16; P.headX = .25; P.twist = Math.sin(a.t * .8) * .06; }
    else { P.lean = lerp(1.1, 0, ease(p)); P.lR = P.rR = lerp(2.2, .4, p); P.lS = P.rS = lerp(.1, .5, p); P.legA = lerp(-.4, 0, p); P.legB = lerp(-.4, 0, p); P.hip = lerp(-.3, 0, ease(p)); P.headX = lerp(.2, 0, p); }
  };

  /* ---------------------------------------------------------------- cutscene animation: rip the uniform, raise the can, climb on the cannon */
  R.animations.register('rip_and_raise', (t, def) => {
    const C = def.ultimate.cutscene, rip = C.ripAt, can = C.cannonAt, P = { rate: .5, hideHeld: false, legA: .2, legB: -.2 };
    if (t < rip - 30) { P.lR = P.rR = .35; P.lS = P.rS = .2; P.lean = -.12; P.headX = -.12; P.hip = Math.sin(t * .08) * .01; }
    else if (t < rip) { const q = (t - (rip - 30)) / 30; P.lR = P.rR = lerp(.4, 1.9, ease(q)); P.lS = P.rS = lerp(.2, -.6, q); P.headX = lerp(-.1, .3, q); P.lean = .05; P.sway = Math.sin(t * 1.3) * .05 * q; P.hip = -.05 * q; }
    else if (t < rip + 24) { const q = (t - rip) / 24; P.lR = P.rR = lerp(1.9, 1.4, out(q)); P.lS = P.rS = lerp(-.6, 1.9, out(q)); P.lean = lerp(.05, -.3, out(q)); P.headX = -.55; P.hip = -.06; P.legA = .45; P.legB = -.45; P.hideHeld = true; }
    else if (t < can) { const q = ease(clamp((t - rip - 24) / 36, 0, 1)); P.lR = P.rR = lerp(1.4, 3.0, q); P.lS = P.rS = lerp(1.9, .25, q); P.lean = lerp(-.3, -.22, q); P.headX = lerp(-.55, -.45, q); P.hip = -.05; P.legA = .35; P.legB = -.35; P.hideHeld = true; P.sway = Math.sin(t * .9) * .03 * q; }
    else { const q = ease(clamp((t - can) / 50, 0, 1)); P.lR = P.rR = lerp(3.0, 1.3, q); P.lS = P.rS = lerp(.25, .35, q); P.lean = lerp(-.22, .1, q); P.headX = lerp(-.45, 0, q); P.hip = lerp(-.05, -.16, q); P.drop = .5 * q; P.legA = lerp(.35, .55, q); P.legB = lerp(-.35, .55, q); P.hideHeld = true; P.sway = Math.sin(t * 1.1) * .03; }
    return P;
  });
  R.animations.register('tackle', () => ({}));      // the tackle itself is an attack pose (A.tackle)
  R.animations.register('pants_pose', () => ({}));  // handled by the pose hook (needs taunt progress)

  /* ---------------------------------------------------------------- pose hook: state-specific poses */
  R.poseHooks.register('blue_llama', (P, c) => {
    const { f, def, m } = c, t = m.frame, ex = exposedOf(f), dis = dishevel(f), still = stillOf(f);
    P.hideHeld = false;
    if (isWinner(m, f)) {                                          // victory: eats beans in his underwear
      const s = Math.sin(t * .16);
      P.rate = .3; P.hideHeld = true; P.lR = 1.55; P.lS = -.3; P.rR = 2.0 + Math.max(0, s) * .75; P.rS = -.15; P.headX = s > .3 ? -.14 : .05; P.lean = -.05;
      P.hip = -Math.abs(Math.sin(t * .08)) * .025; P.twist = Math.sin(t * .04) * .08; P.legA = .1; P.legB = -.1; return true;
    }
    if (f.state === 'ult') {                                       // mounted on the bean cannon: hands on the grips, rattles when it fires / is about to blow
      const C = def.ultimate.cannon, warn = f.ult <= C.warnFrames, t0 = C.frames - f.ult, shot = t0 >= C.startDelay && (t0 - C.startDelay) % C.fireEvery < 3;
      P.rate = .5; P.hideHeld = true; P.drop = .5; P.lR = P.rR = 1.3; P.lS = P.rS = .3; P.lean = shot ? -.05 : .1; P.hip = -.16; P.legA = P.legB = .55; P.headX = -.12;
      P.sway = Math.sin(t * (warn ? 1.7 : .6)) * (warn ? .09 : .025); P.headZ = warn ? Math.sin(t * 1.9) * .12 : 0; return true;
    }
    if (f.state === 'hold' && f.holdG && f.holdG.spin) {           // Resisting Arrest: leans back as a counterweight while spinning the victim
      P.rate = .6; P.lR = P.rR = 1.6; P.lS = P.rS = -.1; P.lean = -.3; P.hip = -.1; P.legA = .75; P.legB = -.75; P.headX = -.1; P.hideHeld = true; return true;
    }
    if (f.state !== 'neutral') return false;
    if (f.tauntT > 0 && def.taunt) {                               // Taunt: takes off his pants and poses
      const p = 1 - f.tauntT / def.taunt.frames; P.rate = .4;
      if (p < .2) { P.lR = P.rR = .55; P.lS = P.rS = -.55; P.hip = -.02; P.twist = Math.sin(t * .9) * .12; P.headX = .35; P.legA = .1; P.legB = -.1; }
      else if (p < .34) { P.hip = -.12; P.lR = P.rR = .2; P.lS = P.rS = .95; P.headX = .1; P.lean = .08; }
      else {
        const k = Math.floor((p - .34) / .22) % 3, s = Math.sin(t * .2);
        if (k === 0) { P.lR = P.rR = 2.2; P.lS = P.rS = 1.5; P.lean = -.18; P.hip = -.04; P.headZ = .1; P.legA = .3; P.legB = -.3; }
        else if (k === 1) { P.rR = 2.7; P.rS = .3; P.lR = .5; P.lS = -.6; P.lean = -.1; P.twist = .5; P.sway = .1; P.legA = .5; P.legB = -.2; P.headZ = -.12; }
        else { P.lR = P.rR = 2.9; P.lS = P.rS = .9; P.sway = s * .1; P.hip = -.06 - Math.abs(s) * .03; P.lean = -.12; P.legA = s * .3; P.legB = -s * .3; }
      }
      return true;
    }
    if (!f.ground || !still || f.rangedT > 0 || f.splashT > 0) return false;
    if (eating(f, m)) {                                            // spoonful of beans (also after the ultimate)
      const s = Math.sin(t * .18);
      P.rate = .3; P.hideHeld = true; P.lR = 1.55; P.lS = -.3; P.rR = 1.95 + Math.max(0, s) * .6; P.rS = -.15; P.headX = s > .3 ? -.12 : .06; P.lean = -.04; P.hip = Math.sin(t * .045) * .012; return true;
    }
    if (ex) {                                                      // underwear idle: dance + flex (no baton pose, arms everywhere)
      const s = Math.sin(t * .17), s2 = Math.sin(t * .17 + PI / 2), k = Math.floor(t / 70) % 3;
      P.rate = .35; P.hip = -Math.abs(s) * .07; P.sway = s * .1; P.twist = s2 * .25; P.legA = s * .3; P.legB = -s * .3; P.headZ = s2 * .15;
      if (k === 0) { P.lR = P.rR = 2.2; P.lS = P.rS = 1.4; P.lean = -.1; }
      else if (k === 1) { P.lR = 2.4 + s * .4; P.rR = 2.4 - s * .4; P.lS = P.rS = .6; P.lean = .05; }
      else { P.lR = .9 + s * .5; P.rR = .9 - s * .5; P.lS = P.rS = .5; P.lean = -.05; }
      return true;
    }
    if (dis > 0) {                                                 // low health: increasingly dishevelled
      P.rate = .25; P.lean = .12 + .25 * dis + Math.sin(t * .05) * .03; P.headX = .2 * dis; P.headZ = Math.sin(t * .07) * .12 * dis; P.sway = Math.sin(t * .045) * .07 * dis;
      P.lR = .25; P.rR = .3; P.lS = P.rS = .35 + .3 * dis; P.hip = -.03 * dis - Math.sin(t * .09) * .015 * dis; P.legA = Math.sin(t * .05) * .12 * dis; P.legB = -P.legA;
      if (dis > .6 && t % 150 < 14) { P.sway += Math.sin(t * .6) * .14; P.hip -= .05; }   // stumble / hiccup
      return true;
    }
    const it = f.idleT % IDLE.cycle;
    if (f.idleT >= IDLE.belt[0] && it >= IDLE.belt[0] && it < IDLE.belt[1]) {   // adjusts his utility belt
      P.rate = .35; P.lR = .4; P.lS = -.35; P.rR = .4; P.rS = -.35; P.hip = -Math.abs(Math.sin(t * .3)) * .05; P.twist = Math.sin(t * .15) * .12; P.lean = .04 + Math.max(0, Math.sin(t * .3)) * .05; P.headX = .06; return true;
    }
    P.rate = .3; P.lR = .22; P.lS = .15; P.rR = .85 + Math.max(0, Math.sin(t * .2)) * .3; P.rS = .15; P.lean = -.04; P.hip = Math.sin(t * .045) * .012;   // taps the baton on his palm
    return true;
  });

  /* locomotion: confident patrol walk, baton-drawn sprint, athletic jump, midair kick, ridiculous undressed motion, dishevelled stagger */
  R.posePost.register('blue_llama', (P, c) => {
    const { f, m } = c, t = m.frame, sp = Math.hypot(f.vx, f.vz), ex = exposedOf(f), dis = dishevel(f), ph = c.rig.phase;
    if (f.state !== 'neutral') return;
    if (!f.ground) {
      if (f.djT > 0) {                                             // double jump: dramatic midair kick
        const q = 1 - f.djT / 18, kick = Math.sin(clamp(q * 1.4, 0, 1) * PI);
        P.rate = .7; P.tumble = 0; P.lean = -.32 - .1 * kick; P.legA = 1.0 + 1.0 * kick; P.legB = -.45; P.lR = 2.5; P.lS = 1.0; P.rR = 2.0; P.rS = .8; P.hip = .04; P.twist = .35 * kick;
      } else if (f.vy > .02) { P.rate = .5; P.lR = P.rR = 2.7; P.lS = P.rS = .8; P.legA = .95; P.legB = -.55; P.lean = -.16; P.hip = .05; }   // exaggerated athletic leap
      else { P.rate = .35; const s = Math.sin(t * .4); P.lR = 1.9 + s * .4; P.rR = 1.9 - s * .4; P.lS = P.rS = .9; P.legA = .5; P.legB = -.4; P.lean = .05; }
      if (ex) { P.lR += .4; P.rR += .4; P.sway = Math.sin(t * .5) * .12; }
      return;
    }
    if (sp < .012) return;
    const s = Math.sin(ph);
    if (f.sprinting) {                                             // aggressive run, baton drawn forward
      P.rR = 1.3 + s * .18; P.rS = .1; P.lR = .5 + s * .9; P.lean = .42; P.twist = s * .1; P.hip = -.08;
    } else {                                                       // patrol walk: baton hand near the holster, shoulders swagger
      P.rR = .5 + s * .1; P.rS = .25; P.twist = s * .14; P.sway = s * .035; P.lean = -.02; P.headX = -.06; P.hip -= .01;
    }
    if (ex) {                                                      // undressed: high knees, flailing arms, bouncing hips
      const amp = f.sprinting ? 1.3 : 1;
      P.legA *= 1.45; P.legB *= 1.45; P.lR = 2.2 + s * 1.0 * amp; P.rR = 2.2 - s * 1.0 * amp; P.lS = P.rS = .8 + Math.abs(s) * .5; P.hip += Math.abs(Math.sin(ph)) * .08;
      P.twist = Math.sin(ph * .5) * .4; P.headZ = s * .22; P.sway = Math.sin(ph * .5) * .12; P.lean = f.sprinting ? .3 : .05;
    } else if (dis > 0) { P.lean += .12 * dis; P.sway += Math.sin(t * .2) * .06 * dis; P.headZ = Math.sin(t * .13) * .1 * dis; P.hip -= .02 * dis; }
  });

  /* ---------------------------------------------------------------- bean cannon (cutscene rise + the real thing) */
  const RECOIL = {};                                                  // ownerId -> 0..1 (set by the cannon_fire event, decays in the entity update)
  function buildCannon() {
    const root = new THREE.Group();
    const steel = std(0x2d3446, { roughness: .5, metalness: .4 }), white = std(0xe9eef8, { roughness: .45 }), blue = std(0x1f4fd8, { roughness: .5 }), gold = std(GOLD, { roughness: .3, metalness: .6 }), blk = std(0x15151c);
    const add = (p, geo, m, x, y, z, rx, ry, rz) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); o.castShadow = true; p.add(o); return o; };
    add(root, new THREE.CylinderGeometry(1.5, 1.75, .5, 24), steel, 0, .25, 0);
    add(root, new THREE.TorusGeometry(1.55, .07, 8, 30), gold, 0, .5, 0, H, 0, 0);
    [-1, 1].forEach(s => { add(root, new THREE.CylinderGeometry(.55, .55, .28, 18), blk, s * 1.75, .55, -.2, 0, 0, H); add(root, new THREE.CylinderGeometry(.22, .22, .32, 12), gold, s * 1.75, .55, -.2, 0, 0, H); });
    const turret = new THREE.Group(); turret.position.y = .5; root.add(turret);
    /* pressure tank behind, with the bean label */
    add(turret, new THREE.CylinderGeometry(.68, .68, 1.8, 24), [new THREE.MeshStandardMaterial({ map: beanLabel(), roughness: .5 }), steel, steel], 0, 1.05, -1.15, H, 0, 0);
    [-1.6, -.7].forEach(z => add(turret, new THREE.TorusGeometry(.7, .045, 6, 24), gold, 0, 1.05, z));
    const needle = new THREE.Group(); needle.position.set(.72, 1.05, -1.15); turret.add(needle);
    add(turret, new THREE.CylinderGeometry(.22, .22, .05, 16), white, .7, 1.05, -1.15, 0, 0, H);
    add(needle, new THREE.BoxGeometry(.03, .17, .03), new THREE.MeshBasicMaterial({ color: 0xd01010 }), .03, .08, 0);
    const bR = new THREE.MeshBasicMaterial({ color: RED }), bB = new THREE.MeshBasicMaterial({ color: BLU });
    add(turret, new THREE.SphereGeometry(.2, 12, 8, 0, TAU, 0, H), bR, -.42, 1.76, -1.35); add(turret, new THREE.SphereGeometry(.2, 12, 8, 0, TAU, 0, H), bB, .42, 1.76, -1.35);
    add(turret, new THREE.BoxGeometry(1.2, .08, .4), blk, 0, 1.73, -1.35);
    /* barrel (pitches) */
    const bp = new THREE.Group(); bp.position.set(0, 1.5, .1); turret.add(bp);
    const barrel = new THREE.Group(); bp.add(barrel);
    add(barrel, new THREE.CylinderGeometry(.38, .44, 3.1, 20), white, 0, 0, 1.55, H, 0, 0);
    [.55, 1.3, 2.05].forEach(z => add(barrel, new THREE.CylinderGeometry(.455, .455, .24, 20), blue, 0, 0, z, H, 0, 0));
    add(barrel, new THREE.CylinderGeometry(.52, .5, .3, 20), gold, 0, 0, 3.1, H, 0, 0);
    add(barrel, new THREE.CircleGeometry(.32, 16), new THREE.MeshBasicMaterial({ color: 0x050508 }), 0, 0, 3.26);
    const flash = add(bp, new THREE.SphereGeometry(.75, 10, 8), additive(0xffc04a, .85), 0, 0, 3.55); flash.visible = false; flash.castShadow = false;
    add(turret, new THREE.CylinderGeometry(.09, .09, .6, 8), gold, -.62, 1.2, .15, H, 0, 0); add(turret, new THREE.CylinderGeometry(.09, .09, .6, 8), gold, .62, 1.2, .15, H, 0, 0);   // grips
    const glow = new THREE.Mesh(new THREE.CircleGeometry(3.6, 36), additive(RED, .25)); glow.rotation.x = -H; glow.position.y = .06; root.add(glow);
    root.traverse(o => { if (o.material && o.material.map === undefined) { /* keep */ } });
    return {
      root, glow,
      set(o) {
        turret.rotation.y = o.yaw || 0; bp.rotation.x = -(o.pitch == null ? .3 : o.pitch); barrel.position.z = -(o.recoil || 0) * .55;
        const on = Math.floor((o.frame || 0) / 6) % 2 === 0, warn = o.warn || 0;
        bR.color.setHex(on ? 0xff3a3a : 0x4a0808); bB.color.setHex(on ? 0x0a1c4a : 0x3a7bff); glow.material.color.setHex(on ? RED : BLU); glow.material.opacity = .22 + .12 * Math.sin((o.frame || 0) * .5) + warn * .2;
        needle.rotation.x = -1.1 + warn * 2.2 + (warn > 0 ? Math.sin((o.frame || 0) * 1.6) * .12 : 0);
        flash.visible = (o.recoil || 0) > .55; if (flash.visible) flash.scale.setScalar(.7 + (o.recoil - .55) * 1.8);
        turret.position.y = .5 + (warn > 0 ? Math.sin((o.frame || 0) * 2.1) * .015 * warn : 0);
      }
    };
  }

  R.visuals.register('bean_cannon', e => {
    const C = buildCannon(), root = new THREE.Group(); root.add(C.root); C.root.scale.setScalar(1.55);      // a MASSIVE cannon (barrel 2.9 high, 2.6 long)
    const aim = new THREE.Group(); root.add(aim);
    const mark = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 36), new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false })); mark.rotation.x = -H; aim.add(mark);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(1, 28), additive(0xff7a1a, .25)); dot.rotation.x = -H; aim.add(dot);
    const line = new THREE.Mesh(new THREE.BoxGeometry(.1, .02, 1), additive(0xffa030, .3)); root.add(line);
    const fin = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 56), new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); fin.rotation.x = -H; fin.position.y = .08; root.add(fin);
    const finD = new THREE.Mesh(new THREE.CircleGeometry(1, 40), additive(0xff2a2a, 0)); finD.rotation.x = -H; finD.position.y = .07; root.add(finD);
    root.userData.update = (en, c) => {
      const v = en.visual, sink = v.phase === 'sink' ? clamp(en.age / 40, 0, 1) : 0, rc = RECOIL[en.owner] || 0;
      RECOIL[en.owner] = Math.max(0, rc - c.dt * 7);
      root.position.y = en.y - 3.6 * ease(sink);
      const rt = clamp((v.range - 4) / 15, 0, 1), s = Math.sin(en.yaw), cz = Math.cos(en.yaw);
      C.set({ yaw: en.yaw, pitch: lerp(.16, .7, rt), recoil: rc, warn: v.warn, frame: c.frame });
      const show = v.phase !== 'sink';
      aim.visible = line.visible = show; aim.position.set(s * v.range, .08 + 3.6 * ease(sink) * 0 - 0.0, cz * v.range); aim.rotation.y = 0;
      mark.scale.setScalar(v.shell * (1 + .06 * Math.sin(c.frame * .4))); mark.rotation.z = c.frame * .05; dot.scale.setScalar(v.shell);
      line.position.set(s * v.range / 2, .1, cz * v.range / 2); line.rotation.y = en.yaw; line.scale.set(1, 1, Math.max(.1, v.range));
      fin.material.opacity = v.warn * (.35 + .35 * Math.sin(c.frame * .7)); fin.scale.setScalar(v.finale); finD.material.opacity = v.warn * .22 * (.5 + .5 * Math.sin(c.frame * .7)); finD.scale.setScalar(v.finale * (.4 + .6 * v.warn));
    };
    return root;
  });
  R.onEvent('cannon_fire', (ev, c) => {
    RECOIL[ev.id] = 1;
    c.fx.burst(ev.x, ev.y, ev.z, 9, { color: [0xffc04a, 0xff7a1a, 0xfff2b0], speed: 6, size: .15, life: .35, dirX: ev.dx, dirZ: ev.dz, bias: 9, grav: 2 });
    c.fx.burst(ev.x, ev.y + .1, ev.z, 5, { color: [0xd9701a, 0x8a2b10, 0xf0e0c0], speed: 3, size: .18, life: .55, dirX: ev.dx, dirZ: ev.dz, bias: 4, grav: -.5 });
  });

  /* ---------------------------------------------------------------- bean cans: grenade / cannon shell / giant falling can */
  R.visuals.register('bean_can', e => {
    const v = e.visual, giant = !!v.giant, rad = giant ? 1.35 : .24, hh = giant ? 1.95 : .34;      // the falling giant cans match their 1.5 collision radius
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const lid = std(0xc9d0da, { roughness: .3, metalness: .6 });
    const can = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, hh, 22), [new THREE.MeshStandardMaterial({ map: beanLabel(), roughness: .55 }), lid, lid]); can.castShadow = true; body.add(can);
    [-1, 1].forEach(s => { const r = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.04, rad * 1.04, hh * .07, 22), lid); r.position.y = s * hh / 2; body.add(r); });
    let ring = null, disc = null;
    if (giant) {                                                      // warning marker on the ground where it will land
      ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 44), new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -H; root.add(ring);
      disc = new THREE.Mesh(new THREE.CircleGeometry(1, 36), additive(0xff2a1a, .15)); disc.rotation.x = -H; root.add(disc);
      body.rotation.x = .4;
    }
    root.userData.update = (en, c) => {
      if (giant) {
        body.rotation.y += .035; body.rotation.z = Math.sin(c.frame * .05) * .15;
        const k = clamp(en.age / v.fall, 0, 1), t = v.target;
        ring.position.set(t.x - en.x, t.y + .09 - en.y, t.z - en.z); disc.position.set(t.x - en.x, t.y + .08 - en.y, t.z - en.z);
        ring.scale.setScalar(v.radius * (1.12 - .12 * k)); disc.scale.setScalar(v.radius * (.3 + .7 * k));
        const blink = k > .6 ? (Math.floor(c.frame / 3) % 2 ? 1 : .4) : 1; ring.material.opacity = (.35 + .5 * k) * blink; disc.material.opacity = (.08 + .25 * k) * blink;
        if (c.frame % 2 === 0) c.fx.puff(en.x, en.y + hh * .5, en.z, 0xd9701a, .26, .3, 0);
      } else {
        body.rotation.x += .32; body.rotation.z += .17;
        if (c.frame % 2 === 0) c.fx.puff(en.x, en.y, en.z, v.shell ? 0xffb040 : 0xd98a30, .11, .25, 0);
      }
    };
    return root;
  });

  /* ---------------------------------------------------------------- bean puddle (slippery ground patch) */
  R.visuals.register('puddle', e => {
    const v = e.visual, r = v.radius, root = new THREE.Group();
    const pm = new THREE.MeshStandardMaterial({ color: e.zone && e.zone.kind === 'bean_ult' ? 0xa84e12 : 0xb85a14, roughness: .12, metalness: .15, transparent: true, opacity: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 30), pm); pool.rotation.x = -H; pool.position.y = .045; root.add(pool);
    const rim = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 30), new THREE.MeshBasicMaterial({ color: 0xe58a2a, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); rim.rotation.x = -H; rim.position.y = .05; root.add(rim);
    let s = (e.id * 9301 + 49297) % 233280; const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    const parts = [];
    for (let i = 0; i < 7; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * .78; parts.push({ geo: new THREE.SphereGeometry(1, 6, 5), mat: mat4(Math.cos(a) * d, .06, Math.sin(a) * d, .09, .055, .06, 0, rnd() * TAU, 0), col: rnd() < .5 ? 0x7a2b12 : 0x9a3a14 }); }
    let beans; try { beans = new THREE.Mesh(mergeParts(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 })); } catch (err) { beans = new THREE.Object3D(); }
    beans.scale.setScalar(r); root.add(beans);
    root.userData.update = (en, c) => {
      const k = clamp(en.age / 10, 0, 1), pop = k < 1 ? out(k) * 1.08 : 1, fade = clamp((en.life - 1) / 45, 0, 1);
      const wob = 1 + Math.sin(c.frame * .08 + en.id) * .025;
      pool.scale.set(r * pop * wob, r * pop * (2 - wob), 1); rim.scale.set(r * pop * wob, r * pop * (2 - wob), 1);
      pm.opacity = .9 * fade; rim.material.opacity = .55 * fade; beans.scale.setScalar(r * pop); beans.visible = fade > .3;
      if (c.frame % 18 === 0 && fade > .5) c.fx.puff(en.x + (Math.random() - .5) * r, en.y + .1, en.z + (Math.random() - .5) * r, 0xe58a2a, .08, .35, .5);   // bubbling
    };
    return root;
  });

  /* ---------------------------------------------------------------- bean splatter decals (temporary, pooled, no allocation after warm-up) */
  const DECALS = { list: [], next: 0, frame: -1, geo: null };
  function splat(scene, x, y, z, size, life) {
    if (!DECALS.geo) DECALS.geo = new THREE.PlaneGeometry(1, 1);
    let d = DECALS.list[DECALS.next];
    if (!d) { d = { mesh: new THREE.Mesh(DECALS.geo, new THREE.MeshBasicMaterial({ map: splatTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), t: 0, life: 1 }; d.mesh.rotation.x = -H; scene.add(d.mesh); DECALS.list[DECALS.next] = d; }
    DECALS.next = (DECALS.next + 1) % 36;
    d.mesh.position.set(x, y + .035, z); d.mesh.rotation.z = Math.random() * TAU; d.mesh.scale.setScalar(size * 2.4); d.mesh.material.opacity = .85; d.mesh.visible = true; d.t = 0; d.life = life;
  }
  function tickDecals(dt, frame) {
    if (DECALS.frame === frame) return; DECALS.frame = frame;
    for (const d of DECALS.list) { if (!d || !d.mesh.visible) continue; d.t += dt; const k = d.t / d.life; if (k >= 1) d.mesh.visible = false; else d.mesh.material.opacity = .85 * (k < .7 ? 1 : 1 - (k - .7) / .3); }
  }

  /* ---------------------------------------------------------------- the police outfit (and what is under it) */
  const SPH = () => tex('sph', () => new THREE.SphereGeometry(1, 16, 12));
  function buildOutfit(rig, def) {
    const bw = def.appearance.widthMul, O = { pants: [], shirt: [], boxers: [] };
    const navy = std(NAVY, { roughness: .8 }), blk = std(0x0d0d12, { roughness: .3, metalness: .25 }), gold = std(GOLD, { roughness: .3, metalness: .6 }), white = std(0xf4f4f8, { roughness: .4 });
    const boxM = new THREE.MeshStandardMaterial({ map: boxerTex(), roughness: .9 }), red = std(0xd02030);
    const put = (list, parent, geo, mat, x, y, z, rx, ry, rz, sx, sy, sz) => {
      const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); if (sx != null) o.scale.set(sx, sy, sz); parent.add(o); if (list) list.push(o); return o;
    };
    const U = rig.upper, uy = y => y - .55, S = SPH(), CYL = tex('cyl1', () => new THREE.CylinderGeometry(1, 1, 1, 24));
    [rig.legL, rig.legR].forEach((lg, i) => {
      put(O.pants, lg, new THREE.CylinderGeometry(.188, .16, .42, 16), navy, 0, -.2, 0);
      put(O.pants, lg, new THREE.BoxGeometry(.025, .4, .02), gold, i ? .182 : -.182, -.2, 0);           // trouser stripe
      put(null, lg, new THREE.CylinderGeometry(.158, .152, .2, 16), blk, 0, -.46, 0);                    // boots stay on, always
      put(null, lg, S, blk, 0, -.5, .075, 0, 0, 0, .16, .1, .27);
      put(O.boxers, lg, new THREE.CylinderGeometry(.205, .195, .27, 16), boxM, 0, -.1, 0);
    });
    put(O.pants, U, CYL, blk, 0, uy(.64), 0, 0, 0, 0, bw * .47, .075, .31);                              // utility belt
    put(O.pants, U, new THREE.BoxGeometry(.12, .1, .03), gold, 0, uy(.64), .315);
    [-1, 1].forEach(s => put(O.pants, U, new THREE.BoxGeometry(.11, .15, .08), blk, s * bw * .34, uy(.62), .25, 0, s * .6, 0));
    put(O.pants, U, new THREE.BoxGeometry(.09, .22, .1), blk, -bw * .44, uy(.55), .1);                    // holster
    put(O.pants, U, new THREE.CylinderGeometry(.03, .03, .2, 8), blk, bw * .43, uy(.58), .12, 0, 0, .1);   // flashlight
    put(O.boxers, U, S, boxM, 0, uy(.52), 0, 0, 0, 0, bw * .51, .21, .325);
    put(O.boxers, U, CYL, red, 0, uy(.665), 0, 0, 0, 0, bw * .5, .04, .33);                              // waistband
    O.badge = put(O.shirt, U, new THREE.CylinderGeometry(.09, .09, .022, 5), gold, -bw * .2, uy(1.15), .305, H, 0, 0);
    put(O.shirt, U, new THREE.BoxGeometry(.15, .04, .02), white, bw * .2, uy(1.14), .305);              // name tag
    put(O.shirt, U, new THREE.BoxGeometry(.07, .11, .05), blk, bw * .25, uy(1.28), .27); put(O.shirt, U, new THREE.CylinderGeometry(.007, .007, .2, 6), blk, bw * .27, uy(1.43), .27);   // shoulder radio
    [1.1, .95, .8].forEach(y => put(O.shirt, U, S, gold, 0, uy(y), .305, 0, 0, 0, .02, .02, .02));
    put(O.shirt, U, new THREE.ConeGeometry(.05, .24, 4), navy, 0, uy(1.12), .29, PI, 0, 0);               // tie
    [-1, 1].forEach(s => { put(O.shirt, U, new THREE.BoxGeometry(.17, .04, .13), navy, s * (bw / 2 + .05), uy(1.34), 0, 0, 0, s * .25); put(O.shirt, U, new THREE.BoxGeometry(.17, .012, .13), gold, s * (bw / 2 + .05), uy(1.365), 0, 0, 0, s * .25); });
    return O;
  }

  function buildHead(rig) {
    const HG = rig.headG, hy = y => y - 1.5, S = SPH(), F = {};
    const add = (geo, mat, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, hy(y), z); if (sx != null) o.scale.set(sx, sy, sz); HG.add(o); return o; };
    const navy = std(NAVY, { roughness: .8 }), blk = std(0x0d0d12, { roughness: .3, metalness: .25 }), gold = std(GOLD, { roughness: .3, metalness: .6 });
    add(S, rig.mats.skin, 0, 1.5, .1, .155, .095, .15);                                   // big square jaw
    F.eyeL = add(S, std(0xffffff, { roughness: .25 }), -.078, 1.655, .2, .05, .05, .05); F.eyeR = add(S, std(0xffffff, { roughness: .25 }), .078, 1.655, .2, .05, .05, .05);
    F.pupL = add(S, std(0x08080a, { roughness: .2 }), -.078, 1.655, .243, .026, .026, .026); F.pupR = add(S, std(0x08080a, { roughness: .2 }), .078, 1.655, .243, .026, .026, .026);
    F.browL = add(new THREE.BoxGeometry(.105, .026, .03), rig.mats.hair, -.08, 1.727, .2); F.browR = add(new THREE.BoxGeometry(.105, .026, .03), rig.mats.hair, .08, 1.727, .2);
    F.mouth = add(S, std(0x5a0a12, { roughness: .4 }), 0, 1.535, .205, .075, .016, .035);
    F.teeth = add(new THREE.BoxGeometry(.1, .02, .02), std(0xffffff, { roughness: .3 }), 0, 1.552, .228);
    /* police cap (stays on, even in underwear) */
    F.cap = new THREE.Group(); HG.add(F.cap);
    const part = (geo, mat, x, y, z, rx) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, hy(y), z); if (rx) o.rotation.x = rx; F.cap.add(o); return o; };
    part(new THREE.CylinderGeometry(.205, .225, .12, 22), navy, 0, 1.8, 0); part(new THREE.CylinderGeometry(.255, .22, .045, 22), navy, 0, 1.88, .005);
    part(new THREE.CylinderGeometry(.228, .228, .03, 22), blk, 0, 1.752, 0); part(new THREE.BoxGeometry(.3, .015, .17), blk, 0, 1.745, .23, .12);
    part(new THREE.CylinderGeometry(.045, .045, .012, 5), gold, 0, 1.835, .24, H);
    /* spawn light bar */
    F.bar = new THREE.Group(); F.bar.visible = false; HG.add(F.bar);
    const bp = (geo, mat, x) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, hy(1.99), 0); F.bar.add(o); return o; };
    bp(new THREE.BoxGeometry(.36, .04, .12), blk, 0);
    F.barR = bp(new THREE.SphereGeometry(.075, 10, 8, 0, TAU, 0, H), new THREE.MeshBasicMaterial({ color: RED }), -.1); F.barB = bp(new THREE.SphereGeometry(.075, 10, 8, 0, TAU, 0, H), new THREE.MeshBasicMaterial({ color: BLU }), .1);
    F.barR.position.y = hy(2.005); F.barB.position.y = hy(2.005);
    return F;
  }

  /* riot shield: a curved translucent plate in front of him */
  function buildRiot() {
    const mat = new THREE.MeshStandardMaterial({ color: 0x5fb4ff, map: policeTex(), transparent: true, opacity: .5, roughness: .1, metalness: .2, side: THREE.DoubleSide, depthWrite: false, emissive: 0x1a3a6a, emissiveIntensity: .5 });
    const g = new THREE.Group(), plate = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 1.55, 24, 1, true, -.58, 1.16), mat); plate.position.set(0, 1.0, -.35); g.add(plate);
    const frame = new THREE.Mesh(new THREE.CylinderGeometry(1.17, 1.17, 1.6, 24, 1, true, -.6, 1.2), new THREE.MeshBasicMaterial({ color: 0x0d1030, wireframe: true, transparent: true, opacity: .55 })); frame.position.copy(plate.position); g.add(frame);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(.05, .3, .06), std(0x15151c), 0, 0, 0); handle.position.set(0, 1.0, .55); g.add(handle);
    g.visible = false; return { g, mat };
  }
  function canMesh(rad, hh) {
    const lid = std(0xc9d0da, { roughness: .3, metalness: .6 }), g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, hh, 22), [new THREE.MeshStandardMaterial({ map: beanLabel(), roughness: .55 }), lid, lid]));
    [-1, 1].forEach(s => { const r = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.04, rad * 1.04, hh * .07, 22), lid); r.position.y = s * hh / 2; g.add(r); });
    return g;
  }
  function beaconPost() {
    const g = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, 1.7, 8), std(0x2d3446, { metalness: .4 })); pole.position.y = .85; g.add(pole);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(.22, 12, 8, 0, TAU, 0, H), new THREE.MeshBasicMaterial({ color: RED })); dome.position.y = 1.7; g.add(dome);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(2.4, 24), additive(RED, .2)); glow.rotation.x = -H; glow.position.y = .05; g.add(glow);
    return { g, dome, glow };
  }

  /* ---------------------------------------------------------------- per-fighter extras */
  R.charFx.register('blue_llama', {
    init({ rig, def, scene }) {
      const S = { O: buildOutfit(rig, def), F: buildHead(rig), riot: buildRiot(), cutCannon: buildCannon(), cutCan: canMesh(.5, .8), posts: [beaconPost(), beaconPost()], posts2: null, ghostCan: null,
        cur: { shirt: true, pants: true, ex: false }, face: { mx: .075, my: .016, ang: 0, lift: 0, eye: 1 }, wob: 0, ripped: false, def: { t: -1 }, last: { x: 0, y: 0, z: 0, ang: 0 }, wasBlink: false };
      rig.group.add(S.riot.g);
      S.cutCannon.root.visible = false; scene.add(S.cutCannon.root); S.cutCan.visible = false; scene.add(S.cutCan);
      S.posts.forEach(p => { p.g.visible = false; scene.add(p.g); });
      /* things he eats with */
      const spoonG = new THREE.Group(); const sp1 = new THREE.Mesh(new THREE.BoxGeometry(.018, .018, .14), std(0xd8dde6, { metalness: .6, roughness: .25 })); const sp2 = new THREE.Mesh(SPH(), std(0xd8dde6, { metalness: .6, roughness: .25 })); sp2.scale.set(.032, .014, .045); sp2.position.z = .08; spoonG.add(sp1, sp2); spoonG.position.set(0, -.7, .08); rig.armR.add(spoonG); spoonG.visible = false;
      const handCan = canMesh(.075, .11); handCan.position.set(0, 0, .74); rig.armL.add(handCan); handCan.visible = false;
      S.spoon = spoonG; S.handCan = handCan;
      S.ghostCan = new THREE.Group(); S.ghostSpin = new THREE.Group(); const gc = canMesh(.14, .22); gc.rotation.z = H; S.ghostSpin.add(gc); S.ghostCan.add(S.ghostSpin); S.ghostCan.visible = false; scene.add(S.ghostCan);
      return S;
    },
    dispose({ rig, scene }) {
      const S = rig.fxState; if (!S) return;
      scene.remove(S.cutCannon.root); scene.remove(S.cutCan); scene.remove(S.ghostCan); S.posts.forEach(p => scene.remove(p.g));
    },
    frame(ctx) {
      const { rig, state: S, def, f, m, fx, scene, dt, x, y, z, ang, scl, cut, alive, evs } = ctx, t = m.frame, mine = !!cut && cut.owner === f.id, cfg = def.ultimate.cutscene;
      tickDecals(dt, t);
      for (const ev of evs) {
        if (ev.type === 'spawn' && ev.id === f.id) { S.def.t = -1; S.ripped = false; }
        else if (ev.type === 'shield_hit' && ev.target === f.id) S.wob = 1;
        else if (ev.type === 'eliminated' && ev.id === f.id) S.def = { t: 0 };
      }
      if (alive && f.y > -2.5) { S.last.x = x; S.last.y = y; S.last.z = z; S.last.ang = ang; }

      /* ---- outfit: uniform / pants off / underwear ---- */
      const ex = (mine ? cut.t >= cfg.ripAt : exposedOf(f)) || isWinner(m, f);
      const pantsOff = ex || (f.tauntT > 0 && def.taunt && 1 - f.tauntT / def.taunt.frames > .28);
      const shirtOn = !ex, pantsOn = !pantsOff;
      if (S.cur.shirt !== shirtOn || S.cur.pants !== pantsOn) {
        if (alive) fx.burst(x, y + 1.1, z, 12, { color: [0xffffff, NAVY, GOLD, 0x1f4fd8], speed: 4.5, size: .12, life: .6, grav: 3 });
        S.cur.shirt = shirtOn; S.cur.pants = pantsOn;
        S.O.shirt.forEach(o => { o.visible = shirtOn; }); S.O.pants.forEach(o => { o.visible = pantsOn; }); S.O.boxers.forEach(o => { o.visible = !pantsOn; });
        rig.mats.bm.color.setHex(shirtOn ? def.color : SKINC); rig.mats.dark.color.setHex(pantsOn ? DARKC : SKINC);
      }
      if (S.O.badge && shirtOn) S.O.badge.scale.setScalar(1 + (t % 240 < 12 ? .5 * Math.sin((t % 240) / 12 * PI) : 0));    // the badge glints now and then

      /* ---- face ---- */
      const F = S.F, fc = S.face, dis = dishevel(f); let tmx = .075, tmy = .016, tang = 0, tlift = 0, teye = 1;
      if (f.state === 'attack' || f.state === 'throw') { tmx = .06; tmy = .05; tang = .4; tlift = -.005; }
      else if (f.state === 'hitstun') { tmx = .035; tmy = .055; tang = -.2; tlift = .03; teye = 1.4; }
      else if (f.state === 'grab' || f.state === 'hold') { tmx = .08; tmy = .02; tang = .55; teye = 1.1; }
      else if (f.state === 'shield') { tmx = .06; tmy = .009; tang = .35; }
      else if (f.state === 'ult' || mine) { tmx = .085; tmy = .06; tang = .45; teye = 1.2; }
      else if (ex || isWinner(m, f)) { tmx = .095; tmy = .032; tang = -.25; tlift = .02; teye = 1.25 + Math.sin(t * .3) * .1; }
      else if (f.tauntT > 0) { tmx = .09; tmy = .03; tang = Math.sin(t * .4) * .3; tlift = .015; }
      else if (dis > 0) { tmx = .055; tmy = .012; tang = -.5 * dis; teye = 1 - .25 * dis; }
      if (eating(f, m)) tmy = .014 + Math.max(0, Math.sin(t * .4)) * .02;
      const k = .25; fc.mx += (tmx - fc.mx) * k; fc.my += (tmy - fc.my) * k; fc.ang += (tang - fc.ang) * k; fc.lift += (tlift - fc.lift) * k; fc.eye += (teye - fc.eye) * k;
      F.mouth.scale.set(fc.mx, fc.my, .035); F.teeth.visible = fc.my > .025; F.teeth.scale.x = fc.mx / .075;
      F.browL.rotation.z = -fc.ang; F.browR.rotation.z = fc.ang; F.browL.position.y = F.browR.position.y = 1.727 - 1.5 + fc.lift;
      F.eyeL.scale.setScalar(.05 * fc.eye); F.eyeR.scale.setScalar(.05 * fc.eye);
      const lk = Math.sin(t * .05) * .012; F.pupL.position.x = -.078 + lk; F.pupR.position.x = .078 + lk;
      F.cap.rotation.z = dis * (.35 + Math.sin(t * .1) * .05) + (f.state === 'hitstun' ? Math.sin(t) * .05 : 0);                 // cap slides crooked as he gets battered
      if (dis > .3 && alive && t % 22 === 0) fx.puff(x + (Math.random() - .5) * .4, y + 2 * scl, z + (Math.random() - .5) * .4, 0x9fd8ff, .07, .5, 1.2);   // sweat

      /* ---- spawn light bar (flashing police lights + the siren cue in audio.js) ---- */
      const bar = alive && f.blink > 0; F.bar.visible = bar;
      if (bar) { const on = Math.floor(t / 5) % 2 === 0; F.barR.material.color.setHex(on ? 0xff3a3a : 0x4a0808); F.barB.material.color.setHex(on ? 0x0a1c4a : 0x3a7bff); if (t % 6 === 0) fx.burst(x, y + 2.1 * scl, z, 2, { color: on ? RED : BLU, speed: 2, size: .08, life: .35, grav: -1 }); }

      /* ---- riot shield replaces the generic bubble ---- */
      rig.shield.visible = false;
      const R_ = S.riot; R_.g.visible = f.shOn;
      if (f.shOn) {
        const dur = clamp(f.sh / def.shield.max, 0, 1), perfect = f.shieldT < LR.balance.shield.perfect && f.perfectOk;
        R_.mat.color.setHex(0x5fb4ff).lerp(new THREE.Color(0xff4a3a), 1 - Math.min(1, dur * 1.3)); if (perfect) R_.mat.color.setHex(0xffffff);
        R_.mat.opacity = perfect ? .8 : .32 + .25 * dur; R_.g.scale.setScalar(out(clamp(f.stateT / 7, 0, 1)) * (1 + .05 * S.wob)); R_.g.position.z = S.wob * Math.sin(t * 1.8) * .06 + .15 * (1 - out(clamp(f.stateT / 7, 0, 1)));
        S.wob = Math.max(0, S.wob - dt * 5);
      }

      /* ---- spoon + can in hand while eating ---- */
      const eat = eating(f, m); S.spoon.visible = eat; S.handCan.visible = eat;

      /* ---- ultimate cutscene: siren flashes, giant can overhead, cannon rises ---- */
      S.cutCannon.root.visible = false; S.cutCan.visible = false;
      if (mine) {
        const ct = cut.t;
        if (ct >= 40 && ct % 10 === 0) fx.ring('ground', x, y + .06, z, ct % 20 === 0 ? RED : BLU, 1, 11, .35, .45);
        if (ct >= cfg.ripAt && !S.ripped) {
          S.ripped = true;
          fx.burst(x, y + 1.2, z, 46, { color: [0x1f4fd8, NAVY, GOLD, 0xffffff, 0xff2a2a], speed: 8, size: .16, life: .9, grav: 5, up: 2 });
          fx.ring('sphere', x, y + 1.2, z, 0xffffff, .5, 4.2, .4, .7); fx.ring('ground', x, y + .08, z, GOLD, 1, 6, .5, .6);
        }
        if (ct >= 90 && ct < 215) {
          const q = ease(clamp((ct - 90) / 40, 0, 1)), q2 = ease(clamp((ct - 150) / 65, 0, 1)), cx = x - Math.sin(ang) * 1.15, cz = z - Math.cos(ang) * 1.15;
          S.cutCan.visible = true; S.cutCan.scale.setScalar(Math.max(.01, q * lerp(1, .55, q2) * 1.0));
          S.cutCan.position.set(lerp(x, cx, q2), lerp(y + 2.95 * scl, y + 2.1, q2), lerp(z, cz, q2)); S.cutCan.rotation.set(0, ct * .03, 0);
        }
        if (ct >= 100) {
          const rk = ease(clamp((ct - 100) / 70, 0, 1)), C = S.cutCannon;
          C.root.visible = true; C.root.position.set(x, y - 3.6 * (1 - rk), z); C.set({ yaw: ang, pitch: .3, frame: ct, warn: 0 });
          if (ct > 100 && ct < 170 && ct % 3 === 0) fx.burst(x + (Math.random() - .5) * 3, y + .1, z + (Math.random() - .5) * 3, 3, { color: [0xcfd3e6, 0x8a8aa0], speed: 2, size: .2, life: .6, grav: -.5, up: 1 });   // dust as it erupts
          if (ct === 168) { fx.ring('ground', x, y + .08, z, 0xffffff, .5, 8, .5, .7); fx.burst(x, y + .2, z, 30, { color: [0xcfd3e6, 0xffffff, 0xff2a2a, BLU], speed: 7, size: .2, life: .8, grav: 2, up: 2 }); }
        }
      } else S.ripped = false;

      /* ---- victory: sirens flash behind him ---- */
      const win = isWinner(m, f);
      S.posts.forEach((p, i) => {
        p.g.visible = win;
        if (win) {
          const sd = i ? 1 : -1, bx = x - Math.sin(ang) * 1.9 + Math.cos(ang) * sd * 1.8, bz = z - Math.cos(ang) * 1.9 - Math.sin(ang) * sd * 1.8, on = (Math.floor(t / 7) + i) % 2 === 0;
          p.g.position.set(bx, y, bz); p.dome.material.color.setHex(on ? (i ? BLU : RED) : 0x2a2a30); p.glow.material.color.setHex(i ? BLU : RED); p.glow.material.opacity = on ? .3 : .06;
        }
      });

      /* ---- defeat: he falls over backwards and a can of beans rolls out of his pocket ---- */
      S.ghostCan.visible = false;
      if (!alive && S.def.t >= 0) {
        const d = S.def; d.t++;
        if (d.t > 200) S.def = { t: -1 };
        else {
          const A_ = m.arena, r = Math.hypot(S.last.x, S.last.z), lim = A_.radius - 1.6, sc = r > lim ? lim / r : 1, gx = S.last.x * sc, gz = S.last.z * sc, q = ease(clamp(d.t / 30, 0, 1));
          rig.group.visible = true; rig.group.rotation.set(-q * H * .98, S.last.ang, 0);
          rig.group.position.set(gx, .12 * q + (d.t > 28 && d.t < 42 ? Math.sin((d.t - 28) / 14 * PI) * .12 : 0), gz); rig.group.scale.setScalar(scl);
          rig.armL.rotation.set(H - 2.1 * q, 1.2 * q, 0); rig.armR.rotation.set(-2.3 * q, 0, -1.2 * q); rig.legL.rotation.x = -.4 * q; rig.legR.rotation.x = .3 * q; rig.upper.rotation.set(0, 0, 0); rig.upper.position.y = .55; rig.headG.rotation.set(-.5 * q, 0, .3 * q);
          if (d.t > 14) {
            const tt = d.t - 14, dist = .1 * (1 - Math.pow(.96, tt)) / .04, rx = Math.cos(S.last.ang), rz = -Math.sin(S.last.ang);
            S.ghostCan.visible = true; S.ghostCan.position.set(gx + rx * (.5 + dist), .15, gz + rz * (.5 + dist)); S.ghostCan.rotation.y = Math.atan2(rx, rz); S.ghostSpin.rotation.x = dist / .14;
          }
        }
      }
      /* the global per-frame poses above overwrite joints for the ghost only; everything else is animated by render/animations.js */
    }
  });

  /* ---------------------------------------------------------------- hit effect recipes */
  const HF = R.hitFx, BEANC = [BEAN, 0x8a2b10, 0xf0c070, 0xb04a14];
  HF.baton = { n: 8, c: [0xcfe2ff, 0x5fb4ff, 0xffffff], size: .08, ring: 1.0, rc: 0x7fb8ff };
  HF.baton_heavy = { n: 18, c: [0xffffff, 0x5fb4ff, RED, BLU], size: .12, ring: 2.2, rc: 0x7fb8ff };
  HF.tackle = { n: 14, c: [0xffffff, 0x5fb4ff, 0xcfd3e6], size: .11, ring: 1.8, rc: 0xcfe2ff };
  HF.bean = { n: 12, c: BEANC, size: .1, ring: 1.4, rc: BEAN };
  HF.bean_big = { n: 22, c: BEANC, size: .14, ring: 2.4, rc: BEAN };
  HF.bean_finale = { n: 30, c: BEANC, size: .18, ring: 3.2, rc: BEAN };

  const isBean = fx => typeof fx === 'string' && fx.indexOf('bean') === 0;
  R.onEvent('explosion', (ev, c) => {
    if (!isBean(ev.fx)) return;
    const fx = c.fx, fin = ev.fx === 'bean_finale', r = ev.radius || 2.5, n = fin ? 90 : 26;
    fx.burst(ev.x, ev.y, ev.z, n, { color: BEANC, speed: fin ? 12 : 7, size: fin ? .24 : .15, life: fin ? 1.1 : .75, grav: 6, up: fin ? 5 : 3 });
    fx.burst(ev.x, ev.y, ev.z, fin ? 24 : 8, { color: [0xffffff, 0xffe9b0], speed: 4, size: .1, life: .35, grav: 0 });
    fx.ring('sphere', ev.x, ev.y, ev.z, 0xffc04a, .5, r * 1.1, .3, .55);
    fx.ring('ground', ev.x, Math.max(.06, ev.y - .9), ev.z, BEAN, .5, r * 1.3, .45, .5);
    const fl = ev.y > 4 ? 0 : 1;
    if (fl) { const k = fin ? 9 : 3; for (let i = 0; i < k; i++) { const a = i / k * TAU + Math.random(), d = Math.random() * r * (fin ? .95 : .7); splat(c.scene, ev.x + Math.cos(a) * d, Math.max(0, ev.y - 1), ev.z + Math.sin(a) * d, (fin ? .7 : .45) * (.6 + Math.random() * .6), fin ? 14 : 9); } }
    if (fin && c.shock) c.shock.v = Math.max(c.shock.v, .8);
  });
  R.onEvent('bean_puddle', (ev, c) => { c.fx.burst(ev.x, ev.y + .1, ev.z, 8, { color: BEANC, speed: 3, size: .12, life: .5, grav: 4, up: 1 }); splat(c.scene, ev.x, ev.y, ev.z, (ev.radius || 2.5) * .5, 10); });
  R.onEvent('can_drop', (ev, c) => { c.fx.ring('ground', ev.x, ev.y + .07, ev.z, RED, .6, 2.6, .5, .4); });
  R.onEvent('cannon_up', (ev, c) => { c.fx.ring('ground', ev.x, ev.y + .08, ev.z, 0xffffff, .5, 7, .5, .7); c.fx.burst(ev.x, ev.y + .2, ev.z, 30, { color: [0xcfd3e6, 0xffffff, RED, BLU], speed: 7, size: .2, life: .8, grav: 2, up: 2 }); if (c.shock) c.shock.v = Math.max(c.shock.v, .35); });
  R.onEvent('cannon_warn', (ev, c) => { c.fx.ring('ground', ev.x, ev.y + .08, ev.z, RED, .8, ev.radius || 6.5, .9, .35); });
  R.onEvent('cannon_end', (ev, c) => { c.fx.burst(ev.x, ev.y + .2, ev.z, 24, { color: [0xcfd3e6, 0x8a8aa0, 0xffffff], speed: 4, size: .22, life: .9, grav: -.4, up: 1.5 }); });
  R.onEvent('exposure_on', (ev, c) => {
    c.fx.burst(ev.x, ev.y + 1.3, ev.z, 36, { color: [GOLD, 0xff5a8a, 0x5fb4ff, 0xffffff, 0x66e08a], speed: 6, size: .13, life: 1, grav: 3, up: 2.5 });
    c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, 0xffffff, .5, 3.2, .35, .6);
  });
  R.onEvent('exposure_off', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.1, ev.z, 14, { color: [NAVY, 0x1f4fd8, GOLD], speed: 4, size: .12, life: .6, grav: 2 }); });
  R.onEvent('tackle', (ev, c) => { c.fx.burst(ev.x, ev.y + .3, ev.z, 10, { color: [0xffffff, 0xcfd3e6, 0x5fb4ff], speed: 5, size: .13, life: .45, grav: 1 }); c.fx.ring('ground', ev.x, ev.y + .08, ev.z, 0xcfe2ff, .6, 2.2, .3, .5); });
  R.onEvent('spawn', (ev, c) => {
    if (ev.character !== 'blue_llama') return;
    c.fx.ring('ground', ev.x, ev.y + .08, ev.z, RED, .8, 3, .5, .6); c.fx.ring('ground', ev.x, ev.y + .09, ev.z, BLU, .8, 2, .6, .6);
  });

  /* ---------------------------------------------------------------- select-card portrait: badge flash, then an unnecessarily dramatic pose */
  LR.ui.portraits.register('blue_llama', def => {
    const css = '<style>.bbp{width:100%;height:100%;display:block}' +
      '.bbp .badge{transform-origin:50px 62px;animation:bbBadge 4s ease-in-out infinite}' +
      '.bbp .glint{animation:bbGlint 4s ease-in-out infinite;transform-origin:50px 62px}' +
      '.bbp .pose{transform-origin:50px 92px;animation:bbPose 4s ease-in-out infinite}' +
      '.bbp .lightR,.bbp .lightB{animation:bbLight .8s steps(1) infinite}.bbp .lightB{animation-delay:.4s}' +
      '@keyframes bbBadge{0%,8%{opacity:0;transform:scale(.2)}18%,38%{opacity:1;transform:scale(1.15)}46%,100%{opacity:0;transform:scale(.4)}}' +
      '@keyframes bbGlint{0%,18%{opacity:0}24%{opacity:1;transform:scale(1.8) rotate(20deg)}34%,100%{opacity:0}}' +
      '@keyframes bbPose{0%,40%{transform:scale(1) rotate(0);opacity:.0}48%{opacity:1;transform:scale(1.12) rotate(-5deg)}60%,88%{opacity:1;transform:scale(1.06) rotate(4deg)}100%{opacity:1;transform:scale(1) rotate(0)}}' +
      '@keyframes bbLight{0%{opacity:.9}50%{opacity:.15}}</style>';
    return css + '<svg class="bbp" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><linearGradient id="bbBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1a4a"/><stop offset="1" stop-color="#050816"/></linearGradient></defs>' +
      '<rect width="100" height="100" fill="url(#bbBg)"/>' +
      '<circle class="lightR" cx="12" cy="14" r="22" fill="#ff2a2a" opacity=".5"/><circle class="lightB" cx="88" cy="14" r="22" fill="#2a6bff" opacity=".5"/>' +
      '<g class="badge"><polygon points="50,40 56,52 69,53 59,62 62,75 50,68 38,75 41,62 31,53 44,52" fill="#f2c230" stroke="#fff3a0" stroke-width="2"/><text x="50" y="64" font-size="9" font-weight="900" text-anchor="middle" fill="#16307a">POLICE</text></g>' +
      '<g class="glint"><path d="M50 36v-12M50 36l8-8M50 36l-8-8" stroke="#fff" stroke-width="2" stroke-linecap="round"/></g>' +
      '<g class="pose" opacity="0">' +
      '<rect x="36" y="64" width="12" height="28" rx="4" fill="#16307a"/><rect x="52" y="64" width="12" height="28" rx="4" fill="#16307a"/><rect x="34" y="88" width="16" height="6" rx="3" fill="#0d0d12"/><rect x="50" y="88" width="16" height="6" rx="3" fill="#0d0d12"/>' +
      '<rect x="32" y="38" width="36" height="30" rx="8" fill="#1f4fd8"/><rect x="32" y="62" width="36" height="5" fill="#0d0d12"/><rect x="47" y="62" width="6" height="5" fill="#f2c230"/>' +
      '<polygon points="40,46 44,52 36,52" fill="#f2c230"/>' +
      '<rect x="14" y="30" width="10" height="26" rx="5" fill="#1f4fd8" transform="rotate(-30 19 43)"/><rect x="76" y="20" width="10" height="28" rx="5" fill="#1f4fd8" transform="rotate(35 81 34)"/>' +
      '<rect x="84" y="2" width="5" height="26" rx="2" fill="#0d0d12" transform="rotate(35 86 15)"/>' +
      '<ellipse cx="50" cy="27" rx="15" ry="14" fill="#e3b08c"/><path d="M35 22h30v-6a15 8 0 0 0-30 0z" fill="#16307a"/><rect x="32" y="21" width="36" height="4" rx="2" fill="#0d0d12"/><polygon points="50,12 53,17 47,17" fill="#f2c230"/>' +
      '<ellipse cx="44" cy="29" rx="3.2" ry="3.6" fill="#fff"/><ellipse cx="56" cy="29" rx="3.2" ry="3.6" fill="#fff"/><circle cx="44" cy="30" r="1.5" fill="#111"/><circle cx="56" cy="30" r="1.5" fill="#111"/>' +
      '<path d="M40 25l7 2M60 25l-7 2" stroke="#5a3a1e" stroke-width="2.5" stroke-linecap="round"/><path d="M42 37q8 6 16 0" fill="#5a0a12" stroke="#5a0a12"/><rect x="45" y="36" width="10" height="2.5" fill="#fff"/>' +
      '</g></svg>';
  });
})();
