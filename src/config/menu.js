/* ==== config/menu.js — the menu system as DATA (PURE; exported to JSON for Unreal) ====
   Application states + legal transitions, main-menu entries, game modes, match presets, rule editors, settings categories, loading tips,
   result awards, credits sections, design tokens, audio / cinematic references and the UMG widget catalogue.
   Presentation (ui/menu.js) only RENDERS this; logic lives in app/model.js. Nothing here touches the DOM. */
(function () {
  const LR = globalThis.LR, B = LR.branding;

  /* ---- application states (UE5: a GameInstance subsystem state enum) ---- */
  const T = {
    startup: ['studio_intro', 'title'],
    studio_intro: ['game_intro', 'title'],
    game_intro: ['title', 'credits'],
    title: ['main_menu'],
    main_menu: ['mode_select', 'online', 'training', 'roster', 'radio', 'settings', 'credits', 'title'],
    online: ['online_lobby', 'main_menu'],
    online_lobby: ['loading', 'online', 'main_menu'],
    radio: ['main_menu'],
    mode_select: ['match_config', 'main_menu'],
    match_config: ['character_select', 'mode_select', 'main_menu'],
    character_select: ['arena_select', 'match_config', 'main_menu'],
    arena_select: ['lobby', 'character_select', 'main_menu'],
    lobby: ['loading', 'character_select', 'match_config', 'arena_select', 'main_menu'],
    loading: ['arena_intro', 'match'],
    arena_intro: ['match'],
    match: ['paused', 'victory'],
    paused: ['match', 'loading', 'settings', 'character_select', 'main_menu', 'training', 'online_lobby'],
    victory: ['results'],
    results: ['loading', 'character_select', 'match_config', 'arena_select', 'main_menu', 'training', 'stats', 'online_lobby'],
    stats: ['results', 'main_menu'],
    settings: ['main_menu', 'paused'],
    training: ['loading', 'main_menu', 'paused'],
    roster: ['main_menu'],
    credits: ['main_menu', 'game_intro']
  };
  const states = Object.keys(T);

  const mainMenu = [
    { id: 'play', label: 'PLAY', to: 'mode_select', primary: true, desc: 'Set up a battle: pick a mode, rules, fighters and the arena.' },
    { id: 'online', label: 'ONLINE', to: 'online', desc: 'Play with up to 8 friends over the internet: host a lobby and share the room code, or join one.' },
    { id: 'training', label: 'TRAINING', to: 'training', desc: 'Practise any llama against a configurable opponent at Kahler Farms.' },
    { id: 'roster', label: 'CHARACTER ROSTER', to: 'roster', desc: 'Browse all thirteen fighters: stats, abilities and ultimates.' },
    { id: 'radio', label: 'LLAMA RADIO', to: 'radio', desc: 'The original soundtrack: play, shuffle, favourite and choose what plays in battle.' },
    { id: 'settings', label: 'SETTINGS', to: 'settings', desc: 'Graphics, audio, controls, gameplay, interface and accessibility.' },
    { id: 'credits', label: 'CREDITS', to: 'credits', desc: 'Who made ' + B.game.fullTitle + '.' },
    { id: 'exit', label: 'EXIT GAME', confirm: 'exit', desc: 'Save your settings and return to the title screen.' }
  ];

  /* ---- game modes. `fighters`: [min, max, default]. `teams` = formats offered. `lock` = rule values the mode forces. ---- */
  const modes = {
    ffa: { id: 'ffa', name: 'Free for All', desc: 'Every llama for themselves. Two to eight fighters.', fighters: [2, 8, 4], preset: 'standard', primary: true },
    team: { id: 'team', name: 'Team Battle', desc: 'Two teams. Allies cannot hurt each other unless friendly fire is on.', fighters: [4, 8, 4], teams: ['2v2', '3v3', '4v4'], preset: 'standard' },
    duel: { id: 'duel', name: 'Duel', desc: 'One versus one. No excuses.', fighters: [2, 2, 2], preset: 'duel' },
    mayhem: { id: 'mayhem', name: 'Ultimate Mayhem', desc: 'Ultimates charge two and a half times faster. Everything is on fire.', fighters: [2, 8, 4], preset: 'standard', rules: { ultFreq: 'chaos' } },
    custom: { id: 'custom', name: 'Custom Battle', desc: 'Every rule is yours to change.', fighters: [2, 8, 4], preset: 'custom', advancedOpen: true }
  };
  const modeOrder = ['ffa', 'team', 'duel', 'mayhem', 'custom'];

  /* ---- match rules: defaults + how each is edited (the same table drives the config screen, the lobby summary and validation) ---- */
  const P = LR.pacing.options;
  const rules = {
    lives: { label: 'Starting lives', options: [1, 2, 3, 4, 5, 10], value: 3 },
    minutes: { label: 'Match duration', options: [3, 5, 6, 8, 10, 0], value: 6, text: v => v ? v + ' minutes' : 'Unlimited' },
    ultFreq: { label: 'Ultimate frequency', options: ['disabled', 'rare', 'standard', 'frequent', 'chaos'], value: 'standard',
      text: v => ({ disabled: 'Disabled (0%)', rare: 'Rare (50%)', standard: 'Standard (100%)', frequent: 'Frequent (150%)', chaos: 'Chaos (250%)' })[v],
      desc: 'How fast every ultimate meter fills from dealing damage, taking damage and knockouts. Disabled removes ultimates entirely.' },
    damagePct: { label: 'Damage', range: P.damagePct, value: 100, unit: '%' },
    knockbackPct: { label: 'Knockback', range: P.knockbackPct, value: 100, unit: '%' },
    hazards: { label: 'Environmental hazards', options: ['off', 'farm'], value: 'off', text: v => v === 'farm' ? 'Farm Chaos' : 'Off', desc: 'Farm Chaos adds runaway tractors, rolling hay bales, sprinklers and falling hay at Kahler Farms. Every hazard gives a warning first.' },
    friendlyFire: { label: 'Friendly fire', toggle: true, value: false, teamOnly: true },
    /* advanced */
    hazardLevel: { label: 'Farm Chaos frequency', options: ['low', 'normal', 'high'], value: 'normal', advanced: true, text: v => v[0].toUpperCase() + v.slice(1) },
    suddenDeath: { label: 'Sudden death on a tie', toggle: true, value: true, advanced: true },
    respawnSeconds: { label: 'Respawn delay', range: P.respawnSeconds, value: 2, unit: ' s', advanced: true },
    respawnInvSeconds: { label: 'Respawn invulnerability', range: P.respawnInvSeconds, value: 2.5, unit: ' s', advanced: true },
    props: { label: 'Destructible props', toggle: true, value: true, advanced: true },
    duplicates: { label: 'Duplicate characters', toggle: true, value: true, advanced: true },
    keepMeterPct: { label: 'Ultimate meter kept after losing a life', range: P.keepMeterPct, value: 75, unit: '%', advanced: true },
    comeback: { label: 'Comeback bonus (faster meter when behind)', toggle: true, value: true, advanced: true },
    arenaSize: { label: 'Arena size', options: ['auto', 'standard', 'compact'], value: 'auto', advanced: true, text: v => ({ auto: 'Automatic', standard: 'Standard (56 × 46 m)', compact: 'Compact (48 × 39 m)' })[v] }
  };
  const ruleDefaults = () => { const o = {}; for (const k of Object.keys(rules)) o[k] = rules[k].value; return o; };

  const presets = {
    standard: { id: 'standard', name: 'Standard Battle', fighters: 4, rules: {} },
    duel: { id: 'duel', name: 'Competitive Duel', fighters: 2, rules: {} },
    llama_games: { id: 'llama_games', name: 'Llama Games', fighters: 8, rules: { ultFreq: 'frequent', hazards: 'farm' } },
    chaos: { id: 'chaos', name: 'Absolute Chaos', fighters: 8, rules: { lives: 5, minutes: 8, ultFreq: 'chaos', hazards: 'farm' } },
    custom: { id: 'custom', name: 'Custom', keep: true }
  };
  const presetOrder = ['standard', 'duel', 'llama_games', 'chaos', 'custom'];

  const slotTypes = { human: 'Player', ai: 'AI', empty: 'Empty', online: null /* reserved: future online slot (not offered) */ };
  const difficulties = Object.keys(LR.aiDifficulty);
  /* what THIS build can do (the Unreal build raises these): one keyboard+mouse player, one camera. */
  const capabilities = { maxLocalHumans: 1, devices: ['kbm'], online: false, splitScreen: false };
  const teamNames = ['', 'Red Team', 'Blue Team'], teamColors = ['', '#EF4444', '#3B82F6'];

  /* ---- training ---- */
  const training = {
    opponentBehaviors: ['stationary', 'defensive', 'aggressive', 'ai'],
    behaviorText: { stationary: 'Stationary', defensive: 'Defensive', aggressive: 'Aggressive', ai: 'Normal AI' },
    defaults: { character: 'neon_llama', opponent: 'training_dummy', behavior: 'stationary', difficulty: 'normal', infiniteLives: true, unlimitedTime: true, instantUlt: false, startDamage: 0, debug: false, ultTest: false, arena: 'kahler_farms' },
    arenas: ['kahler_farms', 'default'],
    startDamage: { min: 0, max: 200, step: 10 },
    notImplemented: ['Infinite character resource']
  };

  /* ---- settings screen: category -> setting keys (definitions live in LR.controls.settings). `action` rows are buttons. ---- */
  const settingsCategories = [
    { id: 'graphics', name: 'Graphics', keys: ['renderScale', 'shadows', 'fov', 'cameraDistance'], actions: ['fullscreen'],
      ue5: ['Display resolution', 'Fullscreen / borderless / windowed', 'Frame rate limit', 'VSync', 'Quality presets Low-Ultra-Custom', 'Texture / shadow / effects quality', 'Anti-aliasing', 'View distance', 'Motion blur', 'Upscaling: DLSS, FSR, TSR'] },
    { id: 'audio', name: 'Audio', keys: ['muteAll', 'volume', 'musicVolume', 'sfxVolume', 'voiceVolume', 'notifyVolume', 'uiVolume', 'cinematicVolume', 'muteUnfocused', 'musicShuffle', 'nowPlaying', 'musicOn', 'soundOn', 'voice', 'ultMusicVolume', 'ambientVolume'], ue5: ['Character voice volume slider', 'Audio output device'] },
    { id: 'controls', name: 'Controls', keys: ['sensitivity', 'invertY'], bindings: true, ue5: ['Controller bindings', 'Controller sensitivity and dead zones', 'Vibration', 'Input device assignment'] },
    { id: 'gameplay', name: 'Gameplay', keys: ['defaultDifficulty', 'defaultPreset', 'shake', 'impactFx', 'showHitboxes', 'openingMode', 'skipStartup', 'skipArenaIntro', 'quickResults', 'defeatCommentary'], ue5: ['Cinematic ultimate introductions toggle', 'Automatic character confirmation'] },
    { id: 'interface', name: 'Interface', keys: ['hudScale', 'hudOpacity', 'floatingDamage', 'showCooldowns', 'showNames', 'showFeed', 'showUltAnnouncements', 'menuBackgrounds'] },
    { id: 'accessibility', name: 'Accessibility', keys: ['reducedMotion', 'flashIntensity', 'colorblind', 'textSize', 'highContrast', 'reducedChewing', 'chewVolume'], ue5: ['Loud-sound intensity limiter'] }
  ];

  const tips = [
    'Higher damage percentages make fighters easier to launch.',
    'Save your double jump for aerial recovery.',
    'Every llama has a unique ultimate attack.',
    'Watch for incoming PT Cruisers.',
    'Orange Llama becomes more powerful as his Buzz Meter increases.',
    'Green Llama is the fastest ground fighter.',
    'Fall Llama is probably watching the cameras.',
    'Clear Llama has already calculated your chances of winning.',
    'Never underestimate Grey Llama when someone starts chewing.',
    'Ice Llama might not show up.'
  ];

  /* ---- result awards: computed from stats the simulation really tracks (kos, falls, dealt, taken, ults). `min` = least value to qualify;
          an award is only given to a UNIQUE leader. ---- */
  const awards = [
    { id: 'most_destructive', title: 'Most Destructive', stat: 'dealt', min: 30, text: v => Math.round(v) + '% damage dealt' },
    { id: 'most_eliminations', title: 'Most Eliminations', stat: 'kos', min: 1, text: v => v + ' knockout' + (v === 1 ? '' : 's') },
    { id: 'ultimate_addict', title: 'Ultimate Addict', stat: 'ults', min: 2, text: v => v + ' ultimates' },
    { id: 'punching_bag', title: 'Professional Punching Bag', stat: 'taken', min: 60, text: v => Math.round(v) + '% damage taken' },
    { id: 'walking_disaster', title: 'Walking Disaster', stat: 'falls', min: 2, text: v => v + ' lives lost' },
    { id: 'survivor', title: 'Professional Survivor', stat: 'falls', min: 0, lowest: true, needsAlive: true, text: v => v ? 'Only ' + v + ' lost' : 'Never knocked out' }
  ];

  /* ---- credits: ONLY true statements. No invented people, teams or licences. ---- */
  const credits = [
    { title: B.game.fullTitle.toUpperCase(), lines: B.credits.slice() },
    { title: 'Development', lines: ['Schneeburg Gaming'] },
    { title: 'Game design, character design, environment design', lines: ['Schneeburg Gaming'] },
    { title: 'Programming, audio and music', lines: ['Browser prototype written and synthesised with Claude (Anthropic) under the direction of Schneeburg Gaming.', 'All music and sound effects are generated in real time by the game; no recordings are included.'] },
    { title: 'Third-party software', lines: ['three.js r128 — MIT License'] },
    { title: 'Special thanks', lines: ['The llamas of Cadillac, Michigan.'] }
  ];

  /* ---- startup sequence timeline (ms). Total ~8.3 s; every step is skippable at any time. UE5: three Level Sequences. ---- */
  const startup = [
    { state: 'studio_intro', id: 'parent', ms: 2000, fade: 350, cue: 'logo_parent', seq: 'LS_StudioIntroduction' },
    { state: 'studio_intro', id: 'studio', ms: 2100, fade: 300, cue: 'logo_studio', seq: 'LS_StudioIntroduction' },
    { state: 'game_intro', id: 'opening', ms: LR.cinematic.totalMs, cue: null, seq: LR.cinematic.master },      // the opening cinematic (config/cinematic.js)
    { state: 'game_intro', id: 'reveal', ms: 1400, cue: 'title_impact', seq: 'LS_TitleReveal' }                  // short title slam when the cinematic is not played
  ];

  const tokens = { colors: B.colors, font: B.typography.fallback, transitionMs: 200, radius: 3, safeMargin: '3.5%', focusOutline: '2px solid ' + B.colors.accent };
  const sounds = ['ui_move', 'ui_logo_parent', 'ui_logo_studio', 'ui_title_impact', 'ui_select', 'ui_back', 'ui_error', 'ui_ready', 'ui_launch', 'ui_char', 'load_done', 'victory', 'logo_parent', 'logo_studio', 'intro_calm', 'intro_chaos', 'title_impact'];
  const music = { menu: { id: 'menu_theme', bpm: 138, key: 'E minor', states: ['title', 'main_menu', 'mode_select', 'match_config', 'character_select', 'arena_select', 'lobby', 'settings', 'training', 'roster', 'credits', 'results', 'victory'], note: 'One continuous loop across every menu screen (never restarted on navigation); intensity layer on character select / lobby.' },
    battle: { id: 'kahler_country_rock', states: ['arena_intro', 'match', 'paused'] } };

  const widgets = [
    ['WBP_StartupScreen', 'startup'], ['WBP_StudioIntroduction', 'studio_intro'], ['WBP_TitleScreen', 'title'], ['WBP_MainMenu', 'main_menu'], ['WBP_GameModeSelection', 'mode_select'],
    ['WBP_MatchConfiguration', 'match_config'], ['WBP_PlayerSlot', 'match_config'], ['WBP_CharacterSelection', 'character_select'], ['WBP_CharacterTile', 'character_select'], ['WBP_CharacterPreview', 'character_select'],
    ['WBP_ArenaSelection', 'arena_select'], ['WBP_PreMatchLobby', 'lobby'], ['WBP_LoadingScreen', 'loading'], ['WBP_Settings', 'settings'], ['WBP_TrainingMenu', 'training'], ['WBP_CharacterRoster', 'roster'],
    ['WBP_PauseMenu', 'paused'], ['WBP_VictoryScreen', 'victory'], ['WBP_MatchResults', 'results'], ['WBP_PlacementRow', 'results'], ['WBP_MatchAward', 'results'], ['WBP_DetailedStatistics', 'stats'], ['WBP_CareerStatistics', 'stats'], ['WBP_Credits', 'credits'], ['WBP_ConfirmationDialog', '*']
  ].map(([id, state]) => ({ id, state }));

  /* the 8 stat bars of the character screens -> keys of `character.ratings` (never duplicated in UI code) */
  const statBars = [['speed', 'Movement speed'], ['power', 'Attack power'], ['attackSpeed', 'Attack speed'], ['defense', 'Defense'], ['range', 'Attack range'], ['recovery', 'Recovery'], ['crowdControl', 'Crowd control'], ['difficulty', 'Difficulty']];

  LR.menuConfig = { states, transitions: T, mainMenu, modes, modeOrder, rules, ruleDefaults, presets, presetOrder, slotTypes, difficulties, capabilities, teamNames, teamColors, training, settingsCategories, tips, awards, credits, startup, tokens, sounds, music, widgets, statBars, maxSlots: 8 };
})();
