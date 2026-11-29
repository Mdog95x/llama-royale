/* ==== characters/fall_llama/abilities.js — Fall Llama's abilities (PURE) ====
   Plain data manipulation only: no meshes, no DOM, no Math.random (seeded m.rng).
     supreme_cabin_authority  passive: the AUTHORITY METER, camera scanning + marks, sign-zone effects, notices, fidgets, voice, the rivalry hooks
     on_camera (Q)            a destructible, temporary surveillance camera (decoy kind 'camera'): scans a marked area, MARKS foes, feeds Authority (capped)
     cabin_regulations (G)    a destructible rule sign (decoy kind 'sign'): a zone with ONE predictable effect (slow / small damage / knockback vulnerability / marking); fixed rule order
     mandatory_meeting (V)    cabin committee members march to a WARNED spot: contact damage + push; Authority on hits
     executive_escort (E)     two guards carry him (recovery, once per airtime, pushes foes aside)
     actually_wrong           tap-shield counter window (a red X); "Nope. Still right." when it fails
     --- the `reich` form (character.js forms.reich) ---
     reich_command / reich_shout / total_surveillance / cabin_lockdown / personal_detail
     fourth_llama_reich (F)   cutscene -> reich form under FULL control (3 phases of WARNED marching lanes, cameras, signs, a parade float) -> The Final Decree (a WARNED stamp) -> cleanup
   Followers are entities with a hit volume, a seeded plan, a per-victim limiter (`mn`) and a fixed lifetime; they can never trap or permanently immobilise anyone and the owner is never hit.
   Everything is removed when the ultimate ends or its owner is KO'd. No real-world insignia, salutes or slogans anywhere. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, U = LR.util;
  const defOf = f => sim.defOf(f);
  const base = f => LR.characters.get(f.character);
  const clamp = U.clamp;
  const ri = (m, a, b) => a + Math.floor(m.rng() * (b - a + 1));
  const floorTop = (m, x, z) => { const v = sim.floorBelow(m, { x, y: 7, z }); return v === -Infinity ? 0 : v; };
  const phaseOf = (ph, t) => { let i = 0; for (let k = 0; k < ph.length; k++) if (t >= ph[k]) i = k; return i; };
  const levelOf = (P, v) => { let l = 0; for (let i = 0; i < P.levels.length; i++) if (v >= P.levels[i].at) l = i; return l; };
  const ult = f => base(f).ultimate;
  const evAt = (m, f, type, extra) => sim.emit(m, Object.assign({ type, id: f.id, x: f.x, y: f.y, z: f.z }, extra || {}));
  const dirOf = (f, n) => (n && n.aim && (n.aim.x || n.aim.z)) ? (() => { const l = Math.hypot(n.aim.x, n.aim.z); return { x: n.aim.x / l, z: n.aim.z / l }; })() : { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) };
  const foesOf = (m, f) => sim.foesOf(m, f);
  const ultEnts = (m, f) => m.entities.filter(e => e.ultOf === f.id);
  const reich = f => !!(f.p && f.p.reich);
  const empowered = f => !reich(f) && !f.p.ultOn && (f.p.auth || 0) >= base(f).passive.auth.empowerAt;
  const clampRim = (m, x, z, margin) => { const lim = m.arena.radius - margin, r = Math.hypot(x, z); return r > lim ? { x: x * lim / r, z: z * lim / r } : { x, z }; };
  const CMD_FX = { fall_member: 1, fall_march: 1, fall_citation: 1, fall_shout: 1 };

  /* ---------------- voice ---------------- */
  function say(m, f, group, force) {
    const V = base(f).passive.voice, p = f.p;
    if (!force && p.lineCd > 0) return false;
    const ids = V.groups[group]; if (!ids || !ids.length) return false;
    let id = ids[ri(m, 0, ids.length - 1)];
    if (id === p.lastLine) { if (ids.length > 1) id = ids[(ids.indexOf(id) + 1) % ids.length]; else if (!force) return false; }
    p.lastLine = id; p.lineCd = ri(m, V.cd[0], V.cd[1]);
    sim.emit(m, { type: 'fall_line', id: f.id, line: id, text: V.lines[id], group, loud: group === 'rage' || group === 'rageFirst' || group === 'decree', x: f.x, y: f.y, z: f.z });
    return true;
  }
  const sayId = (m, f, id, group) => sim.emit(m, { type: 'fall_line', id: f.id, line: id, text: base(f).passive.voice.lines[id], group: group || 'rage', loud: true, x: f.x, y: f.y, z: f.z });

  /* ---------------- the Authority meter ---------------- */
  function addAuth(m, f, amount) { const O = base(f).passive.auth, p = f.p, b = p.auth || 0; p.auth = clamp(b + amount, 0, O.max); if (amount > 0) p.quiet = 0; return p.auth - b; }
  function gain(m, f, src, amount) {
    const O = base(f).passive.auth, p = f.p; if (p.auth == null || p.ultOn || p.reich) return 0;
    if (p.gcd[src] > 0) return 0;
    if (src === 'detect' && p.auth >= O.detectCap) return 0;                                                  // cameras alone can never max Authority: it must be earned by fighting
    p.gcd[src] = O.gap[src] || 0; const g = addAuth(m, f, amount != null ? amount : O.gain[src]); p.combatT = O.combatFrames;
    if (g > 0) sim.emit(m, { type: 'auth_gain', id: f.id, src, amount: g, auth: p.auth, x: f.x, y: f.y + 1.2, z: f.z });
    return g;
  }
  function spend(m, f, amount) { const b = f.p.auth; f.p.auth = Math.max(0, b - amount); evAt(m, f, 'auth_spend', { amount: b - f.p.auth, auth: f.p.auth }); }

  /* ---------------- marks, zones ---------------- */
  function markFoe(m, f, o, frames, bonus) { const p = f.p; if (!p.marks[o.id] || p.marks[o.id].t < 30) sim.emit(m, { type: 'mark_on', id: f.id, target: o.id, frames, x: o.x, y: o.y, z: o.z }); p.marks[o.id] = { t: frames, b: bonus }; }
  const decoysOf = (m, f, kind) => m.entities.filter(e => e.decoy && e.owner === f.id && e.decoy.kind === kind && e.life > 1 && !e.decoy.broken);
  function inside(e, o, r) { return Math.hypot(o.x - e.x, o.z - e.z) < r + (o.bodyR || 0) && Math.abs(o.y - e.y) < 3.2; }
  function inZones(m, f, o) { for (const k of ['camera', 'sign']) for (const e of decoysOf(m, f, k)) if (inside(e, o, e.zr || 0)) return e; return null; }
  function dot(m, f, o, amount) {                                                                             // small periodic damage: no stun, no knockback (an "armoured" tick)
    o.dmg += amount; o.stats.taken += amount; f.stats.dealt += amount; o.lastHit = { by: f.id, t: m.frame };
    sim.emit(m, { type: 'hit', attacker: f.id, target: o.id, damage: amount, strength: 'light', fx: 'fall_sign', k: 0, launched: false, armored: true, x: o.x, y: o.y + 1, z: o.z, dx: 0, dz: 1, shielded: false });
  }
  function removeOldest(m, f, kind, max, ultFlag) {
    const mine = decoysOf(m, f, kind).filter(e => !!e.decoy.ult === !!ultFlag); for (let i = 0; i <= mine.length - max; i++) { mine[i].life = 1; mine[i].decoy.broken = true; }
  }
  function placeDecoy(m, f, kind, x, z, o) {
    const y = floorTop(m, x, z), e = sim.spawnDecoy(m, f.id, x, y, z, { ability: o.ability, kind, life: o.life, yaw: o.yaw || 0, ult: !!o.ult });
    e.zr = o.radius; e.visual = Object.assign({ id: kind === 'camera' ? 'fall_camera' : 'fall_sign', yaw: o.yaw || 0, radius: o.radius, life: o.life }, o.visual || {}); e[kind] = { seen: {}, inside: {}, nextAt: {} };
    if (f.p.reich || f.p.ultOn) e.ultOf = f.id;
    return e;
  }

  /* the drunk-style form helpers */
  function enterForm(m, f) {
    f.form = 'reich'; f.bodyR = 0;
    const p = f.p; p.reich = true; p.guard = null; p.detail = null; p.counterCd = 0; p.detailCd = 0; p.escortLock = 0; p.cmdCd = 0; p.ultPct = 100; p.citations = [];
    for (const k of ['ranged', 'special', 'special2', 'splash']) f.cd[k] = 0;
    f.dodgeCd = 0; f.comboIdx = 0; f.comboWindow = 0;
    evAt(m, f, 'form_fit', { form: 'reich', radius: 0, height: 0, scale: 1, moved: false });
  }
  function leaveForm(m, f) { f.form = null; f.bodyR = 0; f.p.reich = false; f.p.guard = null; f.p.detail = null; f.p.citations = []; for (const k of ['ranged', 'special', 'special2', 'splash']) f.cd[k] = 0; }
  function cleanUlt(m, f, how) { for (const e of ultEnts(m, f)) { if (e.life > 1 && how) evAt(m, f, 'ult_obj_gone', { kind: e.march ? 'march' : e.decoy ? e.decoy.kind : 'obj', x: e.x, y: e.y, z: e.z, how }); e.life = 1; if (e.decoy) e.decoy.broken = true; } }

  /* ---------------- passive: Supreme Cabin Authority ---------------- */
  LR.abilities.register('supreme_cabin_authority', {
    slots: ['passive'], addAuth, say, levelOf, empowered,
    tick(m, f, c) {
      const p = f.p, O = c.auth, UL = ult(f);
      if (!p.init) {
        p.init = true; p.auth = p.auth != null ? p.auth : O.start; p.lvl = levelOf(c, p.auth); p.lineCd = 240; p.lastLine = ''; p.combatT = 0; p.quiet = 0; p.gcd = {}; p.marks = {}; p.noticeCd = 0; p.fidgetAt = ri(m, c.cosmetic.fidgetAfter[0], c.cosmetic.fidgetAfter[1]);
        p.ruleIdx = 0; p.counterCd = 0; p.guard = null; p.reich = false; p.ultOn = false; p.ultPct = 0; p.escortLock = 0; p.escortT = 0; p.detail = null; p.detailCd = 0; p.cmdCd = 0; p.citations = []; p.finDone = false; p.lockN = 0; p.camN = 0; p.signN = 0; p.irq = -1; p.shoutEmp = false; p.zoneBonus = 0; p.lockUntil = 0;
      }
      for (const k of ['lineCd', 'combatT', 'counterCd', 'noticeCd', 'escortLock', 'escortT', 'detailCd', 'cmdCd']) if (p[k] > 0) p[k]--;
      for (const k in p.gcd) if (p.gcd[k] > 0) p.gcd[k]--;
      for (const k in p.marks) { if (p.marks[k].t > 0) p.marks[k].t--; else delete p.marks[k]; }
      f.mod.speed = 0; f.mod.airAccel = 0; f.mod.res = 0; f.mod.dmg = 0; f.mod.atk = 0;
      if (p.guard && !(f.state === 'attack' && f.act && f.act.move.id === 'actually_wrong')) { if (!p.guard.done) { evAt(m, f, 'counter_fail', { text: 'Nope. Still right.' }); say(m, f, 'fail', true); } p.guard = null; }
      else if (p.guard) p.guard.t++;
      if (p.detail) { p.detail.t--; if (p.detail.t <= 0) { evAt(m, f, 'detail_off', { broke: false }); p.detail = null; } }
      const cams = decoysOf(m, f, 'camera'), signs = decoysOf(m, f, 'sign'); p.camN = cams.length; p.signN = signs.length;
      let L = c.levels[p.lvl];
      if (p.reich) { f.mod.dmg = UL.reich.atk; f.mod.res = UL.reich.res - 0; p.quiet = 0; p.lvl = c.levels.length - 1; L = c.levels[p.lvl]; }
      else {
        const [near, nd] = sim.nearest(m, f);
        if (near && nd < 9 && p.combatT > 0) p.quiet = 0; else p.quiet++;
        if (p.quiet > O.decay.after && p.auth > 0 && !p.ultOn) p.auth = Math.max(0, p.auth - O.decay.perSecond / 60);
        const lvl = levelOf(c, p.auth);
        if (lvl !== p.lvl) { sim.emit(m, { type: 'auth_level', id: f.id, level: lvl, name: c.levels[lvl].name, up: lvl > p.lvl, x: f.x, y: f.y, z: f.z }); p.lvl = lvl; }
        L = c.levels[lvl]; f.mod.dmg = L.atk; f.mod.res = L.res;
        if (L.cdr > 0 && !p.ultOn) { p.cdAcc = (p.cdAcc || 0) + L.cdr; if (p.cdAcc >= 1) { p.cdAcc -= 1; for (const k of ['ranged', 'special', 'special2', 'splash']) if (f.cd[k] > 0) f.cd[k]--; } }
      }
      /* ---- cameras scan, mark and feed Authority (never faster than the per-foe detect interval) ---- */
      for (const e of cams) {
        const r = e.zr;
        /* Surveillance Network (roster overhaul): a camera fires a small, slow, dodgeable energy shot at the nearest foe in its area every `shot.every` frames */
        const SH = base(f).ranged.camera.shot;
        if (SH && !e.decoy.ult && (e.camera.shotAt == null || m.frame - e.camera.shotAt >= SH.every)) {
          let tgt = null, td = 1e9; for (const o of foesOf(m, f)) { if (!inside(e, o, r) || o.inv > 0) continue; const dd = Math.hypot(o.x - e.x, o.z - e.z); if (dd < td) { td = dd; tgt = o; } }
          if (tgt) {
            e.camera.shotAt = m.frame; const dx = (tgt.x - e.x) / (td || 1), dz = (tgt.z - e.z) / (td || 1);
            sim.spawnEntity(m, { type: 'linear', owner: f.id, x: e.x + dx * .4, y: e.y + 1.6, z: e.z + dz * .4, vx: dx * SH.speed, vz: dz * SH.speed, vy: ((tgt.y + 1) - (e.y + 1.6)) / Math.max(4, td / SH.speed), yaw: Math.atan2(dx, dz), life: SH.life,
              shape: { type: 'cylinder', radius: .45, yMin: -.6, yMax: 1.6 }, bounds: { type: 'radial', margin: 4 }, despawnOnHit: true, visual: { id: 'orb', color: 0xff3a3a },
              hit: sim.makeHit(SH.hit, { fx: 'fall_citation', camShot: true }) });
            sim.emit(m, { type: 'camera_shot', id: f.id, target: tgt.id, x: e.x, y: e.y + 1.6, z: e.z });
          }
        }
        for (const o of foesOf(m, f)) {
          if (!inside(e, o, r)) { e.camera.inside[o.id] = false; continue; }
          if (!e.camera.inside[o.id]) { e.camera.inside[o.id] = true; evAt(m, f, 'rule_enter', { target: o.id, rule: 'camera', text: 'ON CAMERA: you are marked', x: o.x, y: o.y, z: o.z }); }
          const last = e.camera.seen[o.id]; if (last != null && m.frame - last < base(f).ranged.camera.detectEvery) continue;
          e.camera.seen[o.id] = m.frame; const C = e.camera.emp ? base(f).ranged.emp : base(f).ranged.camera;
          markFoe(m, f, o, C.markFrames, C.markBonus); sim.emit(m, { type: 'camera_detect', id: f.id, target: o.id, x: o.x, y: o.y, z: o.z, cx: e.x, cy: e.y, cz: e.z });
          gain(m, f, 'detect'); if (p.noticeCd <= 0 && !p.reich) { p.noticeCd = 420; sim.emit(m, { type: 'fall_notice', id: f.id, text: c.notices[ri(m, 0, c.notices.length - 1)], x: o.x, y: o.y + 2.4, z: o.z }); if (m.rng() < .35) say(m, f, 'camera'); }
        }
      }
      /* ---- sign zones: ONE predictable effect each; the entering foe is warned once; nothing disables movement, jumps or recovery ---- */
      for (const e of signs) {
        const S = e.sign, R = e.rule; if (!R) continue;
        for (const o of foesOf(m, f)) {
          if (!inside(e, o, e.zr)) { S.inside[o.id] = false; continue; }
          if (!S.inside[o.id] && !(S.nextAt['w' + o.id] > m.frame)) { S.inside[o.id] = true; S.nextAt['w' + o.id] = m.frame + (base(f).special.sign.enterWarn || 90); evAt(m, f, 'rule_enter', { target: o.id, rule: R.id, text: R.text + '  ' + R.desc, x: o.x, y: o.y, z: o.z }); }
          if (R.kind === 'slow') { if (sim.applyStatus(m, o, 'fall_rule', { slow: R.slow, frames: 14, immune: 20 })) gain(m, f, 'enforce'); }
          else if (R.kind === 'dot' && !(S.nextAt[o.id] > m.frame)) { S.nextAt[o.id] = m.frame + R.every; dot(m, f, o, R.dmg * (R.empMult || 1)); gain(m, f, 'enforce'); }
          else if (R.kind === 'mark' && !(S.nextAt[o.id] > m.frame)) { S.nextAt[o.id] = m.frame + R.every; markFoe(m, f, o, 300, .2); gain(m, f, 'enforce'); }
          else if (R.kind === 'push' && !(S.nextAt[o.id] > m.frame)) { S.nextAt[o.id] = m.frame + (UL.reich && R.every || 90); const dx = o.x - e.x, dz = o.z - e.z, d = Math.hypot(dx, dz) || 1; sim.resolveHit(m, f, o, sim.makeHit(R.push, { dir: { x: dx / d, z: dz / d }, melee: false, strength: 'light', fx: 'fall_sign', hitstop: 0 })); }
        }
      }
      /* ---- followers briefly empowered by the shout wear off ---- */
      for (const e of m.entities) if (e.empT > 0 && e.owner === f.id) { e.empT--; if (e.empT === 0 && e.hit0) { e.hit = e.hit0; e.hit0 = null; } }
      /* ---- citations (Total Surveillance follow-ups): WARNED, then a small area hit ---- */
      if (p.citations && p.citations.length) for (let i = p.citations.length - 1; i >= 0; i--) { const q = p.citations[i]; if (m.frame >= q.at) { p.citations.splice(i, 1); sim.areaHit(m, f, q.x, q.y + .5, q.z, defOf(f).ranged.strike, { x: 0, z: 1 }); evAt(m, f, 'citation_hit', { x: q.x, y: q.y, z: q.z }); } }
      /* ---- move bookkeeping: cosmetic cues ---- */
      const a = f.state === 'attack' && f.act, mv = a && a.move;
      if (mv && a.t === 1) {
        if (mv.id === 'im_right') { p.shoutEmp = empowered(f); if (p.shoutEmp) spend(m, f, 25); evAt(m, f, 'shout_pull', { frames: mv.windup, emp: p.shoutEmp }); if (m.rng() < .5) say(m, f, 'heavy', true); }
        else if (mv.id === 'point_punch' && m.rng() < .35) say(m, f, 'combo');
        else if (mv.id === 'on_camera') evAt(m, f, 'camera_pull', { frames: mv.windup });
        else if (mv.id === 'cabin_regulations') evAt(m, f, 'sign_pull', { frames: mv.windup, next: base(f).special.rules[p.ruleIdx % base(f).special.rules.length].text });
        else if (mv.id === 'mandatory_meeting') evAt(m, f, 'meeting_pull', { frames: mv.windup });
        else if (mv.id === 'executive_escort') evAt(m, f, 'escort_pull', { frames: mv.windup, air: !f.ground });
      }
      if (mv && mv.id === 'im_right' && a.t === mv.windup + 1) evAt(m, f, 'shout_wave', { dx: Math.sin(f.atkAng), dz: Math.cos(f.atkAng), range: mv.hit.range, emp: p.shoutEmp, lvl: p.lvl });
      if (!(mv && mv.id === 'im_right')) p.shoutEmp = false;
      if (!p.reich && f.state === 'neutral' && f.ground && f.idleT >= p.fidgetAt && f.tauntT <= 0 && !p.ultOn) { evAt(m, f, 'fall_fidget', { kind: c.fidgets[ri(m, 0, c.fidgets.length - 1)] }); say(m, f, 'idle'); p.fidgetAt = f.idleT + ri(m, c.cosmetic.fidgetAfter[0], c.cosmetic.fidgetAfter[1]); }
      if (p.ultOn || m.emitters.some(e => e.owner === f.id && e.ability === 'fourth_llama_reich')) sim.rivalry.tick(m, f); else sim.rivalry.tick(m, f);       // (also delivers delayed replies)
    },
    /* his own outgoing hits: marks, zone bonus, vulnerability, the empowered shout */
    beforeHit(m, f, tgt, h) {
      const p = f.p; if (p.auth == null || tgt === f) return h;
      let dmg = h.damage, kb = h.knockback, out = h, changed = false;
      const mk = h.camShot ? null : p.marks[tgt.id]; if (mk && mk.t > 0) { dmg *= 1 + mk.b; delete p.marks[tgt.id]; changed = true; evAt(m, f, 'mark_hit', { target: tgt.id, x: tgt.x, y: tgt.y + 2, z: tgt.z }); }
      const z = inZones(m, f, tgt); if (z && !p.reich) { dmg *= 1 + base(f).passive.auth.zoneBonus; changed = true; p.zoneBonus = tgt.id; } else p.zoneBonus = 0;
      for (const e of decoysOf(m, f, 'sign')) if (e.rule && e.rule.kind === 'vuln' && inside(e, tgt, e.zr)) { kb = { base: kb.base * e.rule.mult, scale: kb.scale * e.rule.mult }; changed = true; break; }
      if (h.fx === 'fall_shout' && p.shoutEmp) { dmg *= 1.2; kb = { base: kb.base * 1.15, scale: kb.scale * 1.15 }; changed = true; }
      if (tgt.state === 'attack' && tgt.act && tgt.act.move && tgt.act.t <= (tgt.act.move.windup || 0)) p.irq = tgt.id;                            // an interrupted windup
      return changed ? Object.assign({}, out, { damage: dmg, knockback: kb }) : out;
    },
    beforeTaken(m, f, att, h) {
      const p = f.p; if (!p || p.auth == null || h.grab) return;
      p.combatT = base(f).passive.auth.combatFrames; p.quiet = 0;
      const g = p.guard;
      if (g && f.state === 'attack' && f.act && f.act.move.id === 'actually_wrong') {
        const C = defOf(f).shield.tapMove;
        if (g.t <= C.perfect) { g.done = true; wrongCounter(m, f, att, C); return false; }
        return;
      }
      for (const e of decoysOf(m, f, 'sign')) if (e.rule && e.rule.guard && inside(e, f, e.zr)) {                                                     // Cabin Security: a sturdier Fall inside his NO TRESPASSING zone
        const k = 1 - e.rule.guard; h = Object.assign({}, h, { damage: h.damage * k, knockback: h.knockback && { base: h.knockback.base * k, scale: h.knockback.scale * k } });
        if (!(p.secAt > m.frame)) { p.secAt = m.frame + 30; evAt(m, f, 'cabin_security', { x: f.x, y: f.y + 1.2, z: f.z }); } break;
      }
      if (p.detail && p.detail.hp > 0 && h.damage > 0) {                                                                                           // Personal Security Detail
        const C = defOf(f).shield.tapMove, soak = h.damage * C.absorb; p.detail.hp -= soak; evAt(m, f, 'detail_hit', { hp: Math.max(0, p.detail.hp), max: C.hp });
        if (p.detail.hp <= 0) { p.detail = null; evAt(m, f, 'detail_off', { broke: true }); }
        return Object.assign({}, h, { damage: h.damage - soak });
      }
      if (!p.reich && m.rng() < .06) say(m, f, 'hurt');
      return h;
    },
    onDealt(m, f, tgt, h) {
      const O = base(f).passive.auth, p = f.p; if (p.auth == null) return;
      p.combatT = O.combatFrames; if (p.ultOn) { return; }
      if (!h.fx || h.fx.indexOf('fall_') !== 0) return;
      gain(m, f, 'hit'); if (CMD_FX[h.fx]) gain(m, f, 'cmd');
      if (p.zoneBonus === tgt.id) gain(m, f, 'zone');
      if (p.irq === tgt.id) { p.irq = -1; gain(m, f, 'interrupt'); }
    },
    onEvent(m, f, ev) {
      const p = f.p; if (p.auth == null) return;
      sim.rivalry.onEvent(m, f, ev);                                                                                                               // Blue / Clear / Ice reactions (cosmetic)
      if (ev.type === 'ko' && ev.by === f.id && ev.id !== f.id) say(m, f, 'ko', true);
      else if (ev.type === 'form_end' && ev.id === f.id) { p.reich = false; p.guard = null; p.ultOn = false; p.detail = null; cleanUlt(m, f); sim.emit(m, { type: 'ult_music', on: false, owner: f.id, ko: true }); }
    }
  });

  /* ---------------- shield taps ---------------- */
  function wrongCounter(m, f, att, C) {
    const p = f.p; p.guard = null; f.inv = Math.max(f.inv, 6); p.counterCd = Math.max(p.counterCd, C.counterLock);
    sim.enter(m, f, 'neutral', null, true); f.comboIdx = 0; f.comboWindow = 0;
    if (att && att !== f) { f.ang = Math.atan2(att.x - f.x, att.z - f.z); f.faceWant = f.ang; f.atkAng = f.ang; }
    evAt(m, f, 'counter_done', { attacker: att ? att.id : null, radius: C.counter.radius });
    if (att && att !== f) evAt(m, f, 'red_x', { target: att.id, x: att.x, y: att.y + 2.4, z: att.z });
    sim.areaHit(m, f, f.x, f.y + 1, f.z, C.counter, { x: Math.sin(f.ang), z: Math.cos(f.ang) });
    gain(m, f, 'counter', C.auth.counter); say(m, f, 'counter', true);
  }
  LR.abilities.register('actually_wrong', {
    slots: [],
    onTap(m, f, C, n) {
      const p = f.p; if (p.counterCd == null || p.counterCd > 0 || f.state !== 'neutral' || !f.ground) return;
      p.counterCd = C.cooldown; p.guard = { t: 0, done: false };
      const mv = { id: 'actually_wrong', animation: 'fguard', windup: C.window, active: 0, recovery: C.fizzleRecovery, armorRank: 3, armorDmg: C.armorDmg, hit: null };
      sim.beginMove(m, f, n, 'guard', mv, { assist: 0 }); evAt(m, f, 'counter_start', { frames: C.window, perfect: C.perfect });
    }
  });
  LR.abilities.register('personal_detail', {
    slots: [],
    onTap(m, f, C, n) {
      const p = f.p; if (p.detailCd > 0 || f.state !== 'neutral' || p.detail) return;
      p.detailCd = C.cooldown; p.detail = { hp: C.hp, t: C.frames };
      sim.beginMove(m, f, n, 'detail', { id: 'personal_detail', animation: 'fdetail', windup: C.windup, active: 0, recovery: C.recovery, hit: null }, { assist: 0 });
      evAt(m, f, 'detail_on', { frames: C.frames, hp: C.hp });
    }
  });

  /* ---------------- Q: You're On Camera ---------------- */
  LR.abilities.register('on_camera', {
    slots: ['ranged'],
    canStart(m, f) { return f.state === 'neutral'; },
    start(m, f, c, n) {
      const p = f.p; p.camAim = dirOf(f, n); p.camEmp = empowered(f); if (p.camEmp) spend(m, f, c.emp.spend);
      const mv = { id: 'on_camera', animation: c.animation, windup: c.windup, active: 0, recovery: c.endLag, moveMult: c.moveMult, hit: null, fire: { ability: 'on_camera', at: [c.windup] } };
      sim.beginMove(m, f, n, 'camera', mv, { assist: 0 }); f.atkAng = Math.atan2(p.camAim.x, p.camAim.z); f.faceWant = f.atkAng;
    },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).ranged, p = f.p, d = p.camAim || dirOf(f, n), K = c.camera, L = base(f).passive.levels[p.lvl || 0], emp = p.camEmp;
      const q = clampRim(m, f.x + d.x * K.place, f.z + d.z * K.place, 1.6), r = (emp ? c.emp.radius : K.radius) * (1 + L.cam);
      removeOldest(m, f, 'camera', K.max, false);
      const e = placeDecoy(m, f, 'camera', q.x, q.z, { ability: 'on_camera', life: K.life, radius: r, yaw: Math.atan2(d.x, d.z), visual: { emp } }); e.camera.emp = emp;
      evAt(m, f, 'camera_deploy', { cx: e.x, cy: e.y, cz: e.z, radius: r, emp });                                                                 // the scan area is shown
      say(m, f, 'camera');
    },
    decoyBroken(m, e, att, how) {                                                                                                                 // he is vulnerable when his cameras are destroyed
      const f = m.fighters[e.owner]; if (!f || !f.p || e.decoy.ult) return; const K = defOf(f).ranged || base(f).ranged;
      if (f.p.auth != null && !f.p.ultOn) f.p.auth = Math.max(0, f.p.auth - base(f).ranged.camera.penalty.auth); f.cd.ranged = Math.max(f.cd.ranged, base(f).ranged.camera.penalty.cooldown);
      sim.emit(m, { type: 'camera_broken', id: f.id, by: att ? att.id : -1, x: e.x, y: e.y, z: e.z });
    }
  });

  /* ---------------- G: Cabin Regulations ---------------- */
  LR.abilities.register('cabin_regulations', {
    slots: ['special'],
    canStart(m, f) { return f.state === 'neutral'; },
    start(m, f, c, n) {
      const p = f.p; p.signAim = dirOf(f, n); p.signEmp = empowered(f); if (p.signEmp) spend(m, f, c.emp.spend);
      const mv = { id: 'cabin_regulations', animation: c.animation, windup: c.windup, active: 0, recovery: c.endLag, hit: null, fire: { ability: 'cabin_regulations', at: [c.fireAt] } };
      sim.beginMove(m, f, n, 'sign', mv, { assist: 0 }); f.atkAng = Math.atan2(p.signAim.x, p.signAim.z); f.faceWant = f.atkAng;
    },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).special, p = f.p, d = p.signAim || dirOf(f, n), K = c.sign, emp = p.signEmp, L = base(f).passive.levels[p.lvl || 0];
      const R0 = c.rules[p.ruleIdx % c.rules.length]; p.ruleIdx++;
      const R = Object.assign({}, R0); if (emp) { if (R.kind === 'slow') R.slow = Math.max(.7, R.slow - c.emp.effectBonus * .4); if (R.kind === 'dot') R.empMult = 1 + c.emp.effectBonus; if (R.kind === 'vuln') R.mult += c.emp.effectBonus * .4; }
      const q = clampRim(m, f.x + d.x * K.place, f.z + d.z * K.place, 2.0), r = (K.radius + (emp ? c.emp.radiusBonus : 0)) * (1 + L.cmd * .6);
      removeOldest(m, f, 'sign', K.max, false);
      const e = placeDecoy(m, f, 'sign', q.x, q.z, { ability: 'cabin_regulations', life: K.life, radius: r, yaw: Math.atan2(d.x, d.z), visual: { text: R.text, rule: R.id, emp } }); e.rule = R;
      evAt(m, f, 'sign_deploy', { sx: e.x, sy: e.y, sz: e.z, radius: r, text: R.text, desc: R.desc, next: c.rules[p.ruleIdx % c.rules.length].text });
      say(m, f, 'sign');
    },
    decoyBroken(m, e, att, how) { const f = m.fighters[e.owner]; if (!f || !f.p || e.decoy.ult) return; if (f.p.auth != null && !f.p.ultOn) f.p.auth = Math.max(0, f.p.auth - 3); sim.emit(m, { type: 'sign_broken', id: f.id, by: att ? att.id : -1, x: e.x, y: e.y, z: e.z }); }
  });

  /* ---------------- marching groups (committee members, loyalists, the float) ---------------- */
  function spawnMarch(m, f, o) {
    const y = floorTop(m, o.x, o.z), hit = sim.makeHit(o.hit, { fx: o.hit.fx, melee: false });
    const e = sim.spawnEntity(m, { type: 'linear', owner: f.id, x: o.x, y, z: o.z, vx: o.dx * o.speed, vz: o.dz * o.speed, yaw: Math.atan2(o.dx, o.dz), life: o.life, shape: { type: 'cylinder', radius: o.half, yMin: -.6, yMax: 2.6 },
      bounds: { type: 'none' }, despawnOnHit: false, hit, mn: o.mn, march: { n: o.n, kind: o.kind }, visual: { id: 'fall_march', n: o.n, kind: o.kind, yaw: Math.atan2(o.dx, o.dz), half: o.half, life: o.life } });
    if (f.p.reich || f.p.ultOn) e.ultOf = f.id; return e;
  }
  const marchGroups = (m, f) => m.entities.filter(e => e.march && e.owner === f.id && e.life > 1);

  LR.abilities.register('mandatory_meeting', {
    slots: ['special2'],
    canStart(m, f) { return f.state === 'neutral' && f.ground && !marchGroups(m, f).some(e => e.march.kind === 'committee'); },
    start(m, f, c, n) {
      const p = f.p, d = dirOf(f, n), [foe, fd] = sim.nearest(m, f); p.meetEmp = empowered(f); if (p.meetEmp) spend(m, f, c.emp.spend);
      let dist = (c.dist.min + c.dist.max) / 2, dx = d.x, dz = d.z; if (foe && fd > .1 && fd < 14) { dx = (foe.x - f.x) / fd; dz = (foe.z - f.z) / fd; dist = clamp(fd, c.dist.min, c.dist.max); }
      const t = clampRim(m, f.x + dx * dist, f.z + dz * dist, 1.6); p.meet = { x: t.x, z: t.z, dx, dz };
      const mv = { id: 'mandatory_meeting', animation: c.animation, windup: c.windup, active: 0, recovery: c.endLag, hit: null, fire: { ability: 'mandatory_meeting', at: [c.fireAt] } };
      sim.beginMove(m, f, n, 'meeting', mv, { assist: 0 }); f.atkAng = Math.atan2(dx, dz); f.faceWant = f.atkAng;
      evAt(m, f, 'meeting_target', { x: t.x, y: floorTop(m, t.x, t.z), z: t.z, radius: 2.4, frames: c.warn + c.windup + Math.ceil(dist / c.speed) });
    },
    fire(m, f) {
      const c = defOf(f).special2, p = f.p, M = p.meet; if (!M) return; const L = base(f).passive.levels[p.lvl || 0];
      const n = p.meetEmp ? c.members.empowered : L.cmd > 0 ? c.members.leader : c.members.base, side = { x: M.dz, z: -M.dx }, mul = p.meetEmp ? 1 + c.emp.damage : 1;
      const hitCfg = Object.assign({}, c.member, { damage: c.member.damage * mul * (1 + L.cmd * .5) });
      for (let k = 0; k < n; k++) {
        const off = (k - (n - 1) / 2) * c.members.spacing, sx = f.x + M.dx * 1.4 + side.x * off, sz = f.z + M.dz * 1.4 + side.z * off, tx = M.x + side.x * off * .6, tz = M.z + side.z * off * .6;
        const dx = tx - sx, dz = tz - sz, d = Math.hypot(dx, dz) || 1, T = Math.max(8, Math.ceil(d / c.speed));
        spawnMarch(m, f, { x: sx, z: sz, dx: dx / d, dz: dz / d, speed: d / T, life: T + c.hold, half: c.member.radius, n: 1, kind: 'committee', hit: hitCfg, mn: c.mn });
      }
      evAt(m, f, 'meeting_start', { n, tx: M.x, tz: M.z }); say(m, f, 'meeting');
    }
  });

  /* ---------------- E: Executive Escort ---------------- */
  function launchDir(m, f, n) {
    const R = m.arena.radius, air = !f.ground, r = Math.hypot(f.x, f.z);
    let d, up = n && n.aim && n.aim.y != null ? clamp(n.aim.y, 0, 1) : 0;
    if (n && Math.hypot(n.mx, n.mz) > .2) { d = { x: n.mx, z: n.mz }; if (air && (r > R * .9 || f.y < -2)) up = Math.max(up, .5); }
    else if (air && (r > R * .75 || f.y < -1)) { d = { x: -f.x / (r || 1), z: -f.z / (r || 1) }; up = Math.max(up, .6); }
    else d = { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) };
    const L = Math.hypot(d.x, d.z) || 1; return { x: d.x / L, z: d.z / L, up };
  }
  LR.abilities.register('executive_escort', {
    slots: ['splash'],
    canStart(m, f) { return f.state === 'neutral' && !(f.p.escortLock > 0) && (f.ground || !f.airAbil); },
    start(m, f, c, n) {
      if (!f.ground) f.airAbil = true;
      const d = launchDir(m, f, n); f.p.esc = d; f.p.escHit = {}; f.p.escortLock = c.lock + c.windup + c.frames;
      const at = []; for (let k = 0; k < c.frames; k++) at.push(c.windup + k);
      const mv = { id: 'executive_escort', animation: c.animation, windup: c.windup, active: 0, recovery: Math.max(c.lock, c.frames), landingLag: c.landingLag, hit: null, fire: { ability: 'executive_escort', at } };
      sim.beginMove(m, f, n, 'escort', mv, { assist: 0 }); f.atkAng = Math.atan2(d.x, d.z); f.faceWant = f.atkAng;
    },
    fire(m, f, a, mv, i) {
      const c = defOf(f).splash, p = f.p, d = p.esc || { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng), up: 0 };
      if (i === 0) { f.inv = Math.max(f.inv, c.inv); f.vy = c.up * (.8 + .5 * d.up); f.ground = false; p.escortT = c.frames + 6; evAt(m, f, 'escort_launch', { dx: d.x, dz: d.z, frames: c.frames }); if (m.rng() < .5) say(m, f, 'idle'); }
      f.vx = d.x * c.speed; f.vz = d.z * c.speed;
      for (const o of foesOf(m, f)) {
        if (p.escHit[o.id] || o.inv > 0) continue;
        if (Math.hypot(o.x - f.x, o.z - f.z) > c.push.radius || Math.abs(o.y - f.y) > c.push.vertical) continue;
        p.escHit[o.id] = 1; sim.resolveHit(m, f, o, sim.makeHit(c.push, { dir: { x: d.x, z: d.z }, melee: true, strength: 'medium', fx: c.push.fx, hitstop: 0 }));
      }
      if (i === c.frames - 1) { f.vx *= .3; f.vz *= .3; }
    }
  });

  /* ---------------- the reich form's moves ---------------- */
  function laneGeo(m, lane, off, dir) {
    const R = m.arena.radius - 1.2, a = -dir * R, b = dir * R;
    return lane === 'x' ? { x0: a, z0: off, dx: dir, dz: 0, len: 2 * R } : { x0: off, z0: a, dx: 0, dz: dir, len: 2 * R };
  }
  function spawnLane(m, f, w, M) {
    const g = laneGeo(m, w.lane, w.off, w.dir), T = Math.ceil(g.len / M.speed);
    spawnMarch(m, f, { x: g.x0, z: g.z0, dx: g.dx, dz: g.dz, speed: M.speed, life: T, half: M.radiusBody, n: w.n, kind: 'group', hit: M.hit, mn: M.mn });
    evAt(m, f, 'march_spawn', { x: g.x0, y: floorTop(m, g.x0, g.z0), z: g.z0, dx: g.dx, dz: g.dz, n: w.n });
  }
  const warnLane = (m, f, w, half, frames) => { const g = laneGeo(m, w.lane, w.off, w.dir); evAt(m, f, 'march_warn', { x: g.x0, y: floorTop(m, g.x0, g.z0), z: g.z0, dx: g.dx, dz: g.dz, len: g.len, half, frames }); };

  LR.abilities.register('reich_command', {
    slots: [],
    fire(m, f, a, mv, i, n) {
      const p = f.p, C = ult(f).reich.command, M = ult(f).reich.march; if (p.cmdCd > 0) return;
      const groups = marchGroups(m, f); if (groups.length >= ult(f).reich.caps.groups) return;
      const d = { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) }; p.cmdCd = C.cooldown;
      const sx = f.x + d.x * 1.6, sz = f.z + d.z * 1.6, len = C.speed * C.life;
      evAt(m, f, 'command_path', { x: sx, y: floorTop(m, sx, sz), z: sz, dx: d.x, dz: d.z, len, half: C.half, frames: C.warn });                     // the order is shown as a path
      spawnMarch(m, f, { x: sx, z: sz, dx: d.x, dz: d.z, speed: C.speed, life: C.life, half: C.half, n: C.n, kind: 'command', hit: M.hit, mn: M.mn });
      if (m.rng() < .5) say(m, f, 'rage', true);
    }
  });
  LR.abilities.register('reich_shout', {
    slots: [],
    fire(m, f, a, mv, i, n) {
      const R = ult(f).reich.shout, d = { x: Math.sin(f.atkAng), z: Math.cos(f.atkAng) };
      evAt(m, f, 'shout_wave', { dx: d.x, dz: d.z, range: mv.hit.range, emp: true, big: true });
      let k = 0; for (const e of marchGroups(m, f)) if (Math.hypot(e.x - f.x, e.z - f.z) < R.empowerRadius && !(e.empT > 0)) { e.hit0 = e.hit; e.hit = Object.assign({}, e.hit, { damage: e.hit.damage * R.mult }); e.empT = R.frames; k++; evAt(m, f, 'follower_empower', { x: e.x, y: e.y, z: e.z }); }
      sayId(m, f, 'u7', 'rage');
    }
  });
  LR.abilities.register('total_surveillance', {
    slots: ['ranged'],
    canStart(m, f) { return f.state === 'neutral'; },
    start(m, f, c, n) { f.p.camAim = dirOf(f, n); const mv = { id: 'total_surveillance', animation: c.animation, windup: c.windup, active: 0, recovery: c.endLag, moveMult: c.moveMult, hit: null, fire: { ability: 'total_surveillance', at: [c.windup] } }; sim.beginMove(m, f, n, 'surveil', mv, { assist: 0 }); f.atkAng = Math.atan2(f.p.camAim.x, f.p.camAim.z); f.faceWant = f.atkAng; },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).ranged, p = f.p, d = p.camAim || dirOf(f, n), caps = ult(f).reich.caps, side = { x: d.z, z: -d.x };
      removeOldest(m, f, 'camera', Math.max(1, caps.cams - c.cams + 1), true);
      for (let k = 0; k < c.cams; k++) { const o = (k ? 1 : -1) * 4.5, q = clampRim(m, f.x + d.x * 7 + side.x * o, f.z + d.z * 7 + side.z * o, 1.8); const e = placeDecoy(m, f, 'camera', q.x, q.z, { ability: 'total_surveillance', life: ult(f).reich.cams.life, radius: c.camRadius, ult: true, yaw: Math.atan2(d.x, d.z) }); e.camera.emp = true; evAt(m, f, 'camera_deploy', { cx: e.x, cy: e.y, cz: e.z, radius: c.camRadius, emp: true }); }
      /* a limited number of follow-up citations on currently MARKED foes (each WARNED) */
      let n2 = 0; for (const o of foesOf(m, f)) { if (n2 >= c.strikes) break; const mk = p.marks[o.id]; if (!mk || mk.t <= 0) continue; n2++; const y = floorTop(m, o.x, o.z); p.citations.push({ at: m.frame + c.strikeWarn, x: o.x, y, z: o.z }); evAt(m, f, 'citation_warn', { x: o.x, y, z: o.z, radius: c.strike.radius, frames: c.strikeWarn }); }
      sayId(m, f, 'u4', 'rage');
    },
    decoyBroken(m, e, att) { const f = m.fighters[e.owner]; if (f) sim.emit(m, { type: 'camera_broken', id: f.id, by: att ? att.id : -1, x: e.x, y: e.y, z: e.z }); }
  });
  LR.abilities.register('cabin_lockdown', {
    slots: ['special'],
    canStart(m, f) { return f.state === 'neutral'; },
    start(m, f, c, n) { f.p.signAim = dirOf(f, n); const mv = { id: 'cabin_lockdown', animation: c.animation, windup: c.windup, active: 0, recovery: c.endLag, hit: null, fire: { ability: 'cabin_lockdown', at: [c.fireAt] } }; sim.beginMove(m, f, n, 'lockdown', mv, { assist: 0 }); f.atkAng = Math.atan2(f.p.signAim.x, f.p.signAim.z); f.faceWant = f.atkAng; },
    fire(m, f, a, mv, i, n) {
      const c = defOf(f).special, p = f.p, d = p.signAim || dirOf(f, n), base0 = Math.atan2(d.x, d.z);
      removeOldest(m, f, 'sign', Math.max(1, c.max - c.count + 1), true);
      for (let k = 0; k < c.count; k++) {
        const ang = base0 + (k - (c.count - 1) / 2) * .9, q = clampRim(m, f.x + Math.sin(ang) * 7.5, f.z + Math.cos(ang) * 7.5, 3.0), S = c.signs[p.lockN++ % c.signs.length];
        const R = { id: 'lock', text: S.text, kind: S.kind, slow: S.slow, push: c.push, every: c.pushEvery };
        const e = placeDecoy(m, f, 'sign', q.x, q.z, { ability: 'cabin_lockdown', life: c.life, radius: c.radius, ult: true, yaw: ang, visual: { text: S.text, big: true } }); e.rule = R;
        evAt(m, f, 'sign_deploy', { sx: e.x, sy: e.y, sz: e.z, radius: c.radius, text: S.text, desc: S.kind === 'slow' ? 'Slowed' : 'Periodic small push', big: true });
      }
      sayId(m, f, 'u2', 'rage');
    },
    decoyBroken(m, e, att) { const f = m.fighters[e.owner]; if (f) sim.emit(m, { type: 'sign_broken', id: f.id, by: att ? att.id : -1, x: e.x, y: e.y, z: e.z }); }
  });

  /* ======================= F: The Fourth Llama Reich ======================= */
  LR.abilities.register('fourth_llama_reich', {
    slots: ['ultimate'],
    canStart(m, f) { return !m.emitters.some(e => e.owner === f.id && e.ability === 'fourth_llama_reich') && !ultEnts(m, f).length && !f.p.reich; },
    start(m, f) { const c = ult(f); m.cutscene = { owner: f.id, t: 0, frames: c.cutscene.frames }; f.hitCount = {}; sim.emit(m, { type: 'cutscene_start', owner: f.id, character: f.character }); },
    cutsceneTick(m, f, c, t) {
      const C = c.cutscene, p = f.p, ev = (type, extra) => sim.emit(m, Object.assign({ type, id: f.id, owner: f.id, x: f.x, y: f.y, z: f.z }, extra || {}));
      if (t === 1) { p.ultOn = true; ev('fall_still'); }
      if (t === 4) ev('ult_duck');
      if (t === C.monitorAt) ev('monitor_appear');
      if (t === C.intruderAt) ev('intruder_show', { censored: true });                                                                    // cartoon-censored, pixelated
      if (t === C.furiousAt) { ev('fall_furious'); ev('ult_stage', { stage: 1 }); }
      if (t === C.typeStart) sim.emit(m, { type: 'ult_line', id: 'fall_ult', text: c.line });
      if (t === C.screensAt) ev('screens_appear', { n: 6 });
      if (t === C.alarmAt) { ev('alarm_on'); ev('ult_lights'); ev('ult_stage', { stage: 2 }); }
      if (t === C.announceAt) ev('announce', { text: 'CABIN SECURITY BREACH.' });
      if (t === C.slamAt) { ev('clipboard_slam'); ev('ult_duck'); }
      if (t === C.line2At) sim.emit(m, { type: 'ult_line', id: 'fall_ult2', text: c.line2 });
      if (t === C.transformAt) { ev('uniform_change'); ev('ult_stage', { stage: 3 }); }
      if (t === C.podiumAt) ev('podium_appear');
      if (t === C.bannersAt) ev('banners_drop');
      if (t === C.loyalistsAt) { ev('loyalists_enter'); sim.emit(m, { type: 'ult_music', on: true, beat: c.music.beat, bpm: c.music.bpm, owner: f.id }); }              // the marching soundtrack begins as the loyalists arrive
    },
    cutsceneEnd(m, f, c) {
      const p = f.p;
      if (!f.ultActive || !sim.alive(f)) { cleanUlt(m, f); p.ultOn = false; sim.emit(m, { type: 'ult_music', on: false, owner: f.id, ko: true }); sim.emit(m, { type: 'cutscene_end', owner: f.id }); return; }
      const fl = sim.floorBelow(m, f); if (fl > -Infinity) { f.y = fl; f.ground = true; f.vy = 0; }
      f.vx = f.vz = f.kx = f.kz = 0; sim.enter(m, f, 'neutral', null, true); f.ult = 0; f.inv = 0;
      p.ultOn = true; p.finDone = false; p.quiet = 0; p.decree = null; p.marks = {};
      enterForm(m, f);
      const S = c.reich.entry; evAt(m, f, 'fall_transform', { radius: S.radius });
      sim.emit(m, { type: 'shake', amount: .3, scope: 'global', ids: [f.id] });
      sim.areaHit(m, f, f.x, f.y + 1, f.z, S, { x: Math.sin(f.ang), z: Math.cos(f.ang) });
      m.emitters.push({ id: m.nextId++, ability: 'fourth_llama_reich', owner: f.id, t: 0, ph: -1, nextVocal: ri(m, c.reich.vocal.every[0], c.reich.vocal.every[1]), after: 0, wave: 0, floatDone: false, order: 0 });
      sim.emit(m, { type: 'ult_arena', id: f.id, on: true }); sim.emit(m, { type: 'cutscene_end', owner: f.id });
    },
    tickEmitter(m, em) { const f = m.fighters[em.owner]; m.ultCtx = em.owner; const done = tickReich(m, f, em); m.ultCtx = null; return done; },
    /* The Final Decree: the podium, the declaration, a WARNED stamp */
    tickState(m, f, c) {
      const F = c.finale, p = f.p, u = F.total - f.ult; f.vx = f.vz = 0;
      if (u === Math.max(1, F.podiumAt)) evAt(m, f, 'podium_climb');
      if (u === F.declareAt) { evAt(m, f, 'declare'); sayId(m, f, 'u8', 'decree'); sim.emit(m, { type: 'ult_stage', id: f.id, stage: 5 }); }
      if (u === F.warnAt) {
        const [foe] = sim.nearest(m, f), src = foe || f, t = clampRim(m, src.x, src.z, 2.0); p.decree = { x: t.x, y: floorTop(m, t.x, t.z), z: t.z };
        evAt(m, f, 'decree_target', { x: p.decree.x, y: p.decree.y, z: p.decree.z, radius: F.radius, frames: F.total - F.warnAt, text: 'RULE VIOLATION.' });
        evAt(m, f, 'ult_finale');
      }
      if (u === F.total - 22) evAt(m, f, 'stamp_drop', { x: p.decree ? p.decree.x : f.x, z: p.decree ? p.decree.z : f.z });
    },
    finish(m, f, c) {
      const F = c.finale, p = f.p; if (!p.decree) { const s = f; p.decree = { x: s.x, y: floorTop(m, s.x, s.z), z: s.z }; }
      f.vx = f.vz = f.kx = f.kz = 0;
      const H2 = { radius: F.radius, vertical: F.vertical, damage: F.damage, knockback: F.knockback, lift: F.lift, stun: F.stun, strength: 'ultimate', fx: 'fall_decree', hitstop: 7,
        shield: { damage: F.damage * 2.4, push: .08, breakStun: 90, meterGain: 0 }, shake: { amount: .9, scope: 'involved', onShield: true } };
      evAt(m, f, 'decree_impact', { x: p.decree.x, y: p.decree.y, z: p.decree.z, radius: F.radius });
      sim.emit(m, { type: 'shake', amount: F.shake, scope: 'global', ids: [f.id] });
      sim.areaHit(m, f, p.decree.x, p.decree.y + .5, p.decree.z, H2, { x: 0, z: 1 });
      cleanUlt(m, f, 'decree'); leaveForm(m, f);
      p.auth = base(f).passive.auth.after; p.quiet = 0; p.finDone = true; p.decree = null; p.combatT = 0; p.marks = {};
      sim.emit(m, { type: 'ult_restore', id: f.id });
    },
    onOwnerKO(m, f) { cleanUlt(m, f); f.p.ultOn = false; f.p.reich = false; f.p.detail = null; f.p.citations = []; sim.emit(m, { type: 'ult_music', on: false, owner: f.id, ko: true }); sim.emit(m, { type: 'ult_restore', id: f.id, ko: true }); }
  });

  /* one frame of the Reich state. Returns true when the whole ultimate is over. */
  function tickReich(m, f, em) {
    const c = ult(f), R = c.reich, F = c.finale, p = f.p, M = R.march;
    if (!sim.alive(f) || !f.ultActive) { cleanUlt(m, f); p.ultOn = false; p.reich = false; if (f.form) leaveForm(m, f); return true; }
    em.t++; const t = em.t, total = R.frames + F.total;
    if (p.finDone) {
      em.after++;
      if (em.after === F.after.monitorAt) evAt(m, f, 'monitor_check');
      if (em.after === F.after.musicOutAt) sim.emit(m, { type: 'ult_music', on: false, owner: f.id });
      if (em.after === F.after.lineAt) say(m, f, 'post', true);
      if (em.after >= F.after.done) { p.ultOn = false; return true; }
      return false;
    }
    p.ultPct = Math.max(0, Math.round(100 * (1 - t / total))); p.quiet = 0;
    if (t <= R.frames) {
      const ph = phaseOf(R.phases, t);
      if (ph !== em.ph) {
        em.ph = ph; p.ph = ph; sim.emit(m, { type: 'ult_phase', id: f.id, ph: ph + 1, name: ['Emergency Cabin Declaration', 'Total Cabin Control', 'Supreme Llama Parade'][ph], x: f.x, y: f.y, z: f.z });
        sim.emit(m, { type: 'ult_stage', id: f.id, stage: 3 + ph + (ph === 2 ? 1 : 0) });
        if (ph === 0) { evAt(m, f, 'banners_up'); ambientCams(m, f, R.cams.phase1, R); }
        if (ph === 1) { ambientCams(m, f, R.cams.phase2, R); ambientSigns(m, f, R, R.signs.phase2); }
        if (ph === 2) evAt(m, f, 'loudspeaker', { text: 'ATTENTION: THE CABIN RULES ARE NOW MANDATORY.' });
      }
      /* the plan: each wave is WARNED `warn` frames before it enters; groups are capped */
      M.waves.forEach((w, i) => {
        if (t === w.at - M.warn) warnLane(m, f, w, M.radiusBody, M.warn);
        if (t === w.at && marchGroups(m, f).length < R.caps.groups) spawnLane(m, f, w, M);
      });
      if (t === M.float.at - M.float.warn) warnLane(m, f, M.float, M.float.half, M.float.warn);
      if (t === M.float.at) spawnFloat(m, f, M);
      if (ph >= 1 && t % 120 === 0) { sim.emit(m, { type: 'loudspeaker', id: f.id, text: c.reich.signs.texts[(t / 120) % c.reich.signs.texts.length] }); }
      if (t % 150 === 60) sim.emit(m, { type: 'fall_order', id: f.id, text: R.orders[em.order++ % R.orders.length], x: f.x, y: f.y + 2.6, z: f.z });
      if (t >= em.nextVocal && f.state !== 'hitstun') { say(m, f, 'rage', true); em.nextVocal = t + ri(m, R.vocal.every[0], R.vocal.every[1]); }
      sim.rivalry.tick(m, f);
      if (t === R.frames && f.state !== 'ult') {
        sim.enter(m, f, 'ult', null, true); f.ult = F.total; f.inv = 0; f.vx = f.vz = f.kx = f.kz = 0; p.guard = null;
        sim.emit(m, { type: 'ult_phase', id: f.id, ph: 4, name: 'The Final Decree', x: f.x, y: f.y, z: f.z });
      }
    }
    return false;
  }
  function ambientCams(m, f, n, R) {
    const caps = R.caps; removeOldest(m, f, 'camera', Math.max(1, caps.cams - n + 1), true);
    for (let k = 0; k < n; k++) { const ang = f.ang + (k + 1) * (6.283 / (n + 1)) + .6, q = clampRim(m, f.x + Math.sin(ang) * 8, f.z + Math.cos(ang) * 8, 2.2); const e = placeDecoy(m, f, 'camera', q.x, q.z, { ability: 'total_surveillance', life: R.cams.life, radius: R.cams.radius, ult: true, yaw: ang }); e.camera.emp = true; evAt(m, f, 'camera_deploy', { cx: e.x, cy: e.y, cz: e.z, radius: R.cams.radius, emp: true, ambient: true }); }
  }
  function ambientSigns(m, f, R, n) {
    const S = R.signs, def = defOf(f), sp = def.special; removeOldest(m, f, 'sign', Math.max(1, R.caps.signs - n + 1), true);
    for (let k = 0; k < n; k++) { const ang = f.ang + 1.9 + k * 2.4, q = clampRim(m, f.x + Math.sin(ang) * 9, f.z + Math.cos(ang) * 9, 3.2), T = S.texts[(k + 1) % S.texts.length], rule = { id: 'amb', text: T, kind: k % 2 ? 'push' : 'slow', slow: .88, push: sp.push, every: 100 };
      const e = placeDecoy(m, f, 'sign', q.x, q.z, { ability: 'cabin_lockdown', life: S.life, radius: S.radius, ult: true, yaw: ang, visual: { text: T, big: true } }); e.rule = rule; evAt(m, f, 'sign_deploy', { sx: e.x, sy: e.y, sz: e.z, radius: S.radius, text: T, desc: rule.kind === 'slow' ? 'Slowed' : 'Periodic small push', big: true, ambient: true }); }
  }
  function spawnFloat(m, f, M) {
    const w = M.float, g = laneGeo(m, w.lane, w.off, w.dir), T = Math.ceil(g.len / w.speed);
    const hit = Object.assign({}, M.hit, { damage: w.damage, knockback: w.knockback, lift: w.lift, stun: w.stun, fx: 'fall_float' });
    spawnMarch(m, f, { x: g.x0, z: g.z0, dx: g.dx, dz: g.dz, speed: w.speed, life: T, half: w.half, n: w.retinue, kind: 'float', hit, mn: M.mn });
    evAt(m, f, 'float_enter', { x: g.x0, y: floorTop(m, g.x0, g.z0), z: g.z0, dx: g.dx, dz: g.dz });
  }

  /* ---------------- AI profile: a defensive controller ---------------- */
  LR.aiProfiles.register('fall', Object.freeze(Object.assign({}, LR.aiProfiles.get('default'), {
    meleeRange: 2.6, closeSlow: 1.4, heavyW: .16, comboW: .55, grabW: .04, backoffW: .14, dodgeAwayW: .12, heavyHold: [2, 5],
    keep: 0, shoot: [3, 9], shootProb: 0, tapChance: .35, decideCd: [10, 26],
    airAttackProb: .1, jumpProb: .015, hopUpProb: .05, hopUpHeight: 1.3,
    splashRange: 0, splashProb: 0, rangedMin: 2, rangedMax: 10, rangedProb: .05,
    specialProb: .03, specialWhen: (f, d) => d > 2.5 && d < 10, special2Prob: .02, special2When: (f, d) => !(f.p && f.p.reich) && d > 4 && d < 13,
    ultRange: 12, ultProb: .08, decoyFool: 0
  })));
})();
