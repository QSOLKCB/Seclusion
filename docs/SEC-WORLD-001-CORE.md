# Genesis authoritative integration

The first integration boundary is
`b91f0506bae9a4153b5c16b9ffafadab429bff4e`, tree
`8bf43b7fa6fec87678a6cf17cdbc23da2f58433a`, on
`codex/sec-world-001-genesis`. It follows generator commit `d9727a8`.
It introduces `seclusion.genesis.v1`, save version 11 and its separate local slot.
The prior editions retain their rule branches, save slots and verified history.

`new Seclusion(seed, GENESIS_RULES, undefined, spec)` admits a finite generated
world; `Seclusion.continueGenesis(previous, spec)` explicitly retains prior
resources and recording ancestry. A continued Genesis world cannot change its
specification or downgrade to an earlier edition. `worldSpec` is recorded in the
replay, and the state binds the complete canonical specification to its generator
content identity. Genesis departure into Long Night is explicitly refused until a
world-preserving handoff is qualified; its save remains available.

The retained core has an 18 m northern gate opening. Generated roads connect to
that opening through an independently checked 4 m vehicle sweep. New road vehicles
face the gate. The same vehicle, ammunition, health, machine and economy records
continue into the expanded districts. Aircraft can launch immediately and use
admitted district aprons, with a new-only 64 m ceiling. No machine is teleported to
meet an objective. Ground lifts use explicit E interactions between validated
surface and maintenance endpoints; both static and occupied machine volumes are
checked before transfer. Machines cannot be boarded through a basement ceiling.

Four generated operations reuse that state: a road supply recovery and return,
district aerial surveys with a remote interior recovery, underground regulator
recovery, and a motor-depot circuit. Their cargo occupies the existing inventory;
their one-time rewards enter the existing economy ledger. `run.genesisObjectives`
provides immutable operation/stage records for presentation. The active objective
is selected by `state.genesis.operation` and `stage`; there is no separate UI
completion authority.

Finite ammunition, medicine, portable repair kits and salvage occupy admitted
world sites. Unique IDs are retained in `genesis.collected`; ammunition and actual
healing/repair transfers use the existing playability resource counters. A repair
cabinet issues a portable kit, consumed by E beside a damaged owned machine.
Salvage pays 15 credits once. Trading cooperatives provide an explicit emergency
rule: six handheld reserve rounds when completely empty, health up to 35, and
nearby depleted owned mounted rigs or hulls up to twelve reserve rounds / 25 hull.
Repeated E without intervening depletion cannot increase these resources.
An actionable nearer supply wins over a nearby lift; the current mission's
explicit interaction keeps priority.

## Spatial working set and invariants

The generator's retained 64 m buckets select conservative candidates, then the
vendored VANILLAJS 3.5.0 `sweepAABB` performs the narrow phase. No unvendored donor
API is used. The vendored collision module does not contain the forthcoming
upstream retained-index API; this bounded city-specific adapter is temporary.
All generated static collision includes the retained core, actual actor extents,
the occupied layer and both parked machine volumes. Rendering activation never
decides simulation participation.

Old core patrols retain their bounded authored lanes and continue simulating.
Their static set can remain the core boxes because generation admission excludes
every generated box from the complete core rectangle. General player ray queries
use the indexed full world. Site interactions use a bounded nearby bucket set;
pickup invariant membership uses the admitted stable-ID map. No district dormancy
or offscreen reward policy was introduced.

| Contract | Predicate / commit point | Violation disposition |
| --- | --- | --- |
| INV-GEN-DATA-001 | State specification and content ID equal the admitted world on each accepted tick. | Stop before publication; retain last state and input history. |
| INV-GEN-SPACE-001/002 | Known surface/maintenance layer; machines remain at surface level. | Same invariant fault boundary; blocked lift/boarding is ordinary rejection. |
| INV-GEN-PROGRESS-001 | Bounded ordered operation and stage indices. | Stop before publication. |
| INV-GEN-REWARD-001 | Completed prefix and cumulative mission reward agree exactly. | Stop before publication; no duplicate payout. |
| INV-GEN-SUPPLY-001/002 | Monotonic unique pickup custody; repair kits plus consumed kits equal collected kits; salvage payments equal collected salvage; emergency claim count is monotonic. | Stop before publication. |

## Executed and pending qualification

The first integrated working snapshot passed 16 Bun 1.4.5 tests in 31.87 seconds:
three new Genesis tests plus all thirteen Playability core tests. The new tests
execute actual road/interior/lift traversal, remote flight/landing and v11 replay,
as well as explicit historical continuation and slot protection. Log
`/tmp/genesis-state-tests.log`, SHA-256
`87b8ce9d20c5b7e429556d816bdd6e27ce89ba76ce6c34c393d67071d6248d7a`.

The resource/lift follow-up passed five Genesis tests in 34.77 seconds, including
the real pickup-versus-lift interaction and resource lifecycle/air-height cases.
Log `/tmp/genesis-state-tests-2.log`, SHA-256
`0709c74e934831e3098f4944df440cb331f6219665d245a4392856bc1c94503f`.
The stable-ID lookup refactor followed that execution; final integrated checks
remain required and are not claimed here.

`scripts/genesis_route_receipt.mjs` uses public commands for all four operations,
bounded road-graph routes and explicit recorded segment continuations. The first
attempt exposed an actual aerial-objective bug: the site's air layer was compared
to the retained surface layer. The check now compares flight altitude/radius and
uses ground layers only for ground objectives. The failed attempt is preserved
under `.evidence/genesis-route/`; it was interrupted with exit 130 after identifying
the non-progressing survey. The corrected full route is still running at this
documentation boundary, with partial saves under `.evidence/genesis-route-2/`.
No complete-route or packaged-browser pass is asserted by this record.

Outstanding: final full-route/peer/browser evidence, current integrated regression
and CI, and owner gameplay acceptance. Generated encounter placements are admitted
but expanded opponent classes/behaviors belong to SEC-COMBAT-001. Presentation,
human pacing and enjoyment remain separate acceptance concerns.

## Complete route receipt

The corrected direct route completed all four operations, with 1,125 total
operation credits and no retained mission cargo. It executed 73,363 ticks
(20 minutes 22.717 seconds simulated), including two actual 36,000-tick
continuations. Recorded travel was 1,041.4 m on foot, 4,649.4 m by road and
3,006.0 m by air. These are direct controller timings, not human pacing claims.

| Operation | Direct simulated duration |
| --- | ---: |
| Road supply recovery and return | 169.233 s |
| District flight, remote recovery and return | 282.617 s |
| Underground regulator recovery and return | 179.417 s |
| Motor-depot circuit | 591.450 s |

The completed replay is 1,640,613 bytes and reconstructs byte-for-byte. Evidence
under `.evidence/genesis-route-2/` includes genuinely reached start/car/interior,
air-ready/remote-pad/return, underground and complete saves for browser import.
`route.json` SHA-256:
`9cb767799982880144c600a443fa6eda69d3645e060f1de2a494a16e2e571368`.
`replay.json` SHA-256:
`c6d68f7182c869adbe8b0924c635d36f90fc887453fbabdea0db733f0c300099`.
`complete.json` SHA-256:
`ddd5a23a501d14b6b52f25b09d0586c57777dc613c0ca7d8ea503b59491ab4ff`.

The first full verification took 95.713 seconds, which prompted the bounded
profile/parity work in [SEC-WORLD-001-OPT.md](SEC-WORLD-001-OPT.md). The full-route
success does not erase this load-cost limitation or establish owner enjoyment.
