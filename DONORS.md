# Donor register — SEC-001

## Engine pair

FPSJS v1.0.0 at `f0cc54bb5b9df01b3a65ea1c90f3cbedb43050e12c1107b0c112890bff8862e7` documents VANILLAJS v3.5.0 at `9d95d74b355ec17add32db0b55f0f71130f9c004`. The selected public SDK import closure is copied without editing into vendor/fpsjs, with the five required VANILLAJS modules at the original relative vendor path. Both Apache-2.0 licenses and notices are retained. The retrieved VANILLAJS file contents and upstream blob IDs matched the corresponding files in FPSJS's vendor manifest. The lock records exact source and local blob IDs for all 23 copied files; scripts/verify_vendor.py checks both Git object hashes and the selected VANILLAJS files against the upstream manifest's SHA-256. Runtime/browser compatibility requires the candidate tests; retrieval alone is not execution.

FPSJS's original full VANILLAJS manifest is retained as UPSTREAM-MANIFEST.json for reference; only the SDK closure is included. The omitted modules are not advertised as present.

## Gameplay candidates

The repository heads below were resolved for the initial inventory on 2026-12-03. No gameplay donor code or assets were imported. Every row remains **deferred / not admitted**: path-level licensing, asset rights, dependency, behaviour and compatibility audits are outstanding. Suggested mission indicates when to investigate, not a commitment to reuse.

| QSOLKCB candidate | Observed HEAD | Suggested investigation |
| --- | --- | --- |
| Circuit-Overdrive | `5e569e7c66dfccf96039d83df70ea580d32e7f5d` | SEC-002 |
| Outruin | `c9a0839fa1f8329f3eee4c7fd8637ae78cbad8c7` | SEC-002 |
| Bullet-Time | `03d4af42107124b581e3404b2396f53cdca52016` | SEC-003 |
| Boomer-Shooter | `a47610d01e36d999af5a7af6b0ed4cdfead66015` | SEC-003 |
| Games2/strikepixel | `d14e1510f932ac481d14dce8ed1e7f0d5be3b41c` | SEC-003 |
| BLOAT-OPS | `b92ecf10036f371ea68929cb5eb7cacbb7aa4a71` | SEC-003 |
| QUICKSCOPER | `8da5569b1ee7565d9ae5fb0588847d262c896648` | SEC-003 |
| Ski-Shooter | `cb384f8e2e806604fde93140d7a4c41563d6165b` | SEC-003 |
| CorpoWars3d | `5701949e4ef7047b715db808b777450c3bf49d53` | SEC-003 |
| CorpoWars | `289ba406e56fbc983b27613005bc12fedfeb6752` | SEC-003 |
| QwakeTF | `3852d20c9744350b883e38560f492a5683f2e492` | SEC-003 |
| AFTER-ZERO | `406a45927b819f7383f71649d261be675552ca9c` | SEC-003 |
| PULL | `c97a5035acaf7119c08956e7b1aed15f1d2a223e` | SEC-003 |
| Vehicular-Warfare | `1c1085ba2edae2e78cb77f67794c1e110da3e08c` | SEC-004 |
| OFFLINE-GAMES | `2ccc87108316327ff19b622d62952114d555aee7` | SEC-004 |
| Spooky | `0c13684a03e301e59ba5dd04c67167874ab04766` | SEC-006 |

Before admission, record exact paths, upstream license and notices, asset provenance, dependencies, scope, modifications and boundary tests as required by AGENTS.md. Prefer a small adapter or original implementation when reuse is not justified.

## SEC-002 — Street donor assessment

- **Circuit-Overdrive** `5e569e7c66dfccf96039d83df70ea580d32e7f5d`: inspected README, Apache-2.0 LICENSE, `src/driver-command.js`, `src/contact.js` and `src/garage-transactions.js`. The driver command layer has mode-specific action dispatch; contact uses racing chassis orientation, track and pairwise vehicle sweeps; garage transactions have revisioned catalogue/ownership rules. Seclusion needs a single planar vehicle and a shared foot/vehicle pose, not a race or shop. Classification: **defer code reuse**, retain these as design references for later contact and economy work. No source/assets copied; path-level rights and dependency closure not admitted.
- **Outruin** `c9a0839fa1f8329f3eee4c7fd8637ae78cbad8c7`: inspected README, Apache-2.0 LICENSE, NOTICE, `js/driving.js` and `js/sim.js`. Driving uses road-local longitudinal millimetres and normalized lateral coordinates; foot mode uses a separate pixel space. Its vendor revisions differ from the existing engine pair. Classification: **defer code reuse**, use original shared-world arcade handling in Seclusion. No donor source/assets copied; full path-level rights audit not necessary until admission.

SEC-002 does not modify either upstream, introduce another engine instance or claim physical parity. The street controller, collision geometry, vehicle mesh, cargo and contract are original Seclusion code. Existing vendor lock remains unchanged.

## SEC-003 — Ground donor screening

At the recorded revisions above, read README.md (Games2: strikepixel/README.md). This is capability screening, not source-level reuse qualification. No ground donor code/assets imported. Classification: **deferred / not admitted** for every candidate, pending path-level licence, dependencies and asset rights audit before any reuse.

| Candidate | Documented capability / disposition |
| --- | --- |
| Bullet-Time | Projectile simulation and time manipulation; defer time-scale systems. |
| Boomer-Shooter | Arena AI and combat; defer multi-agent combat; FPSJS already documents an opt-in geometry adapter. |
| Games2/strikepixel | Small arena, multiple weapons; defer weapon catalogue. |
| BLOAT-OPS | Industrial campaign, encounters and abilities; defer multi-sector systems. |
| QUICKSCOPER | Precision aim and body-region hits; defer advanced targeting. |
| Ski-Shooter | Aerial momentum and projectiles; defer to relevant later research; third-party LibreQuake assets not imported. |
| CorpoWars3d | Squad FPS and tactical map; defer multiple agents. |
| CorpoWars | Squad tactics, capture and reserve economy; defer faction/economy work. |
| QwakeTF | Class-based team combat and LibreQuake assets; defer team systems and asset audit. |
| AFTER-ZERO | Cyberpunk combat and relay interactions; defer campaign/network features; FPSJS documents an optional geometry adapter. |
| PULL | Trigger cadence/reload and target tracking; defer specialized weapon systems. |

SEC-003 instead extends the original SEC-002 simulation with an original fixed-tick combat adapter and original procedural annex. No engine pin change, donor source or artwork import, nor claim of donor feature parity.

## SEC-004 — Air donor assessment

- **Vehicular-Warfare**, `1c1085ba2edae2e78cb77f67794c1e110da3e08c`: reviewed README, Apache-2.0 LICENSE, `sim/world.js`, `sim/combined-vehicles.js` and `sim/combined-world.js`. Terrain-dependent helicopter and mixed-vehicle rules use their own terrain, clock, mission and actor contracts. The shared-theatre pattern is relevant, but importing these systems would duplicate state and require additional dependencies. Classification: defer code reuse; retain as a design reference.
- **OFFLINE-GAMES**, `2ccc87108316327ff19b622d62952114d555aee7`: reviewed README, Apache-2.0 LICENSE, NOTICE, `VAGRANT_STARS/js/sim/world.js` and `VAGRANT_STARS/js/sim/player.js`. Spaceflight depends on additional VANILLAJS modules and a different star-system/cargo/docking contract. Classification: defer code reuse; retain as a design reference for later flight and economy research.

Original local flight adapter, procedural craft, skyline and survey geometry; no donor source or assets imported, no engine pin changes. Full path-level licence/dependency/asset admission remains required before later reuse.

## SEC-006 — Atmospheric donor screening

Spooky at `0c13684a03e301e59ba5dd04c67167874ab04766`: inspected README, Apache-2.0 LICENSE and source inventory. It is a night-defence game with rotating stations, persistent upgrades and wave progression, not a narrative/cyberdeck engine. Classification: defer code reuse; atmospheric design reference only. No source or assets imported. All dialogue, logs and puzzle rules in this slice are original. Full path-level admission required before later reuse.

## SEC-007 — Audio closure

Reviewed VANILLAJS v3.5.0 at `9d95d74b355ec17add32db0b55f0f71130f9c004`, LICENSE/NOTICE, docs/CHIP_AUDIO_API.md, modules/chip-audio, modules/vehicle-audio, modules/audio2d, modules/soundtrack and api/audio. Direct pinned reuse: chip-audio and vehicle-audio, both self-contained Apache-2.0 source files, unchanged under the existing vendor path. Exact source git blobs and raw SHA-256 in vendor/LOCK.json; original FPSJS manifest preserved. Other audio APIs deferred because stereo chip playback uses a bounded local adapter. Original Seclusion compositions, effects and vehicle profiles; no donor music, samples or recordings. See docs/SEC-007.md for verification and limits.

## Second generation · visual qualification

GMH-Code/Qwasm `f56b5e71e4be8effede29bae1785a5306dcc0249` was inspected at README.md, README-original.txt, WinQuake/COPYING and WinQuake/gl_rmain.c (viewmodel draw and world pass order). Software and WebGL builds are documented. Separate world and equipment presentation, strong entrances and readable surface treatment informed the original art direction. The source distribution identifies GPL engine code and separately licensed game data. No PAK, map, mesh, QuakeC, texture, audio or implementation was imported. The public demo endpoint was unavailable to the research reader. No Qwasm performance result is attributed to this game.

The existing engine pins provide face-shaded XYZ/RGB geometry, perspective/view matrices, a material program linker and explicit buffer disposal. The selected SDK closure has no public textured-city draw method. Seclusion adds its own UV stream, procedural 512² atlas and local illumination shader through the pinned renderer. Vendor files are byte-identical. The 16 material cells, local lighting, district architecture, signs, model parts and cockpit artwork are original project contributions. Fonts come from the local browser. No typeface or external image is redistributed.

Combat Master informed control responsiveness and practice flow, Privateer Gemini Gold informed persistent services, and MechWarrior 2 informed read-at-a-glance instruments. Their models, story and UI are excluded. The quaternion article and js_3d_engine were reviewed as camera/projection references. The native JavaScript geometry tutorials are alternatives for previews. 3DTinyJS was unavailable. Existing Circuit-Overdrive, Boomer-Shooter, QUICKSCOPER and Vehicular-Warfare assessments above remain the admission record. Generic draw timing and reference screenshots cannot qualify a new engine or third-party asset.

The Armoury catalogue, original signal instruments, modification slots, target panels, gallery and deterministic challenge scoring are authored in src/armoury. They share the city renderer and first-person presentation from SEC-203. No commercial equipment models, sounds, specifications or online progression systems were imported.

## Third generation — local screening for SEC-205

This inspection preserves the historical assessments above. The public-source identities, inspected interfaces, decisions and source-integrity observations are recorded in [THIRD-GENERATION-DONORS.json](docs/THIRD-GENERATION-DONORS.json). Local donor checkouts were read-only and clean before and after inspection. No donor branch, file, dependency or configuration was changed. No new source or assets were imported and no engine pin changed.

| Local checkout | Inspected revision | Decision |
| --- | --- | --- |
| `~/FPSJS` | `f0cc54bb5b9df01b3a65ea1c90f3cbedb43050e12c1107b0c112890bff8862e7` | Retain the existing SDK closure. Its scene, collision and floor-query contracts are already the integration boundary. The relay-drill policy is a research candidate, not an admitted encounter implementation. |
| `~/VANILLAJS` | `9d95d74b355ec17add32db0b55f0f71130f9c004` | Inspect the existing v3.5.0 pin through `git show`; the local checkout has advanced. Retain the selected closure. Navigation, geometry and machine modules remain unqualified candidates. |
| `~/OPT` | `071fedcae596f7254bbd47bbd1c55e168c5fcfd3` | Use the exact requested catalog as methodology. No reference implementation, threshold, worker pool or performance claim is imported. |

The local NS research reference supplies no admitted game runtime. No source or private research material is imported or reproduced here. Seclusion's own INV-001 policy and the owner-defined invariants govern the game implementation.

### Engine boundaries

FPSJS `modules/sdk/index.js`, `docs/SDK.md` and `modules/hybrid/{floor,world}.js` provide validated frozen scenes, one transform for render boxes and collision bounds, and floor `clear`, `route` and `move` queries in shared XZ metres. The SDK walking plane is Y=0, with a 0.6 m standing footprint and 1.8 m height. It does not establish elevated walkable surfaces, jumping or volumetric navigation. Its supported scene quotas remain authoritative.

The inspected `modules/intelligence/relay.js` uses bounded navigation searches, round-robin decisions, explicit responder ownership, completion of a cardinal segment before replanning, and offline removal of defeated actors. It also has hardcoded arena and three-drone rules and depends on a navigation module outside Seclusion's selected closure. Direct transplantation is deferred; any later adapter requires target collision, lifecycle and replay tests.

At the pinned VANILLAJS revision, `NavigationGrid`, `findPath`, `formationSlots` and `FlowFieldSearch` are possible bounded navigation tools. `vehicle3d` defaults to 1/120 s and explicitly admits 1/240, 1/120 and 1/60 s calls through internal 1/240 s substeps; Circuit-Overdrive's Proving Grounds uses the admitted 1/60 s call. `airframe` exposes a 1/120 s step. These modules have their own state and contact contracts and cannot replace Seclusion's vehicle ownership and physics without a separately versioned, tested adapter. Existing mouse/controller admission fixes remain Seclusion-owned. The already admitted chip and vehicle audio files are unchanged.

### Evidence and optimization boundaries

OPT's ID-001, ENV-001, LIFE-001, OBS-001 and TRUST-001 distinguish exact work identity, runtime capabilities, complete task outcomes, retained failed observations and byte integrity from authenticated execution. These inform BUN-001 inventory reconciliation and receipts: an unchanged test count or zero exit alone does not prove parity; Bun's JavaScriptCore is distinct from Chromium's V8. REDUCE-001 and INV-002 require a sound necessary-condition argument before eliminating work; CRIT-001 requires actual critical-path measurements. No new optimization has been qualified by this inspection.

**EXECUTED source-integrity check:** `python3 scripts/verify_vendor.py` verified all 25 selected files. A separate Python standard-library loop compared every `vendor/LOCK.json` entry byte-for-byte with `git show <exact-pin>:<sourcePath>` in the matching local donor; 25 comparisons, zero mismatches. The recorded repetition ran from a dirty implementation worktree rooted at `4518ddb69209004ec83a8e7d210a4874b1c1e7fa`, with the vendor closure unchanged. The manifest records runtime and lock identity. This is source-integrity evidence, not clean exact-head acceptance or new browser compatibility evidence. No donor tests were executed.

Proposed upstream work, not implemented: a general FPSJS bounded encounter/navigation interface independent of the relay-drill arena; clearer VANILLAJS adapter requirements for consumers with a different fixed-step or ownership contract. Other third-generation donor candidates remain uninspected in this pass; historical screening is not promoted to new qualification.


## Machine Garage, Foundry II and Long Night

The Machine Garage register records the inspected vehicle candidates, exact file identities, licenses and the decision to defer the walker. Foundry II uses the approved FPSJS scene contract with an original editor and content format. Long Night uses the same verified engine files and original Foundry-authored districts, characters, encounter models and fiction. Its local development and qualification introduced no new external runtime, assets or upstream changes. [Machine Garage register](docs/SEC-206-DONORS.json) · [Foundry II register](docs/SEC-207-DONORS.json) · [Long Night content and authoring](docs/SEC-208.md)

## Open Streets · Three.js via FOUNDRY

**Direct pinned reuse for presentation only.** Open Streets uses the Three.js r180
WebGL renderer and core pair qualified by [QSOLKCB/FOUNDRY v1.0.0](https://github.com/QSOLKCB/FOUNDRY/blob/366eeb755ec2dfcaad4fa8af287f48352a447064/vendor/lock.json).
Seclusion retains simulation and collision ownership. The procedural scene needs
WebGL 2 and native ES modules. The renderer imports and re-exports only the adjacent
`./three.core.min.js`. No package installation, network loader, GLB pipeline,
FOUNDRY SDK, model, texture or gameplay code is included in this import.
The campaign's FPSJS and VANILLAJS pins remain unchanged.

The read-only FOUNDRY source was commit `366eeb755ec2dfcaad4fa8af287f48352a447064`,
tree `015edbcb3c06ab736c0fbb940e5660d6e431a6d9`. The [original Three.js source](https://github.com/mrdoob/three.js/tree/0af9729d0c143a86a1d725d6e2c3ad83301f3f34)
was commit `0af9729d0c143a86a1d725d6e2c3ad83301f3f34`, tree
`3142d44c747f730863ebb156255a423e95b44c35`. All three files were copied unchanged
from the same destination paths in FOUNDRY. Their original MIT terms permit
redistribution with the copyright and permission notices retained in
[vendor/three/LICENSE](vendor/three/LICENSE). Seclusion keeps its Apache-2.0 license.

| Three.js source | FOUNDRY and Seclusion path | Bytes |
| --- | --- | ---: |
| `LICENSE` | `vendor/three/LICENSE` | 1,081 |
| `build/three.core.min.js` | `vendor/three/build/three.core.min.js` | 381,124 |
| `build/three.module.min.js` | `vendor/three/build/three.module.min.js` | 338,908 |

At import, the upstream GitHub tree entries matched the FOUNDRY Git blobs.
Recomputed SHA-256 digests and byte counts matched FOUNDRY's `vendor/lock.json`.
[Seclusion's lock](vendor/LOCK.json) records both pins and the file digests.
Run `python3 scripts/verify_vendor.py` to check the exact inventory and bytes
offline. A local Playwright 1.56.0 check under `/Seclusion/` loaded both modules,
confirmed a shared `Mesh` constructor and rendered a red box with the expected
centre pixel in Chromium 141.0.7390.37 on SwiftShader. This check covers the
dependency pair alone. Gameplay and device acceptance remain separate.
