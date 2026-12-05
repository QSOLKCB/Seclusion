# Playability Revolution recovery

## Resolved baseline · 5 December 2026

SEC-FIX-001 is being implemented on `codex/sec-fix-001-playability` in
`/home/trent/worktrees/seclusion-sec-fix-001`. Its base is merged main
`f0aebdab95b5c8f64ac6580a8e6fadd090a5ad7c`, tree
`b233a281720ba447df484be39154d3f5998c047b`, package version `1.7.0`.
GitHub main agrees with the owner's observation. No open PRs were returned.
The only local tag is `v1.0.0`. Main's verification run 47485694072,
observatory run 47485694022 and Pages run 47485694004 all completed successfully.
These are inherited results, not qualification of new gameplay.

The original checkout remains at `956c7a98c04275f24aad64ee31b8b94f469938ac`
on `codex/sec-205-free-city`, tree `fe62a7df9d921dd2740a2540c9268f9c8df4a39f`.
Existing worktrees and ignored evidence are preserved. In particular,
`/tmp/seclusion-machine-workshop-probe` contains unfinished tracked and untracked
changes; none were modified or discarded. All other inspected worktrees had
clean tracked/untracked status. Initial sandbox DNS failure was resolved by
an approved fetch; it was not a GitHub authorization failure.

## Implementation boundary

The owner reports small environments, overlapping enemies, an apparently empty
weapon and no usable car weapon. Source inspection confirms the default root
starts Patrol rules, mounted fire is gated to Machine Garage, mounted ammunition
shares the handheld ledger, and dynamic hostile collision is incomplete.
The empty fresh weapon has not yet been reproduced. Constructor values alone
do not resolve that report.

The clean baseline is frozen separately for packaged Chromium reproduction:
`/tmp/seclusion-fix-baseline-source` and `/tmp/seclusion-fix-baseline-site`.
The baseline package SHA-256 is
`3a26b3eea13cdd2686b4a5d2977980fe0d4958e25cc400077061750cd2f4ed7f`.
Browser observation and new qualification are pending.

Implementation will introduce an explicitly identified Playability edition and
separate save slot. Historical replay kernels and depleted imported resources
remain verifiable. Fresh ammunition respects the existing six-round service
carbine magazine; the proposed twelve rounds cannot be used without a new
weapon specification. The selected initial balance is six loaded / 48 reserve.

In progress: authoritative pickups, collision, independent mounted resources;
shared chapter pointer input; ordinary new-game menu and resource presentation.
No new gameplay test result is claimed at this boundary. New CI is pending.
Next: complete and test coherent SEC-FIX-001 increments, reproduce the actual
packaged player route, and open its PR before moving to dependent world work.

## Programme and authority

Merge order is SEC-FIX-001 (v1.7.1), SEC-WORLD-001 (v1.8.0),
SEC-COMBAT-001 (v1.9.0), then conditional SEC-VISUAL-001 (v2.0.0).
Later milestones are unfinished. Upstream procedural/enhanced capabilities
require actual release and provenance inspection. No speculative API is admitted.
No merge, tag or release is authorized. Owner gameplay acceptance is outstanding.
At each coherent boundary append exact predecessor commit/tree, changed paths,
tests, observations, evidence hashes, CI state, defects and next work. A record
cannot contain the hash of the commit that will contain itself.

## Solid city and resource boundary

Authoritative core commit `00969bdc82b4d752320bc0c2e9a001059156f8e8`, tree
`f5cd3e0a11ef7072d01a43abd159f7e65d328321`, adds Playability rules, six loaded
and 48 reserve handheld rounds, finite physical supplies, a depletion-gated
emergency station, separately owned road/air pulse rigs, committed patrol poses,
reciprocal dynamic sweeps and nearest eligible hostile hits. The later shared
predecessor sampled for this entry is `b75dbd9b6825cc020d83b74e5f4e196c7d98a69a`,
tree `67f354b01d9e70d026d1df5b622778b64d432f97`.

The following coherent follow-up changes are in `src/playability/resources.js`,
`src/free-city/domain.js`, `src/underworld/economy.js`,
`tests/playability.test.js`, `scripts/playability_core_route.mjs` and the core
contract: visible-ahead garage crates, nearby-machine-only mounted cell pickups
and emergency grants, and paid current-edition ammunition up to the new reserve
ceiling. Other concurrent UI/chapter work remains in its own increments.

Executed with Bun 1.4.5:

- Initial integrated working snapshot: all 202 inherited/current tests in 39
  files passed, zero failures (94.97 seconds). `/tmp/sec-fix-core-tests.log`
  SHA-256 `a7349c42ca1854810f2ea15270dcca2b2e467eb5ea3f4e01185809402ae8f38f`.
  This precedes later supply, chapter and UI changes; it is not final-head evidence.
- Latest targeted city core: seven tests passed, zero failures (1.63 seconds).
  `/tmp/sec-fix-targeted.log` SHA-256
  `0375a1833dc9c59380bda8a03489c4546a32778d68707173c62a1f38c8e8f49a`.
  Includes genuine command/replay routes, imported empty ammo, bounded sweeps,
  ordinary-opponent mounted hits, nearby ownership, paid reserve capacity and
  1,000 resource/reload lifecycle cycles.
- `SECLUSION_PLAYABILITY_OUT=.evidence/playability-core-route bun run
  scripts/playability_core_route.mjs` completed all eight Free City contracts,
  all activated enemies, a five-leg road escort and a two-leg airborne recon,
  dismounted/landed, and restored the resulting recording exactly. It is a new
  public-command driver; frozen historical drivers remain unchanged. The route
  begins with an explicitly verified completed historical city. It ends at
  tick 23,126, including its 2,680-tick ancestor: 20,446 new ticks, about 5 min
  41 s simulated. This direct automated route is not a human playthrough and
  does not meet the later world/pacing programme by itself. Road legs took
  321/645/394/372/505 ticks; air legs 813/820 ticks.
  Receipt `.evidence/playability-core-route/route.json` SHA-256
  `b9d9275425270a8131efcb112f591f25b175b226c8a2a1abbcb47c2dee16e575`;
  recording `replay.json` SHA-256
  `2cc9afc24e4aea873bd552dd5bae01ce4a7bd67888a727b8586c125c7c39e19f`.

Initial exploratory attempts correctly stopped the old straight-line route at
the now-solid road jammer. The new driver clears it with actual shots. A second
attempt reached the escort destination but used the wrong debrief issuer in
the test script; correcting that script to Guild Office completed the route.
Neither failure was hidden by changing a historical test or collision rule.
No collision invariant failure occurred on the completed route. These are
simulation observations, not packaged Chromium evidence or owner acceptance.

Pending: final integrated suite, packaged Chromium route, exact-head source and
receipt binding, CI and independent review. Known limits: original city scale,
short direct-route pacing, conservative axis-aligned bodies and finite authored
enemy lanes. Next: finish packaged first-minute qualification and chapter
compatibility before opening SEC-FIX-001 for owner review.

## Integrated correction boundary · 8be5196

The implementation branch is `codex/sec-fix-001-playability`. The clean boundary
is `8be5196ce6d1c2c55e179eaa186631b807a4a8c3`, tree
`7e944f2111d4faa611b6b585fd5ce71cdad98a93`. A detached qualification worktree
at `/home/trent/worktrees/seclusion-sec-fix-001-qualified` freezes that source.
Remote tag inspection confirms only `v1.0.0` at `dd80b7f`.

Completed: ordinary current new-game/menu, explicit v9 continuation and vault,
6/48 starter, visible finite supplies and nearby recovery, reciprocal swept
hostile collision, occupied deployment rejection, bounded enemy detours,
independent mounted rigs, camera/ray alignment, resource/status/audio feedback,
shared chapter pointer input, explicit v10 Night with mounted carry and solid
linked-v2 opponents. Standalone/historical Foundry simulation remains its original
edition; pointer controls are shared. New current Night routes completed both
factions (350.08 / 335.68 simulated seconds) and matched Bun/Chromium journals.

The root browser route passed at its explicitly frozen earlier package in
`.evidence/sec-fix-001/acceptance-5/`, 41.433 simulated / 49.141 wall seconds.
It exercised ready weapon, depletion, physical pickup, enemy separation/defeat,
mounted ordinary-hostile damage, road travel, exit and byte-identical save/load.
Receipt SHA-256 `bf20a251675ff6301e5c6b4a5a8fc25f69a3336d482dcea3c65217c2686cddad`.
A fresh route including occupied-machine detour and corrupt-slot refusal is
running against the corrected package. It is not yet reported passed here.

The earlier root cross-runtime check failed only at mounted road yaw:
Chromium `2.2898349882893854e-16`, Bun `-3.3306690738754696e-16`.
The actual diagnostic remains in `acceptance-5/cross-runtime-failure.json`.
Commit `19b19d2` canonicalizes new mounted aim; fresh cross-runtime evidence is
pending. Native CDP pointer warping also required a driver-coordinate correction;
failed attempts remain separate. No synthetic state injection established the
successful root player route.

Chapter receipt `.evidence/sec-fix-001/chapter-attempt-4/manifest.json`, SHA-256
`e097658192662e002b8ad0652b9a1244c4f99b32629d14ce22688847e6dc0afa`, passed 14 checks
and full current faction peer reconstruction. Its package and source identities
are in that receipt. The final driver's new performance fields need execution.
All browser observations use SwiftShader, not owner hardware.

Changed paths span `src/city`, `src/playability`, chapter/Long Night integration,
shared input/audio, tests, packaged browser drivers, root UI and documentation.
Git commits preserve each coherent increment; no user work was discarded.
Automatic CI now retains all Bun/Python/endurance gates, runs focused current
browser acceptance and keeps old browser experiments explicitly dispatchable.
No qualified invariant reuse is claimed; see PLAYABILITY-CI.md.

Pending: final frozen full regression inventory, fresh browser/peer receipts,
exact-head independent review, PR creation and CI. Known remaining product limits:
small original city/chapters, short direct routes, simple procedural silhouettes,
owner device feel and enjoyment. Owner acceptance remains outstanding.

Next: finish SEC-FIX-001 qualification and PR. Genesis implementation may proceed
in a separate stacked worktree rooted at this source while these checks run;
its base must be reconciled with the final playability branch before PR creation.
SEC-VISUAL-001 remains blocked on the exact upstream capabilities recorded in
PLAYABILITY-UPSTREAM.md. No merge, tag, release or donor edits are authorized.

## Independent integration review closure

Branch remains `codex/sec-fix-001-playability`. Sampled predecessor
`fe20b032a3d951d24ed673988b88ceaeac6f4df2`, tree
`3674102dd3a0832cd51a958ceaf3ab6e2c23c10d`, includes the reviewed root/Night
presentation corrections. `docs/SEC-FIX-001-NIGHT-REVIEW.md` records severity,
reproduction, closure commits, exact execution snapshot and evidence hashes.
Review independence excludes the reviewer's authored city core/readiness helper.

The archived `8be5196` Night source passed 24 targeted Bun 1.4.5 tests and
additional actual segment, defeat/retry and malformed mounted-carry probes.
The reviewed Night authoritative files have no source changes through `fe20b03`.
The new equipped-heat readiness correction separately passed 13 core tests.
No unresolved Night authoritative defect was found in that scope. Final
presentation changes require the pending packaged browser observation; this
review does not claim new browser execution or a fresh full-suite pass.

This documentation increment changes only this recovery file and the review
receipt. CI/PR status and final integrated browser qualification are still pending
in this record. Next: bind final packaged evidence to the runtime, open the draft
playability PR, then reconcile the stacked world branch. Owner acceptance remains
outstanding; small worlds, simple models and short direct routes remain known
product limitations for the following milestones.

## Review PR opened · SEC-FIX-001

Draft PR [#27](https://github.com/QSOLKCB/Seclusion/pull/27) is open against
`main` at `f0aebdab95b5c8f64ac6580a8e6fadd090a5ad7c`. Initial published head
`82e2f98ab9c4a87cc987de8aef455d228d228541`, tree
`52b4fb274c80e0cc4cda6428da623c68092a2480`, contains the final root browser
receipt and genuine screenshots. The runtime qualified is `fe20b03`; later
changes are evidence and the cross-runtime CI driver. Chapter final-presentation
execution is still running. No merge, tag or release occurred.

The shell OAuth credential uploaded objects but rejected the workflow ref update
for missing `workflow` scope. The connected GitHub plugin successfully created
the requested review branch from that verified commit. No permissions or branch
protections were changed. Exact-head CI is pending.

All frozen-source regression commands completed successfully.
[SEC-FIX-001-REGRESSION.json](SEC-FIX-001-REGRESSION.json) records source,
runtimes and SHA-256 for every log: 219 Bun tests / 42 files, 12 Python tests,
25 vendor files, original music/containment, 1,000 Free City / machine / Foundry /
Night cycles, history stress, chapter capacity, 24 handling trials, both historical
Night routes and event/byte boundaries. This is execution at `8be5196`, not a
claim that an unchanged name proves reuse at a later head. Subsequent heat status
and chapter feedback fixes received targeted qualification.

The actual packaged root route passed in 42.167 simulated / 50.197 wall seconds.
All four resulting histories reconstructed exactly in Bun 1.4.5 using the served
package. Browser receipt hash
`6b8e41487920c7dc6b3acfc72d03182cff31707c8f1b53b5422f3163fbbce91b`;
peer hash `d535a85215d557b03c28e4f3059e76e3b20f96d95c1e2e742df16cb4b9d63703`.
Headless mouse warping limits physical mouse-feel qualification. Owner acceptance
remains outstanding. Known world-scale, short-route and simple-model limitations
remain assigned to the dependent milestones.

Next: complete current chapter receipt and PR CI, then reconcile its final head
into `codex/sec-world-001-genesis`. That separate worktree currently contains
finite graph-first generation work; authoritative world integration and visual
working sets are in progress. No world qualification is claimed yet.

## Independent core review and CI driver correction

Predecessor `1c13c0f499599a962fa7b3638e139a74610d51a7`, tree
`dfaf0e37e96ab3e11d8300d8aa3ddf9ae10de03d`, remains on
`codex/sec-fix-001-playability`. Independent authority review at `b611375`
found no blocking defect in its declared city resource/collision/save scope;
seven focused probes passed, including twenty malformed histories and every
root replay tick against actor/static geometry. The review excludes the
reviewer's own browser tooling and is recorded in SEC-FIX-001-CORE-REVIEW.md.

PR #27 runs 47491769492 and 47491879937 failed at old driver pitch convergence.
The latter completed all Bun/Python/vendor and historical kernel jobs successfully;
Pages package validation also passed. These do not turn the failed browser job
green. Its original artifact and decoded logs remain locally preserved.

Changed: scripts/playability_acceptance.py now bounds native aim correction with
short taps, logs failure poses, aligns its final car approach and explicitly uses
960×800 desktop viewport. The 0.04 rad aim tolerance and all gameplay assertions
remain. No runtime authority, collision, resource or world files changed.
A failed local approach attempt is retained; subsequent full local runs at both
1280×900 and 960×800 passed. The final smaller-viewport run and all four exact
Bun peers are recorded in SEC-FIX-001-CI-BROWSER.json and SEC-FIX-001-CI-PEER.json:
SHA-256 `267dcd03762914aba5d1ded26df9c73cdb2eaa6e95b8eb38ec828268e3e05d3c`
and `eab621114b4ffbaa2063a701091e05861d17c56f0e7ee76c7fa1d0215df6b3cd`.
Final chapter browser qualification also passed all fourteen checks and both
Night faction peers; its current receipt is SEC-FIX-001-CHAPTER-BROWSER.json.

Next: push the coherent correction and inspect fresh exact-head PR CI. Owner
acceptance, physical mouse feel, world scale and later programme work remain
outstanding. No merge, tag, release or donor modification has occurred.

## GENESIS generator boundary

Branch `codex/sec-world-001-genesis`, sampled predecessor
`728a21f51148da453c3637017d4bdf2807d18aa9`, tree
`33b026c811cd430471edac684b53c8c90ae5098b`. The generator increment adds
`src/genesis/generator.js`, `world-admission.js`, `scene-adapter.js`,
`tests/genesis-generator.test.js`, `scripts/genesis_generation_receipt.mjs` and
`docs/SEC-WORLD-001-GENERATION.md`.

Completed: seeded finite graph-first city construction, four themes, physically
connected rooms and underground return spaces, roads/garages/pads/supply sites,
bounded manual box edits, strict post-edit admission and conservative collision
buckets. Seven targeted Bun tests passed with 1,235 assertions. The initial
development sweep accepted 1,000 city and 64 single-district seeds, reproduced
all worlds identically and rejected 32 intentional low-budget cases. Its file
digest helper required correction, so that attempt is retained rather than
claimed as qualified hash evidence. A fresh committed-source receipt is next.

An independent default merged-core probe admitted all 86 road edges with a
radius-two sweep and the opened `[0,56]` to `[0,80]` gateway against 79 retained
core boxes. This is a targeted source probe, not packaged browser acceptance.
Other agents' uncommitted authoritative integration and presentation work is
preserved. No generated-world browser result, duration, CI pass, owner
acceptance, PR, merge, tag or release is claimed by this increment. Next:
execute the corrected seed receipt, qualify merged routes, then support the
packaged ground/road/air and Foundry acceptance run.

## GENESIS seed receipt

Generator source committed at `d9727a8f9efe7ac868a661a9aeb6fd84e1ddb6c9`, tree
`338212ff50ff9acba591460227dcfb9319971af0`, passed the corrected 1,064-seed
execution. Exactly 1,000 full cities and 64 single districts were admitted and
reproduced identically, with distinct geometry fingerprints. All 32 deliberate
low-budget rejection cases were rejected. No unexpected rejection occurred.
Receipt SHA-256:
`22c0a9a8b90a21c7cc2c59858102e081b1f3d5b06857d923d638e5c89bead593`.
The compact tracked receipt and accepted/rejected inventories are under
`docs/evidence/SEC-WORLD-001-*`; full local output is
`.evidence/sec-world-001/generation-attempt-2`. The prior digest-helper attempt
is preserved and explicitly excluded from qualified evidence.

Separate merged-core probing passed 64 seeds, 5,660 physical road edges,
17,760 room-route edges and 256 landing climbs. The authoritative integration
has since been committed by its author at `b91f050`; generator source is
unchanged. UI browser qualification, cross-runtime generated geometry,
integrated mission travel, final CI and owner acceptance remain pending. Next:
independent integration review and actual Foundry form/edit/import/export/
playtest browser acceptance. No merge, tag or release occurred.

## GENESIS workbench and independent integration review

Branch remains `codex/sec-world-001-genesis`. The clean served runtime was
`409471b45b82ecb72425b377afc54faa2d3a3e59`, tree
`641dda20a95c6945284e3dfe95462e5c781a0d73`; driver changes are separately
committed through `6bf2a27`. All 173 served runtime files were independently
matched to that source. Ten packaged Chromium workbench checks passed in
10.575 seconds, including form generation/editing, rejected changes preserving
the accepted world, import ordering, export/import, actual playtest input,
three complete Bun/V8 world serializations, and a v11 edited-world save verified
in both runtimes. Receipt SHA-256:
`92bc3a8fe29c98aa871ee4cf1a2e927acaea92fa93ef60d02243540c866b4959`.
Tracked receipt and genuine screenshots are in `docs/evidence`; the full local
run is `.evidence/sec-world-001/workbench-final-409471b-attempt-3`.

The independent integration review reproduced basement-to-road boarding through
a floor using 7,388 real public commands against intermediate `b91f050`.
`39725f9` now rejects the interaction normally and preserves replay. The new
public-route regression passed 11 assertions in 14.47 seconds. Lift transfer
also now includes parked machine bodies in its destination check. A delayed
File.text browser experiment reproduced stale import overwrite; `409471b`
fixes it without cancelling imports on camera movement. Exact before/after
proof hashes and author-independence boundaries are recorded in
`docs/SEC-WORLD-001-REVIEW.md`.

Failed pre-fix and driver attempts are retained. The successful package is
explicitly 409471b: concurrent later UI/collision edits are not claimed as
executed. Measured patrol-query optimization, whole-city native browser
traversal, exact-head CI, a minor retained-core HUD label correction and owner
acceptance remain pending in this record. Next: bind subsequent runtime changes
to new qualification, update the final acceptance inventory and open the stacked
review PR. No merge, tag or release occurred.


## GENESIS authoritative route and runtime freeze

Branch: `codex/sec-world-001-genesis`. Runtime commit:
`809473758782fd65e2b4b060b5634006ab852705`; tree:
`a8ff3e676be41e2a664b12681e4eea7e846a7f71`.
Core integration was committed at `b91f050`, resource/route corrections at
`39725f9`, conservative patrol queries at `f327ca5`, and the bounded immutable
static-pose memo at `8094737`. This record adds only evidence/documentation.

Completed: versioned Genesis/v11 saves and explicit continuation, the connected
1,024-metre generated city and core gateway, indexed collision, ground/road/air
handoffs, immediate owned aircraft access, explicit underground lifts, finite
physical supplies/salvage, portable repair kits, local depletion recovery depots,
and four resource-conserving operations. No existing edition is silently moved.
Genesis-to-Long-Night departure is explicitly unsupported rather than dropping
generated-world history. Expanded generated opposition remains SEC-COMBAT-001.

The public-command route completed all four operations in 73,363 ticks, or
20 minutes 22.717 simulated seconds, with two actual segment continuations.
It traversed 1,041.4 m on foot, 4,649.4 m by road and 3,006.0 m by air. Final
credits were 1,125 with no retained mission cargo. These direct controller
figures do not represent human pacing or enjoyment. Stage saves and full output
are in `.evidence/genesis-route-2`; the route and replay hashes are in
`SEC-WORLD-001-CORE.md`. An earlier route failure exposed an aerial layer check
and was retained under `.evidence/genesis-route`; the corrected full route passed.
The independently reproduced basement boarding fault was fixed in `39725f9`.

Executed for the final collision optimization: 16 targeted Bun tests passed;
6,000 per-tick canonical state hashes equal the pre-optimization baseline;
the entire 1,640,613-byte full route replay remains byte-identical. Measured
restore observations were 85.571 seconds before optimization, 51.883 seconds
after conservative candidate selection and 24.285 seconds after the bounded
static-pose memo. Restore remains a visible limitation. Profiles/receipts and
complete identity implications are in `SEC-WORLD-001-OPT.md` and the tracked
`docs/evidence/SEC-WORLD-001-OPT.json`; concurrent CPU qualification is not a
native-hardware speed or Chromium frame-rate claim.

Changed final-runtime files: `src/genesis/integration.js` and
`tests/genesis-spatial-parity.test.js`; prior core/route ownership is committed.
This author's worktree contains no remaining runtime change. The earlier
409471b Chromium workbench result remains evidence for that earlier runtime;
final optimized-runtime browser traversal, peer replay, current CI and owner
playthrough acceptance are pending. Next: package the frozen runtime, retain
actual browser/performance evidence, and advance the separately stacked combat
implementation. No merge, tag or release is authorized or performed.

## Final GENESIS workbench and optimization review

The immutable `809473758782fd65e2b4b060b5634006ab852705` runtime (tree
`a8ff3e676be41e2a664b12681e4eea7e846a7f71`) passed all eleven packaged
Chromium workbench checks in 11.693 seconds. The final run includes edited-world
Restart, exact v11 save verification in Bun, all three complete V8/Bun generated
world comparisons, import ordering and actual movement/fire. All 173 served
runtime files matched both the commit and source at execution start. Independent
packaging reproduced the same ZIP hash:
`c180e8c85e3efe9d1527572d3d4fde630729f1b5b83f90e7b8717b197b330272`.
Full local receipt `.evidence/sec-world-001/workbench-final-8094737/manifest.json`
has SHA-256 `0e1efeb8588240bad2ca09967518e33cd2338c74780e85e877b2870dee9d0d79`.
The tracked receipt/screenshots now reflect 8094737; the earlier 409471b receipt
is retained separately. Garage 09's HUD label and edited-world restart identity
are corrected.

Independent review of the final spatial changes found no remaining issue in
scope. The gateway vector immutability gap found during development is closed;
all core vectors reject mutation, the static cache requires an owned immutable
world and complete stationary data key, dynamic inputs bypass it, and retained
entries are bounded to 256. Three targeted spatial/cache tests were independently
rerun: three passed, zero failed, 2.07 seconds. Log SHA-256:
`b22e5f7924f051fa76ef8e7dd09341681029479788b695bf92497ec7fa240720`.
The generator itself remains excluded from this author's independence claim.

This documentation boundary changes the review, receipt, screenshots and this
recovery record only. Whole-city native browser observations are being recorded
separately by the browser agent; CI/PR publication and owner acceptance remain
the lead agent's next steps. No merge, tag, release or donor modification occurred.

## Genesis packaged route and review boundary

Branch `codex/sec-world-001-genesis` is stacked after Playability PR #27, whose
review head is `0c0e89b8a92b54711dc2a33789e85e5f47b7bfee`. Its verification
47492819154 and Pages PR-validation 47492819191 passed; no merge, tag or release
occurred. The sampled Genesis documentary boundary is
`3986d07eef5a59020728eb02234d966b235bbd9c`, tree
`aa2534601f2c9e074ad979a582bf933218c4009b`. The actual tested runtime remains
`809473758782fd65e2b4b060b5634006ab852705`, tree
`a8ff3e676be41e2a664b12681e4eea7e846a7f71`. All later changes are drivers/evidence.

Completed: finite four-district city, physical generation admission, connected
interiors/maintenance lifts, road/air facilities, four operations, finite supplies,
portable repairs, salvage, depot recovery, v11 history, bounded visual/collision
working sets, Foundry editing/import/export/playtest, current navigation and sound.
The final package SHA-256 is
`c180e8c85e3efe9d1527572d3d4fde630729f1b5b83f90e7b8717b197b330272`.
Both browser producers checked its bytes against the served runtime.

The full native-input browser route passed 414.25 simulated / 430.489 wall seconds,
covering interior/underground recovery, multiple road districts, two airborne
surveys, remote landing and exact save/Continue. Two 557,039-byte exports matched
Bun byte for byte. The 11-check Foundry route, edited-world restart, import races
and three complete generator peer comparisons also passed. Exact receipts,
images, video paths, environment and hashes are in SEC-WORLD-001-BROWSER.md and
SEC-WORLD-001-REVIEW.md. Independent review closed the reported interaction and
immutability findings; author and independent scopes remain distinguished.

Frozen source `409471b` passed 232 Bun tests / 44 files, 12 Python tests and
25 vendor files. Later targeted spatial/cache, basement, audio and browser results
are separately recorded. The complete four-operation public-command route covers
73,363 ticks and two explicit continuations, about 20 min 23 s, with exact replay.
Measured conservative queries and a private bounded immutable static-pose cache
retain 6,000 canonical per-tick hashes and that complete replay; final local
reconstruction was 24.285 s versus the measured 85.571 s reference. Concurrent
load limits timing comparisons. This is still a material long-save cost.

This documentation increment adds the regression inventory and current acceptance
status. CI for the stacked Genesis PR is pending. Known limits: simple native
visuals, open spaces, small map labels at the tested viewport, explicit 36,000-tick
segment continuation, long-history loading cost, and unaccepted owner experience.
Next: publish the stacked review PR, inspect actual CI and correct failures.
Hostile City work is isolated in `codex/sec-combat-001-hostile-city` at a separate
worktree rooted at the frozen runtime. No donor edits or unfinished-user-work
discard occurred. Reconstruction remains blocked on the audited upstream releases.

## HOSTILE CITY first authoritative integration

Branch `codex/sec-combat-001-hostile-city` starts from frozen WORLD runtime
`809473758782fd65e2b4b060b5634006ab852705`, tree
`a8ff3e676be41e2a664b12681e4eea7e846a7f71`. Before this integration increment,
HEAD is `63659958a7efb01da35484a83e65c9c2d2f5f4f1`, tree
`d306ef5cd0482d010f060b13caf4c951dbe904d7`. Standalone equipment/catalogue and
1,000 resource cycles were committed at `a3237f9`; a separate author committed
the matching practice-range profile at `6365995`.

Completed source: explicit Hostile City/v12 identity and continuation, original
seven-class admission, finite AI/collision/damage integration, finite physical
defeat drops, independent mounted equipment, branch-specific mixed-domain
operation, and bounded recovery preserving loot/kill/cargo custody. Current
implementation contracts are in `SEC-COMBAT-001-CORE.md`. Root UI and another
author's original models are concurrently uncommitted and are preserved.

Executed: 21 integrated inherited/new tests passed (13.58s); three Hostile state
tests passed (0.367s), including public new-game/faction/reload/save replay and
1,000 explicitly labeled reducer-fixture defeat/collection lifecycles. No full
mission or browser pass is claimed. New source changed city state/save/invariant
integration, Free City magazine admission, shared dynamic bodies and Night source
admission, with original kernels selected unchanged. Next: complete public-command
ground-to-road-to-air mission, qualify actual navigation/occlusion/resource
recovery, fix observed defects, and bind browser/CI/review to coherent commits.
No owner acceptance, merge, tag or release is claimed.

## Hostile City player controls integration

Branch `codex/sec-combat-001-hostile-city`; predecessor `dfb55b6d47595d6e1442e285be98bba0672d8c3b`, tree `1d7bd21f8e5a3d84cf4854ac689cc2d588109c1b`. Added current-game root entry, v12 local-slot priority, explicit validated continuation, actual weapon statistics/readiness, matching v2 practice, contextual faction terminal, quoted mounted equipment controls, defeat recovery, current operation map/compass and automatic same-edition segment continuation. No historical save migration is implicit.

Changed app/index/package, generated-map presentation and new hostile UI adapter; range/workbench changes were already committed separately. Eight Bun tests across three files passed (756 ms), including actual current heat thresholds, historic label delegation and range/profile/replay behavior. Syntax traversal also succeeded; no bundle is shipped.

Exploratory dirty-source packaged Chromium smoke reached the physical terminal, but a transient notice could disappear during multiple fixed ticks before opening its dialog. That failure is retained at `.evidence/sec-combat-001/ui-smoke-1/log.txt`; UI now records the interaction edge during the tick. Final browser verification is pending the enemy-view/audio integration. No gameplay acceptance or green final qualification is claimed.

Genesis draft PR #28 is open at `6e19b0196e52b931b0f861bff3c6a1c4f49d71d5` after Playability #27. Its CI is pending; main remains `f0aebdab95b5c8f64ac6580a8e6fadd090a5ad7c`. Next: rerun packaged current UI, complete mixed-domain mission, audit collisions/resources/recovery, bind final browser/replay evidence and exact-head CI.

## HOSTILE CITY original models and feedback boundary

Branch `codex/sec-combat-001-hostile-city`; sampled predecessor commit
`6410ca79664b14c265a47af6523dc8a06044d291`, tree `5e2548764a6c1adc4032db6025d128b327438d6c`.
Original seven-class models were committed at `dfb55b6`. Completed in this
boundary: native StreetView integration, all 35 actor slots, finite visible
drops, four mounted silhouettes, reload/readiness readouts, hit/defeat markers
and eight original weapon-profile sound cues. Modified paths: city/view.js,
city/presentation.js, hostile/models.js, music/events.js, music/score.js and
new hostile-feedback tests. Other authors' authority/route edits remain intact.

Executed 18 targeted/inherited Bun tests, 0 failed, 3.90 seconds. Log SHA-256
`7aa51f4c97a004524d1672c5cd45b282af3a258f935f7d61a5765f10b51596f7`. Native packaged asset inspection completed in
1.082 seconds with Chromium 141 / SwiftShader and released all 21 owned buffers;
raw receipt SHA-256
`d0481a80e2ba3e2a6bded517312dd7abcdfa206aba04f63c32540e4d30cadeaa`.
Actual screenshots and model/package hashes are retained in
`docs/evidence/sec-combat-001`. Earlier failed download navigation and
back-facing/obscured-indicator observations remain under `.evidence`.

Unfinished: integrated public gameplay browser route, final exact-head
regressions/CI and independent authority review. These asset observations do
not establish gameplay acceptance or owner hardware performance. No owner
acceptance, merge, tag or release is claimed. Next: inspect actual combat in
the packaged game and correct any readability or lifecycle defects found.

## Hostile City regression and recovery boundary

Frozen runtime `3bced16deeac05acfd3acbe71ea1ae98d6b906bb`, tree `5f1efd2b56c98f36864015079bcfbc5d46c6f23e`, passed 255 Bun tests across 53 files (206.70 s), 12 Python tests (Python 3.14.4) and all 25 vendor checks. Logs live in the isolated `seclusion-sec-combat-001-qualified` worktree under `.evidence/sec-combat-001/regression`. An initial Python harness launch preceded creation of its output directory and did not execute tests; the subsequent invocation executed and passed. The separate 1,000 public-command resource/save/continuation cycles are still running. No numerical result is inferred from partial progress.

The frozen package has 283 files and SHA-256 `c59aba33fe8dafd8d41c5e33f386174a14cddc47c41f11d5ec5a02127660eb63`. Twelve supplementary current equipment/UI Chromium checks passed, including all four practice profiles, pointer capture and quick chorded mouse firing, actual mounted purchase/fitting, historical heavy-magazine continuation, save/Continue and three WebGL context loss/recovery cycles. This is not the complete native mission route, which remains pending.

A later narrow authority fix (`b0c670c9c6d3ebe70beac1df82ee2eddba5dfd3b`) preserves the segment checkpoint when recovery occurs at the final allowed tick. Six state tests passed. This app increment makes that checkpoint resumable through the ordinary Continue journey button and automatic recovery flow, without clearing held inputs at an otherwise continuous same-edition segment handoff. It does not change old edition controls or migrate their saves. Final packaged verification will bind this later runtime separately.

Genesis PR #28's first CI browser attempt failed at aircraft entry; the captured pose was inside range and admitted by geometry. The precise original cause remains unconfirmed. Driver `8c4ce8f` replaces a fixed120ms interaction assumption with observed-tick admission and retains the mandatory mode assertion plus failure evidence. CI47497273194 is running. No gameplay reach or historical oracle was loosened. Next: close this CI failure, finish native current combat playthrough, bind final evidence and open the third stacked review PR. Owner acceptance and Reconstruction upstream dependencies remain outstanding.


## HOSTILE CITY complete route and recovery boundary

Branch remains `codex/sec-combat-001-hostile-city`. Runtime authority is committed
through `b0c670c9c6d3ebe70beac1df82ee2eddba5dfd3b`, tree
`c17b8a8d6b0ccf563e5422f425d97aceb025fae9`; route driver `877e5de` and prior
fixes `f984898` are coherent commits. WORLD evidence ancestry was merged locally
by the coordinator, preserving both recovery histories. This author's remaining
changes are documentation and the compact route receipt, not runtime code.

Completed public Guild and Circuit operations: 36,383 / 37,021 ticks, one actual
segment continuation each, eight new opponents disabled each, physical guardian
ammunition collected, distinct remote faction interior, underground return and
final extraction. Full histories remain byte-identical when freshly reconstructed
under b0c670c. The tracked `docs/evidence/SEC-COMBAT-001-ROUTES.json` binds exact
source/producer identities and artifact hashes. Genuine reached stage saves are
in `.evidence/hostile-route-final-guild` and `-circuit` for browser import.

Corrective source included bounded empty-route replanning, mobile patrol motion,
capacity-safe historical heavy continuation, pickup fallback on blocked ground,
rescue for disabled road machines and recovery exactly at a segment boundary.
Tests distinguish 1,000 kernel weapon cycles, 1,000 defeat/drop fixtures, 1,000
admitted near-opponent cycles (4,000 ticks), and complete public route execution.
Thirteen combined core/model tests passed; subsequent six state tests including
new continuation/recovery edge cases passed. Full runtime integration, public
1,000-history endurance, browser peer verification and CI are coordinated
separately; they are not inferred from these narrower results.

Known limits: full replay load still takes tens of seconds on this shared machine;
direct mission routes take about ten minutes and do not establish human pacing;
original native geometry remains visually modest; generated-world Night departure
is unsupported explicitly; owner acceptance is outstanding. Failed driver attempts
and independent before-fix probes remain preserved. Next: bind final packaged
browser, review and CI results, complete the stacked review PR, and assess the
precise upstream presentation dependency. No merge, tag or release occurred.

## HOSTILE CITY final equipment, Foundry and checkpoint UI qualification

Branch `codex/sec-combat-001-hostile-city`; predecessor sampled for this
record is `bdaeba7e454051d3673f996d07ee0f7557158387`, tree `31e0c15ef3fd06d9d438bcf212c138460a04c1ab`.
Qualified runtime is `4e5c7d1e853355af006710b6573b2650060241f4`, tree
`679f3a8e10cae777c838208dbe17c6e213f537c7`. Final offline ZIP SHA-256:
`1f65957e93c01f682e3497f53e8509f1d39e2fd1d7d36b495d67d278341bf782`.
All 176 served runtime files match that commit. Runtime inventory SHA-256:
`6091d5dc24712ebdd8f3baddbd84ecec6af546c64d4235f92b991debbdb02fbe`.

Completed: seven original native enemy silhouettes, bounded all-actor retained
presentation, finite drop visibility, four mounted equipment presentations,
current hit/defeat/reload feedback and original profile cues. Independent UI
review found missing current practice audio/readiness updates; root corrected
them before qualification. New files at this boundary are browser drivers and
tracked receipts/screenshots, plus SEC-COMBAT-001-UI documentation. Existing
model/audio tests and prior frozen browser receipts remain separate evidence.

Executed final packaged Chromium: 12 equipment/UI checks in 97.133 seconds;
four current Foundry playtest/save/Restart checks in 8.586 seconds; two direct
checkpoint import/Continue checks in 62.725 seconds. Equipment used actual
native inputs and verified public-command fixtures. Three WebGL loss/rebuild
cycles released all view-owned buffers and returned to 49 buffers each time.
No campaign history changed during practice or graphics recovery. Bun replay
confirmed profile firing/reload timings and exact historical/checkpoint prefixes.
Raw receipts: equipment `a8e8e6a0ef90b9f2d2e36ec15fe208945758937562670841cbeb3a455f127ec8`;
Foundry `b234a2fc86d8a1c6114b02329ab29ce8f579e39d38083a17c6c5807cdc125fdf`;
checkpoint `f4592917e66fecb1639cfe7feb45f338c23cba0171e2f926ab993970b8f883ca`.
Actual screenshots and recording hashes are under docs/evidence/sec-combat-001;
local videos/failed driver attempts remain in .evidence/sec-combat-001.

No runtime edits are pending from this author. Other authors' workflow changes
are preserved. Pending: root's complete combat browser route, final CI and
owner playthrough; no owner acceptance is claimed. Headless pointer-lock warp
and SwiftShader limit natural-control/performance conclusions. Enhanced engine
presentation readiness is unchanged and is not inferred from these native
assets. Next: finalize the stacked combat PR and apply any actual owner or CI
findings without merging, tagging or publishing a release.

## Reproducible UI fixtures and checkpoint review closure

On `codex/sec-combat-001-hostile-city`, the public fixture producer was committed
at `fc3dec3` and executed with actual HEAD `1285a2198e2c66cb0e4cd73c3ba0d10d535b7ba7`,
tree `05ccf4aa01231160fbd14e1bd1edd0924ab4af0b`. It created verified historical
heavy-loaded/reloading, explicit current continuation, and real 36,000-tick
checkpoint saves in 50.138s. Every save matched the original local fixture bytes;
existing-output rejection preserved evidence. Source/environment/command/hash
inventory is tracked in `SEC-COMBAT-001-UI-FIXTURES.json`.

Independent root-app checkpoint review covered automatic and paused continuation,
input admission and recovery callback flow. Two presentation inconsistencies were
corrected and read back at `b3a733788e9d9e1bc62e789776579225593ee2f9`, tree
`76b05cae533220b9a8f6a30d1b22850ed057f5aa`: current disabled machines now receive
rescue guidance, and checkpoint mode offers continuation before road rescue.
No authority semantics changed in that closure. The author excludes their own
kernel from the independent review claim. Detailed scope and actual browser
identity limits are in `SEC-COMBAT-001-CHECKPOINT-REVIEW.md`.

No runtime edits remain from this author. Final whole-mission browser, current CI,
PR review and owner acceptance remain coordinated separately. No merge, tag or
release is performed by this record.

## Owner merge and Hostile City CI publication boundary

The owner merged PR #27. Verified remote main is `a2b0eb861835fff402c91121882a761e079329a6`, tree `a2bf13ca883be54be687c989e9cc0034fe89d268`, identical to the qualified Playability head tree. No agent merge, tag or release action occurred. Post-merge verification47498272908 and Pages47498272900 are running. PR #28 automatically retargeted main, retaining head `35acb17fede48704aa658e448add3ac87f47ba4f`, tree `9ddaee0c752f37b5035c8b097191f18e9916775b`. Its verification47497565236 is running the corrected native route; other jobs and Pages validation passed. The prior aircraft-entry failure remains documented and is not declared resolved until that run passes.

Hostile City is based on that Genesis review head. The latest authority remains `b0c670c`; late presentation-only recovery-message/visibility fixes at `b3a7337` passed seven targeted tests and independent source review. Frozen4e5c7d1 packaged equipment/Foundry/checkpoint browser checks passed18 checks in total; full native mixed-domain mission is still running. The1,000 public resource histories passed in372.730s at3bced16, receiptSHA `3b0c2cb88e4c0eafb72b0e17d10fde31213eadb6918cf0eae0260d7dc0841b03`. Complete sources, cycle records and qualification scope are committed.

CI now preserves all inherited Bun/Python/vendor/kernel gates, generation and Genesis operation routes, and adds both complete faction routes, the1,000 public resource cycles, repeatable public UI fixtures, current equipment/Foundry/checkpoint browsers, native mission and complete Bun peer replay. The frozen Genesis browser remains manually executable at35acb17, alongside earlier manual reference workflows. No historical browser result is relabeled as a new run or qualified invariant reuse. The Pages deployment workflow tests the current campaign before a future owner-controlled deployment; no deployment is initiated by this change. Next: publish the third draft PR, inspect actualCI and finish final browser evidence.

## Owner Genesis merge

The owner merged PR #28 at `8265e9d4e4996984eef31b321927a90c41362089`; remote main tree is `9ddaee0c752f37b5035c8b097191f18e9916775b`, identical to qualified review head `35acb17`. All six verification jobs in 47497565236 passed, including the corrected native aircraft entry and exact Bun peer reconstruction; Pages PR validation 47497565227 also passed. The original aircraft-entry assertion failure remains preserved. Post-merge verification 47498629020 and Pages 47498628974 are running. Hostile City will target this merged main, not the removed predecessor review branch. No agent PR merge, tag or release was performed.

The final hosted Genesis browser covered 520.2 m on foot, 1,298.0 m by road and 1,052.4 m by air in 419.45 simulated / 488.603 wall seconds. Aircraft entry required 458.4 ms in its recorded post-dispatch trace; the old 120 ms assumption was inadequate for that observed run. This does not prove the precise cause of the earlier failure. Both 564,486-byte exports matched Bun exactly. Hosted SwiftShader frame intervals were median 66.7 ms / p95 133.3 ms across 6,034 samples, not a 60 FPS or owner-hardware claim. Compact artifact and receipt hashes are recorded in SEC-WORLD-001-BROWSER.md.

## Complete native Hostile City operation and independent peer

On branch `codex/sec-combat-001-hostile-city`, evidence publication begins from
`04c94fe69d79f0afe0c91e32cdfc14e93ac7c6c0`, tree
`bbf6ac9f45ef4278f5a7ce0c06689ab579469709`. The completed packaged browser used
runtime `4e5c7d1e853355af006710b6573b2650060241f4`, tree
`679f3a8e10cae777c838208dbe17c6e213f537c7`, with true served/source runtime
inventory equality. Producer `9c58cd8` had only the recorded concurrent non-runtime
edits. Fresh New Game, native ground/road/air combat, facility key and physical
guardian drop, remote clinic, underground cipher, return reward, ordinary
36,000-tick continuation and Save/Continue all passed. No gameplay state was
injected. Full browser receipt SHA-256:
`0fd9173c969c1096eb36fdeb4b9020996b2f5dd636b0f9dd5233cee2948a6bef`.

The route took 708.10 simulated / 745.02 wall seconds, covering 1,901.9 m on foot,
465.6 m by road and 1,095.2 m by air. It defeated eight current opponents and
finished Guild stage 10 with 350 credits, Guild +2 / Circuit −1, carried ammo
8/36, road hull 34% and aircraft hull 60%. Both 979,087-byte exports restored
exactly using the same package in Bun 1.4.5; common SHA-256
`028f9ef77a4e63c49e762f64788981fa705dc131ff31b99239261a203edacf1b`.
Bun peer receipt SHA-256:
`0d9774e8f472f37dc92973740a2ee040c527200170c6638f80b022e3376b4913`.

A supplementary verified public-command prefix of that browser history was loaded
through the UI. Native movement approached the live guardian to five metres;
native fire reduced its health from 20 to 18. Both actual screenshots and its
exact Bun-restored export are retained. Genuine full recording, twenty-second
combat excerpt, screenshots, frame samples, working sets and hashes are recorded
in `SEC-COMBAT-001-BROWSER.md` and its four evidence JSON files. Earlier aiming-driver
failures remain failed and preserved. The latest post-dispatch E helper received
Python syntax validation; its full final execution is delegated to PR CI rather
than claimed as this earlier local producer.

Changed files at this boundary are the browser documentation, compact browser,
peer, live-guardian and video receipts, six unchanged screenshots, and this shared
recovery record. Root-owned roadmap and main combat-guide edits remain separate.
Independent authority review and corrected WORLD CI evidence were committed earlier.
Pending: third PR publication and exact-head CI, owner gameplay feedback, native
hardware performance and upstream enhanced-rendering dependencies. Known limits:
simple models/interiors, sparse areas, long remote foot return, cockpit text overlap,
15.69-second save / 16.06-second browser validation. SwiftShader median 33.4 ms and
p95 50.1 ms do not establish 60 FPS. Next: review the third PR's actual CI and act on
concrete failures; do not merge, tag or release, or declare owner acceptance.
