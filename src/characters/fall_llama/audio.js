/* ==== characters/fall_llama/audio.js — Fall's sound cues, voice lines and ultimate sounds (BROWSER) ====
   SFX are synthesised (clipboard impacts, megaphone blasts, camera notification beeps, alarms, stamp thumps, loudspeaker announcements, marching footsteps, cartoon impacts).
   ULTIMATE "The Fourth Llama Reich": `ult_duck` fades the battlefield music; `ult_line` speaks the two mandatory cutscene lines LOUDLY (regardless of the Voice toggle; only master Volume 0 silences them);
   `ult_music on:true` starts the "fall_ult" slot (a licensed recording if supplied, else the original synth parody-march in music.js); `ult_stage` cues move it through its phases;
   `decree_impact` plays the final percussion; `ult_restore`, the owner's KO or the match ending stop it. The loudspeaker announcements are captioned text + a synthesised blare (no recordings).
   VOICE: speechSynthesis (may be missing / blocked -> wrapped). Normal lines obey the Voice toggle, a shared cooldown, and never repeat back to back. Captions always show.
   Audio is UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR, A = LR.audio;
  const now = () => (globalThis.performance ? globalThis.performance.now() : Date.now());
  const S = () => LR.settings || {};
  const volume = () => (S().volume != null ? S().volume : .6);
  ['fpoint', 'fclip', 'fmega', 'fshout', 'fcamera', 'fsign', 'fmeeting', 'fescort', 'fcommand', 'fguard', 'fdetail'].forEach(id => { A.tables.QUIET[id] = true; });
  const thud = (s, g, d) => { s.tone({ f0: 110, f1: 38, dur: d || .3, gain: g }); s.noise({ dur: (d || .3) * .6, gain: g * .4, f0: 1800, f1: 180, q: .6, type: 'lowpass' }); };
  const slap = (s, g, delay) => s.noise({ dur: .05, gain: g, f0: 2600, f1: 900, q: .8, type: 'bandpass', delay: delay || 0 });                // clipboard impact
  const beep = (s, g, f, delay) => s.tone({ f0: f || 1760, f1: f || 1760, dur: .07, gain: g, type: 'square', lp: 3000, delay: delay || 0 });
  const blare = (s, g, d) => { s.tone({ f0: 330, f1: 300, dur: d || .5, gain: g, type: 'sawtooth', lp: 1600 }); s.tone({ f0: 497, f1: 450, dur: d || .5, gain: g * .8, type: 'square', lp: 1400 }); s.noise({ dur: d || .5, gain: g * .25, f0: 1500, f1: 900, q: 1, type: 'bandpass' }); };
  const alarm = (s, g) => { for (let i = 0; i < 4; i++) s.tone({ f0: i % 2 ? 640 : 880, f1: i % 2 ? 640 : 880, dur: .16, gain: g, type: 'square', lp: 2400, delay: i * .18 }); };
  const stampThump = (s, g) => { thud(s, g, .35); slap(s, g * .8); };
  const foot = (s, g, n) => { for (let i = 0; i < (n || 4); i++) s.noise({ dur: .05, gain: g, f0: 700, f1: 300, q: .8, type: 'bandpass', delay: i * .25 }); };
  let lastBreak = 0, lastDet = 0;

  A.cues.register('fall_ult', (ev, s) => { for (let i = 0; i < 6; i++) beep(s, .02, 1320, i * .3); s.tone({ f0: 110, f1: 110, dur: 1.4, gain: .025, type: 'sine' }); });          // the quiet surveillance room as the cutscene opens

  /* ---- combat impacts ---- */
  A.onEvent('hit', (ev, s) => {
    switch (ev.fx) {
      case 'fall_1': s.noise({ dur: .05, gain: .08, f0: 1500, f1: 700, q: .7 }); s.tone({ f0: 250, f1: 140, dur: .06, gain: .08 }); break;
      case 'fall_2': slap(s, .13); s.tone({ f0: 300, f1: 180, dur: .08, gain: .1, type: 'triangle' }); break;
      case 'fall_3': thud(s, .26, .25); blare(s, .05, .12); break;
      case 'fall_shout': thud(s, .3, .3); blare(s, .08, .25); break;
      case 'fall_counter': thud(s, .3, .3); slap(s, .12); beep(s, .06, 1100); break;
      case 'fall_member': case 'fall_march': slap(s, .08); s.tone({ f0: 220, f1: 140, dur: .06, gain: .06, type: 'triangle' }); break;
      case 'fall_citation': stampThump(s, .22); break;
      case 'fall_escort': thud(s, .16, .18); break;
      case 'fall_float': thud(s, .5, .6); blare(s, .08, .3); break;
      case 'fall_decree': thud(s, 1.0, 1.5); s.noise({ dur: .5, gain: .3, f0: 7000, f1: 900, q: .5, type: 'highpass' }); break;
    }
  });
  A.onEvent('shout_pull', (ev, s) => { s.tone({ f0: 220, f1: 520, dur: (ev.frames || 28) / 60, gain: .05, type: 'sawtooth', lp: 1500 }); });
  A.onEvent('shout_wave', (ev, s) => { blare(s, ev.big ? .2 : .15, ev.big ? .8 : .5); });
  A.onEvent('camera_pull', (ev, s) => { beep(s, .04, 1500); });
  A.onEvent('camera_deploy', (ev, s) => { beep(s, .06, 1500); beep(s, .06, 2000, .08); slap(s, .08, .02); });
  A.onEvent('camera_detect', (ev, s) => { const t = now(); if (t - lastDet < 150) return; lastDet = t; beep(s, .07, 1760); beep(s, .07, 1760, .09); beep(s, .07, 2349, .18); });             // a camera notification
  /* FORE!: a club whoosh, a crisp metal-on-ball strike (bigger with the charge), bounces and ricochet pings */
  A.onEvent('shot_charge', (ev, s) => { if (ev.kind === 'fore') s.noise({ dur: .25, gain: .03, f0: 400, f1: 900, q: 1.2 }); });
  A.onEvent('shot_full', (ev, s) => { if (ev.kind === 'fore') s.tone({ f0: 1568, f1: 1568, dur: .12, gain: .04, type: 'sine' }); });
  A.onEvent('shot_swing', (ev, s) => { if (ev.kind === 'fore') s.noise({ dur: .14 + .1 * ev.frac, gain: .08 + .06 * ev.frac, f0: 700, f1: 4200, q: 2 }); });
  A.onEvent('shot_fire', (ev, s) => { if (ev.kind !== 'fore') return; const k = ev.frac || 0; s.noise({ dur: .03, gain: .2 + .15 * k, f0: 8000, f1: 4000, q: 1, type: 'highpass' }); s.tone({ f0: 2350, f1: 2200, dur: .12 + .12 * k, gain: .05 + .05 * k, type: 'sine' }); s.tone({ f0: 180, f1: 90, dur: .08, gain: .1 + .12 * k }); });
  A.onEvent('golf_bounce', (ev, s) => { s.tone({ f0: 900, f1: 700, dur: .04, gain: .04, type: 'triangle' }); });
  A.onEvent('golf_ricochet', (ev, s) => { s.tone({ f0: 2600, f1: 1800, dur: .07, gain: .05, type: 'square', lp: 5000 }); });
  let lastShot = 0;
  A.onEvent('camera_shot', (ev, s) => { const t = now(); if (t - lastShot < 120) return; lastShot = t; s.tone({ f0: 2600, f1: 900, dur: .09, gain: .05, type: 'square', lp: 4200 }); s.noise({ dur: .05, gain: .05, f0: 6000, f1: 2500, q: 1 }); });   // a surveillance zap
  A.onEvent('cabin_security', (ev, s) => { beep(s, .05, 660); beep(s, .05, 660, .1); });                                                                         // security alarm chirp
  A.onEvent('camera_broken', (ev, s) => { s.noise({ dur: .2, gain: .14, f0: 3000, f1: 600, q: .6 }); s.tone({ f0: 900, f1: 200, dur: .2, gain: .06, type: 'sawtooth', lp: 1200 }); });
  A.onEvent('sign_deploy', (ev, s) => { slap(s, .14); thud(s, ev.big ? .3 : .16, .22); });
  A.onEvent('sign_broken', (ev, s) => { s.noise({ dur: .15, gain: .12, f0: 2200, f1: 600, q: .6 }); });
  A.onEvent('rule_enter', (ev, s) => { if (ev.target != null) beep(s, .04, 880); });
  A.onEvent('meeting_pull', (ev, s) => { blare(s, .08, .3); });
  A.onEvent('meeting_target', (ev, s) => { for (let i = 0; i < 4; i++) beep(s, .05, i % 2 ? 620 : 840, i * .14); });
  A.onEvent('meeting_start', (ev, s) => { foot(s, .06, 4); });
  A.onEvent('escort_launch', (ev, s) => { s.noise({ dur: .3, gain: .1, f0: 1600, f1: 500, q: .7 }); foot(s, .05, 2); });
  A.onEvent('counter_start', (ev, s) => { slap(s, .05); });
  A.onEvent('counter_done', (ev, s) => { thud(s, .3, .3); slap(s, .12); beep(s, .07, 1100); });
  A.onEvent('counter_fail', (ev, s) => { s.tone({ f0: 180, f1: 150, dur: .3, gain: .07, type: 'sawtooth', lp: 700 }); });
  A.onEvent('detail_on', (ev, s) => { foot(s, .05, 2); beep(s, .04, 1000); });
  A.onEvent('citation_warn', (ev, s) => { for (let i = 0; i < 3; i++) beep(s, .06, 980, i * .12); });
  A.onEvent('citation_hit', (ev, s) => { stampThump(s, .22); });
  A.onEvent('auth_level', (ev, s) => { if (ev.up) { beep(s, .05, 1175); beep(s, .05, 1568, .1); if (ev.level >= 3) [659, 784, 988].forEach((f, i) => s.tone({ f0: f, f1: f, dur: .14, gain: .05, type: 'sawtooth', lp: 1800, delay: .15 + i * .09 })); } });
  A.onEvent('auth_spend', (ev, s) => { s.tone({ f0: 500, f1: 120, dur: .25, gain: .06, type: 'sawtooth', lp: 1200 }); });
  A.onEvent('follower_empower', (ev, s) => { beep(s, .03, 1320); });
  A.onEvent('march_warn', (ev, s) => { beep(s, .05, 740); beep(s, .05, 740, .2); });
  A.onEvent('march_spawn', (ev, s) => { foot(s, .05, 3); });
  A.onEvent('float_enter', (ev, s) => { thud(s, .3, .5); blare(s, .08, .6); });
  A.onEvent('command_path', (ev, s) => { beep(s, .04, 1175); });

  /* ---- the ultimate sounds ---- */
  A.onEvent('monitor_appear', (ev, s) => { beep(s, .05, 1320); s.noise({ dur: .2, gain: .05, f0: 3000, f1: 1500, q: 1 }); });
  A.onEvent('screens_appear', (ev, s) => { for (let i = 0; i < 6; i++) beep(s, .04, 900 + i * 120, i * .06); });
  A.onEvent('alarm_on', (ev, s) => { alarm(s, .08); });
  A.onEvent('announce', (ev, s) => { blare(s, .1, .7); [0, .2, .4].forEach(d => beep(s, .06, 1046, d)); try { if (LR.ui && LR.ui.say) LR.ui.say(ev.text, '#ff5a3a', 2200); } catch (e) { /* ignore */ } });
  A.onEvent('clipboard_slam', (ev, s) => { thud(s, .55, .35); slap(s, .25); });
  A.onEvent('uniform_change', (ev, s) => { s.tone({ f0: 300, f1: 900, dur: .5, gain: .07, type: 'sawtooth', lp: 1800 }); toot(s); });
  A.onEvent('podium_appear', (ev, s) => { thud(s, .3, .3); });
  A.onEvent('banners_drop', (ev, s) => { s.noise({ dur: .6, gain: .08, f0: 1000, f1: 400, q: .6 }); });
  A.onEvent('loyalists_enter', (ev, s) => { foot(s, .08, 6); });
  A.onEvent('fall_transform', (ev, s) => { thud(s, .5, .5); blare(s, .12, .6); });
  A.onEvent('ult_phase', (ev, s) => { thud(s, .14 + (ev.ph || 1) * .02, .4); if (ev.ph < 4) blare(s, .06, .4); });
  A.onEvent('loudspeaker', (ev, s) => { blare(s, .05, .5); [0, .15].forEach(d => beep(s, .04, 880, d)); });
  A.onEvent('declare', (ev, s) => { blare(s, .15, .9); });
  A.onEvent('decree_target', (ev, s) => { for (let i = 0; i < 8; i++) beep(s, .08, i % 2 ? 620 : 840, i * .15); });
  A.onEvent('stamp_drop', (ev, s) => { s.tone({ f0: 900, f1: 100, dur: .35, gain: .08, type: 'sawtooth', lp: 1400 }); });
  A.onEvent('decree_impact', (ev, s) => { thud(s, 1.0, 1.6); s.noise({ dur: .6, gain: .34, f0: 7000, f1: 800, q: .5, type: 'highpass' }); slap(s, .3); try { if (A.ultMusic && owner != null) A.ultMusic.cue('impact'); } catch (e) { /* ignore */ } });
  A.onEvent('monitor_check', (ev, s) => { beep(s, .04, 1320); beep(s, .04, 1760, .08); });
  A.onEvent('ult_obj_gone', (ev, s) => { const t = now(); if (t - lastBreak < 90) return; lastBreak = t; slap(s, .06); });
  function toot(s) { s.tone({ f0: 880, f1: 1200, dur: .06, gain: .04, type: 'square', lp: 2400 }); s.tone({ f0: 1320, f1: 880, dur: .08, gain: .035, type: 'square', lp: 2400, delay: .07 }); }

  let owner = null;
  const duck = v => { try { if (A.duck) A.duck.target = v; } catch (e) { /* ignore */ } };
  A.onEvent('ult_duck', () => duck(.05));
  A.onEvent('ult_music', (ev) => {
    try {
      if (!A.ultMusic) return;
      if (ev.on) { owner = ev.owner != null ? ev.owner : ev.id; duck(.35); A.ultMusic.start('fall_ult'); }
      else if (owner == null || ev.owner === owner || ev.ko) { owner = null; A.ultMusic.stop(ev.ko ? .25 : 1.2); duck(1); }
    } catch (e) { if (A.onError) A.onError(e, { type: 'ult_music' }); }
  });
  A.onEvent('ult_stage', (ev) => { try { if (A.ultMusic && owner != null) A.ultMusic.cue('stage' + ev.stage); } catch (e) { /* ignore */ } });
  const kill = () => { try { owner = null; if (A.ultMusic) A.ultMusic.stop(.25); duck(1); } catch (e) { /* ignore */ } };
  A.onEvent('ult_restore', (ev) => { if (owner != null && (ev.id === owner || ev.ko)) { owner = null; duck(1); } });
  A.onEvent('eliminated', (ev) => { if (owner != null && ev.id === owner) kill(); });
  A.onEvent('ko', (ev) => { if (owner != null && ev.id === owner) kill(); });
  A.onEvent('match_over', () => { kill(); try { const SS = globalThis.speechSynthesis; if (SS && SS.cancel) SS.cancel(); } catch (e) { /* ignore */ } });

  /* ---- voice ---- */
  const V = { last: -1e9, lastKey: null, per: {}, ultUntil: 0, rival: -1e9 };
  const caption = (text, ms, col) => { try { if (LR.ui && LR.ui.say) LR.ui.say(text, col || '#ffb347', ms); } catch (e) { /* captions unavailable */ } };
  function speak(text, o) {
    const SS = globalThis.speechSynthesis; if (!SS || !globalThis.SpeechSynthesisUtterance) return false;
    try { const u = new globalThis.SpeechSynthesisUtterance(text); u.rate = o.rate; u.pitch = o.pitch; u.volume = Math.max(0, Math.min(1, o.volume)); if (o.cancel) SS.cancel(); SS.speak(u); return true; } catch (e) { return false; }
  }
  A.onEvent('fall_line', (ev, s) => {
    try {
      if (S().voice === false) return;
      const t = now(), loud = !!ev.loud, gap = loud ? 1400 : 2000;
      if (t - V.last < gap || (t < V.ultUntil && !loud) || t - (V.per[ev.line] || -1e9) < (loud ? 3500 : 9000) || V.lastKey === ev.line) return;
      V.last = t; V.per[ev.line] = t; V.lastKey = ev.line; caption(ev.text, loud ? 2000 : 1600, loud ? '#ff8a2a' : '#ffb347');
      if (loud) blare(s, .05, .25);
      speak(ev.text, { rate: loud ? 1.15 : 1.0, pitch: loud ? .6 : .8, volume: Math.min(1, volume() * (loud ? 1.3 : 1.1)), cancel: false });
    } catch (e) { /* speech unavailable */ }
  });
  A.onEvent('ult_line', (ev, s) => {                                                                          // THE mandatory lines: uncensored, full volume
    if (ev.id !== 'fall_ult' && ev.id !== 'fall_ult2') return;
    try {
      const text = ev.text || '', vol = volume();
      V.last = now(); V.lastKey = 'ult'; V.ultUntil = now() + 3200; caption(text, 3200, '#ff8a2a');
      if (vol <= 0 || !text) return;
      const ok = speak(text, { rate: 1.1, pitch: .55, volume: 1, cancel: true });
      blare(s, .12, .6); if (!ok) thud(s, .3, .5);
    } catch (e) { /* never let audio break the game */ }
  });
  A.onEvent('rivalry_line', (ev, s) => {                                                                       // Fall's shouts and the rivals' replies: cosmetic, captioned, cooldown-limited
    try {
      const t = now(); if (t - V.rival < 2500) return; V.rival = t; caption(ev.text, 2200, '#e0313a');
      if (S().voice === false || volume() <= 0) return; speak(ev.text, { rate: 1.1, pitch: ev.reply ? 1.0 : .65, volume: Math.min(1, volume() * 1.1), cancel: false });
    } catch (e) { /* ignore */ }
  });
})();
