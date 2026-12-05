# SEC-WORLD-001 · independent integration review

The generator/admission author reviewed the separately authored campaign
integration, presentation, workbench and save changes. The generator, its
spatial index and its tests are excluded from claims of independent review.
The review includes source inspection, actual public-command routes and actual
packaged Chromium form/playtest input. It does not establish owner acceptance.

## Findings and closure

**Medium · road boarding through a basement floor.** At intermediate commit
`b91f0506bae9a4153b5c16b9ffafadab429bff4e`, `src/city/state.js` checked planar
vehicle reach without requiring surface elevation. A real seed-4 route parked
the car outside the building directly above its larger underground footprint.
After entering the maintenance room, pressing E beneath the car attempted road
mode and faulted with `INV-GEN-SPACE-002: Machines remain on the surface`.
The preceding valid state/history was retained, but ordinary play stopped.

The route uses public commands only: board the car, drive through `[0,54]`,
`[0,80]`, `[0,128]`, `[165.8,128]`, `[165.8,183]`, exit, enter room 0 of
`district-3-building-0`, use its lift and walk below the car. After 7,388
admitted commands, the courier is at `[165.833333,182.9999]`, elevation −4.8,
and the parked car is at `[165.801593,182.710991]`, hull 100. No pose or state
was injected. Replaying those same commands against the archived intermediate
commit reproduces the fault on the next E command.

Commit `39725f9` (tree `e925cc711a1212a1bcb017ba9516fa9008651e11`) adds the
explicit surface-level requirement. The same route now returns `out-of-reach`,
remains on foot underground, retains the vehicle and position, and reconstructs
the resulting replay exactly. The new
`tests/genesis-level-transfer.test.js` passed 11 assertions in 14.47 seconds.
The local proof is `.evidence/sec-world-001/underground-board-reproduction`:

| Evidence | SHA-256 |
| --- | --- |
| Admitted commands and pre-action state (`before.json`) | `f1723a11c98239aa49f0eb1f01ef1b48d9d46f7dce0bb6057e625bffd635670f` |
| Pre-fix rejection (`result-before-fix.json`) | `3b3958f5ff9025ca98fc0252148ebb3834a2ecf74603d45ba1690c058c03700f` |
| Corrected outcome (`result-after-fix.json`) | `6d8851299b21886380ba9737b50a86b9da42e9c985c21c5fbddeab053502c59c` |

These are unreleased implementation intermediates; resource fields evolved
between them. The comparison reconstructs commands under each exact source,
not an assertion that different draft result schemas are identical.

**Medium · lift destination omitted parked machines.** Source inspection found
that lift transfer checked static geometry and hostile actor bodies but omitted
the owned road/air bodies. `39725f9` routes the destination check through the
same layer-aware spatial boundary used for ordinary movement, including parked
machines. This was a source finding; no full public-command blocked-lift
reproduction is claimed. Normal lift entry/return and underground history are
covered by the executed integration routes.

**Low · a stale asynchronous import could replace a newer accepted draft.**
Workbench import awaited `File.text` without identifying the current request.
A controlled browser I/O delay reproduced a first import completing after a
successful Revert action and overwriting that newer draft. The public file and
button controls were used; only file-read completion scheduling was controlled.
No campaign state or simulation input was injected. The failed pre-fix receipt
is `.evidence/sec-world-001/workbench-race-reproduction/manifest.json`, SHA-256
`eec4c182348e5c2e2e9aacc9111d25c252c7e2bb7bdd05c3258d6736c5876ad2`.

Commit `409471b` identifies import and world-mutation intents. The corrected
browser check proves stale publication is ignored and a pending valid import
still completes while the preview camera changes. Preview, resize and export
do not cancel a pending import.

## Packaged workbench execution

The final clean package at commit `809473758782fd65e2b4b060b5634006ab852705`, tree
`a8ff3e676be41e2a664b12681e4eea7e846a7f71`, passed eleven checks in 11.693 seconds
using Chromium 141.0.7390.37 / Playwright 1.56.0 / SwiftShader. The run exercised
generation settings, map/perspective controls, position/size/colour edits,
blocked edits, malformed imports, Revert, export/import, import ordering,
launching the edited world, actual keyboard movement/fire, local save/Continue
and Restart. Restart retains the complete seed/settings/edits, resets tick and
supplies, and preserves the previous explicit local save. This closes the
separately reported default-seed restart defect corrected in `e42c403`.
The edited v11 save also verified byte-for-byte in Bun 1.4.5. The retained-core
HUD now correctly shows Stillwater Garage (`3958d56`).

Three full generated worlds (seeds 0, 2096 and 4,294,967,295, varying densities)
were independently serialized in Chromium and Bun with identical bytes.
Rendering and preview selection only consume state. Reading the accepted
campaign after preview/edit work showed tick zero and original 6/48 readiness;
only actual playtest input advanced it.

[The tracked receipt](evidence/SEC-WORLD-001-WORKBENCH.json) records the eleven
checks, exact package and evidence hashes. Every served runtime file was
independently matched to `git show 8094737:path`; all 173 runtime files also
matched the working source at execution start. Independently packaging the
archived commit produced the same ZIP bytes as the lead agent's package:
`c180e8c85e3efe9d1527572d3d4fde630729f1b5b83f90e7b8717b197b330272`.
The raw receipt is
`.evidence/sec-world-001/workbench-final-8094737/manifest.json`, SHA-256
`0e1efeb8588240bad2ca09967518e33cd2338c74780e85e877b2870dee9d0d79`.
The earlier successful 409471b execution is retained separately in
[its archived tracked receipt](evidence/SEC-WORLD-001-WORKBENCH-409471b.json).

![Actual dense-city workbench preview](evidence/sec-world-001-workbench-preview.png)

![Actual edited-city playtest from Garage 09](evidence/sec-world-001-workbench-playtest.png)

Earlier attempts remain preserved: a successful development rehearsal; the
expected pre-fix race failure; a driver-only native-function restoration error;
and a too-short automated keyboard F press ending between ticks. The driver now
restores the file method inside a function and holds keyboard fire through an
admitted tick. Quick mouse-click qualification belongs to the inherited shared
input contract and was not replaced by this keyboard check.

## Limits and remaining work

The final optimization was independently inspected and its three targeted
spatial/cache tests were rerun: three passed, zero failed, 2.07 seconds. Log
SHA-256 `b22e5f7924f051fa76ef8e7dd09341681029479788b695bf92497ec7fa240720`.
Swept candidate selection includes both complete endpoint bodies and retains
inclusive contact. Existing patrol movement stays within its admitted core
lane envelope, so querying additional generated geometry does not introduce
a new contact outside the original reference domain. Dynamic bodies and
movement-candidate ordering remain unchanged.

Review caught an immutability gap while the static-pose cache was still a
working candidate: the two opened gateway boxes had mutable vector arrays.
`8094737` copies/freezes every retained core and gateway geometry vector. The
cache is scoped to an owned immutable world, with complete x/z/radius/elevation
keys, frozen plain data points, zero movement and no dynamic blockers. Foreign
worlds, moving queries, malformed inputs and door/guard/parked-machine queries
take the reference path. Entries are bounded to 256, including false results.
The executed tests attempt mutation of every exposed core vector and compare
accepted/rejected, boundary, dynamic, layer and world-isolation cases. The
author's separate full replay and per-tick evidence is recorded in
[SEC-WORLD-001-OPT.md](SEC-WORLD-001-OPT.md); this review does not relabel that
author execution as independently rerun.

The generated districts remain visually simple with open space between
intersections. This receipt is a workbench and short playtest observation, not
city-scale traversal, live mission duration, native GPU performance or owner
enjoyment. Whole-city native-input traversal, exact-head CI and final owner
feedback remain separate requirements. No open defect remains in the reviewed
integration scope at 8094737. The review does not claim a later head was executed
or establish final owner acceptance.
