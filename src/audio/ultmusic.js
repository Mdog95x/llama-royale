/* ==== audio/ultmusic.js — the ultimate-music SLOT (BROWSER) ====
   A character's ultimate can have a SONG. This module is the one place that plays it:
     LR.audio.ultMusic.register(id, { bpm, gain, synth })   id = the slot name (Red Llama: "red_ult"); `synth(api)` is the built-in placeholder
     LR.audio.ultMusic.start(id)  /  .stop(fadeSeconds)  /  .playing()
   WHAT PLAYS: (1) a REAL RECORDING when one is present, otherwise (2) the slot's synthesised placeholder.
     The recording can be supplied two ways, neither needs the internet or a streaming service:
       a. build time: put  assets/music/<id>.mp3|ogg|wav|m4a  in the project and run `npm run build` (embedded as a data: URI in LR.assets.music[id]);
       b. run time:   LR.audio.ultMusic.configure('<id>', { src: '<url | data: URI | blob: URL>' })  (e.g. a file the player picked).
     Use only a recording you are licensed to use. The placeholder is an ORIGINAL composition (it does not copy any existing song).
   VOLUME: its own setting (LR.settings.ultMusicVolume), multiplied by the master volume so Volume 0 still mutes the game.
   DUCKING: start() lowers the normal audio (LR.audio.duck / the `bgm` bus) and stop() restores it; both are smooth.
   STOPPING: stop() is also called when the owner is knocked out, the ultimate ends, or the match is over (see the character's audio file).
   Everything is wrapped: a missing AudioContext, a blocked autoplay or a bad file simply means "no music", never an error in the game.
   UNVERIFIED by execution (no audio device in the build environment). */
(function () {
  const LR = globalThis.LR;
  const slots = {}, cfg = {};
  let cur = null;                                     // { id, kind: 'file'|'synth', stop(), t0 }
  const M = LR.audio.ultMusic = {
    register(id, def) { slots[id] = Object.assign({ bpm: 120, gain: 1, synth: null }, def); },
    configure(id, o) { cfg[id] = Object.assign(cfg[id] || {}, o || {}); },
    has(id) { return !!slots[id]; },
    playing() { return cur ? cur.id : null; },
    src(id) { return (cfg[id] && cfg[id].src) || (LR.assets && LR.assets.music && LR.assets.music[id]) || null; },
    kind(id) { return M.src(id) ? 'file' : slots[id] && slots[id].synth ? 'synth' : 'none'; },
    start(id, opts) {
      try {
        M.stop(0);
        const B = LR.audio.buses, S = slots[id]; if (!B || !S) return false;
        const ctx = B.ctx; if (ctx.state === 'suspended') ctx.resume();
        const src = M.src(id), out = ctx.createGain(); out.gain.value = 0; out.connect(B.ult);
        out.gain.setTargetAtTime(S.gain, ctx.currentTime, .15);
        const c = { id, kind: 'none', out, t0: ctx.currentTime, stopFn: null, el: null };
        if (src) {
          const el = new globalThis.Audio(); el.src = src; el.loop = false; el.preload = 'auto';
          const node = ctx.createMediaElementSource(el); node.connect(out); c.el = el; c.kind = 'file';
          const pr = el.play(); if (pr && pr.catch) pr.catch(() => { /* autoplay blocked or bad file: silence */ });
        } else if (S.synth) { c.stopFn = S.synth({ ctx, out, bpm: S.bpm, opts: opts || {}, start: ctx.currentTime }); c.kind = 'synth'; }
        cur = c; LR.audio.duck.target = (opts && opts.duck != null) ? opts.duck : .45;
        return true;
      } catch (e) { cur = null; if (LR.audio.onError) LR.audio.onError(e, { type: 'ult_music' }); return false; }
    },
    /* a one-off accent on the song's timeline (the placeholder reacts to it: the finale crash) */
    cue(name) { try { if (cur && cur.stopFn && cur.stopFn.cue) cur.stopFn.cue(name); } catch (e) { /* ignore */ } },
    stop(fade) {
      const c = cur; cur = null; LR.audio.duck.target = 1;
      if (!c) return;
      try {
        const B = LR.audio.buses, ctx = B.ctx, f = fade == null ? .6 : fade;
        c.out.gain.cancelScheduledValues(ctx.currentTime); c.out.gain.setTargetAtTime(0, ctx.currentTime, Math.max(.01, f / 4));
        const end = () => { try { if (c.stopFn) c.stopFn(); if (c.el) { c.el.pause(); c.el.src = ''; } c.out.disconnect(); } catch (e) { /* ignore */ } };
        if (f <= 0) end(); else setTimeout(end, f * 1000 + 80);
      } catch (e) { /* ignore */ }
    },
    /* every audio batch: the independent volume (and silence while the game is paused) */
    tick(S) {
      if (!cur) return;
      try {
        const B = LR.audio.buses, paused = LR.game && LR.game.paused, v = (S.ultMusicVolume == null ? .8 : S.ultMusicVolume) * S.volume;
        B.ult.gain.value = paused ? 0 : v;
        if (cur.el && cur.el.ended) { cur.el = null; }
      } catch (e) { /* ignore */ }
    }
  };
})();
