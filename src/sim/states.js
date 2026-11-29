/* ==== sim/states.js — the fighter state machine (PURE) ====
   A fighter is always in exactly one state. Voluntary transitions must appear in TRANSITIONS
   (enforced in tests via LR.strict); "interrupts" (being hit, grabbed, KO'd) may force any state.

   neutral       free: walk/sprint/jump/fall; can start every action below
   charge        holding attack on the ground (heavy wind-up)         -> attack | neutral | defensive options
   attack        combo hit / heavy / running / aerial move (windup -> active -> recovery)
   slam          air slam: hover (wind) -> dive -> land recovery
   dodge         ground roll / air dodge (invulnerable at start)
   shield        guard held (perfect-shield window at the start)
   shield_break  stunned and vulnerable after durability hits 0
   grab          grab attempt (windup -> active -> miss recovery)
   hold          opponent is grabbed; throw or timeout
   throw         throw wind-up / recovery (also release lag)
   grabbed       victim being held
   hitstun       can't act; knockback + limited directional influence
   ult           generic ultimate charge (invulnerable)

   Priority when several buffered inputs compete in `neutral`:
   ultimate > jump > dodge > grab > shield > slam > attack > ranged/splash.            */
(function () {
  const LR = globalThis.LR, sim = LR.sim;

  sim.TRANSITIONS = {
    neutral:      ['charge', 'attack', 'slam', 'dodge', 'shield', 'grab', 'ult', 'hitstun', 'shield_break'],
    charge:       ['neutral', 'attack', 'dodge', 'shield', 'grab', 'ult', 'hitstun'],
    attack:       ['neutral', 'attack', 'hitstun'],
    slam:         ['neutral', 'hitstun'],
    dodge:        ['neutral', 'hitstun'],
    shield:       ['neutral', 'dodge', 'grab', 'ult', 'shield_break', 'hitstun'],
    shield_break: ['neutral', 'hitstun'],
    grab:         ['hold', 'neutral', 'hitstun'],
    hold:         ['throw', 'neutral', 'hitstun'],
    throw:        ['neutral', 'hitstun'],
    grabbed:      ['hitstun', 'neutral'],
    hitstun:      ['neutral', 'hitstun', 'grabbed'],
    ult:          ['neutral', 'hitstun']
  };

  /* Interrupt states reachable from anywhere */
  const FORCE = { hitstun: 1, grabbed: 1, neutral: 1 };

  sim.enter = function (m, f, to, act, force) {
    if (LR.strict && !force && to !== f.state && sim.TRANSITIONS[f.state].indexOf(to) < 0) {
      throw new Error('illegal state transition ' + f.state + ' -> ' + to + ' (fighter ' + f.id + ')');
    }
    f.state = to; f.stateT = 0; f.act = act || null; f.shOn = to === 'shield';
  };
  sim.FORCE_STATES = FORCE;
})();
