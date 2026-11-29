/* ==== config/soundtrack.js — the Llama Royale Original Game Soundtrack as DATA (PURE; exported with the menu data for Unreal) ====
   The 14 supplied recordings, their official display titles and order, which ones play where, and the saved Llama Radio preferences.
   The recordings are used exactly as supplied (assets/soundtrack/, byte-identical; the build verifies it). Duration / loudness / gain / climax come
   from tools/analyze-soundtrack.py (assets/soundtrack/analysis.json) and are merged in at build time into LR.assets.soundtrack.
   NEVER synthesised: the browser has no placeholder music for these. Adding a track later = one more row here + the file + `python3 tools/analyze-soundtrack.py`. */
(function () {
  const LR = globalThis.LR, B = LR.branding;
  /* role: 'theme' = intro, title and victory (starts at its climax section) · 'select' = the main menu and every screen after it, including character / map selection.
     gameplay: on by default in the battle playlist (the Main Theme and the Retro edition are the menu music, so they start off the playlist; players can enable them). */
  const tracks = [
    { id: 'main_theme', no: 1, title: 'The Llama Games — Main Theme', file: '01_main_theme.mp3', source: 'Llama Games Game.mp3', role: 'theme', gameplay: false },
    { id: 'brawler', no: 2, title: 'Brawler in Llama Land', file: '02_brawler_in_llama_land.mp3', source: 'Brawler in Llama land (1).mp3', gameplay: true },
    { id: 'great_journey', no: 3, title: 'The Great Journey', file: '03_the_great_journey.mp3', source: 'Great Journey Game version.mp3', gameplay: true },
    { id: 'reclaimer', no: 4, title: 'Reclaimer', file: '04_reclaimer.mp3', source: 'reclaimer game version.mp3', gameplay: true },
    { id: 'covenant', no: 5, title: 'The Covenant', file: '05_the_covenant.mp3', source: 'The Covenant game.mp3', gameplay: true },
    { id: 'heretic', no: 6, title: 'The Heretic', file: '06_the_heretic.mp3', source: 'The heretic game.mp3', gameplay: true },
    { id: 'flood', no: 7, title: 'The Flood', file: '07_the_flood.mp3', source: 'Flood Game.mp3', gameplay: true },
    { id: 'beneath_the_ring', no: 8, title: 'Beneath the Ring', file: '08_beneath_the_ring.mp3', source: 'Beneath the ring game.mp3', gameplay: true },
    { id: 'llamas_on_a_boat', no: 9, title: 'Llamas on a Boat', file: '09_llamas_on_a_boat.mp3', source: 'Llamas on a boat game.mp3', gameplay: true },
    { id: 'jordans_in_the_lambo', no: 10, title: 'Jordans in the Lambo', file: '10_jordans_in_the_lambo.mp3', source: 'Jordans in the lambo game.mp3', gameplay: true },
    { id: 'aaron_hernandez', no: 11, title: 'Aaron Hernandez', file: '11_aaron_hernandez.mp3', source: 'Aaron Hernandez game.mp3', gameplay: true },
    { id: 'green_eggs_and_ham', no: 12, title: 'Green Eggs & Ham', file: '12_green_eggs_and_ham.mp3', source: 'Green Eggs and Ham game.mp3', gameplay: true },
    { id: 'chop_da_onions', no: 13, title: 'Chop Da Onions', file: '13_chop_da_onions.mp3', source: 'chop da onions game.mp3', gameplay: true },
    { id: 'retro_8bit', no: 14, title: 'The Llama Games — Retro 8-Bit Edition', file: '14_retro_8bit_edition.mp3', source: 'Llama games 8 bit.mp3', role: 'select', gameplay: false }
  ];
  const byId = {}; tracks.forEach(t => { byId[t.id] = t; });

  const album = {
    heading: B.game.fullTitle.toUpperCase(), title: 'Original Game Soundtrack', count: tracks.length, countText: tracks.length + ' Tracks',
    subtitle: B.game.title + ' — Original Soundtrack', producedBy: 'Produced by ' + B.studio.name, relation: B.studio.relation
  };

  /* which track plays in which context when the player has not picked one in Llama Radio (audio/music.js maps application states to contexts) */
  const contexts = { intro: 'main_theme', menu: 'retro_8bit', select: 'retro_8bit', victory: 'main_theme' };

  const REPEAT = ['off', 'one', 'all'];
  const defaults = () => ({ favorites: [], disabled: tracks.filter(t => !t.gameplay).map(t => t.id), shuffle: false, repeat: 'all', filter: 'all' });
  /* saved Llama Radio preferences: favourites, tracks switched off for gameplay, shuffle, repeat mode, list filter. Hostile / old data falls back to defaults. */
  function cleanPrefs(raw) {
    const d = defaults(); if (!raw || typeof raw !== 'object') return d;
    const ids = a => Array.isArray(a) ? tracks.map(t => t.id).filter(id => a.indexOf(id) >= 0) : null;
    const fav = ids(raw.favorites), dis = ids(raw.disabled);
    const o = { favorites: fav || d.favorites, disabled: dis || d.disabled, shuffle: raw.shuffle === true, repeat: REPEAT.indexOf(raw.repeat) >= 0 ? raw.repeat : d.repeat, filter: raw.filter === 'favorites' ? 'favorites' : 'all' };
    if (o.disabled.length >= tracks.length) o.disabled = d.disabled;                                   // never leave the gameplay playlist empty
    return o;
  }
  const fmtTime = s => { s = Math.max(0, Math.floor(+s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  LR.soundtrack = { tracks, byId, album, contexts, defaults, cleanPrefs, REPEAT, fmtTime, order: tracks.map(t => t.id) };
})();
