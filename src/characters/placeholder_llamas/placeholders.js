/* ==== characters/placeholder_llamas/placeholders.js — the hidden generic fighter (PURE data) ====
   These use only generic abilities (punch, orb throw, charge-burst ultimate). They are the template for
   the remaining friends: copy one block, change the numbers/ids, give it a face, done. */
(function () {
  const LR = globalThis.LR;

  function placeholder(id, name, color, speed, weight, atk) {
    return LR.defineCharacter({
      id, name, color,
      portrait: { src: null, accent: null },
      appearance: { model: 'humanoid' },
      stats: { speed, weight },
      moves: LR.moveset.standard({ damage: atk }),
      ranged: {
        ability: 'projectile', label: 'orb',
        damage: 6, speed: .45, life: 80, cooldown: 50, spawnForward: .7, spawnHeight: 1.15,
        shape: { type: 'cylinder', radius: .8, yMin: -.2, yMax: 2 },
        knockback: { base: .10, scale: .0025 }, lift: { base: .12, scale: 0 }, stun: 12, meterGain: 8,
        shield: { damage: 12, push: .09, breakStun: 60, meterGain: 0 },
        shake: { amount: .2, scope: 'global', onShield: true },
        visual: { id: 'orb', color: 'owner', spin: null },
        audio: { cast: null, hit: null }
      },
      ultimate: {
        ability: 'charge_burst', name: 'Shockwave', meterMax: 100, chargeFrames: 45, invFrames: 60,
        burst: {
          radius: 9, vertical: 6, damage: 25, knockback: { base: .40, scale: .005 }, lift: { base: .3, scale: 0 }, stun: 40,
          pierceShield: true, shieldCap: 50, shake: { amount: .9 },
          vfx: { yOffset: .8, grow: 8, frames: 25, opacity: .55 }
        },
        audio: { cast: null }
      }
    });
  }

  placeholder('training_dummy', 'Training Dummy', 0x3b9cff, .1, 1, 6);   // hidden generic fighter (tests / roster filler); Blue Llama is now a full character
})();
