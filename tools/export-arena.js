/* Arena export:  node tools/export-arena.js [outDir]      (default dist/arena)
   Loads ONLY the pure layers and writes engine-neutral JSON for the Unreal Engine 5 build of Arena 01 (Kahler Farms):
     kahler_farms.standard.json / kahler_farms.compact.json   the portable arena configuration in METRES with sim axes (x east, y up, z south):
         id, display name, location, dimensions, playable + knockout boundaries, spawns, respawn drops, platforms (+ dimensions), blockers, destructible props,
         hazard definitions, vehicle lanes, NPC spawn / nav areas, projectile impact + environment zones, camera positions + obstructors, lighting, audio refs, asset refs
     kahler_farms.ue5.json   the same placements converted for UE5: centimetres, UE axes, and the Blueprint class each entry becomes
   CONVERSION (documented in KAHLER_FARMS_DESIGN.md):  UE.X = sim.x * 100,  UE.Y = sim.z * 100,  UE.Z = sim.y * 100   (metres -> centimetres).
   Swapping the y and z axes turns the sim's right-handed (x east, y up, z south) frame into Unreal's left-handed Z-up frame, so nothing is mirrored.
   Yaw: a ground-plane direction (dx, dz) in the sim becomes the UE yaw atan2(dz, dx) in degrees (0 = +X, turning towards +Y). */
const fs = require('fs'), path = require('path');
const { load } = require('../tests/harness.js');
const LR = load();
const clean = v => JSON.parse(JSON.stringify(v));
const CM = 100;
const P3 = (x, y, z) => [+(x * CM).toFixed(1), +(z * CM).toFixed(1), +(y * CM).toFixed(1)];            // sim (x,y,z) m -> UE (X,Y,Z) cm
const yawDeg = (dx, dz) => +(Math.atan2(dz, dx) * 180 / Math.PI).toFixed(2);                              // direction in the ground plane -> UE yaw (0 = +X, towards +Y)

function ue5(A) {
  const R = [], add = (cls, id, o) => R.push(Object.assign({ class: cls, id }, o));
  add('BP_ArenaManager', 'ArenaManager', { dataAsset: 'DA_KahlerFarms', map: 'L_KahlerFarms', note: 'owns spawn selection, respawn choice, hazards, destruction budget, ultimate zones' });
  A.spawns.forEach((s, i) => add('BP_ArenaSpawnPoint', s.id, { index: i, location: P3(s.x, 0, s.z), yaw: yawDeg(-s.x, -s.z), faces: 'arena centre' }));
  A.respawns.forEach(s => add('BP_ArenaSpawnPoint', s.id, { respawn: true, location: P3(s.x, s.y, s.z) }));
  add('BP_KnockoutVolume', 'KO_Blast', { kind: 'box (inverted: anything OUTSIDE is knocked out)', extentsCm: [A.blast.x * CM, A.blast.z * CM, A.blast.top * CM / 2], location: P3(0, A.blast.top / 2, 0), killZCm: A.killY * CM });
  add('BP_RecoveryBoundary', 'Rim', { kind: 'rect', halfExtentsCm: [A.rect.hx * CM, A.rect.hz * CM], note: 'walkable ground ends here; drives the RECOVER / DANGER HUD warnings' });
  A.platforms.forEach(p => add('StaticMeshActor+BoxCollision', p.id, { group: p.group, kind: p.kind, oneWay: true, location: P3(p.x, p.top - .2, p.z), extentsCm: [p.hw * CM, p.hd * CM, 20], topCm: p.top * CM, destructible: !!p.destructible }));
  (A.blockers || []).forEach(b => add('StaticMeshActor+CapsuleCollision', b.id, { location: P3(b.x, b.top / 2, b.z), radiusCm: b.r * CM, halfHeightCm: b.top * CM / 2 }));
  A.props.forEach(p => add('BP_DestructibleFarmProp', p.id, { propKind: p.kind, location: P3(p.x, 0, p.z), extentsCm: [p.hw * CM, p.hd * CM], hitPoints: p.hp, linkedPlatform: p.platform || null, chaos: 'GeometryCollection; fracture on heavy hit / explosion / slam / vehicle / launched-body impact' }));
  Object.values(A.hazards).forEach(h => add('BP_FarmHazard', h.id, { name: h.name, warnFrames: h.warn, audio: h.audio, damage: h.damage, knockback: h.knockback, lift: h.lift, stun: h.stun, speedCmPerFrame: h.speed ? h.speed * CM : null, radiusCm: h.radius ? h.radius * CM : null }));
  const lane = (id, a, b, w, extra) => add('BP_VehiclePath', id, Object.assign({ splineCm: [P3(a.x, 0, a.z), P3(b.x, 0, b.z)], widthCm: w * CM }, extra || {}));
  A.ultimates.vehicleLanes.forEach(v => lane(v.id, v.from, v.to, v.width, { clearCm: v.clear * CM, use: 'ultimate vehicles / marchers' }));
  const hz = A.hazards; lane('hz_tractor', { x: hz.tractor.lane.x0, z: hz.tractor.lane.z0 }, { x: hz.tractor.lane.x1, z: hz.tractor.lane.z1 }, hz.tractor.lane.width, { use: 'Farm Chaos tractor (marked path)' });
  lane('hz_runaway', { x: hz.runaway.lane.x0, z: hz.runaway.lane.z0 }, { x: hz.runaway.lane.x1, z: hz.runaway.lane.z1 }, hz.runaway.lane.width, { use: 'Farm Chaos runaway trailer' });
  hz.bales.lanes.forEach((l, i) => lane('hz_bales_' + i, { x: l.x, z: l.z0 }, { x: l.x, z: l.z1 }, hz.bales.width * 2, { use: 'Farm Chaos rolling bales' }));
  A.ultimates.npcSpawns.forEach((n, i) => add('BP_UltimateSpawnZone', 'npc_spawn_' + i, { zone: 'npcSpawn', location: P3(n.x, 0, n.z), radiusCm: 150 }));
  A.ultimates.npcNavAreas.forEach(n => add('NavMeshBoundsVolume', 'nav_' + n.id, { location: P3(n.x, 1, n.z), extentsCm: [n.hw * CM, n.hd * CM, 200] }));
  A.ultimates.projectileImpactAreas.forEach(n => add('BP_UltimateSpawnZone', 'impact_' + n.id, { zone: 'projectileImpact', location: P3(n.x, 0, n.z), radiusCm: n.r * CM }));
  A.ultimates.environmentZones.forEach(n => add('BP_UltimateSpawnZone', 'env_' + n.id, { zone: 'temporaryEnvironment', location: P3(n.x, 0, n.z), radiusCm: n.r * CM }));
  A.ultimates.destructionZones.forEach(n => add('BP_UltimateSpawnZone', 'destroy_' + n.id, { zone: 'destruction', location: P3(n.x, 0, n.z), radiusCm: n.r * CM }));
  A.ultimates.cinematicCameras.forEach(c => add('CineCameraActor', 'cam_' + c.id, { location: P3(c.x, c.y, c.z), lookAtCm: P3(c.lookAt.x, c.lookAt.y, c.lookAt.z) }));
  A.cameraObstructors.forEach(o => add('BP_CameraObstructionVolume', o.id, { location: P3(o.x, (o.y0 + o.y1) / 2, o.z), extentsCm: [o.hx * CM, o.hz * CM, (o.y1 - o.y0) * CM / 2], soft: !!o.soft, note: 'dither-fade / hide meshes tagged with this id when between camera and a fighter' }));
  A.intro.shots.forEach((s, i) => add('LevelSequence', 'intro_shot_' + i, { startFrame: s.t, fromCm: P3(s.from[0], s.from[1], s.from[2]), toCm: P3(s.to[0], s.to[1], s.to[2]), lookAtCm: P3(s.look[0], s.look[1], s.look[2]), note: s.note }));
  return { units: 'centimetres', axes: 'UE.X = sim.x, UE.Y = sim.z, UE.Z = sim.y (left-handed, Z-up)', arenaId: A.id, map: 'L_KahlerFarms', dataAsset: 'DA_KahlerFarms', placements: R };
}
function build() {
  const KF = LR.arenas.get('kahler_farms'), std = clean(KF.build('standard')), cmp = clean(KF.build('compact'));
  return { standard: std, compact: cmp, ue5: { standard: ue5(std), compact: ue5(cmp) } };
}
if (require.main === module) {
  const out = path.resolve(process.argv[2] || path.join(__dirname, '..', 'dist', 'arena')), b = build(); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'kahler_farms.standard.json'), JSON.stringify(b.standard, null, 1)); fs.writeFileSync(path.join(out, 'kahler_farms.compact.json'), JSON.stringify(b.compact, null, 1));
  fs.writeFileSync(path.join(out, 'kahler_farms.ue5.json'), JSON.stringify(b.ue5, null, 1));
  console.log('wrote kahler_farms.standard.json (' + b.standard.platforms.length + ' platforms), kahler_farms.compact.json (' + b.compact.platforms.length + '), kahler_farms.ue5.json (' + b.ue5.standard.placements.length + ' placements) to ' + out);
}
module.exports = { build, ue5 };
