/* ==== render/camera.js — third-person follow camera, collision, cutscene camera (BROWSER) ====
   - orbit around the local fighter (yaw unrestricted, pitch clamped by `view.minPitch/maxPitch`)
   - analytic collision: the boom is marched from the pivot to the wanted position against the island,
     the platforms and the floor, and shortened so the lens never ends up inside geometry (snaps in fast,
     eases back out)
   - close-combat framing: the look-at point leans toward the nearest opponent and the boom lengthens a
     little so both fighters stay on screen
   - cutscenes use their own camera and blend back to the gameplay camera when they end. */
(function () {
  const LR = globalThis.LR;
  LR.render.createCameraRig = function (cam, arena) {
    const setArena = a => { arena = a; };
    let tx = 0, ty = 0, tz = 0, curDist = 9, lookX = 0, lookZ = 0, init = false;
    let blend = 0, cutPos = [0, 0, 0], cutLook = [0, 0, 0], cutFov = 60, wasCut = false;

    function solid(x, y, z) {
      if (LR.sim.rimDist(arena, x, z) > -.2 && y < .35 && y > -3.2) return true;                       // island + a floor margin
      for (const q of arena.platforms) if (Math.abs(x - q.x) < q.hw + .3 && Math.abs(z - q.z) < q.hd + .3 && y < q.top + .35 && y > q.top - .65) return true;
      return false;
    }

    return {
      /* o: {focus:{x,y,z,alive}, foes:[{x,y,z}], view, S (settings), shake:{x,y}, cut, dt (seconds)} */
      update(o) {
        const { focus, foes, view, S, shake, cut, dt } = o, k = 1 - Math.pow(.88, dt * 60);
        const gx = focus.alive ? focus.x : 0, gy = focus.alive ? focus.y : 0, gz = focus.alive ? focus.z : 0;
        if (!init) { tx = gx; ty = gy; tz = gz; init = true; }
        tx += (gx - tx) * k; ty += (gy - ty) * k; tz += (gz - tz) * k;

        /* close-combat framing */
        let bx = 0, bz = 0, near = 99;
        for (const f of foes) { const d = Math.hypot(f.x - tx, f.z - tz); if (d < near) { near = d; bx = f.x - tx; bz = f.z - tz; } }
        const lean = near < 9 ? Math.min(.3, (9 - near) / 9 * .4) : 0;
        lookX += (bx * lean - lookX) * k; lookZ += (bz * lean - lookZ) * k;
        const px = tx + lookX, py = ty + 1.45, pz = tz + lookZ;
        let far = 0; if (arena.rect) for (const f of foes) far = Math.max(far, Math.hypot(f.x - tx, f.z - tz));       // rectangular arenas: pull back as the fight spreads out so every fighter stays in frame
        const want = S.cameraDistance + (near < 6 ? (6 - near) / 6 * 1.2 : 0) + (arena.rect ? Math.min(7, Math.max(0, far - 10) * .32) : 0);

        const c = Math.cos(view.pitch), dx = Math.sin(view.yaw) * c, dy = Math.sin(view.pitch), dz = Math.cos(view.yaw) * c;
        let best = want;
        for (let i = 1; i <= 28; i++) { const s = want * i / 28; if (solid(px + dx * s, py + dy * s, pz + dz * s)) { best = Math.max(1.3, want * (i - 1) / 28 - .25); break; } }
        curDist = best < curDist ? best : curDist + (best - curDist) * (1 - Math.pow(.9, dt * 60));

        let pos = [px + dx * curDist + shake.x, py + dy * curDist + shake.y, pz + dz * curDist], look = [px, py, pz], fov = S.fov;
        if (pos[1] < .3 && LR.sim.rimDist(arena, pos[0], pos[2]) > 0) pos[1] = .3;

        if (cut) {
          const f = cut.f, cc = cut.cfg.camera, kk = Math.min(1, cut.t / cc.zoomFrames), a = f.ang, dd = cc.startDist - kk * (cc.startDist - cc.endDist);
          cutPos = [f.x + Math.sin(a) * dd + Math.cos(a) * cc.lateral * kk, f.y + cc.height, f.z + Math.cos(a) * dd - Math.sin(a) * cc.lateral * kk];
          cutLook = [f.x, f.y + cc.height, f.z]; cutFov = cc.fovFrom - kk * (cc.fovFrom - cc.fovTo);
          pos = cutPos; look = cutLook; fov = cutFov; wasCut = true; blend = 1;
        } else if (blend > 0) {
          blend = Math.max(0, blend - dt / .45); const e = blend * blend * (3 - 2 * blend);
          for (let i = 0; i < 3; i++) { pos[i] += (cutPos[i] - pos[i]) * e; look[i] += (cutLook[i] - look[i]) * e; }
          fov += (cutFov - fov) * e;
        }
        if (!(isFinite(pos[0]) && isFinite(pos[1]) && isFinite(pos[2]) && isFinite(look[0]) && isFinite(look[1]) && isFinite(look[2]))) {   // self-heal: a NaN anywhere used to stick forever (screen = sky colour)
          init = false; blend = 0; curDist = 9; lookX = lookZ = 0; if (!isFinite(view.yaw)) view.yaw = 0; if (!isFinite(view.pitch)) view.pitch = .45;
          if (typeof console !== 'undefined') console.warn('[camera] non-finite camera state reset');
          return;
        }
        cam.position.set(pos[0], pos[1], pos[2]); cam.lookAt(look[0], look[1], look[2]);
        if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
      },
      /* snap to the current focus (new match) */
      setArena,
      snap() { init = false; blend = 0; curDist = 9; lookX = lookZ = 0; }
    };
  };
})();
