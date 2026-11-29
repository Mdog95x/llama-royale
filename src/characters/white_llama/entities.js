/* ==== characters/white_llama/entities.js — White Llama's world objects and event effects (BROWSER) ====
   Entity visuals: white_pellet (Shotgun Temper Tantrum), white_stink (the Stink Cloud zone).
   Transient props: the GLASS table of Table Tackle and the victory, then shatters into two tilted halves + glass shards (K.tmp, ticked by the owner's charFx).
   Event effects: Table Rage level-ups, the charged jab, the shotgun tantrum, stink clouds + stacks, the barrage, tackle, Don't Touch Me, hygiene dirt + flies, the Poopocalypse.
   Everything is a cartoon: brown smudges, glass shards and wood splinters (chairs etc.), never anything graphic. All meshes come from cached geometry; transient props are pooled and capped.
   Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.whiteKit, C = K.C, PI = Math.PI;
  const { clamp, ease, parts, add, SPH } = K;
  const on = R.onEvent, ring = (c, x, y, z, col, a, b, l, o) => c.fx.ring('ground', x, Math.max(.06, y + .08), z, col, a, b, l, o);

  /* ---------------------------------------------------------------- entity visuals */
  R.visuals.register('white_pellet', e => {                                   // a fat cartoon pellet with a short bright streak
    const root = new THREE.Group(), g = new THREE.Mesh(SPH(), K.std(0x55585e, { metalness: .6, roughness: .4 })); g.scale.setScalar(.11); root.add(g);
    const tr = new THREE.Mesh(SPH(), add(C.FLASH, .5)); tr.scale.set(.07, .07, .4); tr.position.z = -.25; root.add(tr);
    root.userData.update = (en) => { root.rotation.y = Math.atan2(en.vx, en.vz); tr.material.opacity = Math.max(0, .5 - en.age * .03); };
    root.userData.dispose = () => { tr.material.dispose(); };
    return root;
  });
  R.visuals.register('white_stink', e => {                                    // the Stink Cloud: a few wobbling green puffs over a faint ground disc, flies inside
    const v = e.visual || {}, R0 = v.radius || 3.4, root = new THREE.Group(), puffs = [];
    const disc = new THREE.Mesh(K.CYL(), add(C.STINK, .16)); disc.scale.set(R0, .02, R0); disc.position.y = .05; root.add(disc);
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: i % 3 ? C.STINK : C.STINK2, transparent: true, opacity: .3, depthWrite: false })); const a = i * 2.4, r = R0 * (.25 + (i % 4) * .17); m.userData.o = { x: Math.sin(a) * r, z: Math.cos(a) * r, s: .8 + (i % 3) * .35, ph: i }; root.add(m); puffs.push(m); }
    root.userData.update = (en, c) => {
      const life = v.life || 300, k = Math.min(1, en.age / 14) * Math.min(1, ((en.life != null ? en.life : 99)) / 20);
      disc.material.opacity = .16 * k;
      puffs.forEach(m => { const o = m.userData.o, w = Math.sin(en.age * .06 + o.ph); m.position.set(o.x + w * .2, .7 + o.s * .4 + w * .15, o.z + Math.cos(en.age * .05 + o.ph) * .2); m.scale.setScalar(o.s * (1 + w * .08) * k); m.material.opacity = .3 * k; });
      if (c.frame % 20 === 0) c.fx.burst(en.x, en.y + .6, en.z, 2, { color: [C.FLY], speed: 1.2, up: .8, size: .05, life: 1, grav: -.2, spread: R0 * .5 });
    };
    root.userData.dispose = () => { disc.material.dispose(); puffs.forEach(m => m.material.dispose()); };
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
  const HF = R.hitFx;
  HF.white_1 = { n: 5, c: [C.DIRTY, C.STAIN, 0xffffff], size: .09, ring: .7, rc: C.STAIN }; HF.white_2 = { n: 7, c: [C.DIRTY, C.STAIN, 0xffffff], size: .1, ring: .9, rc: C.STAIN };
  HF.white_3 = { n: 16, c: [C.DIRTY, C.BROWN, 0xffffff], size: .14, ring: 2.0, rc: C.DUST }; HF.tackle = { n: 22, c: [0xffffff, C.GLASS, 0xe6f7ff, C.GLASSE], size: .11, ring: 2.4, rc: C.GLASS };
  HF.dtm = { n: 14, c: [C.DIRTY, C.STAIN, 0xffffff], size: .12, ring: 1.6, rc: C.DIRTY };
  HF.poopy_jab = { n: 22, c: [C.BROWN, C.STINK, C.STAIN, 0xffffff], size: .14, ring: 2.2, rc: C.BROWN }; HF.shotgun = { n: 5, c: [C.FLASH, 0xffffff, C.GUNM], size: .08, ring: .6, rc: C.FLASH };
  HF.stink = { n: 4, c: [C.STINK, C.STINK2], size: .1, ring: .6, rc: C.STINK }; HF.poop_cloud = { n: 4, c: [C.STINK, C.STINK2], size: .12, ring: .7, rc: C.STINK };
  HF.poop_wave = { n: 18, c: [C.BROWN, C.STINK, C.DUST], size: .16, ring: 3, rc: C.STINK }; HF.poop_slam = { n: 44, c: [C.BROWN, C.STINK, C.STINK2, 0xffffff], size: .22, ring: 5.5, rc: C.BROWN };

  /* ---------------------------------------------------------------- event effects: Rage, abilities, hygiene */
  on('rage_level', (ev, c) => { if (ev.up) { ring(c, ev.x, ev.y, ev.z, ev.level >= 3 ? C.RED : C.WOODL, .5, 1.6 + ev.level * .4, .4, .5); K.splinters(c, ev.x, ev.y + 1.2, ev.z, 6 + ev.level * 4, { speed: 2 + ev.level, up: 2 }); } });
  on('rage_full', (ev, c) => { c.fx.ring('sphere', c.m.fighters[ev.id].x, c.m.fighters[ev.id].y + 1.2, c.m.fighters[ev.id].z, C.RED, .4, 3, .4, .5); });
  on('rage_spend', (ev, c) => { const f = c.m.fighters[ev.id]; if (f) K.splinters(c, f.x, f.y + 1.6, f.z, 10, { speed: 3 }); });
  on('disgusted', (ev, c) => { const f = c.m.fighters[ev.id]; if (f) c.fx.burst(f.x, f.y + 2.0, f.z, 5, { color: [0x9aa84a, 0x7a8a2a], speed: 1, up: 1.2, size: .1, life: .6, grav: -.5 }); });
  on('hyg_disgust', (ev, c) => { c.fx.burst(ev.x, ev.y + .8, ev.z, 6, { color: [0x9aa84a, 0x7a8a2a, C.FLY], speed: 1.2, up: 1.5, size: .1, life: .7, grav: -.5 }); });
  on('tackle_start', (ev, c) => { const o = addTmp(c, 'dining_table', ev.x + ev.dx * .9, ev.y + (ev.air ? 0 : 0), ev.z + ev.dz * .9, Math.atan2(ev.dx, ev.dz) + PI / 2, ev.emp); o.owner = ev.id; o.tackle = true; K.dust(c, ev.x, ev.y + .2, ev.z, 8, { speed: 3 }); });
  on('tackle_dust', (ev, c) => { K.dust(c, ev.x, ev.y + .15, ev.z, 3, { dirX: -ev.dx, dirZ: -ev.dz, bias: 2, speed: 1.4 }); });
  on('tackle_break', (ev, c) => { const o = latest(ev.id); if (o) breakTmp(c, o, ev.emp); else K.shards(c, ev.x, ev.y, ev.z, 26); c.shock.v = Math.max(c.shock.v, ev.hit ? .22 : .08); ring(c, ev.x, ev.y - .5, ev.z, C.WOODL, .4, ev.hit ? 3.4 : 2.2, .35, .55); });
  on('dtm_start', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.DIRTY, 1.5, .7, ev.frames / 60, .3); });
  on('dtm_catch', (ev, c) => { c.shock.v = Math.max(c.shock.v, .16); c.fx.burst(ev.x, ev.y, ev.z, 16, { color: [C.DIRTY, C.STAIN, 0xffffff], speed: 5, size: .14, life: .5, grav: 1 }); c.fx.ring('sphere', ev.x, ev.y, ev.z, 0xffffff, .4, 2.4, .3, .5); });
  on('dtm_fizzle', (ev, c) => { K.dust(c, ev.x, ev.y + 1, ev.z, 3, { speed: .8, size: .12 }); });
  on('dirt_puff', (ev, c) => { c.fx.burst(ev.x, ev.y + .3 + Math.random() * 1.5, ev.z, 2, { color: [C.DUST, C.STAIN], speed: .8, up: .4, size: .14, life: .8, grav: -.1, spread: 1.0 }); });
  on('fly_swarm', (ev, c) => { c.fx.burst(ev.x, ev.y + .2, ev.z, 4, { color: [C.FLY], speed: 1.5, up: 1.0, size: .05, life: 1.2, grav: -.3, spread: 1.4 }); });

  /* ---------------------------------------------------------------- new moves: the jab, the shotgun tantrum, stink, the barrage */
  on('jab_windup', (ev, c) => { c.fx.ring('sphere', ev.x + ev.dx * .8, ev.y + 1.3, ev.z + ev.dz * .8, C.BROWN, .2, .7, ev.frames / 60, .35); });
  on('jab_full', (ev, c) => { c.shock.v = Math.max(c.shock.v, .4); c.fx.ring('sphere', ev.x, ev.y, ev.z, 0xffffff, .4, 3.4, .3, .9); ring(c, ev.x, ev.y - 1, ev.z, C.BROWN, .5, 4.5, .45, .8); c.fx.burst(ev.x, ev.y, ev.z, 34, { color: [C.BROWN, C.STINK, 0xffffff], speed: 8, size: .16, life: .6, grav: 2, dirX: ev.dx, dirZ: ev.dz, bias: 2 }); if (c.fx.streak) for (let i = 0; i < 4; i++) c.fx.streak(ev.x, ev.y, ev.z, ev.dx + (i - 1.5) * .15, .1, ev.dz, 3.5, 0xffffff); });
  on('shotgun_throw', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 2.2, ev.z, C.RED, .3, 1, .25, .4); });
  on('shotgun_blast', (ev, c) => { c.shock.v = Math.max(c.shock.v, .22); c.fx.ring('sphere', ev.x, ev.y, ev.z, C.FLASH, .3, 2.2, .18, .95); c.fx.burst(ev.x, ev.y, ev.z, 26, { color: [C.FLASH, 0xffffff, 0xff8a3a], speed: 7, up: 1, size: .12, life: .3, grav: 0, dirX: ev.dx, dirZ: ev.dz, bias: 4 });
    K.dust(c, ev.x, ev.y, ev.z, 10, { speed: 2.4 }); c.fx.burst(ev.x, ev.y + .3, ev.z, 6, { color: [C.GUNM, C.GUNW], speed: 3, up: 4, size: .14, life: .9, grav: 9 }); });     // muzzle flash + dust + the shotgun bouncing away
  on('stink_cloud', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.STINK, .5, ev.radius, .5, .5); c.fx.burst(ev.x, ev.y + .8, ev.z, 18, { color: [C.STINK, C.STINK2], speed: 2.4, up: 1, size: .2, life: .9, grav: -.3, spread: 1.4 }); });
  on('stink_stack', (ev, c) => { c.fx.burst(ev.x, ev.y + .8, ev.z, 3 + ev.n * 2, { color: [C.STINK, C.STINK2, C.FLY], speed: 1, up: 1.3, size: .09 + ev.n * .02, life: .7, grav: -.4 }); });
  on('barrage_jab', (ev, c) => { c.shock.v = Math.max(c.shock.v, .2); c.fx.ring('sphere', ev.x, ev.y, ev.z, C.BROWN, .3, 2.2, .25, .8); c.fx.burst(ev.x, ev.y, ev.z, 16, { color: [C.BROWN, C.STINK, 0xffffff], speed: 6, size: .12, life: .45, grav: 2, dirX: ev.dx, dirZ: ev.dz, bias: 2 }); });
  /* ---------------------------------------------------------------- the Poopocalypse */
  on('poop_sniff', (ev, c) => { c.fx.burst(ev.x, ev.y + 2.1, ev.z, 6, { color: [C.STINK, C.STINK2], speed: .6, up: .8, size: .1, life: .8, grav: -.3 }); });
  on('poop_grin', (ev, c) => { c.shock.v = Math.max(c.shock.v, .12); c.fx.ring('sphere', ev.x, ev.y + 1.2, ev.z, C.STINK, .4, 3, .45, .5); });
  on('poop_grow', (ev, c) => { c.shock.v = Math.max(c.shock.v, .3); ring(c, ev.x, ev.y, ev.z, C.BROWN, .6, 6, .9, .6); K.dust(c, ev.x, ev.y + .2, ev.z, 30, { speed: 4 }); });
  on('poop_fingers', (ev, c) => { c.shock.v = Math.max(c.shock.v, .35); c.fx.burst(ev.x, ev.y + 4, ev.z, 30, { color: [C.BROWN, C.STINK, C.FLY], speed: 4, up: 2, size: .16, life: .9, grav: 1 }); });
  on('poop_shock', (ev, c) => { c.shock.v = Math.max(c.shock.v, .5); ring(c, ev.x, ev.y, ev.z, 0xffffff, .6, ev.radius, .7, .8); ring(c, ev.x, ev.y, ev.z, C.STINK, .5, ev.radius * .85, .55, .6); K.dust(c, ev.x, ev.y + .3, ev.z, 24, { speed: 5 }); });
  on('poop_cloud', (ev, c) => {                                                                       // the giant stink cloud: a ring at its edge + drifting puffs inside it
    ring(c, ev.x, ev.y, ev.z, C.STINK, ev.radius * .97, ev.radius, .12, .22);
    for (let i = 0; i < 3; i++) { const a = Math.random() * Math.PI * 2, r = Math.random() * ev.radius; c.fx.puff(ev.x + Math.sin(a) * r, ev.y + .3 + Math.random() * 1.8, ev.z + Math.cos(a) * r, i % 2 ? C.STINK : C.STINK2, .7, 1.2, .2); }
  });
  on('ult_phase', (ev, c) => { c.fx.ring('sphere', ev.x, ev.y + 2, ev.z, ev.ph >= 3 ? C.BROWN : C.STINK, .5, 4.2, .4, .5); });
  on('poop_warn', (ev, c) => { ring(c, ev.x, ev.y, ev.z, C.BROWN, ev.radius, ev.radius, ev.frames / 60, .35); ring(c, ev.x, ev.y, ev.z, C.STINK, ev.radius * .35, ev.radius, ev.frames / 60, .35); });
  on('poop_slam', (ev, c) => { c.shock.v = Math.max(c.shock.v, .85); ring(c, ev.x, ev.y, ev.z, 0xffffff, .5, ev.radius, ev.expand / 60 + .2, .9); ring(c, ev.x, ev.y, ev.z, C.BROWN, .6, ev.radius * 1.1, ev.expand / 60 + .35, .8); ring(c, ev.x, ev.y, ev.z, C.STINK, .4, ev.radius * .8, ev.expand / 60 + .5, .7);
    c.fx.burst(ev.x, ev.y + .5, ev.z, 60, { color: [C.BROWN, C.STINK, C.STINK2, C.DUST], speed: 10, up: 4, size: .2, life: .9, grav: 4, spread: 1.5 }); K.dust(c, ev.x, ev.y + .2, ev.z, 30, { speed: 6 }); });
  on('poop_end', (ev, c) => { if (K.clearTmp && ev.ko) K.clearTmp(c.scene); K.dust(c, ev.x, ev.y + 1, ev.z, 12, { speed: 2 }); });
  on('poop_celebrate', (ev, c) => { c.fx.burst(ev.x, ev.y + 2.3, ev.z, 12, { color: [C.STINK, C.FLY], speed: 1.5, up: 2, size: .08, life: 1.1, grav: -.3 }); });
  on('match_over', (ev, c) => { if (K.clearTmp) K.clearTmp(c.scene); });
})();
