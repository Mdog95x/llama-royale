/* ==== characters/orange_llama/visuals.js — Orange Llama's look-and-feel plug-ins (BROWSER) ====
   Everything Orange-specific the renderer needs lives here and plugs into the shared registries:
     props          beer (the can he always holds)
     attackPoses    brawl1 / brawl2 / brawl3 / brawl_air (Barroom Brawler), last_call (giant mug), cold_one (drinking), stumble
     animations     dannyverse (ultimate cutscene)
     poseHooks      idle (drinks, strokes beard, chuckles), taunt (cheers), shield (the Liquid Courage sip), victory (sits on a cooler)
     posePost       relaxed walk, determined sprint, and (cosmetic only) sway / flailing arms as Buzz rises
     visuals        beer_can, portal, variant (20 professions, one pooled-geometry builder), variant_shot
     charFx         beard-face extras (flushed cheeks, laughing mouth), buzz sparkles / aura, held can, giant mug, cooler (spawn / victory),
                    glitch halo around the can when the ultimate is ready, cutscene can + lightning, defeat fall + scattering cans
     hitFx / onEvent  brawl sparks, mug shatter, foam bursts, can bounces, portal lightning, variant telegraphs and attack effects
     portrait       animated select-card portrait
   The drunk look is COSMETIC: nothing here is read by the simulation, and nothing delays or alters what the player's inputs do.
   Nothing in the shared renderer mentions Orange Llama. Nothing here involves gas or digestive humour.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, PI = Math.PI, TAU = PI * 2, H = PI / 2;
  const ORG = 0xff8a1f, AMB = 0xffb347, BEER = 0xe8a317, FOAM = 0xfff4d0, SILVER = 0xc9d0da;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * clamp(k, 0, 1);
  const ease = p => p * p * (3 - 2 * p), out = p => 1 - (1 - p) * (1 - p);
  const ID = 'orange_llama';
  const lvlOf = f => (f.p && f.p.lvl) || 0, buzzOf = f => (f.p && f.p.buzz) || 0;
  const isWinner = (m, f) => m.over && m.result && m.result.winnerId === f.id && f.stocks > 0;

  /* ---------------------------------------------------------------- shared geometry / material caches */
  const GEO = {}, MAT = {};
  const geo = (k, mk) => GEO[k] || (GEO[k] = mk());
  const SPH = () => geo('sph', () => new THREE.SphereGeometry(1, 14, 10)), CYL = () => geo('cyl', () => new THREE.CylinderGeometry(1, 1, 1, 14)),
    BOX = () => geo('box', () => new THREE.BoxGeometry(1, 1, 1)), TOR = () => geo('tor', () => new THREE.TorusGeometry(1, .12, 8, 20)), CONE = () => geo('cone', () => new THREE.ConeGeometry(1, 1, 12));
  const std = (c, o) => { const k = c + JSON.stringify(o || ''); return MAT[k] || (MAT[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .7 }, o || {}))); };
  const add = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });
  /* part: [shape, colour, sx, sy, sz, x, y, z, rx, ry, rz] */
  function part(p) {
    const g = p[0] === 'box' ? BOX() : p[0] === 'cyl' ? CYL() : (p[0] === 'sph' || p[0] === 'glow') ? SPH() : p[0] === 'cone' ? CONE() : TOR();
    const m = new THREE.Mesh(g, p[0] === 'glow' ? add(p[1], .6) : std(p[1], p[11]));
    m.scale.set(p[2], p[3], p[4]); m.position.set(p[5] || 0, p[6] || 0, p[7] || 0); m.rotation.set(p[8] || 0, p[9] || 0, p[10] || 0); return m;
  }
  const parts = (list, into) => { const g = into || new THREE.Group(); list.forEach(p => g.add(part(p))); return g; };

  function cvTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }
  const TEX = {}, tex = (k, mk) => TEX[k] || (TEX[k] = mk());
  const canLabel = () => tex('canLabel', () => cvTex(128, 64, (g, w, h) => {
    g.fillStyle = '#e8a317'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff8a1f'; g.fillRect(0, h * .3, w, h * .4);
    g.fillStyle = '#3b2414'; g.font = '900 20px sans-serif'; g.textAlign = 'center'; g.fillText('LLAMA', w * .25, h * .6); g.fillText('LAGER', w * .75, h * .6);
  }));
  const swirlTex = () => tex('swirl', () => cvTex(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(.35, 'rgba(255,170,40,.95)'); gr.addColorStop(.8, 'rgba(255,90,0,.7)'); gr.addColorStop(1, 'rgba(255,60,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h); g.lineCap = 'round';
    for (let i = 0; i < 7; i++) { g.strokeStyle = i % 2 ? 'rgba(255,255,255,.7)' : 'rgba(120,30,0,.55)'; g.lineWidth = 7; g.beginPath(); for (let a = 0; a < 9; a += .2) { const r = 8 + a * 12 + i * 2; g.lineTo(w / 2 + Math.cos(a + i * .9) * r, h / 2 + Math.sin(a + i * .9) * r); } g.stroke(); }
  }));

  function canMesh(rad, hh, crushed) {
    const g = new THREE.Group(), body = new THREE.Mesh(CYL(), [new THREE.MeshStandardMaterial({ map: canLabel(), roughness: .5, metalness: .2 }), std(SILVER, { metalness: .6, roughness: .3 }), std(SILVER, { metalness: .6, roughness: .3 })]);
    body.scale.set(rad, hh, rad); g.add(body);
    if (crushed) { g.scale.set(1.15, .7, 1.15); g.rotation.z = .2; }
    return g;
  }
  function mugMesh() {
    const g = new THREE.Group();
    g.add(part(['cyl', 0xf3b53a, .34, .5, .34, 0, 0, 0, 0, 0, 0, { transparent: true, opacity: .88, roughness: .1 }]));
    g.add(part(['cyl', 0xfff4d0, .36, .1, .36, 0, .28, 0])); g.add(part(['sph', 0xfff4d0, .2, .13, .2, .1, .36, .05]));
    const h = part(['tor', 0xe8e4da, .2, .2, .2, .38, 0, 0, 0, 0, 0, { metalness: .2 }]); h.rotation.set(0, 0, 0); g.add(h);
    return g;
  }

  /* ---------------------------------------------------------------- prop: the beer in his hand (always held; poses may hide it) */
  R.props.register('beer', () => {
    const g = new THREE.Group(), c = canMesh(.065, .095); c.position.set(0, -.69, .07); g.add(c); g.userData.can = c; return g;
  });

  /* ---------------------------------------------------------------- melee poses */
  const A = R.attackPoses;
  A.brawl1 = function (P, ph, p) {                  // wild left hook
    P.rate = .8; P.rR = 1.2; P.rS = -.2; P.legA = .4; P.legB = -.4; P.hip = -.06;
    if (ph === 'w') { P.lR = H; P.lS = lerp(.4, 1.8, p); P.twist = lerp(.1, .85, p); P.lean = -.08; }
    else if (ph === 'a') { P.lR = H; P.lS = lerp(1.8, -1.0, out(p)); P.twist = lerp(.85, -1.0, out(p)); P.lean = .22; }
    else { P.lR = lerp(H, .25, ease(p)); P.lS = lerp(-1.0, .12, ease(p)); P.twist = lerp(-1.0, 0, ease(p)); P.lean = lerp(.2, 0, p); }
  };
  A.brawl2 = function (P, ph, p) {                  // heavy right
    P.rate = .8; P.lR = 1.3; P.lS = -.2; P.legA = -.35; P.legB = .45; P.hip = -.08;
    if (ph === 'w') { P.rR = lerp(.9, 1.1, p); P.rS = .4; P.twist = lerp(-.3, -.8, p); P.lean = -.05; }
    else if (ph === 'a') { P.rR = H; P.rS = 0; P.twist = lerp(-.8, .8, out(p)); P.lean = .3; }
    else { P.rR = lerp(H, .25, ease(p)); P.rS = .12; P.twist = lerp(.8, 0, ease(p)); P.lean = lerp(.28, 0, p); }
  };
  A.brawl3 = function (P, ph, p) {                  // spinning backhand launcher: a full turn
    P.rate = .75; P.legA = .5; P.legB = -.5; P.hip = -.1; P.lR = .8; P.lS = .5;
    if (ph === 'w') { P.rR = 1.3; P.rS = lerp(.3, 1.8, p); P.twist = lerp(0, 1.2, p); P.lean = -.1; P.spin = 0; }
    else if (ph === 'a') { P.rR = H; P.rS = 1.6; P.spin = -p * TAU; P.twist = 0; P.lean = .25; }
    else { P.rR = lerp(H, .3, ease(p)); P.rS = lerp(1.6, .12, ease(p)); P.spin = -TAU; P.lean = lerp(.25, 0, p); }
  };
  A.brawl_air = function (P, ph, p) {
    P.rate = .65; P.lR = 1.3; P.rR = 1.3; P.lS = 1.1; P.rS = 1.1; P.legA = .5; P.legB = -.5; P.lean = .12;
    P.spin = ph === 'w' ? 0 : ph === 'a' ? p * TAU : TAU;
    if (ph === 'r') { P.lR = P.rR = lerp(1.3, .3, p); P.lS = P.rS = lerp(1.1, .2, p); }
  };
  A.last_call = function (P, ph, p) {                // giant beer mug overhead smash (the mug is a child of the right arm, see charFx)
    P.rate = .7; P.legA = .5; P.legB = -.35; P.hideHeld = true;
    if (ph === 'w') { P.rR = lerp(2.2, 3.0, ease(p)); P.rS = 0; P.lR = lerp(.6, 2.6, p); P.lS = .3; P.lean = lerp(-.1, -.5, p); P.hip = -.08; }
    else if (ph === 'a') { P.rR = lerp(3.0, .9, out(p)); P.rS = 0; P.lR = lerp(2.6, 1.0, p); P.lean = lerp(-.5, .65, out(p)); P.hip = -.2; }
    else { P.rR = lerp(.9, .3, ease(p)); P.lR = lerp(1.0, .3, p); P.lean = lerp(.65, 0, ease(p)); P.hip = lerp(-.2, 0, p); }
  };
  A.cold_one = function (P, ph, p, a) {              // crack it, chug it, chuckle (38 frames + 10 recovery)
    P.rate = .6; P.legA = .1; P.legB = -.1; P.hip = -.05; P.hideHeld = false;
    if (ph === 'w') {
      if (p < .2) { P.rR = lerp(.8, 1.5, p / .2); P.rS = 0; P.lR = 1.2; P.lS = -.2; P.lean = .05; }                     // crack: the other hand pulls the tab
      else { const q = ease(clamp((p - .2) / .15, 0, 1)); P.rR = lerp(1.5, 2.45, q); P.rS = lerp(0, -.45, q); P.lR = .5; P.lS = .3; P.headX = -.4 * q; P.lean = -.18 * q; P.sway = Math.sin(a.t * .5) * .03; }   // chug
    } else { P.rR = lerp(2.0, .3, ease(p)); P.rS = lerp(-.3, .12, p); P.lR = .3; P.headX = lerp(-.2, 0, p); P.lean = lerp(-.1, 0, p); P.hip = Math.abs(Math.sin(a.t * .8)) * .04; }   // chuckle bounce
  };
  A.stumble = function (P, ph, p, a) {               // lose balance, then a shoulder tackle (also his air recovery)
    P.rate = .8; P.hideHeld = false;
    if (ph === 'w') { P.lean = lerp(-.1, .7, p); P.sway = Math.sin(p * 8) * .5; P.lR = lerp(.4, 1.8, p); P.rR = lerp(2.2, 1.0, p); P.lS = P.rS = .9; P.legA = Math.sin(p * 9) * .7; P.legB = -Math.sin(p * 9) * .7; P.hip = -.1; }
    else if (ph === 'a') { P.lean = 1.2; P.lR = P.rR = 2.3; P.lS = P.rS = .15; P.legA = -.7; P.legB = -.8; P.hip = -.16; P.headX = .25; P.twist = Math.sin(a.t * .8) * .05; }
    else { P.lean = lerp(1.0, 0, ease(p)); P.lR = P.rR = lerp(2.0, .4, p); P.lS = P.rS = lerp(.15, .5, p); P.legA = P.legB = lerp(-.4, 0, p); P.hip = lerp(-.3, 0, ease(p)); P.sway = Math.sin(p * 10) * .15 * (1 - p); }
  };

  /* ---------------------------------------------------------------- cutscene animation: pocket the can, crack, chug, laugh, arms wide */
  R.animations.register('dannyverse', (t, def) => {
    const C = def.ultimate.cutscene, P = { rate: .5, hideHeld: false, legA: .2, legB: -.2 };
    if (t < C.canAt) { P.rR = lerp(.4, 1.4, t / C.canAt); P.rS = .2; P.lR = .5; P.lean = .08; }
    else if (t < C.crackAt) { const q = (t - C.canAt) / (C.crackAt - C.canAt); P.rR = lerp(1.4, 2.2, q); P.rS = 0; P.lR = 1.3; P.lS = -.2; P.lean = -.05; P.hip = -.04; P.sway = Math.sin(t * .6) * .02 * q; }
    else if (t < 118) { const q = (t - C.crackAt) / (118 - C.crackAt); P.rR = 2.45; P.rS = -.45; P.lR = .5; P.headX = -.45; P.lean = -.2; P.sway = Math.sin(t * .35) * .06 * q; P.hip = -.03; }
    else { const q = ease(clamp((t - 118) / 20, 0, 1)); P.rR = P.lR = lerp(2.0, 2.5, q); P.rS = P.lS = lerp(.4, 1.2, q); P.lean = -.15 * q; P.headX = -.3 + Math.sin(t * 1.3) * .12; P.hip = Math.abs(Math.sin(t * .9)) * .05 - .02; }
    return P;
  });

  /* ---------------------------------------------------------------- idle / taunt / sip / victory / exhausted */
  R.poseHooks.register(ID, (P, { rig, f, def, m, H: HH }) => {
    const t = m.frame, lvl = lvlOf(f), S = rig.fxState || {};
    if (isWinner(m, f)) {                                             // sits on his cooler with a beer
      P.rate = .3; P.hip = -.5; P.lean = .12; P.legA = -1.45; P.legB = -1.35; P.lR = .6; P.lS = .45;
      const sip = Math.sin(t * .05) > .2; P.rR = sip ? 2.4 : 1.0; P.rS = sip ? -.45 : .2; P.headX = sip ? -.4 : .05; P.headZ = Math.sin(t * .2) * .08; P.hideHeld = false;
      P.hip += Math.abs(Math.sin(t * .35)) * .03 * (S.laugh > 0 ? 1 : 0); return true;
    }
    if (f.tauntT > 0) {                                               // "Cheers!"
      const q = 1 - f.tauntT / (def.taunt ? def.taunt.frames : 150);
      P.rate = .45; P.rR = lerp(1.5, 2.7, ease(clamp(q * 4, 0, 1))); P.rS = lerp(.2, -.1, q); P.lR = .45; P.lS = .25; P.lean = -.1; P.headX = -.12 + Math.sin(t * .4) * .08; P.hip = Math.abs(Math.sin(t * .3)) * .04; P.legA = .15; P.legB = -.15; return true;
    }
    if (f.state === 'shield') {                                       // Liquid Courage: a quick sip, then brace
      const q = clamp(f.shieldT / 14, 0, 1);
      P.rate = .7; P.legA = .3; P.legB = -.3; P.hip = -.1; P.lean = lerp(-.18, .12, q);
      P.rR = lerp(2.5, 1.55, ease(q)); P.rS = lerp(-.45, -.2, q); P.lR = 1.6; P.lS = -.3; P.headX = lerp(-.35, .1, q); return true;
    }
    if (f.state === 'neutral' && f.ground && Math.hypot(f.vx, f.vz) < .012 && !(f.respawnT > 0) && f.rangedT <= 0 && f.splashT <= 0) {
      if (f.dmg >= 110) {                                             // laughs while exhausted (hands on knees)
        P.rate = .3; P.lean = .42; P.hip = -.16 + Math.abs(Math.sin(t * .5)) * .05; P.lR = P.rR = .85; P.lS = P.rS = -.15; P.headX = -.3; P.legA = .12; P.legB = -.12; return true;
      }
      const c = f.idleT % 780;
      if (c > 240 && c < 400) {                                       // takes a swig
        const q = (c - 240) / 160, up = q < .2 ? ease(q / .2) : q > .8 ? 1 - ease((q - .8) / .2) : 1;
        P.rate = .4; P.rR = lerp(.3, 2.4, up); P.rS = lerp(.12, -.45, up); P.headX = -.35 * up; P.lean = -.12 * up; P.sway = Math.sin(t * .045) * .01 + lvl * Math.sin(t * .11) * .015; return true;
      }
      if (c > 480 && c < 640) {                                       // strokes the beard (left hand), then chuckles
        const q = (c - 480) / 160, up = q < .2 ? ease(q / .2) : q > .85 ? 1 - ease((q - .85) / .15) : 1;
        P.rate = .4; P.lR = lerp(.3, 2.15, up); P.lS = lerp(.12, -.55, up); P.headX = .08 * up; P.hip = (q > .5 && q < .85 ? Math.abs(Math.sin(t * .6)) * .03 : 0); return true;
      }
    }
    return false;
  });

  /* locomotion: relaxed walk, determined sprint, jump / double jump; at higher Buzz it gets sillier (arms, sway) — cosmetic only */
  R.posePost.register(ID, (P, { f, m }) => {
    const t = m.frame, lvl = lvlOf(f), sp = Math.hypot(f.vx, f.vz);
    if (f.ground && sp > .012) {
      if (f.sprinting) { P.lean += .12; P.hip -= .03; P.headX = -.1; P.rR += .22; P.lR += .22; }
      else { P.sway += Math.sin(t * .13) * .05; P.hip += .01; }
      if (lvl >= 2) P.sway += Math.sin(t * .09) * .05 * (lvl - 1);                                                // sways (still fully responsive)
      if (lvl >= 3 && f.sprinting) { P.lS = P.rS = .5 + Math.sin(t * .4) * .5; P.lR = P.rR = 1.4 + Math.sin(t * .35) * .45; }   // ridiculous arms
    } else if (!f.ground && f.vy > .02) { P.lR = P.rR = 2.6; P.legA = .8; P.legB = .6; P.lean = -.1; }               // strong leap
    if (!f.ground && f.djT > 0) P.twist = Math.sin((1 - f.djT / 18) * PI) * .9;                                     // awkward but effective midair twist
  });

  /* ---------------------------------------------------------------- entity visuals */
  R.visuals.register('beer_can', e => {
    const v = e.visual, root = new THREE.Group(), body = canMesh(.17, .27, v.crushed); root.add(body);
    root.userData.update = (en, c) => { body.rotation.x += .33; body.rotation.z += .21; if (c.frame % 3 === 0) c.fx.puff(en.x, en.y, en.z, FOAM, .09, .25, 0); };
    return root;
  });

  /* the swirling orange portal: oval disc, counter-rotating rings, jittering lightning around the rim */
  R.visuals.register('portal', e => {
    const rad = e.visual.radius, root = new THREE.Group(), disc = new THREE.Group(); root.add(disc);
    const face = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ map: swirlTex(), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    disc.add(face);
    const rings = [1.0, .8, .6].map((s, i) => { const r = new THREE.Mesh(TOR(), add(i % 2 ? 0xfff0b0 : ORG, .75)); r.scale.set(s, s, 1); r.position.z = .02 * i; disc.add(r); return r; });
    const halo = new THREE.Mesh(SPH(), add(ORG, .16)); halo.scale.set(1.25, 1.25, .35); disc.add(halo);
    const bolts = []; for (let i = 0; i < 5; i++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9 * 3), 3)); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: i % 2 ? 0xffffff : 0xffc040, transparent: true, opacity: .9 })); l.frustumCulled = false; root.add(l); bolts.push(l); }
    root.userData.update = (en, c) => {
      const v = en.visual, k = clamp(v.k, 0, 1), s = ease(k) * (v.phase === 'collapse' ? 1 : 1 + Math.sin(c.frame * .2) * .02);
      root.rotation.y = en.yaw; disc.position.y = rad * .95 * s; disc.scale.set(rad * .72 * s + .001, rad * s + .001, 1);
      face.rotation.z = c.frame * (v.phase === 'collapse' ? -.25 : .05); rings.forEach((r, i) => { r.rotation.z = c.frame * (i % 2 ? -.06 : .08) * (v.phase === 'collapse' ? 3 : 1); });
      halo.material.opacity = .12 + .06 * Math.sin(c.frame * .3);
      bolts.forEach((l, bi) => {
        const pos = l.geometry.attributes.position, a0 = Math.random() * TAU, R0 = rad * .72 * s, R1 = R0 * (1.5 + Math.random() * .8), cy = rad * .95 * s;
        for (let i = 0; i < 9; i++) { const q = i / 8, a = a0 + (Math.random() - .5) * .3, r = lerp(R0, R1, q) * (1 + (Math.random() - .5) * .08); pos.setXYZ(i, Math.cos(a) * r * .72 * (i ? 1 : 1), cy + Math.sin(a) * r * 1.0, (Math.random() - .5) * .3); }
        pos.needsUpdate = true; l.visible = k > .15 && (c.frame + bi) % 3 !== 0; l.material.opacity = v.phase === 'collapse' ? .5 : .9;
      });
      if (k > .3 && c.frame % 4 === 0) c.fx.burst(en.x + Math.sin(en.yaw) * .2, en.y + rad * .95 * s, en.z + Math.cos(en.yaw) * .2, 2, { color: [ORG, AMB, 0xffffff], speed: 3, size: .12, life: .6, grav: -1 });
    };
    root.userData.dispose = () => bolts.forEach(l => l.geometry.dispose());
    return root;
  });

  /* thrown stuff of the summoned variants */
  R.visuals.register('variant_shot', e => {
    const v = e.visual, root = new THREE.Group(), s = v.size || .6;
    const SH = {
      pan: [['cyl', 0x2a2a30, .32, .04, .32], ['cyl', 0x55555e, .05, .04, .26, .0, 0, .38, H, 0, 0]], case: [['box', 0x5a3a1e, .34, .24, .12], ['box', 0xd8b020, .08, .04, .13, 0, .1, 0]],
      magic: [['glow', 0xc040ff, .4, .4, .4], ['glow', 0x40e0ff, .26, .26, .26]], ball: [['sph', 0x1c1c22, .3, .3, .3, 0, 0, 0, 0, 0, 0, { metalness: .5, roughness: .35 }]],
      wave: [['glow', 0xff6ab0, 1.2, .2, .3], ['glow', 0xffe14a, .8, .12, .3]], energy: [['glow', 0x40f0ff, .45, .12, .12], ['glow', 0xffffff, .22, .07, .07]],
      pkg: [['box', 0xc79a5a, .24, .2, .24], ['box', 0xffffff, .06, .2, .25]], veg: [['sph', 0xe0702a, .2, .3, .2], ['sph', 0x3fa04a, .12, .1, .12, 0, .3, 0]], conc: [['sph', 0x6b7360, .3, .3, .3], ['glow', 0xffd060, .45, .45, .45]]
    }[v.shot] || [['sph', ORG, .3, .3, .3]];
    parts(SH, root);
    root.userData.update = (en, c) => {
      root.rotation.y = en.yaw; if (v.spin) { root.rotation.x += v.spin * .6; root.rotation.z += v.spin * .3; }
      if (v.shot === 'wave') root.scale.set(1, 1, 1 + Math.sin(c.frame * .5) * .15);
      if ((v.shot === 'magic' || v.shot === 'energy' || v.shot === 'wave') && c.frame % 3 === 0) c.fx.puff(en.x, en.y, en.z, v.shot === 'magic' ? 0xc040ff : v.shot === 'energy' ? 0x40f0ff : 0xff6ab0, .16, .3, 0);
    };
    return root;
  });

  /* ---- the 20 professions: shirt / trousers colour, hat, held item, and an optional body overlay ----
     tool parts point along +z from the right hand; hat parts sit on the head (local y ~ .3 is the crown) */
  const HAT = {
    helmet: c => [['sph', c, .26, .2, .27, 0, .22, 0]], hard: c => [['sph', c, .25, .17, .26, 0, .23, 0], ['cyl', c, .31, .02, .31, 0, .17, .02]], cap: c => [['cyl', c, .22, .06, .22, 0, .3, 0], ['box', c, .2, .02, .14, 0, .27, .2]],
    chef: c => [['cyl', c, .2, .22, .2, 0, .42, 0], ['sph', c, .26, .13, .26, 0, .6, 0]], cowboy: c => [['cyl', c, .46, .02, .46, 0, .27, 0], ['cyl', c, .2, .15, .2, 0, .36, 0]], cone: c => [['cone', c, .3, .55, .3, 0, .52, 0], ['cyl', c, .38, .02, .38, 0, .27, 0]],
    bicorne: c => [['box', c, .5, .1, .26, 0, .33, 0], ['box', 0xf0e6c8, .1, .03, .27, 0, .39, 0]], bubble: c => [['glow', 0xbfe8ff, .36, .36, .36, 0, .12, 0]], band: c => [['cyl', c, .22, .035, .22, 0, .26, 0]],
    top: c => [['cyl', c, .2, .24, .2, 0, .45, 0], ['cyl', c, .3, .02, .3, 0, .26, 0]], visor: c => [['box', c, .36, .08, .1, 0, .2, .2], ['glow', 0x40f0ff, .3, .05, .05, 0, .2, .26]], none: () => []
  };
  const OUT = {
    firefighter: { shirt: 0x2a2a2f, pants: 0x2a2a2f, hat: HAT.helmet(0xc8201a), tool: [['cyl', 0xc8201a, .05, .05, .6, 0, 0, .3, H, 0, 0], ['cyl', 0xc9d0da, .08, .08, .1, 0, 0, .62, H, 0, 0]], over: [['box', 0xffd23a, .5, .05, .34, 0, .45, 0]] },
    construction: { shirt: 0xf2c230, pants: 0x2a3550, hat: HAT.hard(0xffd23a), tool: [['cyl', 0x6b4a2a, .035, .035, .75, 0, 0, .3, H, 0, 0], ['box', 0x777b84, .2, .2, .32, 0, 0, .75]], over: [['box', 0xff6a1a, .5, .06, .34, 0, .35, 0]] },
    chef: { shirt: 0xf4f4f0, pants: 0x2a2a30, hat: HAT.chef(0xffffff), tool: [['cyl', 0x2a2a30, .22, .03, .22, 0, 0, .5], ['cyl', 0x55555e, .03, .03, .26, 0, 0, .2, H, 0, 0]], over: [['box', 0xffffff, .5, .55, .05, 0, -.1, .28]] },
    doctor: { shirt: 0xf4f4f0, pants: 0x2a6070, hat: HAT.band(0xdfe8ee), tool: [['box', 0x2a2a30, .22, .17, .32, 0, -.06, .4], ['box', 0xff3030, .12, .02, .03, 0, .03, .56]], over: [['box', 0xffffff, .54, .85, .05, 0, -.2, .28]] },
    cowboy: { shirt: 0xb8483a, pants: 0x3a5a8c, hat: HAT.cowboy(0x7a4a22), tool: [['tor', 0xc8a060, .26, .26, .26, 0, 0, .45], ['cyl', 0xc8a060, .03, .03, .3, 0, 0, .15, H, 0, 0]], over: [['sph', 0xd02a2a, .17, .1, .12, 0, .5, .1]] },
    astronaut: { shirt: 0xe8e8ee, pants: 0xe8e8ee, hat: HAT.bubble(), tool: [['cyl', 0x9aa0aa, .1, .1, .18, 0, 0, .2, H, 0, 0]], over: [['box', 0xb8bec8, .42, .55, .24, 0, -.25, -.34], ['glow', 0xff8a1f, .1, .1, .12, 0, -.5, -.48]] },
    knight: { shirt: 0x9aa0aa, pants: 0x70747c, hat: HAT.helmet(0xb8bec8), tool: [['box', 0xdfe6f0, .05, .06, .85, 0, 0, .55], ['box', 0x8a6a2a, .22, .04, .05, 0, 0, .12]], over: [['box', 0x9aa0aa, .26, .35, .06, .5, -.05, .08, 0, .2, 0]] },
    businessman: { shirt: 0x24304a, pants: 0x24304a, hat: HAT.none(), tool: [['box', 0x5a3a1e, .3, .22, .1, 0, -.05, .35]], over: [['box', 0xd02a2a, .06, .5, .04, 0, .2, .3]] },
    wrestler: { shirt: 0xd0201a, pants: 0x1a1a22, hat: HAT.none(), tool: [['sph', 0xffd23a, .2, .12, .1, 0, 0, .3]], over: [['box', 0xffd23a, .52, .06, .34, 0, .5, 0]] },
    wizard: { shirt: 0x4a2a8a, pants: 0x4a2a8a, hat: HAT.cone(0x4a2a8a), tool: [['cyl', 0x6b4a2a, .03, .03, .8, 0, 0, .4, H, 0, 0], ['glow', 0x40e0ff, .12, .12, .12, 0, 0, .85]], over: [['box', 0x5a3aa0, .56, .35, .36, 0, -.35, 0]] },
    mechanic: { shirt: 0x3a5aa8, pants: 0x3a5aa8, hat: HAT.cap(0x3a5aa8), tool: [['cyl', 0x9aa0aa, .03, .03, .62, 0, 0, .35, H, 0, 0], ['cyl', 0x9aa0aa, .1, .03, .1, 0, 0, .72, H, 0, 0]], over: [['box', 0x2a2a30, .22, .12, .05, 0, .6, .28]] },
    caveman: { shirt: 0x9a6a3a, pants: 0x9a6a3a, hat: HAT.none(), tool: [['cyl', 0x7a5a30, .05, .05, .7, 0, 0, .35, H, 0, 0], ['sph', 0x7a5a30, .16, .16, .22, 0, 0, .78]], over: [['box', 0xd8c090, .5, .08, .34, 0, .55, 0]] },
    pirate: { shirt: 0x8a2a2a, pants: 0x2a2a30, hat: HAT.bicorne(0x1c1c22), tool: [['box', 0xdfe6f0, .035, .07, .6, 0, 0, .45], ['box', 0xd8b020, .12, .02, .08, 0, 0, .12]], over: [['box', 0xf0e6c8, .5, .08, .34, 0, .3, 0]] },
    rockstar: { shirt: 0x1c1c22, pants: 0x1c1c22, hat: HAT.band(0xff3a8a), tool: [['box', 0xd02a2a, .3, .08, .4, 0, -.1, .35], ['box', 0x6b4a2a, .05, .05, .55, 0, -.04, .8]], over: [['box', 0xff3a8a, .52, .05, .34, 0, .6, 0]] },
    cyberpunk: { shirt: 0x1a1a2a, pants: 0x1a1a2a, hat: HAT.visor(0x1a1a2a), tool: [['glow', 0x40f0ff, .04, .04, .35, 0, 0, .3], ['box', 0x2a2a38, .12, .12, .3, 0, 0, .2]], over: [['glow', 0xff3ab0, .4, .02, .02, 0, .6, .31], ['glow', 0x40f0ff, .02, .4, .02, .2, .2, .31]] },
    lifeguard: { shirt: 0xff3a3a, pants: 0xff3a3a, hat: HAT.cap(0xffffff), tool: [['tor', 0xff3a3a, .32, .32, .32, 0, 0, .35, 0, H, 0], ['tor', 0xffffff, .32, .32, .1, 0, 0, .35, 0, H, 0]], over: [['box', 0xffffff, .5, .08, .34, 0, .75, 0]] },
    mailman: { shirt: 0x3a5a9a, pants: 0x2a3550, hat: HAT.cap(0x2a3550), tool: [['box', 0xc79a5a, .18, .16, .2, 0, -.05, .3]], over: [['box', 0x6b4a2a, .38, .3, .12, .3, -.2, -.3]] },
    farmer: { shirt: 0x3a6aa8, pants: 0x3a6aa8, hat: HAT.cowboy(0xe0c070), tool: [['cyl', 0x7a5a30, .03, .03, .85, 0, 0, .45, H, 0, 0], ['box', 0x9aa0aa, .22, .03, .03, 0, 0, .9], ['box', 0x9aa0aa, .02, .02, .16, .1, 0, .98], ['box', 0x9aa0aa, .02, .02, .16, -.1, 0, .98]], over: [['box', 0xc83a2a, .5, .08, .34, 0, .7, 0]] },
    janitor: { shirt: 0x6a8a9a, pants: 0x4a5a64, hat: HAT.cap(0x4a5a64), tool: [['cyl', 0x7a5a30, .03, .03, .85, 0, 0, .4, H, 0, 0], ['box', 0xe8e4da, .3, .06, .12, 0, -.02, .85]], over: [['box', 0xffd23a, .2, .16, .05, .15, -.1, .28]] },
    military: { shirt: 0x5a6a3a, pants: 0x4a5a30, hat: HAT.helmet(0x4a5a30), tool: [['box', 0x2a2a30, .06, .08, .55, 0, 0, .4], ['box', 0x2a2a30, .04, .12, .06, 0, -.07, .3]], over: [['box', 0x3a4a28, .46, .1, .34, 0, .3, 0]] }
  };

  /* a variant = the SAME humanoid rig as Orange (beard, face, proportions) in profession clothes. Geometry/materials are shared, so a crowd of 12 stays cheap. */
  function buildVariant(e) {
    const pooled = (POOL[e.visual.kind] || []).pop();
    if (pooled) { pooled.userData.reset(e); return pooled; }
    const def = LR.characters.get(ID), kind = e.visual.kind, O = OUT[kind] || OUT.firefighter;
    const rig = LR.render.buildRig(def);
    rig.group.remove(rig.marker); rig.group.remove(rig.arrow); rig.shield.visible = false; rig.aura.visible = false; rig.stars.visible = false;
    rig.mats.bm.color.setHex(O.shirt); rig.mats.dark.color.setHex(O.pants);
    O.hat.forEach(p => { const m = part(p); m.position.y += .1; rig.headG.add(m); });
    O.over.forEach(p => { const m = part(p); m.position.y -= .55; rig.upper.add(m); });
    if (rig.held) rig.held.visible = false;
    const tool = new THREE.Group(); parts(O.tool, tool); tool.position.set(0, -.69, 0); tool.rotation.x = .5; rig.armR.add(tool);
    const root = new THREE.Group(); root.add(rig.group);
    const halo = new THREE.Mesh(SPH(), add(ORG, .0)); halo.scale.set(1.1, 1.5, 1.1); halo.position.y = 1; root.add(halo);
    const tele = new THREE.Mesh(BOX(), add(0xff3a1a, .0)); tele.position.y = .06; rig.group.add(tele);
    const D = LR.characters.get(ID).ultimate.variants.list.find(x => x.id === kind), A = D.atk;
    const reach = A.b === 'charge' ? A.speed * A.dur : A.b === 'slide' ? A.speed * A.dur : A.b === 'melee' ? A.reach : A.b === 'cone' ? A.reach : A.b === 'pull' ? A.range * .8 : 6;
    let ph = 0, last = { x: e.x, z: e.z };
    root.userData.update = (en, c) => {
      const v = en.visual, st = v.st, run = st === 'seek' || st === 'enter' || st === 'leave' || st === 'rec';
      const mv = Math.hypot(en.x - last.x, en.z - last.z); last.x = en.x; last.z = en.z; ph += mv * 5.5;
      const s = Math.sin(ph), moving = mv > .01;
      const popIn = st === 'enter' ? ease(clamp(v.t / 18, 0, 1)) : 1, popOut = st === 'leave' ? 1 - ease(clamp(v.t / 40, 0, 1)) : 1, sc = Math.max(.001, popIn * popOut);
      root.scale.setScalar(sc); rig.group.rotation.y = en.yaw;
      let lR = .3, rR = .3, lS = .1, rS = .1, lean = 0, hip = 0, tw = 0, legA = 0, legB = 0, spin = 0;
      if (run && moving) { legA = s * .8; legB = -s * .8; lR = .3 + s * .7; rR = .3 - s * .7; lean = .14; hip = -Math.abs(s) * .04; }
      if (st === 'wind') { const q = clamp(v.wind, 0, 1); rR = lerp(.8, 2.6, q); lR = lerp(.5, 1.6, q); lean = lerp(0, -.3, q); hip = -.08 * q; tele.material.opacity = .22 + .2 * Math.sin(c.frame * .8); }
      else tele.material.opacity = 0;
      if (st === 'act') { const q = clamp(v.act / 14, 0, 1); rR = lerp(2.6, .9, out(q)); lR = 1.2; lean = .4 * out(q); legA = .6; legB = -.5; if (A.b === 'charge' || A.b === 'slide') { lean = .6; hip = -.12; } }
      if (st === 'rec') { lean = .05; }
      if (kind === 'astronaut' && st !== 'enter') { rig.group.position.y = .6 + Math.sin(c.frame * .13 + en.id) * .35; legA = Math.sin(c.frame * .2) * .3; }
      else rig.group.position.y = 0;
      const jig = (c.m && VCH[en.owner + ':' + v.n] && c.frame - VCH[en.owner + ':' + v.n] < 24) ? Math.abs(Math.sin(c.frame * .6)) * .06 : 0;      // the independent chuckle
      rig.upper.position.y = .55 + hip + jig; rig.upper.rotation.set(lean, tw, 0);
      rig.armL.rotation.set(H - lR, lS, 0); rig.armR.rotation.set(-rR, 0, -rS); rig.legL.rotation.x = -legA; rig.legR.rotation.x = -legB;
      rig.headG.rotation.set(jig * -3, 0, 0);
      tele.scale.set(.5, .02, reach); tele.position.set(0, .06, reach / 2);
      tele.visible = st === 'wind';
      halo.material.opacity = st === 'enter' ? .45 * (1 - clamp(v.t / 26, 0, 1)) : st === 'leave' ? .5 * clamp(v.t / 40, 0, 1) : st === 'wind' ? .12 : 0;
      if (st === 'enter' && v.t === 1) c.fx.burst(en.x, en.y + 1, en.z, 14, { color: [ORG, AMB, 0xffffff], speed: 4, size: .13, life: .5, grav: 0 });
    };
    root.userData.reset = en => { last.x = en.x; last.z = en.z; ph = 0; root.scale.setScalar(.001); };
    root.userData.dispose = () => { (POOL[kind] = POOL[kind] || []).push(root); };            // pooled: a new ultimate reuses these rigs instead of rebuilding them
    return root;
  }
  const POOL = {};
  const VCH = {};                                                             // "ownerId:variantNo" -> frame of its last chuckle
  R.visuals.register('variant', e => buildVariant(e));
  R.onEvent('variant_chuckle', (ev, c) => { VCH[ev.owner + ':' + ev.v] = c.m.frame; });

  /* ---------------------------------------------------------------- per-fighter extras */
  const LIGHTN = 6;
  R.charFx.register(ID, {
    init({ rig, def, scene }) {
      const S = { laugh: 0, wasGround: true, wob: 0, def: { t: -1 }, last: { x: 0, y: 0, z: 0, ang: 0 }, cooler: null, bolts: [], glitch: [], seat: null, crowd: [] };
      const headG = rig.headG, cheek = (sx) => { const m = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: 0xff6a4a, transparent: true, opacity: 0, depthWrite: false })); m.scale.set(.055, .04, .02); m.position.set(sx * .12, 1.585 - 1.5, .215); headG.add(m); return m; };
      S.cheeks = [cheek(-1), cheek(1)];
      S.mouth = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: 0x2a0a0a })); S.mouth.scale.set(.06, .03, .03); S.mouth.position.set(0, 1.55 - 1.5, .222); S.mouth.visible = false; headG.add(S.mouth);
      S.mug = mugMesh(); S.mug.position.set(0, -.74, .12); S.mug.rotation.x = H; S.mug.visible = false; rig.armR.add(S.mug);
      S.glow = new THREE.Mesh(SPH(), add(ORG, 0)); S.glow.scale.setScalar(.2); S.glow.position.set(0, -.69, .07); rig.armR.add(S.glow);
      S.cooler = new THREE.Group(); parts([['box', 0xd02a2a, .5, .32, .34], ['box', 0xf4f4f0, .52, .06, .36, 0, .19, 0], ['box', 0xf4f4f0, .12, .04, .38, 0, .22, 0]], S.cooler); S.cooler.visible = false; scene.add(S.cooler);
      S.aura = new THREE.Mesh(SPH(), add(ORG, 0)); S.aura.scale.set(.9, 1.4, .9); S.aura.position.y = 1; rig.group.add(S.aura);
      S.cutCan = canMesh(.2, .3); S.cutCan.visible = false; scene.add(S.cutCan);
      S.cutGlow = new THREE.Mesh(SPH(), add(ORG, .5)); S.cutGlow.visible = false; scene.add(S.cutGlow);
      for (let i = 0; i < LIGHTN; i++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(7 * 3), 3)); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: i % 2 ? 0xffffff : 0xffa030, transparent: true, opacity: .9 })); l.visible = false; l.frustumCulled = false; scene.add(l); S.bolts.push(l); }
      for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(BOX(), add(i % 2 ? 0xffffff : ORG, .7)); b.visible = false; rig.armR.add(b); S.glitch.push(b); }
      S.cans = []; for (let i = 0; i < 4; i++) { const c = canMesh(.07, .11); c.visible = false; scene.add(c); S.cans.push({ m: c, vx: 0, vz: 0, vy: 0 }); }
      return S;
    },
    dispose({ rig, scene }) {
      const S = rig.fxState; if (!S) return;
      [S.cooler, S.cutCan, S.cutGlow].forEach(o => scene.remove(o)); S.bolts.forEach(l => { scene.remove(l); l.geometry.dispose(); }); S.cans.forEach(c => scene.remove(c.m));
    },
    frame(ctx) {
      const { rig, state: S, def, f, m, fx, scene, dt, x, y, z, ang, scl, cut, alive, evs } = ctx, t = m.frame, mine = !!cut && cut.owner === f.id, cfg = def.ultimate.cutscene;
      const lvl = lvlOf(f), buzz = buzzOf(f);
      for (const ev of evs) {
        if (ev.type === 'chuckle' && ev.id === f.id) S.laugh = ev.lvl >= 3 ? 70 : 38;
        else if (ev.type === 'spawn' && ev.id === f.id) { S.def = { t: -1 }; S.cool = 80; }
        else if (ev.type === 'respawn' && ev.id === f.id) { S.def = { t: -1 }; S.cool = 80; }
        else if (ev.type === 'eliminated' && ev.id === f.id) S.def = { t: 0 };
        else if (ev.type === 'ko' && ev.id === f.id && f.stocks > 0) { S.def = { t: -1 }; }
      }
      if (alive && f.y > -2.5) { S.last.x = x; S.last.y = y; S.last.z = z; S.last.ang = ang; }
      rig.shield.visible = false;                                                               // Liquid Courage is a sip + brace, not a bubble
      if (S.laugh > 0) S.laugh--;
      const L = S.laugh > 0;

      /* ---- face: flushed cheeks with Buzz, a laughing mouth, a laughing head-bob (cosmetic) ---- */
      S.cheeks.forEach(c => { c.material.opacity = clamp(buzz / 120, 0, .75); });
      S.mouth.visible = L || (f.state === 'attack' && f.act && f.act.move.id === 'cold_one' && f.act.t > 30);
      if (L) { const q = Math.abs(Math.sin(t * (lvl >= 3 ? .8 : .55))); rig.upper.position.y += q * (lvl >= 3 ? .06 : .035); rig.headG.rotation.x -= q * .18; S.mouth.scale.y = .02 + q * .05; if (lvl >= 3) rig.group.rotation.z += Math.sin(t * .7) * .06; }

      /* ---- nearly loses his balance on landing (cosmetic wobble) ---- */
      if (alive && f.ground && !S.wasGround && lvl >= 1 && (t * 7 + f.id) % 5 < lvl) S.wob = 1;
      S.wasGround = f.ground; if (S.wob > 0) { S.wob = Math.max(0, S.wob - dt * 2.4); rig.upper.rotation.z += Math.sin((1 - S.wob) * 14) * .22 * S.wob; }

      /* ---- Buzz sparkles and aura ---- */
      S.aura.visible = lvl >= 2 && alive; if (S.aura.visible) { S.aura.material.opacity = (lvl >= 3 ? .16 : .08) + Math.sin(t * .2) * .03; S.aura.scale.set(.9 + .05 * Math.sin(t * .13), 1.4, .9); }
      if (alive && lvl >= 1 && t % (lvl >= 3 ? 3 : lvl >= 2 ? 6 : 11) === 0) fx.burst(x, y + 1 + Math.random() * .8, z, 1, { color: lvl >= 3 ? [ORG, 0xffffff, 0xff4a1a] : [AMB, FOAM], speed: .8, up: 1.3, size: .07 + lvl * .02, life: .8, grav: -1.2, spread: .3 });

      /* ---- held can / giant mug ---- */
      const mv = f.state === 'attack' && f.act && f.act.move;
      S.mug.visible = !!mv && mv.id === 'last_call';
      if (rig.held && rig.held.userData.can) rig.held.userData.can.visible = !(S.mug.visible);

      /* ---- ultimate ready: orange dimensional glitches around the can ---- */
      const rdy = alive && f.ultReady && !f.ultActive;
      S.glow.material.opacity = rdy ? .35 + .2 * Math.sin(t * .3) : 0;
      S.glitch.forEach((b, i) => { b.visible = rdy && (t + i * 3) % 7 < 4; if (b.visible) { b.position.set((Math.random() - .5) * .5, -.69 + (Math.random() - .5) * .5, (Math.random() - .5) * .5 + .07); b.scale.set(.02 + Math.random() * .12, .02 + Math.random() * .03, .02 + Math.random() * .05); } });

      /* ---- spawn: walks in carrying a cooler; victory: sits on it ---- */
      const win = isWinner(m, f);
      if ((S.cool > 0 && alive) || win) {
        if (S.cool > 0) S.cool--;
        S.cooler.visible = true;
        if (win) { S.cooler.position.set(x, y + .16, z); S.cooler.rotation.y = ang; }
        else { S.cooler.position.set(x + Math.cos(ang) * .55, y + .3 + Math.abs(Math.sin(t * .2)) * .03, z - Math.sin(ang) * .55); S.cooler.rotation.y = ang; rig.armL.rotation.x = H - .15; }
        if (S.cool === 0 && !win) S.cooler.visible = false;
      } else S.cooler.visible = false;
      /* variants celebrate behind him */
      if (win && S.crowd.length === 0) for (let i = 0; i < 4; i++) {
        const fake = { x: 0, y: 0, z: 0, visual: { kind: Object.keys(OUT)[(i * 5 + 2) % 20], st: 'seek', t: 0, n: 90 + i, wind: 0, act: 0 }, owner: f.id, id: 9000 + i };
        const mesh = buildVariant(fake); scene.add(mesh); S.crowd.push({ mesh, fake });
      }
      S.crowd.forEach((c, i) => {
        c.mesh.visible = win;
        if (win) { const a = ang + Math.PI + (i - 1.5) * .55; c.fake.x = x + Math.sin(a) * 2.2; c.fake.z = z + Math.cos(a) * 2.2; c.fake.y = y; c.fake.yaw = ang; c.mesh.position.set(c.fake.x, y + Math.abs(Math.sin(t * .2 + i)) * .1, c.fake.z); c.mesh.userData.update(c.fake, { fx, frame: t, m }); c.fake.visual.st = 'rec'; }
      });
      if (!win && S.crowd.length) { S.crowd.forEach(c => scene.remove(c.mesh)); S.crowd = []; }

      /* ---- ultimate cutscene: a glowing orange can, lightning, reality tearing ---- */
      S.cutCan.visible = S.cutGlow.visible = false; S.bolts.forEach(l => { l.visible = false; });
      if (mine) {
        const ct = cut.t;
        if (ct >= cfg.canAt && ct < 125) {
          const q = ease(clamp((ct - cfg.canAt) / 30, 0, 1)), hx = x + Math.sin(ang) * .5, hz = z + Math.cos(ang) * .5, up = ct >= cfg.crackAt ? 1 : 0;
          S.cutCan.visible = true; S.cutCan.scale.setScalar(q * 2.0 * scl); S.cutCan.position.set(hx, y + lerp(1.0, 1.9 + up * .2, q), hz); S.cutCan.rotation.y = ct * .08;
          S.cutGlow.visible = true; S.cutGlow.scale.setScalar((.5 + .15 * Math.sin(ct * .5)) * q * 1.6); S.cutGlow.position.copy(S.cutCan.position); S.cutGlow.material.opacity = .35 + (ct >= cfg.crackAt ? .3 : 0);
        }
        if (ct === cfg.crackAt) { fx.ring('sphere', x, y + 1.6, z, 0xfff0b0, .4, 4.5, .35, .8); fx.burst(x, y + 1.7, z, 36, { color: [ORG, FOAM, 0xffffff], speed: 7, size: .14, life: .8, grav: 2, up: 2 }); }
        if (ct >= cfg.crackAt) {
          const n = Math.min(LIGHTN, 2 + Math.floor((ct - cfg.crackAt) / 8));
          for (let i = 0; i < n; i++) { const l = S.bolts[i], pos = l.geometry.attributes.position, a = Math.random() * TAU; let px = x + Math.cos(a) * .6, py = y + 1.6, pz = z + Math.sin(a) * .6; const dx = Math.cos(a), dz = Math.sin(a);
            for (let k = 0; k < 7; k++) { pos.setXYZ(k, px, py, pz); px += dx * (.6 + Math.random() * .6) + (Math.random() - .5) * .6; pz += dz * (.6 + Math.random() * .6) + (Math.random() - .5) * .6; py += (Math.random() - .3) * .7; }
            pos.needsUpdate = true; l.visible = (t + i) % 2 === 0; }
          if (ct % 8 === 0) fx.ring('ground', x, y + .06, z, ct % 16 === 0 ? ORG : 0xffffff, 1, 12, .4, .4);
        }
        rig.mats.bm.emissive.setHex(ct >= cfg.crackAt ? ORG : 0); rig.mats.bm.emissiveIntensity = ct >= cfg.crackAt ? .35 + .2 * Math.sin(ct) : 1;
      }

      /* ---- defeat: falls over backwards, empty cans scatter ---- */
      S.cans.forEach(c => { c.m.visible = false; });
      if (!alive && S.def.t >= 0) {
        const d = S.def; d.t++;
        if (d.t > 220) S.def = { t: -1 };
        else {
          const A_ = m.arena, r = Math.hypot(S.last.x, S.last.z), lim = A_.radius - 1.6, sc = r > lim ? lim / r : 1, gx = S.last.x * sc, gz = S.last.z * sc, q = ease(clamp(d.t / 30, 0, 1));
          rig.group.visible = true; rig.group.rotation.set(-q * H * .98, S.last.ang, 0); rig.group.position.set(gx, .12 * q, gz); rig.group.scale.setScalar(scl);
          rig.armL.rotation.set(H - 2.1 * q, 1.2 * q, 0); rig.armR.rotation.set(-2.3 * q, 0, -1.2 * q); rig.legL.rotation.x = -.4 * q; rig.legR.rotation.x = .3 * q; rig.upper.rotation.set(0, 0, 0); rig.upper.position.y = .55;
          S.cans.forEach((c, i) => {
            if (d.t < 12) return; const tt = d.t - 12, a = S.last.ang + (i - 1.5) * .7, dist = (.4 + i * .18) * (1 - Math.pow(.95, tt)) / .05;
            c.m.visible = true; c.m.position.set(gx + Math.sin(a) * (.6 + dist), .12, gz + Math.cos(a) * (.6 + dist)); c.m.rotation.set(H, tt * .15 * (i % 2 ? 1 : -1), 0);
          });
          if (d.t === 28) fx.burst(gx, .3, gz, 10, { color: [FOAM, AMB], speed: 3, size: .1, life: .5, grav: 4 });
        }
      }
    }
  });

  /* ---------------------------------------------------------------- hit effect recipes */
  const HF = R.hitFx;
  HF.brawl = { n: 8, c: [ORG, 0xffffff, AMB], size: .09, ring: 1.1, rc: ORG };
  HF.brawl3 = { n: 16, c: [ORG, 0xffffff, AMB, FOAM], size: .12, ring: 2.2, rc: AMB };
  HF.mug = { n: 24, c: [BEER, FOAM, 0xffffff, 0xf3d070], size: .14, ring: 2.8, rc: BEER };
  HF.shoulder = { n: 14, c: [0xffffff, ORG, 0xcfd3e6], size: .11, ring: 1.8, rc: AMB };
  HF.beer_can = { n: 9, c: [FOAM, BEER, 0xffffff], size: .09, ring: 1.2, rc: FOAM };
  Object.keys(OUT).forEach(k => { HF['v_' + k] = { n: 6, c: [ORG, 0xffffff, AMB], size: .08, ring: 1.0, rc: ORG }; });

  R.onEvent('hit', (ev, c) => { if (ev.fx === 'mug') { c.fx.burst(ev.x, ev.y, ev.z, 26, { color: [0xf3d070, FOAM, 0xffffff], speed: 8, size: .08, life: .8, grav: 8, up: 2 }); c.fx.ring('ground', ev.x, Math.max(.06, ev.y - 1), ev.z, BEER, .5, 3.4, .35, .5); } });   // the mug shatters into cartoon shards + foam
  R.onEvent('foam_burst', (ev, c) => { c.fx.burst(ev.x, ev.y + .1, ev.z, 14, { color: [FOAM, 0xffffff, BEER], speed: 3, size: .12, life: .55, grav: 3, up: 1 }); c.fx.ring('ground', ev.x, Math.max(.06, ev.y - .2), ev.z, FOAM, .3, 1.3, .3, .4); });
  R.onEvent('can_bounce', (ev, c) => { c.fx.burst(ev.x, ev.y + .05, ev.z, 5, { color: [FOAM, AMB], speed: 2, size: .08, life: .3, grav: 3 }); });
  R.onEvent('beer_crack', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.4, ev.z, 12, { color: [FOAM, 0xffffff], speed: 3, size: .08, life: .4, grav: 2, up: 1.5 }); });
  R.onEvent('can_crush', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 20, { color: [SILVER, ORG, 0xffffff], speed: 5, size: .1, life: .5, grav: 4 }); c.fx.ring('sphere', ev.x, ev.y, ev.z, 0xffffff, .3, 1.8, .25, .6); });
  R.onEvent('drink_done', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, AMB, .5, 2.4, .35, .5); c.fx.burst(ev.x, ev.y + 1.2, ev.z, 14, { color: [AMB, FOAM, ORG], speed: 4, size: .1, life: .6, grav: -1, up: 1.5 }); });
  R.onEvent('brace_absorb', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y, ev.z, AMB, .4, 2.2, .3, .7); c.fx.burst(ev.x, ev.y, ev.z, 12, { color: [AMB, 0xffffff], speed: 5, size: .1, life: .45, grav: 2 }); });
  R.onEvent('buzz_level', (ev, c) => {
    if (!ev.up) return;
    c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, ORG, .5, 2.2 + ev.level, .4, .6); c.fx.ring('ground', ev.x, ev.y + .08, ev.z, AMB, .6, 2.6 + ev.level, .45, .6);
    c.fx.burst(ev.x, ev.y + 1, ev.z, 10 + ev.level * 8, { color: [ORG, AMB, 0xffffff], speed: 4 + ev.level, size: .12, life: .7, grav: -.5, up: 1.5 });
  });
  R.onEvent('stumble', (ev, c) => { c.fx.burst(ev.x, ev.y + .3, ev.z, 8, { color: [0xffffff, 0xcfd3e6, ORG], speed: 4, size: .12, life: .4, grav: 1 }); });
  R.onEvent('portal_open', (ev, c) => {
    c.fx.ring('ground', ev.x, ev.y + .08, ev.z, ORG, 1, 9, .6, .7); c.fx.ring('sphere', ev.x, ev.y + 2.4, ev.z, 0xffffff, .6, 5, .4, .7);
    c.fx.burst(ev.x, ev.y + 2.4, ev.z, 48, { color: [ORG, AMB, 0xffffff, 0xff4a1a], speed: 9, size: .2, life: 1, grav: 1, up: 2 }); if (c.shock) c.shock.v = Math.max(c.shock.v, .55);
  });
  R.onEvent('portal_close', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 2.4, ev.z, ORG, 3, .3, .8, .7); c.fx.burst(ev.x, ev.y + 2.4, ev.z, 36, { color: [ORG, AMB, 0xffffff], speed: -6, size: .16, life: .8, grav: 0, spread: 1.2 }); if (c.shock) c.shock.v = Math.max(c.shock.v, .6); });
  R.onEvent('dannyverse_end', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.6, ev.z, 20, { color: [FOAM, AMB, 0xffffff], speed: 4, size: .1, life: .7, grav: -.5, up: 2 }); });
  R.onEvent('variant_in', (ev, c) => { c.fx.burst(ev.x, ev.y + 1, ev.z, 10, { color: [ORG, 0xffffff], speed: 3, size: .1, life: .45, grav: 0 }); });
  R.onEvent('variant_out', (ev, c) => { c.fx.burst(ev.x, ev.y + 1, ev.z, 10, { color: [ORG, AMB], speed: 3, size: .1, life: .45, grav: 0 }); });
  R.onEvent('variant_wind', (ev, c) => { c.fx.ring('ground', ev.x, ev.y + .07, ev.z, 0xff3a1a, .5, 1.6, .3, .45); });
  R.onEvent('variant_atk', (ev, c) => {
    const f = c.fx, y = ev.y;
    if (ev.b === 'melee' || ev.b === 'slam') { f.ring('ground', ev.x, y + .07, ev.z, ORG, .4, ev.radius, .3, .6); f.burst(ev.x, y + .3, ev.z, 10, { color: [ORG, 0xcfd3e6, 0xffffff], speed: 5, size: .12, life: .4, grav: 3 }); }
    else if (ev.b === 'cone') f.burst(ev.x, y + 1.1, ev.z, 8, { color: [0x7fd0ff, 0xffffff], speed: 4, size: .11, life: .45, grav: 2, dirX: ev.dx, dirZ: ev.dz, bias: 9 });
    else if (ev.b === 'pull') for (let i = 0; i < 8; i++) { const q = i / 7; f.burst(lerp(ev.x, ev.tx, q), ev.y + 1.2, lerp(ev.z, ev.tz, q), 1, { color: [0xc8a060, 0xffffff], speed: .6, size: .09, life: .35, grav: 0 }); }
    else if (ev.b === 'charge') f.burst(ev.x, y + .3, ev.z, 6, { color: [ORG, 0xffffff], speed: 3, size: .1, life: .35, grav: 1 });
    else if (ev.b === 'proj') f.burst(ev.x, ev.y, ev.z, 5, { color: [ORG, 0xffffff], speed: 3, size: .09, life: .3, grav: 0, dirX: ev.dx, dirZ: ev.dz, bias: 5 });
  });

  /* ---------------------------------------------------------------- select-card portrait */
  LR.ui.portraits.register(ID, def => {
    const css = '<style>.orp{width:100%;height:100%;display:block}.orp .can{transform-origin:30px 70px;animation:orCan 4.4s ease-in-out infinite}.orp .head{transform-origin:50px 60px;animation:orHead 4.4s ease-in-out infinite}' +
      '.orp .foam{animation:orFoam 4.4s ease-in-out infinite;transform-origin:34px 56px}.orp .mouth{transform-origin:50px 52px;animation:orLaugh 4.4s ease-in-out infinite}.orp .bub circle{animation:orBub 3s linear infinite}.orp .bub circle:nth-child(2){animation-delay:1s}.orp .bub circle:nth-child(3){animation-delay:2s}' +
      '@keyframes orCan{0%,15%{transform:translate(0,0) rotate(0)}30%,60%{transform:translate(6px,-30px) rotate(-35deg)}75%,100%{transform:translate(0,0) rotate(0)}}' +
      '@keyframes orHead{0%,30%{transform:rotate(0)}40%,58%{transform:rotate(-8deg)}70%,100%{transform:rotate(0)}}@keyframes orFoam{0%,18%{opacity:0;transform:scale(.3)}24%{opacity:1;transform:scale(1.4)}40%,100%{opacity:0;transform:scale(1.8)}}' +
      '@keyframes orLaugh{0%,66%{transform:scaleY(.6)}70%,80%{transform:scaleY(1.7)}74%,84%{transform:scaleY(1)}90%,100%{transform:scaleY(.6)}}@keyframes orBub{0%{transform:translateY(8px);opacity:0}30%{opacity:.8}100%{transform:translateY(-70px);opacity:0}}</style>';
    return css + '<svg class="orp" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="orBg" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#ff9a2a"/><stop offset=".6" stop-color="#b34a08"/><stop offset="1" stop-color="#3a1604"/></radialGradient></defs>' +
      '<rect width="100" height="100" fill="url(#orBg)"/><g class="bub" fill="#ffd9a0" opacity=".6"><circle cx="14" cy="92" r="3"/><circle cx="86" cy="95" r="4"/><circle cx="70" cy="96" r="2.5"/></g>' +
      '<rect x="30" y="70" width="40" height="30" rx="10" fill="#ff8a1f"/><rect x="34" y="92" width="14" height="8" fill="#15151c"/><rect x="52" y="92" width="14" height="8" fill="#15151c"/>' +
      '<g class="head"><ellipse cx="50" cy="46" rx="21" ry="22" fill="#e6b896"/><path d="M28 40q0-22 22-22t22 22q-8-10-22-10t-22 10z" fill="#3b2414"/>' +
      '<path d="M29 48q2 30 21 32q19-2 21-32q-6 10-21 10t-21-10z" fill="#4a2c16"/><ellipse cx="42" cy="42" rx="3.4" ry="3.8" fill="#fff"/><ellipse cx="58" cy="42" rx="3.4" ry="3.8" fill="#fff"/><circle cx="43" cy="43" r="1.6" fill="#111"/><circle cx="59" cy="43" r="1.6" fill="#111"/>' +
      '<path d="M37 36l8 2M63 36l-8 2" stroke="#3b2414" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="34" cy="50" rx="4" ry="3" fill="#ff6a4a" opacity=".55"/><ellipse cx="66" cy="50" rx="4" ry="3" fill="#ff6a4a" opacity=".55"/>' +
      '<ellipse class="mouth" cx="50" cy="56" rx="6" ry="3" fill="#2a0a0a"/></g>' +
      '<g class="can"><rect x="22" y="58" width="16" height="24" rx="3" fill="#e8a317"/><rect x="22" y="66" width="16" height="8" fill="#ff8a1f"/><rect x="22" y="56" width="16" height="3" rx="1.5" fill="#c9d0da"/></g>' +
      '<g class="foam"><circle cx="30" cy="54" r="3" fill="#fff4d0"/><circle cx="35" cy="50" r="2" fill="#fff4d0"/><circle cx="25" cy="50" r="2.2" fill="#fff4d0"/></g></svg>';
  });
})();
