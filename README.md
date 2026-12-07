# Hollow Point

A mobile top-down stealth shooter RPG for the browser. Vanilla JavaScript and Canvas 2D, no build step.

- `game/` is the playable game. Open `game/index.html` through any static web server.
- `tools/` holds the asset pipeline: Blender character rendering (`tools/b3d`), sprite packing, and art and audio helpers.

Prototype build, version 0.x.

## Touch playtests

Install the Node 22.12+ test dependency once with `npm ci --prefix tools/playtest`. The runner uses installed Chrome, Chromium or Edge and serves the checked-out game on a temporary loopback port.

The five-job GitHub Actions workflow is provided in `tools/playtest/github-workflow.yml`. To enable it, install it at `.github/workflows/playtests.yml` with an account authorized to write workflows. Run `npm --prefix tools/playtest test -- all` for the equivalent local build check. It first runs state-driven checks on the steps in all nine lessons and the practice range. It then plays training lessons 1, 4, 7 and 8 and attempts every registered campaign contract on each supported approach. Raid supports Rampage. Each attempt gets its own profile. Contract setup selects the briefing, then browser touch events drive deployment, movement, HUD actions and combat. A contract passes only when its debrief awards the requested approach. A failed attempt records the objective, position and screenshot and makes the command exit nonzero.

Use `npm --prefix tools/playtest test` for training checks and the four touch replays or pass individual scenarios such as `tr7` and `grid/ghost`. Contract approach IDs are `ghost`, `ko`, `hunter` and `loud`. Set `HP_BROWSER` to choose a browser executable, `HP_BASE_URL` to test a hosted build, `HP_TEST_SECONDS` to change the 180-second contract timeout, or `HP_TEST_OUTPUT` to choose the failure screenshot folder.
