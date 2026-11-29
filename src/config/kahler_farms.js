/* ==== config/kahler_farms.js — Arena 01: KAHLER FARMS, Cadillac, Michigan (PURE data; portable to Unreal) ====
   A fictional, stylised Northern-Michigan family farm. It is NOT a depiction of any real property.
   UNITS: metres. Axes: x = east, z = south (sim), y = up. UE5 conversion (x100 to cm, axis map) is documented in
   KAHLER_FARMS_DESIGN.md and applied by tools/export-arena.js.
   Every dimension here is PROVISIONAL: it was sized from the measured mobility of the 13 characters (tools/mobility.js: top speed
   12.6-15.5 m/s, single jump apex 2.69 m, double jump apex 5.24 m) and must be re-tuned in the Unreal build once movement can be felt.
   The spec's provisional footprint was 80x65 m; the browser prototype uses 56x46 m (standard) because at 12-15 m/s a match on
   80x65 m would be mostly running. Scale factor to restore the full-size layout is `LR.kahler.scaleHint` (1.43).
   `build(size)` derives the standard or compact variant from ONE set of assets (compact = tighter bounds, filtered platforms/props). */
(function () {
  const LR = globalThis.LR;

  const SIZES = {
    standard: { hx: 28, hz: 23, blast: 14, name: 'Standard', players: '4-8' },
    compact: { hx: 24, hz: 19.5, blast: 12, name: 'Compact', players: '2-3' }
  };

  /* ---- platforms (one-way, top-only AABBs). v: 's' standard only, 'c' compact only, undefined = both.
     kind: structure | ramp | prop | bale. destructible props may be removed at runtime; NONE of them is needed for an essential route. ---- */
  const P = (id, kind, x, z, hw, hd, top, o) => Object.assign({ id, kind, x, z, hw, hd, top }, o || {});
  const platforms = [
    /* RED BARN: centre (-17,-13.5), footprint x -24..-10, z -18.5..-8.5. Solid walls (see `walls`) with a front door opening x -20..-14;
       inside: hay stacks up to the hayloft. `solid: true` = the platform is also solid from the side (you jump onto it, not through it). */
    P('barn_porch', 'structure', -17, -7.5, 5.0, 1.0, 1.0, { group: 'barn', solid: true }),
    P('barn_ramp1', 'ramp', -11.2, -7.5, .8, 1.0, .5, { group: 'barn' }),                        // wooden ramps: a 0.5 m step up to the porch deck, from the east ...
    P('barn_ramp2', 'ramp', -22.8, -7.5, .8, 1.0, .5, { group: 'barn' }),                        // ... and from the west
    P('barn_hay1', 'bale', -11.4, -11.4, 1.3, 1.3, 1.2, { group: 'barn', major: false, solid: true }),      // hay stack, first tier, inside the east wall (never destructible)
    P('barn_hay2', 'bale', -12.6, -13.4, 1.3, 1.3, 2.4, { group: 'barn', major: false, solid: true }),       // second tier
    P('barn_ladder1', 'ramp', -8.9, -13.0, .8, .8, 1.2, { group: 'barn', solid: true }),                     // exterior ladder (as a stair of narrow steps)
    P('barn_ladder2', 'ramp', -8.9, -15.0, .8, .8, 2.4, { group: 'barn', solid: true }),
    P('barn_loft', 'structure', -17, -15.6, 6.4, 2.9, 3.6, { group: 'barn' }),                  // hayloft (partially accessible: open to the front)
    P('barn_roof_s', 'structure', -17, -12.0, 7.0, 2.4, 6.2, { group: 'barn', roof: true }),     // roof, south eave
    P('barn_roof_n', 'structure', -17, -16.9, 7.0, 2.3, 6.2, { group: 'barn', roof: true }),     // roof, north eave
    P('barn_ridge', 'structure', -17, -14.5, 7.0, .9, 7.0, { group: 'barn', roof: true }),       // roof ridge (highest standard platform)
    /* GRAIN SILO: body (-6.5,-17), r 2.0 (blocker). Maintenance deck top 4.4; stairs from the farmyard side. */
    P('silo_step1', 'ramp', -3.2, -13.4, 1.0, 1.0, 1.6, { group: 'silo', solid: true }),
    P('silo_step2', 'ramp', -3.6, -15.6, 1.0, 1.0, 3.2, { group: 'silo', solid: true }),
    P('silo_deck', 'structure', -6.5, -17, 3.0, 3.0, 4.4, { group: 'silo' }),
    /* EQUIPMENT SHED (east): footprint x 15..24, z 8.5..15.5; low roof top 3.8 reachable with jump + double jump or by stacks */
    P('shed_roof', 'structure', 19.5, 12, 4.5, 3.5, 3.8, { group: 'shed', roof: true }),
    P('shed_tire1', 'prop', 13.4, 10.4, .9, .9, .9, { group: 'shed', major: false, solid: true }),            // tire stacks (route 1)
    P('shed_tire2', 'prop', 13.6, 12.6, .9, .9, 1.8, { group: 'shed', major: false, solid: true }),
    P('shed_bench', 'prop', 22.4, 14.4, 1.5, .8, 1.1, { group: 'shed', major: false, solid: true }),          // workbench (route 2)
    P('shed_shelf', 'prop', 22.8, 10.4, .8, 1.2, 2.2, { group: 'shed', major: false, solid: true }),          // shelving
    /* TRACTOR AREA (south-west): classic green tractor, trailer, tyres. Low platforms; bodies never hurt. */
    P('tractor_hood', 'structure', -20, 14.5, 1.5, .9, 1.7, { group: 'tractor', solid: true }),
    P('tractor_cab', 'structure', -17.8, 14.5, 1.1, 1.2, 3.0, { group: 'tractor', solid: true }),
    P('trailer', 'structure', -19.5, 17.6, 3.0, 1.3, 1.2, { group: 'tractor', solid: true }),
    P('pallet_stack', 'prop', -13.5, 17.4, 1.1, 1.1, .5, { group: 'tractor', destructible: true, major: false }),
    P('crate_stack', 'prop', -9.5, 17.8, 1.0, 1.0, 1.0, { group: 'tractor', destructible: true, major: false, solid: true }),
    /* HAY BALES: four low bales around the farmyard (cover, small elevation changes) */
    P('bale_ne', 'bale', 14.5, -9.5, 1.2, 1.2, 1.0, { group: 'hay', destructible: true, major: false, solid: true }),
    P('bale_nw', 'bale', -15.5, .5, 1.2, 1.2, 1.0, { group: 'hay', destructible: true, major: false, solid: true }),
    P('bale_se', 'bale', 15.5, .5, 1.2, 1.2, 1.0, { group: 'hay', destructible: true, major: false, solid: true }),
    P('bale_sw', 'bale', -9.5, 11.5, 1.2, 1.2, 1.0, { group: 'hay', destructible: true, major: false, solid: true }),
    /* two-tier perimeter stacks: recovery platforms near the edge (standard) */
    P('stack_e1', 'bale', 25.2, -1.5, 1.9, 1.5, 1.2, { group: 'perimeter', v: 's', major: false, solid: true }),
    P('stack_e2', 'bale', 25.6, -1.5, 1.0, 1.0, 2.4, { group: 'perimeter', v: 's', major: false, solid: true }),
    P('stack_w1', 'bale', -25.2, -3.5, 1.9, 1.5, 1.2, { group: 'perimeter', v: 's', major: false, solid: true }),
    P('stack_w2', 'bale', -25.6, -3.5, 1.0, 1.0, 2.4, { group: 'perimeter', v: 's', major: false, solid: true }),
    P('stack_s1', 'bale', 6.0, 17.0, 1.9, 1.5, 1.2, { group: 'perimeter', major: false, solid: true }),
    P('stack_s2', 'bale', 6.0, 17.2, 1.0, 1.0, 2.4, { group: 'perimeter', major: false, solid: true }),
    P('stack_n1', 'bale', -1.0, -17.4, 1.9, 1.5, 1.2, { group: 'perimeter', major: false, solid: true }),
    P('stack_n2', 'bale', -1.0, -17.6, 1.0, 1.0, 2.4, { group: 'perimeter', major: false, solid: true }),
    P('stack_ce1', 'bale', 21.0, -1.5, 1.9, 1.5, 1.2, { group: 'perimeter', v: 'c', major: false, solid: true }),     // compact-only edge recovery stacks
    P('stack_ce2', 'bale', 21.4, -1.5, 1.0, 1.0, 2.4, { group: 'perimeter', v: 'c', major: false, solid: true }),
    P('stack_cw1', 'bale', -21.0, -3.5, 1.9, 1.5, 1.2, { group: 'perimeter', v: 'c', major: false, solid: true }),
    P('stack_cw2', 'bale', -21.4, -3.5, 1.0, 1.0, 2.4, { group: 'perimeter', v: 'c', major: false, solid: true }),
    /* CORNFIELD (north-east): wide paths, no collision on stalks. One low wagon in the corn as a platform. */
    P('corn_wagon', 'prop', 21.0, -14.5, 1.8, 1.0, 1.1, { group: 'corn', major: false, solid: true })
  ];

  /* solid walls (x,z centre, hw/hd half-extents, y0..y1 height). Barn: W 14, D 10, walls 6 m high, front door opening x -20..-14 under a
     lintel at 4.8 m. Shed: back + two sides 3.7 m high, open to the south. Matches render/kahler.js exactly. */
  const walls = [
    { id: 'barn_back', x: -17, z: -18.5, hw: 7.0, hd: .2, y0: 0, y1: 6.0 },
    { id: 'barn_west', x: -24, z: -13.5, hw: .2, hd: 5.0, y0: 0, y1: 6.0 },
    { id: 'barn_east', x: -10, z: -13.5, hw: .2, hd: 5.0, y0: 0, y1: 6.0 },
    { id: 'barn_front_w', x: -22, z: -8.5, hw: 2.0, hd: .2, y0: 0, y1: 6.0 },
    { id: 'barn_front_e', x: -12, z: -8.5, hw: 2.0, hd: .2, y0: 0, y1: 6.0 },
    { id: 'barn_lintel', x: -17, z: -8.5, hw: 3.0, hd: .2, y0: 4.8, y1: 6.0 },
    { id: 'shed_back', x: 19.5, z: 8.6, hw: 4.7, hd: .15, y0: 0, y1: 3.7 },
    { id: 'shed_west', x: 14.9, z: 12.0, hw: .15, hd: 3.4, y0: 0, y1: 3.7 },
    { id: 'shed_east', x: 24.1, z: 12.0, hw: .15, hd: 3.4, y0: 0, y1: 3.7 }
  ];

  /* silo body: solid below the maintenance deck so players cannot walk through the tank */
  const blockers = [{ id: 'silo_body', x: -6.5, z: -17, r: 2.0, top: 4.1 }];

  /* 8 spawn points, ordered; ellipse rx 15 / rz 12 (standard) and rx 12 / rz 9.4 (compact), all on flat farmyard ground */
  function spawns(rx, rz) {
    const out = [];
    for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * Math.PI * 2; out.push({ id: 'spawn_' + (i + 1), x: +(Math.sin(a) * rx).toFixed(2), z: +(Math.cos(a) * rz).toFixed(2) }); }
    return out;
  }
  /* 8 elevated respawn drop points (the fighter falls onto the farmyard under respawn invulnerability) */
  function respawns(rx, rz) {
    const out = [];
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; out.push({ id: 'drop_' + (i + 1), x: +(Math.sin(a) * rx).toFixed(2), y: 8, z: +(Math.cos(a) * rz).toFixed(2) }); }
    return out;
  }

  /* destructible decorations. `collides`: also a platform id above (removed together). Barn / silo / shed are never destructible. */
  const props = [
    ...[-24, -19, -14, -9, -4, 1, 6, 11, 16, 21].map((x, i) => ({ id: 'fence_s' + i, kind: 'fence', x, z: 21.8, hw: 2.4, hd: .2, hp: 1, v: i > 0 && i < 9 ? undefined : 's' })),
    ...[-14, -8, -2].map((z, i) => ({ id: 'fence_w' + i, kind: 'fence', x: -26.6, z, hw: .2, hd: 2.8, hp: 1, v: 's' })),
    { id: 'crate_a', kind: 'crate', x: -12.0, z: 15.5, hw: .5, hd: .5, hp: 1 },
    { id: 'crate_b', kind: 'crate', x: 9.5, z: -14.4, hw: .5, hd: .5, hp: 1 },
    { id: 'barrel_a', kind: 'barrel', x: -4.5, z: 18.2, hw: .45, hd: .45, hp: 1 },
    { id: 'barrel_b', kind: 'barrel', x: 4.5, z: -16.4, hw: .45, hd: .45, hp: 1 },
    { id: 'barrel_c', kind: 'barrel', x: 12.5, z: 17.2, hw: .45, hd: .45, hp: 1 },
    { id: 'loosebale_a', kind: 'loosebale', x: 9.0, z: 5.5, hw: .9, hd: .9, hp: 2 },
    { id: 'loosebale_b', kind: 'loosebale', x: -8.5, z: -4.8, hw: .9, hd: .9, hp: 2 },
    { id: 'scarecrow_a', kind: 'scarecrow', x: 17.5, z: -8.0, hw: .5, hd: .5, hp: 1 },
    { id: 'scarecrow_b', kind: 'scarecrow', x: 22.5, z: -16.5, hw: .5, hd: .5, hp: 1 },
    { id: 'sign_a', kind: 'sign', x: 0, z: -18.8, hw: .6, hd: .2, hp: 1 },
    { id: 'sign_b', kind: 'sign', x: 26.0, z: 8.0, hw: .6, hd: .2, hp: 1, v: 's' },
    { id: 'pallet_a', kind: 'pallet', x: 3.5, z: 17.8, hw: .8, hd: .8, hp: 1 },
    { id: 'pallet_b', kind: 'pallet', x: -3.0, z: -15.0, hw: .8, hd: .8, hp: 1 },
    /* destructible platform props: break together with the matching platform */
    { id: 'pallet_stack', kind: 'pallet', x: -13.5, z: 17.4, hw: 1.1, hd: 1.1, hp: 2, platform: 'pallet_stack' },
    { id: 'crate_stack', kind: 'crate', x: -9.5, z: 17.8, hw: 1.0, hd: 1.0, hp: 2, platform: 'crate_stack' },
    { id: 'bale_ne', kind: 'baleprop', x: 14.5, z: -9.5, hw: 1.2, hd: 1.2, hp: 3, platform: 'bale_ne' },
    { id: 'bale_nw', kind: 'baleprop', x: -15.5, z: .5, hw: 1.2, hd: 1.2, hp: 3, platform: 'bale_nw' },
    { id: 'bale_se', kind: 'baleprop', x: 15.5, z: .5, hw: 1.2, hd: 1.2, hp: 3, platform: 'bale_se' },
    { id: 'bale_sw', kind: 'baleprop', x: -9.5, z: 11.5, hw: 1.2, hd: 1.2, hp: 3, platform: 'bale_sw' }
  ];

  /* ---- Farm Chaos hazards (OFF by default). Lanes are fixed data chosen by seeded randomness, NEVER by fighter positions. ---- */
  const hazards = {
    tractor: { id: 'tractor', name: 'Runaway tractor', lane: { x0: -34, z0: 5.5, x1: 34, z1: 5.5, width: 2.4 }, speed: 0.11, warn: 120, damage: 16, knockback: 11, lift: 5.5, stun: 24, markedPath: true, audio: 'hz_tractor' },
    bales: { id: 'bales', name: 'Rolling hay bales', lanes: [{ x: -7, z0: -26, z1: 26 }, { x: 7, z0: 26, z1: -26 }, { x: 0, z0: -26, z1: 26 }], width: 1.3, speed: 0.15, warn: 100, damage: 9, knockback: 8, lift: 4, stun: 16, audio: 'hz_bale' },
    sprinkler: { id: 'sprinkler', name: 'Crop sprinkler', zones: [{ x: 15, z: -12 }, { x: 12, z: -4 }], radius: 3.4, life: 360, warn: 90, slip: { accel: .45, decel: .3 }, damage: 0, audio: 'hz_sprinkler' },
    hay: { id: 'hay', name: 'Falling hay', zones: [{ x: -13, z: -5.5 }, { x: -9, z: -6 }, { x: -17, z: -6 }], radius: 2.2, warn: 110, fall: 22, damage: 8, knockback: 7, lift: 6, stun: 14, audio: 'hz_hay' },
    runaway: { id: 'runaway', name: 'Runaway trailer', lane: { x0: -22, z0: 21, x1: 8, z1: -10, width: 2.0 }, speed: 0.13, warn: 130, damage: 14, knockback: 10, lift: 5, stun: 22, audio: 'hz_trailer' }
  };
  const farmFrequency = { low: 2400, normal: 1500, high: 840 };   // frames between hazard starts (40 s / 25 s / 14 s)

  /* ---- ultimate integration metadata ---- */
  const ultimates = {
    vehicleLanes: [                       // entry -> exit paths for vehicle ultimates (Neon PT Cruisers, Aqua stunt vehicle, Fall marchers)
      { id: 'lane_ew_n', from: { x: -31, z: -7 }, to: { x: 31, z: -7 }, width: 3.2, clear: 4.5 },
      { id: 'lane_ew_s', from: { x: 31, z: 6 }, to: { x: -31, z: 6 }, width: 3.2, clear: 4.5 },
      { id: 'lane_ns_c', from: { x: 2, z: 26 }, to: { x: 2, z: -26 }, width: 3.2, clear: 4.5 },
      { id: 'lane_ns_e', from: { x: 11, z: -26 }, to: { x: 11, z: 26 }, width: 3.2, clear: 4.5 }
    ],
    npcSpawns: [                          // summoned NPCs / marchers / decoys appear on open ground, never on platforms or props
      { x: -10, z: 0 }, { x: 10, z: 0 }, { x: 0, z: -8 }, { x: 0, z: 8 }, { x: -16, z: 6 }, { x: 16, z: -3 }
    ],
    npcNavAreas: [                        // walkable open areas for NPC navigation (rect: x,z,hw,hd)
      { id: 'farmyard', x: 0, z: 0, hw: 14, hd: 10 }, { id: 'north_yard', x: 2, z: -13, hw: 8, hd: 4 }, { id: 'south_yard', x: 0, z: 15, hw: 9, hd: 4 }
    ],
    projectileImpactAreas: [               // large projectiles (beans cannon, vomit, sandstorm) land here; ground, away from structures
      { id: 'centre', x: 0, z: 0, r: 9 }, { id: 'north', x: 0, z: -12, r: 5 }, { id: 'south', x: 0, z: 13, r: 5 },
      { id: 'west', x: -17, z: 2, r: 4 }, { id: 'east', x: 17, z: 0, r: 4 }
    ],
    environmentZones: [                    // where a temporary ultimate environment (Clear's bathroom, Gold's sandstorm eye) may be placed
      { id: 'centre', x: 0, z: 0, r: 8 }, { id: 'east_yard', x: 12, z: -1, r: 5 }, { id: 'west_yard', x: -12, z: 1, r: 5 }
    ],
    largeCharacterClearance: 2.0,          // radius around any large form that must be free of platforms (Grey rage form, etc.)
    groundImpactPoints: [{ x: 0, z: 0 }, { x: -9, z: 0 }, { x: 9, z: 0 }, { x: 0, z: -9 }, { x: 0, z: 9 }],
    destructionZones: [                    // where ultimates are allowed to break scenery
      { id: 'yard', x: 0, z: 0, r: 22 }
    ],
    cinematicCameras: [                    // ultimate cutscene camera anchors (clear of barn / silo / trees)
      { id: 'south_high', x: 0, y: 7, z: 20, lookAt: { x: 0, y: 1, z: 0 } }, { id: 'east_high', x: 24, y: 7, z: 0, lookAt: { x: 0, y: 1, z: 0 } }
    ]
  };

  const cameraObstructors = [              // boxes that fade when between the camera and a fighter
    { id: 'barn_walls', x: -17, z: -13.5, hx: 7, hz: 5, y0: 0, y1: 8.2 },
    { id: 'silo_body', x: -6.5, z: -17, hx: 2.1, hz: 2.1, y0: 0, y1: 11 },
    { id: 'shed', x: 19.5, z: 12, hx: 4.6, hz: 3.6, y0: 0, y1: 4.4 },
    { id: 'tractor', x: -19, z: 14.5, hx: 2.6, hz: 1.5, y0: 0, y1: 3.4 },
    { id: 'corn', x: 21, z: -14.5, hx: 7, hz: 8.5, y0: 0, y1: 2.6, soft: true },
    { id: 'trees_n', x: 0, z: -29, hx: 28, hz: 3, y0: 0, y1: 14, soft: true }
  ];

  const lighting = {
    default: 'late_afternoon',
    presets: { late_afternoon: { sun: 0xffd9a0, intensity: 1.05, azimuthDeg: 235, elevationDeg: 28, ambient: 0xbfd4ff, ambientIntensity: .55, sky: 0x8fc4ff, fog: 0xe9d9bd, fogNear: 60, fogFar: 190, haze: .5 } },
    futureVariants: ['morning', 'noon', 'golden_hour', 'overcast', 'dusk']       // same map, different time of day (not implemented)
  };
  const audio = {
    music: 'kahler_country_rock',          // synthesised placeholder: acoustic + electric guitar, bass, drums, subtle banjo
    ambience: ['wind', 'birds', 'corn_rustle', 'distant_tractor', 'cows', 'chickens'],
    footsteps: { ground: 'gravel', porch: 'wood', loft: 'wood', roof: 'metal', silo: 'metal' },
    impacts: ['hay', 'metal', 'wood', 'barn_door'],
    hazardCues: ['hz_tractor', 'hz_bale', 'hz_sprinkler', 'hz_hay', 'hz_trailer'],
    ultimateOverride: 'duck_arena_music'
  };
  const assets = [                          // placeholder asset references (all procedural in the browser build)
    { id: 'SM_Barn_Red', kind: 'staticmesh', nanite: true }, { id: 'SM_Silo', kind: 'staticmesh', nanite: true }, { id: 'SM_EquipmentShed', kind: 'staticmesh', nanite: true },
    { id: 'SM_Tractor_Green', kind: 'staticmesh', nanite: true }, { id: 'SM_HayBale_Round', kind: 'staticmesh', instanced: true }, { id: 'SM_HayBale_Square', kind: 'staticmesh', instanced: true },
    { id: 'SM_CornStalk', kind: 'foliage', instanced: true, wind: true }, { id: 'SM_Pine', kind: 'foliage', instanced: true }, { id: 'SM_Maple', kind: 'foliage', instanced: true },
    { id: 'SM_Fence_Wood', kind: 'staticmesh', destructible: true }, { id: 'SM_Crate', kind: 'staticmesh', destructible: true }, { id: 'SM_Barrel', kind: 'staticmesh', destructible: true },
    { id: 'SM_Scarecrow', kind: 'staticmesh', destructible: true }, { id: 'SM_Pallet', kind: 'staticmesh', destructible: true }, { id: 'SM_Sign_Farm', kind: 'staticmesh', destructible: true },
    { id: 'LS_Kahler_Terrain', kind: 'landscape' }, { id: 'NS_Dust', kind: 'niagara' }, { id: 'NS_Leaves', kind: 'niagara' }, { id: 'NS_Birds', kind: 'niagara' }
  ];
  const intro = {                           // match intro flyover (skippable); the browser plays it as a camera path
    frames: 330, titles: { name: 'KAHLER FARMS', location: 'CADILLAC, MICHIGAN' },
    shots: [
      { t: 0, from: [-40, 20, 60], to: [-25, 14, 40], look: [0, 3, 0], note: 'countryside, over the hills' },
      { t: 80, from: [30, 10, -45], to: [16, 8, -30], look: [18, 2, -14], note: 'cornfield and silo' },
      { t: 160, from: [-8, 9, 22], to: [-22, 8, 6], look: [-17, 4, -13], note: 'the red barn' },
      { t: 240, from: [-10, 8, 28], to: [0, 6, 22], look: [0, 1, 0], note: 'the farmyard, fighters at their spawns' }
    ]
  };

  function makeArena(size) {
    const S = SIZES[size], v = size === 'compact' ? 'c' : 's';
    const keep = o => !o.v || o.v === v;
    const plats = platforms.filter(keep);
    const rx = size === 'compact' ? 12 : 15, rz = size === 'compact' ? 9.4 : 12;
    const ps = props.filter(keep).filter(p => !p.platform || plats.some(q => q.id === p.platform)).map(p => {
      if (p.id.indexOf('fence_s') === 0) return Object.assign({}, p, { z: S.hz - 1.2 });
      if (p.id.indexOf('fence_w') === 0) return Object.assign({}, p, { x: -(S.hx - 1.4) });
      return p;
    });
    const A = {
      id: 'kahler_farms', name: 'Kahler Farms', location: 'Cadillac, Michigan', size, variant: S.name,
      description: 'Somewhere in the peaceful countryside of Cadillac, Michigan, an ordinary family farm becomes the battleground for thirteen extraordinary idiots. Watch out for flying hay bales, runaway PT Cruisers, and whatever else the llamas decide to unleash.',
      units: 'metres',
      rect: { hx: S.hx, hz: S.hz }, blast: { x: S.hx + S.blast, z: S.hz + S.blast, top: 42 }, killY: -14,
      radius: Math.min(S.hx, S.hz) - 2, spawnRing: rx,                               // legacy inscribed circle (all radius-based abilities stay on valid ground)
      stepUp: .55,
      respawn: { x: 0, y: 8, z: 0 },
      spawns: spawns(rx, rz), respawns: respawns(rx * .55, rz * .55),
      platforms: plats, blockers, walls: walls.filter(w => Math.abs(w.x) - w.hw < S.hx && Math.abs(w.z) - w.hd < S.hz),
      majorPlatforms: plats.filter(p => p.kind === 'structure' && p.major !== false && !p.destructible && p.top >= 1.0 && p.hd >= 1.0),
      props: ps, hazards, farmFrequency, ultimates, cameraObstructors, lighting, audio, assets, intro,
      players: { min: 2, max: 8, recommended: S.players }, hazardsDefault: 'off',
      centralYard: { x: 0, z: 0, hw: 10, hd: 8 },                                  // kept free of permanent obstacles
      indicators: { warnDist: 4.5, edgeFence: true },
      visuals: { theme: 'kahler' }
    };
    return Object.freeze(A);
  }

  LR.kahler = { SIZES, platforms, walls, props, hazards, scaleHint: 80 / 56, makeArena };
  LR.arenas.register('kahler_farms', Object.freeze({
    id: 'kahler_farms', name: 'Kahler Farms', location: 'Cadillac, Michigan', selectable: true,
    radius: 21, killY: -14, spawnRing: 15, respawn: { x: 0, y: 8, z: 0 }, platforms: [], visuals: { theme: 'kahler' },
    build: makeArena
  }));
})();
