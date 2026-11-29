/* ==== config/victory.js — victory ceremony, placement reactions, awards and ceremony timing as DATA (PURE; exported to JSON) ====
   CHARACTER VICTORY PROFILES: every playable character has four reactions (first, second, respectable = 3rd..second-to-last, last).
     final        the production reaction (Unreal: DA_CharacterVictoryProfile, animation + props + Niagara + audio)
     proto        what the browser stand-in does, from a small vocabulary implemented by render/ceremony.js:
                    ult (the character's real ultimate cutscene animation), taunt, idle, sleep (idle doze), dazed (shield-break daze),
                    hop (jump + double jump), absent (not there; a sign stands in), late (appears after a pause), vanish (appears, then gone),
                    smash (their own placement block is wrecked - cosmetic only)
     line         voice line (AUDIO ONLY - never shown as text; catalogued in VOICE_LINES.json)
   Reactions are chosen by placement: 1st -> first; 2nd -> second; last -> last; everyone else -> respectable.
   Two fighters: 1st + last (the brief: prioritise the last-place reaction for the loser). Ties use the shared placement. */
(function () {
  const LR = globalThis.LR;
  const R = (final, proto, o) => Object.assign({ final, proto }, o || {});
  const profiles = {
    neon_llama: { stinger: { root: 52, feel: 'shred' }, fx: 0x39ff14,
      first: R('Jumps onto the podium into an enormous electric-guitar solo; neon-green fireworks erupt behind him; PT Cruisers circle the ceremony; he raises the golden llama trophy overhead.', 'ult', { anims: ['AS_Neon_Win_GuitarSolo', 'AS_Neon_Win_TrophyRaise'], props: ['SM_Guitar_Neon', 'SM_PTCruiser_NeonGreen'], vfx: ['NS_Fireworks_NeonGreen'], sfx: ['sfx_vic_guitar_solo', 'sfx_vic_car_circle'] }),
      second: R('Plays one disappointed guitar chord while staring at the winner.', 'taunt', { anims: ['AS_Neon_Second_SadChord'], sfx: ['sfx_vic_sad_chord'] }),
      respectable: R('Casually plays his guitar and acknowledges the audience.', 'taunt', { anims: ['AS_Neon_Resp_Strum'] }),
      last: R('Throws his guitar on the ground, kicks a piece of lettuce and storms off toward his PT Cruiser.', 'dazed', { anims: ['AS_Neon_Last_GuitarThrow', 'AS_Neon_Last_StormOff'], props: ['SM_Lettuce', 'SM_PTCruiser_NeonGreen'], sfx: ['sfx_vic_guitar_clatter'] }) },
    black_llama: { stinger: { root: 40, feel: 'doom' }, fx: 0x7dff4f,
      first: R('Raises his flaming sword; a nuclear-themed glow erupts behind him; he climbs a ladder beside the podium and celebrates from the top.', 'ult', { anims: ['AS_Black_Win_SwordRaise', 'AS_Black_Win_LadderClimb'], props: ['SM_FlamingSword', 'SM_Ladder'], vfx: ['NS_NuclearGlow', 'NS_SwordFlames'], sfx: ['sfx_vic_sword_ignite'] }),
      second: R('Crosses his arms while holding his flaming sword.', 'idle', { anims: ['AS_Black_Second_ArmsCrossed'] }),
      respectable: R('Stands quietly beside his ladder.', 'idle', { anims: ['AS_Black_Resp_Idle'], props: ['SM_Ladder'] }),
      last: R('Notices a deer nearby, becomes irritated, and lies down for a nap.', 'sleep', { anims: ['AS_Black_Last_DeerGlare', 'AS_Black_Last_Nap'], props: ['SK_Deer'], sfx: ['sfx_vic_snore'] }) },
    blue_llama: { stinger: { root: 47, feel: 'siren' }, fx: 0x2f8bff,
      first: R('Police sirens; he opens an enormous can of baked beans and raises his baton while beans rain around the podium like confetti.', 'ult', { anims: ['AS_Blue_Win_BeanCan', 'AS_Blue_Win_BatonRaise'], props: ['SM_BeanCan_Giant', 'SM_Baton'], vfx: ['NS_BeanConfetti', 'NS_PoliceStrobe'], sfx: ['sfx_vic_siren', 'sfx_cine_can_open'] }),
      second: R('Writes the winner a fictional citation.', 'taunt', { anims: ['AS_Blue_Second_WriteTicket'], props: ['SM_CitationPad'] }),
      respectable: R('Casually eats baked beans.', 'idle', { anims: ['AS_Blue_Resp_EatBeans'], props: ['SM_BeanCan'] }),
      last: R('Throws his police hat to the ground and starts removing his uniform (cartoon censor bar).', 'dazed', { anims: ['AS_Blue_Last_HatThrow', 'AS_Blue_Last_UniformRip'], props: ['SM_PoliceHat', 'SM_CensorBar'], sfx: ['sfx_vic_hat_slap'] }) },
    orange_llama: { stinger: { root: 45, feel: 'party' }, fx: 0xff8a1f,
      first: R('Cracks a beer and chuckles; an orange portal opens behind the podium; alternate Oranges step out and they raise the trophy together.', 'ult', { anims: ['AS_Orange_Win_CrackBeer', 'AS_Orange_Win_GroupTrophy'], props: ['SM_BeerCan', 'SK_OrangeVariants'], vfx: ['NS_DannyversePortal'], sfx: ['sfx_cine_can_open', 'sfx_cine_portal_open'] }),
      second: R('Shrugs, opens another beer, chuckles.', 'taunt', { anims: ['AS_Orange_Second_Shrug'] }),
      respectable: R('Sits in a lawn chair drinking beer.', 'taunt', { anims: ['AS_Orange_Resp_LawnChair'], props: ['SM_LawnChair'] }),
      last: R('Looks at the rankings, laughs, opens another beer and falls backward into his lawn chair - lighthearted, never angry.', 'taunt', { anims: ['AS_Orange_Last_LaughFall'], props: ['SM_LawnChair', 'SM_BeerCan'], sfx: ['sfx_vic_chair_creak'] }) },
    gold_llama: { stinger: { root: 50, feel: 'swagger' }, fx: 0xf2b632,
      first: R('A golden sandstorm surrounds the podium; he emerges through it, raises the trophy and casually exhales vapour.', 'ult', { anims: ['AS_Gold_Win_EmergeSand', 'AS_Gold_Win_Vape'], props: ['SM_Vape'], vfx: ['NS_Sandstorm', 'NS_VapourCloud'], sfx: ['sfx_cine_sandstorm', 'sfx_cine_vape_exhale'] }),
      second: R('Looks at the first-place podium as if he has been waiting in line for it.', 'idle', { anims: ['AS_Gold_Second_WaitingLook'] }),
      respectable: R('Checks his phone and waits patiently.', 'taunt', { anims: ['AS_Gold_Resp_Phone'], props: ['SM_Phone'] }),
      last: R('An enormous queue appears in front of him; he reluctantly joins the back of the line, vaping.', 'dazed', { anims: ['AS_Gold_Last_JoinQueue'], props: ['SK_QueueCrowd', 'SM_Vape'] }) },
    red_llama: { stinger: { root: 43, feel: 'stadium' }, fx: 0xd8262e,
      first: R('Celebrates like a pro athlete winning a championship, throws yarn in the air and shouts the line; a sports-style celebration erupts.', 'ult', { line: 'I’m gonna yarn your turnips!', anims: ['AS_Red_Win_ChampCelebrate', 'AS_Red_Win_YarnToss'], props: ['SM_YarnBall'], vfx: ['NS_SportsConfetti'], sfx: ['sfx_vic_air_horn', 'sfx_cine_yarn_whoosh'] }),
      second: R('Argues with an imaginary referee.', 'taunt', { anims: ['AS_Red_Second_ArgueRef'] }),
      respectable: R('Checks sports scores and casually throws yarn.', 'taunt', { anims: ['AS_Red_Resp_Scores'], props: ['SM_Phone', 'SM_YarnBall'] }),
      last: R('Chugs a beer, gets queasy and cartoonishly vomits corn beside the podium.', 'dazed', { anims: ['AS_Red_Last_ChugSick'], props: ['SM_BeerCan'], vfx: ['NS_CornVomit_Cartoon'], sfx: ['sfx_vic_cartoon_hurl'] }) },
    green_llama: { stinger: { root: 40, feel: 'metal' }, fx: 0x4cc36b,
      first: R('Runs rapid victory laps around the podium, cracks a beer, raises the trophy and launches into the air on fart propulsion to a short metal breakdown.', 'ult', { anims: ['AS_Green_Win_Laps', 'AS_Green_Win_FartLaunch'], props: ['SM_BeerCan'], vfx: ['NS_GreenTrail', 'NS_GasCloud'], sfx: ['sfx_cine_fart_boost', 'mus_vic_metal_breakdown'] }),
      second: R('Drinks a beer and gives the winner a friendly nod.', 'taunt', { anims: ['AS_Green_Second_Cheers'] }),
      respectable: R('Relaxed, drinking beer.', 'idle', { anims: ['AS_Green_Resp_Drink'], props: ['SM_BeerCan'] }),
      last: R('Finds his beer empty; his hands shake; a short, disappointed fart.', 'dazed', { anims: ['AS_Green_Last_EmptyCan', 'AS_Green_Last_Shake'], props: ['SM_BeerCan'], sfx: ['sfx_vic_sad_fart'] }) },
    white_llama: { stinger: { root: 38, feel: 'smash' }, fx: 0xe8e4dc,
      first: R('Chugs a triple IPA, smashes a celebratory wooden table and raises the trophy with his notoriously dirty fingers.', 'ult', { anims: ['AS_White_Win_Chug', 'AS_White_Win_TableSmash', 'AS_White_Win_TrophyRaise'], props: ['SM_IPACan', 'SM_WoodTable'], vfx: ['NS_WoodDebris'], sfx: ['sfx_cine_table_smash'] }),
      second: R('Glares at the winner, then smashes a smaller table.', 'taunt', { anims: ['AS_White_Second_SmallSmash'], props: ['SM_WoodTable_Small'], sfx: ['sfx_vic_small_smash'] }),
      respectable: R('Drinks a triple IPA beside the podium.', 'idle', { anims: ['AS_White_Resp_Drink'], props: ['SM_IPACan'] }),
      last: R('Furious, destroys his own placement platform (cosmetic only - nobody else is affected).', 'smash', { anims: ['AS_White_Last_PlatformSmash'], props: ['SM_PlacementBlock_Breakable'], vfx: ['NS_WoodDebris'], sfx: ['sfx_cine_table_smash'] }) },
    aqua_llama: { stinger: { root: 47, feel: 'stunt' }, fx: 0x2fd6d0,
      first: R('Drives a stunt car up a ramp over the podium, flips several times, lands beside the trophy; cartoon dynamite explosions and tyre smoke.', 'ult', { anims: ['AS_Aqua_Win_CarJump', 'AS_Aqua_Win_Flips'], props: ['SM_StuntCar', 'SM_Ramp', 'SM_Dynamite'], vfx: ['NS_Explosion_Cartoon', 'NS_TireSmoke'], sfx: ['sfx_cine_tire_screech', 'sfx_cine_explosion'] }),
      second: R('Pulls a celebratory backflip anyway.', 'hop', { anims: ['AS_Aqua_Second_Backflip'] }),
      respectable: R('Sits on a stack of tyres.', 'idle', { anims: ['AS_Aqua_Resp_TireSit'], props: ['SM_TireStack'] }),
      last: R('Tries to drink a beer, gets queasy and cartoonishly throws up (NOT Red’s corn effect).', 'dazed', { anims: ['AS_Aqua_Last_Queasy'], props: ['SM_BeerCan'], vfx: ['NS_Vomit_Cartoon_Generic'], sfx: ['sfx_vic_cartoon_hurl'] }) },
    ice_llama: { stinger: { root: 55, feel: 'sparkle' }, fx: 0x7fd8ff,
      first: R('The gold podium stands empty; comic pause; he teleports in, checks his clipboard, accepts the trophy; his pager beeps; he vanishes again.', 'late', { anims: ['AS_Ice_Win_TeleportIn', 'AS_Ice_Win_Clipboard', 'AS_Ice_Win_PagerVanish'], props: ['SM_Clipboard', 'SM_Pager'], vfx: ['NS_TeleportIce'], sfx: ['sfx_cine_teleport', 'sfx_cine_pager'] }),
      second: R('Appears briefly, checks his pager, disappears.', 'vanish', { anims: ['AS_Ice_Second_PagerVanish'], sfx: ['sfx_cine_pager', 'sfx_cine_teleport'] }),
      respectable: R('Stands beside a cardboard cutout of himself.', 'idle', { anims: ['AS_Ice_Resp_Idle'], props: ['SM_Cutout_Ice'] }),
      last: R('His position is completely empty except a sign: SORRY, COULDN’T MAKE IT. His name and placement stay visible.', 'absent', { sign: 'SORRY, COULDN’T MAKE IT.', props: ['SM_Sign_CouldntMakeIt'] }) },
    grey_llama: { stinger: { root: 40, feel: 'metal' }, fx: 0xdfe4e8,
      first: R('Motionless, neutral, drinks milk; someone chews nearby; he flashes into the rage monster, raises the trophy, turns back and calmly says the line.', 'ult', { line: 'Cool.', anims: ['AS_Grey_Win_Milk', 'AS_Grey_Win_RageFlash', 'AS_Grey_Win_TrophyCalm'], props: ['SM_MilkGlass'], vfx: ['NS_RageTransform'], sfx: ['sfx_cine_chewing', 'sfx_cine_rage_roar'] }),
      second: R('Looks at the winner and says the line.', 'idle', { line: 'Nice.', anims: ['AS_Grey_Second_Look'] }),
      respectable: R('Quietly drinks milk.', 'taunt', { anims: ['AS_Grey_Resp_Milk'], props: ['SM_MilkGlass'] }),
      last: R('Sits down, pulls his socks halfway off and says the line.', 'sleep', { line: 'I’m tired.', anims: ['AS_Grey_Last_SitSocks'] }) },
    blank_llama: { stinger: { root: 45, feel: 'office' }, fx: 0x3fd16a,
      first: R('Opens a laptop: a spreadsheet of the final results, every cell green; opens a Heineken and centres the trophy perfectly.', 'ult', { anims: ['AS_Blank_Win_Laptop', 'AS_Blank_Win_CentreTrophy'], props: ['SM_Laptop', 'SM_BeerBottle_Green'], vfx: ['NS_SpreadsheetCells_Green'], sfx: ['sfx_cine_keyboard', 'sfx_vic_success_ding'] }),
      second: R('Reviews his spreadsheet to find where it went wrong.', 'taunt', { anims: ['AS_Blank_Second_Review'], props: ['SM_Laptop'] }),
      respectable: R('Updates his match statistics, drinks a Heineken.', 'idle', { anims: ['AS_Blank_Resp_Update'], props: ['SM_Laptop', 'SM_BeerBottle_Green'] }),
      last: R('His spreadsheet fills with errors; furious, he tears a floating shelf off a temporary bathroom display.', 'ult', { anims: ['AS_Blank_Last_ErrorRage', 'AS_Blank_Last_ShelfRip'], props: ['SM_FloatingShelf', 'SM_BathroomDisplay'], vfx: ['NS_SpreadsheetErrors'], sfx: ['sfx_cine_error_beep', 'sfx_cine_shelf_rip'] }) },
    fall_llama: { stinger: { root: 40, feel: 'march' }, fx: 0xd9742b,
      first: R('Steps up holding a megaphone; fictional followers march behind him with original autumn-coloured banners; he raises the trophy and declares the line.', 'ult', { line: 'I told you I was right!', anims: ['AS_Fall_Win_Megaphone', 'AS_Fall_Win_TrophyRaise'], props: ['SM_Megaphone', 'SK_FollowerCrowd', 'SM_Banner_LlamaLeafCamera'], sfx: ['sfx_cine_megaphone', 'sfx_cine_march'] }),
      second: R('Insists the official rankings are incorrect.', 'taunt', { anims: ['AS_Fall_Second_Protest'] }),
      respectable: R('Reviews surveillance footage for alleged rule violations.', 'idle', { anims: ['AS_Fall_Resp_Footage'], props: ['SM_Tablet'] }),
      last: R('Declares the results invalid, demands a recount through his megaphone; followers try to cover the last-place marker with a banner - the official placement stays visible and unchanged.', 'taunt', { anims: ['AS_Fall_Last_Recount'], props: ['SM_Megaphone', 'SM_Banner_LlamaLeafCamera'], sfx: ['sfx_cine_megaphone'] }) }
  };

  /* ---- awards: only from tracked statistics; a unique leader and a minimum are required (no award is invented) ---- */
  const awards = [
    { id: 'golden_llama', title: 'Golden Llama', desc: 'Match winner', from: 'placement', rule: 'place === 1 (all winners in a team or a shared first place)' },
    { id: 'most_destructive', title: 'Most Destructive', desc: 'Highest total damage dealt', stat: 'dealt', min: 30, fmt: 'pct' },
    { id: 'executioner', title: 'Executioner', desc: 'Most eliminations', stat: 'kos', min: 1, fmt: 'n' },
    { id: 'ultimate_addict', title: 'Ultimate Addict', desc: 'Most ultimate activations', stat: 'ults', min: 2, fmt: 'n' },
    { id: 'professional_survivor', title: 'Professional Survivor', desc: 'Longest time on the stage', stat: 'survivalFrames', min: 600, fmt: 'time' },
    { id: 'knockback_king', title: 'Knockback King', desc: 'Strongest single launch dealt', stat: 'maxKnockback', min: .4, fmt: 'kb' },
    { id: 'punching_bag', title: 'Professional Punching Bag', desc: 'Most damage received', stat: 'taken', min: 60, fmt: 'pct' },
    { id: 'frequent_flyer', title: 'Frequent Flyer', desc: 'Most time airborne', stat: 'airFrames', min: 300, fmt: 'time' },
    { id: 'farmyard_casualty', title: 'Farmyard Casualty', desc: 'Most lives lost to Kahler Farms hazards', stat: 'envFalls', min: 1, fmt: 'n' },
    { id: 'walking_disaster', title: 'Walking Disaster', desc: 'Most self-eliminations', stat: 'selfFalls', min: 2, fmt: 'n' },
    { id: 'comeback_king', title: 'Comeback King', desc: 'Won after trailing the leader by 2 or more lives', from: 'comeback', min: 2 }
  ];
  const unavailableAwards = [
    { id: 'environmental_menace', reason: 'Environmental eliminations are credited to the arena, never to a fighter, so "most environmental eliminations caused" cannot be measured. Farmyard Casualty (lives lost to hazards) is tracked instead.' },
    { id: 'chaos_coordinator', reason: 'Crowd-control effects are not counted centrally yet (each character applies its own slows / stuns). Add a stat in sim/combat.js first.' },
    { id: 'assists', reason: 'Assists are not tracked; the results screen leaves the column out.' }
  ];

  const lastCaptions = ['Better Luck Next Time.', 'Professional Punching Bag.', 'Participation Trophy Recipient.', 'Back to Training.', 'Farmyard Casualty.', 'It Was Definitely the Controller.', 'Skill Issue.', 'Certified Disaster.'];

  /* ---- ceremony timing (ms) and layout (metres, Kahler Farms, in front of the barn and silo; podium faces +z) ---- */
  const phases = [
    { id: 'game', ms: 1600, seq: null, note: 'GAME! (or TIME! then GAME! for a time-limit finish) over the frozen final frame, slow push toward the decisive knock-out' },
    { id: 'winner', ms: 3200, seq: 'LS_Victory_WinnerReveal', note: 'close-up of the winner(s), WINNER / name, first-place reaction, character stinger' },
    { id: 'podium', ms: 2600, seq: 'LS_Victory_PodiumReveal', note: 'pull back: 2nd and 3rd with names, placement reactions' },
    { id: 'roster', ms: 2600, seq: 'LS_Victory_FullRoster', note: 'pull back further: numbered placement markers for everyone' },
    { id: 'last', ms: 2000, seq: 'LS_Victory_LastPlace', note: 'optional (defeat commentary on, 3+ placements): close-up of last place, LAST PLACE / name / caption' },
    { id: 'champion', ms: 2400, seq: 'LS_Victory_Master', note: 'trophy, confetti and fireworks, then the results screen' }
  ];
  const layout = { origin: [-8, 0, -3], facing: 0, tiers: { 1: { x: 0, top: 1.6, w: 2.4, color: 0xd4af37 }, 2: { x: -2.6, top: 1.1, w: 2.2, color: 0xc0c7cf }, 3: { x: 2.6, top: .7, w: 2.2, color: 0xc77d3a } },
    ground: { row1: { z: 2.4, spacing: 1.9 }, start: 4.6 }, depth: 2, trophy: { offset: [0, 0, 1.25], height: 1.1 } };

  LR.victory = Object.freeze({ schema: 'llama-royale.victory/1', profiles, awards, unavailableAwards, lastCaptions, phases, layout,
    totalMs: phases.reduce((s, p) => s + p.ms, 0),
    /* which of the four reactions a placement uses (count = fighters; lastPlace = worst placement value in the match) */
    reactionFor(place, lastPlace, count) { if (place === 1) return 'first'; if (place === lastPlace) return 'last'; if (place === 2) return 'second'; return 'respectable'; }
  });
})();
