# Independent city authority review

No blocking city authority defect was found in this bounded independent review
of `b6113758f49927dac6a3dcb77009e54753a21fd4`, tree
`4a10d37209f7cb50f703fcd36011a45d0d937256`. The reviewer did not author the
city authority, collision or resource implementation. Its browser drivers and
evidence documentation are explicitly excluded from this independence claim.
Later `728a21f` changes only the recovery and regression records.

Reviewed source: `src/playability/resources.js`, `src/playability/actors.js`,
`src/city/state.js`, `src/city/save.js`, `src/city/invariants.js`,
`src/city/patrols.js`, `src/free-city/encounters.js`, the changed service/ledger
branches in `src/free-city/domain.js` and `src/underworld/economy.js`. Supporting
collision, road, sortie, machine ownership and equipment kernels were inspected
where these changes call them, including the pinned `sweepAABB` contract.

The review traced pickup reach/custody, fresh versus continued ammunition,
mounted ownership, finite stock and explicitly depletion-gated emergency issues;
replay reconstruction and failed-save publication; reciprocal collision and
bounded deployment; hit occlusion and removal of defeated actors. Save results
are reconstructed from admitted history, not trusted as state snapshots.
Historical kernels retain their version gates.

Seven independent probes executed successfully under Bun 1.4.5:

- Pickup custody and 72 issued handheld rounds remained unchanged through all
  eight admitted history segments, repeated restoration and repeated E. The
  ninth segment was rejected.
- Public resource records, collected identities and nested patrol positions
  rejected mutation without altering the live recording.
- Eighteen forged result variants, including coordinated ammo/issued-count
  changes, duplicate/unknown pickups, illegal mounted timers/aim, enemy poses,
  health and content identity, were rejected without changing the existing run.
- A forged ancestor and mismatched save-version envelope were rejected.
- A damaged local primary remained intact until explicit archive recovery;
  subsequent primary/backup saves preserved the verified recording.
- The genuine final root browser replay was independently reconstructed for all
  2,530 ticks. Its actor/player/static and actor/actor checks made 1,500,515
  comparisons without overlap. Reconstruction matched the original bytes, with
  four mounted shots and 56 handheld shots in distinct ledgers.
- Pure helper fixtures verified ordinary-hostile selection, static-wall
  occlusion and defeated-body filtering. These are labelled helper probes;
  actual mounted combat is separately shown by the public browser route.

[Probe receipt](SEC-FIX-001-CORE-REVIEW.json) SHA-256:
`5d27188de3edec81af2658ab70532c54a9171e7b80b2c3ff58b74eed82caadd3`.
The inspectable local probe source remains at
`.evidence/sec-fix-001/independent-core-review/probe.mjs`, SHA-256
`67ef786817a1b80433071df092d7a5f95a108484b204c6b426b490180467d670`.
It was executed with `bun .evidence/sec-fix-001/independent-core-review/probe.mjs`.
This is a targeted review, not an exhaustive proof over every command sequence.

## CI finding outside the independent core scope

PR [#27](https://github.com/QSOLKCB/Seclusion/pull/27) was inspected at head
`82e2f98ab9c4a87cc987de8aef455d228d228541`. Pages package validation passed.
Verification run 47491769492 reported success for foundation, Foundry and machine
kernels, with Free City and Long Night still running at observation time.
The new playability job **failed**: `aim(0,1.25)` exhausted the driver's pitch
settling attempts before ammunition depletion. This is an unresolved browser
driver convergence failure, not a green CI result or an established gameplay
invariant failure. The driver author is investigating it separately.

Failed artifact 15921005951 and decoded job 145585924884 logs are preserved
under `.evidence/sec-fix-001/independent-core-review/`. Artifact SHA-256:
`2a3ae10b2877ea39935318981c5c4f1860b4a4158755a1ff2b3dea4ef7cfdcd1`.
Its original receipt and video are retained. No core source was modified by this
review; no overall CI, owner acceptance or release approval is asserted.
