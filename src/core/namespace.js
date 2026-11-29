/* ==== core/namespace.js — global namespace + registries (PURE: no DOM, no THREE) ==== */
var LR = globalThis.LR = globalThis.LR || {};
LR.version = '0.33.0';

/* A registry is a named lookup table. Characters, abilities, arenas, rulesets and AI profiles
   all register here, so the game core never has to "know" any specific one. */
LR.registry = function (kind) {
  const map = new Map();
  return {
    kind,
    register(id, value) {
      if (map.has(id)) throw new Error(kind + ' already registered: ' + id);
      map.set(id, value);
      return value;
    },
    get(id) {
      if (!map.has(id)) throw new Error('Unknown ' + kind + ' "' + id + '" (registered: ' + [...map.keys()].join(', ') + ')');
      return map.get(id);
    },
    has(id) { return map.has(id); },
    ids() { return [...map.keys()]; },
    all() { return [...map.values()]; }
  };
};

LR.characters = LR.registry('character');
LR.abilities = LR.registry('ability');
LR.arenas = LR.registry('arena');
LR.rulesets = LR.registry('ruleset');
LR.aiProfiles = LR.registry('AI profile');
LR.sim = LR.sim || {};
