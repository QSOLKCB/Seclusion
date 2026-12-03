# SEC-009 — independent adversarial review brief

Resolve the candidate exact HEAD and tree from PR #11, compare to baseline `e47f81992ed2f9268a88cfa96a6dc94a65da16b9`, read AGENTS.md and SEC-009.md. Use separate read-only worktrees; do not change source, gates, fixtures, refs or evidence. Verify HEAD before each reported experiment. Do not assume green CI proves correctness.

**Correctness reviewer:** attempt counterexamples against control ownership, legal pose/collision, handoff atomicity, cargo, credits/ammo, faction rewards, terminal lifecycle, replay input boundaries and version migration. Inspect the full campaign and Foundry, not just new code. Check the endurance oracle for vacuous assertions, workload coverage, exact replay identity and rejected-command preservation.

**Security/recovery reviewer:** challenge bounded imported content, prototype/accessor/dense-array validation, resource exhaustion, storage write failure order, archive retry, legacy slot preservation, stale asynchronous import, audio/device cancellation and network isolation. Review evidence admission: exact HEAD, dirty-state detection, renderer identity, WebGL errors, partial failure handling, file inventory and hash verification. Do not interpret hash as authenticity.

**Performance reviewer:** execute the fixed workload, compare both trial orders, distinguish CPU submission, synchronized readback, rAF cadence, heap observations and separate GC trace. Report actual GPU/backend and version. Do not claim native 60 FPS or speedup from software observations.

Return findings with severity, exact commit, file/line, minimal reproducible command/fixture, expected vs actual, impact and proposed correction. Distinguish executed/inferred/not run; list unresolved release blockers. Preserve receipts. Independent review and owner release authorization are external gates.
