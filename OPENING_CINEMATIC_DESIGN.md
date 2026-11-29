# The Llama Games: Llama Royale — Opening Cinematic Design

Schneeburg Gaming · a division of Schneeburg Industries · design for `LS_Opening_Master`.

> **Prototype vs production.** The browser build plays a **working storyboard**: the real Kahler Farms set, the real fighter models and their real ultimate animations, staged by a data timeline, with overlay name reveals, subtitles, wipes and a synthesised score. Every **set, prop, bespoke animation and VFX listed under "Final shot"** (the nuclear lab, police cruiser, lawn chair, exam room, surveillance room …) is **production work for Unreal Engine 5** and does **not** exist in the browser. Nothing here has been seen on real graphics hardware or heard on real speakers yet.

## 1. Structure and timing

Single source of truth: `src/config/cinematic.js` → exported as `OPENING_CINEMATIC_TIMELINE.json` (`node tools/export-cinematic.js`).

| Part | Sequence | Length |
|---|---|---|
| Studio introduction (Schneeburg Industries, Schneeburg Gaming) | `LS_StudioIntroduction` | 4.1 s, before the cinematic |
| Kahler Farms opening | `LS_KahlerFarmsOpening` | 4.2 s |
| 13 character introductions | `LS_Intro_*` | 2.25 s each (Green 2.55 s, Grey 2.9 s) = 30.2 s |
| Final battle montage | `LS_FinalBattleMontage` | 4.4 s |
| Final group shot | `LS_FinalGroupShot` | 3.4 s |
| Title reveal | `LS_TitleReveal` | 2.7 s |
| **Total after the logos** | `LS_Opening_Master` | **44.9 s** |

Order: Neon, Black, Blue, Orange, Gold, Red, Green, White, Aqua, Ice, Grey, Blank, Fall.
Each introduction: entrance (0 – 30 %), **name reveal** at 30 % with a hit on the score, **freeze-frame** 320 ms at 45 %, payoff, **transition** in the last 260 ms that the next shot uncovers in its first 200 ms. Grey and Green are longer for their metal breakdowns.

## 2. Shot-by-shot storyboard

### 1. FARM — `LS_KahlerFarmsOpening` (0.00 s → 4.20 s, 4.20 s)
- **Final shot:** Black, then SCHNEEBURG GAMING PRESENTS over a sweeping aerial of Cadillac countryside: corn, woods, the red barn, silo, equipment, hay, golden light. CADILLAC, MICHIGAN / KAHLER FARMS. The camera dives toward the farmyard; a distant guitar chord breaks the calm.
- **On-screen text:** SCHNEEBURG GAMING PRESENTS (0.15 s–1.70 s); CADILLAC, MICHIGAN / KAHLER FARMS (2.00 s–3.90 s)
- **Camera:** aerial crane from 34 m high, 56 m out, diving to 6 m over the farmyard (FOV 48→52)
- **Audio:** music `intro_riff`; SFX `amb_kahler_wind`, `sfx_cine_distant_chord`
- **Transition out:** White flash
- **Browser prototype:** Aerial-to-ground camera move over the browser Kahler Farms with location titles; a quiet clean-guitar riff that a power chord interrupts at 3.6 s.

### 2. NEON LLAMA — `LS_Intro_NeonLlama` (4.20 s → 6.45 s, 2.25 s)
- **Final shot:** Neon Llama on the hood of a neon-green PT Cruiser strikes an electric-guitar power chord; a green shockwave throws hay bales into the air; PT Cruisers race past the camera. Freeze on the strike.
- **Environment:** Kahler Farms farmyard, PT Cruiser
- **Name reveal:** NEON LLAMA at 0.68 s into the shot; freeze-frame 320 ms at 1.01 s
- **Dialogue (voice only):** “Fuck Crocs, Fuck Lettuce, P.T. Cruisers attack!” (the character’s established ultimate line; voice asset `vo_cine_neon`)
- **Animations:** `AS_Neon_PowerChord_Hood`
- **Props:** `SM_PTCruiser_NeonGreen`, `SM_HayBale`
- **VFX:** `NS_GuitarShockwave`, `NS_ElectricSparks`
- **Camera:** the character’s cutscene camera (front, 6.4 → 2.4 m, lateral 1.1, height 1.7) plus a slow push-in
- **Audio:** music `first_chord`; SFX `sfx_cine_power_chord`, `sfx_cine_car_passby`
- **Transition out:** Expanding neon-green ring wipe
- **Browser prototype:** Neon on the farmyard in front of the barn, his real ultimate animation (guitar + PT Cruiser call), freeze on the strike, green shockwave wipe.

### 3. BLACK LLAMA — `LS_Intro_BlackLlama` (6.45 s → 8.70 s, 2.25 s)
- **Final shot:** Black Llama wakes from a nap beside a ladder in a dark nuclear lab, sees a deer outside the window, looks irritated, draws his flaming sword and slashes straight at the camera.
- **Environment:** Nuclear laboratory (industrial, warning lights)
- **Name reveal:** BLACK LLAMA at 0.68 s into the shot; freeze-frame 320 ms at 1.01 s
- **Dialogue (voice only):** “NKJ Avengers Assemble!” (the character’s established ultimate line; voice asset `vo_cine_black`)
- **Animations:** `AS_Black_WakeUp`, `AS_Black_DrawSword`, `AS_Black_CameraSlash`
- **Props:** `SM_Ladder`, `SM_LabWindow`, `SK_Deer`
- **VFX:** `NS_SwordFlames`, `NS_WarningLights`
- **Camera:** the character’s cutscene camera (front, 6.5 → 5.2 m, lateral 0.8, height 1.8) plus a slow push-in
- **Audio:** music `build_1`; SFX `sfx_cine_sword_ignite`, `sfx_cine_sword_slash`
- **Transition out:** Diagonal flaming slash wipe
- **Browser prototype:** Black in front of the silo with his real ultimate animation, orange/green warning-light tint, a flaming slash wipe.

### 4. BLUE LLAMA — `LS_Intro_BlueLlama` (8.70 s → 10.95 s, 2.25 s)
- **Final shot:** Police lights flash across the farmyard; Blue Llama steps out of his cruiser, eats a bite of baked beans, pulls his baton and charges as beans explode across the screen. A brief uniform-loss gag (cartoon censor bar / boxer shorts).
- **Environment:** Farmyard at dusk, police cruiser
- **Name reveal:** BLUE LLAMA at 0.68 s into the shot; freeze-frame 320 ms at 1.01 s
- **Dialogue (voice only):** “It's bean time!” (the character’s established ultimate line; voice asset `vo_cine_blue`)
- **Animations:** `AS_Blue_ExitCar`, `AS_Blue_EatBeans`, `AS_Blue_BatonCharge`, `AS_Blue_UniformRip`
- **Props:** `SM_PoliceCruiser`, `SM_BeanCan`, `SM_Baton`
- **VFX:** `NS_PoliceStrobe`, `NS_BeanBurst`
- **Camera:** the character’s cutscene camera (front, 6.2 → 5 m, lateral 0.6, height 1.6) plus a slow push-in
- **Audio:** music `build_1`; SFX `sfx_cine_siren`, `sfx_cine_can_open`, `sfx_cine_bean_splat`
- **Transition out:** Brown bean splats cover the screen
- **Browser prototype:** Blue on the farmyard with his real ultimate animation, red/blue strobe tint, a bean-splat wipe.

### 5. ORANGE LLAMA — `LS_Intro_OrangeLlama` (10.95 s → 13.20 s, 2.25 s)
- **Final shot:** Orange Llama relaxes in a lawn chair, cracks a beer, drinks, chuckles; a huge orange portal opens behind him and alternate Oranges (cowboy, firefighter, astronaut, construction worker) step out; he stands and punches at the camera.
- **Environment:** Lawn chair in the farmyard
- **Name reveal:** ORANGE LLAMA at 0.68 s into the shot; freeze-frame 320 ms at 1.01 s
- **Dialogue (voice only):** “Hold my beer...” (the character’s established ultimate line; voice asset `vo_cine_orange`)
- **Animations:** `AS_Orange_LawnChair`, `AS_Orange_CrackBeer`, `AS_Orange_Chuckle`, `AS_Orange_CameraPunch`
- **Props:** `SM_LawnChair`, `SM_BeerCan`, `SK_OrangeVariants`
- **VFX:** `NS_DannyversePortal`, `NS_DimensionalDistortion`
- **Camera:** the character’s cutscene camera (front, 6.4 → 5 m, lateral 0.7, height 1.5) plus a slow push-in
- **Audio:** music `build_2`; SFX `sfx_cine_can_open`, `sfx_cine_portal_open`
- **Transition out:** Orange swirl iris
- **Browser prototype:** Orange with his real ultimate animation (can, chug, laugh, portal opening, variants emerging), dimensional-ripple wipe.

### 6. GOLD LLAMA — `LS_Intro_GoldLlama` (13.20 s → 15.45 s, 2.25 s)
- **Final shot:** Gold Llama waits in an absurdly long queue, checks the time, exhales vapour; the camera circles as he raises his stylised rifle; wind rises and the world vanishes into a golden sandstorm.
- **Environment:** An absurdly long queue
- **Name reveal:** GOLD LLAMA at 0.68 s into the shot; freeze-frame 320 ms at 1.01 s
- **Dialogue (voice only):** “How many kids you got, bitch?” (the character’s established ultimate line; voice asset `vo_cine_gold`)
- **Animations:** `AS_Gold_CheckWatch`, `AS_Gold_Vape`, `AS_Gold_RaiseRifle`
- **Props:** `SK_QueueCrowd`, `SM_Vape`, `SM_GoldRifle`
- **VFX:** `NS_VapourCloud`, `NS_Sandstorm`
- **Camera:** the character’s cutscene camera (front, 6.8 → 4.8 m, lateral 0.6, height 1.7) plus a slow push-in; orbit around Gold
- **Audio:** music `build_2`; SFX `sfx_cine_vape_exhale`, `sfx_cine_sandstorm`
- **Transition out:** Gold sand sweep
- **Browser prototype:** Gold with his real ultimate animation, golden tint and a swirling sand wipe.

### 7. RED LLAMA — `LS_Intro_RedLlama` (15.45 s → 17.70 s, 2.25 s)
- **Final shot:** Red Llama watches a wall of sports broadcasts, jumps up and throws balls of yarn at the camera shouting the line; montage of flying sports gear, beer and a cartoon corn eruption.
- **Environment:** Living room wall of TVs (sports)
- **Name reveal:** RED LLAMA at 0.68 s into the shot; freeze-frame 320 ms at 1.01 s
- **Dialogue (voice only):** “I’m gonna yarn your turnips!” (line from the cinematic brief; voice asset `vo_cine_red`)
- **Animations:** `AS_Red_WatchTV`, `AS_Red_YarnThrow`
- **Props:** `SM_TVWall`, `SM_YarnBall`, `SM_SportsGear`
- **VFX:** `NS_RedTrails`, `NS_CornEruption`
- **Camera:** the character’s cutscene camera (front, 7 → 4.6 m, lateral 0.5, height 1.8) plus a slow push-in
- **Audio:** music `drive`; SFX `sfx_cine_yarn_whoosh`, `sfx_cine_corn_pop`
- **Transition out:** A ball of yarn flies at the lens
- **Browser prototype:** Red with his real ultimate animation (corn), red motion streaks, a flying-yarn wipe.

### 8. GREEN LLAMA — `LS_Intro_GreenLlama` (17.70 s → 20.25 s, 2.55 s)
- **Final shot:** Green Llama finishes a beer, finds the can empty, his hands shake; crash zoom to his face; he launches forward on fart propulsion leaving a green trail across the farm. Heavy-metal breakdown.
- **Environment:** Farmyard
- **Name reveal:** GREEN LLAMA at 0.77 s into the shot; freeze-frame 320 ms at 1.15 s
- **Dialogue (voice only):** “GOY BLAST!” (the character’s established ultimate line; voice asset `vo_cine_green`)
- **Animations:** `AS_Green_Drink`, `AS_Green_Shake`, `AS_Green_Propulsion`
- **Props:** `SM_BeerCan`
- **VFX:** `NS_GreenTrail`, `NS_GasCloud`
- **Camera:** the character’s cutscene camera (front, 6.2 → 4.4 m, lateral 0.6, height 1.7) plus a slow push-in; crash zoom at 35–50 %
- **Audio:** music `breakdown_green`; SFX `sfx_cine_can_crush`, `sfx_cine_fart_boost`
- **Transition out:** Green gas cloud fills the screen
- **Browser prototype:** Green with his real ultimate animation (the Goy Blast), crash zoom, green-cloud wipe. Score drops into the first breakdown.

### 9. WHITE LLAMA — `LS_Intro_WhiteLlama` (20.25 s → 22.50 s, 2.25 s)
- **Final shot:** White Llama sits among empty triple IPA cans, drinks, notices something, stands and smashes the table; wood flies at the camera in slow motion; a close-up of his dirty fingers as he readies to fight.
- **Environment:** Wooden table with empty triple IPA cans
- **Name reveal:** WHITE LLAMA at 0.68 s into the shot; freeze-frame 320 ms at 1.01 s
- **Dialogue (voice only):** “I'M GONNA SMASH THIS FUCKING TABLE!” (the character’s established ultimate line; voice asset `vo_cine_white`)
- **Animations:** `AS_White_Drink`, `AS_White_TableSmash`, `AS_White_FingerCloseup`
- **Props:** `SM_WoodTable`, `SM_IPACan`
- **VFX:** `NS_WoodDebris`, `NS_ImpactWhite`
- **Camera:** the character’s cutscene camera (front, 5.6 → 4.6 m, lateral 0.5, height 1.6) plus a slow push-in
- **Audio:** music `drive`; SFX `sfx_cine_table_smash`
- **Transition out:** A plank flies at the lens
- **Browser prototype:** White with his real ultimate animation (the table smash), slow-motion freeze, flying-plank wipe.

### 10. AQUA LLAMA — `LS_Intro_AquaLlama` (22.50 s → 24.75 s, 2.25 s)
- **Final shot:** In his tire shop Aqua Llama lights cartoon dynamite and tosses it behind him; the blast launches him into flips that end in the seat of a stunt car, which hits a ramp and flies over the camera.
- **Environment:** Tire shop
- **Name reveal:** AQUA LLAMA at 0.68 s into the shot; freeze-frame 320 ms at 1.01 s
- **Dialogue (voice only):** “HIGHWAY TO HELL!” (the character’s established ultimate line; voice asset `vo_cine_aqua`)
- **Animations:** `AS_Aqua_LightDynamite`, `AS_Aqua_BlastFlips`, `AS_Aqua_CarLanding`
- **Props:** `SM_TireStack`, `SM_Dynamite`, `SM_StuntCar`, `SM_Ramp`
- **VFX:** `NS_Explosion_Cartoon`, `NS_TireSmoke`
- **Camera:** the character’s cutscene camera (front, 6.2 → 5 m, lateral 0.6, height 1.7) plus a slow push-in
- **Audio:** music `drive`; SFX `sfx_cine_fuse`, `sfx_cine_explosion`, `sfx_cine_tire_screech`
- **Transition out:** White tire smoke
- **Browser prototype:** Aqua by the tractor with his real ultimate animation (Highway to Hell), tire-smoke wipe.

### 11. ICE LLAMA — `LS_Intro_IceLlama` (24.75 s → 27.00 s, 2.25 s)
- **Final shot:** An empty exam room with a sign: THE DOCTOR IS OUT. Beat. Ice Llama teleports in in medical clothing, checks his clipboard, draws a giant cartoon syringe; his pager beeps; he vanishes again.
- **Environment:** Empty exam room, sign THE DOCTOR IS OUT
- **Name reveal:** ICE LLAMA at 0.68 s into the shot; freeze-frame 320 ms at 1.01 s
- **Dialogue (voice only):** “SORRY, BOYS. I CAN'T MAKE IT.” (the character’s established ultimate line; voice asset `vo_cine_ice`)
- **Animations:** `AS_Ice_TeleportIn`, `AS_Ice_Clipboard`, `AS_Ice_Syringe`, `AS_Ice_PagerVanish`
- **Props:** `SM_ExamRoom`, `SM_DoctorOutSign`, `SM_Syringe_Cartoon`, `SM_Pager`
- **VFX:** `NS_TeleportIce`
- **Camera:** the character’s cutscene camera (front, 6 → 4.6 m, lateral 0.5, height 1.6) plus a slow push-in
- **Audio:** music `stop_start`; SFX `sfx_cine_teleport`, `sfx_cine_pager`
- **Transition out:** Ice-blue sparkle iris
- **Browser prototype:** Ice by the shed with his real ultimate animation (The Doctor Is Out), icy tint, teleport-sparkle wipe.

### 12. GREY LLAMA — `LS_Intro_GreyLlama` (27.00 s → 29.90 s, 2.90 s)
- **Final shot:** Grey Llama in firefighter gear, socks half off, drinks milk to heavy metal; someone chews loudly; the music cuts; slow push-in, eye twitch; he transforms into the grey rage monster and roars, synced to the heaviest breakdown; ground-shattering impact.
- **Environment:** Fire station break room
- **Name reveal:** GREY LLAMA at 0.87 s into the shot; freeze-frame 320 ms at 1.30 s
- **Dialogue (voice only):** “CAN YOU STOP?” (the character’s established ultimate line; voice asset `vo_cine_grey`)
- **Animations:** `AS_Grey_MilkIdle`, `AS_Grey_EyeTwitch`, `AS_Grey_Transform`, `AS_Grey_Roar`
- **Props:** `SM_MilkGlass`, `SM_Headphones`
- **VFX:** `NS_RageTransform`, `NS_GroundCrack`
- **Camera:** the character’s cutscene camera (front, 6.4 → 4.4 m, lateral 0.3, height 1.7) plus a slow push-in
- **Audio:** music `breakdown_grey`; SFX `sfx_cine_chewing`, `sfx_cine_rage_roar`, `sfx_cine_ground_slam`
- **Transition out:** White flash + screen crack
- **Browser prototype:** Grey with his real ultimate animation (Misophonia transformation). The score cuts to silence on the chewing, then the biggest breakdown on the roar; shockwave-crack wipe.

### 13. BLANK LLAMA — `LS_Intro_BlankLlama` (29.90 s → 32.15 s, 2.25 s)
- **Final shot:** Blank Llama tunes a spreadsheet among RPG gear and beer bottles; a calculation error pops; smash-cut to a bathroom where a floating shelf is slightly crooked; he rips it off the wall and toiletries fly.
- **Environment:** Desk of spreadsheets, RPG gear, green bottles -> a bathroom with a crooked floating shelf
- **Name reveal:** BLANK LLAMA at 0.68 s into the shot; freeze-frame 320 ms at 1.01 s
- **Dialogue (voice only):** “WHO PUT THESE FUCKING SHELVES HERE?” (the character’s established ultimate line; voice asset `vo_cine_blank`)
- **Animations:** `AS_Blank_Typing`, `AS_Blank_ErrorReact`, `AS_Blank_ShelfRip`
- **Props:** `SM_Desk`, `SM_Monitor`, `SM_FloatingShelf`, `SM_BathroomSet`
- **VFX:** `NS_SpreadsheetCells`, `NS_WoodDebris`
- **Camera:** the character’s cutscene camera (front, 6.2 → 4.2 m, lateral 0.35, height 1.6) plus a slow push-in
- **Audio:** music `drive`; SFX `sfx_cine_keyboard`, `sfx_cine_error_beep`, `sfx_cine_shelf_rip`
- **Transition out:** Spreadsheet #ERROR cell expands
- **Browser prototype:** Blank with his real ultimate animation (The Shelving Incident), floating-cell overlay and an expanding #ERROR wipe.

### 14. FALL LLAMA — `LS_Intro_FallLlama` (32.15 s → 34.40 s, 2.25 s)
- **Final shot:** In a cabin surveillance room full of camera feeds, Fall Llama spots a pixelated rule-breaker, explodes, grabs a megaphone and barks orders as a column of fictional uniformed followers marches behind him with llama / autumn-leaf / camera banners (exaggerated comedy, no real extremist imagery).
- **Environment:** Cabin surveillance room
- **Name reveal:** FALL LLAMA at 0.68 s into the shot; freeze-frame 320 ms at 1.01 s
- **Dialogue (voice only):** “WHO THE FUCK IS NAKED AT MY PARENTS’ CABIN?!” (the character’s established ultimate line; voice asset `vo_cine_fall`)
- **Animations:** `AS_Fall_WatchMonitors`, `AS_Fall_Rage`, `AS_Fall_Megaphone`
- **Props:** `SM_MonitorWall`, `SM_Megaphone`, `SK_FollowerCrowd`, `SM_Banner_LlamaLeafCamera`
- **VFX:** `NS_ScanLines`, `NS_StampImpact`
- **Camera:** the character’s cutscene camera (front, 6 → 4.4 m, lateral 0.35, height 1.6) plus a slow push-in
- **Audio:** music `march`; SFX `sfx_cine_megaphone`, `sfx_cine_march`, `sfx_cine_stamp`
- **Transition out:** RULE VIOLATION stamp
- **Browser prototype:** Fall with his real ultimate animation, autumn tint, scan-lines, and a giant RULE VIOLATION stamp wipe.

### 15. MONTAGE — `LS_FinalBattleMontage` (34.40 s → 38.80 s, 4.40 s)
- **Final shot:** All thirteen converge on the central farmyard. Rapid cuts: guitar, flaming sword, beans, Orange variants, sandstorm, yarn, Green rocketing past, White hurling furniture, Aqua car stunt, Ice teleporting between fighters, Grey transforming, Blank hurling a shelf, Fall commanding followers. Near-misses and rivalry beats, brief slow motion.
- **Camera:** a cut every 330 ms to the next fighter, close front three-quarter, slight push
- **Audio:** music `full_metal`; SFX `sfx_cine_whoosh_cut`
- **Transition out:** White flash
- **Browser prototype:** All thirteen fighters in the farmyard; a 0.33 s cut to each in turn as they fire a real ability (ability, ranged or special), then everyone brawls.

### 16. GROUP — `LS_FinalGroupShot` (38.80 s → 42.20 s, 3.40 s)
- **Final shot:** All thirteen posed in one composition in front of the barn and silo, camera pulling back. A PT Cruiser launches through the background, a huge explosion, everyone charges; freeze one frame before the collision on the final musical hit.
- **Camera:** slow pull-back from 5.5 m to 13 m in front of the barn
- **Audio:** music `final_impact`; SFX `sfx_cine_explosion_big`, `sfx_cine_car_passby`
- **Transition out:** White flash
- **Browser prototype:** Two rows of all thirteen in front of the barn, slow pull-back, an explosion at the barn plus PT Cruisers, everyone charges, freeze on the hit.

### 17. TITLE — `LS_TitleReveal` (42.20 s → 44.90 s, 2.70 s)
- **Final shot:** THE LLAMA GAMES / LLAMA ROYALE / LET THE CHAOS BEGIN in white and gold with an impact, dust and debris, metallic light and the final guitar chord; hold; blend into the interactive title screen as the menu theme continues.
- **Camera:** slow pull-back from 5.5 m to 13 m in front of the barn
- **Audio:** music `title_chord`; SFX `sfx_cine_title_impact`
- **Transition out:** into the interactive title screen
- **Browser prototype:** The title lockup slams in over the frozen group shot with a flash and dust; the last chord rings into the title screen.

## 3. Character name reveal specification

- Lower-left third, same position for all thirteen; uppercase condensed (Barlow Condensed 800), cap height ≈ 11 % of the screen, skewed 8°.
- Fill: the character's signature colour (`character.color`; the HUD accent where the body colour is too dark to read, e.g. Black Llama). Thin white outline, dark drop shadow, a short accent bar above that grows in.
- Enters in 180 ms (slide + overshoot) on a score hit with a short white flash (scaled by *Flash intensity*), stays until the shot ends; a 320 ms freeze-frame follows 15 % later.
- No dialogue text on screen: the line is voice-only (catalogued in `VOICE_LINES.json`).
- No biographies or stats during the cinematic.

## 4. Transitions

| Id | Effect | Used after |
|---|---|---|
| `shockwave` | Expanding neon-green ring wipe | Neon Llama |
| `slash` | Diagonal flaming slash wipe | Black Llama |
| `beans` | Brown bean splats cover the screen | Blue Llama |
| `portal` | Orange swirl iris | Orange Llama |
| `sand` | Gold sand sweep | Gold Llama |
| `yarn` | A ball of yarn flies at the lens | Red Llama |
| `cloud` | Green gas cloud fills the screen | Green Llama |
| `debris` | A plank flies at the lens | White Llama |
| `smoke` | White tire smoke | Aqua Llama |
| `teleport` | Ice-blue sparkle iris | Ice Llama |
| `quake` | White flash + screen crack | Grey Llama |
| `error` | Spreadsheet #ERROR cell expands | Blank Llama |
| `stamp` | RULE VIOLATION stamp | Fall Llama |
| `flash` | White flash | farm, montage, group |

## 5. Music — synchronisation

Original score, E minor, **138 bpm** (same key and tempo as the menu theme so the title screen continues naturally). Franchise motif ("The Llama Games theme"): **E – G – A – B – A – G – E – D**, played clean and country-picked over the farm, then as the distorted lead in the drive sections, the montage, and the title tag.

| Time | Cue | What happens |
|---|---|---|
| 0.0 s | `intro_riff` | clean country-rock guitar plays the motif over wind |
| 3.6 s | `distant_chord` | distorted power chord breaks the calm |
| 4.2 s | `first_chord` | Neon — drums enter |
| 6.5–11.0 s | `build_1` → `build_2` | Black, Blue, Orange — rhythm section builds |
| 13.2–15.5 s | `build_2` → `drive` | Gold, Red — full rock, motif lead returns |
| 17.7 s | `breakdown_green` | Green — half-time heavy-metal breakdown, double kicks |
| 20.3–22.5 s | `drive` | White, Aqua |
| 24.8 s | `stop_start` | Ice — stabs and silence, teleport sparkle |
| 27.0 s | `breakdown_grey` | Grey — the music **stops**; chewing; the heaviest breakdown lands on the transformation |
| 29.9 s | `drive` | Blank |
| 32.2 s | `march` | Fall — snare march |
| 34.4 s | `full_metal` | montage — everything, motif in octaves |
| 38.8 s | `final_impact` | riser into the charge … |
| 41.45 s | `final_hit` | the freeze-frame impact chord, then silence |
| 42.2 s | `title_chord` | title: ringing chord + motif tag → menu theme |
| + each name reveal | `name_hit` | crash + low power-chord stab |

Browser: `audio/cinemusic.js` schedules every sixteenth note from **timeline time** (never wall time) and the hits from `LR.cinematic.musicSync`; skipping stops it with a 250 ms fade. The full production brief and AI-generation prompts are in `AUDIO_PRODUCTION_PLAN.md`.

## 6. Dialogue

The cinematic uses the characters' established ultimate lines (from each character definition) as voice lines and subtitles, except Red Llama, whose line is from the brief: "I'm gonna yarn your turnips!". Several established lines contain profanity; that is unchanged. Voice assets `vo_cine_<character>` use the voice profiles in `AUDIO_PRODUCTION_PLAN.md`. No line is shown as on-screen text (design decision, v32); the browser plays no voices yet, so the lines are only catalogued in `VOICE_LINES.json` for recording.

## 7. Playback and accessibility

- Any key, click or controller button skips at once (the score fades in 250 ms). The cinematic never blocks the menu.
- *Play opening cinematic at launch*: **First launch only** (default), Every launch, Never. *Skip all startup screens* skips logos and cinematic. The profile records that it was seen.
- **WATCH OPENING CINEMATIC** on the Credits screen; it returns to Credits.
- Cinematic volume (its own slider), Master volume; no dialogue text; Flash intensity scales every flash (0 = none); Reduced motion replaces moving wipes with fades and removes camera shake.
- Browser rule: sound needs a first input, so the first launch shows **CLICK OR PRESS ANY KEY TO START** before the logos. Unreal has no such gate.

## 8. Unreal Engine 5 implementation

- **Sequences:** `LS_Opening_Master` holds `LS_StudioIntroduction`, `LS_KahlerFarmsOpening`, the 13 `LS_Intro_*`, `LS_FinalBattleMontage`, `LS_FinalGroupShot`, `LS_TitleReveal` as sub-sequences on one shot track, so any introduction can be re-cut or replaced without touching the others. Import start/length from `OPENING_CINEMATIC_TIMELINE.json`.
- **Per introduction:** a CineCameraActor per camera, Camera Cuts track, the character's Skeletal Mesh with the listed animation sequences (Control Rig for hand-keyed comedy beats), Niagara systems from the VFX list, Chaos geometry collections for the table, shelf and hay, an audio track with the score stem and SFX, an event track for the name-reveal widget (`WBP_CinematicNameReveal`); voice SoundWaves without subtitles.
- **Sets:** Kahler Farms level (opening, montage, group shot, Neon / Blue / Green / Grey staging); small dedicated sublevels streamed per shot for the nuclear lab, tire shop, exam room, TV room, desk + bathroom, surveillance room.
- **Look:** Lumen GI and reflections, a cinematic post-process volume per shot (colour grade from the tints above, film grain, chromatic aberration ≤ 0.2, motion blur on), time dilation track for the freeze-frames and slow motion.
- **Playback options:** (a) real time with Sequencer (best quality per-character changes, needs all assets loaded: stream the per-shot sublevels ahead); (b) prerendered with **Movie Render Queue** to `Movies/LlamaRoyale_Opening.mp4` and played with **Media Framework** (MediaPlayer + FileMediaSource on a UMG image; subtitles as a separate track). Choose by visual quality, load time and memory on target hardware; keep both paths so a patch can swap.
- **Skipping:** the subsystem listens for any input (Common UI) and stops the sequence / media; the audio is faded with a SoundMix.
- **Settings:** `openingMode`, `skipStartup`, `cinematicVolume` (SoundClass `SC_Cinematic`), subtitles, flash intensity (post-process material parameter), reduced motion (disable camera shake + use cross-fades).

## 9. AI generation prompts (concept and previsualisation only)

These are for storyboards and placeholders. Final art must match the established character models.

- **Key art / storyboard frame (per character):** "Stylised semi-realistic 3D fighting-game character introduction frame, a humanoid llama character named {NAME} {ONE-LINE ACTION FROM THE STORYBOARD}, {SET}, dramatic {COLOR} rim lighting, shallow depth of field, cinematic 2.39:1 framing, motion blur on the action, bold game-trailer composition, no text, no logos."
- **Group shot:** "Thirteen distinct stylised llama fighters posed in two rows in a farmyard in front of a red barn and grain silo at golden hour, a car flying through the background, an explosion behind the barn, everyone about to charge, epic fighting-game key art, no text."
- **Title backdrop:** "Dust and wood debris frozen mid-air over a dark farmyard at dusk, warm metallic rim light, empty centre for a logo, 16:9, no text."

## 10. Known gaps

1. Prototype sets: everything happens on Kahler Farms; the bespoke environments and props exist only as names.
2. Prototype animation: each introduction is the character's existing ultimate cutscene animation, fast-forwarded to its punchline; the specific beats in the brief (Black waking up, Blue's car, Gold's queue, White's dirty fingers, Ice's pager …) are not animated.
3. The montage is 13 quick cuts of real abilities, not choreographed interactions or rivalries; the group shot has no individual signature poses.
4. No voices in the cinematic yet, and no dialogue text by design. The score is synthesised and is a placeholder for a produced track.
5. Unverified on real hardware: framing (characters may be partly hidden by scenery at some staging spots), lighting, legibility, frame rate, audio mix, sync feel.
