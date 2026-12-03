# MISSION SECLUSION — THE THIRD GENERATION

## Recovery boundary

Current milestone: BUN-001 prerequisite to SEC-205. Branch:
`codex/sec-205-free-city`. No implementation PR yet. SEC-205 through SEC-208
remain planned, not implemented, accepted or released.

Base commit: `4518ddb69209004ec83a8e7d210a4874b1c1e7fa`.
Base tree: `671fa1bb5fea400176971ae7aebadc9411c73b27`.
The initial checkout was clean and identical to remote main. Latest published
release/tag observed: v1.0.0; package version: 1.3.1. No open PRs.
Remote baseline verification 47109674745, observatory 47109674277 and Pages
47109674303 all reported success for this commit. Ruleset collection was empty;
branch metadata reported unprotected. Protection details were inaccessible to
the connector (403); no policy was changed.

No preceding local checkout or recovery record was found in bounded workspace
searches. A fresh target checkout was created. Donor repositories remain read-only.

## Executed baseline

- Node 22.18.0: all 81 named tests passed across 15 files outside the process
  sandbox, and independently through direct per-file execution. The first
  sandboxed multi-file execution reported only 15 file wrappers and is retained
  as insufficient inventory evidence, not an 81-test pass.
- Python 3.14.4 / uv 0.13.9: four command-boundary tests passed.
- Vendor verifier: all 25 selected files passed.
- Original music receipt and containment endurance ran under Node 22.18.0;
  endurance passed 1,000 road and 1,000 air handoffs plus recovery/fault cases.
- Installed Bun: 1.4.5, revision 1.4.5+a7733435c; qualification pending.

Raw baseline evidence: `.evidence/bun-001/baseline/`, including identity,
per-file named test inventory, TAP logs, music receipt and endurance replay.
Ignored evidence is local and is not a published CI artifact.

## Remaining work

1. Runner imports, command dispatch, receipts and CI migration implemented.
   Original 81 test bodies and all 705 assertion sites preserved. Exploratory
   PATH-isolated Bun run passed 82 tests, with byte/semantic equality for original
   audio, endurance and supplemental city/anchor fixtures. Five Python tests pass.
2. Independent preliminary review found Bun bare paths could act as filters;
   corrected to explicit `./` paths and rejected empty inventories. Baseline
   hash/identity admission added to the qualification wrapper. Re-execute affected
   gates against the committed implementation.
3. Commit BUN-001 alone; generate exact-head evidence and independent review.
4. Implement and qualify SEC-205, then dependent SEC-206, SEC-207 and SEC-208
   on separate branches/PRs with their cumulative acceptance gates.

Implementation authorization includes commits, branch pushes, PR creation and
CI correction. Owner authorization is still required to merge, tag or publish.
Independent exact-head review, native GPU qualification and owner playthrough
are outstanding. Do not infer them from regression success.

At each boundary record candidate SHA/tree, modified files, commands/results,
defects and evidence hashes in this record or its linked receipt. A committed
record describes its predecessor; it cannot identify its own eventual commit.

Current implementation details: [BUN-001](BUN-001.md), exact original inventory
and baseline hash register alongside it. Local exploratory evidence is in
`.evidence/bun-001/exploratory-isolated/`. Donor research records are prepared
separately for SEC-205 and must not be staged into the BUN-001 tooling commit.
