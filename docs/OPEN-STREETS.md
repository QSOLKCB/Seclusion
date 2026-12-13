# Open Streets

Select **Start shift** at the main menu or serve the checkout and open [the driving page](../shift/). The first gold pickup is 65 m straight ahead. Hold **W** and **F** to clear the first boulevard. Drive through the teal drop at Radio Arcade. Brake as the marker changes, turn right, then head east to Night Market. A fare pays 150 CR and restores up to 30 hull. Pulse hits score 5 CR and taking out a hostile car scores 25 CR. Credits are the shift score.

**WASD** or arrows drive. Hold **Space** to brake and **F** or left click to fire. Tap **C** to switch cameras, **M** to pause over the city map and **Esc** to open the menu. On touch screens use the steering, fire, reverse and go buttons. The speaker enables local sound. A standard controller uses the left stick, triggers, A, X and Start. The cab can pivot while stopped. Traffic starts moving immediately. Damage from other cars starts three seconds after the first drive or shot.

![City map with diagonal beltway and the second passenger location](images/open-streets-map.webp)

Take any route. The white marker is your cab. The local radar rotates with it and marks threats in red. The full map keeps north up. The arrow suggests the next turn, while the distance is a straight line to the stop. Off the road network the guide may show only a bearing. The outer barrier encloses one continuous map. A fresh layout changes the side streets, building sites and traffic seed.

A wreck or 30 simulated minutes ends the shift. The pause menu shows time left. Use **Save shift** before leaving, restarting or selecting **New layout**. **Load shift** verifies every recorded input before replacing the current run. Under **Controls, sound & backups**, export a portable recording, load a backup or import a file. Saving checks the primary and any backup before rotating either. If a primary write fails, the game tries to restore the previous backup and reports any failure. Browser storage cannot guarantee atomic updates across two keys. If either slot is damaged, export the recovered drive to a file. The game leaves the damaged bytes in place. Storage is origin-specific and may be unavailable or cleared.

## Combat cockpit

Choose **Cockpit view** on the title screen or press **V** while driving. The sight button also switches views. Press **V** again to return to the previous chase or hood view. You stay in the same taxi with the same passenger, score and traffic.

![Cab 09 at the first pickup with the sight tracking a gunner](images/combat-cockpit.webp)

**Assist** starts on. Hold **F** to fire at the nearest visible hostile ahead. To pick another target without turning, move your mouse left or right across the glass or hold **Q** or **E**. The mount follows the road height automatically. Click or hold **F** to fire. Press **R** to restore assist. Pausing also clears manual aim. No pointer lock is needed.

On touch screens, drag across the windshield to aim and fire, then tap **Manual** for assist. On a standard gamepad use **Y** to change view, the right stick to aim, **A** to fire and the right stick button to restore assist.

The sight shows the type, distance and health of the selected car. Gold marks a hit. A red arc points toward incoming fire. The wheel turns with your input. Watch the instruments for speed, hull and pulse charge.

### Recording compatibility

Camera selection is local to the view. Older v1 recordings load and re-export unchanged. The first manually aimed fire input creates a v2 recording, even during cooldown. Older builds cannot load v2. Both use the same shift slot, and saving preserves the previous valid drive as a backup. Export your drive before switching builds.

Each firing command can specify a horizontal bearing in quarter degrees from −240 to +240 steps. Positive turns right. The glass limits travel to the visible width or 60 degrees on either side, whichever is smaller. The preview and simulation share the same query. The shot uses the cab pose after that tick's movement. Manual selection favours the most aligned visible hostile within five degrees or 1.1 m of the sight line. Ties prefer nearer targets, then slot order. The range stays under 145 m. Buildings block fire.

The v2 stream retains ordinary one-byte commands and prefixes a manual command with `~`, followed by its fire command and two lowercase base-36 digits for the bearing plus 240. The decoder verifies version, command boundaries, fire bit, bearing and tick count before replay. Both formats cap the drive at 108,000 ticks. Maximum file sizes are 140,768 bytes for v1 and 464,768 bytes for v2. A failed import leaves the accepted run unchanged. The tests in `shift-aim-replay.test.js` and `shift-aim.test.js` cover the archived Chromium recording, malformed input, all bearings, mixed versions, walls, cooldown, projection and target choice. The packaged browser test adds a cockpit drive and manual export/import after the original checks.

## Scope and integration

The existing Hostile City seed starts on foot inside a 96 m core with a single road gate to a 1,024 m city. Open Streets starts in the middle of a 4,096 m square with no interior walls between districts. There are 17 through roads per axis, 24 or 36 m wide, each 3,968 m long. A 28 m wide diagonal circuit adds four legs of 1,504 × √2 m. The total is 143.42 km of centre lines, excluding alleys and shortcuts. The city is finite, with no procedural streaming. The cab has one handling profile. Twenty traffic cars, five rammers and five ranged interceptors circulate near it. Retired or distant cars are replaced with fresh identities. The rest of the city does not simulate persistent traffic.

This driving edition has its own ledger and recording format. It reuses the campaign road step, Genesis spatial queries, Free City numerical grid, Machine Music, FPSJS GroundClock and VANILLAJS collision and audio. Editing Genesis v1 bounds or forcing boarding in the existing campaign would reinterpret old replays. The story, Foundry campaign editors, historical saves and mission progression keep their own rules. Arcade earnings cannot enter the campaign.

Three.js r180 draws the street edition only. [Dependency audit](../DONORS.md#open-streets--threejs-via-foundry). WebGL 2 is required. A missing context exposes retry and main menu actions. This scoped adapter leaves the larger [Reconstruction proposal](SEC-VISUAL-001-BLOCKED.md) open. All models, surfaces, signs and skyline here are original code. The title image is a staged render of these meshes. The documentation images are WebP conversions of local Chromium runs. No commercial game assets, third-party models or external textures are used.

## Boundaries and tests

One `Shift` owns the accepted state. Coordinates are X/Z metres, Y up, yaw 0 toward negative Z. The simulation rounds position and speed to 10⁻⁶ and yaw to 10⁻⁹ radians. Each 60 Hz tick processes cab motion, swept vehicle contacts, pulse, actor moves in stable slot order, replacement, then fare and terminal checks. The UI admits up to 60 ticks per frame in bounded clock slices. Remaining debt carries forward. More than two seconds of debt including the incoming frame pauses with a message. Traffic, navigation and the renderer share the same lot bounds.

| Contract | Predicate and enforcement | Regression |
| --- | --- | --- |
| SHIFT-CLOCK | Each FPSJS slice must report zero dropped time. A violation stops the frame before drawing and exposes recovery. Invalid or excessive frame time pauses before any tick. | `shift-clock.test.js` covers repeated 10–1,000 ms frames, bounded catch-up, gaps and resets. |
| SHIFT-CITY | Seed is a uint32. The lot budget and cab footprints at all stops are checked before the immutable city is returned. Invalid input rejects construction. | `shift-world.test.js` covers sweeps, five seeds, bounds, mutation and routing detours. |
| SHIFT-SPAWN, SHIFT-FLEET, SHIFT-ACTOR | Placement requires a clear lane. Publication requires 30 unique live IDs with legal roles, finite positions, non-increasing health per ID and no cab overlap. | `shift-run.test.js` covers blocked pulses, replacement, overlapping bodies, fatal pileups and resurrection. |
| SHIFT-TICK, SHIFT-CAR | One accepted command advances one bounded tick. Hull, speed and swept pose must be legal before publication. Wreck and completion are terminal. | Wreck, impact, reverse, malformed command and numerical fault fixtures. |
| SHIFT-LEDGER | Before commit the current stop must follow the fare count and occupancy. Credits equal the sum of fares, hits and takedowns. | Two-trip replay, all 16 districts, 17th fare and tampered save fixtures. |

Internal tick failure latches the error and retains the last frozen state and command history. The browser stops input and sound and offers export, load and restart. A shift stores a maximum of 108,000 commands, engine and content identities, seed, initial checksum, full result and recording checksum. FNV-1a detects accidental changes only. Restore requires exact canonical replay. Graphics never authorize rewards. Each view owns its geometry, materials, textures and renderer, disposing shared resources once on replacement or context loss.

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

Base `9269266c8a1d45c4721149e38a99d54e2ad42b8f`, tree `e373aea790dede94e86882c6ef77b9d9e26707f6`. At clean runtime `9dd3d77a64b885fff924a9cb909bec3154e9743e`, tree `008e160d912ce2ba91dae5ecc1a3d234151a56ce`, Python passed 25 tests and 28 vendor files verified. The packaged browser check exited 0 on Chromium 141.0.7390.37, V8 and SwiftShader under `/Seclusion/`. [Browser receipt](evidence/open-streets/manifest.json) and [857-tick drive](evidence/open-streets/shift.json). Bun replayed the export byte for byte. The browser test covers the first fare, combat, controls, map, audio activation, resize, blur, pause, device loss, save/load, corruption, export, new layout and import. The unmodified story gates remain in CI. Native GPU performance, physical controllers, owner playthrough and release approval remain unverified.

During development the first circuit missed two districts. Adding a western leg fixed it. A parallel-street marker and tight refinery turn motivated the two guidance regressions. Firing now ends initial immunity. The 1,000 pulse cycles use ten moving 100-shot recordings across seeds 2096–2105 so the endurance test includes traffic damage and fares. Historical test fixtures are unchanged.


### Backup review correction

Review at `ff7d7b4` found that rotation could silently replace a malformed backup or discard the last good backup if the primary write failed. `shift-save.test.js` covers both failures, concurrent edits during verification, repeated saves and rollback failure. The packaged browser gate also tests corrupt backup handling and a simulated quota error on the primary write. The linked browser receipt predates those added checks.


### Slow frame correction

The first two GitHub Pages checks timed out during the first fare on SwiftShader. At the original 20 ticks per frame, sustained frames over 333 ms could accumulate enough debt to trigger an interruption even while the game was in focus. The local two-core probe saw frames over 500 ms. The revised clock processes up to one second in 15 small slices while retaining the two-second interruption limit. The browser check retains the same timeouts and driving assertions and captures state and a screenshot on failure.

Static scenery is grouped into 384 m tiles by instance centre. Three.js computes conservative spheres across each group's complete transformed geometry, including roads and facades that cross tile boundaries. This reduces submission of offscreen geometry without changing city collision, road lengths or traffic. The flat ground uses 64 subdivisions per axis with the same 128 texture repeats.

The packaged check passed on GitHub at `52c4ac6`. Review then reproduced an early pause at exactly two seconds with fractional frame timestamps. The clock now uses the same 10⁻¹² second tolerance as FPSJS at this boundary. A separate replay test uses 100 independent restores for each seed from 2096 to 2105. Each 18-tick recording includes acceleration and two pulses. All 1,000 restores must match the original state and bytes.
