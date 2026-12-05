# Original native opponents

HOSTILE CITY gives each original opponent class a different silhouette: a
four-duct drone, upright sentinel, six-wheel patrol rover, industrial walker,
armoured road interceptor, winged air interceptor and shielded tripod guardian.
Red sensors face the player; five physical integrity lights and a brief damage
flash make hits readable. Defeated bodies disappear and their finite supplies
are displayed at the authoritative admitted drop position.

| Class | Body dimensions (metres) | Boxes |
| --- | --- | --- |
| Security drone | 1 × 0.6 × 1 | 26 |
| Ground sentinel | 0.9 × 1.8 × 0.9 | 21 |
| Mobile patrol | 1.3 × 1.1 × 1.6 | 25 |
| Industrial defence | 2.1 × 2.8 × 1.8 | 31 |
| Road interceptor | 2.6 × 1.4 × 3.4 | 25 |
| Air interceptor | 2.4 × 0.9 × 2.4 | 19 |
| Facility guardian | 1.6 × 2.3 × 1.5 | 21 |

`src/hostile/models.js` is the complete original procedural source, licensed
Apache-2.0 with Seclusion. No meshes, textures, audio recordings or designs were
copied from another game. No donor repository was modified or imported. The
existing pinned `boxVertices` renderer primitive and local `RigidMesh` supply
the complete rendering dependency closure; this change adds no runtime assets
or packages. The existing vendor lock records FPSJS commit
`f0cc54bb5b9df01b3a65ea1c90f3cbedb43050e12c1107b0c112890bff8862e7` and
VANILLAJS commit `9d95d74b355ec17add32db0b55f0f71130f9c004`.

The collider and hit box remain the authoritative catalogue AABB. Every model
is fitted inside an inscribed horizontal cylinder so independent turret and
body rotation stay within that box. Hover bob has explicit vertical clearance.
The conservative collider can contain empty space between limbs; it does not
rotate with cosmetic animation. Animation consumes `state.tick` and observed
poses only. It cannot move actors, activate encounters, deal damage or grant
resources. Dormant solid bodies remain visible. Active actor draw distances
exceed every current weapon and perception range. All 35 admitted actor slots
are available, without hiding extra nearby colliders.

At most 70 body/detail buffers and 35 drop buffers are retained. Repeated damage
updates existing buffers. `HostileView.dispose()` clears model references before
the enclosing `StreetView` disposes its shared renderer and GPU resources.

Executed `bun test tests/hostile-presentation.test.js`: 3 passed, 0 failed,
6,852 assertions in 0.766 seconds. These check all seven shapes across 64
facings, three health levels and two flash states, full 35-body visibility,
40 repeated presentation damage/defeat cycles, layer selection, immutable
simulation observations, collected-drop removal and bounded buffer ownership.
These presentation fixtures do not establish authoritative combat correctness.

`scripts/hostile_assets_browser.py` rendered the actual packaged native models
in Chromium 141.0.7390.37 / Playwright 1.56.0 with SwiftShader. The preserved
[receipt](evidence/sec-combat-001/native-assets.json) binds package and model
hashes. The [intact](evidence/sec-combat-001/original-opponents.png) and
[damaged](evidence/sec-combat-001/damaged-opponents.png) displays are actual
renderer screenshots, explicitly an asset inspection rather than a playthrough.
All seven renderer owners released their three buffers. The first browser
attempt failed because `LICENSE` triggered a download; that failed receipt
remains under `.evidence/sec-combat-001/assets-attempt-1`. The second display
showed the back of models; front-view inspection then exposed obscured drone
and aircraft integrity lights, corrected before the fourth successful display.

Limitations: these are deliberately modest native box models, without skeletal
animation, textures or enhanced lighting. Screenshots are not owner acceptance
or native-hardware performance evidence. Integrated gameplay visibility,
audio and final packaged combat acceptance remain separate required gates.

## Integrated combat presentation

`StreetView` now owns the bounded hostile view and draws it from the exact
campaign pose. Four original mounted profiles have different parked geometry
and operator silhouettes: paired road emitters, broad arc-projector housing,
winged aircraft pulse pair and a long narrow signal lance. The cockpit reads
magazine capacity, reserve, reload progress and readiness directly from that
rig's state, including immediately after loading an unfinished reload.

Handheld and mounted profile shots select eight different original synthesized
cues. Actor HP reductions create hit feedback; defeat adds a short gold marker
and disable cue; a collected physical drop plays a supply cue. All events are
state deltas, never animation callbacks. Historical cue order remains unchanged
and the original 13 PCM buffers match the executed `23bc2eb` producer aggregate
SHA-256 `a34335460206f75ed8289cea0d2c4d507bd011408866c5dba51fa000d766f09d`.

Executed the five targeted/inherited suites `hostile-feedback`,
`hostile-presentation`, `music`, `free-city-feedback` and `combat-feedback`:
18 passed, 0 failed, 6,919 assertions, 3.90 seconds. The gameplay browser route
and owner evaluation remain outstanding; the asset screenshots above are not
substitutes for either.
