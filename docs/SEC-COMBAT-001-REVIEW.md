# SEC-COMBAT-001 independent authority review

The independent review found three defects at `23bc2eb8dc4fc4051195648e45b350effa4498a6`
(tree `93c98299d291edba5e33bb3dc85dfd04365937c4`). The implementation agent corrected
them. Fresh probes against immutable `4e5c7d1e853355af006710b6573b2650060241f4`
(tree `679f3a8e10cae777c838208dbe17c6e213f537c7`) passed. No further blocking issue
was found within the declared scope. This is not gameplay acceptance.

## Scope

The reviewer did not author the city authority or the corrected functions. Review
covered `src/hostile/{catalogue,equipment,geometry,combat,actions,missions}.js`,
the Hostile branches of city state, invariants, save/restore and continuation,
the shared actor hit/collision boundary, and generated geometry/progression
used by mission and resource admission. The review excluded its own browser
drivers, visual assets and owner enjoyment. No donor or authority file was
modified by the reviewer.

## Findings and correction checks

1. **Repeated blocked-path work (medium).** The empty-route condition bypassed
   the intended 45-tick replan interval. A blocked alerted drone attempted a plan
   every tick and continually moved its deadline. The independent 47-tick probe
   counted nine clear-query attempts every tick before correction. After the
   correction it observed nine at ticks 0 and 45, and one direct-path check on
   intervening ticks. Initial planning remains admitted; no actor collision or
   movement condition was relaxed. Documentation now distinguishes the 48-metre
   pedestrian and 96-metre road search squares.
2. **Legitimate historical heavy continuation rejected (medium).** A public
   historical campaign purchased and equipped the heavy frame, then reloaded six
   cells. Continuing to its new four-cell profile failed with a misleading ammo
   conservation invariant. The previous campaign stayed intact. The corrected
   explicit continuation moves the two excess cells to reserve: 6/15 becomes
   4/17, with no new rounds and an unchanged historical prefix. Overflow remains
   bounded and actionable; carried historical reload timing is cancelled on
   this explicit edition transition. The implementation regression also covers
   a reload in progress.
3. **Unaware patrol branch unreachable (medium).** Visibility always refreshed
   alert time; the earlier branch handled every invisible, unalerted actor.
   Consequently the later patrol branch could not be reached. The implementation
   now gives the declared mobile classes an explicit bounded home patrol. A
   fresh independent probe places an unalerted drone and a legally positioned
   courier outside perception but inside the home boundary; the drone now enters
   patrol. Stationary guard classes retain their guard policy.

## Negative and persistence probes

Twenty-two independent checks passed both before and after these corrections.
They cover duplicate faction requests, malformed action fields, recovery rejection
for a live undamaged campaign, immutable nested actor/resource data, incorrect save
versions, and sixteen forged actor, health, defeat, drop-custody, mission, reward,
rig-ownership, mounted-ammunition, recovery, sequence, handheld-ammunition, world
seed and command-history variants. Every forged history was rejected; the accepted
run remained byte-identical and unfaulted. Damaged v12 storage stayed unchanged
on an ordinary save; explicit recovery archived the exact damaged bytes before
writing a verified replacement.

Additional layer review found current encounter homes on the declared surface
or in air, with drops admitted on the surface and pickup elevation checked against
the courier. Underground ceilings are solid ray blockers; only basement floor
presentation is non-solid. No current cross-floor pickup or attack defect was
reproduced. Future underground opponent classes would require fresh qualification.

The implementation agent's separate 1,000 navigation cycles, 1,000 defeat/pickup
cycles, recovery boundary checks and complete faction routes are not represented
as independent executions here. The exact source snapshots and independent raw
probes remain under
`/home/trent/worktrees/seclusion-sec-world-001/.evidence/sec-combat-001-independent-review/`.
The [committed receipt](evidence/SEC-COMBAT-001-REVIEW.json) records all probe and
result hashes, before/after observations and the full negative-check inventory.
Native browser mission execution, final PR-head CI and the
[owner playthrough](GAMEPLAY-001.md) remain separate acceptance boundaries.
