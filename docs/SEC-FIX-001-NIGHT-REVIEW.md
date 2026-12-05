# SEC-FIX-001 independent integration review

Reviewer scope: root menu/save/presentation integration and the separately
authored current Long Night implementation. This reviewer authored the new city
collision/resource kernel and later readiness helper; those changes are **not**
independently approved by this record. No owner gameplay acceptance is asserted.

The Night execution snapshot was archived from commit
`8be5196ce6d1c2c55e179eaa186631b807a4a8c3`, tree
`7e944f2111d4faa611b6b585fd5ce71cdad98a93`, into
`/tmp/seclusion-night-review`. Concurrent working-tree changes were excluded.
The final source closure review inspected commit
`fe20b032a3d951d24ed673988b88ceaeac6f4df2`, tree
`3674102dd3a0832cd51a958ceaf3ab6e2c23c10d`.

## Findings and source closure

| Severity | Reproduction / actual behavior | Correction and closure |
| --- | --- | --- |
| P1 | Root Continue Game with no valid slot caught the error and then displayed “Saved campaign loaded.” | `6f5e1128d2a3d43b0374578db84c74249d41b18d` gates success on the storage action result and preserves the failure message. |
| P2 | With handheld ammunition depleted, the nearest supply guide could select mounted-only cells that cannot replenish the carbine. | The same commit filters owner-specific crates from the handheld emergency guide. |
| P2 | Current city mounted camera height differed from its authoritative shot origin, creating close-range crosshair parallax. | The same commit uses 1.59 m on the road and the aircraft altitude in current gameplay, preserving historical camera heights. |
| P3 | Root equipment label always named the carbine; historical mounted readiness could appear unavailable despite its historical shared-ammunition weapon. | `528bfc454a499a8aaf9854aaf15b9a64f8192ee1` reads the equipped frame and retains the historical mounted resource display. |
| P2 | Current Night road camera was 1.45 m, but `opposition.js` emitted its ray at 1.59 m. | `fe20b032a3d951d24ed673988b88ceaeac6f4df2` sets the current camera to 1.59 m and retains 1.45 m for historical chapters. |
| P3 | Night mounted damage produced text/audio, but the impact overlay only observed handheld shot count. | The same commit counts both owned mounted ledgers and handheld shots before observing damage. |
| P2 | A valid boosted heavy instrument with magazine 3, cooldown 0 and heat 74 displayed Ready, although its next fire command cooled to 73 then rejected 49 more heat. | `8394b404ad38b6afc1c6f681702c6fdf6fea4676` uses the actual equipped heat cost and next-tick cooling. Night reuses that helper through the mode/hull adapter in `fe20b03`. This helper correction is reviewer-authored, not an independent kernel approval. |

All listed closures were read back at `fe20b03`. Its Night presentation adapter
correctly maps chapter road mode and road/air hulls to the shared status helper.
New rendered-pixel/browser qualification of these final presentation changes is
the separate packaged acceptance task; source closure does not claim it occurred.

## Executed verification

At the immutable `8be5196` snapshot, Bun **1.4.5** executed:

```text
bun test tests/playable-night.test.js tests/long-night-admission.test.js \
  tests/long-night-progress.test.js tests/linked-chapter.test.js
24 pass, 0 fail, 4 files, 20.26 seconds
```

Log: `/tmp/seclusion-night-review-tests.log`, SHA-256
`a89888c445e8de7ae475662f41ec3dee589e1f53d9fca59702c387c684648ef2`.
These tests include both current faction routes, historical source admission,
mounted firing/reload/handoffs, collision, storage protection and replay rejection.

Additional one-off reviewer probes used public simulation commands:

- Open a current Circuit departure, board the road machine, fire and reload,
  idle to the actual 18,000-tick segment boundary, continue, and reconstruct the
  journal byte-for-byte. Mounted magazine/reserve and mode survive exactly.
- Reach the authored Printed Shift checkpoint, lose the aircraft through actual
  flight collision, seal failure and retry. The reconstructed checkpoint state
  and mounted ledgers match the prior checkpoint exactly; journal replay matches.
- Reject ten malformed linked-v2 proofs: magazine 13, reserve 97, mismatched
  granted total, cooldown 11, reload timer 37, pitch 1.36, yaw 3.15, substitution
  of linked-v1 rules, missing mounted ownership, and handheld reserve 97.

Local probe source: `/tmp/seclusion-night-review/review-probe.mjs`.
Output: `/tmp/seclusion-night-review-probe.log`, SHA-256
`b5826913315423bd86236c906aadd7b0da668f0dcfdcc4ec1b1b9c5e3c3ae12b`.
The same probe reproduced the heat-readiness finding; it is not a new permanent
test inventory or browser receipt.

The readiness correction separately executed 13 core tests in 3.83 seconds,
including all handheld frame heat profiles and mounted heat 89/90 boundaries.
Log `/tmp/sec-fix-readiness.log`, SHA-256
`a8f006065da7dc1374fbaa5d379ff5d58e691f886d7581e70c257da0b5052cca`.

## Review conclusion and limits

No unresolved authoritative defect was found in the reviewed Night departure,
carry capacity, mode handoff, segment, checkpoint/retry, service ledger or malformed
proof admission paths. Current city departures are reconstructed before carry is
accepted; v10 journals and linked-v2 rules are explicitly separate from v8/v1.
Historical slots remain separate. No automatic historical migration was found.

The reviewed Night authoritative source files are unchanged between `8be5196`
and `fe20b03`; this is a direct source comparison, not a claim of generalized
invariant evidence reuse. The full integrated suite, packaged browser checks,
CI and owner playthrough remain separate evidence. This review does not approve
the reviewer's city core, establish enjoyment, or qualify later world/combat work.
