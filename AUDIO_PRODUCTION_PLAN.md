# The Llama Games: Llama Royale — Audio Production Plan

Schneeburg Gaming. Asset ids: `AUDIO_ASSET_MANIFEST.json` (`node tools/export-audio.js`). The browser prototype **synthesises every sound in real time**; nothing below is a recorded or licensed asset yet. All music must be original or properly licensed — no commercial tracks.

## 1. Mix buses and settings
| Setting | Bus |
|---|---|
| Master | SC_Master |
| Music (menu + arena) | SC_Music |
| Sound effects | SC_SFX |
| Ultimate music | SC_UltimateMusic |
| Ambient environment | SC_Ambient |
| Interface | SC_Interface |
| Notifications | SC_Notification |
| **Cinematic** (new) | SC_Cinematic — the opening score, cinematic SFX and voices |
| (Unreal) Character voices | SC_Voice |

## 2. Franchise motif
**"The Llama Games theme": E – G – A – B (held) – A – G – E – D**, E minor, 138 bpm. It appears clean and country-picked (Kahler Farms), as a distorted lead (rock sections), in octaves (montage), and as the four-note tag after the title chord. The menu theme quotes it every other phrase. Future franchise games should reuse it.

## 3. Opening cinematic score (`mus_opening_theme`, 44.9 s)
Structure and every sync point: `OPENING_CINEMATIC_DESIGN.md` § 5 and `OPENING_CINEMATIC_TIMELINE.json` (`musicSync`). Deliver as a stereo master plus stems (drums, bass, rhythm guitars, lead guitar, orchestral hits / risers, country elements) so Sequencer can re-time sections when a character introduction changes.

**AI music generation prompt (Suno / Udio / Stable Audio style):**
> Original instrumental for a comedic 3D fighting-game opening cinematic, exactly 45 seconds, 138 BPM, E minor. 0:00 a lone clean electric guitar with light country-rock picking plays a memorable four-note motif (E-G-A-B, then A-G-E-D) over wind. 0:03.6 one distorted power chord interrupts. 0:04 drums enter; the track builds through hard rock with a short crash-cymbal hit every 2.25 seconds (13 character reveals). 0:17.7 a heavy half-time metal breakdown with double-kick drums for four seconds. 0:24.8 stop-start stabs with silence between. 0:27 the music cuts to total silence for 1.3 seconds, then the heaviest breakdown of the track with a roar-like guitar dive. 0:32 marching snare under the riff. 0:34.4 full-speed heavy metal with the motif as a soaring lead guitar in octaves. 0:38.8 snare-roll riser for 2.6 seconds into a massive final chord at 0:41.4, then one second of ringing silence, then a final open E chord with the four-note motif on lead guitar fading by 0:45. Powerful bass, energetic live-sounding drums, cinematic percussion and hits, guitar solos, brief comic stops, subtle banjo or slide guitar for farm flavour. No vocals, no samples of existing songs.

## 4. Menu theme (`mus_menu_theme`)
> Original looping instrumental rock theme for a fighting-game main menu, 138 BPM, E minor, 32-bar loop that loops seamlessly, driving drums, palm-muted rhythm guitar, bass, a lead guitar quoting the motif E-G-A-B / A-G-E-D every other phrase with a country-rock bend; energetic but not exhausting; a second intensity layer (open hi-hats + lead) that can be added for character select and the lobby. No vocals.

## 5. Cinematic sound effects
Ids and the shots using them are listed in `AUDIO_ASSET_MANIFEST.json` (`cinematicSfx`). Requirements by category, with a generation prompt template ("Cartoon-exaggerated but punchy game sound effect: {DESCRIPTION}, dry, 48 kHz, no music"):
| Category | Ids | Description |
|---|---|---|
| Guitar chords | `sfx_cine_power_chord`, `sfx_cine_distant_chord` | distorted E5 power chord with amp feedback; the distant one is reverberant and quieter |
| Explosions | `sfx_cine_explosion`, `sfx_cine_explosion_big` | cartoon dynamite blast; a huge barn explosion with debris tail |
| Vehicles | `sfx_cine_car_passby`, `sfx_cine_tire_screech` | PT Cruiser engine whoosh-by with doppler; tyre screech + stunt-car engine |
| Police | `sfx_cine_siren` | short American police siren yelp + whoop |
| Sword | `sfx_cine_sword_ignite`, `sfx_cine_sword_slash` | blade ignites in flames; heavy flaming whoosh at the camera |
| Beer / beans | `sfx_cine_can_open`, `sfx_cine_can_crush`, `sfx_cine_bean_splat` | can crack + fizz; can crushed; wet bean splatter |
| Portal | `sfx_cine_portal_open` | deep dimensional tear, swirling hum, electric crackle |
| Sandstorm / vapour | `sfx_cine_sandstorm`, `sfx_cine_vape_exhale` | rising gust into roaring sand; long relaxed exhale |
| Yarn / corn | `sfx_cine_yarn_whoosh`, `sfx_cine_corn_pop` | soft fast whooshes; popcorn-like corn eruption |
| Green | `sfx_cine_fart_boost` | cartoon propulsion burst (comedic, not gross), doppler |
| Table / shelf | `sfx_cine_table_smash`, `sfx_cine_shelf_rip` | heavy wood table splitting, debris; screws ripping out of drywall + toiletries clattering |
| Teleport / pager | `sfx_cine_teleport`, `sfx_cine_pager` | icy shimmer in/out; 1990s pager beep |
| Rage | `sfx_cine_chewing`, `sfx_cine_rage_roar`, `sfx_cine_ground_slam` | loud open-mouth chewing (also a "reduced chewing" soft version); monster roar layered with metal guitar; ground-shattering slam |
| Office | `sfx_cine_keyboard`, `sfx_cine_error_beep` | fast typing; Windows-style error ding (original) |
| Fall | `sfx_cine_megaphone`, `sfx_cine_march`, `sfx_cine_stamp` | megaphone squeal + shout bed; marching boots; giant rubber stamp |
| Transitions | `sfx_cine_whoosh_cut` | short whoosh per montage cut |
| Ambience | `amb_kahler_wind` | wind over corn, birds, a distant cow |
| Title | `sfx_cine_title_impact` | low boom + metal shimmer + dust under the final chord |
| Name reveal | (part of the score) | crash + low stab; Unreal: `MS_Cine_NameHit` |

## 6. Voice lines
`vo_cine_<character>` for all thirteen (lines in the manifest). Recorded by each friend or a matching voice actor using the established profiles:
| Character | Delivery |
|---|---|
| Neon | loud rock-and-roll shout |
| Black | dry, annoyed |
| Blue | over-confident cop bark |
| Orange | relaxed, chuckling |
| Gold | cocky, confrontational |
| Red | energetic yell (the cinematic line "I'm gonna yarn your turnips!") |
| Green | explosive shout |
| White | furious |
| Aqua | stunt-show hype |
| Ice | apologetic, rushed |
| Grey | flat monotone → roar |
| Blank | exasperated |
| Fall | megaphone-distorted rage |

AI voice placeholders (only with the real person's consent if cloning a voice): "Short game voice line, {DELIVERY}, adult male, close mic, no music, line: '{LINE}'."

## 6a. Voice-line catalogue (no on-screen text)
As of v32 **no spoken line is shown as text** anywhere (battle captions, ultimate dialogue, cinematic). Every line is kept in **`VOICE_LINES.json`** (`node tools/export-quotes.js`): id, character, context (ultimate, passive voice, rivalry, cinematic, ambient), key and text — the recording script and the audio-cue list. In the running game every line that would have been spoken is also logged in `LR.ui.quotes` (handy to check which lines actually fire in a match). In Unreal, each line becomes a SoundWave on the character's voice bank, triggered by the same events.


## 6b. Victory audio
Ids in `AUDIO_ASSET_MANIFEST.json` (`music` mus_victory_fanfare, `victory` stingers + cues, `victorySfx`, `victoryVoice`).
- **Championship fanfare** prompt: "Original 6-second triumphant instrumental for a fighting-game victory ceremony, 138 BPM, E minor resolving to E major, soaring lead electric guitar playing the motif E-G-A-B / A-G-E-D, big drums, cinematic hits, a touch of country-rock slide guitar, ends on a ringing power chord. No vocals."
- **Character stingers** (13, 2–3 s each), prompt template: "Original 2-second victory stinger for {CHARACTER}, {FEEL}, electric guitar led, ends on a hit, no vocals." Feels: Neon shred, Black doom, Blue siren, Orange party, Gold swagger, Red stadium, Green metal, White smash, Aqua stunt, Ice sparkle, Grey metal, Blank office, Fall march.
- **Cues**: GAME! impact, TIME! buzzer, crowd cheer, podium / placement reveal whoosh, trophy shimmer, confetti pops, fireworks, last-place sad trombone, teleport, platform smash. Template: "Short game sound effect: {DESCRIPTION}, punchy, 48 kHz, no music."
- **Voice** (audio only): Grey "Cool." / "Nice." / "I'm tired.", Red "I'm gonna yarn your turnips!", Fall "I told you I was right!"; listed in VOICE_LINES.json.

## 7. Production notes
- Loudness: −16 LUFS integrated for the cinematic master, dialogue centred, music ducks 4 dB under voice lines.
- Skipping fades the cinematic bus in 250 ms; the menu theme starts on the title screen.
- Accessibility: spoken lines are audio-only by design (no subtitles); revisit for accessibility in Unreal; "Reduced chewing sounds" swaps the chewing SFX; a loud-sound limiter preset is planned for Unreal.
