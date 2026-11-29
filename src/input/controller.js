/* ==== input/controller.js — keyboard + mouse -> actions -> intent (BROWSER) ====
   Layers: raw device codes -> ACTIONS (via the binding table in config/controls.js) -> an intent object,
   which is the only thing the simulation sees (same shape the AI produces). Owns the camera look angles.
   A gamepad adapter later only has to fill `held` / `tapped` for the same action names. */
(function () {
  const LR = globalThis.LR;
  LR.input = LR.input || {};

  LR.input.create = function (opts) {
    const view = opts.view, cv = opts.canvas, S = LR.settings;
    const bindings = LR.controls.createBindings();
    const codeToActions = {};
    function rebuild() { for (const k in codeToActions) delete codeToActions[k]; for (const a in bindings) bindings[a].forEach(c => (codeToActions[c] = codeToActions[c] || []).push(a)); }
    rebuild();

    const down = {};                 // physical codes currently down
    const held = {}, tapped = {};    // per ACTION
    let locked = false, hovering = false, fallbackLook = false, enabled = true, wantLock = false;

    const press = (code, silent) => { if (down[code]) return; down[code] = 1; (codeToActions[code] || []).forEach(a => { held[a] = (held[a] || 0) + 1; if (!silent) tapped[a] = 1; }); };
    const release = code => { if (!down[code]) return; down[code] = 0; (codeToActions[code] || []).forEach(a => { held[a] = Math.max(0, (held[a] || 0) - 1); }); };
    function releaseAll() { for (const c in down) release(c); }

    addEventListener('keydown', e => {
      if (e.repeat) { if (codeToActions[e.code]) e.preventDefault(); if (enabled) press(e.code, true); return; }   // key still held after a pause: re-register it as held (not as a fresh tap)
      if (codeToActions[e.code] || e.code === 'Enter') {
        if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow') || e.ctrlKey) e.preventDefault();
      }
      if (e.code === 'Enter' && opts.onConfirm) opts.onConfirm();
      if ((codeToActions[e.code] || []).includes('pause') && opts.onPause) opts.onPause();
      if (enabled) press(e.code);
    });
    addEventListener('keyup', e => release(e.code));
    addEventListener('blur', releaseAll);
    cv.addEventListener('mousedown', e => {
      if (!locked) { requestLock(); }
      if (enabled) press('Mouse' + e.button);
    });
    addEventListener('mouseup', e => release('Mouse' + e.button));
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('mouseenter', () => { hovering = true; });
    cv.addEventListener('mouseleave', () => { hovering = false; });

    function requestLock() {
      try {
        const p = cv.requestPointerLock && cv.requestPointerLock();
        if (p && p.catch) p.catch(() => { fallbackLook = true; });
      } catch (e) { fallbackLook = true; }
    }
    document.addEventListener('pointerlockerror', () => { fallbackLook = true; });
    document.addEventListener('pointerlockchange', () => {
      const was = locked; locked = document.pointerLockElement === cv;
      if (was && !locked) { releaseAll(); if (opts.onPause) opts.onPause(true); }   // Esc / focus loss while playing -> pause menu
      if (opts.onLockChange) opts.onLockChange(locked);
    });
    document.addEventListener('mousemove', e => {
      if (!enabled || !(locked || (fallbackLook && hovering))) return;
      const k = .0028 * S.sensitivity;
      view.yaw -= e.movementX * k;
      view.pitch = Math.min(view.maxPitch, Math.max(view.minPitch, view.pitch + e.movementY * k * (S.invertY ? -1 : 1)));
    });
    cv.addEventListener('wheel', e => { e.preventDefault(); S.cameraDistance = Math.min(16, Math.max(5, S.cameraDistance + e.deltaY * .01)); }, { passive: false });

    return {
      bindings, rebuild,
      /* Build the local player's intent for fighter f. Movement is camera-relative. */
      getIntent(m, f) {
        const n = LR.sim.neutralIntent(), H = a => !!held[a], T = a => !!tapped[a];
        const fx = -Math.sin(view.yaw), fz = -Math.cos(view.yaw), rx = -fz, rz = fx;
        if (H('forward')) { n.mx += fx; n.mz += fz; }
        if (H('back')) { n.mx -= fx; n.mz -= fz; }
        if (H('right')) { n.mx += rx; n.mz += rz; }
        if (H('left')) { n.mx -= rx; n.mz -= rz; }
        n.jump = T('jump');
        n.attackPress = T('attack'); n.attackDown = H('attack') || T('attack');
        n.shield = H('shield'); n.dodge = T('dodge'); n.grab = T('grab'); n.slam = T('slam');
        n.splash = T('splash'); n.special = T('special'); n.special2 = T('special2'); n.ranged = T('ranged'); n.rangedDown = H('ranged') || T('ranged'); n.ultimate = T('ultimate'); n.taunt = T('taunt');
        n.aim = { x: fx, z: fz, y: -Math.sin(view.pitch) };   // y = look pitch (lobbed throws / cannon range); camera higher = shorter
        return n;
      },
      /* once per sim step: single-step taps are cleared (held states persist) */
      consumeTaps() { for (const k in tapped) delete tapped[k]; },
      /* arrow keys also look, once per rendered frame */
      pollLook(dt) {
        const k = 2.2 * dt * S.sensitivity;
        if (held.lookLeft) view.yaw += k; if (held.lookRight) view.yaw -= k;
        if (held.lookUp) view.pitch = Math.max(view.minPitch, view.pitch - k * .7); if (held.lookDown) view.pitch = Math.min(view.maxPitch, view.pitch + k * .7);
      },
      isHeld: a => !!held[a],
      setEnabled(on) { enabled = on; if (!on) { releaseAll(); for (const k in tapped) delete tapped[k]; } },
      requestLock, releaseLock() { try { if (document.exitPointerLock) document.exitPointerLock(); } catch (e) { /* ignore */ } },
      isLocked: () => locked
    };
  };
})();
