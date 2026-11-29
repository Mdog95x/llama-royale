/* ==== ai/brain.js — bot decision making (PURE) ====
   A brain only READS match state and RETURNS an intent (same shape a human or network player produces).
   It owns a tiny memory and its own seeded RNG. Multi-frame actions (combo clicks, charging a heavy,
   holding the shield) are small "plans" that script the intent for a few frames. */
(function () {
  const recSlot = def => ['splash', 'special2', 'special'].find(k => def[k] && def[k].recovery);   // the movement ability that recovers (Neon's Guitar Boost is special2; most are splash)
  const LR = globalThis.LR, sim = LR.sim;
  LR.ai = LR.ai || {};

  LR.ai.createBrain = function (profileId, seed, difficulty, behavior) {
    const P = LR.ai.tuneProfile(LR.aiProfiles.get(profileId), difficulty, behavior), rng = LR.rng(seed);
    const mem = { plan: null, cool: 6, lastThreat: null };
    const rr = (a, b) => a + Math.floor(rng() * (b - a + 1));
    const click = (n, on) => { if (on) { n.attackPress = true; n.attackDown = true; } };

    const PLANS = {
      combo(n, t) { click(n, t === 0 || t === 12 || t === 26); n.mx *= .3; n.mz *= .3; },
      heavy(n, t, p) { n.mx = n.mz = 0; n.attackDown = t < p.hold; click(n, t === 0); },
      shield(n) { n.shield = true; n.mx = n.mz = 0; },
      dodge(n, t, p) { if (t === 0) n.dodge = true; n.mx = p.dx; n.mz = p.dz; },
      grab(n, t) { if (t === 0) n.grab = true; },
      backoff(n, t, p) { n.mx = p.dx; n.mz = p.dz; },
      shoot(n, t, p, f, tg, d) { click(n, t === 0 || t === p.again); if (tg) { n.mx = (tg.x - f.x) / (d || 1) * .3; n.mz = (tg.z - f.z) / (d || 1) * .3; } },                        // ranged characters: a burst (or two) while holding the spacing
      tap(n, t) { n.shield = t < 3; n.mx = n.mz = 0; },                                                   // a quick shield tap (Pocket Sand)
      run(n, t, p, f, tg, d) { if (f.sprinting && d < P.runRange[1] && d > 1.8) click(n, t > 4); }
    };

    /* obstacle handling (walls, hay bales, the tractor...): sim.pushOutSolids sets f.blockedT while the bot is pressing into something
       solid. Low things are hopped onto; if it is still stuck (a tall wall), it slides sideways around it for a moment. Deterministic. */
    function unstick(m, f, n) {
      if (!(f.blockedT > 0) || f.state !== 'neutral' || !(n.mx || n.mz)) { mem.stuck = 0; return n; }
      mem.stuck = (mem.stuck || 0) + 1;
      if (f.ground && mem.stuck % 20 === 1) n.jump = true;
      if (mem.stuck > 24) { if (!mem.side) mem.side = rng() < .5 ? 1 : -1; const mx = n.mx, mz = n.mz; n.mx = -mz * mem.side + mx * .2; n.mz = mx * mem.side + mz * .2; }
      if (mem.stuck > 110) { mem.stuck = 0; mem.side = -(mem.side || 1); }
      return n;
    }
    const core = {
      think(m, f) {
        const n = sim.neutralIntent(), def = sim.defOf(f), R = m.arena.radius;
        if (P.idle) return n;                                                          // training: stationary opponent
        let [tg, d] = sim.nearest(m, f); const rad = Math.hypot(f.x, f.z);
        const lure = sim.decoyLure && sim.decoyLure(m, f, tg, d, P.decoyFool == null ? .5 : P.decoyFool, mem, rng);       // a cardboard decoy can fool a bot (decoyFool: 0 = never, 1 = always)
        if (lure) { tg = lure.target; d = lure.d; }
        const toX = tg ? (tg.x - f.x) / (d || 1) : 0, toZ = tg ? (tg.z - f.z) / (d || 1) : 0;
        if (tg) n.aim = { x: toX, z: toZ, d };   // d = distance to target (bots choose lob / cannon range from it)
        if (mem.cool > 0) mem.cool--;
        const free = f.state === 'neutral';
        const rim = sim.rimDist(m.arena, f.x, f.z), offStage = f.y < -1.2 || rim < -.3;

        /* ---- recovery: always first priority ---- */
        if (offStage || (rim < P.edgeMargin && f.ground && f.state === 'neutral')) {
          mem.plan = null;
          n.mx = -f.x / (rad || 1); n.mz = -f.z / (rad || 1);
          if (offStage && f.vy < 0 && f.jumps > 0 && f.y < -(P.recoverDepth || 0)) n.jump = true;
          else if (offStage && f.jumps === 0 && recSlot(def) && !f.airAbil && f.cd[recSlot(def)] === 0 && f.y > -9 && f.state === 'neutral') n[recSlot(def)] = true;   // a movement ability that recovers (e.g. Officer Down)
          else if (offStage && f.jumps === 0 && f.airDodge && f.y < -2.5 && f.state === 'neutral') n.dodge = true;
          return n;
        }

        /* ---- holding someone: throw them toward the rim after a short beat ---- */
        if (f.state === 'hold') {
          const o = Math.hypot(f.x, f.z) || 1;
          n.mx = f.x / o; n.mz = f.z / o;
          if (f.holdT > 14 + rr(0, 6)) n.grab = true;
          return n;
        }
        if (!free && f.state !== 'attack' && f.state !== 'charge' && f.state !== 'shield') { mem.plan = null; return n; }

        /* ---- base movement: chase, slow near the target ---- */
        if (!tg && P.keep) { n.mx = -f.x / (rad || 1) * .4; n.mz = -f.z / (rad || 1) * .4; }                     // target lost in a smoke cloud: drift toward the middle
        if (tg) {
          n.mx = toX; n.mz = toZ;
          if (d < P.closeSlow) { n.mx *= P.closeSlowMult; n.mz *= P.closeSlowMult; }
          if (P.keep) {                                                                                      // spacing fighters (Gold Llama): hold a preferred distance, strafe in between
            if (d < P.keep - 1.3) { n.mx = -toX; n.mz = -toZ; }
            else if (d < P.keep + 1) { const s = (Math.floor(m.frame / 70) % 2) ? 1 : -1; n.mx = -toZ * s * .7; n.mz = toX * s * .7; }
          }
          n.jump = rng() < P.jumpProb || (tg.y > f.y + P.hopUpHeight && rng() < P.hopUpProb);
        }

        /* ---- notice an incoming attack once, then maybe shield / dodge ---- */
        if (tg) for (const o of m.fighters) {
          if (o === f || !sim.alive(o) || o.state !== 'attack' || !o.act || o.act === mem.lastThreat) continue;
          if (o.act.t < P.reactDelay || Math.hypot(o.x - f.x, o.z - f.z) > P.reactDist) continue;
          mem.lastThreat = o.act;
          if (rng() < P.reactProb && f.state !== 'charge') {
            const side = rng() < .5 ? 1 : -1;
            const sand = def.shield.sand && P.tapChance && d < 4.4 && (f.p.sandCd || 0) <= 0 && rng() < P.tapChance;
            mem.plan = sand ? { kind: 'tap', t: 0, len: 6 } : rng() < P.shieldChance ? { kind: 'shield', t: 0, len: P.shieldFrames }
              : { kind: 'dodge', t: 0, len: 14, dx: -toZ * side, dz: toX * side };
          }
        }

        /* ---- play the current plan ---- */
        if (mem.plan) {
          const p = mem.plan;
          if (p.kind === 'shield' && f.state === 'shield_break') mem.plan = null;
          else { PLANS[p.kind](n, p.t, p, f, tg, d); if (++p.t >= p.len) mem.plan = null; return n; }
        }

        /* ---- aerial behaviour ---- */
        if (!f.ground && tg) {
          if (f.y > 2 && d < 2.2 && f.slamCd === 0 && !f.slamUsed && rng() < P.slamProb) { n.slam = true; return n; }
          if (d < 2.2 && rng() < P.airAttackProb) { click(n, true); return n; }
        }

        /* ---- specials ---- */
        n.ultimate = f.ultReady && !!tg && d < P.ultRange && rng() < P.ultProb;
        n.ranged = !!def.ranged && !!tg && d > P.rangedMin && d < P.rangedMax && rng() < P.rangedProb;
        /* a melee special (LR.moveset.melee via the 'melee_move' ability: Turnip Tangle, Withdrawal Rage...) is used when the target is inside its reach,
           unless the character's AI profile already says how to use that slot */
        const autoMelee = k => { const c = def[k]; return c && c.ability === 'melee_move' && !c.recovery && !c.boost && c.move && c.move.hit ? (c.move.hit.range || 2.5) + .3 : 0; };
        const pr = k => P[k + 'Prob'] || (autoMelee(k) ? .06 : 0), wh = k => P[k + 'When'] ? P[k + 'When'](f, d, def) : !autoMelee(k) || d < autoMelee(k);
        n.special = !!def.special && !!tg && f.cd.special === 0 && f.state === 'neutral' && f.ground && rng() < pr('special') && wh('special');
        n.special2 = !!def.special2 && !!tg && f.cd.special2 === 0 && f.state === 'neutral' && f.ground && rng() < pr('special2') && wh('special2');
        n.splash = !!def.splash && !!tg && d < P.splashRange && f.cd.splash === 0 && rng() < P.splashProb;
        if (n.splash && def.splash.recovery && (sim.rimDist(m.arena, tg.x, tg.z) < 4 || sim.rimDist(m.arena, f.x, f.z) < 3)) n.splash = false;   // a movement ability (Green's propulsion) is never used offensively near the edge: it would carry the bot off the island

        /* ---- offensive decision ---- */
        if (tg && free && mem.cool === 0 && P.shoot && d >= P.shoot[0] && d <= P.shoot[1] && (f.p.ammo == null || f.p.ammo > 0) && rng() < P.shootProb) {
          mem.cool = rr(P.decideCd[0], P.decideCd[1]); mem.plan = { kind: 'shoot', t: 0, len: 18, again: rng() < .35 ? 20 : -1 };
        } else if (tg && free && f.ground && mem.cool === 0) {
          if (d < P.meleeRange) {
            mem.cool = rr(P.decideCd[0], P.decideCd[1]);
            if (tg.state === 'shield' && d < 1.9 && rng() < P.grabShieldProb) mem.plan = { kind: 'grab', t: 0, len: 10 };
            else {
              const r = rng() * (P.comboW + P.heavyW + P.grabW + P.backoffW + P.dodgeAwayW);
              if (r < P.comboW) mem.plan = { kind: 'combo', t: 0, len: 42 };
              else if (r < P.comboW + P.heavyW) mem.plan = { kind: 'heavy', t: 0, hold: rr(P.heavyHold[0], P.heavyHold[1]), len: 0 };
              else if (r < P.comboW + P.heavyW + P.grabW && d < 1.9) mem.plan = { kind: 'grab', t: 0, len: 10 };
              else if (r < P.comboW + P.heavyW + P.grabW + P.backoffW) mem.plan = { kind: 'backoff', t: 0, len: 14, dx: -toX, dz: -toZ };
              else mem.plan = { kind: 'dodge', t: 0, len: 14, dx: -toX, dz: -toZ };
              if (mem.plan.kind === 'heavy') mem.plan.len = mem.plan.hold + 2;
            }
          } else if (d > P.runRange[0] && d < P.runRange[1] + 2 && f.runAtkCd === 0 && rng() < P.runProb * .05) {
            mem.cool = rr(30, 60); mem.plan = { kind: 'run', t: 0, len: 40 };
          }
        }
        return n;
      }
    };
    /* directional heavies: while a heavy is charging, aim it (UP at a foe above, DOWN sweep at a foe close on the ground); in the air above
       a foe, sometimes an aerial heavy spike. Decided once per charge, deterministic (seeded rng). */
    function heavies(m, f, n) {
      if (f.state !== 'charge') mem.chDec = false;
      const [t, d] = sim.nearest(m, f); if (!t) return n;
      const hr = k => (Math.imul((m.frame + k * 7919) ^ (f.id * 2654435761), 2246822519) >>> 0) / 4294967296;   // own hash-based dice: never shifts the brain's main random sequence
      if (f.state === 'charge' && !f.chargeAir && !mem.chDec && f.chargeT > 4) {
        mem.chDec = true; const dy = t.y - f.y, r = hr(1);
        if (dy > 1.6 && d < 2.2 && r < .45) n.jump = true;                           // foe overhead: up heavy
        else if (Math.abs(dy) < .8 && d < 2.4 && r < .2) n.slam = true;             // foe right beside: down sweep
      }
      if (!f.ground && f.state === 'neutral' && f.airAtkCd <= 0 && f.y - t.y > 1.2 && d < 2.2 && hr(2) < .025) { n.attackPress = true; n.attackDown = true; n.shield = true; }
      return n;
    }
    return Object.assign({}, core, { think(m, f) { return heavies(m, f, unstick(m, f, core.think(m, f))); } });
  };
})();
