/* ==== render/rigs.js — the 'humanoid' model recipe (BROWSER) ====
   Builds a character mesh purely from its `appearance` config (+ colour). The geometry is the same
   code the game shipped with; only the hard-coded Neon values became config. A future real 3D model
   (.glb / Unity prefab) is just another recipe registered under a different `appearance.model` id. */
(function () {
  const LR = globalThis.LR, T = () => LR.render.textures;

  /* Joint hierarchy (all pivots are plain Groups, posed every frame by render/poses.js):
       root ─ upper (hip pivot) ─ torso meshes, shoulders, armL, armR, headG (neck pivot)
            ├ legL, legR (hip pivots)   ├ shield bubble, charge aura, ground marker, status stars
     Mesh geometry/materials are exactly the originals; only their parents (pivots) changed. */
  const HIP = .55, NECK = 1.5;

  function humanoid(def) {
    const A = def.appearance, color = def.color, accent = LR.accentOf(def), bw = A.widthMul, face = A.faceTexture;
    const g = new THREE.Group(), S = new THREE.SphereGeometry(1, 28, 20);
    g.rotation.order = 'YXZ';
    const upper = new THREE.Group(); upper.position.y = HIP; g.add(upper);
    const headG = new THREE.Group(); headG.position.y = NECK - HIP; upper.add(headG);
    const bm = new THREE.MeshStandardMaterial({ color, roughness: .75 });
    const skin = new THREE.MeshStandardMaterial({ map: T().noise('#e6b896', 'rgba(170,110,95,.3)', 500), roughness: .55 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x15151c, roughness: .9 });
    const hairM = new THREE.MeshStandardMaterial({ map: T().noise('#' + A.hair.toString(16).padStart(6, '0'), 'rgba(110,85,60,.5)', 600), roughness: 1 });
    /* helpers: position given in ORIGINAL model space; `parent` pivots shift it into local space */
    const add = (parent, o, x, y, z) => { o.position.set(x, y - (parent === headG ? NECK : parent === upper ? HIP : 0), z); parent.add(o); return o; };
    const ell = (parent, m, sx, sy, sz, x, y, z) => { const o = new THREE.Mesh(S, m); o.scale.set(sx, sy, sz); return add(parent, o, x, y, z); };

    ell(upper, bm, bw * .52, .4, .3, 0, 1.05, 0); ell(upper, bm, bw * .5, .36, .3, 0, .72, 0); ell(upper, dark, bw * .48, .22, .3, 0, .52, 0);
    const legs = [-1, 1].map(s => {
      const lg = new THREE.Group(); lg.position.set(s * .2, HIP, 0); g.add(lg);
      const l = new THREE.Mesh(new THREE.CylinderGeometry(.16, .12, .55, 18), dark); l.position.y = -.28; lg.add(l);
      const ft = new THREE.Mesh(S, dark); ft.scale.set(.14, .1, .24); ft.position.set(0, -.48, .07); lg.add(ft);
      return lg;
    });
    add(upper, new THREE.Mesh(new THREE.CylinderGeometry(.1, .12, .2, 16), skin), 0, 1.4, 0);
    ell(headG, skin, .2, .235, .215, 0, 1.62, .02);

    if (face) {
      const p = face.patch, uv = face.uv;
      const fg = new THREE.SphereGeometry(1, 44, 32, Math.PI * p.phiStart, Math.PI * p.phiLength), fp = fg.attributes.position, fu = fg.attributes.uv;
      for (let i = 0; i < fp.count; i++) fu.setXY(i, uv.cx + fp.getX(i) * uv.sx, uv.cy + fp.getY(i) * uv.sy);
      const tex = T().face(face);
      const fm = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .4, roughness: .85, transparent: true, alphaTest: .03 });
      const fc = new THREE.Mesh(fg, fm); fc.scale.set(p.scale[0], p.scale[1], p.scale[2]); add(headG, fc, 0, p.y, p.z);
    } else ell(headG, skin, .03, .045, .04, 0, 1.59, .225);

    [-1, 1].forEach(s => {
      add(headG, new THREE.Mesh(new THREE.SphereGeometry(.032, 12, 10), new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: .3 })), s * .075, 1.65, .198);
      add(headG, new THREE.Mesh(new THREE.SphereGeometry(.018, 10, 8), new THREE.MeshStandardMaterial({ color: 0x6b5a1f, roughness: .2 })), s * .075, 1.65, .226);
      add(headG, new THREE.Mesh(new THREE.BoxGeometry(.07, .014, .02), hairM), s * .078, 1.7, .205);
      ell(headG, skin, .025, .05, .035, s * .2, 1.62, .01);
    });
    const ht = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * .34), hairM); ht.scale.set(.208, .245, .225); add(headG, ht, 0, 1.62, .02);
    const hb = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16, Math.PI, Math.PI, 0, Math.PI * .62), hairM); hb.scale.set(.208, .245, .225); add(headG, hb, 0, 1.62, .02);
    if (A.beard && !face) {
      const bd = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16, 0, Math.PI, Math.PI * .5, Math.PI * .4), new THREE.MeshStandardMaterial({ map: T().noise('#33261b', 'rgba(125,98,72,.55)', 900), roughness: 1, side: THREE.DoubleSide }));
      bd.scale.set(.212, .245, .228); add(headG, bd, 0, 1.62, .02);
      ell(headG, new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 1 }), .075, .02, .04, 0, 1.545, .235);
    }

    if (A.mustache != null) {                       // curly moustache: two fat curls under the nose with upturned tips
      const mm = new THREE.MeshStandardMaterial({ map: T().noise('#' + A.mustache.toString(16).padStart(6, '0'), 'rgba(120,80,40,.6)', 700), roughness: 1 });
      [-1, 1].forEach(sd => {
        ell(headG, mm, .062, .022, .036, sd * .052, 1.562, .222);
        const curl = new THREE.Mesh(new THREE.TorusGeometry(.022, .009, 7, 12, Math.PI * 1.6), mm);
        curl.rotation.z = sd > 0 ? 0 : Math.PI * .4; add(headG, curl, sd * .112, 1.572, .205);
      });
    }

    const sh0 = bw / 2 + .05;
    const sleeveGeo = new THREE.CylinderGeometry(.095, .09, .2, 14), foreGeo = new THREE.CylinderGeometry(.075, .065, .45, 14);
    const armMat = A.tattoo ? new THREE.MeshStandardMaterial({ map: T().tattoo(), roughness: .6 }) : skin;
    ell(upper, bm, .12, .12, .12, sh0, 1.2, 0); ell(upper, bm, .12, .12, .12, -sh0, 1.2, 0);
    /* armL: built along +z (bare forearm).  rotation.x = PI/2 - raise.  rotation.y = outward spread */
    const armL = new THREE.Group(); add(upper, armL, sh0, 1.2, .02);
    const a1 = new THREE.Mesh(sleeveGeo, bm); a1.rotation.x = Math.PI / 2; a1.position.z = .1; armL.add(a1);
    const a2 = new THREE.Mesh(foreGeo, skin); a2.rotation.x = Math.PI / 2; a2.position.z = .425; armL.add(a2);
    const fist = new THREE.Mesh(new THREE.SphereGeometry(.085, 14, 12), skin); fist.position.z = .69; armL.add(fist);
    /* armR: built hanging along -y (tattoo sleeve).  rotation.x = -raise.  rotation.z = inward spread */
    const armR = new THREE.Group(); add(upper, armR, -sh0, 1.2, .02);
    const b1 = new THREE.Mesh(sleeveGeo, bm); b1.position.y = -.1; armR.add(b1);
    const b2 = new THREE.Mesh(foreGeo, armMat); b2.position.y = -.425; armR.add(b2);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(.085, 14, 12), skin); hand.position.y = -.69; armR.add(hand);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });

    /* an always-visible hand-held prop (e.g. Black Llama's sword) hangs off the right arm; poses may hide it (hideHeld) */
    let held = null;
    if (A.held) { held = LR.render.props.get(A.held)(def); armR.add(held); }
    const props = {};
    A.props.forEach(id => { const p = LR.render.props.get(id)(def); p.visible = false; p.position.y -= HIP; upper.add(p); props[id] = p; });

    /* status visuals (not shadow casters) */
    const shield = new THREE.Mesh(new THREE.SphereGeometry(1.4, 24, 16), new THREE.MeshBasicMaterial({ color: A.shieldColor != null ? A.shieldColor : accent, transparent: true, opacity: .35, depthWrite: false }));
    shield.position.y = 1; shield.visible = false; g.add(shield);
    const aura = new THREE.Mesh(new THREE.SphereGeometry(1.15, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffaa22, transparent: true, opacity: 0, depthWrite: false }));
    aura.position.y = 1; aura.visible = false; g.add(aura);
    const stars = new THREE.Group(); stars.position.y = 2.15; stars.visible = false; g.add(stars);
    for (let i = 0; i < 3; i++) { const st = new THREE.Mesh(new THREE.OctahedronGeometry(.1), new THREE.MeshBasicMaterial({ color: 0xffe14a })); stars.add(st); }
    const marker = new THREE.Mesh(new THREE.RingGeometry(.62, .78, 28), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: .75, side: THREE.DoubleSide, depthWrite: false }));
    marker.rotation.x = -Math.PI / 2; marker.position.y = .03; g.add(marker);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(.16, .32, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    arrow.rotation.x = Math.PI; arrow.position.y = 2.55; arrow.visible = false; g.add(arrow);

    return { group: g, upper, headG, armL, armR, legL: legs[0], legR: legs[1], bodyMat: bm, mats: { bm, skin, dark, hair: hairM }, shield, aura, stars, marker, arrow, props, held, characterId: def.id, cur: null, phase: 0, prev: null, last: null };
  }

  LR.render.rigs.register('humanoid', humanoid);
  LR.render.buildRig = def => LR.render.rigs.get(def.appearance.model)(def);
})();
