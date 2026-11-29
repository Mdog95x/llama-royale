/* ==== characters/ice_llama/audio.js — Ice Llama's sound cues, voice lines and ultimate sounds (BROWSER) ====
   Everything reacts to simulation events: reflex-hammer / whip / bag hits, syringe pops, capsules (by colour), the surgery table, teleports (a quick shimmer), the pager,
   cardboard cutouts, the Second Opinion counter, Attendance level-ups, and the whole Doctor Is Out (alarm, clipboard, sign, vanish, hospital warnings and zaps, the finale slam).
   MUSIC: `ult_music on:true` starts the "ice_ult" slot (a licensed recording if supplied, else the original synth placeholder); `ult_music on:false`, the owner's KO / elimination,
   or the match ending stops it and restores the normal audio. `ult_duck` ducks the normal audio. The finale chord plays on the slam.
   VOICE: speechSynthesis (may be missing / blocked -> wrapped). Every line passes the per-line and global cooldowns; the ultimate lines always play.
   Synthesised placeholders; every sound is short and capped. Audio is UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR, A = LR.audio, ID = 'ice_llama';
  const now = () => (globalThis.performance ? globalThis.performance.now() : Date.now());
  ['reflex_hammer', 'stethoscope_whip', 'medical_bag', 'questionable_prescription', 'no_show', 'called_into_work'].forEach(id => { A.tables.QUIET[id] = true; });
  const volume = () => (LR.settings && LR.settings.volume != null ? LR.settings.volume : .6);
  const thud = (s, g, d) => { s.tone({ f0: 120, f1: 40, dur: d || .3, gain: g }); s.noise({ dur: (d || .3) * .6, gain: g * .4, f0: 2000, f1: 200, q: .6, type: 'lowpass' }); };
  const shimmer = (s, g, up) => { for (let i = 0; i < 4; i++) s.tone({ f0: (up ? 500 : 1500) + i * (up ? 220 : -240), f1: (up ? 900 : 700) + i * 80, dur: .1, gain: g, type: 'sine', delay: i * .035 }); };
  const beep = (s, f, g, d, delay) => s.tone({ f0: f, f1: f, dur: d || .06, gain: g, type: 'square', lp: 3000, delay: delay || 0 });
  const twoTone = (s, g, n) => { for (let i = 0; i < (n || 4); i++) beep(s, i % 2 ? 660 : 880, g, .14, i * .18); };

  A.cues.register('ice_cap', (ev, s) => { s.tone({ f0: 500, f1: 300, dur: .06, gain: .06, type: 'triangle' }); });
  A.cues.register('ice_table', (ev, s) => { s.noise({ dur: .12, gain: .1, f0: 1200, f1: 400, q: .8 }); });
  A.cues.register('ice_ult', (ev, s) => { s.tone({ f0: 100, f1: 60, dur: .5, gain: .1, type: 'triangle' }); });

  A.onEvent('hit', (ev, s) => {
    switch (ev.fx) {
      case 'ice_1': s.tone({ f0: 880, f1: 600, dur: .04, gain: .08, type: 'triangle' }); s.noise({ dur: .03, gain: .04, f0: 3500, f1: 1800, q: .8 }); break;
      case 'ice_2': s.noise({ dur: .08, gain: .1, f0: 3200, f1: 1200, q: .5, type: 'highpass' }); s.tone({ f0: 300, f1: 140, dur: .07, gain: .1 }); break;
      case 'ice_3': s.tone({ f0: 180, f1: 80, dur: .12, gain: .17 }); s.noise({ dur: .07, gain: .08, f0: 1800, f1: 600, q: .7 }); break;
      case 'ice_air': s.tone({ f0: 260, f1: 120, dur: .07, gain: .1 }); break;
      case 'ice_inject': s.tone({ f0: 600, f1: 200, dur: .1, gain: .12, type: 'triangle' }); s.noise({ dur: .08, gain: .08, f0: 2800, f1: 900, q: 1 }); break;
      case 'ice_cap_red': case 'ice_cap_blue': case 'ice_cap_yellow': s.tone({ f0: 360, f1: 150, dur: .1, gain: .13 }); s.noise({ dur: .05, gain: .06, f0: 2600, f1: 1000, q: .8 }); break;
      case 'ice_cap_purple': case 'ice_cap_ult': s.tone({ f0: 260, f1: 90, dur: .2, gain: .22 }); s.noise({ dur: .12, gain: .1, f0: 2000, f1: 500, q: .6 }); break;
      case 'ice_surgery': thud(s, .3, .35); s.noise({ dur: .12, gain: .12, f0: 4200, f1: 1800, q: 1, type: 'highpass' }); break;
      case 'ice_counter': thud(s, .3, .3); shimmer(s, .08, true); break;
      case 'ice_zap': s.noise({ dur: .15, gain: .12, f0: 4500, f1: 800, q: 1.4, type: 'highpass' }); s.tone({ f0: 900, f1: 120, dur: .18, gain: .1, type: 'sawtooth', lp: 2200 }); break;
      case 'ice_slap': s.noise({ dur: .08, gain: .12, f0: 1800, f1: 700, q: .6 }); break;
      case 'ice_syringe': thud(s, .38, .4); break;
      case 'ice_table': s.tone({ f0: 160, f1: 70, dur: .15, gain: .15 }); s.noise({ dur: .08, gain: .08, f0: 1500, f1: 500, q: 1 }); break;
      case 'ice_slam': thud(s, .85, 1.3); s.noise({ dur: .3, gain: .28, f0: 7000, f1: 1200, q: .5, type: 'highpass' }); break;
    }
  });
  A.onEvent('inj_pull', (ev, s) => { s.noise({ dur: .12, gain: .05, f0: 1800, f1: 900, q: 1 }); });
  A.onEvent('inj_lunge', (ev, s) => { s.noise({ dur: .15, gain: .07, f0: 3600, f1: 2000, q: 1.2, type: 'highpass' }); });
  A.onEvent('cap_pull', (ev, s) => { s.tone({ f0: 700, f1: 500, dur: .05, gain: .04, type: 'triangle' }); });
  A.onEvent('cap_throw', (ev, s) => { const f = { red: 520, blue: 420, yellow: 640, purple: 360 }[ev.kind] || 500; s.tone({ f0: f, f1: f * 1.5, dur: .09, gain: .07, type: 'triangle' }); });
  A.onEvent('surg_pull', (ev, s) => { s.noise({ dur: .18, gain: .06, f0: 900, f1: 500, q: .8 }); });
  A.onEvent('surg_swing', (ev, s) => { thud(s, .28, .3); });
  A.onEvent('noshow_pull', (ev, s) => { s.noise({ dur: .08, gain: .05, f0: 1500, f1: 800, q: 1 }); });
  A.onEvent('noshow_done', (ev, s) => { shimmer(s, .07, true); });
  A.onEvent('pager_buzz', (ev, s) => { beep(s, 1800, .07, .05); beep(s, 1800, .07, .05, .1); beep(s, 2200, .07, .06, .2); });
  A.onEvent('work_done', (ev, s) => { shimmer(s, .09, true); s.tone({ f0: 300, f1: 90, dur: .2, gain: .1, type: 'triangle' }); });
  A.onEvent('tp_out', (ev, s) => { if (ev.kind !== 'arrive') shimmer(s, .06, false); });
  A.onEvent('tp_in', (ev, s) => { if (ev.kind !== 'arrive') shimmer(s, .06, true); });
  A.onEvent('ice_djump', (ev, s) => { shimmer(s, .04, true); });
  A.onEvent('ice_vanish', (ev, s) => { shimmer(s, .04, false); });
  A.onEvent('decoy_spawn', (ev, s) => { if (ev.kind === 'camera' || ev.kind === 'sign') return; s.noise({ dur: .08, gain: .06, f0: 1400, f1: 900, q: 1 }); });
  A.onEvent('decoy_break', (ev, s) => { if (ev.kind === 'camera' || ev.kind === 'sign') return; s.noise({ dur: .14, gain: .1, f0: 1600, f1: 500, q: .5 }); s.tone({ f0: 200, f1: 100, dur: .08, gain: .06, type: 'triangle' }); });
  A.onEvent('so_start', (ev, s) => { s.tone({ f0: 600, f1: 800, dur: .1, gain: .05, type: 'triangle' }); });
  A.onEvent('so_absorb', (ev, s) => { s.noise({ dur: .12, gain: .12, f0: 1800, f1: 600, q: .6 }); s.tone({ f0: 800, f1: 400, dur: .1, gain: .07, type: 'triangle' }); });
  A.onEvent('so_counter', (ev, s) => { thud(s, .3, .3); shimmer(s, .08, true); });
  A.onEvent('so_fizzle', (ev, s) => { s.tone({ f0: 300, f1: 200, dur: .1, gain: .05, type: 'triangle' }); });
  A.onEvent('att_level', (ev, s) => { if (ev.up) [330, 415, 494, 659].slice(0, 1 + ev.level).forEach((f, i) => s.tone({ f0: f, f1: f * 1.02, dur: .09, gain: .05, type: 'square', lp: 2600, delay: i * .05 })); else s.tone({ f0: 300, f1: 180, dur: .2, gain: .05, type: 'triangle' }); });
  A.onEvent('att_spend', (ev, s) => { s.tone({ f0: 700, f1: 180, dur: .2, gain: .05, type: 'sawtooth', lp: 1600 }); });
  A.onEvent('status_on', (ev, s) => { s.tone({ f0: 800, f1: 300, dur: .15, gain: .05, type: 'triangle' }); });
  A.onEvent('ice_laugh', (ev, s) => { for (let i = 0; i < 4; i++) s.tone({ f0: 340 + (ev.n || 0) * 20 - i * 10, f1: 300, dur: .07, gain: .04, type: 'triangle', delay: i * .1 }); });

  /* ---- The Doctor Is Out ---- */
  A.onEvent('clip_pull', (ev, s) => { s.noise({ dur: .15, gain: .05, f0: 2400, f1: 1200, q: 1 }); });
  A.onEvent('ult_alarm', (ev, s) => { if (ev.on) twoTone(s, .12, 6); });
  A.onEvent('doc_sign', (ev, s) => { s.tone({ f0: 160, f1: 70, dur: .12, gain: .14 }); s.noise({ dur: .06, gain: .08, f0: 1400, f1: 600, q: 1 }); });
  A.onEvent('ice_vanish_big', (ev, s) => { shimmer(s, .12, false); s.tone({ f0: 800, f1: 100, dur: .5, gain: .1, type: 'sawtooth', lp: 1800 }); });
  A.onEvent('ult_phase', (ev, s) => { s.tone({ f0: 120, f1: 420, dur: .4, gain: .1, type: 'sawtooth', lp: 1800 }); twoTone(s, .06, 2); });
  A.onEvent('dev_warn', (ev, s) => { for (let i = 0; i < 4; i++) beep(s, 1000 + i * 100, .07, .05, i * .12); });
  A.onEvent('dev_zap', (ev, s) => { s.noise({ dur: .2, gain: .14, f0: 5000, f1: 700, q: 1.4, type: 'highpass' }); s.tone({ f0: 1000, f1: 100, dur: .2, gain: .12, type: 'sawtooth', lp: 2400 }); });
  A.onEvent('dec_warn', (ev, s) => { beep(s, 700, .06, .06); beep(s, 700, .06, .06, .12); });
  A.onEvent('dec_slap', (ev, s) => { s.noise({ dur: .08, gain: .1, f0: 1800, f1: 700, q: .6 }); });
  A.onEvent('syr_warn', (ev, s) => { for (let i = 0; i < 7; i++) beep(s, 800 + (i % 2) * 300, .09, .08, i * .16); });
  A.onEvent('syr_hit', (ev, s) => { thud(s, .4, .35); });
  A.onEvent('tbl_warn', (ev, s) => { for (let i = 0; i < 4; i++) beep(s, 600, .06, .06, i * .18); });
  A.onEvent('tbl_spawn', (ev, s) => { s.noise({ dur: .2, gain: .06, f0: 900, f1: 400, q: .8 }); });
  A.onEvent('cap_bounce', (ev, s) => { s.tone({ f0: 400, f1: 220, dur: .06, gain: .05, type: 'triangle' }); });
  A.onEvent('doc_target', (ev, s) => { for (let i = 0; i < 12; i++) beep(s, i % 2 ? 740 : 980, .12, .12, i * .2); });   // a long, clear warning
  A.onEvent('ice_arrive', (ev, s) => { shimmer(s, .12, true); s.tone({ f0: 400, f1: 900, dur: .5, gain: .1, type: 'sawtooth', lp: 2200 }); });
  A.onEvent('doc_impact', (ev, s) => { thud(s, .9, 1.4); s.noise({ dur: .3, gain: .3, f0: 7000, f1: 1200, q: .5, type: 'highpass' }); });

  /* ---- the music slot: start on the sim's say-so; stop on its end, the owner's KO / elimination, or the match ending ---- */
  let owner = null;
  A.onEvent('ult_duck', () => { try { A.duck.target = .45; } catch (e) { /* ignore */ } });
  A.onEvent('ult_music', (ev) => {
    try {
      if (!A.ultMusic) return;
      if (ev.on) { owner = ev.owner != null ? ev.owner : ev.id; A.ultMusic.start('ice_ult'); }
      else if (owner == null || ev.owner === owner || ev.ko) { owner = null; A.ultMusic.stop(ev.ko ? .25 : .9); if (A.duck) A.duck.target = 1; }
    } catch (e) { if (A.onError) A.onError(e, { type: 'ult_music' }); }
  });
  A.onEvent('doc_impact', () => { try { if (A.ultMusic && owner != null) A.ultMusic.cue('finale'); } catch (e) { /* ignore */ } });
  const kill = () => { try { owner = null; if (A.ultMusic) A.ultMusic.stop(.25); if (A.duck) A.duck.target = 1; } catch (e) { /* ignore */ } };
  A.onEvent('eliminated', (ev) => { if (owner != null && ev.id === owner) kill(); });
  A.onEvent('ko', (ev) => { if (owner != null && ev.id === owner) kill(); });
  A.onEvent('match_over', () => { kill(); });

  /* ---- voice ---- */
  const V = { last: -1e9, lastKey: null, per: {}, ultUntil: 0 };
  const caption = (text, ms, col) => { try { if (LR.ui && LR.ui.say) LR.ui.say(text, col || '#7fd8ff', ms); } catch (e) { /* captions unavailable */ } };
  function speak(text, o) {
    const SS = globalThis.speechSynthesis; if (!SS || !globalThis.SpeechSynthesisUtterance) return false;
    try { const u = new globalThis.SpeechSynthesisUtterance(text); u.rate = o.rate; u.pitch = o.pitch; u.volume = Math.max(0, Math.min(1, o.volume)); if (o.cancel) SS.cancel(); SS.speak(u); return true; } catch (e) { return false; }
  }
  A.onEvent('ice_line', (ev) => {
    try {
      if (LR.settings && LR.settings.voice === false) return;
      const t = now(), ult = ev.group === 'ult', hot = ult || ev.group === 'inject' || ev.group === 'counter';
      if (!ult && (t - V.last < 2300 || t < V.ultUntil || t - (V.per[ev.line] || -1e9) < 14000 || V.lastKey === ev.line)) return;
      V.last = t; V.per[ev.line] = t; V.lastKey = ev.line; caption(ev.text, ult ? 2000 : 1700, hot ? '#cff3ff' : '#9fdcf5');
      speak(ev.text, { rate: ev.group === 'tp' ? 1.15 : .95 + (t % 5) * .03, pitch: 1.1 + (t % 7) * .04, volume: Math.min(1, volume() * (hot ? 1.3 : 1)), cancel: false });     // a bright, slightly off-kilter voice
    } catch (e) { /* speech unavailable */ }
  });
  A.onEvent('ult_line', (ev, s) => {                                                                          // THE ULTIMATE LINE: every activation
    if (ev.id !== 'doctor_is_out') return;
    try {
      const text = ev.text || LR.characters.get(ID).ultimate.line, vol = volume();
      V.last = now(); V.lastKey = 'ult'; V.ultUntil = now() + 2300; caption(text, 2400, '#cff3ff');
      if (vol <= 0) return;
      const ok = speak(text, { rate: .95, pitch: 1.15, volume: Math.min(1, .7 + vol * 1.2), cancel: true });
      if (!ok) { [[440, 1400, .12], [520, 1600, .12], [400, 1200, .22]].reduce((d, [f, lp, dur]) => { s.tone({ f0: f * 1.2, f1: f, dur, gain: .16, type: 'triangle', lp, delay: d }); return d + dur + .05; }, 0); }
    } catch (e) { /* never let audio break the game */ }
  });
})();
