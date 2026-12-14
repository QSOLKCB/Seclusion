# Open Streets

## Afterglow

**Start shift** opens the v4 edition. Vera Lux still makes the first trip to Radio Arcade. One of the three offers now features a visiting worker. Malik Flux, Tess Ion, Jax Okoro, Rei Static, Vik Serrano and Zia Coil rotate with each successful delivery. The 16 locals and six visitors make 11 men and 11 women. A single board has three offers, so individual boards and rides needn't split evenly.

![An elevated train over Neon Mile and wet pavement](images/afterglow.jpg)

### Driver setup

Open **Esc → Controls, sound & backups**. Settings are local to this browser and independent of shift recordings. The speaker always starts muted. Select **Enable sound** or the speaker and use **N** to skip to a fixed tune. Night rotation changes every minute of shift time. It plays Neon Arteries, Midnight Relay, Glass Harbour and Double Shift. Adjust music and effects separately.

Balanced keeps low-speed turns and reduces full-speed steering by 12%. Steady reduces it by 28%. Original uses the previous digital response. The two assisted modes turn fractional stick travel into whole steering steps at 60 Hz, clearing the remainder on release or reversal. Cab acceleration, brakes, pivot, road geometry and fare calculations are unchanged. Touch driving adds a separate **Stop** pedal.

Choose the first available standard controller or an explicit browser slot from 1 to 4. Release all buttons and centre the steering stick. Set a 10%, 16%, 24% or 32% dead zone for the sticks. Original also retains the old 30% steering threshold.

| Layout | Drive / reverse | Fire / brake | Steer / aim |
| --- | --- | --- | --- |
| Triggers | RT / LT | A / X | Left / right stick |
| Arcade | A / B | RT / X | Left / right stick |
| Southpaw | RT / LT | A / X | Right / left stick |

D-pad left/right also steer. Up cycles equipment, Down changes music. Press the steering stick to switch camera or the aiming stick to reset assist. Y toggles cockpit, Select opens the map, Start pauses, LB opens dispatch and RB opens the garage. In dialogs, use Up/Down to move, Left/Right to adjust, A to confirm and B to return. The browser may require a keyboard or touch gesture for audio, downloads and file selection.

### Traffic and Comet

During an alert, nearby civilian drivers ease toward the shoulder and stop before driving into a stationary cab. A civilian crossing the line of fire screens a target in either direction. A clear alternative hostile can still be selected. A withheld shot spends no charge, adds no heat and keeps a quiet tip intact. Driving into traffic still slows the cab and can cost hull. The game recycles the civilian slot without a blast or kill credit.

After five paid fares, **G → Comet** costs 950 CR between rides. **4** selects it once owned. Each volley resolves up to two unobstructed hostile locks under 210 m. Flash and exhaust are cosmetic, with no splash damage. A volley counts as one shot and one successful hit, even when it removes two hostiles. No lock means no launch. Changing equipment keeps the 72-tick recharge.

To try the unlock immediately, open **Esc → Controls, sound & backups → Import shift** and choose [the five-fare test drive](evidence/open-streets/comet-drive.json) from the offline package. Save your current drive first. Import replaces the active drive without writing to either local slot. The test drive uses seed 2096, tick 10,059, with 260 CR left after fitting Comet. It was recorded using the public controls in the five-fare regression.

### Presentation and verification

Afterglow uses the existing Three.js r180 pin. Shop lights, patrons and signs are drawn into a reusable atlas. A single instanced train batch moves along the five existing elevated routes using shift time. Reduced motion freezes the trains. The wet road shader approximates reflected neon without drawing a second scene. Retro caps the drawing buffer at 960 × 600 and skips trains, shopfronts, streaks and cloud shading. Afterglow caps it at 1920 × 1080. Neither setting adds simulated actors. The extra graphics still require GPU work.

[Updated FOUNDRY vehicle inspection](evidence/open-streets/afterglow-vehicles.json) uses the same compact budget and pinned inspector as the original seven meshes. Free-Vector at `e688138aaec0067c8d4545cde40063645b95e86e` provided visual direction only. All new art and music were authored here. The screenshot is a local Chromium render.

The v4 flag belongs to the verified starting state. The action table preserves indexes 0–13 and appends Comet at 14. **SHIFT-COMET** rejects ownership before five fares or outside v4 at ledger commit. A rejected purchase leaves state and history unchanged. The tests in `shift-afterglow.test.js` cover early and duplicate purchase, tampering, a five-fare drive, civilian occlusion, dual locks, steering and 1,000 dispatch projections. The browser gate drives both v3 and v4, then uses a synthetic standard controller to check neutral entry, menus, Arcade controls, disconnect and settings persistence. Physical hardware and owner playthrough remain separate checks.

## Night Fares

Select **Start shift** or open [the driving page](../shift/). Hold **W** to drive straight through the gold pickup 65 m ahead. Vera Lux needs a ride to Radio Arcade. Keep going until you reach the teal drop. You can make the trip without firing. It pays 220 CR plus a possible 50 CR tip. At the first drop you can afford either rapid fire or armour.

**B** or the passenger portrait pauses the shift and opens dispatch. Choose any offer before boarding. The gold squares on the map mark the other pickups. Only the selected ring boards a passenger. Go off duty to turn off the route and explore. You can also end a ride early without pay. Return to dispatch whenever you like.

![Three riders with different routes, pay and optional tips on the dispatch screen](images/night-fares.webp)

Each delivery restores up to 25 hull and brings three new offers. The base is 140 CR plus 10 per 100 m of straight-line distance rounded to the nearest 100 m. The quoted price includes 40 CR for your first drop in each district. Detours are up to you.

| Passenger | Extra tip | From pickup through drop-off |
| --- | ---: | --- |
| Local | 50 CR | Keep your hull intact. |
| Express | 80 CR | Arrive before the timer runs out. |
| Quiet | 100 CR | Keep your finger off the trigger. |

Missing a tip still pays the quoted fare. Hits and takedowns pay nothing. Firing alerts nearby interceptors for four seconds after the last shot. Stop firing to let the alert expire. Rammers can still give chase at close range.

### Garage

Press **G** or tap **Garage** between rides. Buy in any order. Purchases take effect immediately and last for this shift. **X** or the weapon name cycles through owned weapons, even with a passenger aboard. **1**, **2**, **3** and **4** select Pulse, Arc, Nova and Comet directly.

| Upgrade | CR | Effect |
| --- | ---: | --- |
| Pulse | Included | Steady cyan bursts |
| Arc | 180 | Fast violet discharges |
| Nova | 450 | Four times the damage per burst with a longer recharge |
| Comet (v4) | 950 | Twin hostile locks after five fares |
| Street brakes | 140 | 50% more braking power |
| Armour | 220 | Halves incoming fire and traffic damage, rounded up. Wall impacts still hurt. |
| Overdrive | 320 | Stronger acceleration and 180 km/h top speed |
| Bodywork | 60 | Repairs up to 50 hull |
| Buy the cab | 1,500 | Free towing and an extra 50 CR per delivery |

A wreck strands the cab. **Tow** restores the hull in place, ends the current ride without pay and costs up to 75 CR. It keeps the equipment you bought. If you're broke, towing is free.

![The disabled cab sheds wheels and panels on Neon Mile](images/night-wreck.webp)

The breakup uses ten sections of each original car mesh, including four wheels. Their spin, bounce, sparks, smoke and scorch marks are cosmetic. The view draws at most eight recent wrecks with two seconds of debris per wreck and respects reduced motion. The cab's final animation runs with the simulation stopped. Enable **Sound** for ten locally synthesized stereo cues, including distinct shots, hits, impacts, incoming fire, wrecks, boarding, payment and fitting. Set music and effects separately in the pause menu.

## Driving and saving

**WASD** or arrows drive. Hold **Space** to brake and **F** or left click to fire. Tap **C** to switch cameras, **M** to pause over the city map and **Esc** to open the menu. On touch screens use the steering, fire, reverse and go buttons. The speaker enables local sound. A standard controller uses the left stick, triggers, A, X and Start. The cab can pivot while stopped. Traffic starts moving immediately. Damage from other cars starts three seconds after the first drive or shot.

![City map with diagonal beltway and the second passenger location](images/open-streets-map.webp)

Take any route. The white marker is your cab. The local radar rotates with it and marks threats in red. The full map keeps north up. The arrow suggests the next turn, while the distance is a straight line to the stop. Off the road network the guide may show only a bearing. The outer barrier encloses one continuous map. A fresh layout changes the side streets, building sites and traffic seed.

A shift ends after 30 simulated minutes. A fresh shift resets money, gear and ownership. The pause menu shows time left. Use **Save shift** before leaving, restarting or selecting **New layout**. **Load shift** verifies every recorded input before replacing the current run. Under **Controls, sound & backups**, export a portable recording, load a backup or import a file. Saving checks the primary and any backup before rotating either. If a primary write fails, the game tries to restore the previous backup and reports any failure. Browser storage cannot guarantee atomic updates across two keys. If either slot is damaged, export the recovered drive to a file. The game leaves the damaged bytes in place. Storage is origin-specific and may be unavailable or cleared.

## Combat cockpit

Choose **Cockpit view** on the title screen or press **V** while driving. The sight button also switches views. Press **V** again to return to the previous chase or hood view. You stay in the same taxi with the same passenger, balance and traffic.

![Cab 09 at the first pickup with the sight tracking a gunner](images/combat-cockpit.webp)

**Assist** starts on. Hold **F** to fire at the nearest visible hostile ahead. To pick another target without turning, move your mouse left or right across the glass or hold **Q** or **E**. The mount follows the road height automatically. Click or hold **F** to fire. Press **R** to restore assist. Pausing also clears manual aim. No pointer lock is needed.

On touch screens, drag across the windshield to aim and fire, then tap **Manual** for assist. On a standard gamepad use **Y** to change view, the right stick to aim, **A** to fire and the right stick button to restore assist.

The sight shows the type, distance and health of the selected car. Gold marks a hit. A red arc points toward incoming fire. The wheel turns with your input. Watch the instruments for speed, hull and weapon charge.

### Recording compatibility

Afterglow uses **v4** for new shifts. [Night Fares](../shift/?night) keeps **v3**. Both use the same recording bounds. Earlier builds cannot read v4. Purchases, rider selection, release, off-duty driving, weapon changes and towing are recorded in order alongside driving inputs. A transaction uses `!` followed by one base-36 index into `ACTIONS` in `src/shift/fares.js`. It consumes no driving tick or cooldown. The limit is 4,096 ordinary transactions plus a separate allowance of 1,080 tows and a total of 475,120 bytes. An invalid or unaffordable transaction rejects the recording. Older builds cannot load v3. Export before switching builds.

Use [classic mode](../shift/?classic) for the original circuit. Loading a v1 or v2 recording also selects those rules. A fare pays 150 CR and restores up to 30 hull, hits score 5 CR and takedowns score 25 CR. A wreck ends a classic shift. Camera selection is local to the view. A v1 drive stays v1 until the first manual firing input, even during cooldown, which creates a v2 recording. All four versions share a save slot and backup. Select **Start shift** on the main title screen for Afterglow, or open [Night Fares](../shift/?night) for a v3 drive.

Each firing command can specify a horizontal bearing in quarter degrees from −240 to +240 steps. Positive turns right. The glass limits travel to the visible width or 60 degrees on either side, whichever is smaller. The preview and simulation share the same query. The shot uses the cab pose after that tick's movement. Manual selection favours the most aligned visible hostile within five degrees or 1.1 m of the sight line. Ties prefer nearer targets, then slot order. The range stays under 145 m except for Comet. Buildings block fire.

The v2, v3 and v4 streams retain ordinary one-byte commands and prefix a manual command with `~`, followed by its fire command and two lowercase base-36 digits for the bearing plus 240. The decoder verifies version, command boundaries, fire bit, bearing and tick count before replay. All formats cap the drive at 108,000 ticks. Maximum file sizes are 140,768 bytes for v1 and 464,768 bytes for v2. A failed import leaves the accepted run unchanged. The tests in `shift-aim-replay.test.js` and `shift-aim.test.js` cover the archived Chromium recording, malformed input, all bearings, mixed versions, walls, cooldown, projection and target choice. The packaged browser test adds a cockpit drive and manual export/import after the original checks.

## Scope and integration

The existing Hostile City seed starts on foot inside a 96 m core with a single road gate to a 1,024 m city. Open Streets starts in the middle of a 4,096 m square with no interior walls between districts. There are 17 through roads per axis, 24 or 36 m wide, each 3,968 m long. A 28 m wide diagonal circuit adds four legs of 1,504 × √2 m. The total is 143.42 km of centre lines, excluding alleys and shortcuts. The city is finite, with no procedural streaming. Twenty traffic cars, five rammers and five ranged interceptors circulate near it. Retired or distant cars are replaced with fresh identities. The rest of the city does not simulate persistent traffic.

This driving edition has its own ledger and recording format. It reuses the campaign road step, Genesis spatial queries, Free City numerical grid, Machine Music, FPSJS GroundClock and VANILLAJS collision and audio. Editing Genesis v1 bounds or forcing boarding in the existing campaign would reinterpret old replays. The story, Foundry campaign editors, historical saves and mission progression keep their own rules. Arcade earnings cannot enter the campaign.

Three.js r180 draws the street edition only. [Dependency audit](../DONORS.md#open-streets--threejs-via-foundry). WebGL 2 is required. A missing context exposes retry and main menu actions. This scoped adapter leaves the larger [Reconstruction proposal](SEC-VISUAL-001-BLOCKED.md) open. All models, surfaces, signs and skyline here are original code. The title image is a staged render of these meshes. The documentation images are WebP conversions of local Chromium runs. No commercial game assets, third-party models or external textures are used.

## Boundaries and tests

One `Shift` owns the accepted state. Coordinates are X/Z metres, Y up, yaw 0 toward negative Z. The simulation rounds position and speed to 10⁻⁶ and yaw to 10⁻⁹ radians. Each 60 Hz tick processes cab motion, swept vehicle contacts, firing, actor moves in stable slot order, replacement, then fare and terminal checks. The UI admits up to 60 ticks per frame in bounded clock slices. Remaining debt carries forward. More than two seconds of debt including the incoming frame pauses with a message. Traffic, navigation and the renderer share the same lot bounds.

| Contract | Predicate and enforcement | Regression |
| --- | --- | --- |
| SHIFT-CLOCK | Each FPSJS slice must report zero dropped time. A violation stops the frame before drawing and exposes recovery. Invalid or excessive frame time pauses before any tick. | `shift-clock.test.js` covers repeated 10–1,000 ms frames, bounded catch-up, gaps and resets. |
| SHIFT-CITY | Seed is a uint32. The lot budget and cab footprints at all stops are checked before the immutable city is returned. Invalid input rejects construction. | `shift-world.test.js` covers sweeps, five seeds, bounds, mutation and routing detours. |
| SHIFT-SPAWN, SHIFT-FLEET, SHIFT-ACTOR | Placement requires a clear lane. Publication requires 30 unique live IDs with legal roles, finite positions, non-increasing health per ID and no cab overlap. | `shift-run.test.js` covers blocked pulses, replacement, overlapping bodies, fatal pileups and resurrection. |
| SHIFT-TICK, SHIFT-CAR | One accepted driving command advances one bounded tick. Hull, speed and swept pose must be legal before publication. Wreck and completion are terminal. | Wreck, impact, reverse, malformed command and numerical fault fixtures. |
| SHIFT-LEDGER | In classic mode the current stop must follow the fare count and occupancy. Credits equal the sum of fares, hits and takedowns. | Two-trip replay, all 16 districts, 17th fare and tampered save fixtures. |
| SHIFT-OFFERS | At construction and each new dispatch, three distinct riders and six unique stops must agree with district, distance, price, tip and timer. Reject invalid offers before publication. | `shift-fares.test.js` corrupts a price and destination and cycles 1,000 choices. |
| SHIFT-PAYOUT | A completed ride pays the quoted base and eligible tip once, marks the drop district and restores up to 25 hull before commit. Reject a mismatched receipt. | First drop, tip boundaries, district repeat and eight-fare drive in `shift-fares.test.js`. |
| SHIFT-METER | Before each v3 or v4 tick or transaction commits, check passenger and target, balance against receipts and spending, equipped parts, patrol timer and tow count. Reject discrepancies. | Invalid ledger and gear, unaffordable service, tow, duplicate purchase and replay tampering in `shift-fares.test.js`. |

Internal tick or transaction failure latches the error and retains the last frozen state and command history. The browser stops input and sound and offers export, load and restart. A shift stores a maximum of 108,000 driving commands, engine and content identities, seed, initial checksum, full result and recording checksum. FNV-1a detects accidental changes only. Restore requires exact canonical replay. Graphics never authorize rewards. Each view owns its geometry, materials, textures and renderer, disposing shared resources once on replacement or context loss.

**Restart** resets a healthy shift to its own frozen starting snapshot and clears the command history and transaction count. The exact same city object, edition and live renderer stay installed. The next draw projects the starting cab, traffic, riders, route and effects. A new layout, a latched fault or a missing view follows the full installation path. The restart regression compares both editions with fresh drives and exhausts the transaction budget before resetting it. The browser test restarts after a purchase and verifies that the exported drive can be loaded again.

## Reproduction

Use Bun 1.4.5 (JavaScriptCore), Python 3 and Playwright 1.56.0 with Chromium. Use fresh output directories for each attempt.

```sh
bun test ./tests
python3 -m unittest discover -s tests
python3 scripts/verify_vendor.py
python3 scripts/package_offline.py --out .evidence/shift.zip --extract .evidence/shift-site
uv run --no-project --with playwright==1.56.0 python -m playwright install chromium
uv run --no-project --with playwright==1.56.0 python scripts/shift_smoke.py --package .evidence/shift-site --out .evidence/shift-browser
```

Optional vehicle inspection uses a separate clean [FOUNDRY v1.0.0 checkout](https://github.com/QSOLKCB/FOUNDRY/tree/366eeb755ec2dfcaad4fa8af287f48352a447064). Run `bun run scripts/shift_assets.mjs ../FOUNDRY`. The script verifies the SHA-256 of its standalone Apache-2.0 `foundry/glb.js` inspector before use. It builds transient in-memory GLBs from Seclusion’s own vertex streams and tests bounds, normals, distinct geometry and colour hashes, and the compact budget. [Seven inspected models](evidence/open-streets/vehicles.json). This does not qualify material equivalence or import GLBs at runtime.

The packaged check first drives the unchanged classic scoring and cockpit scenarios through `?classic`. It then starts the default shift from the title, selects passengers, checks that the Arc is initially unaffordable, completes a ride, buys and fires the Arc, restarts and restores the purchase from a byte-identical recording. The long Bun drive in `shift-fares.test.js` uses seed 2096 and the public route guidance for up to 54,000 ticks. During tuning, pursuing every cab made long Quiet fares hard to finish. The patrol alert, reduced low-profile collision damage and drop-off repairs let the driver choose when to draw attention.

### Historical Open Streets evidence

Base `9269266c8a1d45c4721149e38a99d54e2ad42b8f`, tree `e373aea790dede94e86882c6ef77b9d9e26707f6`. At clean runtime `9dd3d77a64b885fff924a9cb909bec3154e9743e`, tree `008e160d912ce2ba91dae5ecc1a3d234151a56ce`, Python passed 25 tests and 28 vendor files verified. The packaged browser check exited 0 on Chromium 141.0.7390.37, V8 and SwiftShader under `/Seclusion/`. [Browser receipt](evidence/open-streets/manifest.json) and [857-tick drive](evidence/open-streets/shift.json). Bun replayed the export byte for byte. The browser test covers the first fare, combat, controls, map, audio activation, resize, blur, pause, device loss, save/load, corruption, export, new layout and import. The unmodified story gates remain in CI. Native GPU performance, physical controllers, owner playthrough and release approval remain unverified.

During development the first circuit missed two districts. Adding a western leg fixed it. A parallel-street marker and tight refinery turn motivated the two guidance regressions. Firing now ends initial immunity. The 1,000 pulse cycles use ten moving 100-shot recordings across seeds 2096–2105 so the endurance test includes traffic damage and fares. Historical test fixtures are unchanged.


### Backup review correction

Review at `ff7d7b4` found that rotation could silently replace a malformed backup or discard the last good backup if the primary write failed. `shift-save.test.js` covers both failures, concurrent edits during verification, repeated saves and rollback failure. The packaged browser gate also tests corrupt backup handling and a simulated quota error on the primary write. The linked browser receipt predates those added checks.


### Slow frame correction

The first two GitHub Pages checks timed out during the first fare on SwiftShader. At the original 20 ticks per frame, sustained frames over 333 ms could accumulate enough debt to trigger an interruption even while the game was in focus. The local two-core probe saw frames over 500 ms. The revised clock processes up to one second in 15 small slices while retaining the two-second interruption limit. The browser check retains the same timeouts and driving assertions and captures state and a screenshot on failure.

Static scenery is grouped into 384 m tiles by instance centre. Three.js computes conservative spheres across each group's complete transformed geometry, including roads and facades that cross tile boundaries. This reduces submission of offscreen geometry without changing city collision, road lengths or traffic. The flat ground uses 64 subdivisions per axis with the same 128 texture repeats.

The packaged check passed on GitHub at `52c4ac6`. Review then reproduced an early pause at exactly two seconds with fractional frame timestamps. The clock now uses the same 10⁻¹² second tolerance as FPSJS at this boundary. A separate replay test uses 100 independent restores for each seed from 2096 to 2105. Each 18-tick recording includes acceleration and two pulses. All 1,000 restores must match the original state and bytes.
