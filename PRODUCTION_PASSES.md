# Hollow Point production passes

## 2026-12-15 · Build 0.42

### Changes and critique

- Rebuilt the guard rig and portrait in Blender. The new upper-body walk and sprint match the lower-body stride. Wraith pivots, shifts weight during turns, settles after braking and leaves temporary wet footprints. The old local guard art remains in `art/guard-rig40`.
- Added a choice between two specialties per kit. Six abilities use three ranks and retain their cooldowns, counters and selection in checkpoints. Earlier career mastery carries over. The new effects stay out of training and Circuit.
- Added Paper Orchids and Late Edition. The optional press pass affects the start and tasks in Late Edition. A second decision determines who gets the photograph. Story callbacks appear in Dead Freight and Last Train.
- A continuous-input run of Back Pay reached the debrief in about twelve seconds. Some radio lines arrived after the task they described. Their wording now works on faster runs.
- During visual review the memorial table covered its wreath and a solid wall obscured the press rollers. Both now render on their own furniture surfaces. Reviewed petals, moving newsprint and hanging photographs in-game.

[After Hours gameplay preview](tools/playtest/evidence/build-042/After%20Hours.mp4) · [Guard poses](tools/playtest/evidence/build-042/guard-poses.png) · [Movement](tools/playtest/evidence/build-042/movement.png) · [Runner specialties](tools/playtest/evidence/build-042/runner.jpg)

The silent 10-second preview uses four staged in-game shots with keyboard input and a fixed 30 fps capture clock. It does not measure real-time performance.

### Verification

```powershell
node tools/playtest/run.cjs specialties field-kits kinetics scene-art poses stride motion traverse patrol menus waypoints desktop campaign-board careers debrief story-reader portrait-controls cartography layout challenge-rules economy stealth-pay
node tools/playtest/afterhours.cjs
node tools/playtest/night-shift.cjs
node tools/playtest/circuit.cjs
```

All 22 selected scenarios passed. Both After Hours paths passed, including recovery of the optional press pass from a saved checkpoint. Night Shift and Circuit passed. The model validator checked 20,944 visible poses. The mission fixtures move the player to interactions to test consequences. Physical phone performance and human difficulty testing remain open.

### Next review

Play both Late Edition layouts with continuous controls. Review objective readability near the presses and the pace of dialogue in short runs. Compare how often specialties trigger under ordinary play, especially in contracts with few intermediate objectives. Review movement and animation on small displays.

## 2026-12-15 · Build 0.41

### Review and changes

The first desktop and phone captures showed crowded status labels, a dark first alley, and an empty space under the briefing. The upgrade adds clearer health and damage feedback, a choice of field kit, route notes, a rebuilt Wraith suit, and new lighting and surface details. The opening ledger now gives Juno a personal reason to send Wraith after it.

The campaign and competition reviewers then played each other's work. Their feedback led to changes to relay lettering, camera edges, starting positions and briefing copy. A narrow-screen test caught the bottom menu row clipping with a saved game. A route test caught the saved plan losing visited waypoints. Both now have regression tests.

[Title](tools/playtest/evidence/build-041/title.jpg) · [Opening](tools/playtest/evidence/build-041/first-run.jpg) · [Night Shift](tools/playtest/evidence/build-041/night-shift.jpg) · [Briefing](tools/playtest/evidence/build-041/briefing.jpg) · [East Basin](tools/playtest/evidence/build-041/pay-office.jpg) · [Circuit](tools/playtest/evidence/build-041/circuit.jpg)

### Verification

Run from the project root with the browser test dependencies installed in `tools/playtest`. The tests use separate browser contexts.

```powershell
node tools/playtest/run.cjs waypoints field-kits scene-art cartography menus motion
node tools/playtest/night-shift.cjs
node tools/playtest/circuit.cjs
node tools/playtest/run.cjs desktop menus careers campaign-board debrief layout story-reader portrait-controls touch-aim gates challenge-rules stealth-pay economy visuals effects motion stride tr1
```

- All six final integration checks passed, including recovery of new and legacy checkpoints and five viewport sizes with Resume visible. The earlier 18-scenario regression run passed. The two sets overlap.
- Night Shift passed all six contracts across two paths, with persistence and Aurora unlocks. The fixture checks map reachability and moves to interactions directly. It does not measure encounter difficulty.
- Circuit completed full relay routes on all three courses with simulated movement. Rematches, local records, expiry and return to career passed.
- The model pipeline verified 20,776 visible poses including the updated 3,304 Wraith poses. The earlier raw Wraith frames are in the ignored local art directory.
- The local launch check used story scenes enabled for Campaign and Night Shift. Phone checks used browser emulation.

### Next review

1. Play the Night Shift chapters using continuous movement under normal game rules. Track time to the first decision, avoidable restarts and confusing objectives.
2. Compare the cost of Runner against Anchor on long and short contracts. Check all eight ending combinations for consistency with prior choices.
3. Measure frame times in the rain and in crowded interiors on a physical phone when one is available. Check reduced-motion and low-quality settings again after any change to lighting.
