# SEC-205 — Free City implementation plan

**IN IMPLEMENTATION — gameplay acceptance outstanding.** BUN-001 is locally and CI qualified at `986ec4bbe74fa91499105fb5de55e055212fea00`; the official setup-action exception is resolved. SEC-205 work has started with shared spatial context and collision/flight/combat integration, alongside contract/economy, world-content and NPC work. The architecture below remains proposed until implemented and tested. No completed SEC-205 feature, gameplay acceptance or release is claimed by this plan. See [mission recovery](THIRD-GENERATION-RECOVERY.md) for exact source identities and evidence.

Inspection baseline: `4518ddb69209004ec83a8e7d210a4874b1c1e7fa`, tree `671fa1bb5fea400176971ae7aebadc9411c73b27`. Reconcile against the actual implementation branch before coding. Existing source facts below were inspected; proposed APIs, limits, locations and acceptance fixtures have not been executed.

## Source seams

| Source | Existing responsibility | Proposed integration |
| --- | --- | --- |
| `src/city/state.js` | Private authoritative state, tick commands, equipment transactions, replay journal | Add a Free City edition and one admitted contract/service transaction boundary; publish complete validated candidates through this owner. |
| `src/city/scene.js` | Historical `northern-city.v1` scene and compiled world | Preserve it. Add a separate versioned Free City scene and explicit edition world context. |
| `src/city/flight.js`, `combat.js`, `patrols.js` | Collision, visibility, flight and patrol lifecycle | Accept the selected world context while retaining unchanged historical defaults and behavior. |
| `src/underworld/economy.js` | Credits earned/spent, reputation, inventory, services | Extend the existing ledger and shared cargo contract; no second currency or economy. |
| `src/armoury/equipment.js` | Strict record admission, ownership, purchase/equip and weapon state | Reuse admission and transaction patterns; preserve one equipment locker and ammunition ledger. |
| `src/city/invariants.js` | Tick, pose, ownership, conservation and terminal-state checks | Preserve historical predicates; add named edition-specific predicates for new state and continuation. |
| `src/city/save.js` | v3/v4/v5 envelopes, verified migration and damaged-slot recovery | Add separate v6 rules/slot admission with explicit verified continuation; retain old decoders and slots. |
| `src/city/app.js`, `view.js`, `surfaces.js`, `district-art.js`, `index.html` | UI, fixed-step loop, minimap, geometry and presentation | Render the selected authoritative world and new domain state; reuse input, pause, vault and Armoury workflows. |
| `src/lab/city-fixtures.js`, browser scripts and regression suites | Historical workload and acceptance fixtures | Keep existing workload identities; add independently identified Free City fixtures and receipts. |

## Five hazards to resolve first

1. **Historical geometry:** state, flight, combat, patrols, rendering and the minimap statically import the current world. Editing `scene.js` in place would reinterpret old v3/v4/v5 replays. Every affected consumer must select the same explicit content/world identity.
2. **Cargo deletion:** original dispatch acceptance assigns `inventory=['dispatch-token']`; delivery assigns `inventory=[]`. In the new edition, add/remove only the dispatch item and preserve unrelated cargo. Do not alter historical command results.
3. **Completed-story continuation:** the original finale forces `phase='complete'`; invariants require this, equipment rejects terminal runs, and the UI stops simulation. Separate original story completion from the new edition's running-session phase without reopening the historical replay.
4. **Clock budget:** `MAX_TICKS=36000` permits ten simulated minutes. Anchored continuation retains the predecessor tick. Do not remove the limit, reset an unverified state, or describe a single bounded run as unlimited persistent play.
5. **Visual/spatial disagreement:** `StreetView`, the minimap and `DistrictSurfaces` also construct historical geometry and art. A collision-only world change would produce incorrect walls, navigation and sight lines. Rendering must consume the selected content context too.

## Edition, persistence and clock strategy

Proposed identities: `seclusion.free-city.v1`, content `free-city.v1`, v6 campaign envelope and `seclusion.campaign.v6` storage slot. Retain v3/v4/v5 identities, verifiers, fixtures and storage bytes unchanged. Native browser execution and pinned engines remain.

Extend the existing `Seclusion` owner instead of wrapping it with another mutable economy or vehicle simulation. Add an explicit edition context containing scene/world, collision/visibility services, content definitions and rule predicates. Existing callers retain their historical defaults. `run.world`, rendering, interaction, NPC navigation and flight must agree on that context.

An explicit `continueFreeCity(verifiedPredecessor)` transition should verify and retain the complete predecessor replay as an immutable anchor. Preserve credits, equipment, assets, cargo, reputation, original story outcome and faction choice. Validate the inherited player/vehicle poses against the new world before installing the candidate; reject an incompatible pose without moving the player silently or replacing the accepted run.

A completed original campaign remains terminal under its original verifier. Its explicit Free City continuation records the original completion as history and starts new-edition activity. New Free City campaigns retain `finale='resolved'` as a story result while their session may continue. Dead/crashed predecessors cannot use this transition to resurrect; restore a valid checkpoint or restart explicitly. Retain both inherited faction consequences.

Clock semantics must be versioned before implementation: keep an explicit monotonic authoritative tick and a bounded segment tick counter, with fixed 60 Hz stepping and existing pause/backlog cancellation. A segment starts only from a verified predecessor, never an arbitrary imported snapshot. Existing historical kernels keep their original 36,000-tick and byte limits. A proposed v6 bound is 36,000 admitted ticks and 2 MiB per new segment, at most eight continuation segments and an 8 MiB aggregate envelope including historical anchors; validate actual worst-case size and verification cost before fixing these values. A lower byte cap may terminate admission before the segment-count cap. Missing history, changed initial state and invalid predecessor identity must reject atomically.

This bounded continuation is an early prerequisite for persistent city activity, not a claim that SEC-208 segmented-replay acceptance is complete. LONG NIGHT must still qualify its full segment workflow, checkpoint recovery and long-campaign cases. If continuation is deferred, the ten-minute limit must remain explicit and the persistence acceptance gap remains outstanding.

## City and functional locations

Keep the existing 96 × 96 footprint and mandatory original route. In the new content definition only, replace selected northern solid buildings with original accessible shells containing clear entrances, collision walls, roofs, contacts and objectives. Validate actual routes and swept clearance; no visual-only interiors or unsupported stairs.

| Location | Proposed reason to visit |
| --- | --- |
| Garage 09 | Board, courier pickup, existing equipment dealer and repair |
| Free Haulers Guild office | Southwest northern office shell; supply, courier and escort contact |
| Black Circuit contact | Northeast northern office shell; recovery and interception work |
| West Works | Northwest facility shell; investigation terminals, guards and recovery objective |
| East Works | Southeast trading shell and salvage yard; finite stock and salvage buyer |
| Northern Exchange | Original finale preserved; separate contract-return/contact interaction |
| VTOL market and maintenance | Existing medical, ammunition and aircraft services plus reconnaissance dispatch |

Original nearby landmarks and visible navigation markers should identify each location. New interaction priority must not consume the original Exchange, garage, annex or vehicle actions accidentally. Ensure NPC threats leave reachable service and escape routes.

## Eight playable contract types

Use a bounded immutable catalogue with stable IDs derived from content identity, seed, template and bounded ordinal. Seeded alternatives may select only prevalidated destinations. Proposed limits: 8–16 catalogue entries and at most three accepted/active jobs. Preconditions include faction state, cargo room, required assets and reachable objectives.

| Type | Actual objective and activation | Success/failure fixture |
| --- | --- | --- |
| Courier | Accept, collect sealed cargo in person, travel and deliver to another contact | Deliver and debrief once; cancel without reward or unrelated cargo loss |
| Salvage | Visit the identified yard, resolve its encounter and recover finite salvage | Return cargo; duplicate recovery and remote collection reject |
| Reconnaissance | Activate a scanner, visit ordered observation locations and perform admitted scans; an airborne point may require aircraft pose | Return recorded observations; wrong order/location/domain does not progress |
| Equipment recovery | Enter a guarded interior and recover a tagged sealed equipment case | Return case; it cannot be sold or directly duplicate owned gear |
| Facility investigation | Enter Works, inspect ordered terminals and recover evidence | Return evidence; invalid dependencies/references reject before publication |
| Vehicle escort | Accompany a neutral cargo tug along a finite validated road route; movement requires proximity and admitted navigation | Arrive with hull remaining; actual hostile damage can fail the escort |
| Hostile-unit interception | Activate a contract-specific dormant hostile in an admitted navigation area | Actual weapon defeat and debrief; unrelated earlier patrol kills cannot satisfy or softlock it |
| Emergency supplies | Collect scoped medical cargo and transport it before an explicit simulation-tick deadline | Real delivery and debrief; deadline/cancellation gives no reward |

Lifecycle is `AVAILABLE → ACCEPTED → ACTIVE → COMPLETED / FAILED / CANCELLED`. Board acceptance alone cannot complete or advance an objective. Actual pickup/briefing interaction activates the job. Movement, interaction and combat outcomes advance typed objective progress. Fulfilled objectives remain ACTIVE with a ready-to-debrief condition; an in-person issuer interaction consumes the scoped cargo and awards exactly once in the completion transaction.

Terminal records stay terminal. Cancellation/failure cleans up only resources owned by that contract. Do not recycle IDs or resurrect mission actors. Mandatory original mission equipment cannot be sold or consumed by optional work. UI must state prerequisites, cargo, destination, current progress, failure conditions, rewards and return contact.

## Shared economy, cargo and command admission

Keep `credits`, `economy.earned`, `economy.spent`, faction reputation, `gear.owned` and the ammunition ledger authoritative. Add a small commodity catalogue and finite merchant stock with prices derived from seed, faction standing and accepted stock changes. No wall-clock prices. Proposed stock bound is 0–64 units per commodity and operation quantity 1–8; qualify these and the cargo bound before committing rules.

Use one cargo-capacity calculation that includes legacy story inventory plus commodity quantities and contract cargo. Typed quantity records may extend the existing state, but no item may have two authoritative owners or duplicate balances. Preserve existing rank-dependent capacity unless an explicitly versioned v6 capacity change is justified. Sealed contract cargo is unsellable and belongs to its contract; buy/sell transfers preserve stock and cargo quantities.

Add a strict `cityAction(record)` boundary for board and service operations. Keep historical ten-input commands and action codes 1–14 unchanged. Admit discriminated, data-only records with exact fields, finite integer quantities and known target IDs. Each accepted operation uses the expected bounded transaction sequence number; duplicate/stale identifiers reject with unchanged state and journal. Failed operations do not consume that sequence number.

Stage stock, cargo, credits and reputation together, validate, then publish and append exactly once. Insufficient credits, full cargo, missing stock, wrong location, occupied asset, stale quote or invalid input leaves the previous accepted state intact. Equipment purchase/equip continues through the qualified Armoury boundary. Services use the same ledger and location/asset checks.

Propose a 4,096 accepted-operation cap for the new edition, separately versioned from the historical 1,024 equipment cap. Enforce journal-byte capacity before publication. UI must expose exhausted budgets and explicit verified continuation, not silently drop history.

## NPC behavior and lifecycle

Preserve historical five-patrol definitions and v5 triangle-wave position semantics. New-edition NPC records explicitly own finite position, health, cooldown, assignment and FSM state. Use guard, patrol, investigate, bounded pursue, return and retreat behaviors over finite validated lanes/waypoints. Reuse the selected world's collision and line-of-sight services; no external AI dependency.

Propose 12–16 preallocated hostile/neutral slots with stable IDs. Mission actors are dormant until their admitted activation. Check defeat before later movement, damage, targeting and rendering; zero-health entities remain inert. Neutral contacts are distinct noncombat actors. Validate every navigation boundary, route sweep and return point. Preserve PR #22 quick-click/chorded fire, neutral controller admission and input cancellation unchanged.

## Implementation split

1. **Core/content:** edition context, world, continuation, invariants and save/replay dispatch. Prove historical fixture parity before domain changes.
2. **Domain modules:** contract catalogue/lifecycle, shared transactions/cargo and NPC reducer; integrate through the existing state owner.
3. **UI/presentation:** board, journal, contacts, service controls, prices/cargo/reputation, landmarks and original interiors. All actions call admitted core APIs; opening panels uses existing pause/input cancellation.
4. **Evidence:** positive/negative public-command fixtures, browser routes, endurance, exact-head receipts, provenance and documentation.

Agree context and state interfaces before parallel edits. `state.js`, `app.js` and `scene.js` are currently coupled; avoid independent implementations that select different geometry or publish competing state.

## Acceptance checklist

- [x] BUN-001 independently committed and locally/CI qualified before gameplay implementation at `986ec4b`; all inherited Bun/Python gates retained. SEC-205 changes still require fresh cumulative qualification.
- [ ] Each of the eight contract types completed through actual playable objectives and debrief; cancellation/failure and duplicate reward attempts verified independently.
- [ ] Deterministic identities, prerequisites, bounded faction progression, cargo conservation, finite stock, prices, services and rejected transaction atomicity verified.
- [ ] Garage, Guild, Circuit, Works, Exchange and VTOL locations have reachable functional content; collision, render, interaction and navigation agree.
- [ ] Enemy damage, occlusion, defeat, inactive-query exclusion, bounded navigation and mission activation covered by positive and injected-fault regressions.
- [ ] At least 1,000 meaningful contract/transaction lifecycle cycles. Independent admitted sessions/checkpoints are acceptable; empty operations, direct state injection and arbitrary timer completion are not.
- [ ] Original campaign remains independently playable/verifiable, including both faction endings, Armoury and PR #22 input/patrol behavior.
- [ ] Historical v3/v4/v5 saves/replays and anchored patrol continuation retain their original verifier and evidence identities. Explicit v6 save/reload, corruption, recovery and predecessor rejection tested.
- [ ] Existing browser fixtures retained: foundation, streets, boots, air, underworld, signal, music, Foundry, input, full city, Armoury, combat-feedback and patrol-fault acceptance. Do not retarget historical expected outcomes silently when root defaults change; select an explicit historical edition where appropriate and add Free City coverage separately.
- [ ] Actual Chromium Free City routes exercise board → travel → encounter/objective → debrief → save → reload, with negative variants, console/network checks and genuine screenshots of interiors, contacts, contracts and combat.
- [ ] Historical city observatory workloads, road submissions and physical drawing-buffer/DPR checks unchanged. New Free City encounter/interior workloads have new identities and raw observations; native GPU qualification remains separate.
- [ ] Vendor hashes/provenance, actual offline package and Pages project-relative execution verified. Documentation states implementation/local/CI/review/owner/release status separately.
- [ ] Exact-head independent correctness review and applicable CI pass. Owner merge/release authority remains unchanged.

The 5–15 minute optional-job figures are design targets, not measured playthroughs. Do not add idle ticks or empty travel to achieve them. Record actual durations only for executed playthroughs, and qualify continuation limits before claiming persistent long-duration play.
