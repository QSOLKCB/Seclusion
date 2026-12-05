# SEC-WORLD-001 packaged native browser route

The final native browser route and both Bun peer restorations passed against the immutable v1.8.0 candidate at
`809473758782fd65e2b4b060b5634006ab852705`, tree
`a8ff3e676be41e2a664b12681e4eea7e846a7f71`. This record covers the ordinary root-page
New Game, ground movement, generated interiors and basement, road travel, aerial
surveys, landing, and persistence. It does not establish owner gameplay acceptance.

## Scope and method

The driver starts a clean profile at the packaged `/Seclusion/` root page. It
uses the visible New Game, keyboard WASD/Q/Z/Space/E, map, Save and Continue
controls. It reads the public HUD and the generated world's declared routes to
choose destinations. It never injects position, resources, health or progression.
A separate warmed generator call measures generation cost without changing the
active campaign. Browser requests are confined to the local package.

The route boards the starter armed car, reaches a district depot, parks, walks
through admitted corridors to recover the supply case, traverses an underground
maintenance room and returns through the same lift. It reboards the parked car,
follows a loop through two districts, returns the case to Garage 09 and boards
the original aircraft without resetting resources. It surveys Signal Gardens
and Ferrite Works, lands at the latter's apron and disembarks. Save/Continue must
produce exactly the same exported history. Bun restores both exports using the
same package's authoritative module and must reproduce the exact bytes.

The browser route completes the first operation and the first two survey stages
of the second. The separate complete four-operation command route is recorded in
[the core evidence](SEC-WORLD-001-CORE.md). Neither is a human duration estimate.
Combat qualification belongs to [SEC-FIX-001](SEC-FIX-001-BROWSER.md); expanded
generated opposition remains the next milestone.

## Preserved exploratory attempts

All attempts have separate directories under `.evidence/sec-world-001/`.

- `native-route-1`: failed reboarding after a successful depot, interior and lift
  route. The driver used a hard-coded car location. It now approaches the actual
  parked position reported by the public HUD.
- `native-route-2`: reboarding passed; its 100 short steering pulses did not finish
  a U-turn. The driver now uses bounded coarse/fine native pulses with a 400-step
  ceiling. Heading tolerance remains 0.045 radians and actual destinations remain
  mandatory. A late bearing error brakes and reacquires instead of remaining
  stopped indefinitely.
- `native-route-3`: completed the full browser route on frozen `409471b` runtime,
  452.536 seconds wall time and 416.917 simulated seconds. Both 561,072-byte exports
  matched exactly in Bun. That rehearsal deliberately served an older package;
  its receipt truthfully says `servedMatchesSourceAtStart: false`. It is not the
  final optimized-runtime qualification.

These failures are retained as failures; no success is inferred from a partial
route. Final results and artifact identities follow below.


## Final result

The [browser receipt](evidence/SEC-WORLD-001-BROWSER.json) records a clean source
checkout, `servedMatchesSourceAtStart: true`, every served runtime file hash and
the actual checkpoints. The [Bun peer receipt](evidence/SEC-WORLD-001-PEER.json)
restores both 557,039-byte exports exactly at tick 24,855. Their common SHA-256 is
`88902cb0ec3d57f7f543791f32ded2e7ada6c747789b59393bd76202fe5a0dd8`.

| Observation | Actual result |
| --- | --- |
| Complete browser route | 414.250 simulated seconds (6 min 54.25 s); 430.489 wall seconds |
| Sampled planar travel | Ground 509.6 m; road 1,297.3 m; air 1,052.0 m |
| Highest sampled speed | Road 8.52 m/s (30.7 km/h); air 18.0 m/s (64.8 km/h) |
| Fresh starter / mounted stores | 6/48 carried rounds; each vehicle 12/48 mounted rounds |
| Delivery and survey progress | First operation completed, 225 credits; second operation stage 2 |
| Final persistence | Ground at Ferrite Works apron; aircraft there and car at Garage 09 approach retained; health 96 and carried ammunition 6/48 retained |
| Generator / initial page readiness | Separate warmed generation 22.3 ms; page ready 539.3 ms, local navigation load 508.1 ms |
| Browser save / Continue | 5.430 s / 5.791 s, including full validation |
| Bun restoration of each export | 8.344 s / 8.906 s |

Travel measurements sample public planar positions and exclude vertical climbing,
lift displacement and vehicle handoff. Native control polling, cautious braking
and route knowledge affect the duration. No empty waiting was added to meet a
pacing target. Speeds are observations from this route, not maximum specifications.

The environment was Playwright 1.56.0, pinned Chromium 141.0.7390.37, 960×800
viewport, 919×517 drawing buffer, DPR 1, ANGLE Vulkan SwiftShader. There were
17,160 active frame intervals: median **16.7 ms**, p95 **50.0 ms**, worst **449.9 ms**.
These include native input automation and screenshot overhead. They do not prove
60 FPS or performance on the owner's GPU.

Observed visible chunks ranged from 1 to 63 of 76; retained chunks from 16 to 70.
Submitted vertices ranged from 432 to 172,692; retained visual buffers from
1,233,792 to 4,671,648 bytes. CPU geometry was 9,764,928 bytes; nearby interaction
sites ranged from zero to three. Chromium's coarse JavaScript heap observation
was 27,600,000 bytes both initially and before/after reload. That coarse figure
is not a process-memory measurement or proof of absence of growth. Raw frame
intervals and working-set samples are retained and hashed. Collision and
navigation query costs are covered separately by the generator, core and
[measured optimization evidence](SEC-WORLD-001-OPT.md).

## Genuine captures and remaining limits

These are unchanged screenshots from the final packaged run:

- [Road depot and corrected vehicle objective](images/genesis-district-road.png).
- [Connected interior recovery](images/genesis-interior.png).
- [Underground maintenance room](images/genesis-underground.png).
- [Ferrite Works aerial survey](images/genesis-district-flight.png).
- [Public full-city map](images/genesis-city-map.png).

The mounted instrument names the current district objective and separates mounted
from carried ammunition. The survey HUD shows the required 48-metre altitude.
Models remain simple and spaces between intersections can be sparse. District
map labels are small at the tested viewport, and cockpit struts partly obscure
long auxiliary objective text. These are presentation limitations, not owner
acceptance. Native mouse feel, gamepad/touch feel and hardware performance were
not newly qualified by this keyboard traversal. The [GAMEPLAY-001 checklist](GAMEPLAY-001.md)
retains the owner's authority over enjoyment, pacing and clarity.

The complete local recording is
`.evidence/sec-world-001/final-native-8094737/video/068c4704608897d52a6f4536523146fb.webm`
(42,733,287 bytes; SHA-256
`429c6f691d0ddd96f8de768756eafa279bfd937a216b2d5a0fb207d68941035b`).
A continuous, normal-speed 60-second aircraft excerpt is retained locally as
`.evidence/sec-world-001/final-native-8094737-air-excerpt.mp4`; its exact derivation
and hash are in the [video receipt](evidence/SEC-WORLD-001-VIDEO.json). Large local
recordings and raw samples are not checked into Git.

## Reproduction and identity

```sh
python scripts/package_offline.py --out .evidence/sec-world-001/final-8094737.zip --extract .evidence/sec-world-001/final-8094737-site
uv run --offline --no-project --with playwright==1.56.0 python scripts/genesis_browser.py --package .evidence/sec-world-001/final-8094737-site --out .evidence/sec-world-001/final-native-8094737
bun scripts/genesis_replay_peer.mjs .evidence/sec-world-001/final-8094737-site .evidence/sec-world-001/final-native-8094737 .evidence/sec-world-001/final-native-8094737-peer.json
```

Use fresh output paths when repeating; existing evidence is never overwritten.
The package was made by the root agent from the clean frozen runtime; a concurrent
same-path packaging attempt stopped at its nonempty extraction guard. Both ZIP
identities matched. The browser subsequently checked every packaged file before
serving it.

- Package ZIP SHA-256: `c180e8c85e3efe9d1527572d3d4fde630729f1b5b83f90e7b8717b197b330272`.
- Package manifest SHA-256: `3e084760608f960858cb8500cab77272f7a7d1abd6712e53601c8d661ffe3e58`.
- Browser driver SHA-256: `044a0e9dd665499c199c8a4a5d1fe519b4770d90d7861cf95667818e8755193d`.
- Full local browser receipt SHA-256: `a2b4f5681291811ddffea8e967f6aca0a43ec60f5b58f1dfe8e286eec3131e73`.
- Bun peer driver SHA-256: `b7371d314bb8d3256677002962755a9162bfcee880bfa3601926635bb26f7c48`.
- Bun peer receipt SHA-256: `5db72b5b6dbd814821d9cdf8d2f88af5580742914e7fc60e039fe2c34e6c9ec9`.

The compact committed browser receipt omits duplicate source hashes and narrows
checkpoint HUD fields; it preserves the entire served runtime inventory and binds
the full local receipt. Browser success is newly executed evidence for this
package. No historical browser result is represented as a new execution here.
Exact PR-head CI remains a separate result.

## CI aircraft-entry correction

The first PR-head CI run at `6e19b0196e52b931b0f861bff3c6a1c4f49d71d5`
failed the browser's aircraft-entry assertion after its road, interior, basement
and delivery checks passed. The [failed run](https://github.com/QSOLKCB/Seclusion/actions/runs/47495699428)
is retained as failed evidence. Its last recorded position was approximately
`[2.591078, -22.925847]`, 2.455 metres from the aircraft: the actual geometry and
interaction rule admit boarding there. The old driver waited a fixed 120 ms after
E. The receipt did not capture the command's admission tick, so it cannot establish
the exact cause of that failure. A premature assertion is the supported hypothesis,
not a proven gameplay defect or invented root cause.

The driver now samples the tick **after** native key dispatch, waits for a later
authoritative tick and explicitly waits for aircraft mode within a bounded ten
seconds. It records the interaction ticks and preserves a failure replay and
screenshot. The gameplay range, collision rules and required mode assertion are
unchanged. A diagnostic name collision that previously prevented failure capture
was also corrected. These changes are in `8c4ce8f`, `5480e65` and `35acb17`.

A complete local rerun with the first observed-tick correction passed: 414.717
simulated seconds, 431.000 wall seconds, ground 512.4 m, road 1,297.1 m and air
1,053.0 m. Its two 557,808-byte exports matched exactly in Bun. The receipt captured
168.9 ms for car reboarding and 286.5 ms for aircraft boarding; that demonstrates
why a fixed 120-ms wait is unsuitable, without proving the earlier CI cause.
The final post-dispatch wait also passed a focused clean-profile aircraft route
with an explicitly injected 250-ms browser main-thread delay: command dispatch
was observed at tick 710 and aircraft mode at tick 711. That delay tests the driver
wait and is not a gameplay or performance claim.

The failed CI ZIP (50,687,611 bytes) remains at
`.evidence/sec-world-001/ci-first-6e19b019/artifact.zip`, SHA-256
`af347b3c8b08ebbcdaad5f27b580aca87d5dc0b18e69229bbda6789fdda01b6a`.
The complete local rerun receipt hash is
`ce9e47926df500f37cb137fa0ed3dfbd330ecd305c8827c5a8b12013a0b7fa81`;
its Bun peer receipt hash is
`c9ceba7e8f38517ffc9331c84a36c854c74126a4334d326f5cb88bf1c9ed5d38`.
The focused post-dispatch boarding receipt hash is
`58b8b7db01b93b8f5a665627bdcae05a47f1e67698ed480c50c5c5c3e93e76f0`.

Exact-head CI for `35acb17fede48704aa658e448add3ac87f47ba4f` is recorded separately
from these local executions.

The [corrected exact-head CI run](https://github.com/QSOLKCB/Seclusion/actions/runs/47497565236)
passed all six verification jobs, including the native route and Bun peer.
The [CI correction receipt](evidence/SEC-WORLD-001-CI-CORRECTION.json) binds its
artifact (62,823,772 bytes; SHA-256
`ef5dd847adcd3c6cc5efbc8f8fdd76bff5b248517b3dea1283a0ec43ffbe82e0`)
and its complete browser/peer receipts. The successful route took 419.45 simulated
seconds and 488.60 wall seconds. Its two 564,486-byte exports matched exactly in
Bun at tick 25,167. Aircraft entry took 458.4 ms from the driver's pre-dispatch
observation, with dispatch tick 20,421 and confirmed aircraft tick 20,426.

CI software-rendered frame intervals were median 66.7 ms, p95 133.3 ms and worst
783.3 ms over 6,034 samples. This slower environment passed the unchanged gameplay
assertions; it does not establish a 60-FPS result. This diagnostic record is
committed on the subsequent COMBAT branch so WORLD's reviewed `35acb17` head and
its exact-head CI remain unchanged.
