/* ==== audio/hudsounds.js — battle-HUD sound cues (BROWSER; synthesised, no audio files) ====
   Cue ids are the data in config/hud.js `sounds`; the model queues them, ui/battlehud.js plays them through audio.playHud.
   Each cue is (synth, volume) => void. Short, soft, and distinct: ready = rising chime, announce = two-note swell, warn = low double tick,
   tick = a single quiet tick (last 10 s), countdown = mid beep, fight = rising burst, sudden death = low drone + stab, ko = short hit, final life = soft low pair.
   Unreal: one SoundCue / MetaSound per id (see UNREAL_MIGRATION.md section 4g). Nothing here is heard until a player gesture unlocks audio (browser rule). */
(function () {
  const LR = globalThis.LR; LR.audio = LR.audio || {};
  LR.audio.hudCues = {
    ult_ready: (s, v) => { s.tone({ f0: 880, f1: 880, dur: .16, gain: .16 * v, type: 'sine' }); s.tone({ f0: 1320, f1: 1320, dur: .3, gain: .14 * v, type: 'sine', delay: .1 }); },
    ult_announce: (s, v) => { s.tone({ f0: 330, f1: 495, dur: .35, gain: .16 * v, type: 'triangle' }); s.tone({ f0: 660, f1: 990, dur: .45, gain: .1 * v, type: 'sine', delay: .08 }); s.noise({ dur: .3, gain: .06 * v, f0: 600, f1: 2400, q: .8 }); },
    timer_warn: (s, v) => { s.tone({ f0: 520, f1: 520, dur: .12, gain: .14 * v, type: 'square', lp: 1800 }); s.tone({ f0: 520, f1: 520, dur: .12, gain: .14 * v, type: 'square', lp: 1800, delay: .2 }); },
    timer_tick: (s, v) => { s.tone({ f0: 760, f1: 700, dur: .05, gain: .07 * v, type: 'sine' }); },
    countdown: (s, v) => { s.tone({ f0: 520, f1: 520, dur: .18, gain: .18 * v, type: 'sine' }); },
    fight: (s, v) => { s.tone({ f0: 520, f1: 1040, dur: .4, gain: .2 * v, type: 'sawtooth', lp: 3000 }); s.noise({ dur: .3, gain: .1 * v, f0: 800, f1: 3000, q: .7 }); },
    sudden_death: (s, v) => { s.tone({ f0: 110, f1: 80, dur: .9, gain: .22 * v, type: 'sawtooth', lp: 600 }); s.tone({ f0: 880, f1: 440, dur: .25, gain: .1 * v, type: 'square', lp: 2000 }); },
    ko: (s, v) => { s.tone({ f0: 300, f1: 120, dur: .18, gain: .14 * v, type: 'triangle' }); },
    final_life: (s, v) => { s.tone({ f0: 220, f1: 220, dur: .2, gain: .12 * v, type: 'sine' }); s.tone({ f0: 165, f1: 165, dur: .3, gain: .12 * v, type: 'sine', delay: .14 }); },
    ui_move: (s, v) => { s.tone({ f0: 600, f1: 640, dur: .04, gain: .06 * v, type: 'sine' }); },
    ui_select: (s, v) => { s.tone({ f0: 700, f1: 900, dur: .08, gain: .08 * v, type: 'sine' }); }
  };
})();
