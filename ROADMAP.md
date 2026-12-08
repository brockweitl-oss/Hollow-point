# Hollow Point roadmap · prototype build 0.40

## Current status

The default regression covers 43 scenarios in desktop and phone-size Chromium. The contract repeat runs use fresh profiles and check the grade on the debrief. The camera audit includes all 27 registered mission definitions. The sprite check passed 42 sheets, 535 atlases and 22,264 visible poses.

### Missions and maps

1. **Hand-authored options per room — PARTLY.** Contracts have named passages, encounters and set pieces. Provenance adds auction appointments, rafters, a staffed security desk and scripted accidents. Cold Row pairs a lane-holding rifleman with a radio guard who crosses between the racks. The same aisle and C-14 objective are replayable from the contract briefing and debrief. Some non-objective rooms still rely on generated options.
2. **Real entry choices — DONE.** The ten original story contracts have named alternative entries. Ropes, windows, hatches, drains and grates provide traversal choices.
3. **Realistic floor plans — PARTLY.** Club, Docks and Hospital received layout passes. Metro now has public toilets, a staff room and a plant room. Yacht has two lower-deck heads. The layout regression verifies the new rooms, aligned stairs, arrivals, actors, objectives and exits on Metro and Yacht. Other contracts still need the same review.
4. **Vents on every level — DONE.** All 29 floors across 16 non-training missions and modes have a reciprocally linked, walkable vent pair.
5. **Yacht art — DONE.** Deep Water has a briefing plate, deck fittings and furnished heads.
6. **Mission requirements on screen — DONE.** Pause shows relevant alarm, panel and timer conditions.
7. **Difficulty by play — PARTLY.** Tower, Cold Row and Whiteout have three verified runs each for Ghost and Rampage. Docks has repeated Rampage wins, some using checkpoint retries. Its Ghost route and the full campaign difficulty calibration remain open.
8. **Casino ledgers — DONE.** Both the code and stolen keycard authorize the vault. Three input-driven checks per route opened the doors, recovered the ledger and reached the loading dock.

### Stealth and guard AI

1. **Knockouts — DONE.** Guards can wake an unconscious colleague.
2. **Guards carry and report bodies — DONE.** Guards report discoveries, and a free guard can move a body.
3. **Relighting — DONE.** Guards use wall switches to restore room lighting. Destroyed lamps stay dark.
4. **Reinforcement sweeps — DONE.** Responders search around the reported location, and alarm squads select an entrance away from Wraith.
5. **Surrender and interrogation — DONE.** ACT can question a surrendered guard or hostage. Intel reveals patrols, and eligible carriers provide access.
6. **Disguise depth — DONE.** Staff access depends on rank. Officers and the museum’s staff challenges can expose Wraith.
7. **Civilian witnesses on public maps — DONE.** Twelve of the 13 graded contracts deploy civilians who can witness and report incidents. Cold Row is a restricted data centre with no civilian actors.
8. **Camera placement — PARTLY.** The scanner checks coverage and a direct shot at the mounted housing. Four placements need review on Docks, Burn, Tower and Audit. [Coordinates and method](CAMERA_AUDIT_0.39.md)

### Combat and controls

1. **Feel pass on a real phone — DONE.** Played on a handset at 0.39; the pacing rebuild in 0.40 came out of that session.
2. **Blind fire and flank warnings — DONE.** Wraith can fire from cover and receives a flank warning. During a transfer the preview traces the route, marks the landing and shows available peeks. Returning the swipe to center cancels.
3. **Weapon identity — PARTLY.** All 13 base weapons have distinct measured cadence, kick and dry reload time. The fixture also fires all eight uniques and checks Veil Scout’s suppressed shot and delayed bolt ejection. Shotgun door breaching and shell-by-shell reloads are implemented. The touch and mouse sights project the next shot’s actual spread and recoil. Walking sidearm shots, sustained SMG bursts and planted Veil Scout shots are tested at the muzzle. Listening on headphones remains open.
4. **Gadgets per approach — DONE.** Darts, sleep gas, a camera jammer, lockpick, mines and breaching charges have gameplay effects.
5. **Hit readability — DONE.** Rims mark hits, and a separate cue confirms a kill.

### Progression and loot

1. **Approach mastery — DONE.** The board records contract approaches and completing all four unlocks the Midnight Citation cosmetic.
2. **Class trees tied to approaches — DONE.** Wraith’s loadouts have their own skill trees and capstones.
3. **Loot economy — DONE.** The seeded simulation covers all 14 campaign rosters. Each clean fee exceeds estimated proceeds from a whole roster by at least 20%. First-contract drops and weapon tiers meet the tested targets. Existing wallets, unstamped weapons, sale paths and checkpoint coin settlement have regressions. [Before and after tables](ECONOMY_0.39.md)
4. **Stack splitting and quick slot — DONE.** Splittable stacks and the BAG quick-use action are implemented.
5. **Safehouse cleanup — DONE.** Four main sections group the 13 safehouse tabs.

### Onboarding and interface

The campaign board separates the 11 story contracts from the three independent jobs. The story archive recovers earned scenes on older saves, and replaying the prologue preserves the field checkpoint. Settings and training keep their navigation visible in both phone orientations. The debrief offers separate actions to replay the completed contract and open the next briefing.

1. **Practice range — DONE.** The range offers repeatable combat and stealth practice alongside nine standalone lessons.
2. **First-use controls — PARTLY.** Thirteen named first-use hints and the contextual lessons explain core touch actions, including finishers. Delivery for every HUD chip still needs a replay.
3. **Portrait, left-handed and twin-stick layouts — PARTLY.** The browser checks cover mirrored controls, twin-stick input, portrait briefings and the armory and market cards at 844×390 and 390×844. Physical-handset usability, including the open bag, remains open.
4. **Furniture contact shadows — DONE.** Baked floor and prop layers establish contact at gameplay scale.

### Presentation

1. **Audio pass on headphones — OPEN.** Recorded effects, approach stingers and ambience are implemented. A headphone listening pass still needs evidence.
2. **Handler and target portraits — DONE.** Juno and the targets have briefing or dossier art.
3. **Character and traversal animation — PARTLY.** Surrender, rope, window, vent and carried-body clips are implemented. Thirteen enemy sprite sets have their own carried atlas. Guard, heavy and shield carry/drop registrations match within one pixel in phone-size tests. Visual review across the remaining enemy models and physical devices is still open. [Carry screenshots](tools/playtest/evidence/carry-0.39)
4. **Mid-range phone performance — PARTLY.** The recorder exports timings. Sustained performance and thermal measurements on physical hardware are outstanding.

### Testing

1. **Contract bot on every approach and build — PARTLY.** Tower and Whiteout earned Ghost and Rampage in all three fresh profiles per route. Docks Rampage earned 3/3 following a rifle pickup correction, and its alternate exit passed a checkpoint retry. Docks Ghost earned 0/3. Cold Row earned 3/3 on both routes after the controller verified vent arrivals and used Shadow Step on the exposed return trip. The full matrix is opt-in. A workflow template exists under tools/playtest, and automatic per-build execution is still open.
2. **Touch regression and physical device smoke tests — PARTLY.** The default suite covers 39 scripted fixtures and four touch-played lessons. It verifies 48 stair transfers, weapon handling, card layouts, carry/drop and camera coverage. Portrait checks cover mirrored controls, two-finger actions, target separation, and orientation-specific layout edits. Physical phone and headphone sign-off remain open.

## Build history

## Prototype build 0.40

The campaign is now one chain of 46 contracts: the fourteen story contracts in their old order with 32 side jobs between them (dead drops, recon, contract hits, sabotage and retrievals on the eight existing maps, in `game/js/jobs.js`). Contracts open strictly in order. `game/js/pace.js` loads last and holds the ladder.

- One unlock per contract on its first clear, 40 in all: Dead Eye, the Fence, finishers, the second weapon slot, the Quartermaster, flashbangs, the workbench, each loot tier, night vision, each weapon mod slot, specialisation, smoke, grab, kit slots, frag, the dive, the black market, charms, the signature ability, darts, the Board, gas, thermal, the bypass tool, Veteran and Nightmare, mines, the jammer, charges, the endless siege, and legendary weapons last. Contracts with no unlock pay a bounty.
- One new stock item per level, 28 in all: each gear piece and each weapon model. Levels cost 800 XP plus 300 a level and XP gains are 60% of before.
- Opposition arrives one type per named contract: bodyguards only at first, then riflemen, cameras, alarm panels, officers, strikers, heavies, tripwires, shields, marksmen, grenades, medics, hunters, drone operators and smoke pushes. Before its introduction a type is downgraded or removed, and cameras, tripwires, panels and response squads are absent. The first chapters also run a thinned garrison with slower-noticing guards and softer hits.
- Gear has three marks (40%, 70% and 100% of its effect) bought one at a time and gated by level. Weapon tiers are reached in five paid tuning steps. Fees, approach awards and challenge bounties are about two fifths of 0.39 in the paced game.
- Training is one map, the Kill House: ten basic rooms in a chain, ten advanced rooms that open as their mechanic is earned, and eleven opposition arenas that open as each type is met. Lessons tr1 to tr9 are gone; alarms, power, traversal and sleep gas are not yet re-homed in it.
- `game/js/feel.js`: a directional warning wedge, a short slow-motion reflex window before a first sighting counts, real noise rings with a mark on each guard who heard, tracked guards shown through walls for twelve seconds, vision cones drawn at the reach guards really have, Dead Eye refunds and clean-room pay for unseen kills, and tells for reloads, grenades, flank and push calls and squad entrances.
- A quiet minute with progress behind it saves a checkpoint between objectives.
- The mouse wheel swaps weapons; Ctrl or Alt with the wheel zooms.
- Dogs and dog handlers are removed from the game, the art and the tools. `nodogs` fails if one returns.
- A save from before this build restarts once. The old save is kept on the device under `hp_profile_pre040`.

Pacing is off in automated browsers unless the address has `?pace`, so the existing fixtures run the contracts as written. New fixtures: `pace`, `jobs`, `feel`, `wheel`, `nodogs`, and `killhouse` in place of the four lessons. Balance numbers on the ladder are first estimates and have not been played through by hand.


## Prototype build 0.38

Wraith wears a fitted graphite field suit with a low zip collar, close harness, knee and elbow protection, and his existing compact night optics. Removed the two flared cloth panels from his Blender rig and the trailing silhouette copies from fast actions. The eight-facing animations, standalone fallback atlases and both Wraith portraits come from the revised model. When rebaking into an old frame directory, run the hero render with `--force` to replace the coat-era source PNGs.

## Prototype build 0.36

- Linked stair tiles form one directional flight, with a landing, recessed treads, handrails, an open throat and a painted stair sign on clear approaches. Rooftop hatches open onto the steps. ACT uses the authored connector name for ladders and shafts. The stairs fixture checks 48 footprints and both directions of travel.
- Briefing, tactical map and minimap share distinct markers for up, down and same-floor passages. Floor selection preserves focus and scroll. Room labels yield to navigation markers, and unexplored connections stay concealed on the field maps.
- Contracts show the insertion plan and floor count in the safehouse. The briefing keeps Deploy in reach on short landscape screens, and Pause identifies the active mission and floor.
- Metro boarding strips align with train doors. Clinical bed bays, industrial machine bases and gaming and exhibit surrounds identify rooms at gameplay zoom. Street exits have thresholds and reflectors, with helipad markings reserved for roof pads.

## Visual audit and prototype build 0.34

The inventory covered 697 raster assets. All 521 authored animation atlases pack into 40 mobile sheets. The checker decoded 21,368 pose cells and found visible pixels within the correct frame bounds in every case. The largest texture dimension is 4,094 pixels. Original Blender geometry and eight-way poses remain the character source. All 18 character families received a material pass. Ground contact, shoulder movement, civilian gait and sprite opacity now follow the actor more closely.

The environment audit rendered 26 maps and 52 floors, checked 1,095 prop placements and 465 shootable lamps, and restored the authored tower control desk. Wall edging, furniture contact shadows, floor materials, stair treads and broken lamp sockets received detail passes. Flicker is occluded by architecture. Smoke, gas, residue, shell casings, fragments and sparks use distinct silhouettes and lighting.

Provenance, Cold Row and Whiteout use original briefing plates and matching story crops. The title art preserves Wraith's face beside the menu. Portrait briefings now scroll in reading order. Portrait story panels follow the reveal, and reduced-motion mode holds the art still. Existing touch controls have glyphs and a high-contrast backing. Training descriptions use sentence case.

Repeat the pose audit with `python tools/b3d/check_sheets.py` and the phone-size browser checks with `node tools/playtest/run.cjs visuals effects poses materials`. Scene captures sample a camera position on each floor. Physical handset contrast, thermal performance and OLED shadow detail remain unmeasured.

### Fixes in 0.33

- Kill squads and sweep teams pick the farthest valid entrance (declared entry, mission start, exit, scripted arrival point, or a stair on another floor), 8 tiles clear of the player, and never the far end of the stairs he is standing at.
- Lockdown stragglers: when nobody has gone down for 20 seconds every survivor paths to the player, and one with no route is brought back in through a door.
- Checkpoint retry moves any armed guard that would stand within five tiles and in sight of the player. Ropes placed before the checkpoint stay. Untouched is refused after a checkpoint death (already in 0.29).
- Stairs prompts name the destination floor (STAIRS DOWN, TO VAULT LEVEL).
- The status stack under the objective line (alarm, power, countdown, boss bar, approach tier, banner) is laid out row by row, so none overlap at 844x390.
- A side objective or alternative objective point now beats a locker or alarm panel prompt that shares its spot. Movement prompts already lost to objectives.
- Checked and found working: club and casino keycards, world and map markers for the hospital photo, casino cashbox, metro dead drop and yacht radio, emptied containers showing no prompt, safe and hack progress bars.


## Prototype build 0.32

- Wraith accelerates and brakes through stick changes. Walking and running advance the leg animation with ground travel.
- Window crossings meet the pane before it breaks. Ledge movement follows the direction of travel, and pulling onto a perch preserves height through the transition.
- Guards plant their feet at obstacles. Their animation and footstep cues follow the distance they actually move.
- The portable playtest runner includes stride, patrol and traverse scenarios for these transitions.

## Prototype build 0.31

All four Provenance debrief marks were earned through real inputs. The Hunter run finished in 1:27 with one guard death, three shots and zero alarms. The portable replay uses the west curb for this approach. Device measurement exports now separate crowded scenes and the first second after floor, viewport, checkpoint and visibility changes.

## Prototype build 0.30

- Wraith's gait follows distance traveled. Paired moves account for victim size, nearby walls and the available landing. The movement fixture exercises guard, officer and heavy contacts in eight directions. Touch players drag AIM to set a firing direction while moving independently. The trigger engages on a visible hostile in range and releases when the sight leaves it. Regression checks cover touch cancellation, cover transfers, manual desktop fire and competing ACT prompts.
- Guards and civilians record recognition, shouts, reports and recipients. Visible witnesses show whether they saw Wraith or received a report. A radio windup shows its actual progress, including interruptions. The live feed and Pause explain what is keeping the search active. The debrief explains the awarded approach alongside factual outcomes. Retry restores witness knowledge and concealed bodies.
- Provenance runs a public bidding cycle. Guests raise paddles, a porter carries the catalogue, and the target's appointment changes the bodyguard's post. A lockdown interrupts the auction. Cold Row marks the cage return and stairs. Whiteout identifies its landings and routes to the street.
- Recorded footsteps respond to surface and room acoustics. Doors have a latch sound, radio traffic has a separate click, and restored power has its own cue. Intact glass has paired safety marks. Stair and exit fittings remain readable in a blackout.
- Take All first uses immediate supplies and existing stacks, then considers value per slot. Fence surplus sales reserve goods for open orders. Weapon mastery follows the weapon that fired a lethal round. Additional contract rewards and achievements sit behind expandable summaries.
- The renderer builds static floor art when a floor first appears, including through scout openings and during transitions. The optional device recorder runs through the normal game and exports from Pause. The twelve build fixtures passed, including the four touch-played lessons and 72 rendered contact pairings. Physical-handset timing and listening tests remain open. See README.md for the procedure.

## Prototype build 0.29

### Missions and movement

Provenance, Cold Row and Whiteout each support briefing, objective completion and extraction. On the museum map the balcony shove uses the ledge on either side. On Cold Row the entrance marker and locked-cage escape hint point to usable routes. Whiteout retains the police clock across checkpoints. The ledger and the recorded testimony unlock an alternative ending at the phone. In Provenance a porter pass opens the staff corridor, restoration and receiving. The security room remains restricted. The ten earlier story contracts have named alternative passages, room-specific briefing options and an interactive fixture. The club, docks and hospital have revised service spaces. The hospital has a ward shortcut. Campaign floors now have paired vents. Deep Water has a new briefing image and four deck fittings.

Movement checks cover both ends of ten passages, objective priority on ACT, rope restoration, entrance clearance and stairs direction. Rope ascent and vent travel have visible intermediate poses. The player can use an available objective even where its radius overlaps a movement action.

Still open: author alternatives room by room beyond the current named objective rooms, and review the remaining floor plans against building references. The current edits to the club, docks and hospital are a first layout pass.

### Guards, combat and stealth

Guards can report and move bodies, use wall switches and sweep from reinforcement entry points. Surrender supports interrogation for a code or patrol information. Unconscious guards can wake. Disguise rank matters in restricted rooms and officers can identify an impostor. Witnesses have been added to public maps. Ghost can be recovered after an alert once every guard who knows has been silenced, exposed bodies have been hidden and the search subsides. Light inspections and guards with better hearing vary repeat visits.

The combat pass includes directional blind fire from cover, a flanked warning, hit flashes, the suppressed scout rifle, individual shotgun shells and door breaching. Darts, jammer, lockpick, mines, breaching charges and sleep gas have usable effects. Relevant fixes include alarm-only kill squads, arrivals clear of stairs and the player, surviving raid stragglers, retry award eligibility, casino and club keycard access, the Burn charge position, empty safes, glass, disguise transparency, hack progress, banner collisions and marked side objectives.

### Training, progression and interface

Training has nine hand-built lessons, completion ticks and a prompt after the prologue. Lessons award no campaign currency or completion marks. The range has repeatable combat and stealth bays. All nine lesson scripts and their 59 gates were checked. Browser touch inputs cleared lessons 1, 4, 7 and 8, including all thirteen guard arenas.

The safehouse has four main sections. The mastery board reads existing marks and unlocks the Midnight Citation cosmetic. Wraith's loadouts include Hunter with its own skill tree. Backpack stacks split. Assign a consumable in the bag, then hold the existing BAG chip to use one unit in play. Regular guard drops and valuable stacks have tighter limits. Portrait play is available and the action controls mirror for left-handed play. Furniture has stronger contact shadows. First-use hints for night vision, torch, laser, swap, stance, prone, signature, settings, map, bag, utility and reload use the existing tip bar and honor Tips Off.

### Animation, sound and device checks

The guard renderer resolves each pose directly, including surrender, takedown and finisher. The audit checks alpha and bounds on 21,368 poses across 521 atlases and 40 sheets. Every sheet dimension is below 4096 pixels. Touch-viewport checks exercised guard rendering on Glass Ceiling, Last Call and Provenance. These checks establish that the revised assets and clip selection work in desktop Chrome. Reproducing the original invisible guard on the reporting handset remains open.

Juno and the targets have dossier art. Approach cues use the recorded score. Rain uses the recorded ambience. Shot samples have peak control. The physical headphone mix and distinct carried-body art for every guard remain open.

On a mid-range phone, launch from both a fresh browser and a previously installed copy. Try the officer and heavy from behind and during a finisher. Flip between portrait and landscape in each handed layout with the bag open. Climb and descend the same rope, use a vent, and retry a checkpoint. Compare busy combat and quiet movement frame times, then listen for gunfire masking dialogue with headphones. Physical-device timing, input feel and listening remain open.

### Build verification

Run the legacy regression against port 8766. Run the portable touch tests using the commands in README.md. The prepared GitHub Actions workflow requires installation by an account with workflow-write permission. Once enabled, it runs the training suite and the four contract approaches separately. It checks the actual debrief mark and saves screenshots on failures. The scripted regression and the real-input contract tests measure different outcomes. The general-purpose touch controller still dies, stalls on objectives, or earns a different mark on many maps.

Targeted play verified all four Cold Row marks and loud clears of Provenance and Whiteout. Whiteout also earned Hunter through its alternate evidence ending. The general-purpose controller earned four matching debriefs from 53 attempts. The 21 legacy scenarios passed after the club and docks pickup adjustments. Continue targeted input runs for missing marks, then tune stealth and loud difficulty using their results. Physical-device and headphone checks are still pending.

### Difficulty estimates

Scores describe a starter loadout on a ten-point scale. They combine encounter observations from this build with earlier playthroughs. They are estimates, especially where the touch controller missed a transition. For missions with alarm limits, the loud score assumes the player still obeys the mission's failure rules.

| Mission | Stealth | Loud |
| --- | ---: | ---: |
| The Burn (guided prologue) | 3 | 4 |
| Glass Ceiling | 7 | 3 |
| Dead Freight | 8 | 8 |
| Closing the Books | 8 | 3 |
| Last Train | 8 | 5 |
| Last Call | 8 | 7 |
| Scorched Ledger | 7 | 6 |
| Do No Harm | 8 | 7 |
| House Edge | 9 | 8 |
| House of Glass | 7 | 4 |
| Deep Water | 8 | 3 |
| Provenance | 8 | 7 |
| Cold Row | 7 | 6 |
| Whiteout | 8 | 8 |
| Lockdown (wave raid) | — | 7 |

The prologue has a guided mixed route. Raid is combat-only. The nine lessons and practice range teach prescribed actions and have no approach grades.
