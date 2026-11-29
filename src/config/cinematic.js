/* ==== config/cinematic.js — the opening cinematic as DATA (PURE; exported to OPENING_CINEMATIC_TIMELINE.json) ====
   One ordered list of shots. Every shot has TWO descriptions:
     storyboard  = the FINAL production shot (Unreal Sequencer, bespoke sets / animation / VFX)
     prototype   = what the browser stand-in actually shows (Kahler Farms set, the character's real ultimate animation, overlay effects)
   The browser director (render/opening.js), the overlay (ui/cinematic.js) and the score (audio/cinemusic.js) all read this table;
   nothing about timing is hard-coded elsewhere. Times are milliseconds from the start of the cinematic (after the studio logos).
   Character names, accent colours, voice lines and cutscene cameras come from the character definitions (never duplicated here).
   Unreal: one Level Sequence per shot (`seq`), sub-sequences of LS_Opening_Master in this order. */
(function () {
  const LR = globalThis.LR;
  const INTRO_MS = 2250;

  /* ---- character introductions, in the spec's order. spot = [x, z, facing] on the farm (prototype staging); cutFrom = how many frames
         of the character's ultimate cutscene to skip so its punchline lands inside the shot (null = auto: show the last part). ---- */
  const intros = [
    { character: 'neon_llama', seq: 'LS_Intro_NeonLlama', spot: [-12, -5, 0], cutEnd: .58, transition: 'shockwave', set: 'Kahler Farms farmyard, PT Cruiser',
      storyboard: 'Neon Llama on the hood of a neon-green PT Cruiser strikes an electric-guitar power chord; a green shockwave throws hay bales into the air; PT Cruisers race past the camera. Freeze on the strike.',
      prototype: 'Neon on the farmyard in front of the barn, his real ultimate animation (guitar + PT Cruiser call), freeze on the strike, green shockwave wipe.',
      anims: ['AS_Neon_PowerChord_Hood'], props: ['SM_PTCruiser_NeonGreen', 'SM_HayBale'], vfx: ['NS_GuitarShockwave', 'NS_ElectricSparks'], sfx: ['sfx_cine_power_chord', 'sfx_cine_car_passby'], musicCue: 'first_chord' },
    { character: 'black_llama', seq: 'LS_Intro_BlackLlama', spot: [-3, -9, .4], transition: 'slash', set: 'Nuclear laboratory (industrial, warning lights)',
      storyboard: 'Black Llama wakes from a nap beside a ladder in a dark nuclear lab, sees a deer outside the window, looks irritated, draws his flaming sword and slashes straight at the camera.',
      prototype: 'Black in front of the silo with his real ultimate animation, orange/green warning-light tint, a flaming slash wipe.',
      anims: ['AS_Black_WakeUp', 'AS_Black_DrawSword', 'AS_Black_CameraSlash'], props: ['SM_Ladder', 'SM_LabWindow', 'SK_Deer'], vfx: ['NS_SwordFlames', 'NS_WarningLights'], sfx: ['sfx_cine_sword_ignite', 'sfx_cine_sword_slash'], musicCue: 'build_1' },
    { character: 'blue_llama', seq: 'LS_Intro_BlueLlama', spot: [6, 4, -.6], transition: 'beans', set: 'Farmyard at dusk, police cruiser',
      storyboard: 'Police lights flash across the farmyard; Blue Llama steps out of his cruiser, eats a bite of baked beans, pulls his baton and charges as beans explode across the screen. A brief uniform-loss gag (cartoon censor bar / boxer shorts).',
      prototype: 'Blue on the farmyard with his real ultimate animation, red/blue strobe tint, a bean-splat wipe.',
      anims: ['AS_Blue_ExitCar', 'AS_Blue_EatBeans', 'AS_Blue_BatonCharge', 'AS_Blue_UniformRip'], props: ['SM_PoliceCruiser', 'SM_BeanCan', 'SM_Baton'], vfx: ['NS_PoliceStrobe', 'NS_BeanBurst'], sfx: ['sfx_cine_siren', 'sfx_cine_can_open', 'sfx_cine_bean_splat'], musicCue: 'build_1' },
    { character: 'orange_llama', seq: 'LS_Intro_OrangeLlama', spot: [10, -3, .8], cutEnd: .62, transition: 'portal', set: 'Lawn chair in the farmyard',
      storyboard: 'Orange Llama relaxes in a lawn chair, cracks a beer, drinks, chuckles; a huge orange portal opens behind him and alternate Oranges (cowboy, firefighter, astronaut, construction worker) step out; he stands and punches at the camera.',
      prototype: 'Orange with his real ultimate animation (can, chug, laugh, portal opening, variants emerging), dimensional-ripple wipe.',
      anims: ['AS_Orange_LawnChair', 'AS_Orange_CrackBeer', 'AS_Orange_Chuckle', 'AS_Orange_CameraPunch'], props: ['SM_LawnChair', 'SM_BeerCan', 'SK_OrangeVariants'], vfx: ['NS_DannyversePortal', 'NS_DimensionalDistortion'], sfx: ['sfx_cine_can_open', 'sfx_cine_portal_open'], musicCue: 'build_2' },
    { character: 'gold_llama', seq: 'LS_Intro_GoldLlama', spot: [2, 10, Math.PI], transition: 'sand', set: 'An absurdly long queue',
      storyboard: 'Gold Llama waits in an absurdly long queue, checks the time, exhales vapour; the camera circles as he raises his stylised rifle; wind rises and the world vanishes into a golden sandstorm.',
      prototype: 'Gold with his real ultimate animation, golden tint and a swirling sand wipe.',
      anims: ['AS_Gold_CheckWatch', 'AS_Gold_Vape', 'AS_Gold_RaiseRifle'], props: ['SK_QueueCrowd', 'SM_Vape', 'SM_GoldRifle'], vfx: ['NS_VapourCloud', 'NS_Sandstorm'], sfx: ['sfx_cine_vape_exhale', 'sfx_cine_sandstorm'], musicCue: 'build_2' },
    { character: 'red_llama', seq: 'LS_Intro_RedLlama', spot: [12, 0, -1.2], transition: 'yarn', set: 'Living room wall of TVs (sports)',
      line: 'I’m gonna yarn your turnips!',
      storyboard: 'Red Llama watches a wall of sports broadcasts, jumps up and throws balls of yarn at the camera shouting the line; montage of flying sports gear, beer and a cartoon corn eruption.',
      prototype: 'Red with his real ultimate animation (corn), red motion streaks, a flying-yarn wipe.',
      anims: ['AS_Red_WatchTV', 'AS_Red_YarnThrow'], props: ['SM_TVWall', 'SM_YarnBall', 'SM_SportsGear'], vfx: ['NS_RedTrails', 'NS_CornEruption'], sfx: ['sfx_cine_yarn_whoosh', 'sfx_cine_corn_pop'], musicCue: 'drive' },
    { character: 'green_llama', seq: 'LS_Intro_GreenLlama', spot: [-8, 8, .6], transition: 'cloud', ms: 2550, set: 'Farmyard',
      storyboard: 'Green Llama finishes a beer, finds the can empty, his hands shake; crash zoom to his face; he launches forward on fart propulsion leaving a green trail across the farm. Heavy-metal breakdown.',
      prototype: 'Green with his real ultimate animation (the Goy Blast), crash zoom, green-cloud wipe. Score drops into the first breakdown.',
      anims: ['AS_Green_Drink', 'AS_Green_Shake', 'AS_Green_Propulsion'], props: ['SM_BeerCan'], vfx: ['NS_GreenTrail', 'NS_GasCloud'], sfx: ['sfx_cine_can_crush', 'sfx_cine_fart_boost'], musicCue: 'breakdown_green' },
    { character: 'white_llama', seq: 'LS_Intro_WhiteLlama', spot: [8, -10, .2], transition: 'debris', set: 'Wooden table with empty triple IPA cans',
      storyboard: 'White Llama sits among empty triple IPA cans, drinks, notices something, stands and smashes the table; wood flies at the camera in slow motion; a close-up of his dirty fingers as he readies to fight.',
      prototype: 'White with his real ultimate animation (the table smash), slow-motion freeze, flying-plank wipe.',
      anims: ['AS_White_Drink', 'AS_White_TableSmash', 'AS_White_FingerCloseup'], props: ['SM_WoodTable', 'SM_IPACan'], vfx: ['NS_WoodDebris', 'NS_ImpactWhite'], sfx: ['sfx_cine_table_smash'], musicCue: 'drive' },
    { character: 'aqua_llama', seq: 'LS_Intro_AquaLlama', spot: [-15, 9, -2.3], transition: 'smoke', set: 'Tire shop',
      storyboard: 'In his tire shop Aqua Llama lights cartoon dynamite and tosses it behind him; the blast launches him into flips that end in the seat of a stunt car, which hits a ramp and flies over the camera.',
      prototype: 'Aqua by the tractor with his real ultimate animation (Highway to Hell), tire-smoke wipe.',
      anims: ['AS_Aqua_LightDynamite', 'AS_Aqua_BlastFlips', 'AS_Aqua_CarLanding'], props: ['SM_TireStack', 'SM_Dynamite', 'SM_StuntCar', 'SM_Ramp'], vfx: ['NS_Explosion_Cartoon', 'NS_TireSmoke'], sfx: ['sfx_cine_fuse', 'sfx_cine_explosion', 'sfx_cine_tire_screech'], musicCue: 'drive' },
    { character: 'ice_llama', seq: 'LS_Intro_IceLlama', spot: [14.5, 7.5, -2.36], transition: 'teleport', set: 'Empty exam room, sign THE DOCTOR IS OUT',
      storyboard: 'An empty exam room with a sign: THE DOCTOR IS OUT. Beat. Ice Llama teleports in in medical clothing, checks his clipboard, draws a giant cartoon syringe; his pager beeps; he vanishes again.',
      prototype: 'Ice by the shed with his real ultimate animation (The Doctor Is Out), icy tint, teleport-sparkle wipe.',
      anims: ['AS_Ice_TeleportIn', 'AS_Ice_Clipboard', 'AS_Ice_Syringe', 'AS_Ice_PagerVanish'], props: ['SM_ExamRoom', 'SM_DoctorOutSign', 'SM_Syringe_Cartoon', 'SM_Pager'], vfx: ['NS_TeleportIce'], sfx: ['sfx_cine_teleport', 'sfx_cine_pager'], musicCue: 'stop_start' },
    { character: 'grey_llama', seq: 'LS_Intro_GreyLlama', spot: [0, -2, 0], transition: 'quake', ms: 2900, set: 'Fire station break room',
      storyboard: 'Grey Llama in firefighter gear, socks half off, drinks milk to heavy metal; someone chews loudly; the music cuts; slow push-in, eye twitch; he transforms into the grey rage monster and roars, synced to the heaviest breakdown; ground-shattering impact.',
      prototype: 'Grey with his real ultimate animation (Misophonia transformation). The score cuts to silence on the chewing, then the biggest breakdown on the roar; shockwave-crack wipe.',
      anims: ['AS_Grey_MilkIdle', 'AS_Grey_EyeTwitch', 'AS_Grey_Transform', 'AS_Grey_Roar'], props: ['SM_MilkGlass', 'SM_Headphones'], vfx: ['NS_RageTransform', 'NS_GroundCrack'], sfx: ['sfx_cine_chewing', 'sfx_cine_rage_roar', 'sfx_cine_ground_slam'], musicCue: 'breakdown_grey' },
    { character: 'blank_llama', seq: 'LS_Intro_BlankLlama', spot: [-4, 4, 1.57], transition: 'error', set: 'Desk of spreadsheets, RPG gear, green bottles -> a bathroom with a crooked floating shelf',
      storyboard: 'Blank Llama tunes a spreadsheet among RPG gear and beer bottles; a calculation error pops; smash-cut to a bathroom where a floating shelf is slightly crooked; he rips it off the wall and toiletries fly.',
      prototype: 'Blank with his real ultimate animation (The Shelving Incident), floating-cell overlay and an expanding #ERROR wipe.',
      anims: ['AS_Blank_Typing', 'AS_Blank_ErrorReact', 'AS_Blank_ShelfRip'], props: ['SM_Desk', 'SM_Monitor', 'SM_FloatingShelf', 'SM_BathroomSet'], vfx: ['NS_SpreadsheetCells', 'NS_WoodDebris'], sfx: ['sfx_cine_keyboard', 'sfx_cine_error_beep', 'sfx_cine_shelf_rip'], musicCue: 'drive' },
    { character: 'fall_llama', seq: 'LS_Intro_FallLlama', spot: [4, -6, -.5], transition: 'stamp', set: 'Cabin surveillance room',
      storyboard: 'In a cabin surveillance room full of camera feeds, Fall Llama spots a pixelated rule-breaker, explodes, grabs a megaphone and barks orders as a column of fictional uniformed followers marches behind him with llama / autumn-leaf / camera banners (exaggerated comedy, no real extremist imagery).',
      prototype: 'Fall with his real ultimate animation, autumn tint, scan-lines, and a giant RULE VIOLATION stamp wipe.',
      anims: ['AS_Fall_WatchMonitors', 'AS_Fall_Rage', 'AS_Fall_Megaphone'], props: ['SM_MonitorWall', 'SM_Megaphone', 'SK_FollowerCrowd', 'SM_Banner_LlamaLeafCamera'], vfx: ['NS_ScanLines', 'NS_StampImpact'], sfx: ['sfx_cine_megaphone', 'sfx_cine_march', 'sfx_cine_stamp'], musicCue: 'march' }
  ];
  const TRANSITIONS = {
    shockwave: 'Expanding neon-green ring wipe', slash: 'Diagonal flaming slash wipe', beans: 'Brown bean splats cover the screen', portal: 'Orange swirl iris', sand: 'Gold sand sweep',
    yarn: 'A ball of yarn flies at the lens', cloud: 'Green gas cloud fills the screen', debris: 'A plank flies at the lens', smoke: 'White tire smoke', teleport: 'Ice-blue sparkle iris',
    quake: 'White flash + screen crack', error: 'Spreadsheet #ERROR cell expands', stamp: 'RULE VIOLATION stamp', flash: 'White flash', fade: 'Fade to black'
  };

  /* ---- the full list ---- */
  const shots = [
    { id: 'farm', kind: 'farm', seq: 'LS_KahlerFarmsOpening', ms: 4200, transition: 'flash',
      captions: [{ at: 150, until: 1700, text: 'SCHNEEBURG GAMING PRESENTS', style: 'presents' }, { at: 2000, until: 3900, text: 'CADILLAC, MICHIGAN', sub: 'KAHLER FARMS', style: 'location' }],
      camera: { from: [-6, 34, 56], to: [-9, 6, 8], look0: [-10, 2, -10], look1: [-12, 1.6, -5], fov: [48, 52] },
      storyboard: 'Black, then SCHNEEBURG GAMING PRESENTS over a sweeping aerial of Cadillac countryside: corn, woods, the red barn, silo, equipment, hay, golden light. CADILLAC, MICHIGAN / KAHLER FARMS. The camera dives toward the farmyard; a distant guitar chord breaks the calm.',
      prototype: 'Aerial-to-ground camera move over the browser Kahler Farms with location titles; a quiet clean-guitar riff that a power chord interrupts at 3.6 s.',
      sfx: ['amb_kahler_wind', 'sfx_cine_distant_chord'], musicCue: 'intro_riff' }
  ];
  for (const it of intros) shots.push(Object.assign({ id: it.character.replace('_llama', ''), kind: 'intro', ms: it.ms || INTRO_MS, nameAt: .3, freezeAt: .45, freezeMs: 320 }, it));
  shots.push(
    { id: 'montage', kind: 'montage', seq: 'LS_FinalBattleMontage', ms: 4400, transition: 'flash', cut: 330,
      storyboard: 'All thirteen converge on the central farmyard. Rapid cuts: guitar, flaming sword, beans, Orange variants, sandstorm, yarn, Green rocketing past, White hurling furniture, Aqua car stunt, Ice teleporting between fighters, Grey transforming, Blank hurling a shelf, Fall commanding followers. Near-misses and rivalry beats, brief slow motion.',
      prototype: 'All thirteen fighters in the farmyard; a 0.33 s cut to each in turn as they fire a real ability (ability, ranged or special), then everyone brawls.',
      sfx: ['sfx_cine_whoosh_cut'], musicCue: 'full_metal' },
    { id: 'group', kind: 'group', seq: 'LS_FinalGroupShot', ms: 3400, boomAt: 1500, chargeAt: 1900, freezeAt: 2650, transition: 'flash',
      storyboard: 'All thirteen posed in one composition in front of the barn and silo, camera pulling back. A PT Cruiser launches through the background, a huge explosion, everyone charges; freeze one frame before the collision on the final musical hit.',
      prototype: 'Two rows of all thirteen in front of the barn, slow pull-back, an explosion at the barn plus PT Cruisers, everyone charges, freeze on the hit.',
      sfx: ['sfx_cine_explosion_big', 'sfx_cine_car_passby'], musicCue: 'final_impact' },
    { id: 'title', kind: 'title', seq: 'LS_TitleReveal', ms: 2700, transition: 'none',
      storyboard: 'THE LLAMA GAMES / LLAMA ROYALE / LET THE CHAOS BEGIN in white and gold with an impact, dust and debris, metallic light and the final guitar chord; hold; blend into the interactive title screen as the menu theme continues.',
      prototype: 'The title lockup slams in over the frozen group shot with a flash and dust; the last chord rings into the title screen.',
      sfx: ['sfx_cine_title_impact'], musicCue: 'title_chord' }
  );
  let t = 0; for (const s of shots) { s.start = t; t += s.ms; s.end = t; }
  const totalMs = t;

  /* music sections + sync points (the score and the Unreal Sequencer audio track both use these) */
  const musicSync = shots.map(s => ({ at: s.start, shot: s.id, cue: s.musicCue || null }))
    .concat(shots.filter(s => s.kind === 'intro').map(s => ({ at: s.start + Math.round(s.ms * s.nameAt), shot: s.id, cue: 'name_hit' })))
    .concat([{ at: 3600, shot: 'farm', cue: 'distant_chord' }, { at: shots.find(s => s.id === 'group').start + 2650, shot: 'group', cue: 'final_hit' }]).sort((a, b) => a.at - b.at);

  LR.cinematic = Object.freeze({
    schema: 'llama-royale.opening-cinematic/1', id: 'opening', master: 'LS_Opening_Master', studioSeq: 'LS_StudioIntroduction', totalMs, bpm: 140, shots, transitions: TRANSITIONS, musicSync,
    order: intros.map(i => i.character),
    nameReveal: { position: 'lower-left third', inMs: 180, holdToEndOfShot: true, freezeMs: 320, size: 'cap height ~11% of screen', style: 'uppercase condensed 800, accent colour fill, white thin outline, dark drop shadow, short accent slash + particles' },
    /* which shot covers time `ms`; local = ms into the shot (0..ms) */
    at(ms) { for (const s of shots) if (ms < s.end) return { shot: s, local: Math.max(0, ms - s.start), k: Math.max(0, ms - s.start) / s.ms }; return null; },
    musicFile: null, video: null                                      // replaceable assets: a produced score file / a prerendered video (Media Framework)
  });
})();
