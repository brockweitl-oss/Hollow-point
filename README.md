# Hollow Point

A mobile top-down stealth shooter RPG for the browser. Vanilla JavaScript and Canvas 2D, no build step.

- `game/` is the playable game. Open `game/index.html` through any static web server.
- `tools/` holds the asset pipeline: Blender character rendering (`tools/b3d`), sprite packing, and art and audio helpers.

## Build 0.51 · Borrowed Names

In **Do No Harm**, meet May before leaving. Borrow her staff badge or give it to a family. A quiet shift earns a ride on the next assignment. Helping a family gives you 45 seconds of staff cover when you arrive. Losing cover while wearing a borrowed badge can cost the lender their job. Extract to keep the outcome.

Four decisions link the hospital to the casino, the villa to the yacht, the gallery to Cold Row, and Cold Row to Whiteout. Read **Extra goals** for meeting points and use the apartment phone to check on people you met. For a fourth ending, help a family, send the ledger and tape from the laundry phone in Whiteout, then take Juno’s call after the last mission.

**Missions → Extras → Expert challenges** unlocks after the first completed mission. Choose a daily challenge or earn a medal on any completed main mission. There are no checkpoints during an attempt. Missing a goal still lets you escape with your loot. Three different mission medals unlock the Ember coat in the apartment wardrobe. Daily challenges rotate at midnight UTC. Finish an existing checkpoint before starting a challenge.

On a phone, **Mission options** brings practice actions into view. Settings include larger text, configurable controls and a zero-flash setting. Reduced motion follows your device preference for the new scenery. To get the new offline pack, close other tabs running the game, reopen it online and check **Settings → Saves**.

## Build 0.50 · The way home

Glass Ceiling introduces Rosa and the lift. In each of the 13 following story missions, open **Extra goals** to find a local contact. Complete your main objectives and carry the optional document to unlock a last choice. Take the regular exit with everything, or exchange the original for a ride. The document can be collected on replay. If it is already on your wall, the contact remembers you and the ride is free.

Visit **Character → Apartment → Evidence** to see who helped you.

## Build 0.49 · Letters from the Missing

Open **Character → Apartment** to walk around the loft. Tap a room label or its furniture. On a keyboard use A and D to walk, E to use the nearest object and Escape to return. You can still start or resume directly from the main menu.

- In **Glass Ceiling**, look beside the piano, speak to Rosa in the pantry, and look beyond Payroll. You can still leave via the rooftop. The signed slip determines your next starting point whichever exit you use.
- **Extra goals** gives one clue per main mission. Play again for any missed letter. Bring home three to earn Harbor Blue. Visit **Evidence** to read them and **Phone** to accept help. The hospital visitor book opens a decision about where to shelter the families.
- Finish all 14 main missions and answer the apartment phone to choose an ending. The **Desk** offers New Game Plus in a separate save. You can switch back under Saved games.
- **Settings → Controls → Hide map and tips when safe** reduces clutter during quiet stretches. The map returns when an alert starts.

## Playing locally

On Windows with Node.js installed, double-click **Play Hollow Point.cmd**. Leave its console open while you play at [127.0.0.1:8137](http://127.0.0.1:8137/). The game is free. There is no account, checkout or paid tier.

1. Choose **Start story**. A returning player sees **Continue story** or **Resume mission**. The first playable scene teaches movement, crouching and reading a time card. You can skip it. Replay the longer prologue in **Missions → Extras → Story so far**.
2. **Missions** separates the main story, side missions and extras. Pick a mission to see its goals, map and optional challenges. In Glass Ceiling, take the drive. Leaving now opens the public gate and its cache at Pier 9. Collecting Ida’s slip from Payroll first starts Dead Freight inside Dispatch. The first successful extraction fixes the route for this career. Use another career to play the other outcome.
3. Quiet movement and objectives charge Wraith State. Tap WRAITH or press Y for six seconds. Balanced reduces visibility, Fast increases movement speed and Tough recovers health. Settings → Controls includes a Hide unused buttons switch.
4. Pause and open **Mission details** to see cargo at risk. The debrief lists what you kept. Review sales under **Character → Equipment**. Unique finds stay there until you claim them or confirm a sale.
5. In **Settings → Saves**, choose **Save game offline** and wait for **Offline game ready**. A compatible browser on HTTPS or localhost needs room for roughly 71 MB of downloads plus cache overhead. Return using the same browser and address. Export a career code before clearing site data. Import creates a separate career.

The development repository includes the production notes, automated tests and asset tools. The portable package contains the playable game and local launcher. To update the offline pack after a runtime edit, run **node tools/offline.cjs** from the repository root before testing or distributing it.

## Previous releases · 0.42

On Windows, double-click **Play Hollow Point.cmd** with Node.js installed. The launcher serves only the game folder on [this computer](http://127.0.0.1:8137/). Use the same browser and address to return to a career. Progress stored at other addresses stays there.

**After Hours** opens after Glass Ceiling. Use the debrief invitation, the Contracts board or the After Hours button in a main campaign briefing. Paper Orchids and Late Edition follow Juno and Wraith from Orchid Court to the Calder Post. Optional objectives change where the second contract begins and how the story ends. Each first clear saves that decision for the career.

**Specialties** are optional abilities that you choose in a contract briefing. Select a field kit, open Choose a specialty, then equip your choice. You can switch or unequip it before another contract. Both choices improve when the kit clears one and then three different contracts. A previous kit mastery counts toward that total.

| Kit | First choice | Second choice |
| --- | --- | --- |
| Balanced | Relay restores focus and reduces your signature cooldown after objectives. | Patchwork recovers health after objectives. |
| Runner | Tailwind grants a short burst of speed after a roll. | Flow restores focus as you travel on foot. |
| Anchor | Shelter recovers health when you stand still while injured. | Rebound restores focus after taking damage. |

**Night Shift** follows Ida Bell and twelve missing pay packets. Choose one of two contracts in each of three chapters. A successful extraction commits that choice for this career. The three choices lead to eight endings. Use a second career to explore another path.

**Circuit** has three timed courses. Tag two relays and return home, or risk the clock for a third. Space or Burst gives a short dash. Split times, a personal-best ghost and the top three scores stay local to the career.

**Field kits** change how Wraith moves and how much health he has. Balanced preserves class stats. Runner adds 15% movement speed at a cost of 20 maximum health. Anchor adds 30 maximum health and reduces movement speed by 13%. Win with all three to unlock the Aurora suit. A checkpoint retains the kit you used when you reached it.

**Waypoints** let you tap up to three places per floor in the briefing or on the map. Tap a numbered pin to remove it. The blue marker points to the next pin. Pins are notes, so a line between them may cross walls. Reaching a pin advances the live route and keeps your plan for a replay.

See [production passes](PRODUCTION_PASSES.md) for test commands and [screenshots](tools/playtest/evidence/build-042/) for the current build.

## Main campaign

As of 0.47 the campaign follows 14 main contracts. All 32 side jobs are optional. Chapter cards show the next objective, opposition and reward. Returning operatives keep their existing equipment, wallet, contract access and checkpoint.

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
