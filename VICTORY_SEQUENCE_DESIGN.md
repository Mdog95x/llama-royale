# The Llama Games: Llama Royale — Victory Sequence Design

Schneeburg Gaming. Covers the match ending, final placements, the victory ceremony, character reactions, the results and statistics screens, awards and career statistics.

> **Prototype vs production.** Placements, statistics, awards, career data, the ceremony flow, its timing, layout and skipping are implemented and tested. The ceremony's look is a **browser stand-in**: placeholder podium, banner and trophy geometry, and each reaction is approximated by one of the character's existing animations (see "Browser stand-in"). Bespoke celebrations, props and effects are Unreal work. Nothing has been seen on real graphics hardware or heard yet.

## 1. Match end
1. The simulation decides the result in the frame the match ends (`sim/match.js`), then `sim.finalizeResults` writes the authoritative **`m.final`** (`MATCH_RESULTS_SCHEMA.json`). From that frame `sim.step` does nothing, so no later attack, damage, knock-out or hazard can change it.
2. Inputs are disabled, the pointer is released, match audio stops.
3. **GAME!** (1.6 s) over the frozen final frame; the camera pushes toward the **decisive knock-out** (`m.final.decisive`), particles continue in slow motion. Time-limit finishes show **TIME!** first, then GAME! — no knock-out is invented.
4. Victory ceremony (or straight to results with **Quick results**).

## 2. Final placements (`src/sim/results.js`)
Every participant gets exactly one placement, 1st to last (2–8 fighters, duplicates allowed). Competition ranking: ties share a place (1, 2, 2, 4).
| Situation | Rule |
|---|---|
| Stock match | Last standing = 1st; then reverse elimination order; first eliminated = last |
| Same-frame eliminations | Tie (shared placement) |
| Time limit | Standing fighters by lives left, then **lower damage %** (the established tiebreak); eliminated fighters below, by elimination order |
| Time-limit tie → sudden death | Sudden-death winner 1st; sudden-death loser next; fighters removed at the time-up are ordered by the lives / damage they had then |
| Sudden death nobody finishes | The established rule (most damage dealt) names the winner; equal = shared 1st |
| Time-limit tie, sudden death off | Draw: the tied leaders share 1st |
| All humans knocked out | Remaining bots ranked by lives, then damage |
| Self-elimination / environmental elimination | Placed by elimination order like any other; recorded as `selfFalls` / `envFalls`, credited to nobody |
| Teams | Teams ranked (winner; members standing; total lives; damage; last elimination); every member gets the **team** placement; individual stats are shown separately and never change placements |
| Disconnects | Not possible offline today. Online: treat a disconnect as an elimination in that frame (same rules) |
Damage dealt and eliminations **never** override these rules.

## 3. Ceremony (`src/render/ceremony.js`, `src/config/victory.js`)
An isolated presentation match containing only the participants, standing on a podium set built in front of the barn and silo (golden-hour Kahler Farms). Gameplay cannot reach it.

**Set:** three-tier wooden podium with gold / silver / bronze tops and medal plates (tiers widen for shared places and team wins), numbered ground spots for 4th–8th, hay bales, fence, SCHNEEBURG GAMING and THE LLAMA GAMES banners, the golden llama trophy (placeholder: base, cup, llama head), confetti and fireworks (particle bursts).

| Phase | Time | Camera | On screen | Audio |
|---|---|---|---|---|
| GAME! | 1.6 s | push toward the decisive KO | GAME! (TIME! first on a time-out) | `vic_game` / `vic_time` |
| Winner (`LS_Victory_WinnerReveal`) | 3.2 s | close-up on the winner(s) | WINNER / name (team: WINNING TEAM · team name, all members) | character stinger + cheer |
| Podium (`LS_Victory_PodiumReveal`) | 2.6 s | pull back to the three tiers | 2ND / 3RD markers with names | `vic_reveal` |
| Full roster (`LS_Victory_FullRoster`) | 2.6 s | pull back to everyone (framing widens with the count) | numbered placement markers for all | `vic_reveal` |
| Last place (`LS_Victory_LastPlace`) | 2.0 s | close-up of last place | LAST PLACE / name / a rotating caption | sad trombone |
| Champion (`LS_Victory_Master`) | 2.4 s | wide | trophy raised, confetti, fireworks | fanfare + trophy + fireworks |
| Results | — | the ceremony keeps playing behind | results screen | menu theme |
Total 12.8 s after GAME! (10.8 s without the last-place beat). The last-place beat runs only with **Last-place commentary** on. Any button skips to the results at once.

Captions: Better Luck Next Time. · Professional Punching Bag. · Participation Trophy Recipient. · Back to Training. · Farmyard Casualty. · It Was Definitely the Controller. · Skill Issue. · Certified Disaster. Names, placements and captions are the only text; **spoken lines are audio-only** (VOICE_LINES.json).

**Layout:** 1st on the centre tier, 2nd on the left, 3rd on the right, the rest on numbered spots in a row in front; two-fighter matches show 1st and 2nd only. Team wins put the whole winning team on the gold tier.

## 4. Reactions
Four per character: **first**, **second**, **respectable** (3rd to second-to-last), **last**. Two fighters: first + last. Every character's are different; `CHARACTER_VICTORY_PROFILES.json` holds them with asset lists (`DA_CharacterVictoryProfile_*`).

### Neon Llama (stinger: shred)

| Placement | Production reaction | Browser stand-in | Assets |
|---|---|---|---|
| 1st | Jumps onto the podium into an enormous electric-guitar solo; neon-green fireworks erupt behind him; PT Cruisers circle the ceremony; he raises the golden llama trophy overhead. | `ult` | `AS_Neon_Win_GuitarSolo` `AS_Neon_Win_TrophyRaise` `SM_Guitar_Neon` `SM_PTCruiser_NeonGreen` `NS_Fireworks_NeonGreen` `sfx_vic_guitar_solo` `sfx_vic_car_circle` |
| 2nd | Plays one disappointed guitar chord while staring at the winner. | `taunt` | `AS_Neon_Second_SadChord` `sfx_vic_sad_chord` |
| Respectable | Casually plays his guitar and acknowledges the audience. | `taunt` | `AS_Neon_Resp_Strum` |
| Last | Throws his guitar on the ground, kicks a piece of lettuce and storms off toward his PT Cruiser. | `dazed` | `AS_Neon_Last_GuitarThrow` `AS_Neon_Last_StormOff` `SM_Lettuce` `SM_PTCruiser_NeonGreen` `sfx_vic_guitar_clatter` |

### Black Llama (stinger: doom)

| Placement | Production reaction | Browser stand-in | Assets |
|---|---|---|---|
| 1st | Raises his flaming sword; a nuclear-themed glow erupts behind him; he climbs a ladder beside the podium and celebrates from the top. | `ult` | `AS_Black_Win_SwordRaise` `AS_Black_Win_LadderClimb` `SM_FlamingSword` `SM_Ladder` `NS_NuclearGlow` `NS_SwordFlames` `sfx_vic_sword_ignite` |
| 2nd | Crosses his arms while holding his flaming sword. | `idle` | `AS_Black_Second_ArmsCrossed` |
| Respectable | Stands quietly beside his ladder. | `idle` | `AS_Black_Resp_Idle` `SM_Ladder` |
| Last | Notices a deer nearby, becomes irritated, and lies down for a nap. | `sleep` | `AS_Black_Last_DeerGlare` `AS_Black_Last_Nap` `SK_Deer` `sfx_vic_snore` |

### Blue Llama (stinger: siren)

| Placement | Production reaction | Browser stand-in | Assets |
|---|---|---|---|
| 1st | Police sirens; he opens an enormous can of baked beans and raises his baton while beans rain around the podium like confetti. | `ult` | `AS_Blue_Win_BeanCan` `AS_Blue_Win_BatonRaise` `SM_BeanCan_Giant` `SM_Baton` `NS_BeanConfetti` `NS_PoliceStrobe` `sfx_vic_siren` `sfx_cine_can_open` |
| 2nd | Writes the winner a fictional citation. | `taunt` | `AS_Blue_Second_WriteTicket` `SM_CitationPad` |
| Respectable | Casually eats baked beans. | `idle` | `AS_Blue_Resp_EatBeans` `SM_BeanCan` |
| Last | Throws his police hat to the ground and starts removing his uniform (cartoon censor bar). | `dazed` | `AS_Blue_Last_HatThrow` `AS_Blue_Last_UniformRip` `SM_PoliceHat` `SM_CensorBar` `sfx_vic_hat_slap` |

### Orange Llama (stinger: party)

| Placement | Production reaction | Browser stand-in | Assets |
|---|---|---|---|
| 1st | Cracks a beer and chuckles; an orange portal opens behind the podium; alternate Oranges step out and they raise the trophy together. | `ult` | `AS_Orange_Win_CrackBeer` `AS_Orange_Win_GroupTrophy` `SM_BeerCan` `SK_OrangeVariants` `NS_DannyversePortal` `sfx_cine_can_open` `sfx_cine_portal_open` |
| 2nd | Shrugs, opens another beer, chuckles. | `taunt` | `AS_Orange_Second_Shrug` |
| Respectable | Sits in a lawn chair drinking beer. | `taunt` | `AS_Orange_Resp_LawnChair` `SM_LawnChair` |
| Last | Looks at the rankings, laughs, opens another beer and falls backward into his lawn chair - lighthearted, never angry. | `taunt` | `AS_Orange_Last_LaughFall` `SM_LawnChair` `SM_BeerCan` `sfx_vic_chair_creak` |

### Gold Llama (stinger: swagger)

| Placement | Production reaction | Browser stand-in | Assets |
|---|---|---|---|
| 1st | A golden sandstorm surrounds the podium; he emerges through it, raises the trophy and casually exhales vapour. | `ult` | `AS_Gold_Win_EmergeSand` `AS_Gold_Win_Vape` `SM_Vape` `NS_Sandstorm` `NS_VapourCloud` `sfx_cine_sandstorm` `sfx_cine_vape_exhale` |
| 2nd | Looks at the first-place podium as if he has been waiting in line for it. | `idle` | `AS_Gold_Second_WaitingLook` |
| Respectable | Checks his phone and waits patiently. | `taunt` | `AS_Gold_Resp_Phone` `SM_Phone` |
| Last | An enormous queue appears in front of him; he reluctantly joins the back of the line, vaping. | `dazed` | `AS_Gold_Last_JoinQueue` `SK_QueueCrowd` `SM_Vape` |

### Red Llama (stinger: stadium)

| Placement | Production reaction | Browser stand-in | Assets |
|---|---|---|---|
| 1st | Celebrates like a pro athlete winning a championship, throws yarn in the air and shouts the line; a sports-style celebration erupts. *Voice: “I’m gonna yarn your turnips!”* | `ult` | `AS_Red_Win_ChampCelebrate` `AS_Red_Win_YarnToss` `SM_YarnBall` `NS_SportsConfetti` `sfx_vic_air_horn` `sfx_cine_yarn_whoosh` |
| 2nd | Argues with an imaginary referee. | `taunt` | `AS_Red_Second_ArgueRef` |
| Respectable | Checks sports scores and casually throws yarn. | `taunt` | `AS_Red_Resp_Scores` `SM_Phone` `SM_YarnBall` |
| Last | Chugs a beer, gets queasy and cartoonishly vomits corn beside the podium. | `dazed` | `AS_Red_Last_ChugSick` `SM_BeerCan` `NS_CornVomit_Cartoon` `sfx_vic_cartoon_hurl` |

### Green Llama (stinger: metal)

| Placement | Production reaction | Browser stand-in | Assets |
|---|---|---|---|
| 1st | Runs rapid victory laps around the podium, cracks a beer, raises the trophy and launches into the air on fart propulsion to a short metal breakdown. | `ult` | `AS_Green_Win_Laps` `AS_Green_Win_FartLaunch` `SM_BeerCan` `NS_GreenTrail` `NS_GasCloud` `sfx_cine_fart_boost` `mus_vic_metal_breakdown` |
| 2nd | Drinks a beer and gives the winner a friendly nod. | `taunt` | `AS_Green_Second_Cheers` |
| Respectable | Relaxed, drinking beer. | `idle` | `AS_Green_Resp_Drink` `SM_BeerCan` |
| Last | Finds his beer empty; his hands shake; a short, disappointed fart. | `dazed` | `AS_Green_Last_EmptyCan` `AS_Green_Last_Shake` `SM_BeerCan` `sfx_vic_sad_fart` |

### White Llama (stinger: smash)

| Placement | Production reaction | Browser stand-in | Assets |
|---|---|---|---|
| 1st | Chugs a triple IPA, smashes a celebratory wooden table and raises the trophy with his notoriously dirty fingers. | `ult` | `AS_White_Win_Chug` `AS_White_Win_TableSmash` `AS_White_Win_TrophyRaise` `SM_IPACan` `SM_WoodTable` `NS_WoodDebris` `sfx_cine_table_smash` |
| 2nd | Glares at the winner, then smashes a smaller table. | `taunt` | `AS_White_Second_SmallSmash` `SM_WoodTable_Small` `sfx_vic_small_smash` |
| Respectable | Drinks a triple IPA beside the podium. | `idle` | `AS_White_Resp_Drink` `SM_IPACan` |
| Last | Furious, destroys his own placement platform (cosmetic only - nobody else is affected). | `smash` | `AS_White_Last_PlatformSmash` `SM_PlacementBlock_Breakable` `NS_WoodDebris` `sfx_cine_table_smash` |

### Aqua Llama (stinger: stunt)

| Placement | Production reaction | Browser stand-in | Assets |
|---|---|---|---|
| 1st | Drives a stunt car up a ramp over the podium, flips several times, lands beside the trophy; cartoon dynamite explosions and tyre smoke. | `ult` | `AS_Aqua_Win_CarJump` `AS_Aqua_Win_Flips` `SM_StuntCar` `SM_Ramp` `SM_Dynamite` `NS_Explosion_Cartoon` `NS_TireSmoke` `sfx_cine_tire_screech` `sfx_cine_explosion` |
| 2nd | Pulls a celebratory backflip anyway. | `hop` | `AS_Aqua_Second_Backflip` |
| Respectable | Sits on a stack of tyres. | `idle` | `AS_Aqua_Resp_TireSit` `SM_TireStack` |
| Last | Tries to drink a beer, gets queasy and cartoonishly throws up (NOT Red’s corn effect). | `dazed` | `AS_Aqua_Last_Queasy` `SM_BeerCan` `NS_Vomit_Cartoon_Generic` `sfx_vic_cartoon_hurl` |

### Ice Llama (stinger: sparkle)

| Placement | Production reaction | Browser stand-in | Assets |
|---|---|---|---|
| 1st | The gold podium stands empty; comic pause; he teleports in, checks his clipboard, accepts the trophy; his pager beeps; he vanishes again. | `late` | `AS_Ice_Win_TeleportIn` `AS_Ice_Win_Clipboard` `AS_Ice_Win_PagerVanish` `SM_Clipboard` `SM_Pager` `NS_TeleportIce` `sfx_cine_teleport` `sfx_cine_pager` |
| 2nd | Appears briefly, checks his pager, disappears. | `vanish` | `AS_Ice_Second_PagerVanish` `sfx_cine_pager` `sfx_cine_teleport` |
| Respectable | Stands beside a cardboard cutout of himself. | `idle` | `AS_Ice_Resp_Idle` `SM_Cutout_Ice` |
| Last | His position is completely empty except a sign: SORRY, COULDN’T MAKE IT. His name and placement stay visible. Sign: SORRY, COULDN’T MAKE IT. | `absent` | `SM_Sign_CouldntMakeIt` |

### Grey Llama (stinger: metal)

| Placement | Production reaction | Browser stand-in | Assets |
|---|---|---|---|
| 1st | Motionless, neutral, drinks milk; someone chews nearby; he flashes into the rage monster, raises the trophy, turns back and calmly says the line. *Voice: “Cool.”* | `ult` | `AS_Grey_Win_Milk` `AS_Grey_Win_RageFlash` `AS_Grey_Win_TrophyCalm` `SM_MilkGlass` `NS_RageTransform` `sfx_cine_chewing` `sfx_cine_rage_roar` |
| 2nd | Looks at the winner and says the line. *Voice: “Nice.”* | `idle` | `AS_Grey_Second_Look` |
| Respectable | Quietly drinks milk. | `taunt` | `AS_Grey_Resp_Milk` `SM_MilkGlass` |
| Last | Sits down, pulls his socks halfway off and says the line. *Voice: “I’m tired.”* | `sleep` | `AS_Grey_Last_SitSocks` |

### Blank Llama (stinger: office)

| Placement | Production reaction | Browser stand-in | Assets |
|---|---|---|---|
| 1st | Opens a laptop: a spreadsheet of the final results, every cell green; opens a Heineken and centres the trophy perfectly. | `ult` | `AS_Blank_Win_Laptop` `AS_Blank_Win_CentreTrophy` `SM_Laptop` `SM_BeerBottle_Green` `NS_SpreadsheetCells_Green` `sfx_cine_keyboard` `sfx_vic_success_ding` |
| 2nd | Reviews his spreadsheet to find where it went wrong. | `taunt` | `AS_Blank_Second_Review` `SM_Laptop` |
| Respectable | Updates his match statistics, drinks a Heineken. | `idle` | `AS_Blank_Resp_Update` `SM_Laptop` `SM_BeerBottle_Green` |
| Last | His spreadsheet fills with errors; furious, he tears a floating shelf off a temporary bathroom display. | `ult` | `AS_Blank_Last_ErrorRage` `AS_Blank_Last_ShelfRip` `SM_FloatingShelf` `SM_BathroomDisplay` `NS_SpreadsheetErrors` `sfx_cine_error_beep` `sfx_cine_shelf_rip` |

### Fall Llama (stinger: march)

| Placement | Production reaction | Browser stand-in | Assets |
|---|---|---|---|
| 1st | Steps up holding a megaphone; fictional followers march behind him with original autumn-coloured banners; he raises the trophy and declares the line. *Voice: “I told you I was right!”* | `ult` | `AS_Fall_Win_Megaphone` `AS_Fall_Win_TrophyRaise` `SM_Megaphone` `SK_FollowerCrowd` `SM_Banner_LlamaLeafCamera` `sfx_cine_megaphone` `sfx_cine_march` |
| 2nd | Insists the official rankings are incorrect. | `taunt` | `AS_Fall_Second_Protest` |
| Respectable | Reviews surveillance footage for alleged rule violations. | `idle` | `AS_Fall_Resp_Footage` `SM_Tablet` |
| Last | Declares the results invalid, demands a recount through his megaphone; followers try to cover the last-place marker with a banner - the official placement stays visible and unchanged. | `taunt` | `AS_Fall_Last_Recount` `SM_Megaphone` `SM_Banner_LlamaLeafCamera` `sfx_cine_megaphone` |

## 5. Results screen
Winner(s) prominent, the reason (last fighter standing / time up / sudden death / draw / all players knocked out) and match time, the awards list, every fighter ranked: placement (= on ties), portrait, character, player number, Human / AI (+ difficulty), team, lives, KOs, deaths, damage dealt, damage taken, ultimates, hazard KOs. Gold / silver / bronze rows for the top three. **+** expands a fighter (self-eliminations, lives lost to hazards, strongest launch, time on stage, time airborne, reaction). Buttons: **REMATCH** (primary, same configuration), CHANGE CHARACTERS, CHANGE MATCH RULES, CHANGE ARENA, **VIEW DETAILED STATISTICS** (full table + career), RETURN TO MAIN MENU. Assists and crowd-control counts are not tracked, so they are not shown.

## 6. Awards (`MATCH_AWARDS_CONFIG.json`)
Golden Llama (winner), Most Destructive, Executioner, Ultimate Addict, Professional Survivor (time on stage), Knockback King (strongest single launch), Professional Punching Bag, Frequent Flyer (time airborne), Farmyard Casualty (lives lost to hazards), Walking Disaster (self-eliminations), Comeback King (won after trailing by 2+ lives). Each needs a **unique leader and a minimum**; ties give nothing. Not available (data not tracked): Environmental Menace (environmental KOs are credited to the arena, not a fighter), Chaos Coordinator (crowd control is not counted centrally), assists.

## 7. Career statistics (`src/app/career.js`, `CAREER_STATISTICS_SCHEMA.json`)
Saved in the local profile; humans and AI separately, overall and per character: matches, wins, win %, 1st / 2nd / 3rd / last finishes, average placement, eliminations, deaths, damage dealt / taken, ultimates, current and longest win streak; derived most-played and most-successful (3+ matches) character. Training is not recorded. Keyed by a local profile id for future player profiles; no online rankings exist.

## 8. Settings
Gameplay: **Quick results** (skip the ceremony), **Last-place commentary** (the last-place beat). Reduced motion stops the camera sway and trophy spin.

## 9. Unreal Engine 5
`BP_VictoryCeremonyManager` (reads the replicated, authoritative results struct — never re-ranks), `BP_VictoryPodium` (tiers scale with shared places / teams), `BP_VictoryPlacementPosition` (numbered spots), `BP_GoldenLlamaTrophy`, `DA_CharacterVictoryProfile` (per character, the four reactions: anim montages, props, Niagara, audio, voice), `DA_MatchAwardDefinition`, `LS_Victory_Master` with `LS_Victory_WinnerReveal` / `PodiumReveal` / `FullRoster` / `LastPlace`, UMG `WBP_VictoryScreen`, `WBP_MatchResults`, `WBP_PlacementRow`, `WBP_MatchAward`, `WBP_DetailedStatistics`, `WBP_CareerStatistics`. Sequencer binds the placed characters by placement slot (supports duplicates and 2–8 fighters); a dynamic camera rig frames by the bounding box of the occupied slots. Career data: a SaveGame object with the same schema.

## 10. Validation (automated, `tests/victory.test.js` + `tests/menu.test.js`)
2–8 fighters, stock wins, time-limit wins, sudden death (finished and unfinished), simultaneous eliminations, duplicates, self- and environmental eliminations, team wins (stock and time), humans-out, results immutability, awards (ties give nothing), comeback, all 13 first-place and all 13 last-place reactions running in the ceremony, 8-fighter layout, skipping, Quick results, statistics screen, career persistence through the save, rematch resetting everything. **Not verified:** how any of it looks, sounds or feels.

## 11. Known gaps
1. Reactions are stand-ins (ultimate animation, taunt, daze, doze, jump, hide / appear); props such as the ladder, lawn chair, laptop, queue, banners-over-marker are not built.
2. During a first-place ultimate animation, its effects (cars, portal crowd, sandstorm) may spill over the set.
3. Team wins: only the first winner plays the ultimate animation; teammates taunt.
4. The podium, banners and trophy are placeholder geometry; framing with 8 fighters is unverified on real screens.
5. No voices yet; all music and effects are synthesised placeholders.
