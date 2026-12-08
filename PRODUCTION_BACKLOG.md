# Hollow Point production and gameplay backlog

Design recommendations for prototype 0.29. Wraith is one person with different loadouts. The best contract gives the player time to understand a place, makes an interruption interesting to play, and lets the building settle into a believable state afterward.

## Build 0.40 gameplay and animation audit

| Area | What the player can now see or do | Evidence and remaining work |
| --- | --- | --- |
| Encounter design | At Pier 9 dispatch, watch the officer leave the office or approach the locked manifest safe through receiving. The filing rack and the desk beside the lock break sightlines. Rehearse it from the Docks briefing with campaign equipment. | Three consecutive muted portrait touch rehearsals unlocked and collected the manifest without a shot. Full-contract Ghost consistency remains open. |
| Controls and locomotion | Wraith raises the weapon when manually covering an empty doorway. A small aim correction while strafing keeps the planted foot and gait direction stable. | WASD and mouse captures plus gait checks at 30, 60 and 120 Hz. A physical controller and phone grip study remain open. |
| Stealth AI and animation | A responder kneels to check a fallen guard, reaches to help, then stands to report. A revived guard rises from the pose and direction in which they fell. | Body-report regression covers interruption, recovery and checkpoint retry. The pose fixture checks 702 rendered cases. |
| Gadgets and effects | A throw preview follows the airborne gadget, marks its first bank and places the radius at the predicted activation point. A flashbang behind a solid wall or outside its radius leaves the player's view clear. | Open and banked smoke throws land within 5 px of the preview at 30, 60 and 90 Hz in the fixture. The outline shows maximum radius. Walls and target-specific rules still determine who is affected. |
| Navigation | Glass Ceiling and its Audit variant now put both ends of the roof stairs on the marked tile. The map checker reads fleeing targets' destinations on their actual floor. | Scanned all 14 campaign definitions. The alignment check still flags the two hospital stairs, one museum link, two Cold Row links and three Whiteout links. Inspect the landings alongside both floor plans before moving them. Cold Row camera 3 occupies a blocked tile on level 1 at (33,26). Its mounting position and the separate camera visibility test answer different questions. |
| Presentation and performance | Existing atlases supply the new acting. No new sheets or controls are required. | 39 sheets, 499 atlases and 20,776 visible poses checked. The largest sheet on disk is about 3 MB. In the short Chromium device fixture the quiet opening sampled 6 ms median and 327 ms p95, while the alarm scene sampled 6 ms and 12 ms. Startup hitching merits a longer trace. Decoding and frame pacing on a physical mid-range phone, and a listening pass on phone speakers, remain open. |

## Room decisions after Cold Row

| Area | In this pass | Remaining playtest or design work |
| --- | --- | --- |
| Gameplay | The VIP rope and Records vestibule can be replayed from their briefings and debriefs. The campaign debrief identifies a recorded contact or alarm and suggests a replay choice. | Compare quiet entry, a controlled fight and a failed approach with fresh players. Select the next encounter from their results. |
| Controls | A dragged gadget can be cancelled or rearmed, and the movement stick shows estimated footstep reach. Dead Eye shows when a marked opponent has moved out of sight. | Measure fine aim and grip changes on physical phones. PC remapping and controller transitions need separate passes. |
| Systems | Rehearsals use the contract floor and equipped weapons, then return to the briefing. The input test checks the campaign checkpoint, XP and wallet. | Compare more classes and mid-campaign loadouts. Extend rehearsal to other contracts after their encounters are authored. |
| Mechanics | The club offers a crowd and a screened staff door. Hospital shelving breaks sight beside the carpeted returns lane. | Audit peeking, muzzle clearance and gadget effects at the next room's corners. |
| Enemy behavior | Two named patrols provide observable openings. Their departure cue follows the actual patrol timer. | Observe recovery after a shout or interrupted report, especially with multiple guards searching. |
| Maps | A lounge screen and separate staff entrance distinguish the club approaches. A marked returns door and the central file aisle lead to the same hospital objective. | Review dock circulation and travel between the clinic and basement landings. |
| Graphics | Floor markings, shelving, a lit crossing and a file cabinet serve as landmarks in portrait. | Check material contrast during blackouts on a physical display. |
| Animation | A weight shift precedes the floor captain and records orderly leaving their posts. | Continue the eight-facing silhouette and cover-peek audit with long guns and carried bodies. |
| Effects | Footstep reach, gadget release state and blocked marks give feedback with the audio muted. | Check recorded audio on headphones and measure effects budgets during crowded firefights on a phone. |

## Where I would start

| Order | Work | How to judge it |
| --- | --- | --- |
| 1 | Wraith, an officer and a heavy in one furnished room. Polish movement, cover, instant melee, a paired takedown, a finisher and carrying the body. | Film all eight facings at phone size. Both feet, the contact point, the victim and the return of player control read correctly. Repeat along a wall and at a door. |
| 2 | One continuous touch sequence from a dark room across cover, through a window, down a rope and back inside. | A first-time player can predict each landing and ACT target. Repeat left-handed, in portrait and after a checkpoint. |
| 3 | A fair detection and recovery loop, from first suspicion through a witness reaching a radio, search and possible return to Ghost. | Ask a player who saw them, who called it in, and what the guards currently know. The game should give them enough evidence to answer all three. |
| 4 | Finish Provenance as the reference public sandbox. Follow a guest, porter, guard and target through one complete auction cycle. | Each has a destination and a recognizable reason to move. A fresh player can discover two different plans by watching the room. Verify the actual end grade for all four approaches. |
| 5 | Finish Cold Row as the reference for dark interiors and Whiteout as the reference for vertical navigation. | A player can identify a return route from inside the server cage and retrace the tenement from a flat to the street using environmental landmarks. |
| 6 | Make a real phone a release target. Capture a quiet room, a crowded room, an alarm, a floor change and a retry. | Record device, viewport, frame-time percentiles, input latency, memory growth and missing textures. Repeat after ten minutes and after resuming from the lock screen. |

## 1. Production value

| Area | What to improve | What the player should perceive |
| --- | --- | --- |
| Wraith's silhouette | Establish one recognizable head, shoulder and coat shape across loadouts. Simplify equipment that breaks up the outline at actual play size. Keep the straight overhead camera. | Wraith is recognizable in a crowd without a glow. |
| Guard silhouettes | Distinguish officer, bodyguard, rifleman, heavy and shield by outline, stance and carried gear. Audit adjacent archetypes in shadow and with badges hidden. | The player can anticipate a counter before reading a label. |
| Locomotion | Match foot cadence to world speed. Give starts, stops, reversals and turns distinct poses. Preserve facing during slow aim and prevent atlas flicker near facing boundaries. | Wraith feels planted at walking speed and deliberate when changing direction. |
| Paired animation | Author shared contact anchors, occlusion order and short recoveries for Wraith and each body size. Check doors, corners, furniture and all eight directions. | A hand lands on a shoulder and both bodies finish on the same side of the wall. |
| Melee, finishers and rolls | Register melee on press. Put anticipation into enemy posture, follow-through into Wraith's silhouette and impact into the victim. Give a directional roll a clear landing and recovery. | Input feels immediate. Replay at quarter speed still shows weight transfer without spinning. |
| Traversal | Match hand placement to the sill, grate, rope and ledge. Show the rope taking weight, coat follow-through, feet finding the landing and a short settling motion. | A player looking straight down knows whether Wraith is ascending, descending, hanging or ready to move. |
| Bodies and uniforms | Preserve the victim's build and clothing while carried, dragged, searched, revived or discovered. Show the handoff between actors when a guard takes charge of a body. | The same officer remains identifiable from surrender to discovery. |
| Lighting and visibility | Light faces of doors, stairs and objective desks through fixtures in the room. Separate glass reflections, bullet impacts, shadow and walls by shape as well as brightness. Test with the phone display dimmed. | A dark room can be navigated before enabling night vision. |
| Materials and props | Build small families of original furniture for public, staff and plant spaces. Align sprite footprints, collision and contact shadows. Give worn floors, fabric, steel and wet tile different highlights. | A desk reads as cover, a glass divider as transparent and a threshold as passable. |
| Map composition | Give every floor a recognizable landmark visible on arrival, a primary route and a believable service route. Align stairs and shafts between floors. | Players give directions using places such as “past the freight lift.” |
| Effects | Build important effects from a contact layer, a directional response and a brief environmental residue. Budget particles by event importance. Use sparks, dust, cloth or glass according to material. | A single impact communicates direction and surface, even at low quality. |
| Camera and time | Bound aim look-ahead. Settle the camera predictably after vaults and floor changes. Keep sight lines stable during slow motion. Make shake, flashes and time distortion independently adjustable. | The player keeps their bearings through the loudest half-second of a fight. |
| Sound effects | Use the ElevenLabs library or commission missing recordings. Separate footsteps by surface, add door hardware, fabric, radio handling and distant lift arrivals. Check transient peaks on speaker and headphones. | A player hears a guard approach from the hall and hears a radio report finish. |
| Music and ambience | Give each location one bed and a few compatible recorded Suno cues. Make transitions follow discovery, confirmed alarm and recovery. Reserve silence for a beat after decisive events. Use recorded weather. | The change in mood supports what the guards actually know. |
| Voice and subtitles | Write short, specific barks for observation, uncertainty, assignment and resolution. Limit simultaneous voices. Let Juno finish critical instructions, identify the speaker and keep captions clear of thumbs. | “East stair, check the landing” carries more information than a repeated alert bark. |
| Briefings and story | Use original GPT concept art and target portraits as evidence. Show a marked photograph, one concrete stake and an optional lead. Make repeat briefings skippable in one tap. | The player remembers who the job affects and one thing worth looking for. |
| HUD and menus | Use one typography scale, one meaning per color, consistent selected states and stable positions. Let objective, prompt and warning take turns when space is tight. | The player can read a warning without losing the objective or covering Wraith. |
| Results and transitions | Carry the last exterior sound into extraction. Show the outcome, witnesses, target fate and approach explanation before currency and gear. Make retry and next contract easy to distinguish. | The debrief tells the story of the run the player just played. |
| Accessibility | Support text scale, contrast, shape-coded alerts, reduced motion, subtitles, handedness and separate mix controls. Give hold actions an accessible alternative via settings. | Essential information survives small screens, muted audio and color-vision differences. |
| Web delivery | Load mission art on demand, keep common animations warm, measure first playable input, and test offline updates from the previous build. Recover visibly from a failed asset load. | The first guard is visible on arrival, including on a warm phone with an older cached install. |

## 2. Systems and mechanics to simplify

| System in or around 0.29 | Proposed cleanup |
| --- | --- |
| Touch input and aiming | Give every press a single owner until release or cancellation. Tune dead zones and diagonal response on hardware. Preserve manual fire and aim direction during thumb repositioning. |
| ACT | Centralize candidate ranking. Prefer the live objective, then the thing Wraith is deliberately facing or holding. Keep a selected target stable while still in reach. Print destination or object in ambiguous prompts. |
| Stance and speed | Make walk, crouch, prone and sprint distinct in speed, noise, silhouette and clearance. Keep prone where the room or enemy sight line gives it an actual purpose. |
| Collision and cover | Smooth small corner snags while preserving wall boundaries. Define entry, transfer, lean, blind fire and exit consistently across desks, crates and walls. Allow immediate escape input from unwanted cover. |
| Roll and shootdodge | Distinguish an evasive roll from a committed, manually aimed slow-motion dive through timing and silhouette. Make the landing tile and recovery reliable. Tune the existing dodge before adding variants. |
| Vertical navigation | Use one connection record for both ends of stairs, rope, vent, window or grate. Include floor names, return direction, lock state and checkpoint behavior. Share it with the map and bot. |
| Visibility | Publish one result for light, stance, movement, cover and disguise to AI, HUD and tests. Keep fog-of-war separate from whether a particular guard can identify Wraith. |
| Hearing and distractions | Group noises into a few recognizable strengths. Give coin, footstep, impact and alarm distinct reactions. Use the same room boundaries for propagation, audio attenuation and investigation. |
| Suspicion, shout and radio | Distinguish a glance, personal recognition, an interrupted shout and a completed report. Let the radio sound and subtitle tell the player which transition occurred. |
| Witnesses and Ghost recovery | Record who saw what, who received a report, and whether evidence remains exposed. Use that history for live approach and debrief. Explain how a run containing a kill or knockout ultimately earned Ghost. |
| Patrol, search and reinforcements | Give each guard one current assignment. Search the last credible location, communicate that assignment, then widen or stand down. Validate reinforcement entrances for travel time and fairness on retries. |
| Guard types and bosses | For each type retain a recognizable tell, a dependable counter and a recovery window. Reuse the same rules in the training arena and campaign. Use boss phases or changes of position where extra health adds little. |
| Bodies, surrender and interrogation | Share one lifecycle for unconscious, dead, discovered, carried, concealed and revived. Offer surrender, questioning and carrying on the existing context interaction. Track what intelligence the player already learned. |
| Civilians, crowds and disguise | Give rooms clear access rules for guest, staff and security. Distinguish a nervous civilian from a reporting witness. Signal the first suspicious act and the officer who recognized it. |
| Security and power | Model local circuits, backup power, panels, cameras, lamps and doors with explicit dependencies. A breaker label or maintenance diagram should explain which rooms will change. |
| Dead Eye and focus | Clarify acquisition, available focus, target order, cancellation and when control returns. Preserve thumb aim after release. Make repeated tags readable and let cover interrupt the sequence fairly. |
| Guns and reloads | Give each weapon family a distinct role, recoil pattern, sound and reload rhythm. Show ammunition commitment clearly on shell-by-shell reloads and interruption. Compare weapons using handling as well as damage. |
| Melee and close combat | Establish deterministic priority among rear takedown, front strike, disarm, wall slam and finisher. Let facing, stance and enemy condition explain the outcome before the press. |
| Gadgets | Group equipment by the problem it solves. A preview should tell the player whether a device targets a person, surface, mechanism or area. Keep gadget selection usable one-handed. |
| Health, death and retry | Explain damage direction and loss of control. Use one retry snapshot for objectives, inventory, witnesses, alarm history, clocks, ropes, bodies, disguises, routes and awards. Prevent duplicated rewards. |
| Objectives and targeting | Standardize start, progress, interruption, completion, optional status and extraction consequences. Show where an off-floor objective can be reached. Retire completed prompts immediately. |
| Doors, locks, safes and keycards | Share lock vocabulary and interaction feedback. A card names its access area. An empty safe, an in-progress hack and an unopened safe should read differently at a glance. |
| Approach mastery and results | Separate the approach awarded at exfil from factual accomplishments such as zero shots, one knockout or zero sightings. Show the deciding event and the nearest missed distinction. |
| Gear, classes and saved builds | Organize around one Wraith. Preview what a signature or capstone changes in play. Let the player try it at the range and return to the previous loadout. |
| Loot, bag and economy | Keep meaningful choices about what to carry out. Consolidate repetitive material drops, clarify value per slot, and make compare, split, sell and quick-use consistent. Preserve legacy saves. |
| Reputation, weapon mastery, charms, sets and achievements | Give every progression track one purpose. Move incidental milestones off the main results screen. Collapse percentage bonuses that players cannot distinguish in a blind range test. |
| Daily jobs, modifiers, difficulty and raids | Show conditions and rewards together. Use seeded variations that preserve at least one fair solution. In raids, telegraph entry, wave completion and the last active threat. |
| Safehouse, store and workbench | Keep the four main sections. Complete equip, compare, test and save in one visit. Move repeatable setup into saved loadouts and make price and ownership plain. |
| Onboarding and training | Give each step an observable success condition, immediate retry and a short explanation after repeated failure. Teach through a safe example, then remove the prompt and ask for transfer. |
| Saves, settings and performance | Version stored data. Test migration, tab suspension, offline restart and mid-action orientation changes. Budget atlas memory, particles, lighting and crowd updates separately. |
| Code and QA | Give action resolution, actor state, alert reporting and mission outcomes explicit owners instead of order-dependent wrappers. Add seeded repros and event traces. Distinguish controller failures, game bugs and legitimate alternate grades. |

## 3. Additions worth building

These are extensions to Wraith's existing kit and original contract ideas. Each should earn its place through a playable room before it spreads through the campaign.

| Addition | How it plays |
| --- | --- |
| **A composable close-combat sequence** | In a cramped records room, Wraith interrupts a radio, uses the existing disarm, pivots around a desk and manually chooses whether to shoot or disengage. Preserve the player's aim and movement between actions so the sequence belongs to them. |
| **A room designed around one slow-motion dive** | A freight carriage moves past an open loading door. The player can wait, use cover or commit to a sideways dive across the opening. Manual aim, readable obstacles and an exposed landing make it a decision. |
| **A reason to holster** | In public rooms, an existing stance or weapon interaction puts the gun away. A visible weapon changes what guests and staff will tolerate. Give holstering a clear silhouette and immediate draw input. |
| **An interrupted encounter that can cool down** | A guard hears glass, checks the room and asks a colleague to watch the stairs. Wraith can stay put, change rooms, answer a challenge in disguise or leave by the service exit. Show the search receding room by room. |
| **Local security stations** | A working station shows the feeds and doors on its circuit. Access, interruption and power loss have local consequences. Let a player learn the same information by observing the building. |
| **Witness descriptions** | A civilian can report a location and clothing description. Changing out of the reported uniform helps against guards who received only that description. A guard who recognized Wraith personally remembers him. |
| **Interrogation with a checkable answer** | A surrendered officer can identify tonight's relief time, an occupied room or a code. The next door, patrol or schedule board confirms the answer in the world. |
| **Target calendars** | Give major targets a short loop with named appointments and one contingency. Let the player observe or disrupt it. A delayed delivery or missing employee should change where an encounter occurs. |
| **Opportunities learned in play** | Overheard conversations, work orders and shift boards each supply a fact. Put discovered facts on a compact intel map. Leave the player to connect the staff lift, scheduled delivery and target visit. |
| **Consequences for set pieces** | The museum loses a public room after an accident, staff secure the object involved and the auction relocates. The changed space opens another route and complicates a previous one. |
| **Alternative objective resolutions** | Extend Whiteout's custody route where the fiction supports it. A contract might end with recovered testimony, a negotiated handover or a conventional target outcome. Give each a distinct extraction and debrief. |
| **Noncombat disguises with specific work** | A porter may deliver a case, a technician inspect a rack and a stagehand move a lighting cart. Each job grants access to a few credible places and creates a reason to pause there. |
| **Public-space choreography** | A lift arrives, an audience takes seats, a hospital shift changes or a ferry unloads. These authored movements periodically reshape sight lines and access without a screen full of markers. |
| **Preparation with a tradeoff** | Pick one discovered entry, one tool cache or one contact favor before a replay. Show where it will help. Preserve improvised routes for a first visit. |
| **Extraction with different consequences** | A public exit requires a credible appearance, a service exit requires a working lift, and a roof exit costs time. Keep at least one reasonable recovery route unless the briefing states a hard fail. |
| **Permanent location knowledge** | Remember discovered floor connections, named rooms, timings and access rules in the safehouse. Let experienced players switch hints off and use what they know. |
| **A factual debrief timeline** | Show up to five decisive events, such as a report interrupted, a disguise exposed, power restored, evidence delivered and Ghost recovered. Allow a replay straight from the same seed and loadout. |
| **Authored practice challenges** | Turn a single campaign room into a 30–60 second rehearsal with instant reset. Offer a mark for a clean escape, a disarm without shooting or a slow-motion crossing. Keep rewards cosmetic. |
| **A safehouse that remembers jobs** | Let the player revisit a case file, a recovered object or a new line from Juno. Make a changed object carry the story between missions without another progression tab. |
| **Optional contract remixes** | Change one authored fact on a familiar map: the auction moves downstairs, the server cage runs on backup power, or the landlord is home. Preview the change and verify every supported objective under that condition. |

### Original map pitches

| Contract | Place and signature event | Routes and ways the scene can change |
| --- | --- | --- |
| **Last Edition** | A newspaper plant rolls its final overnight edition while someone removes evidence from the archive. | Visit reception, enter with a paper delivery or cross the press gantry. A stopped press brings a supervisor downstairs and clears the noisy floor. |
| **Standing Ovation** | An opera house loads out after a benefit while the director hosts donors upstairs. | The lobby, wardrobe and scene dock each grant different access. A rehearsal cue moves performers through the wings and changes who can see the stage crossing. |
| **Transfer Window** | A night ferry terminal empties between two departures. The courier can change boats. | Move with passengers, work the baggage floor or cross the inspection gallery. The last boarding call changes the crowd, the target's location and available exits. |
| **After Hours** | A botanical conservatory hosts a private memorial as the irrigation system starts its night cycle. | Use the public gallery, potting shed or overhead maintenance walk. Mist affects glass visibility while staff close sections in an observable order. |
| **Dead Air** | A radio station continues a live interview through a storm. The guest's testimony is the objective. | Approach through the lobby, studio booth or service roof. A station break moves the guest, frees the booth and opens a brief opportunity to broadcast the evidence. |

## What I would ship first

Build the auction-floor slice of Provenance around one guard, one civilian, one target and one working service door. Use it to validate touch movement, paired poses, social access, witness recovery and a factual debrief in one five-minute run. Then replay that same room with the audio muted, on a dim display, left-handed and after a checkpoint. Carry the proven changes into Cold Row and Whiteout before producing the next map.
