# SECLUSION — THE CITY EXPANDS
## Post-release development roadmap: v1.0.1 to v2.0.0

The owner's **Playability Revolution** supersedes the earlier proposed expansion sequence below. Merged Long Night main is `f0aebdab95b5c8f64ac6580a8e6fadd090a5ad7c`; technical milestone completion did not satisfy the owner playthrough.

| Dependency order | Candidate | Current boundary |
| --- | --- | --- |
| SEC-FIX-001 · PLAYABILITY | v1.7.1 | Owner merged PR #27 at a2b0eb8; packaged acceptance and prior exact-head CI passed; post-merge CI running; owner playthrough outstanding |
| SEC-WORLD-001 · GENESIS | v1.8.0 | Owner merged PR #28 at 8265e9d after corrected native browser and exact-head CI passed; post-merge CI running |
| SEC-COMBAT-001 · HOSTILE CITY | v1.9.0 | Varied opponents, weapons, mounted combat, finite supplies and mixed-domain faction operation implemented; final browser/CI qualification in progress |
| SEC-VISUAL-001 · RECONSTRUCTION | v2.0.0 | Blocked on released qualified Third Dimension/FPSJS presentation capabilities |

[Recovery](docs/PLAYABILITY-REVOLUTION-RECOVERY.md) · [Owner acceptance](docs/GAMEPLAY-001.md) · [Engine dependency findings](docs/PLAYABILITY-UPSTREAM.md). No merge, tag or release is implied. The earlier roadmap and evidence below remain historical design context.

Released foundation: v1.0.0 at `dd80b7f305f0187c24d6c12cdf81fe9d3ff14c1d`. The four second-generation candidates build on the Pages and animation-clock corrections at `e6e40d8ec492f7958c01e3380bc7c79cd58797e2`. Later milestones remain proposed. The candidate entries link to their executable contracts. The [original roadmap](ROADMAP.md) preserves the first release sequence.

> One city. Many ways to survive. Your equipment, your contracts, your rules.

**SEC-201 · v1.0.1 candidate.** Desktop start and resume, bounded mouse aim, cockpit free look and contextual controls. [Contract and evidence](docs/SEC-201.md).

**SEC-202 · v1.1.0 candidate.** Six city and Foundry workloads, independent live frame intervals, two resolutions, AB/BA render qualification and partial evidence. [Contract and evidence](docs/SEC-202.md).

**SEC-203 · v1.2.0 candidate.** Textured districts, original lighting and signage, an event-driven first-person instrument and vehicle/air displays. [Contract and evidence](docs/SEC-203.md).

**SEC-204 · v1.3.0 candidate.** Four fictional frames, a modification laboratory, isolated seeded practice, replayed service transactions and a v4 campaign vault. [Contract and evidence](docs/SEC-204.md).

### Third-generation prerequisite: BUN-001

The owner-authorized migration selects Bun **1.4.5** for JavaScript regression and compatible evidence scripts. BUN-001 is **locally and CI verified at `986ec4b`**, with all 81 original tests preserved and 82 migrated tests passing; the exact official action exception SEC-AUTH-001 is resolved. [Evidence](docs/BUN-001.md). Before SEC-205 gameplay work, reconcile the [81-test baseline inventory](docs/BUN-001-inventory.json), preserve every assertion and negative regression, compare deterministic replay/audio/endurance evidence, qualify retained compatibility APIs and commit the tooling migration as an isolated change. Use `bun test ./tests`, `bun run scripts/music_receipt.mjs`, and `bun run scripts/containment_endurance.mjs`. Retain Python standard library/uv and actual Chromium acceptance. No npm dependencies, dependency-install step or required Bun production runtime. Historical Node receipts remain historical Node receipts. The permanent rule is in [AGENTS.md](AGENTS.md#3a-bun-001--permanent-javascript-tooling-contract).

| Milestone | Current status | Outstanding promotion gates |
| --- | --- | --- |
| BUN-001 | Implemented; exact-head local/CI verified; delegated review recorded | External GitHub review and owner acceptance |
| SEC-205 · v1.4.0 | Implemented and independently reviewed at `956c7a9`; cumulative CI and native/software observations passed | Owner playthrough and release acceptance |
| SEC-206 · v1.5.0 | Implemented, locally and CI verified and independently reviewed at `2b72324` on PR #24 | Owner playthrough and release acceptance |
| SEC-207 · v1.6.0 | Foundry II in implementation on Machine Garage `2b72324` | Creator qualification, exact-head review and owner acceptance |
| SEC-208 · v1.7.0 | Planned | Qualified Foundry II authoring and campaign/integration acceptance |

Each milestone must separately record implemented, locally verified, CI verified, independently reviewed, owner accepted and released states as evidence becomes available. Candidate version numbers confer no merge, tag or release authority.

## 1. Product boundary

Seclusion is an original offline single-player cyberpunk action RPG. Keep the complete v1.0.0 campaign, continuous ground/street/air world, native keyboard/mouse, controller and touch input, and local campaign vault as release prerequisites. Post-release work improves quality, expands content and develops local authoring tools within that architecture. No multiplayer, accounts, cloud services, online market, battle pass, pay-to-win progression, mandatory network or commercial game assets. No requirement for a particular real-world weapons catalogue. Fictional equipment and abstract game statistics only.

The proposed v2 line combines responsive first-person action, the freedom of a contract-based trading adventure, and meaningful machine configuration. The goal is not a replica of any reference title, but a larger original game in which the same character can earn a living, fight, fly, drive, customise equipment and explore a persistent city.

## 2. Design reference register

| Reference | Design questions to investigate | Explicit exclusions |
| --- | --- | --- |
| [Combat Master: Season 5](https://store.steampowered.com/app/2281730/Combat_Master_Season_5/) — developer Steam description and store tags | Fast loading, responsive combat feel, configurable controls/HUD, vertical combat spaces, fictional loadout variety. Offline practice, short encounters and longer operations. | No proprietary code, animations, maps, weapon models, UI layouts, names, sounds, monetisation or multiplayer infrastructure. |
| [Privateer Gemini Gold](https://sourceforge.net/projects/privateer/) — SourceForge project summary | Independent courier/merchant/bounty contracts, ship configuration and upgrades, travel between destinations, free exploration alongside campaign progression. Translate space-sector structure into city districts and air corridors. | Design reference only. The listing declares GPLv2 and Other License; no code/assets copied or licence compatibility assumed. No Wing Commander setting or content. |
| [MechWarrior 2: 31st Century Combat](https://en.wikipedia.org/wiki/MechWarrior_2:_31st_Century_Combat) — historical gameplay overview | Cockpit instrumentation, equipment trade-offs, machine-specific movement and tactical mission structure; optional original industrial walker content. | No BattleTech lore, mech designs, factions, music or copied game assets. No mandatory fourth gameplay domain. |

These sources were consulted 3 December 2026. Reference descriptions are not implementation or performance evidence. All geometry, fiction, audio, UI and mechanics must be independently authored or explicitly qualified under AGENTS.md. Review internal QSOL donors at exact commits before reuse: FPSJS/VANILLAJS (public engine contracts), Circuit-Overdrive (garage/road systems), Boomer-Shooter/QUICKSCOPER (game combat), Vehicular-Warfare (vehicle/walker candidates), OFFLINE-GAMES (contract economy/modding), Spooky (progression and atmospheric presentation). No donor import is authorised by this roadmap alone.

## 2A. ENGINE-LAB-001 — native 3D research references

Owner-supplied references, screened 3 December 2026. This is a design/research workstream within SEC-202, SEC-203 and SEC-207, not a new engine dependency or a mandate to replace the existing renderer.

| Reference | Observed scope and proposed experiments | Admission |
| --- | --- | --- |
| [3DTinyJS](https://3dtinyjs.netlify.app/) | Owner-supplied compact 3D demo reference; page could not be retrieved during screening. Investigate source, architecture, footprint and browser requirements before drawing conclusions. | Unverified; no reuse authorised. |
| [Robert Eisele — A Simple Quaternion Game Engine](https://raw.org/software/graphics/simple-quaternion-game-engine/) (25 August 2026) | Quaternion-based point, pose, camera and orbit transforms; scene graph, flat-shaded polygons, near-plane clipping and Canvas rendering. Compare quaternion pose composition with the existing matrix projection path; investigate an independent small CPU geometry oracle. | Design reference; article and linked Quaternion.js code have not been qualified for import. |
| [joshmurr/js_3d_engine](https://github.com/joshmurr/js_3d_engine) | README describes a small experimental renderer, homogeneous Vec4/Mat44 transforms, column-major layout and solid-unfolding experiments. Investigate mesh inspection, projection debugging and editor previews. | README screened; no exact source pin or licence clearance yet. |
| [Math used in 3D (Game) Engine Programming](https://stackoverflow.com/questions/1320403/math-used-in-3d-game-engine-programming) | Community overview of vector/matrix/quaternion transforms, rays, planes, frusta, bounding volumes and convex hulls. Use as a topic inventory for independent mathematical tests, not authoritative proof. | Design reference only; no answer/code copied. |
| [Jérémy Heleine — Building a 3D Engine with JavaScript](https://www.sitepoint.com/building-3d-engine-javascript/) (2016; updated 2024) | Tutorial on storing, transforming and displaying 3D shapes without WebGL. Investigate minimal Canvas2D previews and a teaching/debug projection implementation. | Article screened; no code imported. |

### Research experiments

1. **MATH-ORACLE-001:** independent, small test implementation for quaternion composition, inverse transforms, norm preservation, camera-space projection, handedness, matrix layout and near-plane clipping. Compare analytic fixtures and independently derived reference values against FPSJS/VANILLAJS. Distinguish floating-point tolerance contracts from exact semantic replay equality.
2. **RENDER-MIN-001:** bounded CPU/Canvas2D reference renderer for simple wireframes, orthographic/perspective inspection and flat-shaded previews. Compare projected vertices, clipping and visibility against the existing WebGL path; do not claim full pixel parity between different rasterizers. Optional editor/debug fallback only, not a replacement for accelerated gameplay.
3. **GEOMETRY-001:** mesh and prefab inspection, transform gizmos, normals, winding, bounds, topology, picking and collision overlays for Foundry II and asset authoring. Original deterministic geometry, explicit coordinate conventions and inert validated asset records.
4. **VISIBILITY-001:** investigate conservative frustum/bounds rejection, spatial partitioning, immutable mesh reuse and avoiding expensive identity construction using OPT-REDUCE-001, OPT-ID-001 and OPT-INV-002. Check boundary cases, ordering, collision/visibility separation and complete semantic identity. Keep the simple reference path.
5. **RENDER-COST-001:** compare reference and candidate CPU submission, synchronized GPU/readback, actual full-game frame intervals, memory/GC, startup and editor responsiveness. Use exact revision, fixed fixtures, both trial orders and native/software separation. No speculative claims that a quaternion-only or software path is faster.

These experiments are optional hypotheses: accept only results with independent correctness evidence and measured utility. Any proposed external code reuse requires exact source pin, licence/NOTICE and path-level dependency audit. Keep the reference implementation independent of the production kernel wherever practical. No new runtime framework, remote asset loading, copied example content or engine rewrite. Contribute reusable general-purpose improvements upstream to FPSJS/VANILLAJS only through separately reviewed PRs; pin a newly qualified release before integration.

## 2B. INV-001 — Negative-space programming

Cross-cutting correctness programme, not an additional release or dependency. Adopt the executable-contract discipline in [AGENTS.md](AGENTS.md#5a-inv-001--negative-space-programming-and-executable-contracts) beginning in SEC-010; expand the audit in SEC-201, SEC-202, ENGINE-LAB-001, Foundry II and SEC-210. The existing simulation and lab already check ownership and conservation; audit their exact coverage rather than claim a new formal guarantee.

### Reference register

All five owner-supplied references screened on 3 December 2026. Design references only; no external code or packages imported.

| Reference | Use |
| --- | --- |
| [alexreardon/tiny-invariant](https://github.com/alexreardon/tiny-invariant), README at `b5587cf4ba45e257bce49053c3345b6614324252` | Minimal assertion interface, lazy failure messages and type narrowing where applicable. Its documented production build removes detailed messages, not the assertion itself. Use an original local helper rather than npm or build tooling. |
| [Strict Mode — Invariant, a helpful JavaScript pattern](https://www.strictmode.io/articles/invariant) | Early exits and clear normal-path logic; distinguish assertions from expected invalid input. |
| [MSK Institute — Defensive Programming & Invariants](https://www.mskinstitute.in/tutorials/javascript-for-advanced/defensive-programming-and-invariants) | Preconditions, postconditions and representation invariants as explicit contracts. |
| [Class invariant](https://en.wikipedia.org/wiki/Class_invariant) | Establish at construction and preserve at observable method boundaries; private temporary states need not satisfy every postcondition. General overview, not formal proof. |
| [Nick — Guards using invariant in JS](https://dev.to/fromaline/guards-using-invariant-in-js-24kk) | Guard readability and centralised failure reporting; do not conflate user-data rejection with internal defects. |

### Invariant inventory and acceptance

| Family | Prohibited state / evidence |
| --- | --- |
| TIME | Nonfinite/negative elapsed input, unbounded catch-up, updates while paused, skipped or duplicated admitted ticks. Exercise monitor cadence, tab suspension and bounded debt policy; identical admitted commands must retain replay results. |
| MATH | Nonfinite poses, invalid unit quaternion or required unit normal, singular/invalid transform inputs. Specify tolerances and zero-vector policy, test repeated composition, inverse/round-trip and independently computed oracle cases. |
| SPACE | Illegal active positions, stale transformed bounds, missed required collision candidates, inconsistent coordinate convention. Test rotations, scaling, seams, contact/tangency and conservative culling. |
| STATE | Multiple controllers for one actor, missing stable IDs, invalid phase edges, duplicate reward or negative balances, renderer-driven physics. Check before commit and test rejected transactions against exact prior replay/snapshot. |
| LIFE | Destroyed actors in later active queries, stale input after mode change, late async completion overwriting current state, leaked/double-released or prematurely disposed shared resources. Test generation tokens, ownership, 1,000 bounded cycles and teardown including fault paths. |
| DATA | Invalid imported schemas, out-of-quota data, mutable aliases, dangling references, incompatible save/replay identity. Parse into owned validated values, reject atomically, preserve originals. |
| OPT | Reuse on display-label equality, skipping required work on an insufficient discriminator, timing results without valid completion. Require named implications, semantic equality, reference comparison, retained failures and rollback. |

Proposed implementation: one tiny native helper, typed error or stable diagnostic identifier, pure boundary predicates, bounded evidence at the outer error boundary. Prefer constructive validity (private ownership and validated constructors) over repeatedly checking already established facts. Keep necessary production checks; profile optional deep audit checks separately. Never remove a check to obtain an attractive benchmark, or add a silent default to hide an impossible state. Expected recoverable failures remain normal explicit outcomes; a violated internal contract pauses the affected run and preserves valid state.

Deliverables: invariant register mapped to actual files/rules; negative fixtures for each new predicate; mutation/fault tests confirming the checker detects deliberately invalid states; independent oracle and deterministic replay comparison; retained failure receipts. Link the named predicates to OPT v1.6.0 only when their actual mathematical/semantic conditions justify the proposed reuse or work elimination. No theorem, speedup, resource-leak freedom or device-wide determinism is claimed by this roadmap.

## 3. Release map

Names, ordering and content budgets are proposed, not frozen release commitments. Each candidate has its own PR and exact-head gates. Fixes may ship in patch versions without waiting for a feature milestone.

| Target | Mission | Deliverable | Dependency |
| --- | --- | --- | --- |
| v1.0.x | SEC-201 — STABILISE | Bug fixes, accessibility, controls/QoL, save recovery, packaging | v1.0.0 |
| v1.1.0 | SEC-202 — THE OPTIMIZATION DISCIPLINE | OPT v1.6.0 qualification, frame/GC/startup evidence, settings profiles | SEC-201 |
| v1.2.0 | SEC-203 — NEON RECONSTRUCTION | Asset, lighting, animation, cockpit and audio polish | SEC-202 |
| v1.3.0 | SEC-204 — THE ARMOURY | Fictional equipment/loadouts, modification lab and firing range | SEC-201, SEC-203 |
| v1.4.0 | SEC-205 — THE FREE CITY | Contracts, trading, cargo, repair/refit, faction activities and replayable district jobs | SEC-204 |
| v1.5.0 | SEC-206 — MACHINE GARAGE | Road/air handling, vehicle workshop and optional industrial walker variant | SEC-205 |
| v1.6.0 | SEC-207 — FOUNDRY II | Full level editor, asset tools, mission and campaign authoring | SEC-203–206 |
| v1.7.0 | SEC-208 — LONG NIGHT | Expanded original story, longer missions, new districts and encounter variety | SEC-207 |
| v1.8.0 | SEC-209 — THE OPERATIONS ROOM | Offline challenge playlists, local scorecards, difficulty/bot tuning and replay theatre | SEC-204, SEC-208 |
| v1.9.0 | SEC-210 — THE INDEPENDENCE LAB | Adversarial verification, migration, content validation, performance and endurance | SEC-201–209 |
| v2.0.0 | SEC-211 — THE CITY EXPANDS | Integrated expansion, polished campaign, complete toolchain and offline distribution | SEC-210 |

## 4. Milestone contracts

### SEC-201 — STABILISE
Triage actual v1.0.0 acceptance findings and owner feedback. Fix demonstrated defects before expanding scope. Add mission restart/checkpoint recovery, clear objective prompts, readable HUD/UI, inventory sorting, contextual control hints, scalable UI and touch layouts, subtitle/log accessibility, graphics/audio settings, local profile export and safe remapping. Improve controller hotplug, deadzone and focus-loss behavior without changing the authoritative command contract.
Gate: equivalent input streams replay identically; migration, failed writes and rollback preserve user data; full mission path works on supported input devices. Every bug fix has a minimal reproduction and regression. Unresolved v1.0.0 release blockers may not be moved here to bypass acceptance.

### SEC-202 — THE OPTIMIZATION DISCIPLINE
Apply the evidence-first [OPT v1.6.0 catalog](https://github.com/QSOLKCB/OPT/releases/tag/v1.6.0), release commit `071fedcae596f7254bbd47bbd1c55e168c5fcfd3`. Use catalog rules as hypotheses, not proof of Seclusion speedup. Establish full-game and fixed-pose baseline distributions, startup-to-playable, allocation/GC, peak memory, world traversal and loading/persistence measurements. Use repeatable 960x540 and 1920x1080 profiles, representative desktop/mobile workloads, native vs software reports, fixed seeds and both A/B orders. Capture cold and warm paths, total cost and failures; no cherry-picked best run.
Gate: exact gameplay replay parity for semantics-preserving changes, independent correctness oracle, bounded measured benefit on declared workloads, no unacceptable memory/latency regressions, fallback and rollback. 60 FPS is a target on owner-defined native profiles, not a guarantee. No automatic engine upgrade or worker pool.

### SEC-203 — NEON RECONSTRUCTION
Original procedural material/texture atlas, modular architecture, interiors and street props, improved weapons/vehicles/characters, animation, baked lighting where appropriate, dynamic light/shadow quality tiers, fog and weather presentation, signage, damage effects, HUD/cockpits, ambient audio and additional original tracks. Keep collision and mission geometry independent from cosmetic meshes. Qualify FPSJS and VANILLAJS asset/render capabilities; investigate texture packing, LOD, visibility, retained buffers and bounded effect pools.
Gate: stable reference camera screenshots/readback, valid assets with provenance, memory quotas, resize/device-loss recovery, unchanged gameplay for presentation-only settings. High/low quality profiles measured independently.

### SEC-204 — THE ARMOURY
Original fictional weapon archetypes with game-only attributes (damage score, accuracy spread, handling, reload ticks, energy/heat and inventory cost). Data-driven compatibility, bounded attachment slots (optics, cosmetic housings, power modules and handling modifiers), loadout presets, side-by-side stats, preview, purchase/salvage integration and accessible equipment menus. Firing range with stationary/moving virtual targets, resettable scenarios, time-to-clear, hit-rate and resource-use scorecards; no live-weapon specifications or real-world fabrication advice. Fast responsive game movement, recoil presentation, reload transitions and aim settings inspired by arcade FPS feel. Isolate range progress from campaign earnings and unlocks; explicitly commit valid owned loadouts.
Gate: invalid/duplicate attachments and unaffordable loadouts reject atomically; capacity and economy conserved; target scoring and command replay deterministic; range cannot generate campaign rewards. Compare loadouts on the same seeded fixtures.

### SEC-205 — THE FREE CITY

The implementation candidate and its eight playable activities, v6 compatibility and bounded continuation are documented in [SEC-205](docs/SEC-205.md). Candidate status is not release status.
Expand the courier economy into a network of faction contacts, delivery, salvage, escort, reconnaissance, recovery and fictional bounty contracts. Add bounded local inventories, supply/demand rules, price variation, risk/reward, equipment dealers, garages and hangars. Multiple routes and mission choices, coherent faction consequences and local job board. Reuse the same player, persistent assets, district graph and economy; no forced campaign reset. Provide meaningful optional activities without grind.
Gate: transaction conservation, repeat reward idempotency, deterministic generated contract IDs, reachable objectives, no impossible softlocks, explicit cancellation/failure/retry behavior and branch persistence.

### SEC-206 — MACHINE GARAGE
Vehicle configuration and comparison: original vehicle/aircraft bodies, cosmetic parts, engines/flight control game profiles, armour, storage and handling trade-offs. Arcade vehicle combat and air combat expansions with fictional opponents and objectives; cockpit radar, status instruments, repair/refit and test routes. Explore an optional slow industrial walker as a district-specific vehicle adapter, only if it fits the existing shared-state model and passes ownership/transition gates. No separate campaign engine; defer walker if it compromises stability. Docking/parking, vehicle purchase/sale and loadout transaction rules share the same ledger.
Gate: safe transitions and collision, no duplicate assets, explicit control ownership, bounded equipment compatibility, deterministic vehicle tests; compare handling on authored courses.

### SEC-207 — FOUNDRY II
Extend SEC-008 rather than discard it. Visual grid/3D level editor with select/move/rotate/resize, snapping, undo/redo, reusable prefabs, material palette, interior/road tools, collision/trigger visualisation and safe local asset import. Author ground, street and air routes in the same district graph. Mission/campaign editor for typed objectives, encounter placements, dialogue, faction/reward conditions, checkpoints and branches; finite data-only conditions/actions, no arbitrary executable scripts. Asset/vehicle/equipment editors, loadout test bench and local content pack manager. Preview and playtest isolated, explicit validation/promotion into compatible local custom campaigns, separate save namespaces. Inspect existing authoring APIs and provenance.
Gate: round trips, undo/redo, invalid edit rejection preserving last accepted state, reachability per supported domain, stable IDs, safe inert data and quotas; author a mixed-domain chapter and play/export/replay it without manually editing source. Custom content cannot grant base-campaign progress.

### SEC-208 — LONG NIGHT

Candidate implementation includes eight authored assignments, physical on-foot, road and flight objectives, verified continuation from both original endings and versioned campaign checkpoints. An owner playthrough remains necessary to assess the timing targets below. [Long Night guide](docs/SEC-208.md)

Expand v1.0.0's story and locations with original districts, mission chains, contacts, faction-specific consequences, interior encounters and optional jobs. Revisit short early objectives: turn each into a coherent multi-stage mission where appropriate (briefing, traversal, encounter, objective, return/debrief), with checkpoints and pacing, not simply larger maps or timers. Extend campaign budgets using versioned segmented recordings/checkpoints rather than removing resource limits. Preserve historical replays; never silently reinterpret old save timing or reward logic.
Proposed planning targets (tune after real playthroughs): short optional jobs 5–15 min; standard story operations 15–30 min; longer set-piece operations 30–45 min with checkpoints. Initial expansion target 6–10 substantial story operations plus optional contracts; no hours-of-content marketing claim until measured. Keep fast access to short practice modes.
Gate: owner-recorded completion times, no mandatory filler, solvable branches and recovery from interrupted sessions; entire expanded campaign replay/segment verification. Mission duration and world scale must remain within measured device/resource budgets.

### SEC-209 — THE OPERATIONS ROOM
Standalone local bot challenges and authored scenarios (time trial, target range, escort, survival, extraction and vehicle sorties), configurable difficulty, accessibility options, mission playlists, personal records and replay theatre. Support replay inspect/scrub via deterministic checkpoints and portable local sharing files, not external hosting. Original AI behavior with bounded decision schedules, no online PvP or monetisation.
Gate: deterministic scoring and repeatable difficulty fixtures, local records validated, invalid replays rejected, no cross-contamination of sandbox and campaign rewards.

### SEC-210 — THE INDEPENDENCE LAB
Run exact-head independent review, extended stress/endurance (at least 1,000 applicable cycles), maximum admitted content-pack stress, migration/fault injection, controller/touch/mouse and accessibility tests, native/mobile performance, failure-preserving receipts, full offline packaging tests and owner playthrough. Resolve actual release-blocking findings, record dispositions of scanner alerts with evidence. Verify historical v0.x/v1.x receipts and migration paths; unsupported versions reject without destructive writes.
Gate: green applicable CI, no unresolved blocking defects, evidence inventory, independent exact-head review, actual native and owner acceptance. No changing benchmark workload without versioning and explanation.

### SEC-211 — THE CITY EXPANDS
Final integration and balancing, polished installer-free static package, offline instructions, content tools, author/player guides, provenance, recovery and versioned release notes. Complete the expanded original campaign and run the whole tool-to-play loop. Owner explicitly authorises release and immutable tag. After v2.0.0, fixes, quality refinements and compatible content expansions continue under the same independence principles.

## 5. OPT v1.6.0 qualification map

All entries below refer to the pinned catalog release above, `optimizations/<record>-*.md`. They are research candidates, not adopted optimisations.

| Record | Target / proof obligation |
| --- | --- |
| OPT-INV-001 / OPT-ID-001 | Reuse scene meshes, validated assets and compiled mission data only when complete semantic identity and generation match. Labels are not identities. |
| OPT-INV-002 | Skip expensive complete identity construction for singleton discriminators during pack/asset deduplication only if full equality implies equal discriminator. Matching buckets still require complete comparisons; retain first-seen ordering. |
| OPT-REDUCE-001 | Spatial broad phase, visibility, collision and AI candidate culling only where no required contact, ordering, side effect or error can be lost. |
| OPT-CRIT-001 | Measure input-to-frame and startup critical paths; defer optional previews/exports and noncritical loading, reserving capacity for gameplay. Use actual work/dependency costs. |
| OPT-HYBRID-001 | Compare serial against bounded workers/hybrid only after eliminating redundant work; capture startup/copy/aggregation and teardown costs. Serial remains canonical without evidence. |
| OPT-PARETO-001 | Evaluate observed feasible graphics/device profiles by latency, memory and quality; preserve trade-offs rather than claiming one universal best configuration. |
| OPT-DSP-001 | Investigate sparse/control-rate audio work with score and event parity; device output and perceived quality separate. |
| OPT-ENV-001 / OPT-LIFE-001 | Bind full execution capability/generation and complete coverage, admissible results, successful exits and teardown to receipts. |
| OPT-OBS-001 / OPT-TRUST-001 | Preserve failed/partial timing and evidence; checksums establish byte integrity, not producer authenticity or correctness. |

Record exact commits, fixed workload identity, predeclared invariants, reference and candidate path, representative/adversarial fixtures, both trial orders, cost distributions, raw evidence and rollback condition. Never promote a synthetic OPT catalog benchmark as a game speedup.

## 6. Deferred-work reconciliation

At v1.0.0 freeze, create a baseline gap ledger from the actual accepted tree and owner playthrough: compare SEC-001–010 contracts, known limits, deferred ideas, issue/review dispositions and real test evidence. Assign each gap to a milestone above, or explicitly reject/defer with reason. Revisit broad traffic/AI, richer weapons and equipment, air combat, larger missions, city authoring/streaming, audio quality, migration/checkpoints, input/QoL, performance and mobile support. This list is a planning inventory, not a claim those capabilities are absent in the future v1.0.0 tree. Any unmet essential v1.0.0 requirement blocks that release; it is not automatically a v2 feature. No orbital, naval, multiplayer or cloud expansion is implied. Retain historical evidence and separate fixes from content and performance changes.

## 7. Release discipline

No speculative dependency stack; native web standards, local tooling, Python stdlib/uv where practical, pinned FPSJS/VANILLAJS and qualified donor integration. No mandatory Node runtime, external account or network service. Each work package receives its own PR, independent exact-head review, tests and evidence before owner-authorised merge/tag. All roadmap entries remain proposed until implemented and verified.
