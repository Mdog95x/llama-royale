/* ==== characters/white_llama/entities.js — White Llama's world objects and event effects (BROWSER) ====
   Entity visuals: white_furn (every flying / dropping / standing piece of furniture), white_can (the thrown empty IPA can), white_glob (the Poopy Finger Flick).
   Transient props: the GLASS table that appears for Table Smasher / the cutscene / the Hand of Filth, then shatters into two tilted halves + glass shards (K.tmp, ticked by the owner's charFx).
   Event effects: Table Rage level-ups, smashes, throws, tackle, Don't Touch Me, hygiene dirt + flies, and the whole Triple IPA Meltdown.
   Everything is a cartoon: brown smudges, glass shards and wood splinters (chairs etc.), never anything graphic. All meshes come from cached geometry; transient props are pooled and capped.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.whiteKit, C = K.C, PI = Math.PI;
  const { clamp, ease, parts, add, SPH } = K;
  const on = R.onEvent, ring = (c, x, y, z, col, a, b, l, o) => c.fx.ring('ground', x, Math.max(.06, y + .08), z, col, a, b, l, o);

  /* ---------------------------------------------------------------- entity visuals */
  R.visuals.register('white_furn', e => {
    const v = e.visual || {}, root = new THREE.Group(), body = K.furn(v.kind, v.big); root.add(body);
    const sp = v.spin || 0;
    root.userData.update = (en, c) => {
      if (v.fixed) {                                                          // ultimate furniture: drops from above, then sits, then shrinks away at the end
        const k = clamp(en.age / (v.drop || 26), 0, 1), fall = (1 - k * k) * 7; body.position.y = fall; body.rotation.set((1 - k) * .6, (1 - k) * 1.2, 0);
        const lf = en.life != null ? en.life : 99; if (lf < 12) body.scale.setScalar(Math.max(.05, lf / 12));
        if (k >= 1 && !en.landed) { en.landed = true; c.fx.puff(en.x, en.y + .1, en.z, C.DUST, .3, .6, 0); }
      } else { root.rotation.set(en.age * (.2 + sp * .25), en.age * (.3 + sp * .1), en.age * .15 * sp); if (c.frame % 4 === 0) c.fx.puff(en.x, en.y, en.z, C.DUST, .12, .3, 0); }
    };
    root.userData.dispose = () => { };
    return root;
  });
  R.visuals.register('white_can', e => {
    const root = new THREE.Group();
    root.add(parts([['cyl', C.CAN, .1, .28, .1, 0, 0, 0], ['cyl', C.CANG, .104, .18, .104, 0, 0, 0], ['cyl', C.FOAM, .106, .03, .106, 0, .02, 0]]));
    root.userData.update = (en, c) => { root.rotation.set(en.age * .5, en.age * .3, en.age * .2); };
    root.userData.dispose = () => { };
    return root;
  });
  R.visuals.register('white_glob', e => {
    const root = new THREE.Group(), g = new THREE.Mesh(SPH(), K.std(C.BROWN, { roughness: .4 })); g.scale.set(.2, .16, .2); root.add(g);
    const d = new THREE.Mesh(SPH(), add(C.STAIN, .3)); d.scale.setScalar(.34); root.add(d);
    root.userData.update = (en, c) => { g.scale.set(.2 + Math.sin(en.age * .5) * .03, .16 - Math.sin(en.age * .5) * .02, .2); if (c.frame % 3 === 0) c.fx.puff(en.x, en.y, en.z, C.STAIN, .09, .3, 0); };
    root.userData.dispose = () => { d.material.dispose(); };
    return root;
  });

  /* ---------------------------------------------------------------- transient props (a table that rises, waits, breaks) */
  const TMP = K.tmp = [], CAP = 14;
  function addTmp(c, kind, x, y, z, ang, big) {
    if (TMP.length >= CAP) { const o = TMP.shift(); c.scene.remove(o.g); }
    const g = K.furn(kind, big), o = { g, x, y, z, ang, t: 0, st: 'rise', life: 0, big: !!big, halves: null, kind };
    g.position.set(x, y, z); g.rotation.y = ang; g.scale.setScalar(.01); c.scene.add(g); TMP.push(o); return o;
  }
  function breakTmp(c, o, force) {
    if (!o || o.st === 'broke') return;
    o.st = 'broke'; o.t = 0; c.scene.remove(o.g);
    const h1 = K.furn(o.kind, o.big), h2 = K.furn(o.kind, o.big); [h1, h2].forEach((h, i) => { h.position.set(o.x + (i ? .5 : -.5), o.y, o.z); h.rotation.y = o.ang; h.userData.s = i ? 1 : -1; c.scene.add(h); }); o.halves = [h1, h2];
    K.debris(c, o.kind, o.x, o.y + .8, o.z, force ? 44 : 28, { speed: force ? 9 : 6 });
    if (K.isGlass(o.kind)) c.fx.ring('sphere', o.x, o.y + .95, o.z, 0xe6f7ff, .3, force ? 2.6 : 1.8, .22, .5);     // a bright glass-burst flash
  }
  K.tickTmp = function (c) {
    for (let i = TMP.length - 1; i >= 0; i--) {
      const o = TMP[i]; o.t++;
      if (o.st === 'rise') { const k = ease(clamp(o.t / 16, 0, 1)); o.g.scale.setScalar(Math.max(.01, k)); o.g.position.y = o.y + (1 - k) * -1.2; if (o.t > 600) { c.scene.remove(o.g); TMP.splice(i, 1); } }
      else if (o.st === 'broke') {
        const k = clamp(o.t / 26, 0, 1);
        o.halves.forEach(h => { h.rotation.z = h.userData.s * ease(k) * 1.1; h.position.x = o.x + h.userData.s * (.4 + k * .9); h.position.y = o.y + Math.sin(k * PI) * .5; const f = o.t > 50 ? clamp(1 - (o.t - 50) / 22, .01, 1) : 1; h.scale.setScalar(f); });
        if (o.t > 74) { o.halves.forEach(h => c.scene.remove(h)); TMP.splice(i, 1); }
      }
    }
  };
  K.clearTmp = function (scene) { TMP.forEach(o => { scene.remove(o.g); if (o.halves) o.halves.forEach(h => scene.remove(h)); }); TMP.length = 0; };
  const latest = (id) => { for (let i = TMP.length - 1; i >= 0; i--) if (TMP[i].st === 'rise' && TMP[i].owner === id) return TMP[i]; return null; };

  /* ---------------------------------------------------------------- hit effect recipes */
  const HF = R.hitFx, WD = [C.WOOD, C.WOODL, C.DUST, 0xffffff];
  HF.white_1 = { n: 5, c: [C.DIRTY, C.STAIN, 0xffffff], size: .09, ring: .7, rc: C.STAIN }; HF.white_2 = { n: 7, c: [C.DIRTY, C.STAIN, 0xffffff], size: .1, ring: .9, rc: C.STAIN };
  HF.white_3 = { n: 16, c: [C.DIRTY, C.BROWN, 0xffffff], size: .14, ring: 2.0, rc: C.DUST }; HF.table_smash = { n: 30, c: [0xffffff, C.GLASS, 0xe6f7ff, C.GLASSE], size: .12, ring: 3.2, rc: C.GLASS };
  HF.flick = { n: 8, c: [C.BROWN, C.STAIN], size: .1, ring: .9, rc: C.STAIN }; HF.tackle = { n: 22, c: [0xffffff, C.GLASS, 0xe6f7ff, C.GLASSE], size: .11, ring: 2.4, rc: C.GLASS };
  HF.dtm = { n: 14, c: [C.DIRTY, C.STAIN, 0xffffff], size: .12, ring: 1.6, rc: C.DIRTY }; HF.furn = { n: 18, c: WD, size: .15, ring: 2.0, rc: C.WOODL };
  HF.furn_wave = { n: 12, c: WD, size: .15, ring: 2.6, rc: C.GLOW }; HF.hand_of_filth = { n: 40, c: [C.WHITE, C.RED, C.BROWN, C.WOODL], size: .22, ring: 5, rc: C.GLOW };
  HF.can = HF.can || { n: 6, c: [C.CAN, C.BEER, C.FOAM], size: .09, ring: .9, rc: C.BEER };

  /* ---------------------------------------------------------------- event effects: Rage, abilities, hygiene */
  on('rage_level', (ev, c) => { if (ev.up) { ring(c, ev.x, ev.y, ev.z, ev.level >= 3 ? C.RED : C.WOODL, .5, 1.6 + ev.level * .4, .4, .5); K.splinters(c, ev.x, ev.y + 1.2, ev.z, 6 + ev.level * 4, { speed: 2 + ev.level, up: 2 }); } });
  on('rage_full', (ev, c) => { c.fx.ring('sphere', c.m.fighters[ev.id].x, c.m.fighters[ev.id].y + 1.2, c.m.fighters[ev.id].z, C.RED, .4, 3, .4, .5); });
  on('rage_spend', (ev, c) => { const f = c.m.fighters[ev.id]; if (f) K.splinters(c, f.x, f.y + 1.6, f.z, 10, { speed: 3 }); });
  on('table_summon', (ev, c) => { const o = addTmp(c, 'dining_table', ev.x, ev.y, ev.z, Math.atan2(ev.dx, ev.dz) + PI / 2, ev.emp); o.owner = ev.id; K.dust(c, ev.x, ev.y + .1, ev.z, 5); });
  on('table_break', (ev, c) => { const o = latest(ev.id); if (o) breakTmp(c, o, ev.emp); else K.shards(c, ev.x, ev.y + .8, ev.z, 28); c.shock.v = Math.max(c.shock.v, ev.emp ? .35 : .18); ring(c, ev.x, ev.y, ev.z, C.DUST, .5, ev.emp ? 5.2 : 3.4, .4, .6); K.dust(c, ev.x, ev.y + .2, ev.z, 12, { speed: 5 }); if (ev.emp) ring(c, ev.x, ev.y, ev.z, C.RED, .4, 4.4, .35, .5); });
  on('ipa_open', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.3, ev.z, C.BEER, .3, 1.0, .3, .35); });
  on('ipa_drunk', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.6, ev.z, 14, { color: [C.BEER, C.FOAM, 0xffffff], speed: 2.4, up: 2, size: .1, life: .6, grav: 5 }); ring(c, ev.x, ev.y, ev.z, C.BEER, .5, 2.2, .45, .45); });
  on('can_inspect', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.8, ev.z, 3, { color: [C.FOAM, C.BEER], speed: .6, up: .6, size: .06, life: .5, grav: 0 }); });
  on('flick_start', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.BROWN, .4, .8, ev.frames / 60, .3); });
  on('flick_throw', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 5, { color: [C.BROWN, C.STAIN], speed: 2.4, size: .09, life: .4, grav: 1, dirX: ev.dx, dirZ: ev.dz, bias: 3 }); });
  on('flick_hit', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 8, { color: [C.BROWN, C.STAIN, C.DIRTY], speed: 2.2, size: .12, life: .5, grav: 2 }); });
  on('disgusted', (ev, c) => { const f = c.m.fighters[ev.id]; if (f) c.fx.burst(f.x, f.y + 2.0, f.z, 5, { color: [0x9aa84a, 0x7a8a2a], speed: 1, up: 1.2, size: .1, life: .6, grav: -.5 }); });
  on('hyg_disgust', (ev, c) => { c.fx.burst(ev.x, ev.y + .8, ev.z, 6, { color: [0x9aa84a, 0x7a8a2a, C.FLY], speed: 1.2, up: 1.5, size: .1, life: .7, grav: -.5 }); });
  on('furn_summon', (ev, c) => { K.dust(c, ev.x, ev.y + .2, ev.z, 4, { speed: 1.2 }); });
  on('furn_throw', (ev, c) => { c.fx.burst(ev.x, ev.y, ev.z, 5, { color: WD, speed: 2.4, size: .1, life: .4, grav: 1, dirX: ev.dx, dirZ: ev.dz, bias: 3 }); if (ev.emp) c.fx.ring('sphere', ev.x, ev.y, ev.z, C.RED, .3, 1.5, .3, .5); });
  on('furn_break', (ev, c) => { K.debris(c, ev.kind, ev.x, ev.y + .3, ev.z, ev.emp ? 34 : 20, { speed: ev.emp ? 8 : 5 }); ring(c, ev.x, ev.y, ev.z, C.WOODL, .4, ev.emp ? 4 : 2.6, .35, .55); c.shock.v = Math.max(c.shock.v, ev.emp ? .22 : .1); });
  on('tackle_start', (ev, c) => { const o = addTmp(c, 'dining_table', ev.x + ev.dx * .9, ev.y + (ev.air ? 0 : 0), ev.z + ev.dz * .9, Math.atan2(ev.dx, ev.dz) + PI / 2, ev.emp); o.owner = ev.id; o.tackle = true; K.dust(c, ev.x, ev.y + .2, ev.z, 8, { speed: 3 }); });
  on('tackle_dust', (ev, c) => { K.dust(c, ev.x, ev.y + .15, ev.z, 3, { dirX: -ev.dx, dirZ: -ev.dz, bias: 2, speed: 1.4 }); });
  on('tackle_break', (ev, c) => { const o = latest(ev.id); if (o) breakTmp(c, o, ev.emp); else K.shards(c, ev.x, ev.y, ev.z, 26); c.shock.v = Math.max(c.shock.v, ev.hit ? .22 : .08); ring(c, ev.x, ev.y - .5, ev.z, C.WOODL, .4, ev.hit ? 3.4 : 2.2, .35, .55); });
  on('dtm_start', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.DIRTY, 1.5, .7, ev.frames / 60, .3); });
  on('dtm_catch', (ev, c) => { c.shock.v = Math.max(c.shock.v, .16); c.fx.burst(ev.x, ev.y, ev.z, 16, { color: [C.DIRTY, C.STAIN, 0xffffff], speed: 5, size: .14, life: .5, grav: 1 }); c.fx.ring('sphere', ev.x, ev.y, ev.z, 0xffffff, .4, 2.4, .3, .5); });
  on('dtm_fizzle', (ev, c) => { K.dust(c, ev.x, ev.y + 1, ev.z, 3, { speed: .8, size: .12 }); });
  on('dirt_puff', (ev, c) => { c.fx.burst(ev.x, ev.y + .3 + Math.random() * 1.5, ev.z, 2, { color: [C.DUST, C.STAIN], speed: .8, up: .4, size: .14, life: .8, grav: -.1, spread: 1.0 }); });
  on('fly_swarm', (ev, c) => { c.fx.burst(ev.x, ev.y + .2, ev.z, 4, { color: [C.FLY], speed: 1.5, up: 1.0, size: .05, life: 1.2, grav: -.3, spread: 1.4 }); });
  on('overload_wave', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.GLOW, .4, ev.radius, .35, .55); c.fx.burst(ev.x, ev.y + .8, ev.z, 8, { color: [C.GLOW, C.BROWN, C.FLY], speed: 4, size: .1, life: .5, grav: 1 }); });

  /* ---------------------------------------------------------------- the Triple IPA Meltdown */
  on('ipa_pull', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.3, ev.z, C.BEER, .3, 1.4, .4, .45); });
  on('ipa_chug_end', (ev, c) => { c.fx.burst(ev.x, ev.y + 1.8, ev.z, 20, { color: [C.BEER, C.FOAM, 0xffffff], speed: 3, up: 3, size: .12, life: .8, grav: 5 }); });
  on('ipa_crush', (ev, c) => { c.shock.v = Math.max(c.shock.v, .12); c.fx.burst(ev.x, ev.y + 1.5, ev.z, 18, { color: [C.CAN, C.CANG, C.FOAM, 0xffffff], speed: 4, up: 2, size: .1, life: .6, grav: 6 }); c.fx.ring('sphere', ev.x, ev.y + 1.4, ev.z, 0xffffff, .3, 2.2, .3, .6); });
  on('rage_max', (ev, c) => { c.shock.v = Math.max(c.shock.v, .22); c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.RED, .4, 4.5, .55, .55); ring(c, ev.x, ev.y, ev.z, C.RED, .6, 6, .6, .55); });
  on('ult_table', (ev, c) => { const o = addTmp(c, 'dining_table', ev.x + ev.dx * 2.2, ev.y, ev.z + ev.dz * 2.2, Math.atan2(ev.dx, ev.dz) + PI / 2, true); o.owner = ev.id; o.huge = true; o.g.scale.setScalar(.01); K.dust(c, o.x, o.y + .1, o.z, 10, { speed: 3 }); });
  on('ult_raise', (ev, c) => { c.shock.v = Math.max(c.shock.v, .06); ring(c, ev.x, ev.y, ev.z, C.GLOW, .5, 3, .6, .35); });
  on('ult_smash', (ev, c) => { const o = latest(ev.id); if (o) breakTmp(c, o, true); c.shock.v = Math.max(c.shock.v, .6); ring(c, ev.x, ev.y, ev.z, 0xffffff, .5, 9, .6, .85); ring(c, ev.x, ev.y, ev.z, C.RED, .5, 7, .5, .6); K.shards(c, ev.x + ev.dx * 2.2, ev.y + 1, ev.z + ev.dz * 2.2, 50, { speed: 9 }); });
  on('ult_shock', (ev, c) => { c.shock.v = Math.max(c.shock.v, .5); ring(c, ev.x, ev.y, ev.z, 0xffffff, .6, ev.radius, .7, .8); ring(c, ev.x, ev.y, ev.z, C.RED, .5, ev.radius * .8, .55, .6); K.dust(c, ev.x, ev.y + .3, ev.z, 24, { speed: 8 }); });
  on('furn_appear', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.GLOW, .3, 1.2, ev.drop / 60 + .1, .25); });
  on('furn_smash', (ev, c) => { c.shock.v = Math.max(c.shock.v, .22); K.debris(c, ev.kind, ev.x, ev.y + .6, ev.z, 26, { speed: 7 }); ring(c, ev.x, ev.y, ev.z, 0xffffff, .5, ev.radius, .4, .75); ring(c, ev.x, ev.y, ev.z, C.RED, .4, ev.radius * .75, .35, .5); });
  on('furn_fade', (ev, c) => { K.dust(c, ev.x, ev.y + .4, ev.z, 5, { speed: 1.5, size: .16 }); });
  on('ult_phase', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, ev.ph === 3 ? C.GLOW : C.RED, .4, 3.2, .4, .5); });
  on('hof_table', (ev, c) => { const o = addTmp(c, 'dining_table', ev.x, ev.y, ev.z, 0, true); o.owner = ev.id; o.huge = true; });
  on('hof_warn', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.RED, ev.radius, ev.radius, ev.frames / 60, .3); ring(c, ev.x, ev.y, ev.z, 0xffffff, ev.radius * .35, ev.radius, ev.frames / 60, .35); });
  on('hof_explosion', (ev, c) => { const o = latest(ev.owner != null ? ev.owner : ev.id); if (o) breakTmp(c, o, true); c.shock.v = Math.max(c.shock.v, .8); ring(c, ev.x, ev.y, ev.z, 0xffffff, .5, ev.radius, ev.expand / 60 + .2, .9); ring(c, ev.x, ev.y, ev.z, C.RED, .5, ev.radius * .85, .55, .7); c.fx.ring('sphere', ev.x, ev.y + 1, ev.z, C.GLOW, .5, ev.radius * .7, .6, .5); K.splinters(c, ev.x, ev.y + 1, ev.z, 60, { speed: 12 }); K.dust(c, ev.x, ev.y + .4, ev.z, 36, { speed: 10, size: .32 }); });
  on('white_relief', (ev, c) => { K.dust(c, ev.x, ev.y + 1.5, ev.z, 5, { speed: 1.2 }); });
  on('ipa_end', (ev, c) => { if (K.clearTmp && ev.ko) K.clearTmp(c.scene); });
  on('ipa_celebrate', (ev, c) => { c.fx.burst(ev.x, ev.y + 2.3, ev.z, 20, { color: [C.BEER, C.FOAM, 0xffffff], speed: 3, up: 3, size: .1, life: .9, grav: 4 }); });
  on('match_over', (ev, c) => { if (K.clearTmp) K.clearTmp(c.scene); });
})();
