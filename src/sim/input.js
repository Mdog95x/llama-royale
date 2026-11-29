/* ==== sim/input.js — intent buffering (PURE) ====
   Intents carry one-frame "pressed" edges (jump, dodge, grab, ...) and held states (attackDown, shield).
   Edges are remembered for a few frames (balance.buffer) so a press made slightly early still fires
   the moment the fighter becomes free. This is the "jump-input buffering" and general input forgiveness. */
(function () {
  const LR = globalThis.LR, sim = LR.sim, B = LR.balance.buffer;
  const MAP = { jump: 'jump', attackPress: 'attack', dodge: 'dodge', grab: 'grab', slam: 'slam', splash: 'splash', ranged: 'ranged', special: 'special', special2: 'special2', ultimate: 'ultimate' };
  const LEN = { jump: B.jump, attack: B.attack, dodge: B.dodge, grab: B.grab, slam: B.slam, splash: B.ability, ranged: B.ability, special: B.ability, special2: B.ability, ultimate: B.ultimate };

  sim.newBuffers = () => ({ jump: 0, attack: 0, dodge: 0, grab: 0, slam: 0, splash: 0, ranged: 0, special: 0, special2: 0, ultimate: 0 });
  sim.bufferInput = function (f, n) {
    const b = f.buf;
    for (const k in b) if (b[k] > 0) b[k]--;
    for (const k in MAP) if (n[k]) b[MAP[k]] = LEN[MAP[k]];
  };
  sim.peek = (f, k) => f.buf[k] > 0;
  sim.take = (f, k) => { if (f.buf[k] > 0) { f.buf[k] = 0; return true; } return false; };

  /* Canonical intent (what input devices, AI and the network all produce each tick). */
  const BLANK = { mx: 0, mz: 0, jump: false, attackPress: false, attackDown: false, shield: false, dodge: false, grab: false, slam: false, splash: false, ranged: false, rangedDown: false, special: false, special2: false, ultimate: false, taunt: false, aim: null };
  sim.neutralIntent = () => Object.assign({}, BLANK);
  sim.cleanIntent = function (n) {
    const o = Object.assign({}, BLANK, n || {});
    if (!isFinite(o.mx) || !isFinite(o.mz)) { o.mx = 0; o.mz = 0; }
    const l = Math.hypot(o.mx, o.mz);
    if (l > 1) { o.mx /= l; o.mz /= l; }
    if (o.attackPress) o.attackDown = true;      // a press implies held this tick (very fast clicks)
    if (o.ranged) o.rangedDown = true;            // the same for the ranged button (charged ranged attacks: Fall's FORE!)
    return o;
  };
})();
