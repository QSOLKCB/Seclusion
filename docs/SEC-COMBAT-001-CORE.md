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

Explicit death/crash recovery searches a bounded set of core poses for the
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
or browser traversal claims. The full combined mission route, navigation and
occlusion endurance, packaged Chromium, independent review, current CI and owner
acceptance remain unfinished and mandatory.
