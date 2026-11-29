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

## Controls
See the in-game Settings -> Controls screen (keyboard + mouse, gamepad supported).

## Reporting
Open an **Issue** on GitHub and pick *Playtest bug report* or *Playtest feedback*.
The most useful reports say **which characters were in the match, exactly when it happened, and your device/browser**.
A screenshot or short screen recording helps a lot.

### Known open issues (please add details if you hit them)
- Blue Llama's ultimate ("Beans of Mass Destruction") can turn the screen light blue so nothing is visible. Tell us *when*: the cutscene, the cannon firing, the final blast, or after it ends.
- Orange Llama's camera may not refocus after his ultimate.

## For contributors
- `npm test` runs every test suite (all must pass before merging).
- Architecture rules are in `README.md`; project history and preferences in `PROJECT_HANDOFF.md` and `CLAUDE.md`.
- Work on a branch and open a pull request into `main`.
