# Hollow Point 0.51 · Mobile release review

## Evidence

The source, 0.47 audit, Chromium test runner, device instrumentation and sample results were available. There was no committed project.yaml performance budget, verified phone trace, player cohort or native memory capture. Budget compliance and physical phone performance are unassessed. The game remains free.

### Loading and memory

- The gala cold start initially requested 110 animation clips. Limiting advance loading to common poses left 41 requests in a later direct-start measurement. Uncommon poses still load on demand. Cast shadows are prepared one at a time while the chapter shot is visible. Skipping cancels the queue.
- The first floor took 817 ms to build in one direct-start sample. After switching static raster layers to software-backed canvases, a comparable sample took 122 ms. These are individual observations in headless Chrome on Windows. The larger stall around first presentation is still reproducible.
- With story pacing enabled, a final 224-interval gala sample showed 8 ms median, 13 ms p95 and 288 ms p99 in the in-game monitor. One interval exceeded 1 second. The much shorter direct-start fixture is particularly sensitive to cold rendering and other browser workloads. These checks do not establish a sustained frame rate.
- Whiteout’s four static floor layer sets would occupy about 184 MiB in RGBA pixels. An eleven-visit sequence retained at most two sets, about 92 MiB, and preserved the initial tiles and decal surface. This excludes GPU copies, other game buffers and browser overhead.
- Audio downloads run through four workers. Mission introductions keep the two most recently requested locations. One direct-start sample measured around 77 MiB of decoded audio against about 88 MiB before changes. Browser memory pressure and Bluetooth interruptions need device tests.

### What the automated checks cover

The initial broad run passed 61 of 73 scenarios. Follow-up runs exercised all initial failures, two additional fixtures and the release changes. Across these runs all 75 distinct scenarios passed at least once. This is a count of exercised tests, not a percentage of the design. No failed test was removed.

- Recovery simulates storage write interruptions and career rollback. Cargo compares 20 synthetic receipts across five locations, matched by career and discovery status, including 23 filled slots and zero versus 100 exchanges.
- Controls cover the opening and independent practice rooms. Portrait controls, menu text scaling, keyboard navigation and story replay use actual browser interactions. Some state and position setup is scripted.
- Narrative checks cover all four badge decisions, their effects on subsequent missions, document loss and extraction, 13 rides, the lift, four endings and separate New Game Plus saves. Second Slip, Night Shift and After Hours use their own scripts.
- Expert challenges cover missed goals, medals, daily rotation logic, unlocking Ember and protecting a saved mission. Circuit checks 120 fixed steps per second at simulated 30, 60, 90, 120 and 144 Hz.
- The offline check downloads all content, stops the server, reloads and starts another mission with art and audio. There are no scheduled tasks, analytics or background playtest services.

## Still requires hardware or people

Measure first presentation and a 20-minute session on physical iOS and Android phones, including calls, Bluetooth, low storage, process termination and an offline upgrade. Review frame pacing during transitions, thermal load, touch accuracy and audio balance. Observe uncoached players to establish whether they understand the risk of staying, can locate the other exit, and choose to replay. A numerical quality rating was not inferred from these checks.
