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
