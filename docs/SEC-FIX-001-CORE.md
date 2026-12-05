# SEC-FIX-001 authoritative gameplay contract

The corrected city declares `seclusion.playability.v1` with content
`free-city.playability.v1`. Existing city, Armoury, Patrol, Free City and Machine
Garage recordings retain their original rules. `continuePlayability` verifies
and anchors the predecessor; it preserves depleted ammunition, earned money,
encounter damage and existing equipment. It rejects an overlapping active
opponent pose before exposing a new run. This is an explicit continuation,
never an automatic rewrite of an imported save.

The original AR-09 Service Carbine has a six-round magazine. A fresh corrected
game issues **6 loaded / 48 reserve**, rather than overfilling that original
weapon to the proposed twelve rounds. Ground equipment still uses the qualified
Armoury timing and spread. Ground magazine + reserve + spent shots equals
initial issue + paid ammunition + recorded physical/emergency grants. The new
reserve ceiling is 96. Historical limits remain 6 / 24 and the original ledger.

The original fictional mounted pulse rigs each start at **12 loaded / 48
reserve**, deliver two damage units, use a 10-tick firing interval, 36-tick
reload, 12 heat per shot and one heat dissipation per tick. The road rig and
air rig are two separately owned campaign resources. Selecting a different
owned chassis transfers that domain's existing rig; entering, exiting,
checkpointing or changing the chassis never issues rounds. Mouse turn/pitch
aims the rig; lateral input steers the chassis. The authoritative camera aim
and chassis headings are distinct. Road and air mounted fire select the
nearest eligible ordinary patrol, mission actor, annex guard or sortie drone.
Static geometry and unoccupied machines occlude shots. A neutral convoy blocks
fire but cannot be damaged by the player.

Ammo, medical and road repair pickups use stable world identities and **E**
within 1.6 metres plus a clear world segment. Mounted-cell crates additionally
require the owned road/air machine within eight clear metres. The first ammo box is beside the
starter garage. Supplies are finite and disappear only after a successful
transfer. Full health/hull or unavailable capacity retains the item. The
emergency station behind the garage terminal uses a deliberately replenishable
policy: only a completely depleted handheld pool can receive six reserve
rounds; only an empty mounted pool belonging to a stopped, unoccupied machine within
eight clear metres can receive twelve reserve rounds. The remote aircraft is
never replenished from the garage station. Each
claim and every issued round enters the same replayed ledger. No fee, hostile
encounter, save reload or passage of wall-clock time is required. Further claims
require spending the previous rounds. This repeatable recovery rule is explicit
in `seclusion.field-supplies.v1`.

Patrol poses are committed, canonical 3D positions instead of an unconditionally
advancing visual oscillation. Player, road and air movement sweep their actual
conservative boxes against active bodies. Enemies test the player, parked
machines, static geometry and the accepted poses of other opponents in fixed
catalogue order. Active enemy poses also drive hit tests and rendering. Defeated
and retired bodies are excluded. Vehicle dismount tests all four cardinal exit
positions. Overlapping historical continuations and encounter activation are
rejected with recovery instructions instead of silently teleporting the player.

The implementation reuses the already pinned VANILLAJS `sweepAABB` API in
`vendor/fpsjs/vendor/vanillajs/modules/collision/index.js`; no donor or vendor
files change. This is finite game-specific collision policy, not a new engine.
Existing static collision, road dynamics, flight dynamics and ten-column input
records remain shared.

| Invariant | Commit boundary | Failure |
| --- | --- | --- |
| INV-SUPPLY-001 | Accepted tick | Unique, monotonic known pickup custody |
| INV-SUPPLY-002 | Accepted tick | Issued, purchased and collected handheld rounds reconcile |
| INV-MOUNTED-001 | Accepted tick | Bounded independent mounted pools and timers reconcile |
| INV-SOLID-001 | Accepted tick | Exactly five finite committed patrol poses |
| INV-SOLID-002 | Accepted tick | Player volume excludes active opponent volume |
| INV-SOLID-003 | Accepted tick | Active opponent volumes remain pairwise separate |

A failed invariant stops publication and retains the last accepted run through
the existing fault boundary. Resource admission rejection is ordinary gameplay.
The new tests exercise public-command firing, reloading, pickup collection,
zero-ammunition historical continuation, emergency recovery, live patrol
separation, mounted ordinary-opponent damage, replay tampering, exit/re-entry,
fast and altitude-separated sweeps, and 1,000 resource/reload lifecycle cycles.
Browser acceptance, full integrated qualification and owner enjoyment remain
separate gates in the recovery record.

Review corrections additionally reject continuation when an existing parked
machine intersects an active opponent. Dispatch activation uses the same whole
occupancy check: if a convoy or hostile spawn is occupied, passive tick progress
continues but the dispatch stays accepted and retryable, with no partial actor
activation. A full or otherwise unavailable supply case falls through to normal
interaction, so it cannot consume vehicle boarding or a required contact.

Current mission actors can detour around one intersecting rectangular obstacle
by qualifying up to two corners and all three swept route segments. The search
is limited to eight intersecting boxes and sixteen corner pairs per box, uses
real world/parked-machine clearance and stays within that actor's authored
bounds. It is a finite application policy; complex multi-obstacle pathfinding
is not claimed. Historical actor kernels retain their straight/axis-slide policy.
Hostile shots in corrected rules require at least 0.8 metres of engagement
distance, greater than the foot/body contact envelope. Patrols retain their
bounded lanes. Mounted aim is canonicalized with the declared Free City
`wrap`/`angle` arithmetic before it enters state or replay.
