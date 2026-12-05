# SEC-WORLD-001 · Genesis · v1.8.0 candidate

Genesis opens the northern gate into a finite, seeded city. The ordinary New Game
keeps the Playability controls, loaded starter weapon and armed car, and adds
four districts, connected interiors, maintenance rooms, useful road distances
and remote aircraft landing aprons. This is a review candidate, not a release or
owner gameplay acceptance.

## Play the city

Board the car ahead with E. It faces the northern gate; W drives forward, A/D
steer, Space brakes, and E exits when stopped. Follow the gold objective marker.
M opens the full city map; the local map follows your position. Vehicle instruments
track the current operation. The first route reaches a motor depot, then sends
you on foot into a connected interior to recover supplies and return home.

The original aircraft is available immediately at the southern pad. W/S changes
thrust, A/D turns, Q/Z changes altitude and Space brakes. Gold airborne beacons
show the survey destinations, including the required altitude in the objective.
Return over a marked apron, descend and stop before E lands and disembarks.
Your car remains where you parked it.

Lit ammunition and medical cabinets transfer finite resources with E. Repair
cabinets provide portable kits: use E near a damaged parked machine. Salvage is
collected once. District cooperatives offer a depletion-gated emergency recovery
path. A maintenance lift connects each district's marked interior to an actual
lower room; E at its pad returns you to the street. Supplies near a lift use
nearest eligible interaction, so the lift does not steal a closer pickup action.

The four operations combine road delivery, interior recovery, district-to-district
flight, remote landing, underground maintenance and a multi-depot road circuit.
They share one resource/progression state. Existing Stillwater activities remain
available. Generated hostile classes and expanded combat belong to Hostile City;
this candidate retains the original city opponents.

## Create and keep a world

[Foundry Genesis](../foundry/genesis.html) exposes seed, 512/1,024-metre bounds,
one/four districts, road/interior/resource/encounter densities, region theme and
geometry budget. It provides a full map, perspective preview, road and physical
navigation witnesses, collision overlay, admission report and content identity.
Edit up to 32 generated boxes with ordinary form controls. Every edit is readmitted
against roads, rooms, resources and landings before publication. Export/import
includes all settings and edits. Play this city opens the normal game; Restart
retains its admitted world settings while starting a new campaign.

A new Genesis campaign has explicit rules `seclusion.genesis.v1`, generator
`seclusion.genesis.generator.v1`, content identity and v11 save slot. A seed is
reproducible under that complete generation specification, not across unspecified
future generators. Existing saves retain their rules and resources; adoption of
Genesis is an explicit validated continuation. Changing the world settings requires
a new game. Long Night continuation remains available for previous Stillwater
campaigns in the vault. A Genesis save cannot silently lose its world history to
enter an older chapter format.

## Executed evidence and current boundary

- [Generation](SEC-WORLD-001-GENERATION.md): 1,000 city seeds and 64 individual
  districts accepted, all byte-identical on regeneration and structurally distinct;
  32 deliberate low-budget rejections separately recorded. Physical road, room,
  doorway, actor, resource and landing witnesses are checked after construction.
- [Authoritative integration](SEC-WORLD-001-CORE.md): explicit v11/history, real
  road/interior/lift/air routes, resource ownership and operation invariants.
  The complete four-operation command route took 73,363 ticks, **20 min 22.7 s**:
  approximately 1,041 m on foot, 4,649 m by road and 3,006 m by air. This direct
  automated execution is not a human pacing measurement.
- Frozen integrated source `409471b45b82ecb72425b377afc54faa2d3a3e59`, tree
  `641dda20a95c6945284e3dfe95462e5c781a0d73`: **232 Bun tests / 44 files**, no
  failures, 151.88 seconds; **12 Python tests** and **25 vendor files** passed.
  Later basement, presentation and optimization checks are separate executions.
- [Independent review and workbench](SEC-WORLD-001-REVIEW.md): actual form edits,
  rejection/import ordering, exported edited-world playtest, firing/save/Continue,
  and three complete generated worlds matching V8 and Bun. Receipts explicitly
  identify their served package; intermediate failures remain recorded.
- [Measured replay-cost investigation](SEC-WORLD-001-OPT.md): initial complete
  replay reconstruction took 85–96 seconds. Conservative static selection retained
  all tested canonical states and exact replay bytes. Further measured results
  and limitations are recorded there; no checkpoint is trusted without replay.

The first default world has 450 physical boxes, 16 accessible interiors, 52 rooms
and 147 generated sites. Its admitted road graph contains 9.42 km of edges.
These figures describe content, not a claim that every metre provides equal
interest. A 64-metre collision index selects conservative static candidates;
128-metre rendering groups activate independently of gameplay. Retained visual
resources are finite. No rendering boundary changes authoritative simulation.

[Final packaged native-input traversal](SEC-WORLD-001-BROWSER.md) passed against
clean optimized runtime `809473758782fd65e2b4b060b5634006ab852705`: 509.6 m on foot,
1,297.3 m by road and 1,052.0 m by air in 414.25 simulated / 430.489 wall seconds.
Both 557,039-byte exported histories reconstructed exactly in pinned Bun. Five
genuine screenshots, full local video and a 60-second excerpt are recorded.
SwiftShader at 919×517 / DPR 1 observed median 16.7 ms / p95 50 ms across 17,160
frame intervals; this does not establish owner hardware performance. Browser
save/Continue took 5.43 / 5.79 seconds. Exact PR-head CI is pending.
Do not interpret a generation test or perspective preview as completed gameplay
acceptance. Failed air-layer objective admission, basement vehicle interaction,
stale import and driver attempts are preserved with their corrections.

## Dependencies and limits

The [engine audit](PLAYABILITY-UPSTREAM.md) found no released PROC-001/002/003
interface to consume. The temporary generator is Seclusion-specific, finite and
renderer-independent; it uses the pinned engine's collision sweeps and optional
per-district native scene admission. No donor repository was modified or copied
wholesale. Consolidation needs released graph/room generation and spatial-query
APIs with matching deterministic admission contracts.

The native renderer remains visually simple. Some spaces between intersections
are sparse, silhouettes remain basic, and software-rendered browser observations
are not owner GPU performance. Full replay loading cost is material and reported. This edition retains the
36,000-tick verified segment boundary: save at its checkpoint, then use Continue
in the Free City panel. The complete route exercises two such explicit
continuations; this interruption is a known player-flow limitation for the next
combat milestone.
Qualitative variety, control feel, pacing and enjoyment require the
[GAMEPLAY-001 owner playthrough](GAMEPLAY-001.md). A failed owner playthrough creates
corrective work even when all automated checks pass.
