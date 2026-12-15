# Hollow Point production passes

## Build 0.50 · The way home

- Thirteen contacts offer a second departure after the main objectives, including the last wave of Lockdown. The apartment records the people who helped. Exchanging a first copy of a letter leaves it available on replay. A previously archived letter is never removed.
- Three Blender character variants use 192 new upper-body poses. Rebuild via Blender with tools/b3d/contacts.py followed by python tools/b3d/pack_contacts.py and node tools/offline.cjs. Idle civilians still use the original movement rig.
- Run node tools/playtest/run.cjs passages apartment offline device. The routes test checks walkable paths and eligibility with scripted objective state on 13 maps. The Pier 9 check uses touch input to decline and then take the ride. Hardware performance and human playtesting remain open.

## 2026-12-15 · Build 0.49 · Letters from the Missing

[Apartment](tools/playtest/evidence/build-049/apartment.png) · [Phone](tools/playtest/evidence/build-049/phone.png) · [Evidence](tools/playtest/evidence/build-049/evidence.png) · [Piano score](tools/playtest/evidence/build-049/piano2.png) · [Studio](tools/playtest/evidence/build-049/studio-final.png)

- Five chapter headings and an optional story about Nell span the 14 main missions. The existing events, saves and first Pier 9 route remain intact. The first successful tower run decides whether Rosa can offer help. Older saves can collect the studio recording on replay to unlock the same final testimony option.
- New items travel in checkpointed mission stats and only enter the profile on success. Three letters earn Harbor Blue. The hospital letter offers a permanent home for the witnesses and one of three story bonuses. The ending needs all 14 main missions. Joint testimony requires the piano score, cassette sleeve and either Rosa’s protection or the recording.
- The apartment has six stations, an original illustrated background and a distance-driven actor. Gameplay adds smoother camera movement, body settling after stops, coat movement, a quieter display option, a raised-floor collision fix, a second tower exit and a change to the pantry on the next visit.
- Run **node tools/playtest/run.cjs apartment** for the evidence paths, touch movement up the steps, loss, checkpoint restoration, the lift, phone help, shelter choice, simulated completion, all three endings and switching saves. **node tools/playtest/second-slip.cjs** covers existing first-clear outcomes. These fixtures use scripted player positioning and profile states.
- Still to validate on physical phones are sustained frame times, memory, long sessions, interruptions and audio mix. Playtest whether people find Rosa, try the second exit and recognize what a return to the apartment changes. Other locations still need their own full social routes and dedicated art passes.

## 2026-12-15 · Build 0.48 · Menu simplification

[Home](tools/playtest/evidence/build-048/home.png) · [Portrait](tools/playtest/evidence/build-048/mobile.png) · [Briefing](tools/playtest/evidence/build-048/brief.png) · [Side missions](tools/playtest/evidence/build-048/side.png) · [Character](tools/playtest/evidence/build-048/skills.png) · [Pause](tools/playtest/evidence/build-048/pause.png)

- One primary button starts the tutorial, continues the main story or resumes a saved mission. Four destinations cover missions, character, training and settings. Existing saves and internal mission IDs are unchanged.
- The mission list groups playable content and folds upcoming missions away. Browsing from the briefing leaves the current mission intact. Extras contains time trials, story replay and records. Night Shift and After Hours are under Side missions.
- Goals, map and extra goals have separate tabs. Balanced, Fast and Tough show their actual effects. Character opens with available skills, with later upgrades folded away. Settings separates controls, sound, display and saves. Pausing surfaces the current goal, and a dialog explains progress loss before leaving, reloading a checkpoint or restarting a normal mission.
- Run node tools/playtest/run.cjs simple menus premium offline story-reader careers field-kits waypoints debrief for menu coverage. The simple fixture checks touch targets, overflow, returning to a briefing, canceling an exit and resuming a checkpoint. Physical device usability still needs playtesting. Keep the free game and no-dogs constraints in the ongoing review.

## 2026-12-15 · Build 0.47 · The Second Slip

Free local build. Keep all content accessible through play. No dogs, handlers, store, trial or paid advantages.

[15-second gameplay cut](tools/playtest/evidence/build-047/The%20Second%20Slip.mp4) · [Portrait](tools/playtest/evidence/build-047/tall.png) · [Glass Ceiling](tools/playtest/evidence/build-047/chapter.png) · [Roof](tools/playtest/evidence/build-047/roof.png) · [Wraith State](tools/playtest/evidence/build-047/wraith.png) · [Receipt](tools/playtest/evidence/build-047/receipt.png) · [Public gate](tools/playtest/evidence/build-047/pier.png) · [Dispatch](tools/playtest/evidence/build-047/dispatch.png) · [Location comparisons](tools/playtest/evidence/build-043/noir/)

### What changed

- The Burn starts with three playable beats and a two-panel reveal. Its long tutorial remains in Story Archive. Skipping goes directly to the briefing. The 14 main contracts drive progression, with 32 optional jobs. The first three now lead from Glass Ceiling to Dead Freight to the return to Voss Tower.
- The first successful tower exit records the slip and Voss’s fate. Leave with the drive to reach the public gate and its cache, or go back for Ida Bell’s signature to start inside Dispatch. The manifest can be filed as evidence. The return visit reflects whether Voss walked away, was unconscious, died or had no reliable legacy record. Later choices affect the case file and Whiteout’s ending.
- Field XP, coins and recovered equipment settle on extraction. The debrief separates carried value, banked rewards, losses and full-stash sales. Recover sold overflow in the Armory. Overflow uniques stay on hold until claimed or explicitly sold. This was retested after the nine-scenario pass, including repeat confirmation and 100 swaps. Old checkpoints, active modifiers, custody, quiet timed jobs, failed writes and separate career imports have regression coverage. Circuit now accounts for elapsed time and labels interrupted attempts unranked.
- New painted pixel art for the title, locations and cast was generated for Hollow Point. Fourteen timed chapter introductions use eight locations and local synthetic Microsoft Zira radio clips. Extraction transitions use location art and branch-specific text. Illustrations and voice lines are production candidates. The game still uses the existing Blender-rendered rigs with new runtime layering, kit silhouettes, movement and cargo cues.
- The tower, terminal, club, casino, hospital, yacht and Whiteout have location-specific lighting, materials, signage or atmospheric effects. See the visual comparisons. Wraith State rewards quiet travel, objectives, recovery and discoveries. Its six seconds of slowed action use Veil, Rush or Mend depending on the field kit. Effects and voice now have independent gain controls.
- Actor clips stream as needed, with common poses warmed before deployment. A fresh tower scene at 844 × 390 held about 55.3 MiB of animation source pixels at four bytes per pixel versus 271.5 MiB in the baseline. This calculation excludes temporary surfaces, masks, audio, browser and GPU allocations. Regenerate game/offline-list.js using node tools/offline.cjs after any runtime edit. The optional offline package is approximately 71 MB.

### Verification

- Chromium ran 34/34 scenarios, including 702 rendered pose checks, 144 stair transfers, portrait controls, fresh campaign, settlement, save handling, movement, scene art and offline restart. The separate jobs fixture also passed across the side jobs. After radio and debrief changes a nine-scenario focused retest passed. The final no-dog check started 68 top-tier contracts with 920 actors. Counts can vary with generated rosters.
- Run node tools/playtest/run.cjs premium offline settlement pace careers story-reader debrief scene-art nodogs docks-room for focused checks. Also run node tools/playtest/second-slip.cjs, night-shift.cjs, afterhours.cjs and circuit.cjs in that directory or with their full paths. These four suites passed. The offline test stopped the server and opened a previously unseen yacht scene with art and radio after reloading.
- The video is edited browser footage. The branch tests and capture use scripted positioning and objective setup to compare both outcomes. The receipt time reflects this. The music and Juno introduction were mixed from game audio. These are not human playthroughs.

### Next local review cycle

1. Profile the cold Gala floor build and transitions before optimizing more effects. A short 390 × 844 headless run recorded quiet p50/p95 of 4/367 ms and alarm 4/25 ms. The test verifies instrumentation and missing assets. A phone frame-time target remains open. Capture a sustained run, thermal behavior, suspend and resume, cache eviction and upgrade tests on iOS and Android.
2. Test a complete continuous-input stealth extraction from both Pier starts, including 30/60/120 Hz timing, portrait layouts and a muted run. Check whether players can identify the risk, the optional signature and what a replay can change. First-time and follow-up human playtests remain open.
3. Continue mission-specific art, facial expression and contact animation, later case consequences, rare-item presentations and voice work. Check asset provenance before external distribution. Keep working in the local repository. Preserve careers and the original profile format.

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
