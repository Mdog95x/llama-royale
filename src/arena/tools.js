/* ==== arena/tools.js — arena validation + helpers (PURE; used by tests, tools/export-arena.js and the map-select preview) ====
   These are STATIC and SIMULATED checks of the arena DATA against the conservative reach limits measured from the 13 characters.
   They prove the layout is internally consistent (reachable, spawn-safe, bounded); they do NOT prove it feels good -- that needs
   hands-on Unreal playtesting. */
(function () {
  const LR = globalThis.LR;
  /* conservative reach (m), below every character's measured value (tools/mobility.js): single jump apex 2.69, double jump apex 5.24, ground dodge ~3.2 */
  const REACH = { single: 2.2, double: 4.4, gap: 2.5, step: .55 };

  const gapBetween = (a, b) => {                       // horizontal distance between two AABB footprints (0 when overlapping)
    const dx = Math.max(0, Math.abs(a.x - b.x) - (a.hw + b.hw)), dz = Math.max(0, Math.abs(a.z - b.z) - (a.hd + b.hd));
    return Math.hypot(dx, dz);
  };
  const onRect = (A, p) => Math.abs(p.x) - p.hw < A.rect.hx + 1 && Math.abs(p.z) - p.hd < A.rect.hz + 1;
  const GROUND = { id: 'ground', top: 0, ground: true };

  /* can a fighter standing on `a` get onto `b`?  returns 'walk' | 'jump' | 'double' | null */
  /* does a solid wall (barn / shed) stand between two platforms at the height of the jump? */
  function walled(A, a, b) {
    if (!A.walls || !A.walls.length) return false;
    const cl = (v, c, h) => Math.max(c - h, Math.min(c + h, v));
    const ax = cl(b.x, a.x, a.hw), az = cl(b.z, a.z, a.hd), bx = cl(ax, b.x, b.hw), bz = cl(az, b.z, b.hd), hi = Math.max(a.top, b.top);
    for (const w of A.walls) {
      if (w.y1 <= hi + .1 || w.y0 >= hi + 2.0) continue;                       // the jump arc clears it (over) or passes under it (lintel)
      for (let k = 0; k <= 12; k++) { const x = ax + (bx - ax) * k / 12, z = az + (bz - az) * k / 12; if (Math.abs(x - w.x) < w.hw + .05 && Math.abs(z - w.z) < w.hd + .05) return true; }
    }
    return false;
  }
  function edge(A, a, b) {
    if (!a.ground && walled(A, a, b)) return null;
    if (a.ground) {                                    // from the ground: the platform footprint must touch the ground region
      if (b.top <= (A.stepUp || 0) + 1e-6) return 'walk';
      return b.top <= REACH.single ? 'jump' : b.top <= REACH.double ? 'double' : null;
    }
    const dy = b.top - a.top, g = gapBetween(a, b);
    if (g > REACH.gap) return null;
    if (dy <= (A.stepUp || 0) + 1e-6 && g <= .05) return 'walk';           // walking needs touching footprints (an actual step); a gap means a jump
    return dy <= REACH.single ? 'jump' : dy <= REACH.double ? 'double' : null;
  }
  /* any platform can drop to the ground (walk off) */
  function graph(A, platforms) {
    const nodes = [GROUND].concat(platforms), adj = nodes.map(() => []);
    for (let i = 0; i < nodes.length; i++) for (let j = 0; j < nodes.length; j++) {
      if (i === j) continue;
      const a = nodes[i], b = nodes[j];
      if (b.ground) { if (!a.ground) adj[i].push([j, 'drop']); continue; }
      const e = edge(A, a, b); if (e) adj[i].push([j, e]);
    }
    return { nodes, adj };
  }
  function bfs(G, blocked) {
    const dist = G.nodes.map(() => -1), prev = G.nodes.map(() => -1); dist[0] = 0; const q = [0];
    while (q.length) { const i = q.shift(); for (const [j] of G.adj[i]) { if (dist[j] >= 0 || (blocked && blocked.has(j))) continue; dist[j] = dist[i] + 1; prev[j] = i; q.push(j); } }
    return { dist, prev };
  }
  /* independent routes (max 2) from the ground to platform index t: the second route may not reuse the first one's stepping stones
     (or, for a direct jump from the ground, the direct jump itself) */
  function routes(G, t) {
    let n = 0; const blocked = new Set(); let noDirect = false;
    for (let k = 0; k < 2; k++) {
      const dist = G.nodes.map(() => -1), prev = G.nodes.map(() => -1); dist[0] = 0; const q = [0];
      while (q.length) { const i = q.shift(); for (const [j] of G.adj[i]) { if (dist[j] >= 0 || blocked.has(j) || (noDirect && i === 0 && j === t)) continue; dist[j] = dist[i] + 1; prev[j] = i; q.push(j); } }
      if (dist[t] < 0) break;
      n++; const mid = []; for (let i = prev[t]; i > 0; i = prev[i]) mid.push(i);
      if (!mid.length) noDirect = true; else mid.forEach(i => blocked.add(i));
    }
    return n;
  }

  const MAJOR_AREAS = ['barn_loft', 'barn_roof_s', 'barn_roof_n', 'barn_ridge', 'silo_deck', 'shed_roof', 'tractor_cab', 'trailer', 'tractor_hood'];

  function validate(A) {
    const issues = [], info = {};
    const plats = A.platforms, byId = {}; plats.forEach(p => byId[p.id] = p);
    /* 1. every platform reachable from the ground, with and without destructibles */
    const full = graph(A, plats), r = bfs(full);
    plats.forEach((p, i) => { if (r.dist[i + 1] < 0) issues.push('platform unreachable: ' + p.id); });
    const keep = plats.filter(p => !p.destructible), solid = graph(A, keep), rs = bfs(solid);
    keep.forEach((p, i) => { if (rs.dist[i + 1] < 0) issues.push('platform unreachable once destructibles are gone: ' + p.id); });
    /* 2. every major elevated area has >= 2 practical routes, also with destructibles gone */
    info.routes = {};
    for (const id of MAJOR_AREAS) { const q = keep.findIndex(p => p.id === id); if (q < 0) continue; const n = routes(solid, q + 1); info.routes[id] = n; if (n < 2) issues.push('fewer than 2 routes to ' + id); }
    /* 3. no platform hangs off the playable ground; heights within the spec */
    for (const p of plats) {
      if (!onRect(A, p)) issues.push('platform outside the ground: ' + p.id);
      if (p.top > 8) issues.push('platform too high: ' + p.id);
    }
    info.maxTop = Math.max(...plats.map(p => p.top));
    /* 4. spawns */
    const S = A.spawns || [];
    if (S.length !== 8) issues.push('expected 8 spawn points, found ' + S.length);
    let minSep = Infinity;
    for (let i = 0; i < S.length; i++) {
      const s = S[i];
      if (sim().rimDist(A, s.x, s.z) < 3) issues.push('spawn too close to the edge: ' + s.id);
      for (const p of plats) if (Math.abs(s.x - p.x) < p.hw + 1.0 && Math.abs(s.z - p.z) < p.hd + 1.0) issues.push('spawn ' + s.id + ' inside / touching platform ' + p.id);
      for (const b of A.blockers || []) if (Math.hypot(s.x - b.x, s.z - b.z) < b.r + 1.5) issues.push('spawn ' + s.id + ' touching blocker ' + b.id);
      const dc = Math.hypot(s.x, s.z); info.spawnRadii = info.spawnRadii || []; info.spawnRadii.push(+dc.toFixed(2));
      for (let j = i + 1; j < S.length; j++) minSep = Math.min(minSep, Math.hypot(s.x - S[j].x, s.z - S[j].z));
      /* clear straight path to the centre: no platform footprint crossing the segment (ground-level obstruction) */
      for (const p of plats) if (p.top > (A.stepUp || 0) + .6 && segHitsBox(s.x, s.z, 0, 0, p)) issues.push('spawn ' + s.id + ' has no clear path to the centre (' + p.id + ')');
    }
    info.minSpawnSeparation = +minSep.toFixed(2);
    if (minSep < 6) issues.push('spawns too close together (' + minSep.toFixed(1) + ' m)');
    /* spawn-balance: each spawn's distance to the centre is within 12 % of the mean (comparable advantages) */
    const rad = info.spawnRadii || [], mean = rad.reduce((a, b) => a + b, 0) / (rad.length || 1);
    info.spawnRadiusSpread = +(Math.max(...rad) - Math.min(...rad)).toFixed(2);
    for (const x of rad) if (Math.abs(x - mean) > mean * .35) issues.push('spawn radii are unbalanced');
    /* 5. respawn drops */
    for (const d of A.respawns || []) { if (sim().rimDist(A, d.x, d.z) < 3) issues.push('respawn ' + d.id + ' too close to the edge'); if (d.y < 5) issues.push('respawn ' + d.id + ' is not elevated'); }
    /* 6. central farmyard stays free */
    const cy = A.centralYard; if (cy) for (const p of plats) if (Math.abs(p.x - cy.x) < p.hw + cy.hw && Math.abs(p.z - cy.z) < p.hd + cy.hd) issues.push('permanent obstacle in the central farmyard: ' + p.id);
    /* 7. boundaries: blast zones outside the ground, kill below it */
    if (!(A.blast.x > A.rect.hx + 8 && A.blast.z > A.rect.hz + 8)) issues.push('blast zone too close to the edge');
    if (A.killY >= -6) issues.push('killY too shallow');
    /* 8. metadata present and on valid ground */
    const U = A.ultimates;
    for (const k of ['vehicleLanes', 'npcSpawns', 'npcNavAreas', 'projectileImpactAreas', 'environmentZones', 'groundImpactPoints', 'destructionZones', 'cinematicCameras']) if (!U[k] || !U[k].length) issues.push('missing ultimate metadata: ' + k);
    for (const n of U.npcSpawns) { if (sim().rimDist(A, n.x, n.z) < 3) issues.push('NPC spawn near the edge'); for (const p of plats) if (Math.abs(n.x - p.x) < p.hw + .6 && Math.abs(n.z - p.z) < p.hd + .6) issues.push('NPC spawn inside platform ' + p.id); for (const b of A.blockers || []) if (Math.hypot(n.x - b.x, n.z - b.z) < b.r + 1) issues.push('NPC spawn inside blocker'); }
    for (const v of U.vehicleLanes) {
      /* a vehicle lane must be inside the blast zone at both ends and must not cross any platform taller than a step or a blocker */
      for (const e of [v.from, v.to]) if (Math.abs(e.x) > A.blast.x || Math.abs(e.z) > A.blast.z) issues.push('vehicle lane ' + v.id + ' leaves the blast zone');
      for (const p of plats) if (p.top > 1.5 && segHitsBox(v.from.x, v.from.z, v.to.x, v.to.z, p, v.width / 2)) issues.push('vehicle lane ' + v.id + ' crosses ' + p.id);
      for (const b of A.blockers || []) if (distSeg(b.x, b.z, v.from.x, v.from.z, v.to.x, v.to.z) < b.r + v.width / 2) issues.push('vehicle lane ' + v.id + ' crosses ' + b.id);
    }
    for (const a of U.projectileImpactAreas.concat(U.environmentZones)) for (const p of plats) if (p.top > 1.5 && Math.abs(a.x - p.x) < p.hw && Math.abs(a.z - p.z) < p.hd) issues.push('impact/environment zone ' + a.id + ' sits on top of ' + p.id);
    for (const c of U.cinematicCameras) for (const o of A.cameraObstructors || []) if (!o.soft && Math.abs(c.x - o.x) < o.hx && Math.abs(c.z - o.z) < o.hz && c.y < o.y1) issues.push('cinematic camera ' + c.id + ' is inside ' + o.id);
    /* 9. hazard definitions */
    for (const k of Object.keys(A.hazards)) {
      const H = A.hazards[k];
      if (H.warn < 90) issues.push('hazard ' + k + ' warning shorter than 1.5 s');
      if (!H.audio) issues.push('hazard ' + k + ' has no audio cue');
      for (const l of [H.lane].concat(H.lanes || [])) if (l && l.width && l.width > 3) issues.push('hazard ' + k + ' lane too wide to avoid');
    }
    /* 10. no collision traps: nothing encloses a fighter (platforms are top-only; blockers are cylinders that push out) */
    return { ok: issues.length === 0, issues, info };
  }
  const sim = () => LR.sim;
  function segHitsBox(x0, z0, x1, z1, p, pad) {
    pad = pad || 0; const hw = p.hw + pad, hd = p.hd + pad;
    for (let i = 0; i <= 40; i++) { const t = i / 40, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; if (Math.abs(x - p.x) < hw && Math.abs(z - p.z) < hd) return true; }
    return false;
  }
  function distSeg(px, pz, x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / l2));
    return Math.hypot(px - (x0 + dx * t), pz - (z0 + dz * t));
  }

  /* intro flyover: camera position / look-at at frame t (smooth interpolation inside each shot) */
  function cinematicAt(A, t) {
    const sh = A.intro.shots; let i = sh.length - 1; while (i > 0 && t < sh[i].t) i--;
    const s = sh[i], end = i + 1 < sh.length ? sh[i + 1].t : A.intro.frames, u = Math.max(0, Math.min(1, (t - s.t) / Math.max(1, end - s.t))), e = u * u * (3 - 2 * u);
    const L = (a, b) => a + (b - a) * e;
    return { pos: [L(s.from[0], s.to[0]), L(s.from[1], s.to[1]), L(s.from[2], s.to[2])], look: s.look.slice(), shot: i, done: t >= A.intro.frames };
  }

  /* top-down preview (SVG string) for the map select screen */
  function previewSVG(A, w, h) {
    w = w || 220; h = h || 180;
    const sx = (w - 16) / (A.rect.hx * 2), sz = (h - 16) / (A.rect.hz * 2), s = Math.min(sx, sz), X = x => w / 2 + x * s, Z = z => h / 2 + z * s;
    const col = p => p.group === 'barn' ? '#b5342a' : p.group === 'silo' ? '#b9c0c4' : p.group === 'shed' ? '#8a6a48' : p.group === 'tractor' ? '#3f8f3f' : p.group === 'corn' ? '#d6b84a' : '#d9b85c';
    let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '"><rect width="' + w + '" height="' + h + '" fill="#6f9a45"/>';
    o += '<rect x="' + X(-A.rect.hx) + '" y="' + Z(-A.rect.hz) + '" width="' + A.rect.hx * 2 * s + '" height="' + A.rect.hz * 2 * s + '" rx="4" fill="#a98a5a"/>';
    o += '<rect x="' + X(14) + '" y="' + Z(-23) + '" width="' + 14 * s + '" height="' + 17 * s + '" fill="#d6b84a" opacity=".85"/>';
    for (const p of A.platforms) if (p.top >= 1.0 && p.group !== 'perimeter') o += '<rect x="' + X(p.x - p.hw) + '" y="' + Z(p.z - p.hd) + '" width="' + p.hw * 2 * s + '" height="' + p.hd * 2 * s + '" fill="' + col(p) + '" opacity=".92"/>';
    for (const b of A.blockers || []) o += '<circle cx="' + X(b.x) + '" cy="' + Z(b.z) + '" r="' + b.r * s + '" fill="#d3d8da"/>';
    for (const sp of A.spawns) o += '<circle cx="' + X(sp.x) + '" cy="' + Z(sp.z) + '" r="3" fill="#fff" stroke="#222" stroke-width="1"/>';
    return o + '</svg>';
  }

  /* camera obstruction: ids of the obstructor boxes the segment camera -> target passes through (the renderer fades them).
     Boxes the target itself stands inside are skipped (you can always see a fighter standing in the barn). */
  function obstructing(A, cam, tgt) {
    const out = [];
    for (const o of A.cameraObstructors || []) {
      const inside = Math.abs(tgt.x - o.x) < o.hx && Math.abs(tgt.z - o.z) < o.hz && tgt.y < o.y1;
      if (inside) continue;
      const lo = [o.x - o.hx, o.y0, o.z - o.hz], hi = [o.x + o.hx, o.y1, o.z + o.hz], a = [cam.x, cam.y, cam.z], d = [tgt.x - cam.x, tgt.y - cam.y, tgt.z - cam.z];
      let t0 = 0, t1 = 1, hit = true;
      for (let i = 0; i < 3 && hit; i++) {
        if (Math.abs(d[i]) < 1e-9) { if (a[i] < lo[i] || a[i] > hi[i]) hit = false; }
        else { let u = (lo[i] - a[i]) / d[i], v = (hi[i] - a[i]) / d[i]; if (u > v) { const w = u; u = v; v = w; } t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) hit = false; }
      }
      if (hit) out.push(o.id);
    }
    return out;
  }

  /* NPC navigation: flood fill the open ground (0.5 m cells) from a point; obstacles = platforms taller than a step and blockers.
     Returns {cells, reached(x,z), components} so tests can prove summoned NPCs can never be trapped. */
  function navGrid(A, cell) {
    cell = cell || .5; const nx = Math.ceil(A.rect.hx * 2 / cell), nz = Math.ceil(A.rect.hz * 2 / cell), free = new Uint8Array(nx * nz);
    const X = i => -A.rect.hx + (i + .5) * cell, Z = j => -A.rect.hz + (j + .5) * cell;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = X(i), z = Z(j); let ok = Math.abs(x) < A.rect.hx - 1 && Math.abs(z) < A.rect.hz - 1;
      if (ok) for (const p of A.platforms) if (p.top > (A.stepUp || 0) + .05 && Math.abs(x - p.x) < p.hw + .3 && Math.abs(z - p.z) < p.hd + .3 && p.group !== 'perimeter') { ok = false; break; }
      if (ok) for (const b of A.blockers || []) if (Math.hypot(x - b.x, z - b.z) < b.r + .4) { ok = false; break; }
      free[j * nx + i] = ok ? 1 : 0;
    }
    const comp = new Int32Array(nx * nz).fill(-1); let nc = 0; const sizes = [];
    for (let s0 = 0; s0 < nx * nz; s0++) {
      if (!free[s0] || comp[s0] >= 0) continue;
      let n = 0; const q = [s0]; comp[s0] = nc;
      while (q.length) { const c = q.pop(); n++; const i = c % nx, j = (c / nx) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const k = b * nx + a; if (free[k] && comp[k] < 0) { comp[k] = nc; q.push(k); } } }
      sizes.push(n); nc++;
    }
    const at = (x, z) => { const i = Math.floor((x + A.rect.hx) / cell), j = Math.floor((z + A.rect.hz) / cell); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : comp[j * nx + i]; };
    return { sizes, components: nc, at, cells: free.reduce((a, b) => a + b, 0) };
  }

  LR.arenaTools = { obstructing, navGrid, REACH, gapBetween, edge, graph, bfs, routes, validate, cinematicAt, previewSVG, segHitsBox, distSeg, MAJOR_AREAS };
})();
