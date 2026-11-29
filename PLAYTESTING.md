# Playtesting Llama Royale

Thanks for helping test **The Llama Games: Llama Royale** (Schneeburg Gaming).

## Play it
- **Easiest:** open the playtest site link the owner sent you (GitHub Pages, updates automatically on every push to `main`).
- **From the code:** install [Node.js](https://nodejs.org) 18+, then
  ```
  node tools/build.js
  npx serve dist        # or: python3 -m http.server -d dist 8080
  ```
  and open the printed address. Serve it rather than double-clicking the file, or the soundtrack may not load.
  An internet connection is needed (three.js loads from a CDN).

## Play online (up to 8)
1. One person is the **host**: main menu -> **ONLINE** -> type a name -> **HOST A LOBBY**.
2. Press **COPY INVITE LINK** and send it to friends (or read them the 5-letter room code).
3. Friends open the link (or **ONLINE -> JOIN A LOBBY** and type the code), pick a llama and press **READY**.
4. The host sets the rules, optionally fills empty slots with CPUs, and presses **START MATCH**.

Good to know:
- Everyone must be on the **same version**: if someone gets "Different game version", they reload with **Ctrl+F5**.
- The host's computer keeps time for the match, so the host should have the best connection and keep the game open.
- If someone leaves mid-match, a CPU takes over their llama. If the host leaves, the lobby closes.
- If a friend's game ever drifts out of step, it re-syncs to the host automatically (you'll see "Re-synced with the host").
- Some very strict school or work networks block peer-to-peer connections. If one friend can never connect, try another network.

## Controls
See the in-game Settings -> Controls screen (keyboard + mouse, gamepad supported).

New combat controls (Nov 29, 2026):
- **Charged heavy**: hold heavy attack to charge (max at about 1.5 s; the glow flashes white at MAX), release to strike. Getting hit cancels the charge.
- **Up heavy / down heavy**: while charging, tap JUMP (up launcher) or SLAM (low sweep). Tap again to go back to forward.
- **Aerial heavy (spike)**: in the air, hold SHIELD and press ATTACK.
- **Tech**: press SHIELD just before landing from a launch to recover instantly.
- **Character select / Roster**: every llama now shows a full moveset sheet (weapon, strengths, weaknesses, ratings, every move with YOUR key bindings).
- **Clear Llama – Tick Manipulation**: press the next combo hit right as it can chain (don't mash). A perfect tick is faster and stacks Calculated Risk.
- **Green Llama – Momentum Strike**: attacks started at a sprint hit much harder.
- **Black Llama – Meltdown**: landed sword hits build HEAT (meter on the HUD); hot = stronger strikes.
- **Ultimate test mode** (Training -> Developer): your ultimate is always ready (F), three dummies to hit; `[` and `]` switch character.
- **F9**: show hitboxes (green = hurtbox, red = active attack, yellow = sweet spot). Settings -> Gameplay also has *Impact effects* intensity.

## Reporting
Open an **Issue** on GitHub and pick *Playtest bug report* or *Playtest feedback*.
The most useful reports say **which characters were in the match, exactly when it happened, and your device/browser**.
A screenshot or short screen recording helps a lot.

### Known open issues (please add details if you hit them)
- New roster overhaul (Nov 29): every llama's moves were reworked. Tell us which characters feel too strong, too weak, or not like themselves.
- New combat feel (hitstop, knockback, charged heavies, finishing-blow flash, new hit sounds): tell us if anything feels too strong, too weak, too frequent or too loud.
- Orange Llama's camera may not refocus after his ultimate.
- New: barn, shed, tractor, hay bales, crates, barrels and fences are now solid. Tell us if you ever get stuck on or inside something.

## For contributors
- `npm test` runs every test suite (all must pass before merging).
- Architecture rules are in `README.md`; project history and preferences in `PROJECT_HANDOFF.md` and `CLAUDE.md`.
- Work on a branch and open a pull request into `main`.
