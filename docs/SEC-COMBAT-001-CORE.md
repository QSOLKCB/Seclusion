# HOSTILE CITY authoritative candidate

This is an implementation checkpoint, not gameplay acceptance. The new identity
is `seclusion.hostile-city.v1`, content `seclusion.hostile-city.content.v1`, and
campaign save version 12. Earlier city, Playability, Genesis and Night kernels
remain selected by their original identities. Explicit `continueHostile` anchors
verified history and preserves depleted supplies, world settings and progression.
A new campaign alone receives twelve loaded and forty-eight reserve pulse cells.
Long Night departure rejects generated-world histories rather than discarding them.

Seven original classes use different body dimensions, heights, durability,
speeds, perception, engagement ranges, firing intervals, pursuit bounds and drops.
`run.hostileCatalogue` supplies immutable admitted class/home/body records;
`state.hostile.actors` supplies the sole authoritative pose, health and finite
behavior state. Living dormant actors retain physical/hit presence. Dormancy
suspends decisions beyond each declared perception radius plus 35m; return and
search are bounded. Rendering working sets never decide activation. Disabled
actors cease movement, attacks and active collision, while their defeat record
remains available for one physical supply claim.

Player, mounted and opponent damage share city health/hull and the nearest
eligible actor hit boundary. Environment and actor AABBs derive from those same
poses. Indexed static sweeps and reciprocal living bodies admit movement. The
city-specific detour policy considers at most 192 nodes within a finite 48m pedestrian or 96m road
neighborhood, replans at most every 45 ticks, and retains at most 24 waypoints.
This is a bounded Seclusion behavior adapter over pinned sweep/ray contracts.

The four handheld frames use the same compatible fictional pulse-cell reserve,
with magazines of 12/24/4/6, and distinct damage/rate/range/spread/heat/reload.
Equipping a smaller magazine transfers overflow into reserve or rejects when
that would exceed 96. It never refills ammunition. Road and aircraft mounted
slots own separate pools under `state.playability.mounted`; their two compatible
instrument choices differ in capacity and behavior. Purchase/configuration
records require the nearby parked owned machine and a physical workshop. Shared
issued, bought, fired and remaining ledgers remain authoritative.

`run.hostileObjectives` resolves the current faction branch. The Breaker Line
connects road interception, facility combat, core preparation, aerial combat,
remote interior exploration, underground recovery and extraction. Guild relief
visits a different remote clinic and returns medical cargo; Circuit disclosure
visits the security facility. Their final faction consequences use the existing
`guild`/`syndicate` ledger. Rewards and the Guild medical restoration occur once.
The four existing generated-city operations remain available.

Explicit death/crash recovery, also available when the road hull is zero, searches a bounded set of core poses for the
courier and both owned machines against static and living actor bodies. It never
moves or revives opponents, rewinds cargo, or clears collection/reward custody.
Recovery raises health to at least 75 and each hull to at least 50; only empty
ammunition pools receive emergency reserve, with grants recorded in the existing
ledger. Repeating recovery in a running campaign is rejected. Live 36,000-tick
continuations retain the same edition and verified prefix.

Executed at this checkpoint: three equipment/catalogue tests, including 1,000
handheld/mounted resource cycles and 32 generated placement seeds; twenty-one
integrated equipment/FIX/GENESIS tests; and three new Hostile state tests,
including a public faction/reload/v12 round trip, 1,000 labeled reducer-fixture
defeat/pickup cycles and blocked recovery placement. Fixture tests are not human
or browser traversal claims. The completed route and navigation qualification are recorded below. Packaged
Chromium, final independent review, current CI and owner acceptance remain
separate mandatory gates.


## Complete mixed-domain operation qualification

Both faction branches completed using only public movement, aiming, firing,
reload, interaction, faction choice and same-edition continuation commands.
Each route defeats the facility guardian, road and airborne interceptors,
collects the guardian's physical ammunition cache, explores a remote interior,
uses its underground lift and returns the operation cargo. Eight new opponents
were disabled per route; inherited core opposition was also engaged. No state or
pose injection, hidden resource refill or artificial wait was used by the route.

| Route | Accepted ticks | Direct simulated duration | Foot / road / air distance | Reward |
| --- | ---: | ---: | --- | ---: |
| Guild clinic relief | 36,383 | 606.383 s | 1,810.930 / 468.078 / 1,094.548 m | 350 |
| Circuit security disclosure | 37,021 | 617.017 s | 1,859.081 / 468.078 / 1,094.548 m | 400 |

Each crosses the real 36,000-tick segment boundary once, completes all ten
operation stages and returns with empty mission cargo. These direct controller
timings are shorter than the intended 15–30-minute standard human-operation
guidance. They establish traversable connected play, not representative human
pacing or entertainment acceptance.

The committed driver is `scripts/hostile_route_receipt.mjs` at `877e5de`.
Reproduce each branch with:

```sh
SECLUSION_HOSTILE_BRANCH=guild SECLUSION_HOSTILE_ROUTE_OUT=.evidence/hostile-route-guild bun scripts/hostile_route_receipt.mjs
SECLUSION_HOSTILE_BRANCH=circuit SECLUSION_HOSTILE_ROUTE_OUT=.evidence/hostile-route-circuit bun scripts/hostile_route_receipt.mjs
```

Full histories are 829,123 / 844,647 bytes. Both reconstruct byte-for-byte under
final authoritative source `b0c670c9c6d3ebe70beac1df82ee2eddba5dfd3b`, tree
`c17b8a8d6b0ccf563e5422f425d97aceb025fae9`. Final rechecks took 27.326 / 26.111
seconds on the shared Bun environment while other qualification ran. Slow full
history loading remains a limitation. These CPU observations are not browser
frame-rate measurements or owner-hardware results.

The tracked [route receipt](evidence/SEC-COMBAT-001-ROUTES.json) binds source files,
commands, route measurements and local evidence hashes. Full files and genuine
stage saves are under `.evidence/hostile-route-final-{guild,circuit}`. Earlier
failed driver attempts are retained: an already-advanced stage was incorrectly
used as a car destination, and two direct long foot searches exceeded their
bounded driver search. The corrected driver follows admitted road graph edges
for long pedestrian journeys. No failed attempt is counted as a pass.

Separate executed correctness coverage includes 1,000 weapon/mounted kernel
cycles, 1,000 defeat/physical-drop reducer fixtures, and 1,000 admitted nearby
opponent cases comprising 4,000 movement/occlusion checks. The latter checks
include separation, static geometry, pursuit/movement limits and no attack
through environment occlusion. These are explicitly fixture tests, not 1,000
complete public missions. A distinct public save/resource endurance belongs to
the final acceptance inventory.

Independent review exposed an empty-route replan bypass and historical heavy
magazine continuation overflow. Both are corrected and tested. New continuation
moves excess loaded cells to reserve or rejects before mutation, and explicitly
cancels a prior-edition reload while preserving all cells and its archived prefix.
Disabled-road rescue remains available after finite repair supplies are spent.
If recovery happens at the last tick of a segment, its result is a checkpoint
ready for same-edition continuation rather than an inadmissible extra tick.
The latest six state tests passed in 4.14s; earlier combined 13 core/model tests
passed in 4.93s. These executions are individually recorded, not a claim that
all final integration/CI/browser gates have finished.
