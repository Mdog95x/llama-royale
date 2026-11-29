/* ==== characters/grey_llama/audio.js — Grey Llama's sound cues, voice lines and ultimate sounds (BROWSER) ====
   SEPARATE, CONFIGURABLE CHANNELS (each a 0..1 slider in Settings, default 1):  chewVolume (chewing), transformVolume (the transformation), rageVoiceVolume (the loud rage vocalisations),
   impactVolume (combat impacts), and the music channel = ultMusicVolume (the existing ultimate-music slider). The normal monotone voice follows the existing Voice toggle / master volume.
   REDUCED CHEWING (Settings, off by default): every chewing sound is replaced by a soft cartoon blip. The SEQUENCE, the captions, the visual warnings and all gameplay timings are unchanged.
   MUSIC: `ult_music on:true` starts the "grey_ult" slot (a licensed recording if supplied, else the original synth placeholder); `ult_music on:false`, the owner's KO / elimination,
   or the match ending stops it and restores the normal audio. `ult_pause` cuts the music to silence, `ult_finale` plays the breakdown, `grey_impact` the crash.
   VOICE: speechSynthesis (may be missing / blocked -> wrapped): a flat, quiet monotone normally; a low, loud voice only for the transformed-only rage group.
   Synthesised placeholders; every sound is short and capped. Audio is UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR, A = LR.audio, ID = 'grey_llama';
  const now = () => (globalThis.performance ? globalThis.performance.now() : Date.now());
  const S = () => LR.settings || {};
  const volume = () => (S().volume != null ? S().volume : .6);
  const chan = k => { const v = S()[k]; return v == null ? 1 : Math.max(0, Math.min(1, v)); };
  const soft = () => S().reducedChewing === true;
  const ch = (s, k) => { const v = chan(k); return { ctx: s.ctx, tone: o => s.tone(Object.assign({}, o, { gain: (o.gain || .1) * v })), noise: o => s.noise(Object.assign({}, o, { gain: (o.gain || .1) * v })) }; };
  ['firefighters_axe', 'fire_hose', 'got_milk', 'half_off_socks'].forEach(id => { A.tables.QUIET[id] = true; });
  const thud = (s, g, d) => { s.tone({ f0: 110, f1: 38, dur: d || .3, gain: g }); s.noise({ dur: (d || .3) * .6, gain: g * .4, f0: 1800, f1: 180, q: .6, type: 'lowpass' }); };
  const metal = (s, g) => { s.noise({ dur: .09, gain: g, f0: 5200, f1: 2600, q: 1.6, type: 'highpass' }); s.tone({ f0: 1400, f1: 900, dur: .1, gain: g * .6, type: 'square', lp: 3200 }); };
  const water = (s, g, d) => s.noise({ dur: d || .12, gain: g, f0: 3600, f1: 1800, q: .5, type: 'bandpass' });

  A.cues.register('grey_hose', (ev, s) => { water(ch(s, 'impactVolume'), .05); });
  A.cues.register('grey_milk', (ev, s) => { ch(s, 'impactVolume').tone({ f0: 520, f1: 380, dur: .08, gain: .05, type: 'triangle' }); });
  A.cues.register('grey_sock', (ev, s) => { ch(s, 'impactVolume').noise({ dur: .1, gain: .06, f0: 1400, f1: 600, q: .8 }); });
  A.cues.register('grey_jet', (ev, s) => { water(ch(s, 'impactVolume'), .1, .2); });
  A.cues.register('grey_clap', (ev, s) => { thud(ch(s, 'impactVolume'), .3, .25); });
  A.cues.register('grey_truck', (ev, s) => { ch(s, 'impactVolume').tone({ f0: 220, f1: 120, dur: .3, gain: .1, type: 'square', lp: 1600 }); });
  A.cues.register('grey_leap', (ev, s) => { thud(ch(s, 'impactVolume'), .25, .3); });
  A.cues.register('grey_ult', (ev, s) => { ch(s, 'transformVolume').tone({ f0: 90, f1: 50, dur: .5, gain: .1, type: 'triangle' }); });

  /* ---- combat impacts (impact channel) ---- */
  A.onEvent('hit', (ev, s0) => {
    const s = ch(s0, 'impactVolume');
    switch (ev.fx) {
      case 'grey_1': s.noise({ dur: .05, gain: .08, f0: 1600, f1: 700, q: .7 }); s.tone({ f0: 240, f1: 130, dur: .06, gain: .08 }); break;
      case 'grey_2': s.tone({ f0: 200, f1: 100, dur: .08, gain: .12 }); s.noise({ dur: .06, gain: .06, f0: 1400, f1: 500, q: .8 }); break;
      case 'grey_3': thud(s, .24, .22); break;
      case 'grey_axe': thud(s, .28, .28); metal(s, .1); break;
      case 'grey_air': s.tone({ f0: 240, f1: 110, dur: .09, gain: .1 }); metal(s, .05); break;
      case 'grey_hose': water(s, .05, .06); break;
      case 'grey_sock': s.noise({ dur: .08, gain: .09, f0: 1600, f1: 600, q: .6 }); s.tone({ f0: 180, f1: 90, dur: .08, gain: .08 }); break;
      case 'grey_jet': water(s, .1, .14); s.tone({ f0: 200, f1: 100, dur: .08, gain: .08 }); break;
      case 'grey_counter': thud(s, .3, .3); metal(s, .12); break;
      case 'grey_jug': s.noise({ dur: .12, gain: .12, f0: 2600, f1: 900, q: .6 }); s.tone({ f0: 500, f1: 220, dur: .08, gain: .08, type: 'triangle' }); break;
      case 'grey_clap': thud(s, .38, .35); break;
      case 'grey_truck': thud(s, .6, .7); metal(s, .2); break;
      case 'grey_leap': thud(s, .36, .4); break;
      case 'grey_roar': thud(s, .38, .4); break;
      case 'grey_r1': case 'grey_r2': thud(s, .2, .2); break;
      case 'grey_r3': thud(s, .3, .3); break;
      case 'grey_r4': thud(s, .42, .4); break;
      case 'grey_slam': thud(s, .5, .55); break;
      case 'grey_transform': thud(s, .55, .7); break;
      case 'grey_slam_final': thud(s, .9, 1.4); s.noise({ dur: .3, gain: .3, f0: 7000, f1: 1200, q: .5, type: 'highpass' }); break;
    }
  });
  A.onEvent('hose_pulse', (ev, s) => { if (ev.first || ev.last) water(ch(s, 'impactVolume'), .06, .14); });
  A.onEvent('axe_pull', (ev, s) => { metal(ch(s, 'impactVolume'), .04); });
  A.onEvent('milk_drink', (ev, s) => { const c = ch(s, 'impactVolume'); for (let i = 0; i < 3; i++) c.tone({ f0: 300 - i * 20, f1: 220, dur: .08, gain: .05, type: 'sine', delay: i * .14 }); });
  A.onEvent('jet_launch', (ev, s) => { water(ch(s, 'impactVolume'), .16, .3); });
  A.onEvent('fp_start', (ev, s) => { metal(ch(s, 'impactVolume'), .04); });
  A.onEvent('fp_block', (ev, s) => { metal(ch(s, 'impactVolume'), ev.heavy ? .14 : .08); thud(ch(s, 'impactVolume'), .12, .14); });
  A.onEvent('fp_perfect', (ev, s) => { const c = ch(s, 'impactVolume'); thud(c, .3, .3); metal(c, .16); });
  A.onEvent('enough_roar', (ev, s) => { thud(ch(s, 'rageVoiceVolume'), .4, .5); });
  A.onEvent('rage_clap_wave', (ev, s) => { thud(ch(s, 'impactVolume'), .34, .3); });
  A.onEvent('truck_warn', (ev, s) => { const c = ch(s, 'impactVolume'); for (let i = 0; i < 6; i++) c.tone({ f0: i % 2 ? 700 : 940, f1: i % 2 ? 700 : 940, dur: .12, gain: .09, type: 'square', lp: 2600, delay: i * .15 }); });
  A.onEvent('leap_launch', (ev, s) => { thud(ch(s, 'impactVolume'), .2, .25); });
  A.onEvent('leap_land', (ev, s) => { thud(ch(s, 'impactVolume'), .5, .5); });
  A.onEvent('irr_level', (ev, s) => { if (ev.up) { const c = ch(s, 'impactVolume'); [220, 262, 330, 392].slice(0, 1 + ev.level).forEach((f, i) => c.tone({ f0: f, f1: f, dur: .09, gain: .04, type: 'triangle', delay: i * .06 })); } });
  A.onEvent('grey_twitch', (ev, s) => { ch(s, 'impactVolume').tone({ f0: 1800, f1: 1500, dur: .03, gain: .04, type: 'square', lp: 3000 }); });
  A.onEvent('grey_clench', (ev, s) => { ch(s, 'transformVolume').tone({ f0: 70, f1: 62, dur: .6, gain: .08, type: 'sawtooth', lp: 400 }); });
  A.onEvent('sock_look', (ev, s) => { ch(s, 'impactVolume').noise({ dur: .08, gain: .03, f0: 900, f1: 500, q: 1 }); });

  /* ---- chewing (chew channel; the reduced option swaps in soft cartoon blips: same events, same timing, nothing else changes) ---- */
  function crunch(s0, g, n) {
    const s = ch(s0, 'chewVolume');
    if (soft()) { s.tone({ f0: 420 + (n || 0) * 25, f1: 360, dur: .07, gain: g * .45, type: 'sine' }); return; }
    s.noise({ dur: .05, gain: g, f0: 3400 + (n || 0) * 300, f1: 1200, q: 1.2, type: 'highpass' }); s.tone({ f0: 200 + (n || 0) * 20, f1: 120, dur: .05, gain: g * .6, type: 'triangle' });
    s.noise({ dur: .04, gain: g * .7, f0: 2800, f1: 900, q: 1, type: 'bandpass', delay: .09 });
  }
  A.onEvent('grey_chew', (ev, s) => { crunch(s, .02 + .06 * (ev.vol || 0), ev.level); });                           // quiet ambient chewing as Irritation rises
  A.onEvent('npc_in', (ev, s) => { crunch(s, .06, ev.i % 4); });
  A.onEvent('chew_tick', (ev, s) => { const n = ev.n || 6; for (let i = 0; i < Math.min(3, 1 + ev.level); i++) { const c = ch(s, 'chewVolume'); if (soft()) c.tone({ f0: 380 + i * 40, f1: 330, dur: .06, gain: .03 * ev.level, type: 'sine', delay: i * .07 }); else { c.noise({ dur: .045, gain: .035 * ev.level, f0: 3000 + i * 500, f1: 1100, q: 1.2, type: 'highpass', delay: i * .07 }); c.tone({ f0: 190 + i * 25, f1: 120, dur: .04, gain: .02 * ev.level, type: 'triangle', delay: i * .07 }); } } });
  A.onEvent('chew_loud', (ev, s) => { for (let i = 0; i < 5; i++) crunch(s, .12, i); });
  A.onEvent('grey_straw', (ev, s) => { crunch(s, .22, 3); });

  /* ---- the transformation (transform channel) and the finale ---- */
  A.onEvent('grey_transform_start', (ev, s) => { const c = ch(s, 'transformVolume'); c.tone({ f0: 60, f1: 160, dur: .4, gain: .16, type: 'sawtooth', lp: 900 }); c.noise({ dur: .3, gain: .12, f0: 300, f1: 1800, q: .8 }); });
  A.onEvent('grey_scream', (ev, s) => { const c = ch(s, 'rageVoiceVolume'); c.tone({ f0: 180, f1: 80, dur: .9, gain: .22, type: 'sawtooth', lp: 1400 }); c.tone({ f0: 190, f1: 90, dur: .9, gain: .14, type: 'square', lp: 1200 }); c.noise({ dur: .6, gain: .1, f0: 1600, f1: 400, q: .6 }); });
  A.onEvent('grey_transform', (ev, s) => { const c = ch(s, 'transformVolume'); thud(c, .8, 1.0); c.noise({ dur: .3, gain: .25, f0: 6500, f1: 1000, q: .5, type: 'highpass' }); });
  A.onEvent('ult_phase', (ev, s) => { const c = ch(s, 'rageVoiceVolume'); c.tone({ f0: 120, f1: 70, dur: .5, gain: .14, type: 'sawtooth', lp: 1000 }); });
  A.onEvent('grey_target', (ev, s) => { const c = ch(s, 'impactVolume'); for (let i = 0; i < 10; i++) c.tone({ f0: i % 2 ? 740 : 980, f1: i % 2 ? 740 : 980, dur: .12, gain: .12, type: 'square', lp: 2600, delay: i * .2 }); });   // a long, clear warning
  A.onEvent('grey_leap_up', (ev, s) => { thud(ch(s, 'transformVolume'), .45, .5); });
  A.onEvent('grey_impact', (ev, s) => { const c = ch(s, 'impactVolume'); thud(c, 1.0, 1.6); c.noise({ dur: .35, gain: .32, f0: 7000, f1: 1200, q: .5, type: 'highpass' }); try { if (A.ultMusic && owner != null) A.ultMusic.cue('crash'); } catch (e) { /* ignore */ } });
  A.onEvent('grey_shrink', (ev, s) => { ch(s, 'transformVolume').tone({ f0: 160, f1: 420, dur: .6, gain: .06, type: 'sine' }); });

  /* ---- the music slot ---- */
  let owner = null;
  const duck = v => { try { if (A.duck) A.duck.target = v; } catch (e) { /* ignore */ } };
  A.onEvent('ult_duck', () => duck(.4));
  A.onEvent('chew_silence', () => duck(.05));                                                               // the chewing stops; a moment of silence
  A.onEvent('ult_music', (ev) => {
    try {
      if (!A.ultMusic) return;
      if (ev.on) { owner = ev.owner != null ? ev.owner : ev.id; duck(.4); A.ultMusic.start('grey_ult'); }
      else if (owner == null || ev.owner === owner || ev.ko) { owner = null; A.ultMusic.stop(ev.ko ? .25 : .9); duck(1); }
    } catch (e) { if (A.onError) A.onError(e, { type: 'ult_music' }); }
  });
  const cue = n => { try { if (A.ultMusic && owner != null) A.ultMusic.cue(n); } catch (e) { /* ignore */ } };
  A.onEvent('ult_pause', () => { cue('pause'); });
  A.onEvent('ult_finale', () => { cue('finale'); });
  A.onEvent('ult_phase', (ev) => { if (ev.ph === 2) cue('phase2'); });
  const kill = () => { try { owner = null; if (A.ultMusic) A.ultMusic.stop(.25); duck(1); } catch (e) { /* ignore */ } };
  A.onEvent('eliminated', (ev) => { if (owner != null && ev.id === owner) kill(); });
  A.onEvent('ko', (ev) => { if (owner != null && ev.id === owner) kill(); });
  A.onEvent('form_end', (ev) => { if (owner != null && ev.id === owner && ev.reason === 'ko') kill(); });
  A.onEvent('match_over', () => { kill(); });

  /* ---- voice ---- */
  const V = { last: -1e9, lastKey: null, per: {}, ultUntil: 0 };
  const caption = (text, ms, col) => { try { if (LR.ui && LR.ui.say) LR.ui.say(text, col || '#c9d2da', ms); } catch (e) { /* captions unavailable */ } };
  function speak(text, o) {
    const SS = globalThis.speechSynthesis; if (!SS || !globalThis.SpeechSynthesisUtterance) return false;
    try { const u = new globalThis.SpeechSynthesisUtterance(text); u.rate = o.rate; u.pitch = o.pitch; u.volume = Math.max(0, Math.min(1, o.volume)); if (o.cancel) SS.cancel(); SS.speak(u); return true; } catch (e) { return false; }
  }
  A.onEvent('grey_line', (ev) => {
    try {
      if (S().voice === false) return;
      const t = now(), loud = !!ev.loud;
      if (loud) {                                                                                                // the transformed-only loud lines: low, forceful, on the rage channel
        caption(ev.text, 1500, '#ff6a6a'); const vol = Math.min(1, volume() * 1.4 * chan('rageVoiceVolume')); if (vol > 0) speak(ev.text, { rate: .8, pitch: .2, volume: vol, cancel: true });
        V.last = t; V.lastKey = ev.line; return;
      }
      const ult = ev.group === 'ult';
      if (!ult && (t - V.last < 2300 || t < V.ultUntil || t - (V.per[ev.line] || -1e9) < 14000 || V.lastKey === ev.line)) return;
      V.last = t; V.per[ev.line] = t; V.lastKey = ev.line; caption(ev.text, ult ? 2000 : 1700, '#c9d2da');
      speak(ev.text, { rate: .85, pitch: .55, volume: Math.min(1, volume() * .8), cancel: false });             // quiet, flat, monotone: the same rate and pitch every time
    } catch (e) { /* speech unavailable */ }
  });
  A.onEvent('ult_line', (ev, s) => {                                                                          // the cutscene lines: "Can you stop?" and "Seriously."
    if (ev.id !== 'grey_stop' && ev.id !== 'grey_serious' && ev.id !== 'misophonia') return;
    try {
      const text = ev.text || '', vol = volume();
      V.last = now(); V.lastKey = 'ult'; V.ultUntil = now() + 2300; caption(text, 2400, '#c9d2da');
      if (vol <= 0 || !text) return;
      const ok = speak(text, { rate: .8, pitch: .5, volume: Math.min(1, .5 + vol * .8), cancel: true });
      if (!ok) s.tone({ f0: 160, f1: 140, dur: .35, gain: .1, type: 'triangle', lp: 900 });
    } catch (e) { /* never let audio break the game */ }
  });
})();
