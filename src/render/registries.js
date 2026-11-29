/* ==== render/registries.js — extension points for visuals (BROWSER) ====
   Characters plug their look in here instead of editing the renderer:
     LR.render.rigs        model recipes            ('humanoid')
     LR.render.props       attachable props         ('pink_guitar')
     LR.render.animations  arm/prop poses by id     ('punch', 'guitar_strum')
     LR.render.visuals     projectile/hazard meshes ('orb', 'lettuce', 'pt_cruiser') */
(function () {
  const LR = globalThis.LR;
  LR.render = LR.render || {};
  LR.render.rigs = LR.registry('rig model');
  LR.render.props = LR.registry('prop');
  LR.render.animations = LR.registry('animation');
  LR.render.visuals = LR.registry('entity visual');
  /* Per-character plug-ins that keep character-specific looks OUT of the shared renderer:
       poseHooks   id -> (P, ctx) -> true when it fully poses the fighter (sleep, victory, taunt, slam...)
       charFx      id -> {init(ctx)->state, frame(ctx)}   per-fighter extras: flame trails, props in the world, status meshes
       attackPoses move.animation -> (P, phase, p, attack) arm/torso pose for a melee move (shared table, see animations.js)
       hitFx       hit `fx` tag -> spark/ring recipe (see renderer.js)
       onEvent(type, fn)   extra reactions to simulation events (explosions, tornado, ...) */
  LR.ui = LR.ui || {};
  LR.ui.portraits = LR.registry('select-card portrait');   // id -> def => HTML string (animated SVG/CSS) for the character card
  LR.render.poseHooks = LR.registry('pose hook');
  LR.render.charFx = LR.registry('character fx');
  const listeners = {};
  LR.render.onEvent = (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
  LR.render.eventListeners = listeners;
})();
