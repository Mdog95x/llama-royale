/* ==== characters/blank_llama/visuals.js — Clear's body, poses and per-fighter effects (BROWSER) ====
   Plugs into the shared registries (nothing in the shared renderer mentions Clear Llama):
     props         blank_laptop, blank_scim, blank_bottle_held (the ultimate's chug only), blank_calc, blank_tablet, blank_shelfhold (the floating shelf), blank_sheethold
     attackPoses   bslash1 / bslash2 / bcalc / blaptop (combo), bshelfsmash (Shelf Smash), btoss, bsummon, bplan, bhome, bcalc_guard, then the rampage set: bswing / bupper / bslam / brip / bthrow / bvanity / bcharge / bshield
     animations    blank_ult (the whole cutscene: desk, ONE Heineken chug, rage, stare, rip), blank_taunt
     poseHooks     idle variants (spreadsheet / calculator / checks RPG stats / types formulas at high Efficiency), taunt, victory (documents it in a spreadsheet), defeat, drunk sway, ult-ready, fidgets (cosmetic, never interrupt)
     charFx        outfit + irritation face, orbiting spreadsheet cells and floating formulas (Efficiency), floating numbers / messages, the cutscene's desk + spreadsheet that decays to #ERROR! ..., teleport spawn, defeat #ERROR! laptop, bathroom lighting
   Everything here is COSMETIC. Visual look is UNVERIFIED by execution (no GPU / browser in the build environment). */
(function () {
  const LR = globalThis.LR, R = LR.render, K = LR.blankKit, C = K.C, ID = K.ID, PI = Math.PI, TAU = K.TAU, H = K.H;
  const { clamp, lerp, ease, out, part, parts, SPH, add } = K;
  const A = R.attackPoses;
  const pr = (id, mk) => R.props.register(id, mk);
  pr('blank_laptop', () => { const g = new THREE.Group(), l = K.laptop(1); l.scale.setScalar(1.15); g.add(l); g.position.set(0, .8, .35); g.userData.laptop = l; return g; });
  pr('blank_scim', () => { const g = new THREE.Group(), s = K.scimitar(1); s.rotation.x = 1.5; g.add(s); g.position.set(0, .9, .3); return g; });
  pr('blank_bottle_held', () => { const g = new THREE.Group(), b = K.bottle(false, 1.5); g.add(b); g.position.set(.1, .95, .35); return g; });
  pr('blank_calc', () => { const g = new THREE.Group(), c = K.calculator(.9); c.rotation.x = .3; g.add(c); g.position.set(0, .95, .38); return g; });
  pr('blank_tablet', () => { const g = new THREE.Group(), c = K.tablet(); c.rotation.x = .2; g.add(c); g.position.set(0, .95, .38); return g; });
  pr('blank_shelfhold', () => { const g = new THREE.Group(), s = K.shelf(false); s.scale.set(1.5, 1.5, 1.5); s.rotation.set(0, 1.57, 0); g.add(s);                    // the floating shelf (a faint rune glow under it: it hovers off his hands)
    const glow = new THREE.Mesh(K.BOX(), K.add(C.RUNE, .25)); glow.scale.set(.5, .04, 2.0); glow.position.set(0, -.12, 0); g.add(glow); g.position.set(.1, 1.05, .5); return g; });
  pr('blank_sheethold', () => { const g = new THREE.Group(), s = K.sheet(); s.rotation.x = 1.3; s.scale.setScalar(.8); g.add(s); g.position.set(.05, .95, .4); return g; });

  /* ---------------------------------------------------------------- attack poses (precise: no extra commitment frames) */
  /* Rune Scimitar: two quick slashes, outward then back across (light, fast, a small step in) */
  A.bslash1 = function (P, ph, p) { P.rate = 1; P.prop = 'blank_scim'; P.legA = .38; P.legB = -.32; P.lR = .4; if (ph === 'w') { P.rR = lerp(.6, 2.6, ease(p)); P.rS = lerp(0, -.9, ease(p)); P.twist = .35 * p; } else if (ph === 'a') { P.rR = lerp(2.6, 1.2, out(p)); P.rS = lerp(-.9, .9, out(p)); P.twist = lerp(.35, -.4, out(p)); P.lean = .12; } else { P.rR = lerp(1.2, .5, ease(p)); P.rS = lerp(.9, 0, ease(p)); P.twist = -.4 * (1 - p); } };
  A.bslash2 = function (P, ph, p) { P.rate = 1; P.prop = 'blank_scim'; P.legA = .42; P.legB = -.38; P.lR = .4; if (ph === 'w') { P.rR = lerp(.8, 1.6, ease(p)); P.rS = lerp(.9, 1.1, ease(p)); P.twist = -.4 * p; } else if (ph === 'a') { P.rR = lerp(1.6, 1.3, out(p)); P.rS = lerp(1.1, -1.0, out(p)); P.twist = lerp(-.4, .45, out(p)); P.lean = .14; } else { P.rR = lerp(1.3, .5, ease(p)); P.rS = lerp(-1.0, 0, ease(p)); P.twist = .45 * (1 - p); } };
  A.bpunch = function (P, ph, p) { P.rate = .95; P.legA = .35; P.legB = -.3; if (ph === 'w') { P.rR = lerp(.4, -.3, ease(p)); P.lean = .06; } else if (ph === 'a') { P.rR = lerp(-.3, 2.5, out(p)); P.lean = .14; P.twist = -.2; } else { P.rR = lerp(2.5, .4, ease(p)); } P.lR = .5; };
  A.bcalc = function (P, ph, p) { P.rate = .9; P.prop = 'blank_calc'; P.legA = .4; P.legB = -.35; P.lR = .5; if (ph === 'w') { P.rR = lerp(.6, 2.9, ease(p)); P.lean = -.1; } else if (ph === 'a') { P.rR = lerp(2.9, .6, out(p)); P.lean = .2; P.twist = .25; } else { P.rR = lerp(.6, .5, p); } };
  A.blaptop = function (P, ph, p) { P.rate = .9; P.prop = 'blank_laptop'; P.legA = .5; P.legB = -.4; P.lR = 1.2; P.lS = -.2; if (ph === 'w') { P.rR = lerp(.8, 3.0, ease(p)); P.lean = -.2 * p; P.hip = -.1 * p; } else if (ph === 'a') { P.rR = lerp(3.0, -.4, out(p)); P.lean = lerp(-.2, .35, out(p)); P.twist = lerp(.3, -.4, out(p)); } else { P.rR = lerp(-.4, .6, ease(p)); P.lean = lerp(.35, .1, p); } };
  /* Shelf Smash: a floating shelf (it hovers off his palms) wound far back, then a big two-handed sweep; a full charge leans into it harder */
  A.bshelfsmash = function (P, ph, p, a) { P.rate = .85; P.prop = 'blank_shelfhold'; P.legA = .55; P.legB = -.5; const full = a && (a.frac || 0) >= .99; if (ph === 'w') { P.lR = P.rR = lerp(1.4, 2.9, ease(p)); P.twist = lerp(0, full ? 1.1 : .85, ease(p)); P.lean = -.2 * p; P.hip = -.1 * p; } else if (ph === 'a') { P.lR = P.rR = lerp(2.9, 1.4, out(p)); P.twist = lerp(full ? 1.1 : .85, -1.0, out(p)); P.lean = lerp(-.2, full ? .5 : .35, out(p)); } else { P.lR = P.rR = 1.4; P.twist = lerp(-1.0, 0, ease(p)); P.lean = lerp(.35, 0, p); } };
  /* Spreadsheet Toss: three quick sidearm flicks of a spreadsheet */
  A.btoss = function (P, ph, p, a) { P.rate = .9; P.prop = 'blank_sheethold'; P.legA = .3; P.legB = -.3; P.lR = .9; P.lS = -.1; const t = a ? a.t : 0, w = (a && a.move && a.move.windup) || 10, k = t < w ? ease(t / w) : ((t - w) % 6) / 6; P.rR = t < w ? lerp(.6, 1.9, k) : lerp(1.9, .9, out(k)); P.rS = t < w ? lerp(0, -1.0, k) : lerp(-1.0, .8, out(k)); P.twist = t < w ? .4 * k : lerp(.4, -.4, out(k)); P.lean = .08; };
  /* RuneScape Summon: arms raised over a rune circle, then thrust down */
  A.bsummon = function (P, ph, p) { P.rate = .85; P.prop = null; P.legA = .45; P.legB = -.45; if (ph === 'w') { P.lR = P.rR = lerp(.6, 3.1, ease(p)); P.lS = P.rS = .4 * p; P.lean = -.15 * p; P.headX = -.25 * p; } else { P.lR = P.rR = lerp(3.1, .9, out(p)); P.lS = P.rS = .4; P.lean = lerp(-.15, .3, out(p)); P.headX = .2; } };
  /* Tactical Planning: crouches and spreads the grid out with both hands */
  A.bplan = function (P, ph, p) { P.rate = .85; P.prop = 'blank_calc'; P.legA = .7; P.legB = -.2; P.hip = -.25; if (ph === 'w') { P.lR = P.rR = lerp(.8, 1.6, ease(p)); P.lS = .2; P.rS = -.2; P.lean = .3 * p; P.headX = .3 * p; } else { P.lR = P.rR = 1.3; P.lS = lerp(.2, .9, out(p)); P.rS = lerp(-.2, -.9, out(p)); P.lean = .35; P.headX = .3; } };
  /* Home Teleport: the RuneScape-style channel: hands up, a glowing circle, gone */
  A.bhome = function (P, ph, p) { P.rate = .95; P.prop = null; P.legA = .2; P.legB = -.2; P.lR = P.rR = lerp(1.2, 3.0, ease(Math.min(1, (ph === 'w' ? p : 1) * 1.2))); P.lS = .5; P.rS = -.5; P.headX = -.3; P.lean = -.06; };
  A.bcalc_guard = function (P, ph, p, a) { P.rate = .95; P.prop = 'blank_calc'; P.legA = .3; P.legB = -.3; P.lR = P.rR = 1.6; P.lS = .2; P.rS = -.2; P.lean = -.06; P.headX = .06; };
  A.bshield = function (P, ph, p) { P.rate = .9; P.prop = 'blank_shelfhold'; P.legA = .35; P.legB = -.35; P.lR = P.rR = 2.0; P.lS = .3; P.rS = -.3; P.lean = -.12; };
  /* the drunk set: wide, angry, readable */
  A.bswing = function (P, ph, p) { P.rate = .9; P.prop = 'blank_shelfhold'; P.legA = .5; P.legB = -.5; P.lR = 1.4; if (ph === 'w') { P.rR = lerp(1.2, 2.6, ease(p)); P.twist = .7 * p; P.lean = -.1 * p; } else if (ph === 'a') { P.rR = 2.2; P.twist = lerp(.7, -.9, out(p)); P.lean = .25; } else { P.twist = lerp(-.9, 0, p); P.rR = 1.2; } };
  A.bupper = function (P, ph, p) { P.rate = .9; P.prop = 'blank_shelfhold'; P.legA = .5; P.legB = -.4; P.lR = 1.2; if (ph === 'w') { P.rR = lerp(.2, -.5, ease(p)); P.lean = .3 * p; } else if (ph === 'a') { P.rR = lerp(-.5, 3.0, out(p)); P.lean = lerp(.3, -.3, out(p)); } else { P.rR = lerp(3.0, 1.0, ease(p)); P.lean = lerp(-.3, 0, p); } };
  A.bslam = function (P, ph, p) { P.rate = .85; P.prop = 'blank_shelfhold'; P.legA = .45; P.legB = -.45; P.lR = P.rR = 2.6; if (ph === 'w') { P.lR = P.rR = lerp(1.4, 3.2, ease(p)); P.lean = -.3 * p; } else if (ph === 'a') { P.lR = P.rR = lerp(3.2, .5, out(p)); P.lean = lerp(-.3, .5, out(p)); P.hip = -.1; } else { P.lean = lerp(.5, .1, p); P.lR = P.rR = .8; } };
  A.brip = function (P, ph, p) { P.rate = .8; P.prop = 'blank_shelfhold'; P.legA = .5; P.legB = -.2; P.lR = P.rR = lerp(1.6, 3.0, ease(Math.min(1, p * 1.6))); P.lean = -.25; P.sway = Math.sin(p * 30) * .05; P.headX = -.3; };
  A.bthrow = function (P, ph, p, a) { P.rate = .85; P.legA = .4; P.legB = -.4; P.lR = .6; const t = a ? a.t : 0, w = (a && a.move && a.move.windup) || 14; P.rR = t < w ? lerp(.8, 3.0, ease(t / w)) : lerp(3.0, .2, out(clamp((t - w) / 8, 0, 1))); P.lean = t < w ? -.12 : .3; };
  A.bvanity = function (P, ph, p, a) { P.rate = .75; P.prop = 'blank_shelfhold'; P.legA = .5; P.legB = -.5; const t = a ? a.t : 0, w = (a && a.move && a.move.windup) || 40; P.lR = P.rR = t < w ? lerp(.8, 3.2, ease(t / w)) : lerp(3.2, .4, out(clamp((t - w) / 10, 0, 1))); P.lean = t < w ? -.35 * (t / w) : .5; P.headX = -.3; P.sway = t < w ? Math.sin(t * 1.4) * .06 : 0; };
  A.bcharge = function (P, ph, p) { P.rate = .95; P.prop = 'blank_shelfhold'; P.legA = 1.0; P.legB = -1.0; P.lR = P.rR = 1.9; P.lean = .55; P.headX = .1; };

  /* ---------------------------------------------------------------- the cutscene: lines up with the pure timeline */
  R.animations.register('blank_ult', (t, def) => {
    const c = def.ultimate.cutscene, P = { rate: .5, legA: .05, legB: -.05, rR: .5, rS: .1, lR: .5, lS: .1, prop: null };
    const sitting = t < c.slamAt;
    if (sitting) {                                                                                     // typing at the desk; the chug makes him irritated
      const drinks = c.drinks.filter(d => t >= d).length, irr = drinks / c.drinks.length, type = Math.sin(t * (1.2 + irr * 2.4));
      P.lR = 1.6 + type * .08; P.rR = 1.6 - type * .08; P.lS = .15; P.rS = -.15; P.lean = .22 + irr * .1; P.headX = .18 + irr * .12; P.headZ = Math.sin(t * .3) * .03 * irr; P.hip = -.2; P.legA = P.legB = 1.3; P.sway = Math.sin(t * (.2 + irr)) * .03 * (1 + irr * 3);
      const CH = c.chug || 28;                                                                         // the one Heineken: a long, head-back chug
      c.drinks.forEach(d => { const k = t - d; if (k >= 0 && k < CH) { const q = Math.min(1, Math.sin(clamp(k / CH, 0, 1) * PI) * 1.8); P.prop = 'blank_bottle_held'; P.rR = lerp(P.rR, 3.2, q); P.headX = lerp(P.headX, -.6, q); P.lean = lerp(P.lean, -.15, q); P.lR = lerp(P.lR, .8, q); } });
      if (t >= c.errorsAt) { P.lean = .3; P.headX = .3; P.rR = P.lR = 1.2 + Math.sin(t * 2.6) * .2; }
    } else if (t < c.rageAt) { const k = (t - c.slamAt) / (c.rageAt - c.slamAt); P.lR = P.rR = lerp(2.4, .6, ease(k)); P.lean = lerp(.3, -.1, k); P.headX = lerp(.3, -.2, k); P.hip = -.1; P.legA = P.legB = lerp(1.3, 0, k); }
    else if (t < c.stareAt) { const k = clamp((t - c.rageAt) / 18, 0, 1); P.lR = P.rR = lerp(.6, 2.6, out(k)); P.lS = P.rS = .5 * k; P.lean = -.12 * k; P.headX = -.1; P.sway = Math.sin(t * 1.8) * .06; P.legA = .2; P.legB = -.2; }
    else if (t < c.ripAt) { P.lR = P.rR = 1.6; P.sway = Math.sin(t * 2.4) * .07; P.lean = .12; P.headX = -.2; P.legA = .15; P.legB = -.15; }
    else { const k = clamp((t - c.ripAt) / 10, 0, 1); P.prop = 'blank_shelfhold'; P.lR = P.rR = lerp(1.6, 3.2, out(k)); P.lean = lerp(.12, -.4, k); P.headX = -.35; }
    return P;
  });
  R.animations.register('blank_taunt', t => ({ rate: .7, lR: 1.4, rR: 1.2 + Math.sin(t * .6) * .15, lS: .1, rS: -.1, lean: .08, headX: .12, prop: 'blank_laptop' }));

  /* ---------------------------------------------------------------- idle variants / taunt / victory / defeat / drunk */
  R.poseHooks.register(ID, (P, { rig, f, def, m }) => {
    const t = m.frame, S = rig.fxState; if (!S) return false; const lvl = K.lvlOf(f), p = f.p || {}, info = S.pose = { win: false, taunt: -1, ready: false, drunk: !!p.drunk, idleV: 0 };
    if (K.isWinner(m, f)) {                                                                          // victory: documents it in a spreadsheet
      info.win = true; const k = S.winT = (S.winT || 0) + 1; P.rate = .6; P.prop = 'blank_laptop'; P.legA = .1; P.legB = -.1; P.lR = 1.5; P.lS = .1; P.rR = 1.5 + Math.sin(k * .9) * .15; P.rS = -.1; P.lean = .08; P.headX = .1 + Math.sin(k * .1) * .04; return true;
    } else S.winT = 0;
    if (f.tauntT > 0) { info.taunt = 1 - f.tauntT / (def.taunt ? def.taunt.frames : 120); P.rate = .7; P.prop = 'blank_laptop'; P.lR = 1.5; P.lS = .1; P.rR = 1.3 + Math.sin(t * .5) * .1; P.lean = .06; P.headX = .15; return true; }
    if (p.drunk && f.state === 'neutral' && f.ground && Math.hypot(f.vx, f.vz) < .02) { P.rate = .45; P.prop = 'blank_shelfhold'; P.lR = P.rR = 1.8; P.sway = Math.sin(t * .08) * .05; P.lean = .12 + Math.sin(t * .23) * .04; P.legA = .1; P.legB = -.1; P.headX = -.12; return true; }
    if (p.drunk && f.state === 'neutral' && f.ground) { P.prop = 'blank_shelfhold'; P.lR = P.rR = 1.9; P.sway = Math.sin(t * .2) * .04; if (f.sprinting) P.lean = .5; return true; }                       // drunk sprint: carries a shelf
    if (f.state === 'neutral' && f.ground && Math.hypot(f.vx, f.vz) < .012 && !(f.respawnT > 0)) {
      info.ready = f.meter >= 100 && !f.ultActive; P.rate = .45; P.legA = .05; P.legB = -.05; P.sway = Math.sin(t * .9) * .008;
      const cyc = S.idleVar != null ? S.idleVar : 0, phase = (S.idleT = (S.idleT || 0) + 1);
      if (phase > 600) { S.idleT = 0; S.idleVar = (cyc + 1) % 3; }
      if (lvl >= 3) { info.idleV = 4; P.prop = 'blank_laptop'; P.lR = 1.5; P.rR = 1.5 + Math.sin(t * 1.6) * .18; P.lS = .1; P.headX = .12; P.lean = .06; }                       // high Efficiency: types formulas
      else if (cyc === 1) { info.idleV = 2; P.prop = 'blank_calc'; P.lR = 1.5; P.rR = 1.3 + (Math.floor(t / 9) % 2) * .12; P.headX = .25; P.lean = .05; }   // alt idle: punches numbers into the calculator
      else if (cyc === 2) { info.idleV = 3; P.prop = 'blank_tablet'; P.lR = 1.6; P.rR = 1.2; P.rS = -.2; P.headX = .22; P.lean = .06; }                                              // alt idle: checks RPG stats
      else { info.idleV = 1; P.prop = 'blank_laptop'; P.lR = 1.4; P.rR = 1.4; P.lS = .15; P.rS = -.15; P.headX = .15; P.lean = .05; }                                              // idle: the spreadsheet
      if (S.fidT > 0) { const k = Math.sin(clamp(S.fidT / 40, 0, 1) * PI); P.rR = lerp(P.rR, 1.8, k); P.rS = lerp(P.rS, .4, k); P.headZ = Math.sin(t * .3) * .05 * k; }                  // fidgets (cosmetic only: input ends them)
      if (info.ready) { P.headZ = Math.sin(t * 1.9) * .035; P.rR = 1.1; }
      return true;
    }
    S.idleT = 0; return false;
  });
  R.posePost.register(ID, (P, { f, m, rig }) => {
    const S = rig.fxState; if (!S) return; if (S.pose) { S.pose.win = false; S.pose.taunt = -1; }
    if (S.irrT > 0) { P.headX = (P.headX || 0) - .18; P.headZ = (P.headZ || 0) + .08; }
    if (f.p && f.p.drunk) { P.sway = (P.sway || 0) + Math.sin(m.frame * .12) * .03; P.lean = (P.lean || 0) + .05; }
  });

  /* ---------------------------------------------------------------- per-fighter extras */
  function lights(S, scene, k) {                                                                     // a washed-out bathroom tint during the ultimate (arena + opponents stay clear); restored exactly
    if (!S.tint && k <= 0) return; if (!scene.background || !scene.background.clone) return;
    if (!S.tint) S.tint = { bg: scene.background.clone(), fog: scene.fog ? scene.fog.color.clone() : null };
    const T = S.tint, kk = clamp(k, 0, 1);
    scene.background.copy(T.bg).lerp(S.tintBg, kk * .35); if (scene.fog && T.fog) scene.fog.color.copy(T.fog).lerp(S.tintFog, kk * .3);
    if (k <= 0) { scene.background.copy(T.bg); if (scene.fog && T.fog) scene.fog.color.copy(T.fog); S.tint = null; }
  }
  const CELL = ['A1', 'B2', 'C3', 'D4', 'SUM', '=7', '42', '3.14', 'XP', 'LVL'], FORM = ['=SUM(PAIN)', '=DAMAGE()', '=KNOCKBACK()', '=IF(HIT,VICTORY,RETRY)'], ERR = ['#ERROR!', '#REF!', '#VALUE!', '#DIV/0!'];

  R.charFx.register(ID, {
    init({ rig, def, scene }) {
      const bw = def.appearance.widthMul, S = { pose: {}, floats: [], floatI: 0, cells: [], forms: [], tint: null, spawnT: 0, irrT: 0, fidT: 0, errT: 0, lk: 0, lastPos: { x: 0, y: 0, z: 0, ang: 0 }, desk: null, errSprites: [], idleT: 0, idleVar: 0, dropT: 0, tp: [], tpI: 0 };
      /* casual clothes with neutral accents: grey tee, dark jeans, a green wristband */
      parts([['cyl', C.SHIRT, bw * .5, .46, .3, 0, .6, 0], ['box', C.GREEN, .05, .12, .31, .2, .45, 0]], rig.upper);
      [rig.legL, rig.legR].forEach(l => parts([['cyl', C.PANTS, .17, .34, .17, 0, -.2, 0], ['box', C.DGREY, .15, .08, .24, 0, -.5, .06]], l));
      S.mouth = new THREE.Mesh(SPH(), new THREE.MeshBasicMaterial({ color: 0x2b1d1d })); S.mouth.position.set(0, .035, .226); S.mouth.scale.set(.07, .01, .012); S.mouth.visible = false; rig.headG.add(S.mouth);
      S.brow = new THREE.Mesh(K.BOX(), new THREE.MeshBasicMaterial({ color: 0x2b1d1d })); S.brow.position.set(0, .1, .225); S.brow.scale.set(.2, .018, .012); S.brow.visible = false; rig.headG.add(S.brow);
      S.flush = new THREE.Mesh(SPH(), add(0xff3a2a, 0)); S.flush.scale.set(.3, .3, .3); S.flush.position.set(0, .6, .02); rig.headG.add(S.flush);
      for (let i = 0; i < 6; i++) { const s = K.textSprite(CELL[i % CELL.length], '#12301a', 1.1, '#f4f7f2'); s.visible = false; scene.add(s); S.cells.push({ s, ph: i }); }
      for (let i = 0; i < 3; i++) { const s = K.textSprite(FORM[i], '#3fd16a', 2.2); s.visible = false; scene.add(s); S.forms.push({ s, ph: i * 2.1 }); }
      for (let i = 0; i < 8; i++) { const s = K.textSprite('+0', '#ffffff', 1.5); s.visible = false; scene.add(s); S.floats.push({ s, t: 0, max: 1, vy: .02 }); }
      /* the cutscene desk, laptop with a live-looking spreadsheet and the one bottle */
      const d = new THREE.Group(); d.visible = false; d.add(part(['box', C.WOOD, 2.0, .1, 1.0, 0, 1.0, 0])); [-.9, .9].forEach(x => d.add(part(['box', C.WOOD2, .1, 1.0, .9, x, .5, 0])));
      d.add(part(['box', C.DGREY, .9, .1, .7, 0, .0, -1.2]));                                      // the chair seat (behind the desk)
      d.lap = K.laptop(1); d.lap.position.set(0, 1.1, .05); d.lap.rotation.y = PI; d.add(d.lap);
      S.errSprites = ERR.map((e, i) => { const s = K.textSprite(e, '#e0313a', 1.5, '#fff6f4'); s.scale.set(1.5, .375, 1); s.position.set(-.5 + (i % 2) * 1.0, 2.05 + Math.floor(i / 2) * .45, .2); s.visible = false; d.add(s); return s; });
      S.sheetOk = K.textSprite('Q3 PLAN: PERFECT', '#12301a', 2.2, '#e9f5ec'); S.sheetOk.position.set(0, 2.1, .2); S.sheetOk.visible = false; d.add(S.sheetOk);
      S.bots = []; for (let i = 0; i < def.ultimate.cutscene.drinks.length; i++) { const b = K.bottle(false, 1.8); b.position.set(-.7 + i * .46, 1.18, .3); b.visible = false; d.add(b); S.bots.push(b); }
      scene.add(d); S.desk = d;
      S.tintBg = new THREE.Color(0x1a1c16); S.tintFog = new THREE.Color(0x2a2e22);
      for (let i = 0; i < 6; i++) { const g = new THREE.Mesh(K.TOR(), add(C.RUNE, 0)); g.rotation.x = -H; g.visible = false; scene.add(g); S.tp.push({ g, t: 0 }); }
      return S;
    },
    dispose({ rig, scene }) {
      const S = rig.fxState; if (!S) return;
      [S.desk].concat(S.cells.map(c => c.s)).concat(S.forms.map(c => c.s)).concat(S.floats.map(c => c.s)).concat(S.tp.map(c => c.g)).forEach(o => o && scene.remove(o));
      if (S.tint) { scene.background.copy(S.tint.bg); if (scene.fog && S.tint.fog) scene.fog.color.copy(S.tint.fog); S.tint = null; }
    },
    frame(ctx) {
      const { rig, state: S, def, f, m, fx, scene, x, y, z, ang, scl, cut, alive, evs } = ctx, t = m.frame, mine = !!cut && cut.owner === f.id, cfg = def.ultimate.cutscene, p = f.p || {}, lvl = K.lvlOf(f);
      const info = mine ? {} : (S.pose || {}), ct = mine ? cut.t : -1;
      const pop = (text, col, w, px, py, pz, life) => { const q = S.floats[S.floatI++ % S.floats.length]; q.s.material.map = K.textTex(text, col); q.s.material.needsUpdate = true; q.s.scale.set(w || 1.5, (w || 1.5) / 4, 1); q.s.position.set(px, py, pz); q.s.visible = true; q.t = q.max = life || 50; q.vy = .02; };
      for (const ev of evs) {
        if (ev.type === 'hit' && ev.attacker === f.id && ev.fx && ev.fx.indexOf('blank_') === 0 && ev.damage > 0) pop(String(Math.round(ev.damage * 10) / 10), ev.damage >= 10 ? '#ffe14a' : '#ffffff', ev.damage >= 10 ? 2 : 1.3, ev.x, ev.y + .8, ev.z, 46);       // floating damage numbers
        if (ev.type === 'rivalry_hit' && ev.owner === f.id) pop(ev.text, '#ffb347', 2.6, ev.x, ev.y + .4, ev.z, 70);                       // "Property Damage +1" (cosmetic)
        if (ev.id !== f.id && ev.owner !== f.id) continue;
        switch (ev.type) {
          case 'eff_gain': pop('EFFICIENCY ' + ev.eff + '%', '#3fd16a', 2.2, x + (((t * 7) % 10) - 5) * .1, y + 2.3, z, 45); break;
          case 'blank_msg': pop(ev.text, ev.text === 'Critical Hit!' ? '#ffe14a' : '#3fd16a', 2.6, ev.x, ev.y, ev.z, 70); break;
          case 'eff_level': if (ev.up) pop(ev.name, '#3fd16a', 2.6, x, y + 2.7, z, 70); break;
          case 'shelf_shatter': pop('SHATTERED!', '#ffe14a', 2.6, ev.tx, ev.ty + 1.6, ev.tz, 60); break;
          case 'calc_done': pop('Calculation Complete', '#3fd16a', 2.8, x, y + 2.4, z, 70); break;
          case 'calc_error': pop('#ERROR!', '#e0313a', 1.8, x, y + 2.4, z, 60); S.irrT = 50; break;
          case 'blank_fidget': S.fidT = 40; break;
          case 'spawn': case 'respawn': S.spawnT = 40; S.winT = 0; fx.burst(x, y + 1, z, 16, { color: [C.RUNE, C.WHITE, C.GREEN2], speed: 3, up: 2.5, size: .14, life: .5, grav: 1 }); break;
          case 'home_done': { const q = S.tp[S.tpI++ % S.tp.length]; q.t = 70; q.g.visible = true; q.g.position.set(ev.ox, ev.oy + .1, ev.oz); break; }
          case 'blank_drunk': pop('WHO PUT THESE SHELVES HERE?', '#ff8a2a', 3, x, y + 2.8, z, 80); break;
          case 'ko': S.dropT = 80; pop('#ERROR!', '#e0313a', 2.2, S.lastPos.x, S.lastPos.y + 2, S.lastPos.z, 90); break;
        }
      }
      if (S.pendFix && t >= S.pendFix.t) { pop(S.pendFix.text + '  ✓', '#3fd16a', 2.4, x, y + 2.5, z, 40); S.pendFix = null; }
      if (alive && f.y > -2.5) { S.lastPos.x = x; S.lastPos.y = y; S.lastPos.z = z; S.lastPos.ang = ang; }
      for (const k of ['spawnT', 'irrT', 'fidT', 'dropT']) if (S[k] > 0) S[k]--;
      for (const q of S.floats) if (q.t > 0) { q.t--; q.s.position.y += q.vy; q.s.material.opacity = clamp(q.t / 18, 0, 1); if (q.t === 0) q.s.visible = false; }
      for (const q of S.tp) if (q.t > 0) { q.t--; const k = q.t / 70; q.g.material.opacity = k * .8; q.g.rotation.z += .08; q.g.scale.setScalar(1.2 + (1 - k) * 1.4); if (q.t === 0) q.g.visible = false; }
      /* ---- face: irritation (brow + mouth) rising with the drinks; flushed when drunk ---- */
      const irr = mine ? clamp(cfg.drinks.filter(d => ct >= d).length / cfg.drinks.length + (ct >= cfg.slamAt ? 1 : 0), 0, 2) : (p.drunk ? 2 : S.irrT > 0 ? 1 : 0);
      S.brow.visible = S.mouth.visible = alive && irr > 0; if (S.brow.visible) { S.brow.rotation.z = -.2 * Math.min(irr, 1.4); S.mouth.scale.set(.08, .02 + irr * .02, .014); }
      S.flush.material.opacity += (((p.drunk || (mine && ct > cfg.bottlesAt + 20)) ? .28 : 0) - S.flush.material.opacity) * .1;
      /* ---- Efficiency: orbiting spreadsheet cells (Spreadsheet Created+), floating formulas (Fully Optimized) ---- */
      const showC = alive && !p.drunk && !mine && lvl >= 1, showF = alive && !p.drunk && !mine && lvl >= 3;
      S.cells.forEach((c, i) => { const on = showC && i < 2 + lvl * 1.4; c.s.visible = on; if (on) { const a = t * .03 + i * (TAU / 6); c.s.position.set(x + Math.cos(a) * 1.2, y + 1.4 + Math.sin(t * .05 + i) * .2, z + Math.sin(a) * 1.2); c.s.scale.set(.9, .225, 1); } });
      S.forms.forEach((c, i) => { c.s.visible = showF; if (showF) { const a = -t * .02 + c.ph; c.s.position.set(x + Math.cos(a) * 1.9, y + 2.2 + Math.sin(t * .04 + i) * .15, z + Math.sin(a) * 1.9); } });
      if (info.ready && alive && t % 12 === 0) fx.burst(x, y + 1.8, z, 1, { color: [C.RED, C.GREEN], speed: .6, up: 1, size: .08, life: .6, grav: -.2 });       // ult-ready: floating errors drift up
      /* ---- the cutscene set: a desk with the laptop in front of him; one bottle; the sheet degrades after the chug ---- */
      const D = S.desk, showD = mine && ct >= cfg.deskAt && ct < cfg.slamAt + 14; D.visible = showD;
      if (showD) {
        D.position.set(x + Math.sin(ang) * 1.5, y, z + Math.cos(ang) * 1.5); D.rotation.y = ang;
        S.sheetOk.visible = ct >= cfg.sheetAt && ct < cfg.drinks[0]; S.bots.forEach((b, i) => { b.visible = ct >= cfg.bottlesAt && i < cfg.drinks.length && ct < cfg.drinks[0] && (i >= cfg.drinks.filter(d => ct >= d).length); });
        const nd = cfg.drinks.filter(d => ct >= d).length; S.errSprites.forEach((s, i) => { s.visible = ct >= cfg.errorsAt ? true : (i < nd && ct >= cfg.drinks[0] + (cfg.chug || 28) * (1 + i * .5)); });
        if (ct >= cfg.slamAt && D.lap.userData.lid) D.lap.userData.lid.rotation.x = lerp(-1.9, -.2, clamp((ct - cfg.slamAt) / 6, 0, 1)); else if (D.lap.userData.lid) D.lap.userData.lid.rotation.x = -1.9;
        if (ct === cfg.slamAt) fx.burst(x, y + 1.2, z, 12, { color: [C.WHITE, C.RED], speed: 3, up: 1.5, size: .12, life: .4, grav: 2 });
      }
      /* ---- defeat: drops the laptop showing #ERROR! (a floating sprite for a moment) ---- */
      /* ---- bathroom lighting: the cutscene's last stretch and the whole ultimate (moderate) ---- */
      const light = (mine && ct >= cfg.lightsFrom) || (!!p.ultOn && f.ultActive), mood = light ? 1 : 0;
      S.lk += (mood - S.lk) * .1; if (S.lk < .004) S.lk = 0; lights(S, scene, S.lk);
      if (S.spawnT > 0 && alive) rig.group.scale.setScalar(scl * (1 - S.spawnT / 40 * .1));
    }
  });
})();
