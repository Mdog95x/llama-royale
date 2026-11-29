# The Llama Games: Llama Royale — Project Handoff

Paste or attach this file at the start of a new Claude conversation, together with `llama-royale.zip`, so the work can continue where it stopped (browser version v33, 28 November 2026).

## What it is
A 3D Smash-style platform fighter starring 13 characters based on real friends. Developed and published by **Schneeburg Gaming**, a division of **Schneeburg Industries**. The franchise is **The Llama Games**, and this is its first game. Tagline: *Let the Chaos Begin*. The plan:
1. The browser prototype (this project) is the complete, tested rulebook.
2. Migrate to **Unreal Engine 5**. The first hands-on playtest happens only after that.
3. **Online play and a Steam release** come eventually. The legal side waits until the end, but everything must be coded for online and Steam now.

## Characters (playable order)
Neon, Black, Blue, Orange, Gold, Red, Green, White, Aqua, Ice, Grey, Clear and Fall Llama. Every character's data is in `src/characters/<id>/character.js`; abilities, visuals and audio files sit beside it.

## Arena
Kahler Farms, Cadillac, Michigan. It is the only arena. Design: `KAHLER_FARMS_DESIGN.md`.

## How the project works
- `src/` holds the modules. `node tools/build.js` builds one HTML file at `dist/llama-royale.html`. Load order: `tools/manifest.js`.
- **Pure layer:** `sim`, `config`, `ai`, `app`, `arena`, and each character's `character.js` and `abilities.js`. It has no THREE, DOM or `Math.random`, runs at a fixed 60 Hz with seeded randomness, and is deterministic, ready for rollback netcode and a C++ port.
- **Browser layer:** `render`, `ui`, `audio`, `input` and `main.js`.
- **Tests:** run `npm test` for the full chain. These are 21 suites, all passing at v33. `tests/smoke-browser.js` and `tests/menu.test.js` run the bundled game with a stand-in THREE and a fake DOM.
- **Exports:** run `npm run export-arena`, `export-menu`, `export-cinematic`, `export-quotes` and `export-victory`. They produce portable JSON for Unreal.
- The game is published as a private Claude artifact, at version 33. On a new account it has to be republished as a new artifact from `dist/llama-royale.html`.

## Systems built (each has a design doc)
| System | Doc |
|---|---|
| Combat, pacing, characters, AI difficulty, teams | `docs/GAMEPLAY.md`, `README.md` |
| Battle HUD | `UNREAL_MIGRATION.md` §4g |
| Kahler Farms, Farm Chaos hazards (off by default) | `KAHLER_FARMS_DESIGN.md` |
| Branding, startup, menus, match setup, character and arena select, lobby, loading, pause, settings, saves | `MENU_SYSTEM_DESIGN.md` |
| 44.9 s opening cinematic (13 character intros) | `OPENING_CINEMATIC_DESIGN.md`, `OPENING_CINEMATIC_TIMELINE.json` |
| Placements, victory ceremony, results, awards, career stats | `VICTORY_SEQUENCE_DESIGN.md` plus the JSON schemas |
| Audio plan, asset list, voice lines | `AUDIO_PRODUCTION_PLAN.md`, `AUDIO_ASSET_MANIFEST.json`, `VOICE_LINES.json` |
| Unreal migration plan | `UNREAL_MIGRATION.md` |

## Standing decisions and preferences (keep following these)
- **No on-screen text when characters speak.** Lines are audio-only and catalogued in `VOICE_LINES.json`. Names, placements and captions are fine.
- **Code for online and Steam now; legal later.** That means:
  - a deterministic sim where the only thing players send is input
  - one authoritative match-results object
  - store features (achievements, cloud saves) behind one interface
  - real brand names routed through one config so they can be swapped at the end
- **Online plan:** rollback netcode. The sim gets ported to C++ in Unreal, with Blueprints for visuals and UI. Steam lobbies and relay. Probably 2–4 players online, 8 locally.
- **Better graphics and realistic models come in Unreal,** not in the browser. Art style is still to be decided, leaning stylised-realistic.
- **Matthew is often on mobile and cannot playtest.** Never claim visuals, audio or feel are verified. Every report separates what was verified by execution from what is unverified.
- Keep status updates short. Commit to git only when asked.

## Open items
- **Orange Llama camera report:** "after Orange's ultimate the screen didn't refocus." Not reproduced headlessly; waiting for details of what was on screen.
- **Animation style:** questions sent and not yet answered. Overall feel, speed, physical comedy, reference games.
- **Character references:** photos, heights, outfits and props for each friend, to be sent.
- **Music:** real tracks to replace the synth placeholders (menu theme, opening score, battle loop, fanfare, 13 stingers, ultimate songs).
- **Official Schneeburg logos** have not been supplied yet; typography placeholders are in use.
- **Pre-Unreal checklist** was given in chat: back up the project, choose the hardware, learn UE5 basics, vertical slice of Neon vs a dummy, then the C++ sim port and 2-player online over Steam.
- **Known gaps** are listed at the end of each design doc.

## Llama Radio and the soundtrack (added after v33)
- The 14 supplied MP3s are in `assets/soundtrack/`, byte-identical to the originals (the build checks sha256 against `analysis.json`). Titles, order and roles: `src/config/soundtrack.js`. Duration, loudness gain and the victory entry point come from `python3 tools/analyze-soundtrack.py`. To add a track: one row in the config, the file, re-run the analysis.
- One manager, `src/audio/music.js`: Main Theme from the first screen after the click-to-start gate through the title, Retro 8-Bit as the first song at the main menu and through every menu and selection screen, a shuffled playlist of enabled tracks in battle, Main Theme at its climax for victory/results. Llama Radio (`radio` state, main menu) controls it. Settings: mute all, music/sound/voice/announcer/menu/cinematic volumes, Now Playing card, gameplay shuffle. Prefs persist in the save (`radio`).
- The soundtrack is not embedded (84 MB). `dist/soundtrack/` must be published beside the page; the artifact needs two publishes (64 MB limit each).
- UNVERIFIED: how it sounds, and playback in the published page. The opening cinematic is not beat-matched to the Main Theme.

## Session: playtest fixes + GitHub move (Nov 28, 2026)
- Retro 8-Bit Edition is now the main-menu / select-screen song (`src/config/soundtrack.js` contexts).
- "Invisible players at match start": spawn protection used to hide the body every 5 frames (strobe). Now the body stays visible and pulses a soft white emissive (`src/render/renderer.js`). Unverified visually.
- Blue Llama ult "light-blue screen": root cause NOT found. Defensive changes: sphere flash rings render FrontSide only (`src/render/effects.js`), cutscene light overlay `#cutL` is cleared when no cutscene runs (`src/ui/hud.js`). Still need from the owner: which phase it happens in (cutscene / cannon firing / finale / after).
- Repo prepared for GitHub: `.github/workflows/playtest.yml` (npm test + build + GitHub Pages deploy), issue templates, `PLAYTESTING.md`, `CLAUDE.md`. `dist/` is git-ignored (CI rebuilds it).
- Published artifact (older Claude account flow): https://claude.ai/artifact/Dewaz8MFTuh3wPaN4JcWer

## Session: playtest bug fixes + farm collision (Nov 29, 2026)
Tested for the first time in a REAL browser (the owner's desktop app browser pane, RTX GPU) by loading debug builds; `LR.debug` (main.js) exposes match / app / renderer rigs for this.
- Blue Llama "light-blue screen": ROOT CAUSE FOUND AND FIXED. The finale emitted `amount: F.shake` (an object) -> `shock.v` became NaN -> camera position NaN forever -> only the sky colour rendered. Fixed in blue_llama/abilities.js; renderer now ignores non-numeric shake amounts; camera self-heals from any NaN. Regression test: tests/events.test.js (every ultimate + 4-player brawls: all event numbers finite). Confirmed in the real browser: Blue's ultimate repeatedly, camera stays valid.
- "Invisible players": Fall Llama's committee crowd crashed every frame (`body.userData.body` set on the wrong object), and ANY visual exception skipped renderer.render(), freezing the 3D view while HTML name tags kept moving. Fixed the bug, and the renderer now isolates each character / entity / event visual (`guard()` in renderer.js) so one broken effect can't stop the frame. Real-browser sweep of all 13 characters with ultimates: zero visual errors.
- Green Llama no longer has "the shakes" anywhere (trembling poses, cutscene, portrait, victory, docs removed). Superseded by the full lore correction in the ultimate overhaul below.
- "Blank Llama" is now "Clear Llama" in all visible text and docs. The internal id stays `blank_llama` (and file/folder names) so saves and tests keep working.
- White Llama's tables are GLASS (glass tops on steel legs, glass shards, glass-shatter sound, glass portrait, docs). Chairs/stools stay wooden.
- Kahler Farms collision: `walls` (barn walls with a front door gap, shed walls, open to the south), `solid: true` platforms (hay bales, stacks, tractor, trailer, crates, tires, bench, shelf, ladder/silo steps, porch, wagon), and intact props (fence, crate, barrel, sign, scarecrow, loose bale) block walking. Launched fighters crash through props and rebound slightly off walls; projectiles stop at walls (vehicles don't). Bots hop/slide around obstacles (`unstick` in ai/brain.js). Porch/ramps moved to z -7.5, barn hay to x -11.4 / -12.6, shed tire 2 to x 13.6 so routes don't pass through walls. Route-graph validator is wall-aware. KO rate unchanged (headless 4x2-minute bot comparison).
- Still unverified by a human: how the collision FEELS, the glass look and sound.

## Online lobbies, up to 8 players (Nov 29, 2026)
- `src/net/lockstep.js` (pure): lobby model, host-relayed input lockstep (only packed button presses travel), CPU fill, leave -> CPU, version check, checksums every 120 frames, and DESYNC RECOVERY: on a checksum mismatch the host sends that player a full match snapshot (~10 KB, `net.snapshot` / `net.restore` in place), throttled to one per 5 s per player.
- `src/net/netplay.js` (browser): WebRTC via PeerJS 1.5.4 loaded on demand from unpkg/jsDelivr; host peer id `llama-royale-<CODE>`; PeerJS's free public broker introduces players.
- Menu: ONLINE screen (host / join, name, code, invite link `?join=CODE`), online lobby (players, picks, ready, host rules), online pause / results.
- main.js: host steps + broadcasts each frame's bundle; clients step received bundles; worker heartbeat keeps a hidden host tab ticking; clients show "Waiting for the host…" if frames stop.
- Verified: tests/net.test.js (31 checks: 8-player match identical on every machine under latency/jitter, leaving, re-sync, lobby rules). REAL browser test on the owner's PC: host + friend in two tabs over real WebRTC, 4-fighter match with 2 CPUs, both players' inputs moving fighters, no checksum mismatch over ~27 checks.
- NOT yet verified: friends on different networks / different browsers, 8 real players at once, how input delay feels for non-host players (one round trip to the host).

## Combat impact + charged attack overhaul (Nov 29, 2026)
- Central combat stays in `sim.resolveHit` (src/sim/combat.js); all tuning is data in `src/config/balance.js` (`hitstop`, `charge`, `spots`, `critical`, `tech`, `knockback.angleLift/spikeBounce`), overridable per character via `move.charge` / `hit.*`.
- Hitstop by strength (light ~50 ms, medium ~67, heavy ~117, devastating ~167); only attacker + victim freeze; misses get none.
- Knockback: damage %, attack damage, base, scaling, charge, weight, explicit launch angle (`hit.angle`, negative = spike), DI. Ground bounce, wall impact, tech (shield before landing).
- Charged heavies: 1.0 / 1.4 / 1.8 / 2.2x knockback tiers, full at 1.5 s, auto-release, interruptible, reduced movement; weight shapes charge time. Directional heavies from `LR.moveset.directional`: up (JUMP tap while charging), down (SLAM tap), aerial spike (SHIELD+ATTACK in air).
- Hit detection: sweet/sour spots on heavies (`hit.sweet` opt-in elsewhere), intentional multi-hit (`hit.multi`), swept projectile collision, F9 hitbox/hurtbox view.
- Finishing blow (`sim.predictKO` + cooldown 600 frames): longer freeze, lightning, bass hit, screen flash (`#critfx`); off in unit tests via `m.critAt`.
- Audio: synthesized layered SFX library with pitch jitter, stereo panning from screen position, per-category rate limits, charge hum.
- VFX: swing arcs, sparks, shockwaves, dust, smoke trails + speed streaks, hit flash, charge aura (character accent color), scaled by the *Impact effects* setting.
- Tests: tests/combat.test.js (22 checks). Headless 4-bot matches: ~1,775 hits, 66 launches, 10 finishing blows, 31 KOs over 16 minutes. Browser: bot match in the real game ran 16,000+ frames with all new events firing and no errors.
- Balance notes: Gold Llama's headless win rate dropped (3/16, was 8/16); Blue's low win rate is pre-existing. Needs a human balance pass.
- NOT verified: how the effects look and sound, how charging feels.

## Roster moveset overhaul (Nov 29, 2026)
- Shared, data-driven per-character mechanics in `src/sim/identity.js`, configured by `def.combat` (sound, charge, momentum, heat, streak, tick); each character also has `def.profile` (weapon, strengths, weaknesses, 5 ratings, moves) which drives the select / roster moveset sheet. `hit.slow` = brief tangle/slow on a melee hit.
- Per character (new unless noted): Blue Excessive Force charged baton, grab moved to R, slower/heavier. Black Critical Mass, Fallout Wave (Q), Reactor Vent (G, recovery), Meltdown heat, lighter. Orange slower, heaviest, stronger Last Call curve. Gold heavy no longer charges, weaker melee, stronger bullets. Red Turnip Tangle (V), Yarn Whip (run), up/down charged heavies. Green Withdrawal Rage (V), Momentum Strike, no charging. White longer, stronger Table Breaker charge. Aqua faster. Ice Reflex Test (up heavy), injection slow. Grey Five Alarm Smash curve. Neon Final Riff tip sweet spot, Momentum-empowered heavy, more resistance. Clear Rune Scimitar (2 new slashes), Critical Calculation tip sweet spot, Tick Manipulation + Calculated Risk. Fall camera shots (Surveillance Network), Cabin Security (NO TRESPASSING sign: shove + 30% less damage inside).
- Character impact sound signatures (`LR.audio.signatures`), new mechanic sounds/visuals (momentum, ticks, streak, tangle, camera shot, cabin security).
- AI: melee specials are used automatically when in reach; Black's Reactor Vent is his recovery.
- Balance notes (headless bot tournaments, noisy): Black became strong once bots used his vent recovery, so the vent's lift was reduced (h .3, v .24) and Fallout Wave toned to 7.5 dmg / 130 cd. Gold's bot still rarely wins (damage now above the pre-overhaul level). Blue remains the weakest bot (pre-existing).
- Unchanged by design: all ultimates (Neon's already has 24 cruisers, zoom, squeals, horns, siren, final chord).
- NOT verified: feel, look and sound of every new move; the select-screen sheet layout on small screens.

## Ultimate overhaul (Nov 29, 2026)
- Green lore correction (owner): no shaking / trembling / withdrawal / beer-deprivation rage anywhere. The meter is now GAS (builds while he moves fast; internal key still `rage`), Emergency Beer -> Liquid Fuel (+Gas, speed), Withdrawal Rage -> Turbo Flurry, Beerless Breakdown -> Turbo Smash, no-beer voice lines removed, cutscene = chug a cold one + rumble. Goy Blast is now ignition + steerable ROCKET RUNS (rams with hitstop, edge bounce, re-aim pauses) + the warned explosion. Audio: the loud direct-to-speaker fart drone was replaced by a propulsion roar on the normal effects bus.
- Shared: master limiter on all synthesised sound + ultimate songs (recorded soundtrack untouched); `ult_impact` = any ultimate hit of 8.5+ damage gets 9 frames of hitstop, a white flash, a character-coloured shockwave, streaks and a bass boom (`B.hitstop.ultMajor`).
- Scale (visual AND collision together): Black tornado 9.5 pull / 4.4 damage / 11 high, travels faster, separate finalRadius 7.2 (so it can be outrun). Blue cannon x1.55 (barrel 2.9 high), bigger shells/cans/explosions, finale 8. Gold storm tornadoes 2.8, finale 7. Orange portals 3.6. Red cobs 2.1 (visual x1.45), corn piles 1.8. Grey giant x2.5 (body 1.25 / 4.4) and a full-size fire truck (x2.6, hit 5.4). Aqua car x1.3 (hit 2.6). Neon cruisers get underglow, neon strips, spoilers, exhausts, hood scoops; King Cruiser finale radius 8.5.
- Developer: Training -> "Ultimate test mode": meter always full, 3 stationary dummies, arena choice (Kahler Farms / default), `[` `]` switch character in the match.
- Fixed: a move's fire frame skipped by an attack-speed bonus never fired (Green's beer could fail at high Gas).
- Tests: every ultimate x both arenas (activates, cinematic, hits, finishes, control restored, no leftovers, no NaN), simultaneous ultimate pairs, determinism, major-impact hitstop. Unchanged by design: White / Ice / Clear / Fall ultimates (beyond the shared impact layer); Fall's iconography was audited and is fictional.
- NOT done / needs assets: ElevenLabs or other recorded sound effects (no integration or budget available in this environment; all audio is still synthesised), character artwork (none provided yet).
- NOT verified: how any ultimate looks, sounds or feels; the new scale on screen.

