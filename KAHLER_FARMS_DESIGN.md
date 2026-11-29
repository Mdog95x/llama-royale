# The Llama Games: Llama Royale — Arena 01, KAHLER FARMS (Cadillac, Michigan)

A stylised, **fictional** Northern-Michigan family farm. It is not a depiction of any real property.
Sole selectable arena in the vanilla launch (2–8 players, all 13 characters). The old "Floating Island" stays registered only so the existing tests keep running; it is hidden from the map list.

> **Everything here is provisional.** Dimensions, heights, spawn spacing and hazard numbers were sized from the *measured* mobility of the 13 characters
> (`tools/mobility.js`) and checked by simulation. Nothing has been play-felt. Re-tune in Unreal. **Competitive balance, movement feel and visual quality are NOT validated.**

## 1. Files

| What | Where |
|---|---|
| Portable arena data (metres) + `build('standard'│'compact')` | `src/config/kahler_farms.js` |
| Rectangular-arena rules shared by the whole sim (ground, blast zones, step-up, spawns, respawn choice, variants) | `src/sim/arena.js` |
| Destructible scenery (pure) | `src/sim/props.js` |
| Farm Chaos hazards (pure) | `src/sim/farm.js` |
| Validators, nav grid, camera obstruction test, intro path, preview SVG (pure) | `src/arena/tools.js` |
| Browser placeholder scene | `src/render/kahler.js` (+ `renderer.js`, `camera.js` hooks) |
| Music / ambience / footsteps / hazard cues (synth) | `src/audio/farmaudio.js` |
| Map card, size + hazard settings | `src/ui/hud.js` (pause menu), `src/ui/settings.js` |
| Flyover phase of the match intro | `src/hud/model.js`, `src/ui/battlehud.js`, `src/main.js` |
| Tests | `tests/kahler.test.js` (43), `tests/hud.test.js`, `tests/smoke-browser.js` |
| Unreal export | `node tools/export-arena.js` → `dist/arena/*.json` |

## 2. Layout (metres; x east, y up, z south; centre of the farmyard = 0,0)

Standard ground **56 × 46 m** (the spec's provisional 80 × 65 m ×0.7; `LR.kahler.scaleHint` = 1.43 restores it). At 12.6–15.5 m/s top speed an 80 × 65 m floor makes a match mostly running; this size is the starting point for Unreal tuning.
Compact ground **48 × 39 m**, built from the same platform / prop definitions (compact-only edge bale stacks replace the standard ones; spawn ring scaled). `auto` picks compact for 2–3 players, standard for 4–8; the pause menu can force either.

```
 N (z -23)                                    corn  (NE, wide paths, no collision)
   barn (-17,-13.5)  silo (-6.5,-17)     [ x14..28, z-23..-6 ]
   14×10 m, loft 3.6, roof 6.2–7.0
                      central farmyard (free of permanent obstacles)         
   tractor+trailer (-19,15)                                      shed (19.5,12) roof 3.8
 S (z +23)
```

| Structure | Platforms (top, m) | Routes (all verified by simulation with the real movement code) |
|---|---|---|
| Red barn (solid walls, front door x -20..-14) | porch 1.0, loft 3.6, roof south/north 6.2, ridge 7.0 | ramp step 0.5 → porch; hay stacks 1.2 → 2.4 → loft; exterior ladder-stairs 1.2 → 2.4 → loft; loft → roof; silo deck → roof |
| Grain silo | maintenance deck 4.4 (body is a solid cylinder below the deck) | stairs 1.6 → 3.2 → deck; barn roof → deck |
| Equipment shed | roof 3.8; tyre stacks 0.9/1.8, bench 1.1, shelf 2.2 | tyres → roof; bench → shelf → roof; jump + double jump from the ground |
| Tractor area | hood 1.7, cab 3.0, trailer 1.2 | ground → hood → cab; trailer → hood |
| Hay | 4 low bales (1.0), two-tier perimeter stacks (1.2 / 2.4) as edge recovery platforms | single jump |
| Cornfield | wagon 1.1 only; stalks have **no** collision | wide paths 3.0–3.4 m |

Reach limits used by the validators (below every character's measured value): single jump 2.2 m, double jump 4.4 m, horizontal gap 2.5 m, step-up 0.55 m.
Highest standard platform 7.0 m (spec: 6–8 m). Every major elevated area has ≥ 2 independent routes, also after every destructible is removed.

**Collision model.** Raised slabs (hayloft, roofs, silo deck, shed roof) are one-way, top-only platforms. Ramps are stacks of 0.5 m steps (`stepUp`). Everything that stands on the ground is SOLID from the side (`walls` for the barn and shed; `solid: true` platforms for bales, stacks, tractor, trailer, crates, tires, bench, shelf, steps, porch, wagon; intact destructible props): fighters are pushed out along the shortest axis and slide along surfaces, so nothing can trap them (tests check spawns, standable tops and wall-aware routes). Hard-launched fighters crash through props; walls give a small rebound. Projectiles stop at walls; ultimate vehicles do not. The silo tank stays a solid cylinder.

## 3. Boundaries, knockouts, recovery
- Walkable ground is the rectangle; beyond it: grass embankment → ditch → farmland (visual only; no floor in the sim).
- Knockout = blast zone **14 m** beyond the edge on all four sides (compact 12 m), ceiling 42 m, fall line y < −14 — same stock rules as before (`sim.blasted`).
- Perimeter fences, embankment and ditch communicate the edge; intact fence sections block walking (jump over them), but a launched fighter crashes straight through, so they never block a knockout.
- Existing HUD off-screen indicators are untouched; new **RECOVER!** (past the rim) and **DANGER — KO ZONE** (≤ 7 m from the blast boundary) notices + warning sound come from `hud/model.js`.
- Recovery check: all 13 characters return to the farmyard from 2.5 m past the edge with jump + double jump + steering (`tests/kahler.test.js`).

## 4. Spawns and respawns
8 ordered spawn points on an ellipse (standard rx 15 / rz 12; compact rx 12 / rz 9.4), rotated 22.5° so none sits on an axis lane; all on flat ground, ≥ 1 m clear of any platform, facing the centre. Four spawns are at radius 12.5 m and four at 14.6 m (the ellipse) — comparable, **not identical**.
Fewer players use farthest-point subsets (`sim.spawnSet`): 2 players start on opposite sides (> 24 m apart); spacing for 2…8 is ≥ 6 m (tests).
Respawns: 8 elevated (y = 8) drop points over the yard; `sim.pickRespawn` takes the one farthest from living enemies and clear of any active Farm Chaos lane / damaging entity (an ultimate's cars, blasts). Spawn / respawn invulnerability (60 / 150 frames) comes from the existing pacing config.

## 5. Destructibles (limited, mostly visual)
Fence sections, crates, barrels, loose bales, scarecrows, signs, pallets (+ 6 low platform props: bales, pallet stack, crate stack). Break on heavy / finisher / slam / throw / ultimate hits, explosions, slam landings, hard-launched fighters, and moving box-shaped vehicle entities. A destructible *platform* leaves with its prop (per-match platform copy; the shared arena is never mutated). Barn, silo and shed are never props. **No essential route, spawn or recovery depends on any destructible** (the validator removes all of them and re-checks). Browser build: hide mesh + particle burst. Unreal: Chaos geometry collections (§ Unreal).

## 6. Farm Chaos (optional, **off by default**)
Match setting *Farm Chaos hazards*: Off / Low (~40 s) / Normal (~25 s) / High (~14 s); max 2 live at once.

| Hazard | Path | Warning | Effect |
|---|---|---|---|
| Runaway tractor | marked lane z = 5.5, edge to edge, 6.6 m/s | 2 s, striped lane + horn | 16 % dmg, kb 11 |
| Rolling hay bales | 3 fixed N–S lanes, 9 m/s | 1.7 s, striped lane + rumble | 9 %, kb 8 |
| Crop sprinkler | 2 fixed circles near the corn, 6 s | 1.5 s, ring + hiss | slippery ground only |
| Falling hay | 3 fixed circles by the barn | 1.8 s, ring + creak | 8 %, kb 7 |
| Runaway trailer | diagonal lane (tractor area → yard) | 2.2 s, striped lane + rattle | 14 %, kb 10 |

Each has a warning ≥ 1.5 s, an audio cue, a predictable straight path, configurable frequency, and room to avoid (jump, dodge, leave the lane). Lanes come from a **dedicated seeded RNG and fixed data — never from fighter positions**; the schedule is proven identical across different player behaviour. Events: `farm_warn` (the HUD already turns `*_warn` into warnings), `farm_start`, `farm_end`, `farm_impact`; hits go through `sim.resolveHit(m, null, …)` (environmental, credited to nobody).

## 7. Ultimate compatibility
`arena.ultimates` carries: vehicle entry/exit lanes, NPC spawn points, NPC nav areas, projectile impact areas, temporary-environment zones, ground-impact points, destruction zones, cinematic camera anchors and a large-character clearance radius.
- **Verified by execution:** all 13 ultimates run to completion on the standard **and** compact arena in strict mode (no exception, no NaN), end, leave no entity of the owner behind after 25 s, leave the arena's platform list intact, and leave nobody alive outside the blast zone. Ultimate durations are unchanged (`measure-ults --check`).
- The existing ultimates scatter things "inside the island" through `arena.radius`; for this arena `radius` = the **inscribed circle** (21 m standard) so every one of them stays on valid ground. Neon / Ice / Red now choose structures from `sim.majorPlatforms` (barn / silo / shed / tractor structures, never a 0.5 m step).
- **Not wired:** the lane / zone metadata is *data for Unreal*; the existing ultimates do not read it yet. Large-character clearance is validated as data only.

## 8. Camera and readability
Existing third-person camera, plus: pull-back with foe separation on rectangular arenas, collision against the farmyard rim, and **obstruction fade** (barn walls + roof, silo, shed, tractor, corn, treeline fade to 20–45 % while between camera and the local fighter; a fighter standing inside the barn is never obscured by it). Ultimate cutscene cameras are the existing per-character ones.

## 9. Presentation (browser placeholders; unverified visually)
Warm late-afternoon light, blue sky, haze, soft shadows; farmyard dirt/gravel texture with tyre tracks; rolling hills (visual), gravel road, wooden fences, pines + maple/oak with autumn colours, instanced cornfield (stalks bend away from fighters; Red's ultimate makes the corn shudder — cosmetic only), clouds, birds, falling leaves, dust, flag, swinging barn doors, distant cows / sheep / chickens / deer outside every combat area. One lighting preset; time-of-day variants are listed (`lighting.futureVariants`) but **not implemented**.
Audio (synth): original country-rock loop in G (acoustic + electric guitar, bass, drums, quiet banjo), wind, birds, corn rustle, distant tractor, cows, chickens, barn-door creaks; gravel / wood / metal / hay footsteps; wood / metal / hay impacts; one cue per hazard. Arena music has its own volume setting and is lowered during any ultimate (and ducked by an ultimate's own song, then restored).
Cosmetic lines (subtitles only): Aqua Llama near the tractor / tyres; Black Llama about the distant deer.
Match intro: skippable (any key / click) 5.5 s flyover — countryside → cornfield & silo → barn → farmyard — with "KAHLER FARMS / CADILLAC, MICHIGAN" titles, then the existing 3-2-1-FIGHT!.
Map card (pause menu): name, location, top-down preview (generated SVG, not a render), 2–8 players, standard / compact size, hazard setting, description; no placeholder maps.

## 10. Validation summary
| Check | How | Status |
|---|---|---|
| 8 spawns: unique, clear, spaced, balanced radii, centre-facing | static + sim, counts 2…8, both sizes | **verified** |
| Boundaries / KO on 4 sides, above, below; rim; fences don't block | sim | **verified** |
| Recovery from past the edge (13 characters) | sim, jump + double jump + steer | **verified** (one distance only) |
| Platform accessibility — every jump edge, **13 characters**, real movement code, both sizes (> 1 100 trials each) | sim | **verified** |
| ≥ 2 routes to major areas, with and without destructibles | static graph | **verified** |
| Collision: ramps walkable, silo solid + deck walkable, barn open, no traps | sim | **verified** |
| NPC navigation (one connected open region, spawns/areas on it) | grid flood fill | **verified** (data) |
| Vehicle paths cross no tall structure | static | **verified** (data) |
| Camera obstruction | geometric test | **verified** (geometry only; the fade itself is unseen) |
| Ultimates ×13, standard + compact, cleanup, platform integrity | sim, strict | **verified** |
| Destructibles (triggers, per-match isolation, essentials intact) | sim | **verified** |
| Hazards off / on, warnings ≥ 1.5 s, audio ids, lane damage / miss / invulnerability, schedule independent of players | sim | **verified** |
| Player counts 2…8, presets, training, Mayhem | sim | **verified** (no errors; not balance) |
| Visuals, audio, framerate, camera feel, flyover look, movement feel, balance | — | **UNVERIFIED** |

## 11. Known gaps and gameplay issues (honest list)
1. **Balance / feel unvalidated.** The barn roof (6.2–7.0 m) and silo deck are strong high ground with 2 routes each; camping there is possible and untested.
2. **No side collision** on structures (by design, see §2); fighters pass through barn / shed walls and the tractor body at ground level.
3. Roofs are stepped flat slabs matching the collision tops, not real pitched roofs.
4. Spawn advantage: 4 spawns at 12.5 m and 4 at 14.6 m from the centre (ellipse); nearest-platform distances are not equalised.
5. Recovery verified from one distance with basic inputs; character recovery abilities and deeper recoveries were not exercised.
6. Ultimate lane / zone metadata is not consumed by the existing ultimates (see §7); how each ultimate *looks* on the new geometry is unseen.
7. Camera is the existing follow camera with extra zoom — it does not frame all fighters; the `cinematicCameras` anchors are unused in the browser.
8. Performance of the placeholder scene (many boxes, ~5 instanced meshes of foliage, 2 800 corn instances, shadows) is unmeasured, especially on phones.
9. Destruction is flags + particles only; debris physics, hay physics, dust and the sprinkler spray are placeholders.
10. Only one lighting preset; no time-of-day variants. Preview is a generated SVG.
11. Team matches (2v2) have 4 players, so they use the standard size; there is no team-aware spawn assignment.
12. Fixed in v31: hazard hits used the arena's single knockback number where the engine expects a {base, scale} curve, which produced NaN positions (fighters vanished) whenever Farm Chaos hit someone. Now converted in `sim/farm.js`, with a regression test.
13. Hazard avoidability is proven geometrically (lane half-width ≈ 1.7 m, warning ≥ 1.5 s vs 12.6 m/s) — not by feel.

## 12. Unreal Engine 5 notes
See `UNREAL_MIGRATION.md` § 4h (conversion, asset list, Landscape / Nanite / Lumen / Niagara / Chaos / navigation / UMG / Data Assets / replication) and run `node tools/export-arena.js`.
