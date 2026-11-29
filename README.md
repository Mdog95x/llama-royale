# The Llama Games: Llama Royale — architecture

Developed and published by Schneeburg Gaming, a division of Schneeburg Industries. *Llama Royale* is the first game of *The Llama Games* franchise. Branding lives in `src/config/branding.js`; menus, startup and persistence are described in `MENU_SYSTEM_DESIGN.md`.

Source lives in `src/` as small modules; `node tools/build.js` bundles them into **one self-contained HTML file**
(`dist/llama-royale.html`) so it can be published as a Claude Artifact or opened by double-click.

```
node tools/build.js            # build the single-file game
node tests/sim.test.js         # 54 headless simulation tests (pure layers only, strict state machine)
node tests/smoke-browser.js    # runs the bundled game against a stand-in THREE + fake DOM
```

## Layers and what each may touch

| Layer | Folder | May use | Must NOT use |
|---|---|---|---|
| **Data** | `config/`, `characters/*/character.js` | nothing (plain objects) | code |
| **Simulation** | `sim/`, `characters/*/abilities.js` | data, registries, seeded RNG | THREE, DOM, `Math.random`, timers |
| **AI** | `ai/` | reads match state, returns an *intent* | mutating the match |
| **Input** | `input/` | DOM, returns an *intent* | mutating the match |
| **Render** | `render/`, `characters/*/visuals.js` | THREE, reads match state + events | mutating the match |
| **UI / Audio** | `ui/`, `audio/` | DOM, reads match state + events | mutating the match |
| **Glue** | `main.js` | everything | game rules |

The pure layers are loaded by the tests in an **empty** VM with `Math.random` poisoned, so the separation is enforced,
not just intended.

### The data flow (one fixed 1/60 s tick)
```
keyboard/mouse ─┐
AI brain ───────┼─►  intents {mx,mz,jump,attackPress,attackDown,shield,dodge,grab,slam,splash,ranged,ultimate,aim}
network (later)─┘                       │
                                        ▼
                         sim.step(match, intents)      ← pure, deterministic, seeded
                                        │
                  match state (plain data) + events[]  ← 'hit','shake','vfx','ability','ko','cutscene_start'...
                          ┌─────────────┼──────────────┐
                       render          UI            audio
```

## One character = one config object
`LR.defineCharacter({...})` (see `characters/neon_llama/character.js`). Every field is optional except `id`/`name`;
missing fields fall back to `core/schema.js` defaults.

| You want to change… | Field |
|---|---|
| name, portrait | `name`, `portrait` |
| model, face photo, hair/beard/tattoo, proportions | `appearance.{model, faceTexture, hair, beard, tattoo, scale, widthMul, props}` |
| height / weight (real world) | `body.{heightIn, weightLb}` |
| speed, acceleration, jump height, double jump, gravity | `stats.{speed, accel, jumpVelocity, jumps, gravityScale}` |
| knockback resistance | `stats.weight`, `stats.knockbackResistance` |
| melee kit (combo, heavy, running, aerial, slam, grab, dodge) | `moves: LR.moveset.standard({damage, combo:[…], override})` — see `docs/GAMEPLAY.md` |
| universal timings (buffers, coyote, hitstun, shield, charge…) | `src/config/balance.js` |
| splash attack (E) | `splash.{ability, damage, radius, cooldown, animation, vfx}` |
| ranged attack (Q) | `ranged.{ability, damage, speed, cooldown, visual}` |
| shield strength / regen | `shield.{max, drain, regen, breakStun}` |
| ultimate | `ultimate.{ability, meterMax, cutscene, vfx, audio, …ability numbers}` |

## Adding the next playable character (no engine changes)

1. **Data** — copy `characters/placeholder_llamas/placeholders.js` (generic kit) or `characters/neon_llama/character.js`
   to `characters/<new_id>/character.js`; change id, name, colour, numbers.
2. **Face** — drop the photo in `assets/faces/<name>.jpg` (440×655 crop), reference it in `appearance.faceTexture.id`.
   The build embeds every file in that folder automatically.
3. **Unique ability?** If the kit fits the generic abilities (`radial_burst`, `projectile`, `charge_burst`),
   you're done. If not, add `characters/<id>/abilities.js` and call `LR.abilities.register('my_ability', {slots:[…], start(){…}, …})`
   — see `neon_llama/abilities.js` for a full custom ultimate with cutscene + emitter + hazards. It only edits plain match data.
4. **Unique look?** Add `characters/<id>/visuals.js` registering any props / poses / projectile meshes the config names
   (`LR.render.props`, `.animations`, `.visuals`). Body poses are procedural (`render/animations.js`, keyed by state + `move.animation`); characters only add custom poses (e.g. `guitar_strum`) and props.
5. **Register the files** in `tools/manifest.js` (data + abilities as `pure`, visuals as `browser`; abilities before the
   character file, visuals after `render/visuals.js`).
6. **Put him in a match** — add `{character:'<id>', controller:'human'|'bot'}` to `config/matchSetup.js` (later: the lobby does this).
7. `node tests/sim.test.js && node tools/build.js`. Validation errors name the exact bad field.

## Unity migration map
| This project | Unity |
|---|---|
| `characters/*/character.js` | `ScriptableObject` per character (same fields) |
| `sim/*` + abilities | plain C# classes (no `MonoBehaviour`), fixed-step in `FixedUpdate` |
| intents | a small struct filled by `PlayerInput` / AI / Netcode |
| events | C# events / `UnityEvent`s |
| `render/*` | prefab + `Animator`; cutscenes → Timeline/Cinemachine |
| `tests/sim.test.js` | port as NUnit tests — they define the exact expected numbers |

## Characters
| id | name | notes |
|---|---|---|
| `neon_llama` | Neon Llama — P.T. Cruisers Attack! | Balanced offensive bruiser. Llama Punch (LMB), Power Chord (E, Momentum-scaled wave), Lettuce Wedge (Q), Croc Toss (G), Guitar Boost (V recovery), Built Different (8% knockback resistance), 24-vehicle ultimate with the King Cruiser (F) |
| `black_llama` | Black Llama — The Atomic Swordsman | flaming sword combo, Critical Mass orb (Q), Living Room Ladder (E), NKJ Avengers Assemble tornado (F); see `docs/GAMEPLAY.md` §7b |
| `blue_llama` | Blue Llama — Officer Overconfident | baton combo, Resisting Arrest grab-spin-throw (heavy), Bean Grenade (Q), Officer Down tackle (E), Riot Shield (RMB), Indecent Exposure passive, Beans of Mass Destruction cannon (F), taunt (T); see `docs/GAMEPLAY.md` §7c |
| `orange_llama` | Orange Llama — Last Call Legend | Barroom Brawler combo, Last Call mug heavy, Crack a Cold One (G, new third ability key), Beer Barrage (Q), Drunken Stumble tackle (E), Liquid Courage (shield), The Chuckle passive + Buzz Meter, Into the Dannyverse (F: portal + 8-12 of 20 profession variants); see `docs/GAMEPLAY.md` §7d |
| `gold_llama` | Gold Llama — Front of the Line | Golden Burst AK-47 bursts (LMB, 30 rounds + reload), Stock Market Crash rifle-butt heavy, Pocket Sand (shield tap), Cloud Chaser vape smoke screen (Q), Back of the Line NPC queue (G), Tactical Retreat slide (E), Professional Line Waiter passive + Queue Meter, The Great Sandstorm (F; says "How many kids you got, bitch?" every time); see `docs/GAMEPLAY.md` §7e |
| `red_llama` | Red Llama — Higher Than Corn | Tall, loud ranged trickster: Yarn Assault 3-hit yarn throws (LMB), Yarn Your Turnips heavy (hold LMB), Turnip Toss (Q), Sports Center random sport (G, with a pre-attack icon), DUI Express cartoon bumper car (E, steerable, also recovery), Yarn Shield (burst on a blocked melee hit), Sports Fanatic passive + Yarn Meter, Higher Than Corn (F: speaker, Creed-style music slot, beer, cartoon corn barrage, Cornpocalypse); see `docs/GAMEPLAY.md` §7f |
| `green_llama` | Green Llama — The Fastest Llama Alive | Fastest high-speed rushdown fighter (speed x1.17, light, short reach). Green Machine 4-hit combo (LMB), Turbo Smash (hold LMB), Turbo Flurry (V), Crop Duster gas dash (Q), Liquid Fuel beer (G), Fart Propulsion aimable air/recovery (E), Gas Counter (tap shield), passive Natural Speed + a GAS meter that builds while he moves fast; ultimate Goy Blast (F): ~7 s of steerable rocket runs that ram foes, with heavy-metal music. Fart mechanics are exclusive to him. |
| `white_llama` | White Llama — The Triple IPA Meltdown | Destructive heavyweight bruiser (speed ≈97% of the roster average, heavy, knockback-resistant). Poopy Fingers 3-hit combo (LMB), Table Smasher (hold LMB; summons and smashes a table), Poopy Finger Flick (Q, non-stacking Disgusted), Triple IPA (G, +25 Rage), Furniture Throw (V — the new fourth ability slot), Table Tackle (E, air-usable), Don't Touch Me (tap shield: counter-grab), passive Questionable Hygiene + a TABLE RAGE meter (cracking table icon); ultimate The Triple IPA Meltdown (F): short cutscene then ~8 s of FULL control with spawning furniture and a warned Hand of Filth finale. No technology anywhere; no fart or corn mechanics. |
| `aqua_llama` | Aqua Llama — Highway to Hell | Explosive aerial daredevil and tire-shop owner (ground speed ≈109% of Neon, the best air mobility and recovery in the roster). Stunt Combo (LMB), Dynamite Delivery (hold LMB), Tire Shop Special (Q), Light Weight (G), Smoke Break (V), Full Send (E, aimed recovery once per airtime), Tire Bounce (tap shield), passive Professional Daredevil + an ADRENALINE speedometer (redline from 75); ultimate Highway to Hell (F): cutscene, a steerable aqua stunt car (~7 s), then the car crashes into a warned area while he bails out. Original rock music (replaceable). Cartoon explosives only; no corn or fart mechanics. |
| `ice_llama` | Ice Llama — The Doctor Is Out | Evasive tactical doctor (ground speed ≈104% of Neon, short validated teleports, strong recovery). Medical Malpractice (LMB), Experimental Injection (hold LMB), Questionable Prescription (Q, next capsule colour shown), Emergency Surgery (G), No-Show (V, cardboard decoy), Called Into Work (E, pager teleport, once per airtime), Second Opinion (tap shield counter), passive Never Around + an ATTENDANCE calendar meter that drains when he hides; ultimate The Doctor Is Out (F): he vanishes, you play a ghost in a hospital of marked hazards, then he arrives with a giant syringe on a warned area. Original music (replaceable). No fart or corn mechanics. |
| `grey_llama` | Grey Llama — Misophonia | Defensive transformation fighter (ground speed ≈105% of Neon). Silent Treatment (LMB), Firefighter's Axe (hold), Fire Hose (Q), Got Milk? (G), Half-Off Socks (V), Emergency Response (E), Fireproof (tap shield), an Irritation meter, and the ultimate Misophonia: a chewing cutscene, a grey rage monster form and The Last Crunch. Audio channels and a reduced-chewing option are in Settings. |
| `blank_llama` | Clear Llama — The Shelving Incident | Precision-based tactical fighter (ground speed ≈98% of Neon). Calculated Assault (LMB), Critical Hit (hold), Spreadsheet Warfare (Q), Grand Exchange (G, fixed-order RPG items), Heineken Break (V), Teleport Tablet (E), Perfectly Calculated (counter), Optimization meter. Ultimate: a drunken rampage through a temporary, non-solid bathroom ending in a warned collapse; reusable Red Llama rivalry system. |
| `fall_llama` | Fall Llama — The Fourth Llama Reich | Authoritarian battlefield controller (ground speed ≈99% of Neon). Because I Said So (LMB), I'm Right (hold), You're On Camera (Q), Cabin Regulations (G), Mandatory Meeting (V), Executive Escort (E, recovery), Actually, You're Wrong (tap shield). Authority meter (surveillance-panel HUD). Ultimate: security-monitor cutscene → ~11 s of full control with warned marching lanes, cameras, signs and a parade float → The Final Decree (a warned stamp). Fictional aesthetic only. |

**Temporary character select:** Esc → *Your llama* → Restart match. (Roster: your pick + the other main llamas (six mains now: Neon, Black, Blue, Orange, Gold, Red; bots rotate through them); stored in localStorage.)
Portable data: `node tools/export-config.js [id|all] [outDir]` writes engine-neutral JSON (stats, abilities, timings, status effects, plus the shared teleport / decoy / status rules) for Unity / Unreal importers. See `UNREAL_MIGRATION.md`.

Match pacing: every pacing / ultimate-charge number lives in `src/config/pacing.js` (`LR.pacing`), generation is centralised in `src/sim/meter.js`, and `npm run pacing -- <preset|json> [matches] [roster]` runs simulated AI battles and prints duration, ultimates per player, time between eliminations, win rates, damage and comeback wins. Unit tests that need the old 1x knockback pass `match.tuning` (see `tests/harness.js`).

New engine hooks added for Blue (all generic): `passive` slot (+ `fighter.mod` speed/attack/resistance), `ratings`/`description`/`tips`, `shield.frontal`/`maxHold`/`counterStun`, heavy `grabMove` with spinning hold and throw-direction fraction bonus, ability `tickState`/`cutsceneEnd`/`detonated`, `sim.spawnZone` slippery zones (`sim.slipAt`), `areaHit` per-target caps, ultimate `armor`, `LR.ui.portraits`, `LR.ui.say`, a `voice` setting, and an `aim` field on intents.

New engine hooks added for Black (all generic, usable by any character): `stats.reach`, `appearance.held` / `mustache` / `shieldColor`, `accent`, `taunt`, `personality.sleepAfter`, `splash.lock`, entity `explode` / `gravity` / ghost entities, `sim.areaHit`, ability `canStart`, hit/slam `fx` tags, and the render registries `attackPoses`, `poseHooks`, `posePost`, `charFx`, `hitFx`, `onEvent` plus `LR.audio.onEvent`.

## Gameplay reference
`docs/GAMEPLAY.md` documents every formula, state transition and frame table needed to recreate the combat in Unity/Unreal.

## Battle HUD
`src/config/hud.js` (design tokens / thresholds / layout rules / settings, PURE) -> `src/hud/model.js` (`LR.hud`, the PURE battle-HUD data model: gameplay events + state in, plain data out) -> `src/ui/battlehud.js` (browser renderer) + `src/audio/hudsounds.js` (synth cues). `node tools/export-hud.js` exports tokens, the 14 `WBP_` widget catalogue and the model shape for Unreal; `node tools/measure-ults.js` regenerates the measured ultimate durations. Tests: `tests/hud.test.js`. See `docs/GAMEPLAY.md` section 8 and `UNREAL_MIGRATION.md` section 4g.

## Arena 01 — Kahler Farms
The only selectable arena (fictional Cadillac, MI farm; 2-8 players; standard or compact size; optional Farm Chaos hazards, off by default). Design, validation matrix and known gaps: `KAHLER_FARMS_DESIGN.md`. Tests: `node tests/kahler.test.js`. Unreal export: `npm run export-arena`.

## Application shell
Startup sequence → title → main menu → mode → match rules → characters → arena → lobby → loading → battle → victory → results. State machine and match configuration: `src/app/model.js` (pure, `tests/menu.test.js`); screens: `src/ui/menu.js`. `window.LR_AUTOSTART = true` before the bundle skips the shell (used by `tests/smoke-browser.js`).

## Controls (central map in `src/config/controls.js`)
WASD move · mouse look · Space jump/double jump · LMB attack (tap combo / hold heavy / sprint run-attack / air aerial) · RMB shield · Shift dodge/air dodge · R grab (R again + direction = throw) · Ctrl or C (in air) slam · Q/E abilities · F ultimate · T taunt (Black Llama) · Tab scoreboard · Esc pause & settings.

## Known limitations
See the final summary in the chat; the short list: no real network layer yet, face is a flat photo projection, no audio assets,
sim is not rollback-ready beyond serialisable state, only one arena, single local human, no controller gameplay input, placeholder studio logos.

## Ultimate music slot (Red Llama's "Higher Than Corn"; Green Llama's "Goy Blast" uses the same slot as `green_ult` with its own original placeholder, replaceable via `assets/music/green_ult.mp3` or `LR.audio.ultMusic.configure('green_ult',{src})`)
A character's ultimate can have a song. The slot id for Red is `red_ult`.
- **No licensed recording is bundled.** The built-in track is an ORIGINAL synthesised placeholder (it contains no Creed melody, riff or lyrics).
- **To use a real, licensed recording:** put it at `assets/music/red_ult.mp3` (or `.ogg`, `.wav`, `.m4a`) and run `npm run build` (it is embedded as a data URI, no network needed), or call `LR.audio.ultMusic.configure('red_ult', { src })` at run time.
- **Volume:** its own setting `LR.settings.ultMusicVolume` (multiplied by the master volume, so Volume 0 still mutes the game). While it plays the normal audio is ducked; it stops when the ultimate ends, the owner is knocked out / eliminated, or the match ends.
