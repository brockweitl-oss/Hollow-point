# Hollow Point roadmap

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

State at build 0.35. Each item of the improvement plan is marked DONE, PARTLY or OPEN from what is in the code and the playtest fixtures at this build, not from earlier notes. The release notes for builds 0.29 to 0.32 follow the status list.

## Status of the improvement plan

### 1. Missions and maps

1. **Hand-authored options per room.** PARTLY. The ten story contracts have named alternative passages and room-specific briefing options; Provenance, Cold Row and Whiteout are authored by hand. Rooms that hold no objective still use generated options.
2. **Real entry choices.** DONE. Every story contract has a named second way in (skylight, service hatch, drain grate, culvert, kitchen, ward, loading and study windows, laundry chute, galley hatch), and windows can be broken or cut (moves.js).
3. **Realistic layouts, map by map.** PARTLY. Club, docks and hospital have had a first layout pass. The other floor plans have not been reviewed against building references.
4. **Vents on every level.** DONE. Every level of all fourteen contracts has at least one vent pair.
5. **Yacht art.** DONE. Deep Water has its own briefing image and four deck fittings.
6. **Mission requirements on screen.** DONE. Pause shows live panels, alarms used against the limit and time left.
7. **Difficulty by play, not by numbers.** PARTLY. Targeted input runs earned all four Cold Row marks and loud clears of Provenance and Whiteout. The general touch controller earned 4 matching debriefs from 53 attempts, so most ratings are still estimates.

### 2. Stealth and guard AI

1. **True knockouts.** DONE. Unconscious guards are a separate state and a colleague can wake them.
2. **Guards carry and report bodies.** DONE. Bodies are called in and a free guard is sent to move them (room jobs in security.js).
3. **Lights back on.** DONE. Guards use wall switches; shot-out lamps stay dark.
4. **Reinforcements that sweep.** DONE. Search stays inside a shrinking ring; sweep teams and kill squads come only while an alarm is on. Since 0.33 a kill squad uses the entrance farthest from the player, never within 8 tiles of him or beside the stairs he is on.
5. **Hands-up surrender and interrogation.** DONE.
6. **Disguise depth.** DONE. Rank matters in restricted rooms and officers see through it.
7. **Civilians as witnesses on every public map.** PARTLY. Metro, club, hospital, casino, Provenance and Whiteout have civilians. Tower, docks, audit, Burn, villa, yacht and Cold Row have none.

### 3. Combat and controls

1. **Feel pass on a real phone.** OPEN. Only desktop Chrome with a touch viewport has been used.
2. **Blind fire from cover and a flanked warning.** DONE.
3. **Weapon identity.** PARTLY. Shotgun shells and door breaching and the suppressed scout rifle exist. Per-gun recoil, reload rhythm and audio have not been checked by ear.
4. **Gadgets per approach.** DONE. Darts, sleep gas, jammer, lockpick, mines and breaching charges all have effects.
5. **Hit readability.** DONE. Hit flashes and a kill confirm.

### 4. Progression and loot

1. **Approach mastery.** DONE. Mastery board and the Midnight Citation cosmetic.
2. **Class trees tied to approaches.** DONE. Hunter loadout with its own tree and capstones.
3. **Loot economy pass.** PARTLY. Guard drops and valuable stacks have tighter limits. Prices have not been rebalanced as a whole.
4. **Stack splitting and a quick slot.** DONE.
5. **Safehouse cleanup.** DONE. Thirteen tabs sit under four main sections.

### 5. Onboarding and interface

1. **A practice range.** DONE. Range with repeatable combat and stealth bays, plus nine lessons.
2. **Explain every button and chip once.** DONE. First-use hints in the tip bar, including FINISH the first time it is offered. On Glass Ceiling the coach line holds the tip bar until the rappel, so other hints wait.
3. **Portrait layout, left-handed and twin-stick checks.** PARTLY. Portrait and mirrored controls exist. They have not been checked on a handset with the bag open.
4. **Furniture reads as obstacles.** DONE. Contact shadows.

### 6. Presentation

1. **Audio pass with headphones.** OPEN. Recorded footsteps, score cues and ambience are in; nobody has listened on headphones.
2. **Character portraits.** DONE. Juno and target dossier art.
3. **Animation.** PARTLY. Surrender, rope, window and vent poses exist. Carried-body art per guard type is missing.
4. **Performance on mid-range phones.** PARTLY. The device recorder exports timings; no physical handset has been measured.

### 7. Testing

1. **A bot that plays each contract.** PARTLY. The touch controller plays every contract and approach, but rarely finishes with the intended mark.
2. **Touch-mode checks and a device smoke list.** PARTLY. Eleven scripted fixtures and four touch-played lessons (1, 4, 7, 8) pass; 15 of 15 at this build. The device list in this file has not been run on a phone.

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
- Guards and dogs plant their feet at obstacles. Their animation and footstep cues follow the distance they actually move.
- The portable playtest runner includes stride, patrol and traverse scenarios for these transitions.

## Prototype build 0.31

All four Provenance debrief marks were earned through real inputs. The Hunter run finished in 1:27 with one guard death, three shots and zero alarms. The portable replay uses the west curb for this approach. Device measurement exports now separate crowded scenes and the first second after floor, viewport, checkpoint and visibility changes.

## Prototype build 0.30

- Wraith's gait follows distance traveled. Paired moves account for victim size, nearby walls and the available landing. The movement fixture exercises guard, officer and heavy contacts in eight directions. Thumb ownership, retained aim, manual fire and competing ACT prompts have dedicated checks.
- Guards and civilians record recognition, shouts, reports and recipients. Pause shows the current witnesses. The debrief explains the awarded approach alongside factual outcomes. Retry restores witness knowledge and concealed bodies.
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
