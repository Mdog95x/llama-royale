/* ==== ui/settings.js — settings + profile store (BROWSER; the rules live in the pure LR.save, app/model.js) ====
   LR.settings  flat values every system reads (LR.settings.<name>)
   LR.profile   { bindings, matchConfig, training, presets, lastCharacter }  — everything else that persists
   LR.saveSettings()  writes one versioned JSON document under LR.save.KEY. Older saves (LR.save.LEGACY_KEYS) are read once and migrated;
   the old key is left untouched so an older build still works. localStorage is wrapped: it can throw or come back empty. */
(function () {
  const LR = globalThis.LR, SV = LR.save;
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  let legacy = null; for (const k of SV.LEGACY_KEYS) legacy = legacy || read(k);
  const P = SV.load(read(SV.KEY), legacy);
  const S = LR.settings = P.settings;
  LR.profile = { bindings: P.bindings, matchConfig: P.matchConfig, training: P.training, presets: P.presets, lastCharacter: P.lastCharacter, migratedFrom: P.migratedFrom, seenOpening: P.seenOpening, career: P.career || LR.career.create(), radio: P.radio };
  /* legacy direct-start path (tests, LR_AUTOSTART): the old temporary character select + pacing options */
  S.character = P.lastCharacter;
  { const r = LR.pacing.resolve(legacy && legacy.match); S.match = { preset: r.preset, lives: r.lives, minutes: r.minutes, ultFreq: r.ultFreq, power: r.power, startDamage: r.startDamage, farmChaos: r.farmChaos, arenaSize: r.arenaSize }; }
  LR.saveSettings = function () {
    try { localStorage.setItem(SV.KEY, JSON.stringify(SV.serialize({ settings: S, bindings: LR.profile.bindings, lastCharacter: LR.profile.lastCharacter, matchConfig: LR.profile.matchConfig, training: LR.profile.training, presets: LR.profile.presets, seenOpening: LR.profile.seenOpening, career: LR.profile.career, radio: LR.profile.radio }))); return true; } catch (e) { return false; }
  };
  if (P.migratedFrom) LR.saveSettings();
})();
