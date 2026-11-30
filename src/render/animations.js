/* ==== render/animations.js — procedural pose system (BROWSER) ====
   The simulation says WHAT a fighter is doing (state, move, frame counters); this file turns that into a
   body pose every rendered frame. Poses are tiny parameter sets blended toward their target, so every
   state change is a smooth transition. Timing follows the move's own windup / active / recovery frames,
   so animation always matches the hit window (readable timing over realism).

   Pose parameters (radians):
     hip     torso height offset (crouch < 0)        lean    forward tilt          sway   side tilt
     twist   torso yaw                               headX/headZ  head tilt
     lR/rR   left/right arm RAISE: 0 hang, 1.57 straight forward, 3.1 overhead
     lS/rS   left/right arm outward SPREAD (negative = across the body)
     legA/legB   leg swings (+ forward)              spin   extra whole-body yaw     tumble  whole-body flip about the hips
     rate    how fast the pose blends toward the target (0..1 per 1/60 s); attack poses are near-instant
   Characters add custom poses with LR.render.animations.register(id, (t, def, f) => partialPose).     */
(function () {
  const LR = globalThis.LR, PI = Math.PI, H = PI / 2, TAU = PI * 2;
  const KEYS = ['hip', 'lean', 'sway', 'twist', 'headX', 'headZ', 'lR', 'lS', 'rR', 'rS', 'legA', 'legB', 'drop', 'lie', 'slide'];
  const base = () => ({ hip: 0, lean: 0, sway: 0, twist: 0, headX: 0, headZ: 0, lR: .2, lS: .12, rR: .2, rS: .12, legA: 0, legB: 0, drop: 0, lie: 0, slide: 0, spin: 0, tumble: 0, rate: .3, prop: null, hideHeld: false });
  const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
  const out = p => 1 - (1 - p) * (1 - p), ease = p => p * p * (3 - 2 * p);
  const wrap = a => { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; };

  function phase(a) {
    const mv = a.move, W = mv.windup, A = mv.active, t = a.t;
    if (t < W) return ['w', t / Math.max(1, W)];
    if (t < W + A) return ['a', (t - W) / Math.max(1, A)];
    return ['r', Math.min(1, (t - W - A) / Math.max(1, mv.recovery))];
  }

  /* ---- attack poses, one per move `animation` id ---- */
  const ATTACK = {
    jab(P, ph, p) {                       // left straight
      P.rate = .75; P.rR = 1.35; P.rS = -.25; P.lean = .05; P.legA = .35; P.legB = -.35;
      if (ph === 'w') { P.lR = lerp(.9, .8, p); P.lS = .3; P.twist = .15; }
      else if (ph === 'a') { P.lR = H; P.lS = 0; P.twist = -.35; P.lean = .2; }
      else { P.lR = lerp(H, .25, ease(p)); P.lS = .12; P.twist = lerp(-.3, 0, p); P.lean = lerp(.15, 0, p); }
    },
    cross(P, ph, p) {                     // right straight, hips rotate through
      P.rate = .75; P.lR = 1.35; P.lS = -.25; P.legA = -.3; P.legB = .4;
      if (ph === 'w') { P.rR = lerp(.9, .8, p); P.rS = .3; P.twist = -.3; }
      else if (ph === 'a') { P.rR = H; P.rS = 0; P.twist = .6; P.lean = .22; }
      else { P.rR = lerp(H, .25, ease(p)); P.rS = .12; P.twist = lerp(.5, 0, p); P.lean = lerp(.18, 0, p); }
    },
    hook(P, ph, p) {                      // big left hook: arm swings across, whole torso follows
      P.rate = .75; P.rR = 1.45; P.rS = -.2; P.legA = .45; P.legB = -.4; P.hip = -.05;
      if (ph === 'w') { P.lR = H; P.lS = lerp(.5, 1.6, p); P.twist = lerp(.1, .75, p); P.lean = -.05; P.hip = -.12; }
      else if (ph === 'a') { P.lR = H; P.lS = lerp(1.6, -.9, out(p)); P.twist = lerp(.75, -.95, out(p)); P.lean = .2; }
      else { P.lR = lerp(H, .25, ease(p)); P.lS = lerp(-.9, .12, ease(p)); P.twist = lerp(-.9, 0, ease(p)); P.lean = lerp(.2, 0, p); }
    },
    heavy(P, ph, p) {                     // overhead smash with both arms
      P.rate = .7; P.legA = .5; P.legB = -.35;
      if (ph === 'w') { P.lR = P.rR = lerp(2.4, 2.95, p); P.lS = P.rS = .1; P.lean = -.4; P.hip = -.06; }
      else if (ph === 'a') { P.lR = P.rR = lerp(2.95, .95, out(p)); P.lS = P.rS = 0; P.lean = lerp(-.4, .6, out(p)); P.hip = -.16; }
      else { P.lR = P.rR = lerp(.95, .25, ease(p)); P.lS = P.rS = .12; P.lean = lerp(.6, 0, ease(p)); P.hip = lerp(-.16, 0, p); }
    },
    heavy_up(P, ph, p) {                  // rising double uppercut: crouch, then explode upward
      P.rate = .75;
      if (ph === 'w') { P.lR = P.rR = lerp(.6, .3, p); P.lS = P.rS = .5; P.legA = .9; P.legB = -.9; P.lean = .25; P.hip = -.25 * p; }
      else if (ph === 'a') { P.lR = P.rR = lerp(.3, 3.1, out(p)); P.lS = P.rS = lerp(.5, -.1, p); P.legA = .1; P.legB = -.1; P.lean = lerp(.25, -.35, out(p)); P.hip = .08; P.headX = -.3; }
      else { P.lR = P.rR = lerp(3.1, .3, ease(p)); P.lS = P.rS = .12; P.lean = lerp(-.35, 0, p); P.headX = lerp(-.3, 0, p); }
    },
    heavy_down(P, ph, p) {                // low spinning sweep: drop into a squat and whip around
      P.rate = .75; P.legA = .95; P.legB = -.95; P.hip = -.3;
      if (ph === 'w') { P.lR = P.rR = .9; P.lS = P.rS = 1.4; P.lean = .45; P.twist = lerp(0, .9, p); }
      else if (ph === 'a') { P.lR = P.rR = 1.45; P.lS = P.rS = 1.55; P.lean = .55; P.spin = out(p) * TAU; }
      else { P.lR = P.rR = lerp(1.45, .3, ease(p)); P.lS = P.rS = lerp(1.55, .15, p); P.lean = lerp(.55, 0, ease(p)); P.hip = lerp(-.3, 0, p); P.spin = TAU; }
    },
    air_heavy(P, ph, p) {                 // aerial axe-hammer: both fists overhead, then straight down (spike)
      P.rate = .75; P.legA = .5; P.legB = -.2;
      if (ph === 'w') { P.lR = P.rR = lerp(2.4, 3.1, p); P.lS = P.rS = .05; P.lean = -.45; P.headX = -.2; }
      else if (ph === 'a') { P.lR = P.rR = lerp(3.1, .2, out(p)); P.lS = P.rS = 0; P.lean = lerp(-.45, .85, out(p)); P.headX = .3; }
      else { P.lR = P.rR = lerp(.2, .4, p); P.lean = lerp(.85, .15, ease(p)); P.headX = lerp(.3, 0, p); }
    },
    run_attack(P, ph, p) {                // sprinting shoulder-lunge punch
      P.rate = .7; P.lean = .5; P.legA = .85; P.legB = -.65; P.lR = .6; P.lS = .5; P.hip = -.08;
      if (ph === 'w') { P.rR = lerp(.5, .8, p); P.rS = .2; P.lean = .35; P.twist = -.2; }
      else if (ph === 'a') { P.rR = H; P.rS = 0; P.twist = .5; P.lean = .6; }
      else { P.rR = lerp(H, .3, ease(p)); P.twist = lerp(.4, 0, p); P.lean = lerp(.55, .1, p); }
    },
    air_attack(P, ph, p, a) {             // spinning flail
      P.rate = .6; P.lR = P.rR = 1.3; P.lS = P.rS = 1.25; P.legA = .45; P.legB = -.45;
      P.spin = ph === 'w' ? 0 : ph === 'a' ? p * TAU : TAU; P.lean = .1;
      if (ph === 'r') { P.lR = P.rR = lerp(1.3, .3, p); P.lS = P.rS = lerp(1.25, .2, p); }
    }
  };

  const HELP = { phase, lerp, out, ease, wrap, H, PI, TAU };
  LR.render.attackPoses = ATTACK;          // characters add poses for their own move `animation` ids: ATTACK.id = (P, ph, p, attack) => ...
  LR.render.poseHelpers = HELP;

  /* ---- main entry: pose target for one fighter ---- */
  function targetBase(rig, f, def, m, cut) {
    const P = base(), t = m.frame, st = f.state, sp = Math.hypot(f.vx, f.vz);
    const fdx = Math.sin(f.ang), fdz = Math.cos(f.ang);

    if (cut && cut.owner === f.id) {
      const c = def.ultimate.cutscene, fn = LR.render.animations.has(c.animation) ? LR.render.animations.get(c.animation) : null;
      if (fn) Object.assign(P, fn(cut.t, def, f)); P.rate = .5; P.custom = true; return P;
    }

    const hook = LR.render.poseHooks.has(f.character) ? LR.render.poseHooks.get(f.character) : null;
    if (hook && hook(P, { rig, f, def, m, H: HELP })) { P.custom = true; return P; }

    switch (st) {
      case 'attack': {
        const a = f.act, mv = a.move, fn = ATTACK[mv.animation];
        const [ph, p] = phase(a); if (fn) fn(P, ph, p, a); else { P.lR = H; P.rate = .7; }
        if (a.kind === 'air' && f.ground) P.spin = 0;
        return P;
      }
      case 'charge': {
        const C = LR.sim.chargeCfg ? LR.sim.chargeCfg(def, !!f.chargeAir) : LR.balance.charge, c = Math.min(1, f.chargeT / C.max), full = f.chargeT >= C.max;
        const shake = full ? Math.sin(t * 2.7) * .035 : 0;                              // a fully charged fighter trembles with power
        if (f.chargeDir === 'up') { P.rate = .35; P.lR = P.rR = .4 - c * .2; P.lS = P.rS = .55; P.legA = .8 + c * .2; P.legB = -.8 - c * .2; P.lean = .2 + c * .1; P.hip = -.2 - c * .15; P.headX = -.25; }
        else if (f.chargeDir === 'down') { P.rate = .35; P.lR = P.rR = .8; P.lS = P.rS = 1.2 + c * .3; P.legA = .9; P.legB = -.9; P.lean = .35 + c * .15; P.hip = -.25 - c * .1; P.twist = .5 + c * .5; }
        else if (f.chargeDir === 'air') { P.rate = .35; P.lR = P.rR = 2.6 + c * .5; P.lS = P.rS = .05; P.lean = -.4 - c * .2; P.legA = .6; P.legB = .3; P.headX = .2; }
        else { P.rate = .35; P.lR = P.rR = 1.9 + c * .9; P.lS = P.rS = .2 + c * .3; P.lean = -.12 - .3 * c; P.hip = -.08 - .1 * c; P.legA = .5; P.legB = -.3; P.headX = -.1; }
        P.sway = Math.sin(t * (.6 + c)) * .04 * c + shake;
        return P;
      }
      case 'slam': {
        const a = f.act, S = def.moves.slam;
        if (a.phase === 'wind') { P.rate = .6; P.lR = P.rR = 2.8; P.lS = P.rS = .3; P.lean = -.15; P.legA = .2; P.legB = -.2; }
        else if (a.phase === 'dive') { P.rate = .7; P.lean = 1.0; P.lR = P.rR = 2.3; P.lS = P.rS = 0; P.legA = P.legB = .5; P.headX = .3; }
        else { const q = Math.min(1, a.t / S.landRecovery); P.rate = .5; P.hip = -.32 * (1 - ease(q)); P.lean = .35 * (1 - q); P.lR = P.rR = .45; P.lS = P.rS = 1.3 * (1 - q) + .15; P.legA = .5 * (1 - q); P.legB = -.5 * (1 - q); }
        return P;
      }
      case 'dodge': {
        const a = f.act, q = Math.min(1, a.t / a.D.duration), fwd = a.dx * fdx + a.dz * fdz, lat = a.dx * fdz - a.dz * fdx;
        P.rate = .7; P.hip = -.22 * (1 - q * .5); P.lR = P.rR = .9; P.lS = P.rS = -.2; P.legA = .5; P.legB = .5;
        if (a.air) { P.spin = q * TAU * (lat >= 0 ? -1 : 1) * .5; P.lR = P.rR = 1.2; P.lS = P.rS = 1; P.sway = -lat * .5; P.lean = fwd * .5; }
        else if (fwd > .5) { P.tumble = ease(q) * TAU; P.lean = .3; }
        else if (fwd < -.5) { P.tumble = -ease(q) * TAU; P.lean = -.3; }
        else { P.sway = -lat * .55; P.lean = .25; }
        return P;
      }
      case 'shield':
        P.rate = .6; P.lR = P.rR = 1.75; P.lS = P.rS = -.25; P.lean = -.06; P.hip = -.07; P.headX = .08; P.legA = .25; P.legB = -.25;
        return P;
      case 'shield_break': {
        const q = f.stateT;
        P.rate = .35; P.hip = -.2; P.lean = -.22; P.sway = Math.sin(q * .35) * .22; P.headZ = Math.sin(q * .35) * .35; P.headX = .25;
        P.lR = P.rR = .15; P.lS = P.rS = .7; P.legA = .3; P.legB = -.3;
        return P;
      }
      case 'grab': {
        const a = f.act, G = a.G, w = G.windup, q = a.t < w ? a.t / w : 1;
        P.rate = .7; P.lR = P.rR = a.t < w ? lerp(.9, 1.2, q) : (a.t < w + G.active ? H : lerp(H, .5, Math.min(1, (a.t - w - G.active) / G.missRecovery)));
        P.lS = P.rS = a.t < w ? .5 : -.1; P.lean = a.t < w ? -.05 : .25; P.legA = .3; P.legB = -.3;
        return P;
      }
      case 'hold':
        P.rate = .5; P.lR = P.rR = 1.4; P.lS = P.rS = -.2; P.lean = -.1; P.sway = Math.sin(t * .5) * .02;
        return P;
      case 'throw': {
        const a = f.act, lat = (a.dx || 0) * fdz - (a.dz || 0) * fdx, w = a.G.throwWindup, q = a.t < w ? a.t / w : 1;
        P.rate = .7;
        if (a.done && a.t > w - 1 || a.t >= w) { P.lR = P.rR = lerp(2.1, .5, Math.min(1, (a.t - w) / 12)); P.lean = .35 * (1 - Math.min(1, (a.t - w) / 12)); P.twist = -lat * .7; P.lS = P.rS = .5; }
        else { P.lR = P.rR = lerp(1.4, 2.3, q); P.lS = P.rS = .2; P.lean = -.2 * q; P.twist = lat * .5 * q; }
        return P;
      }
      case 'grabbed':
        P.rate = .5; P.lR = P.rR = 2.4; P.lS = P.rS = .8 + Math.sin(t * 1.4) * .15; P.lean = -.25; P.sway = Math.sin(t * 1.2) * .1; P.hip = -.05; P.legA = .4; P.legB = -.4;
        return P;
      case 'hitstun': {
        const el = f.stunMax - f.stun, q = Math.max(0, 1 - el / Math.max(1, f.stunMax));
        P.rate = .6; P.lean = -.15 - .45 * q; P.headX = -.35 * q; P.lR = P.rR = 1.4 + .8 * q; P.lS = P.rS = .3 + .8 * q; P.legA = .45 * q + .15; P.legB = -.45 * q - .15;
        P.sway = Math.sin(t * .5) * .06 * q;
        if (f.launched) { P.tumble = -Math.min(el, 40) * .22; P.lR = P.rR = 2.0; P.legA = .6; P.legB = -.6; }
        return P;
      }
      case 'ult':
        P.rate = .4; P.lR = P.rR = 2.7; P.lS = P.rS = .6; P.hip = -.05; P.sway = Math.sin(f.ult * .9) * .06; P.lean = -.1; P.legA = .15; P.legB = -.15;
        return P;
    }

    /* ---- neutral: abilities > air > ground locomotion ---- */
    if (f.splashT > 0 && def.splash && LR.render.animations.has(def.splash.animation)) {
      Object.assign(P, LR.render.animations.get(def.splash.animation)(f.splashT, def, f)); P.rate = .55; return P;
    }
    if (f.rangedT > 0) {
      const q = (12 - f.rangedT) / 12; P.rate = .7; P.rR = lerp(2.6, 1.35, Math.min(1, q * 2.2)); P.rS = .05; P.twist = .3 * Math.min(1, q * 2); P.lean = .12 * q; P.lR = .8;
    } else if (f.respawnT > 0) {
      P.rate = .4; P.lR = P.rR = 2.2; P.lS = P.rS = .9; P.legA = .2; P.legB = -.2;
      return P;
    }
    if (!f.ground) {
      if (f.djT > 0) { const q = 1 - f.djT / 18; P.rate = .6; P.tumble = ease(q) * TAU; P.lR = P.rR = 1.2; P.legA = P.legB = .9; P.hip = -.1; }
      else if (f.vy > .02) { P.rate = .45; P.lR = Math.max(P.lR, 2.0); P.rR = f.rangedT > 0 ? P.rR : 2.0; P.lS = P.rS = .5; P.legA = .5; P.legB = -.1; P.lean = -.04; }
      else { P.rate = .3; P.lR = 1.7; if (!(f.rangedT > 0)) P.rR = 1.7; P.lS = P.rS = .75; P.legA = .3; P.legB = -.3; P.lean = .08; }
      return P;
    }
    if (f.rangedT > 0) return P;
    if (sp < .012) { P.hip = Math.sin(t * .045) * .012; P.lR = .2 + Math.sin(t * .045) * .03; P.rR = P.lR; return P; }
    const amp = f.sprinting ? 1.05 : sp > .1 ? .8 : .55, s = Math.sin(rig.phase);
    P.legA = s * amp; P.legB = -s * amp; P.lR = .3 + s * .65 * amp * (f.sprinting ? 1.3 : 1); P.rR = .3 - s * .65 * amp * (f.sprinting ? 1.3 : 1);
    P.lS = P.rS = .1; P.lean = f.sprinting ? .34 : sp > .1 ? .14 : .06; P.hip = -Math.abs(s) * .035 - (f.sprinting ? .04 : 0); P.rate = .35;
    if (f.sprinting) { P.twist = s * .1; }
    return P;
  }

  /* A character may also adjust the shared locomotion pose (e.g. carry a sword instead of swinging a bare arm):
     LR.render.posePost.register(id, (P, ctx) => ...). Runs only when no custom pose / attack pose took over. */
  LR.render.posePost = LR.registry('pose post-process');
  function target(rig, f, def, m, cut) {
    const P = targetBase(rig, f, def, m, cut);
    if (!P.custom && f.state !== 'attack' && LR.render.posePost.has(f.character)) LR.render.posePost.get(f.character)(P, { rig, f, def, m, H: HELP });
    return P;
  }

  /* Smoothly move rig.cur toward the target and write it to the joints. */
  function animate(rig, f, def, m, dt, cut) {
    const tg = target(rig, f, def, m, cut);
    if (!rig.cur) rig.cur = Object.assign({}, tg);
    const k = 1 - Math.pow(1 - Math.min(1, tg.rate), dt * 60), c = rig.cur;   // a rate above 1 (e.g. White's barrage 1.2) would be NaN at any frame rate but 60: cap it
    for (const key of KEYS) c[key] += (tg[key] - c[key]) * k;
    c.spin = tg.spin; c.tumble = tg.tumble; c.prop = tg.prop; c.hideHeld = tg.hideHeld;
    if (f.ground) rig.phase += Math.hypot(f.vx, f.vz) * 60 * dt * (f.sprinting ? 1.35 : 1.75) * 3.1;   // stride advances with speed

    rig.upper.position.y = .55 + c.hip; rig.upper.rotation.set(c.lean, c.twist, c.sway);
    rig.headG.rotation.set(c.headX, 0, c.headZ);
    rig.armL.rotation.set(H - c.lR, c.lS, 0); rig.armR.rotation.set(-c.rR, 0, -c.rS);
    rig.legL.rotation.x = -c.legA; rig.legR.rotation.x = -c.legB;
    for (const id in rig.props) rig.props[id].visible = c.prop === id;
    if (rig.held) rig.held.visible = !c.hideHeld;
    return c;
  }

  LR.render.animate = animate;
  /* Character-specific poses register here: (t, def, f) -> partial pose (+ prop id) */
  LR.render.animations.register('idle', () => ({}));
})();
