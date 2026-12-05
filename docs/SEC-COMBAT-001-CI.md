# SEC-COMBAT-001 — CI critical-path and native movement correction

Baseline: 3b914a79a5c840ba568e510f00c7e76a8fa82e5b, job
145616964478, run 47501698376. Step-start intervals: resource endurance
359 s, equipment 218 s, checkpoint 74 s, full native browser failure
671 s; the browser step began 988 s after checkout. These are observed
intervals, not controlled benchmark samples.

The failed browser reached Guild stage 7 at tick 24466, then reported
walk [-128, -384] timed out at [-127.975914, -326.502855]. Source
inspection shows that a no-target combat poll still released all held
keys in finally, forcing repeated wall-clock movement pulses. This is
a concrete controller defect, not proof of the sole cause of the timeout.

OPT provenance: QSOLKCB/OPT v1.6.0, commit
071fedcae596f7254bbd47bbd1c55e168c5fcfd3,
optimizations/OPT-CRIT-001-critical-path-prioritization.md,
OPT-PAR-001 and OPT-INV-002. Adaptation only; no imported dependencies.
The necessary condition for entering combat is a nonempty admitted target
list. Empty lists cannot require combat input transitions; preserve held
movement, while nonempty lists still execute the same combat procedure.
Use observable movement ticks and distance progress, a finite stall
watchdog, independent wall watchdog and at most four route plans.
No injected poses, altered physical geometry or skipped destinations.

Parallel DAG: native browser and its Bun peer stay together in hostile-browser;
resource endurance, historical world route receipts, Circuit route, and
Guild route + fixtures + UI/checkpoint/Foundry acceptance run in independent
exact-head jobs. Guild extraction remains a dependency of fixture and UI
checks. Each workload job uploads its own evidence even on failure. The original hostile-city check is an always-run aggregate requiring all five workloads to succeed (including rejection of skipped/cancelled results). Existing
foundation/historical jobs and Pages deployment gates are unchanged.
All original run commands are retained; browser setup/package generation
is duplicated for isolation rather than reusing unqualified artifacts.
More runners and charged minutes may be required. No achieved speedup is
claimed until exact-head CI completes; record per-job elapsed time and
total span separately. No historical evidence is rewritten.


## Subsequent exact replay diagnosis

Head 2cfcc138d858743cabed5029e079bb866ba0e002, run 47504698900,
job 145626227404, artifact 15926272330. The failed run stopped at
stage 2 with zero handheld ammunition. Its packaged command history was
executed locally under Node 22.16.0 (diagnostic only, not the qualified
Bun gate); the complete resulting state matched the exported result
byte-for-byte as JSON. 56 handheld shots at the guardian left its HP at
20. At tick 6271 the spread-adjusted ray reached a partition at 3.212 m
before intersecting the guardian at 13.737 m. The center ray was clear.
The driver accepted a body-only intersection and held fire for 14 ticks.
The new driver checks nearest physical intersection, includes the existing
starter loadout spread, revalidates before firing and releases on an observed
shot counter increment instead of firing an unconditional timed volley.
The recorded coordinates are a regression fixture; no game runtime rules,
resources, collision geometry, objectives or CI gates are changed.

## Pages extraction route diagnosis

Main head 876aaed535ecfde455d3ce92f9df0b64323734c9, run 47507073984,
job 145633709198 failed the packaged Guild operation at stage 9. The
preserved manifest records the courier at [2.4, 21.72297] and parked car
at [0.229502, 24.027491]. The courier's actual 0.30 m collision footprint
was clear, but the route planner's 0.35 m clearance overlapped the car and
rejected every starting edge. The planner retains 0.35 m when the start
admits it, otherwise checks the actual 0.30 m footprint for the entire
route; a blocked actual start or destination still fails. Intermediate
waypoints use a tighter arrival radius so the controller reaches the turn
before heading toward the final destination. Regression fixtures preserve
the recorded positions and test the collision checks and movement around
the car. No game geometry, destinations or deployment gates are changed.
This diagnosis and targeted regression do not establish a successful
complete native campaign or exact-head CI result.
