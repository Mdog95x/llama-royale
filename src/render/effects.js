/* ==== render/effects.js — pooled particles, expanding rings, floating hit effects (BROWSER) ====
   One fixed pool of small meshes (no per-frame allocation), so heavy 4-player brawls stay smooth.
   Everything is time-based (seconds) so it looks the same at 60 / 120 / 144 Hz. */
(function () {
  const LR = globalThis.LR;

  LR.render.createEffects = function (scene) {
    const N = 360, geo = new THREE.OctahedronGeometry(1, 0), pool = [], live = [];
    for (let i = 0; i < N; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
      m.visible = false; scene.add(m); pool.push({ m, vx: 0, vy: 0, vz: 0, life: 0, max: 1, g: 0, s0: 1, s1: 0, drag: 0 });
    }
    const rings = [], lines = [], ringGeo = new THREE.RingGeometry(.82, 1, 40), sphGeo = new THREE.SphereGeometry(1, 20, 14);

    function spawn(x, y, z, o) {
      const p = pool.pop(); if (!p) return;
      p.m.position.set(x, y, z); p.m.material.color.setHex(o.color); p.m.material.opacity = o.opacity == null ? 1 : o.opacity; p.m.visible = true;
      p.vx = o.vx; p.vy = o.vy; p.vz = o.vz; p.life = p.max = o.life; p.g = o.g || 0; p.s0 = o.s0; p.s1 = o.s1 == null ? 0 : o.s1; p.drag = o.drag || 0; p.o0 = p.m.material.opacity;
      p.m.scale.setScalar(p.s0); live.push(p);
    }

    return {
      /* burst of `n` particles. o: {color, speed, up, size, life, grav, dirX, dirZ, bias, spread} */
      burst(x, y, z, n, o) {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * 6.283, e = (Math.random() - .3) * (o.spread == null ? 1 : o.spread), sp = (o.speed || 4) * (.4 + Math.random() * .8);
          let vx = Math.cos(a) * Math.cos(e) * sp, vz = Math.sin(a) * Math.cos(e) * sp, vy = Math.sin(e) * sp + (o.up || 0);
          if (o.dirX || o.dirZ) { vx += o.dirX * (o.bias || 4) * Math.random(); vz += o.dirZ * (o.bias || 4) * Math.random(); }
          spawn(x, y, z, { color: Array.isArray(o.color) ? o.color[i % o.color.length] : o.color, vx, vy, vz, life: (o.life || .5) * (.6 + Math.random() * .6), g: o.grav == null ? 9 : o.grav, s0: (o.size || .1) * (.7 + Math.random() * .6), drag: o.drag == null ? 1.5 : o.drag, opacity: o.opacity });
        }
      },
      /* one trailing puff (launch trails, sprint dust, dodge afterimages) */
      puff(x, y, z, color, size, life, rise) { spawn(x, y, z, { color, vx: (Math.random() - .5) * .6, vy: rise || 0, vz: (Math.random() - .5) * .6, life, g: 0, s0: size, drag: 2, opacity: .7 }); },
      /* expanding flash: kind 'sphere' | 'ground' */
      ring(kind, x, y, z, color, from, to, life, opacity) {
        const mesh = new THREE.Mesh(kind === 'ground' ? ringGeo : sphGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: opacity == null ? .6 : opacity, side: kind === 'ground' ? THREE.DoubleSide : THREE.FrontSide, depthWrite: false }));   // sphere flashes are front-face only: a camera inside one sees through it instead of a screen full of colour
        mesh.position.set(x, y, z); if (kind === 'ground') mesh.rotation.x = -Math.PI / 2; mesh.scale.setScalar(from); scene.add(mesh);
        rings.push({ mesh, t: 0, life, from, to, o0: opacity == null ? .6 : opacity });
      },
      /* weapon swing arc: a fading crescent around (x, z) at height y, centred on facing `ang`, sweeping `sweep` radians */
      arc(x, y, z, ang, radius, color, life, sweep, tilt) {
        const sw = sweep || 2.4, g = new THREE.RingGeometry(radius * .62, radius, 28, 1, Math.PI / 2 - ang - sw / 2, sw);
        const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
        mesh.position.set(x, y, z); mesh.rotation.x = -Math.PI / 2 + (tilt || 0); scene.add(mesh);
        lines.push({ mesh, t: 0, life: life || .22, o0: .55, geo: g, grow: 1.12 });
      },
      /* lightning: a jagged bright line from (x,y,z) in a random direction (finishing blows) */
      bolt(x, y, z, color, len) {
        const pts = [], n = 7, a = Math.random() * 6.283, e = (Math.random() - .3) * 1.4; let px = x, py = y, pz = z;
        const dx = Math.cos(a) * Math.cos(e), dy = Math.sin(e), dz = Math.sin(a) * Math.cos(e), L = (len || 3) / n;
        for (let i = 0; i <= n; i++) { pts.push(new THREE.Vector3(px, py, pz)); px += dx * L + (Math.random() - .5) * L * .9; py += dy * L + (Math.random() - .5) * L * .9; pz += dz * L + (Math.random() - .5) * L * .9; }
        const g = new THREE.BufferGeometry().setFromPoints(pts), mesh = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
        scene.add(mesh); lines.push({ mesh, t: 0, life: .28, o0: 1, geo: g });
      },
      /* straight speed streak (extreme launches): from (x,y,z) backwards along (dx,dy,dz) */
      streak(x, y, z, dx, dy, dz, len, color) {
        const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y, z), new THREE.Vector3(x - dx * len, y - dy * len, z - dz * len)]);
        const mesh = new THREE.Line(g, new THREE.LineBasicMaterial({ color: color || 0xffffff, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending }));
        scene.add(mesh); lines.push({ mesh, t: 0, life: .18, o0: .8, geo: g });
      },
      update(dt) {
        for (let i = lines.length - 1; i >= 0; i--) {
          const L = lines[i]; L.t += dt; const k = Math.min(1, L.t / L.life);
          L.mesh.material.opacity = L.o0 * (1 - k); if (L.grow) L.mesh.scale.setScalar(1 + (L.grow - 1) * k);
          if (k >= 1) { scene.remove(L.mesh); L.mesh.material.dispose(); L.geo.dispose(); lines.splice(i, 1); }
        }
        for (let i = live.length - 1; i >= 0; i--) {
          const p = live[i]; p.life -= dt;
          if (p.life <= 0) { p.m.visible = false; live.splice(i, 1); pool.push(p); continue; }
          const k = 1 - p.life / p.max, d = Math.max(0, 1 - p.drag * dt);
          p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt;
          p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
          p.m.scale.setScalar(p.s0 + (p.s1 - p.s0) * k); p.m.material.opacity = p.o0 * (1 - k * k);
        }
        for (let i = rings.length - 1; i >= 0; i--) {
          const r = rings[i]; r.t += dt; const k = Math.min(1, r.t / r.life);
          r.mesh.scale.setScalar(r.from + (r.to - r.from) * (1 - (1 - k) * (1 - k))); r.mesh.material.opacity = r.o0 * (1 - k);
          if (k >= 1) { scene.remove(r.mesh); r.mesh.material.dispose(); rings.splice(i, 1); }
        }
      },
      clear() {
        for (let i = live.length - 1; i >= 0; i--) { live[i].m.visible = false; pool.push(live[i]); } live.length = 0;
        rings.forEach(r => { scene.remove(r.mesh); r.mesh.material.dispose(); }); rings.length = 0;
        lines.forEach(L => { scene.remove(L.mesh); L.mesh.material.dispose(); L.geo.dispose(); }); lines.length = 0;
      }
    };
  };
})();
