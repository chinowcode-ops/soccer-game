# Dossier — Derby Senja: Sepak Bola Kampung

A complete, original 2D soccer game for the make.fun bounty
"Make the best soccer game" (best-soccer-game-20261207-1600).
It runs in a desktop browser from static files under `game/` — no build step,
no network request, no vendored library. All art is drawn on canvas, all sound
is synthesized with WebAudio, all names are invented for this game.

## The game

**Garuda Senja vs Elang Pantai**, 5-a-side on a kampung pitch at sunset, one
90-minute match where one game-minute passes every real second. You control
the highlighted Garuda Senja player (gold ring, auto-switches to the teammate
nearest the ball); the other four Garuda players and all five Elang Pantai
players are driven by the football brain.

- **The match**: kick-off, goals with a GOOOL! banner and a roaring crowd,
  throw-ins, corners, goal kicks, and a full-time whistle at 90:00 with the
  result and a rematch (R). The scoreboard always shows both teams, the score
  and the clock.
- **Playing it**: move with WASD / arrows, sprint with Shift (stamina drains
  and recovers — a tired player runs slower), shoot with Space (shots rise,
  and a quarter sail just past the post), pass with X or a mouse click toward
  a teammate or a spot. P pauses, M mutes.
- **Depth**: dribbling slows the carrier so a chaser can catch up and tackle;
  a pressed carrier looks for a pass; the keeper plays the ball out at once
  instead of dribbling, and dives for where a shot will cross the line —
  reading it slightly wrong, so corner shots beat him.
- **The scene**: a sunset sky, stands full of kampung supporters who jump
  when a goal goes in, mowing stripes, marked boxes and arcs, and two
  readable kits (orange Garuda Senja, teal Elang Pantai).

## Controls

- WASD / arrow keys: move (the controlled player is ringed in gold)
- Shift: sprint (drains stamina; walking restores it)
- Space: shoot at goal · X or mouse click: pass toward a teammate / spot
- Enter / click: kick-off · P: pause · M: mute · R: rematch after full time

## Files

- `game/index.html` — the page; loads `game/src/main.js` as a module
- `game/src/config.js` — every tuning number (pitch, ball, stamina, AI)
- `game/src/rng.js` — seeded random source (mulberry32); `?seed=` fixes a run
- `game/src/teams.js` — the two teams, kits, formations, goals
- `game/src/physics.js` — ball rolling, rising shots, dribbling, tackles' footing
- `game/src/brain.js` — the football brain: chasers, keepers, carriers, passes
- `game/src/match.js` — the match state machine: kick-off, goals, restarts, full time
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized WebAudio: whistle, kick thump, crowd cheer
- `game/src/render.js` — all drawing: sky, stands, pitch, goals, HUD, screens
- `game/src/shots.js` — screenshot scenes (`?shot=start|play|goal|end`): each
  plays the real rules forward with the autopilot, so a screenshot is a real game
- `game/src/main.js` — the fixed-step game loop
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `/output/dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's library, unchanged
- `screenshots/` — 4 screenshots, real renders of the game's own code (seed 7):
  `1-start.jpg` (title over a live pitch), `2-play.jpg` (mid-match, 1-0 at
  43:52), `3-goal.jpg` (GOOOL! banner, 1-0 at 43:52), `4-end.jpg` (full time, 2-0)

## Verification done locally

- `node main.ts` with `MAKEFUN_OUTPUT_DIR=out` writes `dossier.json` with no
  refusals; two runs write byte-identical output (deterministic).
- Headless sim (`simtest.mjs`): every shot scene stages from the real rules;
  full matches end at 90:00 (seed 7: 2-0, seed 11: 1-1); the end scene stages
  identically twice from the same seed.
- Screenshots taken with headless Chromium at 1280x720 from the staged scenes.
