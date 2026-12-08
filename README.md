# Hollow Point

A mobile top-down stealth shooter RPG for the browser. Vanilla JavaScript and Canvas 2D, no build step.

- `game/` is the playable game. Open `game/index.html` through any static web server.
- `tools/` holds the asset pipeline: Blender character rendering (`tools/b3d`), sprite packing, and art and audio helpers.

## Prototype build 0.40

New operatives progress through 46 contracts, including 32 side jobs. Chapter cards show the next objective, opposition and reward. Returning operatives keep their existing equipment, wallet, contract access and checkpoint.

Training includes nine standalone lessons, the practice range and a 31-room Kill House. The basic wing teaches the controls. The advanced rooms and guard gallery let you practise specific encounters.

## Playing on touch

Move with one thumb and drag **AIM** with the other. The white brackets turn amber when a visible hostile enters the firing cone, and Wraith opens fire. Tap a lamp or camera directly to shoot it. Center the stick or lift your thumb to stop. For Dead Eye, tap **DEAD EYE**, tap the targets in order, then tap **SHOOT**.

The sight brackets show where the next round can land. The pistol stays accurate on the move, the SMG opens up during a burst, and the Veil Scout settles as you stop. In cover, drag COVER to preview a landing and its firing angles. Release to move or drag back to center to stay.

## Stealth rewards

The contract fee, approach bonus, completion XP and contract reputation use the same scale. Ghost pays 100% for leaving unseen with no combat, alarm or discovered body. An unseen run with only knockouts pays 90%. An undiscovered lethal takedown pays 75%. Being identified also caps the payout at 75%. A discovered unconscious guard pays 65%, and a discovered dead guard pays 60%. An alarm or sustained firefight pays 50%. Loot, action bonuses and one-time challenges pay separately.

While carrying a guard, approach a hiding place and read the ACT prompt before releasing. Beds and tables, closets and lockers, shrubs, and designated wall or railing spots offer different stash prompts. Each holds one body. DROP IN COVER leaves the body on the floor, where a guard can still find it. An exposed body can draw an investigator even after Wraith leaves the room. A guard checks the body, attempts to revive an unconscious colleague, and can warn the building by radio.

## Building security

Interrogate a guard to mark breakers, room light switches, alarm panels and any backup generator on every floor for the rest of the contract. While holding the questioned guard, use **KNOCK OUT** for a nonlethal takedown or **RELEASE** to let them go.

Use a wall switch to darken one room. Cut the main breaker to turn off normal lights, cameras, tripwires and powered alarm panels across the building. Guards must reach the breaker you tripped to restore the mains. An intact backup generator automatically powers security after 60 seconds of blackout. Main lights stay off until that breaker is reset.

Use **ACT** at any intact alarm panel to stop a sounding alarm. Another intact panel can raise it again. Cut every panel to disable the alarm line. Guards already searching continue their search.

Pause to check building lights, active camera feeds and the alarm. A paused camera shows its remaining loop time near the housing.

## Playing on PC

Move with WASD or the arrow keys while aiming with the mouse. Hold Shift to sprint or Alt to walk quietly. Left-click to fire. Scroll to swap weapons and hold Ctrl while scrolling to zoom. Press F to enter Dead Eye, click to mark targets, then press F to execute or Backspace to cancel. E uses the current interaction, V uses melee, and M opens the tactical map. The briefing's controls reference lists the remaining keys.

## Room rehearsals

Choose **Rehearse VIP rope** in Last Call or **Rehearse Hospital Records** in Do No Harm from the briefing or debrief. The rooms use the contract geometry, patrols, civilians and equipped weapons. The pause screen lets you replay the room or leave with your campaign checkpoint intact.

During the contract, a guard who identifies Wraith, a camera sighting, a report or an alarm can appear in the debrief with a time, location and suggestion for the next attempt.

## Rehearsing Cold Row

Choose **Rehearse server aisle** on the Cold Row briefing or debrief to start beside the racks with the access token. Plant the tap on C-14. **Replay aisle** in Pause returns you to the entrance with fresh guards and ammunition. Practice uses a separate inventory and preserves your campaign checkpoint.

## Phone measurements

Open `game/?deviceTest=1` on the phone. Play a quiet room, trigger an alarm, change floors, retry a checkpoint and resume after locking the screen. Pause and choose **Save device measurements** to download the local JSON. It records rendered-frame intervals during play (quiet, search/combat and alarm), separate samples around crowds and transitions, touch-to-render timing, floor changes, page visibility, available JavaScript heap readings and resource failures. Touch-to-render measures the browser callback through completion of the drawing code. Hardware input delay and display latency require a device recording.

## Touch playtests

Install the Node 22.12+ test dependency once with `npm ci --prefix tools/playtest`. The runner uses installed Chrome, Chromium or Edge and serves the checked-out game on a temporary loopback port.

The five-job GitHub Actions workflow is provided in `tools/playtest/github-workflow.yml`. To enable it, install it at `.github/workflows/playtests.yml` with an account authorized to write workflows. Run `npm --prefix tools/playtest test -- all` for the equivalent local build check. It first checks the device recorder, material audio and loot, the auction cycle, witness reports, movement and paired poses, all nine lessons and the practice range. It then plays training lessons 1, 4, 7 and 8 and attempts every registered campaign contract on each supported approach. Raid supports Rampage. Each attempt gets its own profile. Contract setup selects the briefing, then browser touch events drive deployment, movement, HUD actions and combat. A contract passes only when its debrief awards the requested approach. A failed attempt records the objective, position and screenshot and makes the command exit nonzero.

Use `npm --prefix tools/playtest test` for training checks and the four lesson replays and the Kill House walkthrough or pass individual scenarios such as `tr7` and `grid/ghost`. Contract approach IDs are `ghost`, `ko`, `hunter` and `loud`. Set `HP_BROWSER` to choose a browser executable, `HP_BASE_URL` to test a hosted build, `HP_TEST_SECONDS` to override the contract timeout, or `HP_TEST_OUTPUT` to choose the failure screenshot folder. Set `HP_TEST_REPEAT=3` to run each selected route three times, each in a fresh browser profile. A contract passes only when its debrief awards the requested approach.
