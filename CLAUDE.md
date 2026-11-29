# CLAUDE.md — working on Llama Royale

The Llama Games: Llama Royale — a browser-prototype 3D platform fighter by Schneeburg Gaming (a division of Schneeburg Industries).
Read `PROJECT_HANDOFF.md` (history, decisions, open items) and `README.md` (architecture) before changing anything.

## Commands
- `node tools/build.js` — bundles `src/` into the single file `dist/llama-royale.html` and copies `assets/soundtrack/` to `dist/soundtrack/` (verifies each MP3's sha256 against `assets/soundtrack/analysis.json`).
- `npm test` — all suites (sim, 13 characters, pacing, HUD, Kahler Farms, menu, victory, music, smoke-browser). Must end with `0 failed`.
- Play locally: build, then serve `dist/` over HTTP (e.g. `npx serve dist`).

## Hard rules
- Pure layer (`sim/`, `config/`, `ai/`, `app/`, `arena/`, `characters/*/character.js`, `characters/*/abilities.js`) has NO THREE, DOM, timers or `Math.random`, and stays deterministic. Tests load it in an empty VM.
- Load order lives in `tools/manifest.js` (P = pure, B = browser). New files must be added there.
- Characters never show on-screen text when they speak: voice lines are audio-only (`VOICE_LINES.json`).
- The 14 soundtrack MP3s are the owner's originals: never re-encode, trim or modify them. Llama Radio lives in `src/audio/music.js` + `src/config/soundtrack.js`.
- Build toward online play / Steam in code structure now; legal and store work comes later.

## Working with the owner
- Short status updates. Commit or push only when asked.
- Headless tests cannot judge visuals, audio or feel. In reports, separate "verified by running tests" from "unverified — needs a playtest". Never claim a visual or audio fix is confirmed without someone seeing or hearing it.
- Playtest reports arrive as GitHub Issues (templates in `.github/ISSUE_TEMPLATE/`).
