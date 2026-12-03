# MISSION SECLUSION — THE THIRD GENERATION

## Recovery boundary

Current milestone: BUN-001 prerequisite to SEC-205. Branch:
`codex/sec-205-free-city`. Draft [PR #23](https://github.com/QSOLKCB/Seclusion/pull/23)
targets main. SEC-205 through SEC-208
remain planned, not implemented, accepted or released.

Base commit: `4518ddb69209004ec83a8e7d210a4874b1c1e7fa`.
Base tree: `671fa1bb5fea400176971ae7aebadc9411c73b27`.
The initial checkout was clean and identical to remote main. Latest published
release/tag observed: v1.0.0; package version: 1.3.1. No open PRs at initial inspection.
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
- Installed Bun: 1.4.5, revision 1.4.5+a7733435c.

Raw baseline evidence: `.evidence/bun-001/baseline/`, including identity,
per-file named test inventory, TAP logs, music receipt and endurance replay.
Ignored evidence is local and is not a published CI artifact.

## Verified implementation boundary

Isolated BUN-001 implementation commit:
`96697a01731a4c55e0adb7897e6f9ba03510e7a0`.
Tree: `a0e4a02b696edff38f9416e8454b1b8c4fe04fed`.
The detached `seclusion-bun-001` worktree was clean throughout qualification.
This recovery/documentation update follows that commit; resolve actual HEAD and
do not attribute the earlier receipts to this document's eventual commit.

Executed and verified on that exact implementation:

- `scripts/qualify_bun.py`: all 81 original bodies/names preserved, 82 total Bun
  tests, five Python tests, semantic parity for music/endurance/city/anchor
  fixtures. Node/npm absent from child PATH (not filesystem isolation).
- Vendor integrity: 25 files. Offline package: 128 files, verified ZIP bytes.
- Exact-head containment execution and `--verify` both passed: actual Bun
  dispatcher, 1,000 road and 1,000 air cycles, 20 renderer trials across five
  profiles and both orders. Raw distributions, GC trace and readback evidence
  retained; all renderer classifications were software. No performance promotion.
- Chromium 141.0.7390.37 / Playwright 1.56.0: foundation, streets, boots, air,
  underworld, signal, music, Foundry, packaged input, patrol fault recovery,
  combat feedback and complete original city route all passed. No retries.
  Software rendering; automated execution is not owner playthrough approval.
- Independent delegated exact-head review passed with external gates outstanding.
  Reviewer fault injection rejected skipped, missing, duplicated and failed test
  inventory entries. This is not external GitHub Codex approval.
- PR Pages validation run **47120051986** succeeded without deployment.
- PR City Observatory run **47120051903**: city, art and Armoury jobs succeeded.

Exact local evidence in the detached worktree's `.evidence/bun-001/`:

| Receipt | SHA-256 |
| --- | --- |
| `exact-96697a0/manifest.json` | `5d70cc1070cb71f4fa34cd6f3c3fedb03eab597e6c69c06ff80146b070111d5b` |
| `review-96697a0.json` | `a281fcf2cab086f6f889b14a202f70865f2e46219381eb541fae682de4e72411` |
| `browser-suite/summary.json` | `6eccc3ad5d1c78e87cf17daf14aa125dfa2ac494fba52152d342d3f1223d2439` |
| `containment-exact-96697a0/manifest.json` | `a7c6360823a0c4cf01a02238d27f31b143da02303ed1bb2e915e02596b6bf546` |

Browser manifests retain per-script logs and screenshot/replay hashes. The
initial sandbox socket denial and insufficient Node-worker report are retained
as failed/insufficient execution attempts. Approved execution outside that
sandbox supplied the actual browser and named baseline evidence.

## SEC-AUTH-001 — resolved; CI execution required

Verification runs **47119942338** (push) and **47120055680** (PR) failed at
startup before any job ran. The exact annotation states:

> The action oven-sh/setup-bun@0c5077e51419868618aeaa5fe8019c62421857d6 is not allowed in QSOLKCB/Seclusion because all actions must be from a repository owned by your enterprise or created by GitHub.

The owner confirmed that the QSOL enterprise policy now allows that exact
revision and that propagation to QSOLKCB is complete (SEC-AUTH-001). All other
Actions settings remain unchanged. No further administrative changes are
authorized. This resolves the permission exception, not the CI acceptance gate.

On resumption, local and remote PR #23 HEAD both remained
`b2fad383a4dc52540443513632f51307ec59c012`, tree
`c30fb8e17469ff7a8d8e52425f2c291be88b044c`, with a clean worktree. Main remained
the base recorded above. Its PR Pages run 47122014949 and Observatory run
47122014801 had both succeeded. Verification run 47122017355 had failed at
startup. An authorized `gh run rerun 47122017355 -R QSOLKCB/Seclusion` attempt
reported that this startup-failed run cannot be rerun. This documentation
commit therefore triggers fresh unchanged verification jobs against a new
exact candidate. Observe action admission and all job results before declaring
BUN-001 CI qualification complete or introducing gameplay changes.

The local OAuth push initially lacked `workflow` scope. The connected GitHub
integration published the exact already-uploaded commit successfully; PR #23
points to the verified implementation. No force push, main write, merge or tag.

## Remaining work

1. Runner imports, command dispatch, receipts and CI migration implemented.
   Original 81 test bodies and all 705 assertion sites preserved; exact-head
   local qualification is complete as recorded above.
2. Independent preliminary review found Bun bare paths could act as filters;
   corrected to explicit `./` paths and rejected empty inventories. Baseline
   hash/identity admission added to the qualification wrapper. Both corrections
   passed exact-head review and local verification.
3. Execute official Bun CI after resolved SEC-AUTH-001 and verify actual HEAD. External GitHub
   exact-head review remains outstanding; delegated review is recorded above.
4. Implement and qualify SEC-205, then dependent SEC-206, SEC-207 and SEC-208
   on separate branches/PRs with their cumulative acceptance gates.

Implementation authorization includes commits, branch pushes, PR creation and
CI correction. Owner authorization is still required to merge, tag or publish.
External exact-head approval, native GPU qualification and owner playthrough
are outstanding. Do not infer them from regression success.

At each boundary record candidate SHA/tree, modified files, commands/results,
defects and evidence hashes in this record or its linked receipt. A committed
record describes its predecessor; it cannot identify its own eventual commit.

Current implementation details: [BUN-001](BUN-001.md), exact original inventory
and baseline hash register alongside it. Local exploratory evidence is in
`.evidence/bun-001/exploratory-isolated/`. Donor research records are prepared
separately for SEC-205 and must not be staged into the BUN-001 tooling commit.
See [SEC-205 planning](SEC-205-PLAN.md) and
[donor register](THIRD-GENERATION-DONORS.json). They are preparatory inspection,
not implemented gameplay or runtime admission. Machine donor detail remains
local in `.evidence/third-generation/donor-machine-research.json`.
