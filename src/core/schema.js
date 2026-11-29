/* ==== core/schema.js — character definition schema, defaults, validation (PURE) ====
   LR.defineCharacter({...}) merges your partial definition onto these defaults, validates it,
   freezes it (the simulation can never mutate character data) and registers it.

   Everything a character can configure lives in ONE object:
     id, name, color            identity
     portrait                   {src, accent}
     body                       {heightIn, weightLb}
     appearance                 model recipe, proportions, face texture, hair/beard/tattoo, glow, props
     stats                      speed, sprint, accel, jump, weight, knockback resistance, gravity scale
     shield                     strength (max), drain, regen, break stun
     moves                      combo[], heavy, run, air, slam, grab, dodge, airDodge   (universal moves)
     splash / ranged            ability slots (E / Q): ability id + that ability's numbers
     ultimate                   meter requirement, ability id, cutscene, vfx, audio
     ai                         AI profile id used when a bot plays this character
*/
(function () {
  const LR = globalThis.LR, U = LR.util;

  const defaults = {
    id: '', name: '', color: 0xffffff,
    accent: null,                 // UI / marker / effect colour when it differs from the body colour (null = use `color`)
    portrait: { src: null, accent: null },
    body: { heightIn: 70, weightLb: 170 },
    appearance: {
      model: 'humanoid', scale: 1, widthMul: .9, hair: 0x3b2a1a,
      beard: false, tattoo: false, faceTexture: null, glow: null, props: [],
      held: null,                 // prop id always shown in the right hand (e.g. a sword)
      mustache: null,             // hex colour, or null
      shieldColor: null           // shield bubble colour, or null = accent
    },
    stats: {
      speed: .1,                  // run speed (units / frame)
      sprintMult: 1.5,            // speed multiplier once sprinting
      accel: { ground: .07, decel: .09, sprint: .035, air: .018, airDecel: .004 },   // units / frame^2
      jumpVelocity: .26, doubleJumpVelocity: .26, jumps: 2,
      gravityScale: 1,
      reach: 1,                   // multiplier on every melee move's range
      weight: 1,                  // heavier = less knockback
      knockbackResistance: 0      // knockback is divided by weight * (1 + resistance)
    },
    shield: { max: 100, drain: .45, regen: .25, breakStun: 70, moveMult: .25 },
    moves: LR.moveset.standard({ damage: 6 }),
    splash: null,
    special: null,                // G: a third ability slot (Orange Llama's Crack a Cold One); same shape as splash / ranged
    archetype: '', ultimateText: '', abilityText: null,   // select-card copy ({name, text} list)
    hudMeter: null,               // {label, key (path in fighter.p), max, levels:[{at,name}]}: a character-specific HUD bar (Orange's Buzz Meter)
    ranged: null,
    ultimate: { ability: null, meterMax: 100, chargeMult: 1, audio: {} },   // chargeMult: per-character balance knob on top of the global pacing config
    passive: null,                // {ability, ...numbers}: an always-on ability whose tick(m,f,cfg) runs every frame (sets f.mod / f.p)
    taunt: null,                  // {frames, animation} cosmetic taunt (key T)
    ratings: null,                // optional 1..10 display ratings for the select card {speed, power, ...}
    description: '',              // select-card blurb
    tips: null,                   // select-card bullet points (how to play)
    personality: { sleepAfter: 0 }, // idle frames before the character dozes off (0 = never)
    combat: null,                 // per-character combat mechanics read by sim/identity.js: {sound, charge, momentum, heat, streak, tick}
    profile: null,                // select-screen moveset sheet: {weapon, strengths[], weaknesses[], stats{melee,ranged,speed,knockback,durability}, moves:[{cat,name,input,text}]}
    ai: 'default'
  };

  function validate(def) {
    const errs = [];
    if (!def.id) errs.push('missing id');
    if (!def.name) errs.push('missing name');
    const slots = { splash: def.splash, special: def.special, ranged: def.ranged, ultimate: def.ultimate, passive: def.passive };
    for (const s in slots) {
      const c = slots[s];
      if (!c) continue;
      if (!c.ability) { errs.push(s + ' has no ability id'); continue; }
      if (!LR.abilities.has(c.ability)) { errs.push(s + ' uses unregistered ability "' + c.ability + '"'); continue; }
      const ab = LR.abilities.get(c.ability);
      if (ab.slots && ab.slots.indexOf(s) < 0) errs.push('ability "' + c.ability + '" cannot be used in the ' + s + ' slot (allowed: ' + ab.slots.join(', ') + ')');
    }
    if (!def.moves.combo || !def.moves.combo.length) errs.push('moves.combo needs at least one hit');
    if (!LR.aiProfiles.has(def.ai)) errs.push('unknown ai profile "' + def.ai + '"');
    if (errs.length) throw new Error('Character "' + (def.id || '?') + '" invalid: ' + errs.join('; '));
  }

  LR.accentOf = def => def.accent != null ? def.accent : def.color;
  LR.schema = { defaults, merge: U.merge, deepFreeze: U.deepFreeze };
  LR.defineCharacter = function (partial) {
    const def = U.merge(defaults, partial);
    validate(def);
    U.deepFreeze(def);
    LR.characters.register(def.id, def);
    return def;
  };
})();
