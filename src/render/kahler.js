/* ==== render/kahler.js — Arena 01: Kahler Farms, PLACEHOLDER scene (BROWSER; THREE r128) ====
   Procedural stand-ins only: boxes, cylinders, cones, instanced foliage and canvas textures. The brief for the browser build is
   geometry / collision / traversal first, NOT graphics polish; every mesh below maps 1:1 to a planned Unreal asset
   (see config/kahler_farms.js `assets` and KAHLER_FARMS_DESIGN.md). Nothing here affects gameplay: collision lives in the sim.
   A stylised fictional farm in Northern Michigan; it does not depict any real property.
   UNVERIFIED by execution beyond "it runs against a stub THREE": looks, colours, framerate and animation need a real browser. */
(function () {
  const LR = globalThis.LR;
  const C = { red: 0xa3302a, trim: 0xf2efe6, roof: 0x6c7378, wood: 0x8a6a45, woodDk: 0x5e4630, hay: 0xdcb85f, hayDk: 0xb8943f, dirt: 0xa58a63, grass: 0x6f9b3f, grassDk: 0x557a30,
    corn: 0x86a63c, cornDry: 0xc9b04a, tractor: 0x2f7d32, yellow: 0xe8c32a, metal: 0xb4bcc0, metalDk: 0x7d868b, tire: 0x1f2124, sky: 0x8fc4ff, haze: 0xe9d9bd };

  LR.render.buildKahler = function (scene, A) {
    const group = new THREE.Group(); scene.add(group);
    const rng = LR.rng(20260711), R = (a, b) => a + (b - a) * rng();
    const fade = {};                                                    // obstructor id -> [{mat, base}]
    const mats = {};
    const mat = (c, o) => { const k = c + JSON.stringify(o || {}); return mats[k] || (mats[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .85, metalness: 0 }, o || {}))); };
    const own = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .85, metalness: 0 }, o || {}));   // unshared (so it can fade on its own)
    const box = (w, h, d, m, x, y, z, parent, shadow) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); if (shadow !== false) { b.castShadow = true; b.receiveShadow = true; } (parent || group).add(b); return b; };
    const cyl = (rt, rb, h, seg, m, x, y, z, parent) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; (parent || group).add(c); return c; };
    const regFade = (id, mesh) => { (fade[id] = fade[id] || []).push({ mat: mesh.material, base: mesh.material.opacity == null ? 1 : mesh.material.opacity, cur: 1 }); mesh.material.transparent = true; };
    const canvasTex = (w, h, draw, rep) => { try { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; } catch (e) { return null; } };

    /* ---------- sky, light, haze ---------- */
    const L = A.lighting.presets[A.lighting.default], rad = Math.PI / 180;
    scene.background = new THREE.Color(L.sky); scene.fog = new THREE.Fog(L.fog, L.fogNear, L.fogFar);
    const hemi = new THREE.HemisphereLight(L.ambient, 0x6b5a3a, L.ambientIntensity); group.add(hemi);
    const sun = new THREE.DirectionalLight(L.sun, L.intensity * 1.25);
    sun.position.set(Math.sin(L.azimuthDeg * rad) * 40, Math.sin(L.elevationDeg * rad) * 60 + 8, Math.cos(L.azimuthDeg * rad) * 40);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005;
    Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 36, bottom: -36, near: 1, far: 140 }); group.add(sun);
    const bounce = new THREE.DirectionalLight(0xffc88a, .25); bounce.position.set(-20, 10, -25); group.add(bounce);       // warm reflection from the barn side

    /* ---------- ground: farmyard pad + terrain ---------- */
    const hx = A.rect.hx, hz = A.rect.hz;
    const dirtTex = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#a58a63'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { g.fillStyle = 'rgba(' + (120 + R(0, 50)) + ',' + (95 + R(0, 40)) + ',' + (60 + R(0, 30)) + ',.25)'; g.fillRect(R(0, w), R(0, h), R(1, 5), R(1, 5)); }
      for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(150,150,145,.35)'; g.beginPath(); g.ellipse(R(0, w), R(0, h), R(25, 70), R(14, 40), R(0, 3), 0, 6.3); g.fill(); }           // gravel patches
      g.strokeStyle = 'rgba(70,52,34,.35)'; g.lineWidth = 7; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(0, 90 + k * 150); g.bezierCurveTo(150, 60 + k * 150, 330, 140 + k * 150, w, 100 + k * 150); g.stroke(); }   // tyre tracks
      for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(95,140,60,.55)'; g.fillRect(R(0, w), R(0, h), R(2, 8), R(2, 10)); }                // grass tufts
    }, [4, 3]);
    const yard = new THREE.Mesh(new THREE.PlaneGeometry(hx * 2, hz * 2), own(C.dirt, dirtTex ? { map: dirtTex } : {})); yard.rotation.x = -Math.PI / 2; yard.position.y = 0; yard.receiveShadow = true; group.add(yard);

    const terrainY = (x, z) => {                                        // visual only: the sim has no floor beyond the rim
      const dx = Math.max(Math.abs(x) - hx, 0), dz = Math.max(Math.abs(z) - hz, 0), d = Math.hypot(dx, dz);
      if (d <= 0) return -.08;
      const bank = -.08 - Math.min(d, 3) * 1.1 - Math.max(0, Math.min(d - 3, 7)) * .8;                         // embankment down to a ditch (~ -9)
      const far = Math.max(0, d - 22) * .42 + Math.sin(x * .045) * Math.cos(z * .037) * Math.min(1, d / 50) * 5 + Math.sin(z * .021 + 1.3) * Math.min(1, d / 70) * 4;
      return Math.max(-9.6, bank) + far;
    };
    const SEG = 64, SIZE = 300, tg = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); tg.rotateX(-Math.PI / 2);
    const tp = tg.attributes.position, cols = [];
    for (let i = 0; i < tp.count; i++) {
      const x = tp.getX(i), z = tp.getZ(i), y = terrainY(x, z); tp.setY(i, y);
      const dry = .5 + .5 * Math.sin(x * .09 + z * .07), c = new THREE.Color(C.grass).lerp(new THREE.Color(0xa9a24a), dry * .35).lerp(new THREE.Color(C.grassDk), y < -4 ? .5 : 0);
      cols.push(c.r, c.g, c.b);
    }
    tg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); tg.computeVertexNormals();
    const terrain = new THREE.Mesh(tg, own(0xffffff, { vertexColors: true })); terrain.receiveShadow = true; group.add(terrain);

    /* gravel / dirt road winding away to the south-west */
    { const pts = [[-hx - 2, 10], [-hx - 18, 14], [-hx - 40, 26], [-hx - 70, 52], [-hx - 110, 80]], pos = [], idx = [];
      pts.forEach((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], pq = pts[Math.max(i - 1, 0)], dx = q[0] - pq[0], dz = q[1] - pq[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * 2.4, nz = dx / l * 2.4;
        [-1, 1].forEach(s => pos.push(p[0] + nx * s, terrainY(p[0], p[1]) + .12, p[1] + nz * s)); if (i) { const b = (i - 1) * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } });
      const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setIndex(idx); rg.computeVertexNormals();
      const road = new THREE.Mesh(rg, own(0x9a8f7c, { side: THREE.DoubleSide })); road.receiveShadow = true; group.add(road); }

    /* ---------- red barn (centre -17,-13.5; open interior, hayloft, porch, ramps, ladder, roof) ---------- */
    const barn = new THREE.Group(); group.add(barn);
    { const bx = -17, bz = -13.5, W = 14, D = 10, H = 6.0;
      const redM = own(C.red), trimM = own(C.trim), roofM = own(C.roof, { roughness: .6, metalness: .25 });
      /* walls: back, two sides, front with a big opening (x -20..-14) */
      const w1 = box(W, H, .35, redM, bx, H / 2, bz - D / 2, barn); regFade('barn_walls', w1);
      const w2 = box(.35, H, D, redM, bx - W / 2, H / 2, bz, barn); regFade('barn_walls', w2);
      const w3 = box(.35, H, D, redM, bx + W / 2, H / 2, bz, barn); regFade('barn_walls', w3);
      const fl = box(4, H, .35, redM, bx - 5, H / 2, bz + D / 2, barn); regFade('barn_walls', fl); const fr = box(4, H, .35, redM, bx + 5, H / 2, bz + D / 2, barn); regFade('barn_walls', fr);
      const lint = box(6, H - 4.8, .35, redM, bx, 4.8 + (H - 4.8) / 2, bz + D / 2, barn); regFade('barn_walls', lint);
      [[bx - W / 2, 0], [bx + W / 2, 0]].forEach(([x]) => { for (let k = 0; k < 6; k++) box(.1, H, .1, trimM, x + (x < bx ? -.2 : .2), H / 2, bz - D / 2 + k * (D / 5), barn, false); });
      [-1, 1].forEach(s => box(.28, 4.8, .3, trimM, bx + s * 3.1, 2.4, bz + D / 2 + .2, barn, false)); box(6.4, .3, .3, trimM, bx, 4.9, bz + D / 2 + .2, barn, false);       // white door trim
      [-1, 1].forEach(s => { const d = box(2.8, 4.7, .16, own(C.red), bx + s * 4.4, 2.35, bz + D / 2 + .1, barn); d.userData.door = s; d.userData.hinge = bx + s * 3; barn.userData.doors = (barn.userData.doors || []).concat(d); });       // swinging doors (ambient)
      /* roof as three stepped slabs matching the collision platforms exactly */
      const rs = box(14.6, .35, 5.0, roofM, bx, 6.2 - .18, -12.0, barn); regFade('barn_walls', rs); const rn = box(14.6, .35, 4.8, roofM, bx, 6.2 - .18, -16.9, barn); regFade('barn_walls', rn);
      const rr = box(14.8, .4, 1.9, own(0x585f64, { roughness: .5, metalness: .3 }), bx, 7.0 - .2, -14.5, barn); regFade('barn_walls', rr);
      /* hayloft floor + hay + beams (visible inside) */
      box(13, .3, 5.9, mat(C.wood), bx, 3.45, -15.6, barn); for (let k = 0; k < 5; k++) box(.25, 3.4, .25, mat(C.woodDk), bx - 6 + k * 3, 1.7, -12.7, barn);
      for (let k = 0; k < 4; k++) box(13, .22, .22, mat(C.woodDk), bx, 5.5, -17.5 + k * 1.6, barn, false);
      for (let k = 0; k < 6; k++) box(R(1, 1.8), R(.5, .9), R(1, 1.6), mat(C.hay), bx - 5.5 + k * 2, 3.95, R(-18, -14), barn);
      /* porch deck, ramps (0.5 m steps), exterior ladder, tools */
      box(10, 1.0, 2.0, mat(C.wood), -17, .5, -7.5, barn); box(1.6, .5, 2.0, mat(C.wood), -11.2, .25, -7.5, barn); box(1.6, .5, 2.0, mat(C.wood), -22.8, .25, -7.5, barn);      // porch in front of the (solid) front wall
      for (let k = 0; k < 9; k++) box(.1, 1.0, .1, mat(C.woodDk), -21.8 + k * 1.1, 1.5, -6.6, barn, false); box(10, .1, .1, mat(C.woodDk), -17, 2.0, -6.6, barn, false);            // porch rail
      [[-8.9, -13, 1.2], [-8.9, -15, 2.4]].forEach(([x, z, top]) => { box(1.6, top, 1.6, mat(C.wood), x, top / 2, z, barn); });                                         // ladder as a stair of wooden steps
      for (let k = 0; k < 8; k++) box(.08, .08, 1.5, mat(C.woodDk), -9.7, .4 + k * .33, -14, barn, false);
      cyl(.35, .35, .9, 10, mat(C.metalDk), -21.5, .45, -6.8, barn); box(.12, 1.5, .12, mat(C.woodDk), -22.2, .75, -6.7, barn, false); box(.5, .1, .1, mat(C.metal), -22.2, 1.5, -6.7, barn, false);   // barrel + pitchfork
    }
    /* hay stacks that make the barn route */
    const baleRound = (x, y, z, r, w, parent) => { const b = cyl(r, r, w, 14, mat(C.hay), x, y + r, z, parent || group); b.rotation.z = Math.PI / 2; b.rotation.y = R(0, 3); cyl(r * 1.01, r * 1.01, .05, 14, mat(C.hayDk), x, y + r, z, parent || group).rotation.z = Math.PI / 2; return b; };
    const baleSquare = (x, y, z, w, h, d, parent) => { const b = box(w, h, d, mat(C.hay), x, y + h / 2, z, parent || group); box(w + .02, .05, d + .02, mat(C.hayDk), x, y + h * .33, z, parent || group, false); box(w + .02, .05, d + .02, mat(C.hayDk), x, y + h * .66, z, parent || group, false); return b; };
    const platMeshes = {};                                              // platform id -> mesh (so a destroyed prop can remove it)
    const skip = { barn_porch: 1, barn_ramp1: 1, barn_ramp2: 1, barn_loft: 1, barn_roof_s: 1, barn_roof_n: 1, barn_ridge: 1, barn_ladder1: 1, barn_ladder2: 1, silo_deck: 1, silo_step1: 1, silo_step2: 1, shed_roof: 1, tractor_hood: 1, tractor_cab: 1, trailer: 1 };
    A.platforms.forEach(p => {
      if (skip[p.id]) return;
      if (p.kind === 'bale') { platMeshes[p.id] = p.id.indexOf('2') > 0 && p.group !== 'hay' ? baleSquare(p.x, p.top - 1.0, p.z, p.hw * 1.9, 1.0, p.hd * 1.9) : (p.hw > 1.5 ? baleSquare(p.x, 0, p.z, p.hw * 2, p.top, p.hd * 2) : baleRound(p.x, 0, p.z, p.top / 2, p.hw * 1.9)); }
      else if (p.id === 'pallet_stack') platMeshes[p.id] = box(p.hw * 2, p.top, p.hd * 2, mat(C.wood), p.x, p.top / 2, p.z);
      else if (p.id === 'crate_stack') platMeshes[p.id] = box(p.hw * 2, p.top, p.hd * 2, mat(0x9a7a4e), p.x, p.top / 2, p.z);
      else if (p.id.indexOf('shed_tire') === 0) { for (let k = 0; k < Math.round(p.top / .45); k++) cyl(.8, .8, .42, 14, mat(C.tire), p.x, .22 + k * .45, p.z); }
      else if (p.id === 'shed_bench') { box(p.hw * 2, .15, p.hd * 2, mat(C.wood), p.x, p.top - .08, p.z); [-1, 1].forEach(s => box(.12, p.top, .12, mat(C.woodDk), p.x + s * (p.hw - .15), p.top / 2, p.z)); }
      else if (p.id === 'shed_shelf') { box(p.hw * 2, .12, p.hd * 2, mat(C.woodDk), p.x, p.top - .06, p.z); box(p.hw * 2, .12, p.hd * 2, mat(C.woodDk), p.x, p.top * .5, p.z); [-1, 1].forEach(s => box(.1, p.top, .1, mat(C.woodDk), p.x, p.top / 2, p.z + s * (p.hd - .1))); box(.4, .4, .4, mat(C.metalDk), p.x, p.top + .2, p.z); }
      else if (p.id === 'corn_wagon') { box(p.hw * 2, .7, p.hd * 2, mat(C.wood), p.x, .8, p.z); [-1, 1].forEach(s => { cyl(.4, .4, .12, 12, mat(C.tire), p.x + s * (p.hw - .4), .4, p.z + p.hd).rotation.x = Math.PI / 2; cyl(.4, .4, .12, 12, mat(C.tire), p.x + s * (p.hw - .4), .4, p.z - p.hd).rotation.x = Math.PI / 2; }); box(p.hw * 1.8, .3, p.hd * 1.8, mat(C.cornDry), p.x, p.top - .1, p.z); }
    });

    /* ---------- grain silo (body r 2.0 at -6.5,-17; maintenance deck at 4.4) ---------- */
    { const sx = -6.5, sz = -17, corr = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#c9d0d3'; g.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 6) { g.fillStyle = 'rgba(80,90,95,.45)'; g.fillRect(i, 0, 2, h); } }, [8, 2]);
      const tank = cyl(2.0, 2.0, 11, 24, own(0xffffff, corr ? { map: corr, metalness: .35, roughness: .5 } : { color: C.metal, metalness: .35 }), sx, 5.5, sz); regFade('silo_body', tank);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.15, 1.6, 24), own(C.roof, { metalness: .3 })); cap.position.set(sx, 11.8, sz); cap.castShadow = true; group.add(cap); regFade('silo_body', cap);
      box(6.0, .3, 6.0, mat(C.metalDk, { metalness: .4 }), sx, 4.25, sz);                                         // maintenance deck
      for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; box(.08, 1.0, .08, mat(C.metal), sx + Math.cos(a) * 2.9, 4.9, sz + Math.sin(a) * 2.9, null, false); }
      box(1.8, 1.6, 1.8, mat(C.metalDk), -3.2, .8, -13.4); box(1.8, 3.2, 1.8, mat(C.metalDk), -3.6, 1.6, -15.6);       // stair blocks (steps 1.6 / 3.2)
      box(.12, 7, .12, mat(C.metal), sx + 2.05, 3.5, sz + 1.2, null, false); box(.12, 7, .12, mat(C.metal), sx + 1.75, 3.5, sz + 1.6, null, false);   // ladder rails
      cyl(.18, .18, 4.5, 10, mat(C.metalDk), sx + 2.2, 2.2, sz - 1.2); }

    /* ---------- equipment shed (x 15..24, z 8.5..15.5; roof top 3.8) ---------- */
    { const sx = 19.5, sz = 12, wallM = own(0x8d7a62), roofM = own(C.roof, { metalness: .25, roughness: .6 });
      const back = box(9.4, 3.7, .3, wallM, sx, 1.85, sz - 3.4); regFade('shed', back); const sl = box(.3, 3.7, 6.8, wallM, sx - 4.6, 1.85, sz); regFade('shed', sl); const sr = box(.3, 3.7, 6.8, wallM, sx + 4.6, 1.85, sz); regFade('shed', sr);
      const roof = box(9.8, .35, 7.2, roofM, sx, 3.8 - .18, sz); regFade('shed', roof);
      [-4.4, 4.4].forEach(x => box(.3, 3.7, .3, mat(C.woodDk), sx + x, 1.85, sz + 3.4)); box(9.4, .3, .3, mat(C.woodDk), sx, 3.6, sz + 3.4);
      for (let k = 0; k < 3; k++) cyl(.55, .55, .3, 12, mat(C.tire), sx - 3 + k * .2, .2 + k * .3, sz - 2.8); box(1.2, .9, .8, mat(C.red), sx, .45, sz - 2.8); box(.1, 1.2, .1, mat(C.woodDk), sx + 2.2, 1.9, sz - 3.2, null, false); }

    /* ---------- classic green tractor, trailer, tyres, barrels ---------- */
    const tractor = new THREE.Group(); group.add(tractor);
    { const gM = mat(C.tractor, { roughness: .55 });
      box(3.0, 1.1, 1.4, gM, -20, 1.15, 14.5, tractor); box(2.2, 1.7 - 1.15 + .1, 1.0, gM, -20.4, 1.7 - .25, 14.5, tractor); box(2.2, 3.0 - 1.7, 2.3, mat(C.tractor, { roughness: .5 }), -17.8, 1.7 + .55, 14.5, tractor);
      const cabTop = box(2.4, .12, 2.5, mat(C.trim), -17.8, 3.0 - .06, 14.5, tractor); const gl = box(2.0, 1.0, 2.35, mat(0x9fd3e8, { transparent: true, opacity: .55 }), -17.8, 2.3, 14.5, tractor, false); void cabTop; void gl;
      [[-17.6, 15.9, 1.1], [-17.6, 13.1, 1.1]].forEach(([x, z, r]) => { const w = cyl(r, r, .55, 18, mat(C.tire), x, r, z, tractor); w.rotation.x = Math.PI / 2; const h = cyl(.45, .45, .58, 12, mat(C.yellow), x, r, z, tractor); h.rotation.x = Math.PI / 2; });
      [[-21.2, 15.3], [-21.2, 13.7]].forEach(([x, z]) => { const w = cyl(.55, .55, .3, 14, mat(C.tire), x, .55, z, tractor); w.rotation.x = Math.PI / 2; const h = cyl(.25, .25, .34, 10, mat(C.yellow), x, .55, z, tractor); h.rotation.x = Math.PI / 2; });
      cyl(.09, .09, 1.1, 8, mat(C.metalDk), -21.2, 2.2, 14.5, tractor); box(.3, .3, .1, mat(C.yellow), -22.2, 1.2, 14.5, tractor, false); }
    const trailerM = box(6.0, .35, 2.6, mat(C.wood), -19.5, 1.02, 17.6); [-2.2, 2.2].forEach(x => [-1.3, 1.3].forEach(z => { const w = cyl(.55, .55, .3, 14, mat(C.tire), -19.5 + x, .55, 17.6 + z); w.rotation.x = Math.PI / 2; }));
    box(6.0, .1, .12, mat(C.woodDk), -19.5, 1.45, 16.3); box(6.0, .1, .12, mat(C.woodDk), -19.5, 1.45, 18.9); void trailerM;
    [[-4.5, 18.2], [-3.9, 18.9], [12.5, 17.2]].forEach(([x, z], i) => cyl(.45, .45, 1.0, 12, mat(i % 2 ? 0x3d5a8a : C.metalDk, { metalness: .3 }), x, .5, z));

    /* ---------- cornfield (north-east, wide paths) + a far field ---------- */
    const cornM = own(C.corn, { roughness: .9 }), cornLeafM = own(0x6f9433, { side: THREE.DoubleSide }), farCornM = own(C.cornDry, { roughness: .95 });
    regFade('corn', { material: cornM }); regFade('corn', { material: cornLeafM });
    const stalks = [];                                                  // in-field stalks {x,z,r}
    { const x0 = 14, x1 = 28, z0 = -23, z1 = -6, pathZ = [-14.5], pathX = [21.0];
      for (let x = x0; x <= x1; x += .62) for (let z = z0; z <= z1; z += .62) {
        if (pathZ.some(p => Math.abs(z - p) < 1.7) || pathX.some(p => Math.abs(x - p) < 1.5)) continue;           // 3.4 m / 3.0 m wide paths
        stalks.push({ x: x + R(-.12, .12), z: z + R(-.12, .12), r: R(0, 6.28), h: R(.9, 1.15) });
      } }
    const stalkGeo = new THREE.BoxGeometry(.1, 2.2, .1), leafGeo = new THREE.BoxGeometry(.8, .04, .22);
    const cornIM = new THREE.InstancedMesh(stalkGeo, cornM, stalks.length), leafIM = new THREE.InstancedMesh(leafGeo, cornLeafM, stalks.length);
    cornIM.castShadow = true; group.add(cornIM); group.add(leafIM);
    const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    const bent = new Set(), tilt = new Float32Array(stalks.length * 2);
    function setStalk(i, tx, tz, sway) {
      const s = stalks[i], h = s.h * 2.2;
      tmpE.set(tx + sway, s.r, tz); tmpQ.setFromEuler(tmpE); tmpS.set(1, s.h, 1);
      tmpP.set(s.x + Math.sin(tz) * h * .5 * 0 + tz * -h * .5, h / 2 * (1 - Math.abs(tx) * .2 - Math.abs(tz) * .2), s.z + tx * h * .5); tmpM.compose(tmpP, tmpQ, tmpS); cornIM.setMatrixAt(i, tmpM);
      tmpP.set(s.x + tz * -h * .8, h * .66, s.z + tx * h * .8); tmpE.set(tx * .5, s.r, tz * .5); tmpQ.setFromEuler(tmpE); tmpS.set(1, 1, 1); tmpM.compose(tmpP, tmpQ, tmpS); leafIM.setMatrixAt(i, tmpM);
    }
    stalks.forEach((s, i) => setStalk(i, 0, 0, 0)); cornIM.instanceMatrix.needsUpdate = true; leafIM.instanceMatrix.needsUpdate = true;
    { const n = 1400, im = new THREE.InstancedMesh(new THREE.BoxGeometry(.16, 2.4, .16), farCornM, n); let k = 0;
      for (let x = hx + 3; x < hx + 70 && k < n; x += 2.2) for (let z = -75; z < -hz + 3 && k < n; z += 2.2) { tmpP.set(x + R(-.4, .4), terrainY(x, z) + 1.2, z + R(-.4, .4)); tmpE.set(0, R(0, 6), 0); tmpQ.setFromEuler(tmpE); tmpS.set(1, R(.9, 1.2), 1); tmpM.compose(tmpP, tmpQ, tmpS); im.setMatrixAt(k++, tmpM); }
      im.count = k; im.instanceMatrix.needsUpdate = true; group.add(im); }
    let cornPulse = 0;

    /* ---------- trees, hills, fences, flowers ---------- */
    { const place = (n, fn) => { const out = []; for (let i = 0; i < n; i++) { const p = fn(); if (p) out.push(p); } return out; };
      const zone = () => { const a = R(0, 6.283), d = R(22, 120), x = Math.cos(a) * (hx + d * 1.15), z = Math.sin(a) * (hz + d * 1.2); return { x, z, dy: Math.max(Math.abs(x) - hx, Math.abs(z) - hz) }; };
      const pines = place(110, () => { const p = zone(); if (p.dy < 14 || (p.x < -hx - 12 && Math.abs(p.z - (10 + (p.x + hx) * -.55)) < 6)) return null; return p; }), maples = place(90, () => { const p = zone(); return p.dy < 14 ? null : p; });
      const pineT = new THREE.InstancedMesh(new THREE.CylinderGeometry(.25, .35, 3, 6), mat(0x5a4330), pines.length), pineA = new THREE.InstancedMesh(new THREE.ConeGeometry(2.0, 5.5, 7), mat(0x2f5a34), pines.length), pineB = new THREE.InstancedMesh(new THREE.ConeGeometry(1.5, 4.2, 7), mat(0x356b3b), pines.length);
      pines.forEach((p, i) => { const y = terrainY(p.x, p.z), s = R(.8, 1.7); tmpS.set(s, s, s); tmpQ.identity(); tmpP.set(p.x, y + 1.5 * s, p.z); tmpM.compose(tmpP, tmpQ, tmpS); pineT.setMatrixAt(i, tmpM); tmpP.set(p.x, y + 5.0 * s, p.z); tmpM.compose(tmpP, tmpQ, tmpS); pineA.setMatrixAt(i, tmpM); tmpP.set(p.x, y + 8.0 * s, p.z); tmpM.compose(tmpP, tmpQ, tmpS); pineB.setMatrixAt(i, tmpM); });
      const mapT = new THREE.InstancedMesh(new THREE.CylinderGeometry(.3, .45, 3.4, 6), mat(0x5b4a37), maples.length), crowns = [0x4f8a3a, 0x6b9a2f, 0xc2641e, 0xb3331f, 0xd9a22a].map(c => new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.8, 0), mat(c), maples.length));
      const cnt = crowns.map(() => 0);
      maples.forEach((p, i) => { const y = terrainY(p.x, p.z), s = R(.9, 1.5), k = rng() < .62 ? (rng() < .5 ? 0 : 1) : 2 + Math.floor(rng() * 3); tmpS.set(s, s, s); tmpQ.identity(); tmpP.set(p.x, y + 1.7 * s, p.z); tmpM.compose(tmpP, tmpQ, tmpS); mapT.setMatrixAt(i, tmpM); tmpP.set(p.x, y + 5.2 * s, p.z); tmpM.compose(tmpP, tmpQ, tmpS); crowns[k].setMatrixAt(cnt[k]++, tmpM); });
      crowns.forEach((c, k) => { c.count = cnt[k]; c.instanceMatrix.needsUpdate = true; group.add(c); c.castShadow = true; });
      [pineT, pineA, pineB, mapT].forEach(m2 => { m2.instanceMatrix.needsUpdate = true; m2.castShadow = true; group.add(m2); });
      /* a dense treeline behind the cornfield and silo (north) */
      const tl = new THREE.InstancedMesh(new THREE.ConeGeometry(2.2, 7, 7), mat(0x2b5530), 60); for (let i = 0; i < 60; i++) { const x = -60 + i * 2.1 + R(-.8, .8), z = -hz - R(7, 14), y = terrainY(x, z); tmpS.set(R(.9, 1.4), R(.9, 1.5), R(.9, 1.4)); tmpQ.identity(); tmpP.set(x, y + 4, z); tmpM.compose(tmpP, tmpQ, tmpS); tl.setMatrixAt(i, tmpM); } tl.instanceMatrix.needsUpdate = true; group.add(tl); regFade('trees_n', tl); }
    const fenceM = mat(C.woodDk);
    function fenceRun(x0, z0, x1, z1, y0) { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2.6)); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, y = y0 == null ? terrainY(x, z) : y0; box(.14, 1.2, .14, fenceM, x, y + .6, z, null, false); }
      const L2 = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0); [.5, .95].forEach(h => { const r = box(.07, .07, L2, fenceM, (x0 + x1) / 2, (y0 == null ? terrainY(x0, z0) : y0) + h, (z0 + z1) / 2, null, false); r.rotation.y = a; }); }
    fenceRun(-hx + 1, -hz - .6, hx - 1, -hz - .6, 0); fenceRun(hx + .6, -hz + 1, hx + .6, hz - 1, 0);                  // decorative perimeter fences (no collision; knockouts pass through)
    fenceRun(-hx - 40, 30, -hx - 8, 6); fenceRun(hx + 4, hz + 6, hx + 50, hz + 30);                                       // fence lines out in the farmland
    { const fl = new THREE.InstancedMesh(new THREE.SphereGeometry(.12, 5, 4), mat(0xffd84a), 160), fp = new THREE.InstancedMesh(new THREE.SphereGeometry(.12, 5, 4), mat(0xd9d4ff), 120);
      for (let i = 0; i < 160; i++) { const a = rng() < .5, x = a ? R(-hx - 1, hx + 1) : (rng() < .5 ? -hx - R(.4, 3) : hx + R(.4, 3)), z = a ? (rng() < .5 ? -hz - R(.4, 3) : hz + R(.4, 3)) : R(-hz, hz); tmpP.set(x, terrainY(x, z) + .18, z); tmpQ.identity(); tmpS.set(1, 1, 1); tmpM.compose(tmpP, tmpQ, tmpS); fl.setMatrixAt(i, tmpM); if (i < 120) { tmpP.set(x + R(-1, 1), terrainY(x, z) + .18, z + R(-1, 1)); tmpM.compose(tmpP, tmpQ, tmpS); fp.setMatrixAt(i, tmpM); } }
      group.add(fl); group.add(fp); }
    /* maintenance dust + fallen leaves + clouds + birds + flag (ambient, low overhead) */
    const clouds = []; for (let i = 0; i < 9; i++) { const g = new THREE.Group(); for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(R(6, 10), 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85, fog: false })); s.position.set(k * 7, R(-1, 1), R(-3, 3)); s.scale.y = .45; g.add(s); } g.position.set(R(-160, 160), R(70, 95), R(-160, 100)); group.add(g); clouds.push(g); }
    const birds = []; for (let i = 0; i < 6; i++) { const b = new THREE.Group(), wl = box(.7, .04, .22, mat(0x222222), -.35, 0, 0, b, false), wr = box(.7, .04, .22, mat(0x222222), .35, 0, 0, b, false); b.userData = { wl, wr, a: R(0, 6.28), r: R(25, 50), h: R(22, 36), sp: R(.12, .22), cx: R(-30, 30), cz: R(-30, 30) }; group.add(b); birds.push(b); }
    const leaves = []; const leafM = [0xc2641e, 0xb3331f, 0xd9a22a].map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    for (let i = 0; i < 36; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(.22, .16), leafM[i % 3]); l.userData = { x: R(-hx - 6, hx + 6), y: R(0, 16), z: R(-hz - 6, hz + 6), s: R(.5, 1.2), ph: R(0, 6.28) }; group.add(l); leaves.push(l); }
    const dust = (() => { const n = 90, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = R(-hx, hx); pos[i * 3 + 1] = R(.3, 5); pos[i * 3 + 2] = R(-hz, hz); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xf1dcae, size: .14, transparent: true, opacity: .45, depthWrite: false })); group.add(p); return { p, pos, n }; })();
    const flag = new THREE.Group(); { box(.08, 2.2, .08, mat(C.metalDk), 0, 1.1, 0, flag, false); const cloth = box(1.3, .8, .03, mat(0xc7332b), .7, 1.9, 0, flag, false); flag.userData.cloth = cloth; flag.position.set(-23.2, 7.0, -14.5); group.add(flag); }
    /* distant animals, outside every combat area: cows, sheep, chickens, deer at the treeline */
    const animals = [];
    function animal(kind, x, z, s) {
      const g = new THREE.Group(), y = terrainY(x, z), body = kind === 'cow' ? 0xf2f0ec : kind === 'sheep' ? 0xeeeeea : kind === 'deer' ? 0x9a6b3d : 0xc8883c;
      const bd = box(1.4 * s, .8 * s, .6 * s, mat(body), 0, .9 * s, 0, g, false), hd = box(.4 * s, .4 * s, .4 * s, mat(kind === 'sheep' ? 0x33302d : kind === 'deer' ? 0x8a5c30 : body), .85 * s, 1.2 * s, 0, g, false);
      [[-.5, -.2], [.5, -.2], [-.5, .2], [.5, .2]].forEach(([lx, lz]) => box(.12 * s, .7 * s, .12 * s, mat(0x3a3a3a), lx * s, .35 * s, lz * s, g, false));
      if (kind === 'cow') { box(.5 * s, .3 * s, .62 * s, mat(0x2a2a2a), -.2 * s, 1.0 * s, 0, g, false); }
      g.position.set(x, y, z); g.rotation.y = R(0, 6.28); g.userData = { hd, kind, ph: R(0, 6.28), x, z }; group.add(g); animals.push(g);
    }
    [[-hx - 38, 8, 1.2], [-hx - 44, 14, 1.1], [-hx - 34, 20, 1.2]].forEach(([x, z, s]) => animal('cow', x, z, s)); [[hx + 30, hz + 14, .8], [hx + 34, hz + 17, .8], [hx + 28, hz + 20, .8]].forEach(([x, z, s]) => animal('sheep', x, z, s));
    [[-hx - 14, hz + 8], [-hx - 16, hz + 10], [-hx - 13, hz + 12]].forEach(([x, z]) => animal('chicken', x, z, .35)); [[hx + 36, -hz - 24, 1.1], [hx + 42, -hz - 28, 1.0], [-hx - 22, -hz - 30, 1.1]].forEach(([x, z, s]) => animal('deer', x, z, s));

    /* ---------- destructible props (visual + break) ---------- */
    const propMeshes = {};
    A.props.forEach(p => {
      let g = new THREE.Group(); g.position.set(p.x, 0, p.z); group.add(g);
      if (p.kind === 'fence') { const horiz = p.hw > p.hd; for (let i = -2; i <= 2; i++) box(.14, 1.2, .14, fenceM, horiz ? i * p.hw / 2 : 0, .6, horiz ? 0 : i * p.hd / 2, g, false); [.5, .95].forEach(h => box(horiz ? p.hw * 2 : .07, .07, horiz ? .07 : p.hd * 2, fenceM, 0, h, 0, g, false)); }
      else if (p.kind === 'crate') box(p.hw * 2, p.hw * 2, p.hd * 2, mat(0x9a7a4e), 0, p.hw, 0, g);
      else if (p.kind === 'barrel') cyl(.42, .42, .95, 12, mat(0x8a3b2a, { metalness: .2 }), 0, .48, 0, g);
      else if (p.kind === 'loosebale') baleRound(0, 0, 0, .8, 1.5, g);
      else if (p.kind === 'scarecrow') { box(.1, 2.0, .1, mat(C.woodDk), 0, 1.0, 0, g); box(1.5, .1, .1, mat(C.woodDk), 0, 1.6, 0, g, false); box(.5, .6, .35, mat(0x4a6a9a), 0, 1.35, 0, g, false); box(.4, .4, .4, mat(C.hay), 0, 2.1, 0, g, false); box(.7, .08, .7, mat(0x3c2f22), 0, 2.35, 0, g, false); box(.28, .2, .28, mat(0x3c2f22), 0, 2.5, 0, g, false); g.userData.sway = true; }
      else if (p.kind === 'sign') { box(.1, 1.8, .1, mat(C.woodDk), 0, .9, 0, g, false); box(1.4, .6, .08, mat(C.trim), 0, 1.7, 0, g, false); box(1.2, .12, .09, mat(C.red), 0, 1.7, 0, g, false); }
      else if (p.kind === 'pallet') { for (let i = 0; i < 3; i++) box(p.hw * 2, .1, .35, mat(C.wood), 0, .08, -.55 + i * .55, g); box(p.hw * 2, .08, p.hd * 2, mat(C.wood), 0, .2, 0, g); }
      else if (p.kind === 'baleprop') { g.visible = false; }          // the platform's own bale mesh is the prop's visual
      propMeshes[p.id] = { g, p };
    });

    /* ---------- hazards (rendered from m.hazards) ---------- */
    const hazMeshes = new Map();
    function hazardMesh(h) {
      const g = new THREE.Group();
      if (h.kind === 'tractor') { box(3.2, 1.2, 1.5, mat(C.tractor), 0, 1.2, 0, g); box(1.6, 1.2, 1.5, mat(C.tractor), -.6, 2.1, 0, g); [[-1, .8], [-1, -.8]].forEach(([x, z]) => { const w = cyl(1.0, 1.0, .5, 16, mat(C.tire), x, 1.0, z, g); w.rotation.x = Math.PI / 2; }); [[1.2, .8], [1.2, -.8]].forEach(([x, z]) => { const w = cyl(.6, .6, .35, 14, mat(C.tire), x, .6, z, g); w.rotation.x = Math.PI / 2; }); box(.3, .3, .3, mat(C.yellow), 1.7, 1.4, 0, g); }
      else if (h.kind === 'runaway') { box(4.2, .35, 2.4, mat(C.wood), 0, 1.0, 0, g); [-1.4, 1.4].forEach(x => [-1.2, 1.2].forEach(z => { const w = cyl(.55, .55, .3, 14, mat(C.tire), x, .55, z, g); w.rotation.x = Math.PI / 2; })); box(3.6, 1.0, 2.0, mat(C.hay), 0, 1.7, 0, g); }
      else if (h.kind === 'bales') { const roll = new THREE.Group(); roll.position.set(0, 1.0, 0); g.add(roll); const b = cyl(1.0, 1.0, 1.4, 16, mat(C.hay), 0, 0, 0, roll); b.rotation.x = Math.PI / 2; box(.3, .5, 1.5, mat(C.hayDk), .9, 0, 0, roll, false); g.userData.spin = roll; }
      else if (h.kind === 'hay') { for (let i = 0; i < 5; i++) box(R(.7, 1.1), .6, R(.7, 1.1), mat(C.hay), R(-1.2, 1.2), i * .7, R(-1.2, 1.2), g); }
      else if (h.kind === 'sprinkler') { cyl(.06, .06, 2.4, 6, mat(C.metal), 0, 1.2, 0, g); const a = box(2.4, .06, .06, mat(C.metal), 0, 2.4, 0, g); g.userData.arm = a; }
      group.add(g); return g;
    }
    function markerFor(h, A2) {                                          // the warning visual: a hazard-striped lane or a ring on the ground
      const g = new THREE.Group();
      const stripes = canvasTex(64, 64, (c, w, hh) => { c.fillStyle = '#f2c230'; c.fillRect(0, 0, w, hh); c.fillStyle = '#222'; for (let i = -hh; i < w; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 8, 0); c.lineTo(i + 8 + hh, hh); c.lineTo(i + hh, hh); c.fill(); } }, null);
      const m2 = new THREE.MeshBasicMaterial({ color: 0xffffff, map: stripes || undefined, transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide });
      if (h.radius) { const r = new THREE.Mesh(new THREE.RingGeometry(h.radius - .25, h.radius, 36), m2); r.rotation.x = -Math.PI / 2; g.add(r); const f = new THREE.Mesh(new THREE.CircleGeometry(h.radius, 36), new THREE.MeshBasicMaterial({ color: h.kind === 'sprinkler' ? 0x4aa8ff : 0xffcc33, transparent: true, opacity: .18, depthWrite: false })); f.rotation.x = -Math.PI / 2; g.add(f); g.position.set(h.x, .06, h.z); }
      else { const L2 = h.total, w = (h.hw || 1.5) * 2, pg = new THREE.PlaneGeometry(w, L2); pg.rotateX(-Math.PI / 2); const r = new THREE.Mesh(pg, m2); r.rotation.y = Math.atan2(h.dx, h.dz); r.position.set((h.x0 + h.x1) / 2, .06, (h.z0 + h.z1) / 2); g.add(r); }
      group.add(g); return g;
    }

    /* ---------- per-frame ---------- */
    let t = 0; const warnMarks = new Map();
    const api = {
      group, fade,
      /* events -> debris, cosmetic reactions */
      handleEvents(evs, m, fx) {
        for (const e of evs) {
          if (e.type === 'prop_break') {
            const pm = propMeshes[e.id]; if (pm) pm.g.visible = false; const pl = platMeshes[pm && pm.p.platform]; if (pl) pl.visible = false;
            const col = e.kind === 'barrel' ? 0x8a3b2a : e.kind === 'loosebale' || e.kind === 'baleprop' ? C.hay : e.kind === 'sign' ? C.trim : C.wood;
            fx.burst(e.x, 1, e.z, 22, { color: [col, C.woodDk], speed: 5, up: 4, size: .16, life: .8, grav: 9 }); if (e.kind === 'loosebale' || e.kind === 'baleprop') fx.burst(e.x, 1, e.z, 14, { color: C.hay, speed: 3, up: 2, size: .22, life: 1.2, grav: 2 });
          } else if (e.type === 'farm_impact') { fx.burst(e.x, .5, e.z, 26, { color: [C.hay, C.hayDk], speed: 4, up: 3, size: .2, life: 1.0, grav: 7 }); fx.ring('ground', e.x, .1, e.z, 0xffe6a0, .5, 3.2, .4, .5); }
          else if (e.type === 'cutscene_start' && e.character === 'red_llama') cornPulse = 1;            // cosmetic only: the corn shudders and shows a few kernels for Red's ultimate
        }
      },
      update(m, dt, cam, focus) {
        t += dt;
        /* ambient motion */
        cornIM.rotation.z = Math.sin(t * .9) * .012 * (1 + cornPulse * 6); leafIM.rotation.z = cornIM.rotation.z; cornPulse = Math.max(0, cornPulse - dt * .25);
        clouds.forEach((c, i) => { c.position.x += dt * (1.2 + i * .1); if (c.position.x > 180) c.position.x = -180; });
        birds.forEach(b => { const u = b.userData; u.a += dt * u.sp; b.position.set(u.cx + Math.cos(u.a) * u.r, u.h + Math.sin(u.a * 3) * 1.5, u.cz + Math.sin(u.a) * u.r); b.rotation.y = -u.a; const f = Math.sin(t * 9 + u.a * 20) * .5; u.wl.rotation.z = f; u.wr.rotation.z = -f; });
        leaves.forEach(l => { const u = l.userData; u.y -= dt * u.s * .8; u.x += dt * .6 + Math.sin(t + u.ph) * dt * .5; if (u.y < 0) { u.y = 16; u.x = R(-hx - 6, hx + 6); u.z = R(-hz - 6, hz + 6); } l.position.set(u.x, u.y, u.z); l.rotation.set(t * u.s * 2 + u.ph, t * 1.3, 0); });
        { const a = dust.p.geometry.attributes.position; for (let i = 0; i < dust.n; i++) { dust.pos[i * 3] += dt * .35; if (dust.pos[i * 3] > hx) dust.pos[i * 3] = -hx; dust.pos[i * 3 + 1] += Math.sin(t + i) * dt * .05; } a.needsUpdate = true; }
        flag.userData.cloth.rotation.y = Math.sin(t * 4) * .18; (barn.userData.doors || []).forEach(d => { d.rotation.y = d.userData.door * (.05 + Math.sin(t * .35) * .04); });
        animals.forEach(a => { const u = a.userData; if (u.kind === 'chicken') a.position.y = terrainY(u.x, u.z) + Math.abs(Math.sin(t * 5 + u.ph)) * .08; else if (u.kind === 'deer') u.hd.position.y = 1.2 + Math.max(0, Math.sin(t * .4 + u.ph)) * .35; else a.rotation.z = Math.sin(t * .6 + u.ph) * .02; });
        Object.keys(propMeshes).forEach(k => { const pm = propMeshes[k]; if (pm.g.userData.sway && pm.g.visible) pm.g.rotation.z = Math.sin(t * 1.2 + pm.p.x) * .04; });
        /* corn stalks bend away from fighters who walk through the field */
        const touched = new Set();
        for (const f of m.fighters) {
          if (!LR.sim.alive(f) || f.y > 1.2 || f.x < 12.8 || f.x > 29 || f.z < -24 || f.z > -4.5) continue;
          for (let i = 0; i < stalks.length; i++) { const s = stalks[i], dx = s.x - f.x, dz = s.z - f.z, d2 = dx * dx + dz * dz; if (d2 < 2.4) { const d = Math.sqrt(d2) || .01, k = (1 - d / 1.55) * .9; setStalk(i, dz / d * k, -dx / d * k, 0); touched.add(i); } }
        }
        let dirty = touched.size > 0; bent.forEach(i => { if (!touched.has(i)) { setStalk(i, 0, 0, 0); dirty = true; } }); bent.clear(); touched.forEach(i => bent.add(i));
        if (dirty) { cornIM.instanceMatrix.needsUpdate = true; leafIM.instanceMatrix.needsUpdate = true; }
        /* hazards */
        const seen = new Set();
        for (const h of m.hazards || []) {
          if (h.phase === 'done') continue; seen.add(h.id);
          let wm = warnMarks.get(h.id); if (!wm) { wm = markerFor(h, A); warnMarks.set(h.id, wm); }
          const pulse = .35 + .25 * Math.abs(Math.sin(t * (h.phase === 'warn' ? 7 : 2))); wm.children.forEach(c => { if (c.material) c.material.opacity = pulse; });
          let hm = hazMeshes.get(h.id);
          if (h.phase === 'active' || h.kind === 'tractor' || h.kind === 'runaway') {
            if (!hm) { hm = hazardMesh(h); hazMeshes.set(h.id, hm); }
            if (h.total) { hm.visible = h.phase === 'active'; hm.position.set(h.x, 0, h.z); hm.rotation.y = Math.atan2(-h.dz, h.dx); if (h.kind === 'bales' && hm.userData.spin) hm.userData.spin.rotation.z -= .12; }
            else if (h.kind === 'hay') { const p = Math.min(1, h.t / A.hazards.hay.fall); hm.position.set(h.x, 14 * (1 - p * p), h.z); hm.visible = h.t < A.hazards.hay.fall + 6; }
            else if (h.kind === 'sprinkler') { hm.position.set(h.x, 0, h.z); hm.userData.arm.rotation.y = t * 3; if (m.frame % 3 === 0 && api.fx) api.fx.burst(h.x + Math.cos(t * 3) * 1.2, 2.3, h.z + Math.sin(t * 3) * 1.2, 3, { color: 0x7cc4ff, speed: 3, up: 1, size: .12, life: .6, grav: 9 }); }
          }
        }
        warnMarks.forEach((g, id) => { if (!seen.has(id)) { group.remove(g); warnMarks.delete(id); } });
        hazMeshes.forEach((g, id) => { if (!seen.has(id)) { group.remove(g); hazMeshes.delete(id); } });
        /* camera obstruction: fade whatever sits between the camera and the local fighter */
        if (cam && focus) {
          const hit = new Set(LR.arenaTools.obstructing(A, cam, focus));
          Object.keys(fade).forEach(id => fade[id].forEach(o => { const soft = (A.cameraObstructors.find(q => q.id === id) || {}).soft, target = hit.has(id) ? (soft ? .45 : .2) : 1; o.cur += (target - o.cur) * Math.min(1, dt * 8); if (o.mat) { o.mat.opacity = o.base * o.cur; o.mat.depthWrite = o.cur > .95; } }));
        }
      }
    };
    return api;
  };
})();
