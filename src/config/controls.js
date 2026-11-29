/* ==== config/controls.js — input action map + player settings defaults (PURE data) ====
   Devices are mapped to ACTIONS here, in ONE place. The input layer only ever asks "is <action> held?",
   so a gamepad profile or a rebinding screen later just supplies a different `bindings` table.
   Codes: KeyboardEvent.code values, plus 'Mouse0' (left), 'Mouse1' (middle), 'Mouse2' (right button). */
(function () {
  const LR = globalThis.LR;

  const bindings = {
    forward: ['KeyW'], back: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
    jump: ['Space'],
    attack: ['Mouse0'],                       // tap = combo, hold + release = charged heavy, sprint = running attack, air = aerial
    shield: ['Mouse2'],                       // hold; first ~100 ms of a raise is the perfect-shield window
    dodge: ['ShiftLeft', 'ShiftRight'],       // with direction = dodge that way; none = backward; in the air = air dodge
    ranged: ['KeyQ'], splash: ['KeyE'], special: ['KeyG'], special2: ['KeyV'],
    grab: ['KeyR'],                           // R = grab, then R/click again (with a direction) to throw
    ultimate: ['KeyF'],
    taunt: ['KeyT'],                          // cosmetic taunt (characters that define one)
    slam: ['ControlLeft', 'KeyC'],            // airborne only. KeyC is the alternative because browsers reserve Ctrl combos
    scoreboard: ['Tab'],
    pause: ['Escape'],
    lookLeft: ['ArrowLeft'], lookRight: ['ArrowRight'], lookUp: ['ArrowUp'], lookDown: ['ArrowDown']
  };

  /* Player-adjustable settings (persisted by ui/settings.js). `min/max/step` drive the settings sliders. */
  const settings = {
    sensitivity: { value: 1, min: .3, max: 3, step: .05, label: 'Mouse sensitivity' },
    cameraDistance: { value: 9, min: 5, max: 16, step: .5, label: 'Camera distance' },
    fov: { value: 60, min: 45, max: 90, step: 1, label: 'Field of view' },
    shake: { value: 1, min: 0, max: 1, step: .05, label: 'Camera shake (0 = off)' },
    impactFx: { value: 1, min: 0, max: 1, step: .05, label: 'Impact effects intensity (flashes, sparks, speed lines)' },
    showHitboxes: { value: false, label: 'Show hitboxes and hurtboxes (developer view, also F9)' },
    muteAll: { value: false, label: 'Mute all audio' },
    soundOn: { value: true, label: 'Sound (effects, voices, ambience)' },
    musicOn: { value: true, label: 'Music' },
    voiceVolume: { value: 1, min: 0, max: 1, step: .05, label: 'Character voice volume' },
    musicShuffle: { value: true, label: 'Gameplay music shuffle (off = playlist order)' },
    nowPlaying: { value: true, label: 'Now Playing notification' },
    volume: { value: .6, min: 0, max: 1, step: .05, label: 'Master volume' },
    musicVolume: { value: 1, min: 0, max: 1, step: .05, label: 'Music volume' },
    sfxVolume: { value: 1, min: 0, max: 1, step: .05, label: 'Sound effects volume' },
    ambientVolume: { value: 1, min: 0, max: 1, step: .05, label: 'Ambient environment volume' },
    muteUnfocused: { value: true, label: 'Mute when the game is not focused' },
    skipStartup: { value: false, label: 'Skip all startup screens (logos and cinematic)' },
    quickResults: { value: false, label: 'Quick results (skip the victory ceremony)' },
    defeatCommentary: { value: true, label: 'Last-place commentary in the victory ceremony' },
    openingMode: { value: 'first', options: ['first', 'always', 'never'], label: 'Play opening cinematic at launch' },
    cinematicVolume: { value: 1, min: 0, max: 1, step: .05, label: 'Cinematic volume' },
    skipArenaIntro: { value: false, label: 'Skip arena introductions' },
    menuBackgrounds: { value: true, label: 'Animated menu backgrounds' },
    defaultDifficulty: { value: 'normal', options: ['easy', 'normal', 'hard', 'expert'], label: 'Default AI difficulty' },
    defaultPreset: { value: 'standard', options: ['standard', 'duel', 'llama_games', 'chaos', 'custom'], label: 'Default match preset' },
    renderScale: { value: 1, min: .5, max: 1, step: .05, label: 'Rendering resolution' },
    shadows: { value: true, label: 'Shadows' },
    textSize: { value: 1, min: .85, max: 1.3, step: .05, label: 'Interface text size' },
    subtitleSize: { value: 1, min: .8, max: 1.6, step: .1, label: 'Subtitle size' },
    highContrast: { value: false, label: 'High-contrast interface' },
    ultMusicVolume: { value: .8, min: 0, max: 1, step: .05, label: 'Ultimate music volume (independent of Volume; Volume 0 still mutes everything)' },
    chewVolume: { value: 1, min: 0, max: 1, step: .05, label: 'Chewing sounds volume (Grey Llama; 0 = silent)' },
    transformVolume: { value: 1, min: 0, max: 1, step: .05, label: 'Transformation sounds volume (Grey Llama)' },
    rageVoiceVolume: { value: 1, min: 0, max: 1, step: .05, label: 'Rage vocalisation volume (Grey Llama)' },
    impactVolume: { value: 1, min: 0, max: 1, step: .05, label: 'Combat impact sounds volume (Grey Llama)' },
    reducedChewing: { value: false, label: 'Reduced chewing sounds (soft cartoon blips instead; sequence and warnings unchanged)' },
    invertY: { value: false, label: 'Invert vertical look' },
    voice: { value: true, label: 'Character voice lines (speech)' },
    fictionalBeer: { value: false, label: 'Clear Llama: use the fictional green-bottle beer ("Green Lager") instead of the real brand' }
  };
  Object.assign(settings, LR.hudConfig.settings);                          // battle-HUD settings (config/hud.js) share the same store and pause-menu renderer


  const names = {
    forward: 'Move forward', back: 'Move back', left: 'Move left', right: 'Move right', jump: 'Jump / double jump (while charging a heavy: UP heavy)',
    attack: 'Attack (tap = combo, hold + release = charged heavy; with Shield held in the air = aerial heavy)', shield: 'Shield (hold) / tech (press just before landing from a launch)', dodge: 'Dodge / air dodge', ranged: 'Ranged', splash: 'Splash ability', special: 'Special ability (characters that have one)', special2: 'Second special ability (characters that have one)',
    grab: 'Grab / throw', ultimate: 'Ultimate', taunt: 'Taunt (cosmetic)', slam: 'Ground slam (air) / DOWN heavy (while charging)', scoreboard: 'Scoreboard (hold)', pause: 'Pause / settings'
  };

  const pretty = c => ({ Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', Space: 'Space', Escape: 'Esc' }[c] || c.replace(/^Key/, '').replace(/^Arrow/, '↑↓←→'.length ? 'Arrow ' : ''));

  LR.controls = Object.freeze({
    defaults: Object.freeze(Object.fromEntries(Object.entries(bindings).map(([k, v]) => [k, Object.freeze(v.slice())]))),
    settings: Object.freeze(settings), names: Object.freeze(names), pretty,
    /* A fresh mutable copy: the active, rebindable table. */
    createBindings() { return Object.fromEntries(Object.entries(bindings).map(([k, v]) => [k, v.slice()])); },
    labels: Object.freeze({ splash: 'E', ranged: 'Q', special: 'G', special2: 'V', ultimate: 'F', grab: 'R', dodge: 'Shift', slam: 'Ctrl' })
  });
})();
