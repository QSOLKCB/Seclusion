# Hostile City · v1.9.0 candidate

New Game places you in Garage 09 with a loaded **12 / 48 pulse carbine**, an armed
road vehicle and an aircraft. Approach the gold terminal and press **E** to choose
Breaker Line: deliver a medical shipment for the Guild or expose a containment
record for Black Circuit. Follow the gold destination on the map and cockpit
compass. Both routes connect facility combat, road interception, flight, remote
exploration, underground recovery and a return with persistent mission cargo.

The 1,024 × 1,024 metre city, generated interiors and exploration operations from
Genesis remain available, alongside the Free City contracts, Armoury and Machine
Garage. Hostile City adds seven original opponent silhouettes and behaviors,
distinct weapon balance, general combat, finite enemy supplies and defeat recovery.
This is a review candidate. Owner gameplay acceptance is outstanding.

## Playing the operation

WASD moves on foot or controls the vehicle. Mouse aim, LMB fire, RMB focus, R reload
and E interact are shared. Space brakes; Q/Z changes aircraft altitude. Stop before
exiting a car; stop and descend above a clear landing apron before disembarking.
M opens the city map. Escape pauses and releases pointer lock. The first click that
captures the pointer does not fire. Keyboard alternatives, touch and gamepad remain.

The operation begins at the physical Garage terminal. The road depot leads into a
connected facility guarded by an industrial unit. Recover its breaker key, clear
the road interceptor and return to prepare the aircraft. An airborne interceptor
guards the carrier route. Land in the far district, explore the selected faction
destination, descend through a maintenance lift for the routing cipher and return.
Guild relief uses a different clinic destination, changes faction standing and
provides treatment; Circuit disclosure pays more and supports its faction.

Enemies pursue within bounded territories, use sight and physical clearance,
reposition, return or patrol according to class. Cover blocks attacks. Their
displayed bodies, collision and hit queries share the authoritative pose. Defeated
units stop moving, attacking and blocking; their supply cache remains until an
eligible nearby interaction collects it. Airborne drops use admitted ground sites.
The default seed has 19 new opponents; the admitted catalogue is capped at 35.

## Equipment and resources

Stock handheld profiles use the same fictional pulse-cell inventory:

| Equipment | Damage | Magazine | Interval | Reload | Range | Heat per shot |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| AR-09 Pulse Carbine | 2 | 12 | 0.20 s | 0.60 s | 55 m | 12 |
| HX-12 Compact Array | 1 | 24 | 0.067 s | 0.80 s | 32 m | 8 |
| VX-7 Energy Projector | 7 | 4 | 0.467 s | 1.20 s | 40 m | 35 |
| SR-4 Signal Instrument | 4 | 6 | 0.367 s | 0.90 s | 110 m | 24 |

Spread, heat and module trade-offs are applied by simulation; Armoury comparisons
and current practice use those same statistics. Each frame has its own original
model and synthesized firing cue. The HUD distinguishes ready, reloading, empty,
no reserve, cooling, overheated and unavailable states. Practice consumes no
campaign resources.

Road and aircraft ammunition belong to their respective mounted instrument.
Each starts with 12 loaded / 48 reserve cells. The road Vector Pulse Turret can be
replaced with a slower Works Arc Projector; the aircraft Sky Pulse Pair can be
replaced with a longer-range Signal Lance. Purchase and fit these at a nearby
workshop with the owned machine parked beside it. Equipment changes move magazine
overflow into reserve or reject when it cannot fit; entry/exit grants no ammunition.
Cockpit and world models, firing cues, reload display and hull damage reflect the
selected rig.

Lit cases, depot services and finite enemy drops supply ammunition, medicine,
repair and salvage. E collects within physical reach. A full inventory leaves
the supply available. Garage 09 and generated depot recovery provide a route out
of legitimate depletion without requiring credits or a mandatory hostile kill.
After defeat, aircraft loss or a disabled road vehicle, **Recover at Garage 09**
returns the courier and owned machines to admitted clear positions. It preserves
cargo, kills, collected identities and rewards; any emergency resources are
explicitly recorded. Repeating a successful recovery cannot duplicate its grant.

## Compatibility and evidence

Current history uses `seclusion.hostile-city.v1`, content
`seclusion.hostile-city.content.v1` and a separate v12 save slot. Existing saves
retain their edition until an explicit validated continuation. A historical
six-round heavy magazine transfers excess rounds to reserve when adopting the
new four-round profile. Unsupported capacity rejects without changing history.
The ordinary journey continues across bounded recording segments with the same
state and input. External saves still verify the complete anchored history.
Generated-world history cannot silently downgrade into Long Night.

[Core contracts and direct-route evidence](SEC-COMBAT-001-CORE.md),
[original asset provenance](SEC-COMBAT-001-ASSETS.md),
[recovery record](PLAYABILITY-REVOLUTION-RECOVERY.md) and the
[owner playthrough checklist](GAMEPLAY-001.md) separate implementation, execution
and owner acceptance. [The complete native mission browser route](SEC-COMBAT-001-BROWSER.md) passed: 11 min 48.1 s of simulation, 12 min 25.0 s wall time, eight hostile defeats and the final Guild reward. Both 979,087-byte exports matched pinned Bun exactly. Exact-head CI remains pending at this documentation boundary. Frozen runtime `3bced16` passed 255 Bun
tests, 12 Python tests and 25 vendor checks; the later checkpoint correction has
separate targeted coverage. [One thousand public resource lifecycles](evidence/SEC-COMBAT-001-PUBLIC-RESOURCES.json) passed for seeds 0–999, including actual collection, firing, reload, save/restore, continuation and duplicate-collection rejection. [Final equipment and Foundry browser checks](SEC-COMBAT-001-UI.md) bind the later frozen runtime separately. These are not a completed owner test.

Known limits include simple native graphics, modest encounter density, open
spaces between some facilities, bounded local navigation and visible long-history
save/reconstruction cost (15.69 s save and 16.06 s Continue in the recorded full browser route). Direct public-command Guild/Circuit routes take roughly
10 minutes; these do not establish human pacing or meet every earlier duration
target by themselves. No artificial delay was added. Broader mission diversity,
balance and enjoyment remain subject to owner feedback. Enhanced graphics are
[blocked on specific upstream releases](SEC-VISUAL-001-BLOCKED.md).
