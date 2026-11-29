/* ==== config/branding.js — official corporate, franchise and game identity (PURE data; exported to JSON for Unreal) ====
   THE single source for every name, tagline, version and brand reference. Screens, credits, the window title, save-data identifiers and
   the documentation generator all read LR.branding; nothing else hard-codes these strings.
   Architecture: Schneeburg Industries (parent) -> Schneeburg Gaming (division) -> The Llama Games (franchise) -> Llama Royale (game #1).
   `franchise.games` lists RELEASED / in-development entries only; a future game is added there with its own id (no announcements live here).
   Logos: `asset: null` means "no official artwork supplied" -> the UI shows the typography-based PLACEHOLDER described by `placeholder`.
   A supplied logo (assets/branding/<file>) is shown unaltered (object-fit: contain, no recolour, no crop). */
(function () {
  const LR = globalThis.LR;
  const game = {
    id: 'llama_royale', title: 'Llama Royale', shortTitle: 'Llama Royale', tagline: 'Let the Chaos Begin',
    version: LR.version, build: 'browser-prototype', stage: 'Pre-alpha prototype'
  };
  const franchise = { id: 'the_llama_games', name: 'The Llama Games', games: ['llama_royale'], inspiredBy: 'Inspired by the Llama Games in Cadillac, Michigan.' };
  LR.branding = Object.freeze({
    schema: 'schneeburg.branding/1',
    parent: Object.freeze({ id: 'schneeburg_industries', name: 'Schneeburg Industries',
      logo: Object.freeze({ asset: null, expectedFile: 'assets/branding/schneeburg_industries_logo', placeholder: 'wordmark', note: 'Official corporate logo NOT yet supplied to the project. Never redraw or modify it: drop the original file in and set `asset`.' }) }),
    studio: Object.freeze({ id: 'schneeburg_gaming', name: 'Schneeburg Gaming', relation: 'A Division of Schneeburg Industries', role: 'Developed and published by Schneeburg Gaming.',
      logo: Object.freeze({ asset: null, expectedFile: 'assets/branding/schneeburg_gaming_logo', placeholder: 'wordmark', note: 'TEMPORARY typography placeholder. Not an approved logo; replace when official artwork exists.' }) }),
    franchise: Object.freeze(franchise),
    game: Object.freeze(Object.assign({}, game, { fullTitle: franchise.name + ': ' + game.title, logo: Object.freeze({ asset: null, placeholder: 'wordmark', hierarchy: ['THE LLAMA GAMES', 'LLAMA ROYALE', 'LET THE CHAOS BEGIN'] }) })),
    presents: 'Schneeburg Gaming Presents',
    credits: Object.freeze(['Developed and published by Schneeburg Gaming.', 'A division of Schneeburg Industries.', 'Inspired by the Llama Games in Cadillac, Michigan.']),
    colors: Object.freeze({ background: '#10151D', panel: '#242D39', text: '#F4F6F8', accent: '#FACC15', titleWhite: '#FFFFFF', titleGold: '#FACC15', muted: '#9AA6B5', danger: '#EF4444' }),
    typography: Object.freeze({ display: 'Barlow Condensed', fallback: "'Barlow Condensed','Oswald','Arial Narrow','Roboto Condensed',Impact,system-ui,sans-serif", weights: Object.freeze({ title: 800, heading: 700, body: 500 }) }),
    /* identifiers for save data and future executable / store metadata */
    app: Object.freeze({ windowTitle: franchise.name + ': ' + game.title, executable: 'LlamaRoyale', bundleId: 'com.schneeburggaming.thellamagames.llamaroyale', company: 'Schneeburg Gaming', copyrightHolder: 'Schneeburg Industries',
      saveKey: 'schneeburg-gaming.the-llama-games.llama-royale.save', legacySaveKeys: Object.freeze(['llama-royale-settings-v1']) }),
    versionLabel: 'v' + LR.version + ' · ' + game.stage
  });
})();
