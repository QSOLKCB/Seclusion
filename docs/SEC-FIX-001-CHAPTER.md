# Current Long Night gameplay

Current city departures open **Long Night v10** with solid opponents and separately owned road and aircraft pulse ammunition. The saved original city remains available. Historical v8 saves keep their original chapter v1 collision, ammunition and replay rules. They do not silently become v10. To start corrected Long Night from an old city, explicitly continue that city under current gameplay rules and choose its Long Night departure.

The chapter player now shares the city's pointer adapter. Click once to capture the mouse; that click does not fire. Mouse motion aims horizontally and vertically, LMB fires, RMB focuses, R reloads, E interacts, and Escape pauses and releases capture. Keyboard alternatives and touch controls remain. Standard controllers require neutral admission and can pause/resume. Disconnection pauses the assignment. The control profile remains shared with the city. The chapter audio button enables the same original synthesized fire, reload and impact sounds.

New linked recordings use `seclusion.long-night-chapter.v2`; current official journals use `seclusion.long-night.v10` and `seclusion.campaign.v10.long-night`. The v8 slot is retained and can be selected explicitly. Carry admission preserves the existing six-round handheld magazine and admits current reserves up to 96. Both mounted rigs preserve their complete issued/remaining/fired ledger from the city. Boarding, exiting, saving and restoring never issue rounds. Briefing replenishment and its one-assignment limitation are journaled.

Player, road vehicle and aircraft sweeps use the pinned VANILLAJS AABB sweep through the same helper as the current city. Active opponent centres and dimensions are shared by contact, ray hits and presentation. Opponent motion checks static geometry, parked machines and the courier. Ground opponents cannot collide with an aircraft passing above their height. A newly activated opponent first tries its authored pose, then 32 fixed cardinal/diagonal candidates within four metres; if none is legal, the transition rejects before publishing a state. This is bounded spawn recovery, not arbitrary teleportation of a live opponent. Each chapter has one active objective opponent, so there is no simultaneous second opponent to separate in this content. Defeated opponents are removed when their objective advances.

| Contract | Enforcement | Failure disposition |
| --- | --- | --- |
| INV-SOLID-CHAPTER-001 | After every current chapter tick, the courier and live opponent bounds must not overlap. | Fault the authoritative run before recording the command or state. |
| INV-LN-MOUNTED-001 | Each completed segment preserves each rig's issued count and monotonically fired count; the sum of remaining and fired rounds equals issued rounds. | Reject journal append and preserve the previous accepted prefix. |
| Current carry admission | Exact mounted fields, owned road/air records, finite bounded aim, bounded ammunition and timers. | Reject imported departure/proof before installation. |

Executed at the implementation boundary: Bun 1.4.5, 45 tests across ten files: `playable-night`, `long-night-admission`, `long-night-progress`, `long-night-content`, `chapter-districts`, `chapter-duration`, `chapter-run`, `chapter`, `controls`, `pointer`. The new tests exercise live ground separation, swept ground/road contact, vertical clearance, defeat removal, mounted firing/reload without handheld consumption, v10 save/replay and separate v8 storage. The inherited historical tests remain unchanged. This is correctness evidence, not owner gameplay acceptance.

Run the targeted packaged browser check with the pinned Python Playwright environment:

```sh
SECLUSION_PACKAGE_ROOT=.evidence/offline-city uv run --offline --no-project --with playwright==1.56.0 python scripts/playability_chapter_acceptance.py --out .evidence/chapter-current
```

The driver labels its verified completed-city fixture, then uses public dispatch/import controls and browser keyboard/mouse input. It captures a genuine gameplay screenshot and local recording, checks pointer capture, chorded quick fire, aiming, reload feedback, pause/focus lifecycle, neutral controller admission and v10 resource continuity. Its receipt records failures as well as successes. Browser results belong to the actual manifest and packaged input hashes, not this prose.
