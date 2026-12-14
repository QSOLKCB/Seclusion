# SECLUSION — ROADMAP

> Three domains. One world. No escape.

This roadmap expands [AGENTS.md](AGENTS.md) and [README.md](README.md). All versions are proposed release candidates. SEC-001 is merged with successful post-merge CI; SEC-002 is merged with successful post-merge CI; SEC-003 is merged; SEC-004 is merged; SEC-005 is merged; SEC-006 is merged with successful post-merge CI; SEC-007 is merged; SEC-008 is merged; SEC-009 is merged with successful post-merge CI (run 47055864472); scanner findings and independent/native/owner acceptance remain separate dispositions. No tag or owner playthrough acceptance is implied.

The current owner-directed sequence is [Playability → Genesis → Hostile City → Reconstruction](ROADMAP-V2.md). The owner merged Playability PR #27 and Genesis PR #28; Hostile City is in final qualification. Reconstruction is blocked on qualified upstream presentation releases. All remain subject to owner review and gameplay acceptance.

## Open Streets review candidate

Afterglow adds a v4 driving edition, adjustable controls, six visiting riders, three radio tracks, civilian protection, a five-fare garage unlock and [new presentation options](docs/OPEN-STREETS.md#afterglow). The story campaign and its separate Reconstruction proposal retain their existing scope. Physical controller checks, native performance, review and owner acceptance remain open.

[Open Streets](docs/OPEN-STREETS.md) puts a driving-first shift at the main entrance. Night Fares adds a choice of passengers, optional tips, off-duty driving, a garage funded by fares and recovery after a wreck. It preserves the three-domain story and historical driving rules. Native hardware, independent review and owner acceptance are separate gates.

## Release map

| Candidate | Mission | Depends on | Status |
| --- | --- | --- | --- |
| v0.1.0 | SEC-001 — FOUNDATION | SEC-000 | Merged; post-merge CI passed |
| v0.2.0 | SEC-002 — THE STREETS | SEC-001 | Merged; post-merge CI passed |
| v0.3.0 | SEC-003 — BOOTS ON THE GROUND | SEC-002 | Merged |
| v0.4.0 | SEC-004 — ABOVE THE WALL | SEC-003 | Merged |
| v0.5.0 | SEC-005 — THE UNDERWORLD | SEC-004 | Merged |
| v0.6.0 | SEC-006 — SIGNAL LOST | SEC-005 | Merged; post-merge CI passed |
| v0.7.0 | SEC-007 — MACHINE MUSIC | SEC-006 | Merged |
| v0.8.0 | SEC-008 — CITY FOUNDRY | SEC-007 | Merged |
| v0.9.0 | SEC-009 — THE CONTAINMENT LAB | SEC-008 | Merged; post-merge CI passed |
| v1.0.0 | SEC-010 — SECLUSION | SEC-009 | Candidate; gates pending |

## SEC-001 — FOUNDATION

- Scope: pinned FPSJS public SDK and compatible VANILLAJS closure, donor register, original Garage 09 scene, authoritative 60 Hz state, keyboard controls, WebGL view and bounded replay export/verification. Ground mode only. Vehicle/air requests reject without mutation.
- Acceptance: vendor integrity, deterministic command replay, reachable dispatch and checkpoint objectives, collision and input rejection, 1,000 independent replay cycles, browser playthrough with no outbound requests, focus-pause and project-subpath smoke.
- Evidence: exact-head CI, browser screenshot and replay, independent review, owner playthrough. See [SEC-001 contract](docs/SEC-001.md). No performance, native GPU, deployed Pages or future gameplay claims.

## SEC-002 — THE STREETS

- Scope: one connected driveable industrial district, garage, one controllable road vehicle, steering/braking, collision/damage and one courier contract. Audit Circuit-Overdrive and Outruin.
- Gate: enter/exit only from legal poses; one controller owns the player; cargo, health, credits and mission ledger persist. Reject blocked exit and duplicate reward. Demonstrate 1,000 bounded enter/exit cycles and one complete courier route.
- Candidate contract and evidence: [SEC-002](docs/SEC-002.md). Original SEC-001 replay format and browser regression are retained.
- Defer broad traffic simulation and complex economy.

## SEC-003 — BOOTS ON THE GROUND

- Scope: one connected facility, FPSJS combat and interaction, one original enemy encounter, doors, ammunition, damage and basic loot. Audit ground candidates before importing.
- Gate: drive to facility, leave vehicle, resolve encounter and return with the same inventory/vehicle state. Validate ammo conservation, collision, line-of-sight, health bounds and focus-loss handling. Record exact replay and owner playthrough.
- Candidate contract: [SEC-003](docs/SEC-003.md). Earlier reference missions and replay formats remain intact.
- Defer extensive weapon catalogues and multiplayer.

## SEC-004 — ABOVE THE WALL

- Scope: one flight-capable craft, bounded airspace, takeoff/landing or explicit safe handoff, one airborne objective. Audit Vehicular-Warfare and OFFLINE-GAMES.
- Gate: ground/street/air journey preserves identity, assets, inventory and objectives; invalid landings or occupancy reject without partial mutation. Demonstrate all supported transitions and 1,000 bounded cycles.
- Candidate contract: [SEC-004](docs/SEC-004.md). The continuous shared XYZ scene and bounded airspace are a step toward the owner-defined seamless city target in SEC-010.
- Defer orbital, naval and large-scale combined arms.

## SEC-005 — THE UNDERWORLD

- Scope: deterministic economy, garage repair, salvage, inventory capacity, faction reputation and local save/import/export with versioned schema.
- Gate: conservation of credits/items, reward idempotency, no negative balances, deterministic transaction order, malformed save rejection, recovery and round trips without data loss. Record migrations and replay equivalence.
- Candidate contract: [SEC-005](docs/SEC-005.md). Explicit local campaign vault, prior-version replay migration, two faction buyers and bounded repair/resupply economy.
- Defer online markets and account services.

## SEC-006 — SIGNAL LOST

- Scope: original containment mystery, cyberdeck, terminals, dialogue/logs and an integrated mission chain. Investigate atmospheric donor candidates.
- Gate: progression reachability, valid mission state transitions, no duplicate rewards, fail/recovery paths and coherent narrative handoffs between domains. Owner completes a narrative vertical slice.
- Candidate contract: [SEC-006](docs/SEC-006.md). Three milestone-bound intercepted records, local cyberdeck, exclusive faction conclusion and v2 save migration.
- Defer campaign breadth until SEC-010.

## SEC-007 — MACHINE MUSIC

- Scope: original demoscene-inspired tracks, synthesised SFX, domain/mission transitions, volume and mute controls; qualify compatible VANILLAJS audio modules.
- Gate: deterministic event and score sequences, bounded voices, reliable activation and teardown, no audio-driven authoritative changes. Separate event determinism from device sample output and measured latency. Document rights and attribution.
- Candidate contract: [SEC-007](docs/SEC-007.md). Five original stereo chip arrangements, synthesized cues and vehicle loops; WAV export and presentation-only audio adapter.

## SEC-008 — CITY FOUNDRY

- Scope: bounded local district/mission editor, versioned inert content, validation, import/export, preview and playtest.
- Gate: accepted content round trip, original scene compilation, referential integrity, reachability, byte/entity quotas, invalid edits preserve last accepted state, no executable imported content. Demonstrate authored district to game and replay.
- Candidate contract: [SEC-008](docs/SEC-008.md). Bounded contiguous multi-district grid, road network, building/marker authoring, inert pack validation and isolated first-person mission playtest/replay.
- Defer public hosting and arbitrary scripting.

## SEC-009 — THE CONTAINMENT LAB

- Scope: independent adversarial review, migration and recovery faults, transition/replay endurance, browser and GPU performance distributions, memory/allocation observation.
- Gate: fixed workload and seeds, 1,000 or more applicable repeated cycles, no unresolved blocking invariant defects, exact-head CI and sealed evidence. Report native and software GPU measurements separately; 60 FPS remains an owner-defined target, not an assumed result. Optimise only with controlled A/B evidence.
- Candidate contract: [SEC-009](docs/SEC-009.md). Exact-head lab, fixed-seed endurance, storage fault matrix, separate browser timings and GC trace, evidence manifest and independent review brief.

## SEC-010 — SECLUSION

- Scope: complete original campaign with coherent ground/street/air progression, packaged offline runtime, instructions, recovery, accessibility and final provenance.
- Candidate contract: [SEC-010](docs/SEC-010.md). Four physically connected districts, northern Exchange finale, v3 campaign vault, universal control and production invariant boundary. Bounded city scope and outstanding native/device/independent acceptance are explicitly documented; no release claim.
- Gate: documented clean local run, complete owner playthrough, independently verified replay and save/migration, required CI green and exact-head review, no unresolved release-blocking findings, explicit owner release/tag authorization.
- [INV-001 — NEGATIVE-SPACE PROGRAMMING](#inv-001--negative-space-programming): mandatory executable-contract work package within SEC-010, with the acceptance gates below.
- INPUT-001 — UNIVERSAL CONTROL: keyboard/mouse and pointer-lock, standard gamepad profiles (Xbox/PlayStation/generic), configurable local bindings/deadzones/sensitivity, contextual touch controls with multitouch, safe cancellation/hotplug/focus/mode transitions and accessible navigation across campaign, economy, cyberdeck and menus. All devices project to one authoritative command contract; equivalence and cancellation regressions plus owner device tests are release gates. Unsupported hardware/mapping is explicit.
- No multiplayer, seamless city scale, no cloud services , post-release polish & content expansions only.

## INV-001 — NEGATIVE-SPACE PROGRAMMING

**Status:** Planned for SEC-010 (v1.0.0); permanent development discipline thereafter. This is a cross-cutting work package, not a separate release or dependency.

Define the admissible state space, reject its complement and expose impossible internal states before committing them. Prefer constructive validity, pure predicates, explicit ownership and transactional boundaries over silent defaults or speculative defensive fallbacks. Use a minimal original native JavaScript invariant helper with stable diagnostic IDs; strict assertions run through Bun's qualified `node:assert/strict` compatibility API under BUN-001. No npm package, transpiler or production build step required.

| Contract family | Required implementation and negative tests |
| --- | --- |
| INV-TIME | Fixed authoritative ticks, bounded finite elapsed time and catch-up, explicit pause/resume; test invalid elapsed values, long frame gaps and identical accepted commands under different frame cadences. |
| INV-MATH | Finite coordinates/transforms and valid unit quaternions or required unit directions/normals, using declared tolerances and zero-vector handling; test drift, inverse transforms and independent reference fixtures. |
| INV-SPACE | Legal active poses, conservative world bounds after transforms, no missed required collision candidates; test boundary contacts, rotations and district seams. |
| INV-STATE | One authoritative simulation, unique actor ownership, stable IDs, conserved credits/items/ammunition, valid phase transitions and idempotent rewards; test rejected transitions without corrupt publication. |
| INV-LIFE | No destroyed actor in subsequent active update/collision passes, no stale input or asynchronous result crossing generations, no prematurely released or leaked owned GPU/audio/listener resource; test cancellation, fault paths and repeated teardown. |
| INV-DATA | Strict bounded input admission into owned records, valid references and compatible save/replay identity; test malformed imports, alias mutation and recovery preserving originals. |
| INV-OPT | Reuse or skip work only under named, justified semantic invariants; challenge collisions, changed generations and fallback cases. OPT-INV-001/002 qualification and measured comparisons belong to the v2 optimisation programme. |

**Failure policy:** expected gameplay rejection and untrusted input errors are ordinary recoverable outcomes. Internal invariant failure stops the affected authoritative run before corrupt state is published, cancels dependent work and preserves the last valid snapshot and bounded diagnostics. Required integrity checks remain enabled in production; optional expensive whole-world audits may run in the lab with documented equivalent boundary checks and measured justification.

**Acceptance gate:** maintain a register of invariant IDs, predicates, enforcement/commit points, violation dispositions and negative regression fixtures for new or changed SEC-010 boundaries. Demonstrate rejection without corrupt publication, replay equivalence where semantics are preserved, explicit recovery, and at least 1,000 applicable bounded lifecycle/transition cycles. Independent exact-head review and existing SEC-009 evidence requirements remain in force. Historical replay kernels are preserved unless separately qualified. Do not equate assertions with formal proof or claim cross-device bitwise determinism without evidence.

**References:** [AGENTS.md — executable contracts](AGENTS.md#5a-inv-001--negative-space-programming-and-executable-contracts), [ROADMAP-V2.md — reference register and extended invariant audit](ROADMAP-V2.md#2b-inv-001--negative-space-programming). The five supplied external references are design inputs only; no third-party assertion library is imported.

## Post-release development — v2.0.0

See [ROADMAP-V2.md](ROADMAP-V2.md) for the proposed v1.0.x–v2.0.0 quality, optimization, content, longer campaign and authoring-tool sequence. Essential SEC-010 requirements remain v1.0.0 gates; reconcile remaining deferred scope against the actual released tree before expanding.

## Promotion rules

Each mission begins by resolving the exact baseline and reading AGENTS.md. Define scope and acceptance before implementation. Preserve evidence and distinguish executed, inferred, failed and not run. A gate failure blocks promotion, not bounded investigation. Never change gates silently. Update README status and this roadmap only with evidence; do not merge or tag without owner authorization.

## Third-generation tooling prerequisite

BUN-001 permanently selects Bun 1.4.5 for JavaScript regression and compatible evidence utilities, with `bun:test`, strict assertions and bounded test discovery. Migration is locally and CI verified at `986ec4b`, preserving all 81 original tests and deterministic evidence before SEC-205 gameplay changes. SEC-AUTH-001 is resolved. SEC-205 is an implementation candidate with cumulative qualification in progress; see [its player and engineering guide](docs/SEC-205.md). The [baseline inventory](docs/BUN-001-inventory.json) contains 81 tests in 15 files. Historical Node results retain their original attribution; Python/uv, actual Chromium, vendor, offline and Pages gates remain. See [ROADMAP-V2.md](ROADMAP-V2.md) for SEC-205–208; implementation, local verification, CI verification, independent review, owner acceptance and release are distinct statuses.
