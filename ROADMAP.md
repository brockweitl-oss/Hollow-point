# Hollow Point: improvement plan

State at build 0.25. Ordered inside each section by how much it would change the game per unit of work.

## 1. Missions and maps

1. **Hand-authored options per room.** Each contract is a sandbox: you start as Ghost and your actions move you one way along Ghost, Knockout, Hunter, Rampage. The options per problem (way in, alarm, lights, guards, each objective, way out) are generated from what is on the map. Next is writing them by hand per room with named places ("the kitchen service door", "the VIP window") and Hitman-style set pieces unique to each map (a chandelier to drop, a drink to spike, a fuse to blow during the speech).
2. **Real entry choices.** Add climbable windows, skylights, roof hatches and sewer grates as marked entry points, so "enter through this window" is a real choice on every map. Today entries are doors, rappel anchors and one floor-vent pair per level.
3. **Realistic layouts, map by map.** Rebuild each floor plan from a real reference for that kind of building (penthouse, container pier, metro station, nightclub, hospital ward, casino floor, cliff villa, yacht decks): corridors that lead somewhere, toilets, stairwells, staff areas, plant rooms, believable furniture. Order: the Meridian club, the docks, the hospital, then the rest.
4. **Vents on every level.** The tower and audit start floor and all three yacht decks have no vent pair; add them by hand.
5. **Yacht art.** Deep Water still borrows the docks art set.
6. **Mission requirements on screen.** The briefing now lists what fails a contract. Add the same line to the pause screen and show the live count for limits (alarms used, time left).
7. **Difficulty by play, not by numbers.** The audit ratings came from counts and rules. Each contract needs a full hand playthrough per approach, then tuning.

## 2. Stealth and guard AI

1. **True knockouts.** A "knockout" today is the existing silent takedown. Make unconscious guards a separate state: they can be woken by a colleague, and a woken guard raises the alert.
2. **Guards carry and report bodies.** A guard who finds a body calls it in, then drags it out of the way and stands over it.
3. **Lights back on.** Rattled guards use wall switches to relight rooms; shot-out lamps stay dark.
4. **Reinforcements that sweep.** Squads arriving on an alarm fan out toward the search ring instead of walking straight to the last sighting.
5. **Hands-up surrender art,** and a use for a surrendered guard: interrogate for a keycode or patrol routes.
6. **Disguise depth.** Rank-restricted zones, officers who see through it.
7. **Civilians as witnesses** on every public map, not only the club, hospital and casino.

## 3. Combat and controls

1. **Feel pass on a real phone:** cover slide distance, lean speed, pop timing, dead-eye tap sizes, camera zoom (the hero reads small).
2. **Blind fire from cover** and a visible "flanked" warning when a guard gets an angle.
3. **Weapon identity.** Distinct recoil, reload rhythm and audio per gun; shotgun door breaching; a silenced sniper for the Hunter approach.
4. **Gadgets per approach:** tranquiliser darts and a sleep-gas canister (Knockout), a camera jammer and lockpick (Ghost), tripmines and breaching charges (Rampage).
5. **Hit readability:** kills in the dark are hard to see; add a short rim flash and a kill confirm.

## 4. Progression and loot

1. **Approach mastery.** Completing all four approaches on a contract unlocks a cosmetic or a unique weapon; a board in the safehouse shows the ticks.
2. **Class trees tied to approaches** (Ghost, Enforcer, Hunter), with a capstone each.
3. **Loot economy pass.** The first guard can drop a 400-gold bar; stacking raised bag capacity a lot. Rebalance prices, drop rates and stack sizes together.
4. **Stack splitting** in the backpack, and a "use from stack" quick slot.
5. **Safehouse cleanup:** eleven tabs is too many; merge into four.

## 5. Onboarding and interface

1. **A practice range** in the safehouse for cover, dead eye, takedowns and body hiding.
2. **Explain every button and chip once,** in context, the first time it matters.
3. **Portrait layout,** left-handed and twin-stick checks with the backpack open.
4. **Furniture reads as obstacles:** stronger contact shadows and edge highlights.

## 6. Presentation

1. **Audio pass with headphones.** No sound in the game has been heard by the builder. Check levels, replace weak clips, add approach stingers.
2. **Character portraits** for the handler and targets in the briefing and subtitles.
3. **Animation:** hands-up, carry-body, window climb, vent entry.
4. **Performance on mid-range phones:** measure, then cut particle and lighting cost where needed.

## 7. Testing

1. **A bot that plays each contract** along each approach's steps, so difficulty and step logic are checked on every build.
2. **Touch-mode versions** of the scripted checks, and a real-device smoke test list.
