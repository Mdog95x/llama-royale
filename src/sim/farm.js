/* ==== sim/farm.js — "Farm Chaos" optional hazards for Kahler Farms (PURE) ====
   OFF by default (cfg.farmChaos = 'off'). Hazards live in m.hazards (not entities: entity code assumes a fighter owner).
   Rules every hazard follows (spec section 15): a visible warning of >= 1.5 s (event `farm_warn`, which the battle HUD already turns
   into a warning), a recognisable audio cue (arena.hazards[k].audio), a PREDICTABLE straight path on a fixed lane, balanced damage and
   knockback, configurable frequency (low / normal / high), and avoidance room (jump, dodge, or simply leave the lane). They are
   scheduled from a dedicated seeded RNG and choose lanes only from fixed data -- they NEVER aim at a specific character, and the
   schedule does not depend on where anyone stands (tests/kahler.test.js proves it).
   Hits: sim.resolveHit(m, null, fighter, hit) -- environmental, credited to no one. Unreal: BP_FarmHazard + BP_VehiclePath. */
(function () {
  const LR = globalThis.LR, sim = LR.sim;
  const KINDS = ['tractor', 'bales', 'sprinkler', 'hay', 'runaway'];
  const MAX_ACTIVE = 2, FIRST_DELAY = 600;

  sim.initFarm = function (m) {
    m.hazards = [];
    const lvl = m.cfg.farmChaos;
    m.farm = { on: !!lvl && lvl !== 'off', level: lvl, rng: LR.rng((m.seed ^ 0x6b61726d) >>> 0), next: FIRST_DELAY, last: null, started: 0, hits: 0 };
  };

  const len = (a, b, c, d) => Math.hypot(c - a, d - b);
  /* oriented box test against a moving hazard (center cx,cz, unit direction dx,dz, half length hl, half width hw) */
  function inBox(h, x, z) {
    const rx = x - h.x, rz = z - h.z, along = rx * h.dx + rz * h.dz, lat = -rx * h.dz + rz * h.dx;
    return Math.abs(along) < h.hl && Math.abs(lat) < h.hw;
  }

  function spawn(m, kind) {
    const A = m.arena, H = A.hazards[kind], R = m.farm.rng, h = { id: m.nextId++, kind, phase: 'warn', t: 0, hit: {}, born: m.frame };
    if (kind === 'tractor' || kind === 'runaway') {
      const L = H.lane, rev = R() < .5, x0 = rev ? L.x1 : L.x0, z0 = rev ? L.z1 : L.z0, x1 = rev ? L.x0 : L.x1, z1 = rev ? L.z0 : L.z1, d = len(x0, z0, x1, z1);
      Object.assign(h, { x0, z0, x1, z1, x: x0, z: z0, dx: (x1 - x0) / d, dz: (z1 - z0) / d, total: d, travelled: 0, hl: kind === 'tractor' ? 2.6 : 2.2, hw: L.width / 2 + .5, hh: 2.4, speed: H.speed });
    } else if (kind === 'bales') {
      const L = H.lanes[Math.floor(R() * H.lanes.length)], d = Math.abs(L.z1 - L.z0), sgn = Math.sign(L.z1 - L.z0);
      Object.assign(h, { x0: L.x, z0: L.z0, x1: L.x, z1: L.z1, x: L.x, z: L.z0, dx: 0, dz: sgn, total: d, travelled: 0, hl: 1.2, hw: H.width, hh: 2.2, speed: H.speed });
    } else {
      const Z = H.zones[Math.floor(R() * H.zones.length)];
      Object.assign(h, { x: Z.x, z: Z.z, radius: H.radius, life: H.life || 0 });
    }
    m.hazards.push(h);
    m.farm.started++;
    sim.emit(m, { type: 'farm_warn', kind, hazard: h.id, x: h.x, z: h.z, x1: h.x1 != null ? h.x1 : h.x, z1: h.z1 != null ? h.z1 : h.z, frames: H.warn, audio: H.audio, name: H.name });
    return h;
  }

  function hurt(m, h, f, H, dirx, dirz) {
    if (h.hit[f.id] || f.inv > 0 || !sim.alive(f)) return;
    h.hit[f.id] = 1; m.farm.hits++;
    /* arena data gives one strength number per hazard; hits need the engine's {base, scale} curves (a heavy attack is ~{.18, .0035}) */
    const kb = typeof H.knockback === 'number' ? { base: H.knockback * .02, scale: H.knockback * .00035 } : H.knockback, lf = typeof H.lift === 'number' ? { base: H.lift * .03, scale: H.lift * .0002 } : H.lift;
    const hit = sim.makeHit({ damage: H.damage, knockback: kb, lift: lf, stun: H.stun, shield: 1.2, shake: .5, strength: 'splash' },
      { dir: { x: dirx, z: dirz }, strength: 'splash', fx: 'hazard_' + h.kind, hitstop: 4 });
    if (sim.resolveHit(m, null, f, hit)) f.lastHit = { by: -1, env: true, t: m.frame };             // an arena knock-out is credited to nobody, but recorded as environmental
  }

  /* how far (m) inside a hazard's footprint a point is -- used to keep respawns out of harm's way. > 0 means "too close" */
  sim.hazardClearance = function (h, x, z) {
    if (h.phase === 'done') return 0;
    if (h.radius) return Math.max(0, h.radius + 1.5 - Math.hypot(x - h.x, z - h.z));
    if (h.total) {                                  // the whole lane (it is marked and predictable)
      const rx = x - h.x0, rz = z - h.z0, along = Math.max(0, Math.min(h.total, rx * h.dx + rz * h.dz)), px = h.x0 + h.dx * along, pz = h.z0 + h.dz * along;
      return Math.max(0, h.hw + 2.5 - Math.hypot(x - px, z - pz));
    }
    return 0;
  };
  /* slippery ground under an active sprinkler */
  sim.hazardSlip = function (m, f) {
    if (!m.hazards) return null;
    for (const h of m.hazards) if (h.kind === 'sprinkler' && h.phase === 'active' && Math.hypot(f.x - h.x, f.z - h.z) < h.radius && Math.abs(f.y) < .7) return m.arena.hazards.sprinkler.slip;
    return null;
  };

  /* cosmetic / scripted use (menu cinematics): start a hazard now; `live` skips the warning. Same data and movement as the schedule. */
  sim.spawnHazard = function (m, kind, live) {
    if (!m.farm || !m.arena.hazards || !m.arena.hazards[kind]) return null;
    const h = spawn(m, kind); if (live) { h.phase = 'active'; h.t = 0; h.born = -1; if (kind === 'hay') h.landAt = m.arena.hazards.hay.fall; }
    return h;
  };
  sim.tickFarm = function (m) {
    const F = m.farm; if (!F) return;
    const A = m.arena;
    /* schedule */
    if (F.on) {
      F.next--;
      const live = m.hazards.filter(h => h.phase !== 'done').length;
      if (F.next <= 0) {
        if (live < MAX_ACTIVE) {
          let k = KINDS[Math.floor(F.rng() * KINDS.length)]; if (k === F.last) k = KINDS[(KINDS.indexOf(k) + 1) % KINDS.length];
          F.last = k; spawn(m, k);
        }
        const base = A.farmFrequency[F.level] || A.farmFrequency.normal;
        F.next = Math.round(base * (.75 + F.rng() * .5));
      }
    }
    /* advance */
    for (const h of m.hazards) {
      if (h.phase === 'done') continue;
      if (h.born === m.frame) continue;                          // created this frame: its warning starts counting next frame
      const H = A.hazards[h.kind]; h.t++;
      if (h.phase === 'warn') {
        if (h.t >= H.warn) {
          h.phase = 'active'; h.t = 0;
          sim.emit(m, { type: 'farm_start', kind: h.kind, hazard: h.id, x: h.x, z: h.z, audio: H.audio });
          if (h.kind === 'hay') {                              // falling hay: one impact when it lands
            h.landAt = H.fall;
          }
        }
        continue;
      }
      if (h.total) {                                            // vehicles / bales travel the lane
        h.travelled += h.speed; h.x = h.x0 + h.dx * h.travelled; h.z = h.z0 + h.dz * h.travelled;
        if (h.t % 6 === 0) sim.damageProps(m, h.x, h.z, h.hl * .6, 1, 'vehicle');
        for (const f of m.fighters) if (sim.alive(f) && f.y < h.hh && f.y > -1 && inBox(h, f.x, f.z) && f.y + 1.6 > 0) hurt(m, h, f, H, h.dx, h.dz);
        if (h.travelled >= h.total) { h.phase = 'done'; sim.emit(m, { type: 'farm_end', kind: h.kind, hazard: h.id }); }
      } else if (h.kind === 'sprinkler') {
        if (h.t >= h.life) { h.phase = 'done'; sim.emit(m, { type: 'farm_end', kind: h.kind, hazard: h.id }); }
      } else if (h.kind === 'hay') {
        if (h.t === h.landAt) {
          sim.emit(m, { type: 'farm_impact', kind: 'hay', x: h.x, z: h.z });
          sim.damageProps(m, h.x, h.z, h.radius, 1, 'hay');
          for (const f of m.fighters) if (sim.alive(f) && f.y < 3.5 && Math.hypot(f.x - h.x, f.z - h.z) < h.radius) { const d = Math.hypot(f.x - h.x, f.z - h.z) || 1; hurt(m, h, f, H, d > .05 ? (f.x - h.x) / d : 0, d > .05 ? (f.z - h.z) / d : 1); }
        }
        if (h.t >= h.landAt + 30) { h.phase = 'done'; sim.emit(m, { type: 'farm_end', kind: h.kind, hazard: h.id }); }
      }
    }
    if (m.hazards.length > 24) m.hazards = m.hazards.filter(h => h.phase !== 'done');
  };
})();
