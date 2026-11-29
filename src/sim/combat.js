/* ==== sim/combat.js — THE shared combat system (PURE) ====
   Every damaging thing (combo hits, heavy, run/air attacks, slam shockwave, throws, splash bursts,
   projectiles, cars, ultimates) ends in sim.resolveHit(). It owns: shielding + perfect shield,
   shield damage/break, damage percent, knockback scaling (weight/resistance), hitstun with anti-lock
   chain decay, hitstop, meter gain, KO credit and stats.

   hit = { damage, dir:{x,z},                           dir = unit vector pushing the target away
           knockback:{base,scale}, lift:{base,scale},
           stun, strength,                              strength picks the hitstop in balance.hitstop
           melee, grab, pierceShield, shieldCap,
           meterGain, shield:{damage,push,breakStun,meterGain},
           hitstop?, shake:{amount,scope,onShield} }

   FORMULAS
     launch speed   k = (knockback.base + victim.dmg * knockback.scale) / (weight * (1 + resistance))
     vertical       vy = lift.base + victim.dmg * lift.scale
     hitstun        stun = round( (hit.stun + k * hitstun.perKb) * chainFactor ), capped at hitstun.max
     chainFactor    max(minFactor, 1 - chainDecay * (chain - 1));  chain > maxChain  =>  no stun
     perfect shield shieldT < balance.shield.perfect && perfectOk  =>  no shield damage, melee attacker punished  */
(function () {
  const LR = globalThis.LR, sim = LR.sim, B = LR.balance;

  sim.punish = function (m, att, stun) {
    sim.releaseGrab(m, att);
    att.punished = true; att.kx = att.kz = 0; att.vx = att.vz = 0;
    sim.enter(m, att, 'hitstun', null, true);
    att.stun = stun || B.shield.counterStun; att.stunMax = att.stun; att.kbInit = 0; att.diX = att.diZ = 0;
    sim.emit(m, { type: 'punished', id: att.id });
  };

  sim.breakShield = function (m, f, stun) {
    f.sh = 0; f.shRegenWait = B.shield.breakRegenWait;
    sim.enter(m, f, 'shield_break', { t: 0, total: stun });
    sim.emit(m, { type: 'shield_break', id: f.id, x: f.x, y: f.y + 1, z: f.z });
  };

  sim.resolveHit = function (m, att, tgt, h) {
    if (!sim.alive(tgt)) return null;
    if (att && sim.sameTeam(att, tgt) && !m.cfg.friendlyFire) return null;            // team matches: allies cannot be hit unless friendly fire is on
    const tdef = sim.defOf(tgt), res = { shielded: false, broke: false, perfect: false, k: 0 };
    const M = LR.pacing.meter, RANK = { light: 1, medium: 2, projectile: 1, splash: 2, heavy: 3, finisher: 3, devastating: 4, slam: 3, throw: 4, ultimate: 5 };
    let P = m.cfg.powerMult * m.cfg.damageMult * (1 + (att && att.mod ? att.mod.dmg : 0));                       // + character attack-power modifiers (Orange's buzz)
    if (att && att.disgustT > 0) P *= 1 - att.disgustF;                                       // Disgusted: a small temporary attack-power reduction
    const adef = att ? sim.defOf(att) : null, EMP = adef && adef.shield && adef.shield.brace;
    if (att && adef.passive) { const pb = LR.abilities.get(adef.passive.ability); if (pb.beforeHit) h = pb.beforeHit(m, att, tgt, h) || h; }   // passives that reshape their own outgoing hit (Gold's Queue bonuses)
    { const tp = tdef.passive && LR.abilities.get(tdef.passive.ability);                        // passives that reshape / cancel an INCOMING hit (Green's Gas Counter and beer buff)
      if (tp && tp.beforeTaken) { const r = tp.beforeTaken(m, tgt, att, h); if (r === false) return null; if (r) h = r; } }
    if (att && EMP && h.melee && att.p && att.p.emp > 0) { P *= 1 + EMP.empowerDmg; att.p.emp = 0; sim.emit(m, { type: 'empowered_hit', id: att.id }); }   // Liquid Courage: the next melee strike

    /* ultimate charge is generated centrally (sim/meter.js); hit definitions' own `meterGain` numbers are intentionally ignored */
    const charge = d => { if (att && att !== tgt) sim.addMeter(m, att, d * M.dealt, 'dealt'); sim.addMeter(m, tgt, d * M.taken, 'taken'); };
    const dir = h.dir, strength = h.strength || 'light';
    const pos = { x: tgt.x, y: tgt.y + 1, z: tgt.z };
    const freeze = n => {
      tgt.hitstop = Math.max(tgt.hitstop, n);
      if (att && h.melee) att.hitstop = Math.max(att.hitstop, n);
    };

    /* a character shield may only cover the front (riot shield): attacks from behind go through */
    const front = tdef.shield.frontal;
    const covered = tgt.state === 'shield' && (front == null || -(dir.x * Math.sin(tgt.ang) + dir.z * Math.cos(tgt.ang)) > front);

    if (tgt.state === 'ult' && tdef.ultimate.armor != null && !h.grab) {
      /* super armour: an ultimate in progress takes (reduced) damage but is never knocked out of the move */
      const dmg = h.damage * tdef.ultimate.armor * P;
      tgt.dmg += dmg; charge(dmg); tgt.stats.taken += dmg;
      if (att) { att.stats.dealt += dmg; tgt.lastHit = { by: att.id, t: m.frame }; }
      freeze(2);
      sim.emit(m, { type: 'hit', attacker: att ? att.id : null, target: tgt.id, damage: dmg, strength, fx: h.fx || null, k: 0, launched: false, armored: true, x: pos.x, y: pos.y, z: pos.z, dx: dir.x, dz: dir.z, shielded: false });
      return res;
    }
    /* absorbing armour: Liquid Courage (brace), or a move with `armorRank` (hits of that rank or weaker do not interrupt it) */
    const BR = tdef.shield.brace, mvA = tgt.state === 'attack' && tgt.act && tgt.act.move ? tgt.act.move.armorRank : 0;
    const bracing = !!BR && tgt.state === 'shield' && tgt.shieldT <= BR.window, armored = !h.grab && (bracing || (mvA && (RANK[strength] || 2) <= mvA));
    if (armored) {
      const dmg = h.damage * P * (bracing ? BR.dmgMult : (tgt.act.move.armorDmg || 1));
      tgt.dmg += dmg; charge(dmg); tgt.stats.taken += dmg;
      if (att) { att.stats.dealt += dmg; tgt.lastHit = { by: att.id, t: m.frame }; }
      if (bracing) { tgt.p.emp = BR.empowerFrames; sim.emit(m, { type: 'brace_absorb', id: tgt.id, attacker: att ? att.id : null, x: pos.x, y: pos.y, z: pos.z }); }
      tgt.vx += dir.x * .02; tgt.vz += dir.z * .02;
      freeze(2);
      sim.emit(m, { type: 'hit', attacker: att ? att.id : null, target: tgt.id, damage: dmg, strength, fx: h.fx || null, k: 0, launched: false, armored: true, braced: bracing, x: pos.x, y: pos.y, z: pos.z, dx: dir.x, dz: dir.z, shielded: false });
      return res;
    }
    if (covered && !h.pierceShield && !h.grab) {
      const s = h.shield || {};
      const perfect = tgt.shieldT < B.shield.perfect && tgt.perfectOk;
      if (perfect) { tgt.perfectOk = false; res.perfect = true; sim.addMeter(m, tgt, M.perfectShield, 'perfect'); }
      else {
        tgt.sh -= s.damage || 0;
        if (s.push) { tgt.vx = dir.x * s.push; tgt.vz = dir.z * s.push; }
      }
      tgt.shRegenWait = B.shield.regenDelay;
      freeze(perfect ? B.hitstop.perfect : B.hitstop.shield);
      if (perfect && att && h.melee && Math.hypot(att.x - tgt.x, att.z - tgt.z) < B.shield.counterRange) sim.punish(m, att, tdef.shield.counterStun);
      if (tgt.sh <= 0) { sim.breakShield(m, tgt, s.breakStun != null ? s.breakStun : tdef.shield.breakStun); res.broke = true; }
      res.shielded = true;
      sim.emit(m, { type: 'shield_hit', attacker: att ? att.id : null, target: tgt.id, perfect: res.perfect, broke: res.broke, strength, x: pos.x, y: pos.y, z: pos.z, dx: dir.x, dz: dir.z });
    } else {
      if (h.pierceShield) {
        if (tgt.state === 'shield') sim.enter(m, tgt, 'neutral', null, true);
        if (h.shieldCap != null) tgt.sh = Math.min(tgt.sh, h.shieldCap);
      }
      const dmgDealt = h.damage * P;
      tgt.dmg += dmgDealt; charge(dmgDealt);
      tgt.stats.taken += dmgDealt;
      if (att) { att.stats.dealt += dmgDealt; tgt.lastHit = { by: att.id, t: m.frame }; }

      const ultHit = !!att && att.ultActive && !h.mn && sim.defOf(att).ultimate.knockbackBoost !== false, kb = ultHit ? Math.max(m.cfg.knockbackBase, m.cfg.ultKnockbackBase) : m.cfg.knockbackBase, kg = ultHit ? Math.max(m.cfg.knockbackGrowth, m.cfg.ultKnockbackGrowth) : m.cfg.knockbackGrowth;
      const k = P * (kb * h.knockback.base + kg * tgt.dmg * h.knockback.scale) / (tdef.stats.weight * Math.max(.3, 1 + tdef.stats.knockbackResistance + tgt.mod.res));
      if (att && k > (att.stats.maxKb || 0)) att.stats.maxKb = k;                                  // Knockback King (results)
      res.k = k;
      sim.releaseGrab(m, tgt);
      /* `chip` hits (rapid-fire bullets) never cancel a launch that is already under way: they only add to it */
      const chipOn = !!h.chip && tgt.state === 'hitstun', wasGround = tgt.ground;
      let kh = k, vy = h.lift.base + tgt.dmg * h.lift.scale, spike = false;
      if (h.angle != null && !chipOn) {                                       // explicit launch angle (directional heavies, spikes): k is split into horizontal + vertical
        const an = h.angle * Math.PI / 180; kh = k * Math.cos(an); vy = k * Math.sin(an) * B.knockback.angleLift + (an > 0 ? h.lift.base * .3 : 0);
        if (an < 0) { spike = true; if (wasGround) { vy = -vy * B.knockback.spikeBounce; sim.emit(m, { type: 'spike_bounce', id: tgt.id, x: tgt.x, y: tgt.y, z: tgt.z }); } }
      }
      if (chipOn) { tgt.kx += dir.x * k; tgt.kz += dir.z * k; tgt.vy = Math.max(tgt.vy, vy); }
      else { tgt.kx = dir.x * kh; tgt.kz = dir.z * kh; tgt.vx = tgt.vz = 0; tgt.vy = vy; }
      tgt.ground = false; tgt.coyote = 0;

      /* hitstun with anti stun-lock chain decay */
      const HS = B.hitstun;
      tgt.chain = (tgt.state === 'hitstun' || tgt.chainT > 0) ? tgt.chain + 1 : 1;
      let stun = 0;
      if (tgt.chain <= HS.maxChain) {
        const factor = Math.max(HS.minFactor, 1 - HS.chainDecay * (tgt.chain - 1));
        stun = Math.min(h.stunCap || HS.max, Math.round((h.stun + k * HS.perKb) * factor));
      }
      if (stun > 0 && chipOn) { tgt.stun = Math.max(tgt.stun, stun); tgt.stunMax = Math.max(tgt.stunMax, tgt.stun); }
      else if (stun > 0) {
        if (tgt.state === 'charge') sim.emit(m, { type: 'charge_cancel', id: tgt.id });       // a successful hit interrupts a charge
        sim.enter(m, tgt, 'hitstun', null, true);
        tgt.stun = stun; tgt.stunMax = stun; tgt.punished = false; tgt.chargeT = 0;
        tgt.kbInit = k; tgt.diX = tgt.diZ = 0; tgt.launched = k >= B.knockback.launchSpeed;
        tgt.stateT = 0;
      }
      { let hs = h.hitstop != null ? h.hitstop : (B.hitstop[strength] || 0);
        if (att && att.ultActive && !h.chip && dmgDealt >= B.hitstop.ultMajorDmg) { hs = Math.max(hs, B.hitstop.ultMajor); sim.emit(m, { type: 'ult_impact', attacker: att.id, target: tgt.id, x: pos.x, y: pos.y, z: pos.z, dx: dir.x, dz: dir.z, k }); }   // a MAJOR ultimate impact: hitstop + a big flash/shockwave
        freeze(hs); }
      /* finishing blow: predicted ring-out, or a full charge with a huge launch. Sparing (cooldown), and only attacker + victim freeze. */
      let critical = false;
      const full = (h.charge || 0) >= .99;
      if (!chipOn && stun > 0 && (tgt.launched || full) && m.frame - (m.critAt == null ? -1e9 : m.critAt) >= B.critical.cooldown && ((sim.predictKO(m, tgt) && (k >= B.critical.predictMinK || full)) || (full && k >= B.critical.minK))) {
        critical = true; m.critAt = m.frame; tgt.critT = 90; tgt.hitstop = Math.max(tgt.hitstop, B.hitstop.critical); if (att) att.hitstop = Math.max(att.hitstop, Math.round(B.hitstop.critical * .6));   // the victim hangs longest; the attacker gets control back first
        sim.emit(m, { type: 'critical', attacker: att ? att.id : null, target: tgt.id, k, x: pos.x, y: pos.y, z: pos.z, dx: dir.x, dz: dir.z });
      }
      sim.emit(m, { type: 'hit', attacker: att ? att.id : null, target: tgt.id, damage: dmgDealt, strength, fx: h.fx || null, k, launched: tgt.launched, x: pos.x, y: pos.y, z: pos.z, dx: dir.x, dz: dir.z, shielded: false,
        spot: h.spot || null, charge: h.charge || 0, spike, critical, multi: h.multiIdx || 0, heavyDir: h.heavyDir || null });
      if (att && adef && adef.passive) { const pi = LR.abilities.get(adef.passive.ability); if (pi.onDealt) pi.onDealt(m, att, tgt, h, strength, dmgDealt); }   // passives that react to landing a hit (Orange's chuckle / combo buzz)
    }
    if (h.shake && (!res.shielded || h.shake.onShield)) {
      sim.emit(m, { type: 'shake', amount: h.shake.amount, scope: h.shake.scope || 'global', ids: [att ? att.id : -1, tgt.id] });
    }
    return res;
  };

  /* Would this launched fighter leave the arena? Rough ballistic look-ahead (ignores DI and platforms): pure + deterministic. */
  sim.predictKO = function (m, f) {
    const A = m.arena, K = B.knockback, g = LR.physics.gravity * (sim.defOf(f).stats.gravityScale || 1);
    let x = f.x, y = f.y, z = f.z, kx = f.kx, kz = f.kz, vy = f.vy;
    const stun = f.stun || 0;
    for (let i = 0; i < B.critical.predictFrames; i++) {
      vy = Math.max(vy - g, LR.physics.terminalFall); x += kx; z += kz; y += vy;
      const d = i < stun ? K.hitstunDecay : K.airDecay; kx *= d; kz *= d;
      if (sim.blasted(A, { x, y, z })) return true;
      if (y <= 0 && vy <= 0 && sim.rimDist(A, x, z) > 0) return false;           // lands on the island
    }
    return false;
  };

  /* Build a hit description from an ability config block (projectiles + swarms share this shape). */
  sim.makeHit = function (c, extra) {
    return Object.assign({
      damage: c.damage, knockback: c.knockback, lift: c.lift, stun: c.stun,
      meterGain: c.meterGain || 0, shield: c.shield, shake: c.shake, melee: false, strength: c.strength || 'projectile'
    }, extra || {});
  };
})();
