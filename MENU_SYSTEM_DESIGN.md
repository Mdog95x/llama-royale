# The Llama Games: Llama Royale — application, menu and branding design

Developed and published by **Schneeburg Gaming**, a division of **Schneeburg Industries**. Inspired by the Llama Games in Cadillac, Michigan.
Version 0.33.0 (pre-alpha browser prototype). This document covers everything outside the battle: branding, startup, title, menus, selection screens, loading, pause, victory, results, settings, persistence, and the Unreal Engine 5 plan.

> **Honesty note.** Screens were checked by automated tests and by screenshots of the real page in headless Chromium with a stand-in 3D renderer (layout, focus, flow). The 3D backgrounds, the startup cinematic's look, audio, music, controller feel and overall polish are **not** verified. No hands-on playtest has happened; that is planned for after the Unreal migration.

## 1. Branding (`src/config/branding.js` → `dist/config/branding.json`)

| Level | Value |
|---|---|
| Parent company | Schneeburg Industries |
| Gaming division | Schneeburg Gaming — "A Division of Schneeburg Industries" |
| Franchise | The Llama Games (`franchise.games` lists released entries only: `llama_royale`) |
| Game | Llama Royale — full title **The Llama Games: Llama Royale** — tagline **Let the Chaos Begin** |

`LR.branding` is the single source for names, tagline, version, colours, type, window title, credits lines, save-data key and future executable metadata (`LlamaRoyale`, `com.schneeburggaming.thellamagames.llamaroyale`). Screens, credits, loading, pause, results and the exporters read it; nothing else hard-codes the strings. A future franchise game adds an id to `franchise.games` and its own `game` block.

**Logos.** No official Schneeburg Industries or Schneeburg Gaming artwork has been supplied to the project, so both screens use typography placeholders (`logo.asset: null`). The Schneeburg Gaming wordmark is explicitly temporary and is **not** an approved logo. To use the real artwork: put the file under `assets/branding/`, set `logo.asset`; it is shown unaltered (`object-fit: contain`, no recolour, no crop).

Design tokens: background `#10151D`, panels `#242D39`, text `#F4F6F8`, action accent `#FACC15`; Barlow Condensed (web font, with condensed system fallbacks); `LLAMA` white, `ROYALE` gold.

## 2. Application states (`src/config/menu.js`, `src/app/model.js`)

`LR.app` is an explicit state machine; `LR.app.go(app, to)` refuses any transition not in the table. The UI never changes state by itself.

```
startup → studio_intro → game_intro → title → main_menu
main_menu → mode_select → match_config → character_select → arena_select → lobby → loading → arena_intro → match
match ⇄ paused        match → victory → results → (loading | character_select | match_config | arena_select | main_menu)
main_menu → training → loading        main_menu → roster | settings | credits        paused → settings | training | character_select | main_menu
```

Back is defined for every menu screen (`LR.app.backTarget`); Settings returns to wherever it was opened (main menu or pause). Selections are never cleared by going back.

## 3. Startup sequence (≈ 8.5 s, skippable at any moment, "Skip startup cinematics" setting)

| # | Screen | Time | Content |
|---|---|---|---|
| 1 | Schneeburg Industries | 2.0 s | black, slow reveal of the logo (placeholder wordmark), calm low audio swell, fade |
| 2 | Schneeburg Gaming | 2.1 s | gold wordmark punch-in with a light sweep, "A DIVISION OF SCHNEEBURG INDUSTRIES", brighter cue |
| 3a | Presents | 1.5 s | "SCHNEEBURG GAMING PRESENTS" over a slow push-in on a quiet Kahler Farms |
| 3b | Chaos | 1.5 s | white flash; Neon Llama's real ultimate (PT Cruisers) is already in progress, Farm Chaos hazards trigger, six llamas start fighting |
| 3c | Reveal | 1.4 s | THE LLAMA GAMES / LLAMA ROYALE / LET THE CHAOS BEGIN slam in with a rock impact chord |
| 4 | Title | — | title lockup, PRESS ANY BUTTON TO START, studio line bottom-left, version bottom-right |

The cinematic is driven by the real simulation, not a video. Only Neon's ultimate is forced; the other five (Black, Orange, Aqua, Grey, Fall) simply fight. The specific vignettes in the brief (sword raise, beer, megaphone …) are **not** staged. Browsers stay silent until the first input, so the logo cues are usually not heard on a cold start.

## 3a. Opening cinematic (replaces the short farm introduction)
After the two logos the game plays the 44.9 s character-showcase cinematic (all thirteen fighters, montage, group shot, title) — see `OPENING_CINEMATIC_DESIGN.md`. **First launch only** by default (*Play opening cinematic at launch*: first launch only / every launch / never); otherwise the logos lead into a 1.4 s title slam. Skippable at any moment. **WATCH OPENING CINEMATIC** on the Credits screen replays it and returns to Credits. Browser only: the very first screen is "CLICK OR PRESS ANY KEY TO START", because browsers allow sound only after an input. New settings: Cinematic volume (Audio), Play opening cinematic at launch (Gameplay). The profile stores `seenOpening`.

## 3b. Match end, victory ceremony and results
GAME! (TIME! first on a time-out) → the victory ceremony on a podium at Kahler Farms (~11–13 s, any button skips) → the results screen (ranked rows with gold / silver / bronze, expandable details, awards) → VIEW DETAILED STATISTICS (all tracked numbers + career). Placements are authoritative data from `sim/results.js`. Settings: Quick results, Last-place commentary. Full design: `VICTORY_SEQUENCE_DESIGN.md`.

## 4. Screens

| State | Screen | Notes |
|---|---|---|
| `main_menu` | PLAY, TRAINING, CHARACTER ROSTER, SETTINGS, CREDITS, EXIT GAME | left column, description line, logo top-left, studio + version in the footer. Only functional entries. |
| `mode_select` | Free for All, Team Battle (2v2 / 3v3 / 4v4), Duel, Ultimate Mayhem, Custom Battle | all five are implemented in the simulation |
| `match_config` | fighters · rules · advanced (collapsible) · presets | see §5 |
| `character_select` | 13 portraits + RANDOM, live 3D preview, info panel, player cards | see §6 |
| `arena_select` | Kahler Farms card (the list is built from the arena registry; one entry) | name, location, description, players, size, hazards |
| `lobby` | summary, fighter cards, START BATTLE / edit buttons | START is disabled with the reason shown until `LR.matchConfig.validate` returns nothing |
| `loading` | full title, arena, fighters, progress, tip, studio | real steps (create match 35 % → build world 80 % → HUD 100 %); no artificial wait |
| `arena_intro` | existing flyover + KAHLER FARMS / CADILLAC, MICHIGAN + 3-2-1-FIGHT! | skippable; "Skip arena introductions" setting; the simulation (bots included) is frozen until FIGHT! |
| `paused` | RESUME, RESTART MATCH, SETTINGS, RETURN TO CHARACTER SELECTION, RETURN TO MAIN MENU | confirmation before restarting or leaving; the whole simulation stops |
| `victory` | GAME! (1.3 s) → WINNER + name in the character's colour over an orbit shot | skippable |
| `results` | placements, lives, KOs, falls, damage dealt / taken, ultimates, match time, awards | REMATCH (primary), CHANGE CHARACTERS / MATCH RULES / ARENA, RETURN TO MAIN MENU |
| `settings` | Graphics, Audio, Controls, Gameplay, Interface, Accessibility | Apply / Cancel / Restore Defaults; edits a draft |
| `training` | character, opponent, behaviour, difficulty, start damage, instant ultimate, infinite lives, no timer, debug text | also reachable from the pause menu ("Apply and reset") |
| `roster` | all 13 fighters: bio, archetype, stats, abilities with keys, ultimate, resource, rivalries | read from the character definitions |
| `credits` | official credits block + sections, WATCH OPENING CINEMATIC | only true statements; no invented names |
| dialog | EXIT LLAMA ROYALE? etc. | the browser build returns to the title screen (a page cannot close itself) |

## 5. Match configuration (`LR.matchConfig`)

One plain object (`schema: llama-royale.match-config/1`) is edited by every screen and converted by `toSetup()` into what `sim.createMatch` consumes.

- **Slots:** 8, each `human | ai | empty`, with character (or `random`), AI difficulty, team, device, ready. Default: 1 human + 3 AI.
- **Fighter count:** 2–8 (Duel = 2, Team = format × 2). Slots can be switched or emptied within the mode's limits.
- **AI difficulty** per fighter or for all: Easy, Normal, Hard, Expert. It scales decision speed, reaction chance and delay, shielding, grab and heavy use, special / ranged / ultimate use, ultimate range, decoy gullibility and how late an Easy bot starts recovering. **Never damage.** Normal is the unchanged profile.
- **Rules:** lives 1/2/3/4/5/10; duration 3/5/6/8/10/unlimited; ultimate frequency 0/50/100/150/250 %; damage 50–200 %; knockback 50–200 %; hazards Off / Farm Chaos; friendly fire (teams).
- **Advanced:** Farm Chaos frequency, sudden death, respawn delay, respawn invulnerability, destructible props, duplicate characters, meter kept after a lost life, comeback bonus, arena size.
- **Presets:** Standard Battle, Competitive Duel, Llama Games, Absolute Chaos, Custom, plus up to 8 saved presets. Every value stays editable.
- **Teams:** two teams; allies are not targeted by bots or by auto-aim and cannot be hit or grabbed unless friendly fire is on; the match ends when one team is left; on time the team with more total lives (then less total damage) wins, a tie is a draw.

Random character picks are resolved when the battle starts (unique when duplicates are off).

## 6. Character selection

Grid of 13 + RANDOM with portraits from the existing portrait registry (placeholder silhouette where a character has none). Highlighting a tile swaps the 3D preview (a real fighter in the real arena, orbit camera, drag or Q/E to rotate) and the info panel: name, archetype, biography, the eight stat bars (`ratings`), unique mechanic, ultimate. Confirming assigns the character to the slot being edited, readies a human player, and triggers the character's existing **taunt** with its sound.
Player cards along the bottom show number, portrait, character, Human/AI, difficulty, device, team and ready state; clicking a card edits that slot. Randomize AI, Randomize All, Clear, Ready Up. NEXT is blocked until every human is ready.

Not done: the bespoke confirmation animations of the brief (ignite sword, open beans …) — the existing taunt is used instead; a per-character background and particles in the preview; duplicate-colour variants.

## 7. Settings and persistence

Settings live in one table (`LR.controls.settings`); the screen is generated from `menuConfig.settingsCategories`. Only functional options are shown:

- **Graphics:** rendering resolution, shadows, field of view, camera distance, fullscreen.
- **Audio:** master, music, sound effects, ultimate music, ambient, interface, notification volumes; voice lines on/off; mute when unfocused.
- **Controls:** mouse sensitivity, invert Y, keyboard and mouse rebinding with conflict detection (press the same key again to swap), reset to defaults. HUD prompts follow the bindings.
- **Gameplay:** default AI difficulty, default preset, camera shake, skip startup cinematics, skip arena introductions.
- **Interface:** HUD scale / opacity, damage numbers, cooldowns, names, feed, ultimate announcements, animated menu backgrounds. (No subtitles: spoken lines are audio-only, see `VOICE_LINES.json`.)
- **Accessibility:** reduced motion (static menu cameras, no menu animation), flash intensity, colour-blind HUD, interface text size, high-contrast interface, reduced chewing sounds.

**Save data** (`LR.save`): one JSON document, version 2, under `schneeburg-gaming.the-llama-games.llama-royale.save`: settings, bindings, last character, last match configuration, training options, saved presets. Everything loaded is validated. A version-1 save (`llama-royale-settings-v1`) is read once, migrated and left in place. No account or network is needed.

## 8. Navigation, audio, performance

- Mouse, keyboard (arrows / WASD, Enter / Space, Esc / Backspace) and controller (D-pad / left stick, A, B, Start) share one action dispatch. Focus moves geometrically to the nearest control in the pressed direction; left / right change the value on a stepper row. Prompts switch between keyboard and controller labels.
- Layout uses `1em = 1 % of the game width`, so every screen scales from small windows to 4K; the game area stays 16:9 (letterboxed on ultrawide). Interface text size multiplies it.
- **Music:** one original synthesised rock theme (E minor, 138 bpm: drums, bass, palm-muted rhythm guitar, a bent lead line) runs across all menu screens without restarting; character select, lobby and results add the lead layer. It fades out on loading; the arena's country-rock loop takes over; it returns for victory and results.
- **Sounds:** move, select, back, error, ready, character, launch, loading done, GAME!, victory, plus the three startup cues.
- **Performance:** menus only re-render when something changes; the 3D world is built once and reused between menu scenes; background scenes step at most three simulation frames per rendered frame and are frozen with reduced motion or animated backgrounds off.

## 9. Known gaps (complete list)

1. **One local human.** There is one camera and no gamepad gameplay input; extra human slots are refused with a message. The model already supports several devices and prevents sharing one.
2. **Controller:** menu navigation only. Fighting with a controller, sensitivity, dead zones and vibration are not implemented.
3. **Official logos** not supplied (placeholders).
4. Startup vignettes, per-character confirmation animations and staged menu-background scenes (beans, spreadsheet, queue …) are not built; backgrounds are bots sparring, seen from four drifting cameras.
5. **Graphics options** such as resolution lists, VSync, frame limit, quality presets, anti-aliasing, DLSS / FSR / TSR do not exist in the browser build (listed per category under `ue5` in the config for Unreal).
6. **Voice volume** slider and audio output selection are not available (voice is on/off).
7. **Training:** infinite character resource and hitbox display are not implemented and therefore not shown.
8. Team matches: two teams only; status effects that do not go through the central hit resolver (some slows or zones) may still touch allies; no team-aware spawn placement; no sudden death (a tie is a draw).
9. Victory: no bespoke victory animation or per-character victory music; the winner is shown with an orbit camera. Team wins show the last surviving member.
10. Results show only what the simulation tracks. Awards need a unique leader and a minimum value, so some matches award none.
11. In a phone-sized portrait window the text is too small to read comfortably; the game targets keyboard and mouse.
12. Online play, online slots and a personal (non-pausing) pause menu are architecture notes only.

## 10. Unreal Engine 5 plan

See `UNREAL_MIGRATION.md` § 4i. Exports: `node tools/export-menu.js` → `dist/config/branding.json`, `dist/config/menu.json`.
