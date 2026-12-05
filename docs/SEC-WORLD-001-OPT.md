# Genesis replay-cost investigation

The complete direct route records 73,363 accepted ticks and two continuations.
Its first replay verification took 95.713 seconds. A fresh verification of the
committed authoritative source at `409471b45b82ecb72425b377afc54faa2d3a3e59`
took 85.571 seconds and reconstructed exactly the same 1,640,613 bytes. This is
a material save-loading limitation, not acceptable evidence of fast loading.

Environment: Bun 1.4.5 / JavaScriptCore, Linux 7.0.0-44-generic x86_64. These
CPU observations are not Chromium frame rates or owner-hardware results. Other
qualification tasks ran concurrently; single wall-time samples do not establish
a hardware-independent speedup.

## Measured candidate: conservative patrol static selection

A 6,000-tick prefix CPU profile took 6.659 seconds. Calls beneath the actor sweep
predicate represented 52.9% of total samples; `sweepAABB` including admitted vector
construction represented 39.6%. The core patrol lanes were repeatedly sweeping
against every core static box even when those boxes were outside the swept volume.

For Genesis only, each candidate translation now queries the existing retained
world index with the inclusive union of both endpoint AABBs. A static AABB outside
that complete swept volume cannot overlap either endpoint or intersect the
translation. Every retained candidate still uses the same pinned engine sweep.
Owned machine/door/player/opponent bodies retain their previous order, and the
historical branch retains its previous full-list query. No actor dormancy,
checkpoint trust, collision tolerance or gameplay rule changes are introduced.

This implication relies on the already admitted conservative index, not on test
names or an assumption that neighboring chunks are sufficient. Both boundary
contact and source overlap remain in the candidate set.

Executed evidence for the working candidate:

- SHA-256 comparison of every canonical state in the first 6,000 route ticks:
  identical. Reference hash inventory `states6000.json` SHA-256
  `72725a408b6b4b003704c127562f259071501dca97ef37077af3c8f95b36a87c`.
- 1,600 indexed/full-reference patrol cases over eight generated seeds and varied
  dynamic obstructions, plus 657 three-dimensional wall/contact sweep comparisons.
  Together with thirteen inherited Playability core tests: 15 passed, zero failed,
  6.82 seconds. Log SHA-256
  `8db447ef032b6a7d7063f51a11fdc9d2102f5ef1bae0efa96ea08f853a91b913`.
- Complete 73,363-tick replay remained byte-identical. Observed verification time
  was 51.883 seconds. The input/output replay SHA-256 remains
  `c6d68f7182c869adbe8b0924c635d36f90fc887453fbabdea0db733f0c300099`.
- The 6,000-tick candidate profile took 5.452 seconds; actor sweep attribution fell
  to 13.0% and engine sweep attribution to 9.6%. The remaining measured hot path is
  repeated static encounter-pose admission, at 41.1% of candidate samples.

Receipts live under `.evidence/genesis-profile/` and `.evidence/genesis-route-2/`:

| File | SHA-256 |
| --- | --- |
| `genesis-profile/genesis-before` | `251d474fd8a421dd7a0e3cd239f63ee746ac80f5f3296e3a58a6a05cc9b422c4` |
| `genesis-profile/genesis-after` | `6975233fcac2b81de4f9c302b2680bcbd40b1e1a815772a9d371f512a472b9de` |
| `genesis-route-2/committed-restore.json` | `7bc75ff267022f3b901f12a613b25299fdcb49ff898f5fcccb53d6d97b138999` |
| `genesis-route-2/optimized-restore.json` | `00f685a205b94b626a3ce935e4bc03a606d1299b05b870bb72aff21a0941741c` |

The remaining restore cost is still substantial. Browser qualification of the
optimized runtime is separate and pending at this record; no generalized
invariant-evidence reuse or native-device performance acceptance is claimed.
