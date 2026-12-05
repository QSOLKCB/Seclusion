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

## Final current-runtime qualification

All 14 chapter checks passed against the frozen `fe20b032a3d951d24ed673988b88ceaeac6f4df2` runtime, including the corrected mounted camera, impact feedback and equipment-specific heat status. The package is the same exact input as the final root route: SHA-256 `0e867722031c9c1ad89a306f5a665bda293de0bc780e21ee36c79abac5767871`, package manifest `42f7ea49ec604baf961c8cb311802f737936adb316f3819124ef80df01583318`. The clean execution boundary was `9cc743cd78e9379bf046b8371d52b7bd92334883`, tree `0ec53553361a4ae93d75b7182f36c1f9df285fa0`; only evidence tooling/docs changed after packaging. The driver verified every packaged file hash, recorded the served runtime inventory and reported `servedMatchesSourceAtStart: true`.

```sh
uv run --offline --no-project --with playwright==1.56.0 python scripts/playability_chapter_acceptance.py --package .evidence/sec-fix-001/acceptance-final-current-site --out .evidence/sec-fix-001/chapter-final-current
```

The command exited zero in 10.087 wall seconds, including the labelled setup and both faction peer routes. [Final browser receipt](SEC-FIX-001-CHAPTER-BROWSER.json), SHA-256 `f8bb69c8cc5f948e0e99f546878a9f6ade341ff588a639869ef3a8f2941135dc`, retains the source identity, environment, checks, observations and artifact hashes. [The newly executed Bun peer receipt](SEC-FIX-001-CHAPTER-PEER.json) records both complete current eight-operation routes. Their journals match Chromium byte for byte with the same Guild and Circuit digests recorded below; this is new execution, not reuse of those earlier results.

[Current genuine gameplay screenshot](images/playability-chapter-current.png) shows the loaded weapon, chapter objective, vehicle and enabled original audio. Its SHA-256 is `9d0af72c4aef84b11249e00cdc1d6728bc2bec4989e245271aff45162a514c59`. The complete local recording remains at `.evidence/sec-fix-001/chapter-final-current/video/1d8eb404a7d431dc0dddd095faf4088b.webm`, SHA-256 `5d0cb80c7895058e0787ea220bca68a0b966dc88164ba9c17d9ba7b7895082fb`. Earlier screenshots and receipts remain preserved.

Chromium 141.0.7390.37 rendered an 806×423 canvas at DPR 1 through ANGLE Vulkan SwiftShader (Subzero). Sixty active requestAnimationFrame intervals had median 33.3 ms, p95 33.4 ms and maximum 33.4 ms; reported JavaScript heap was 11,200,000 bytes. This brief software-rendered observation includes browser automation and does not demonstrate native GPU performance, 60 FPS or a resource-growth bound. Original synthesized audio activation was exercised; audible quality was not judged by a human.

Trusted mouse deltas and the separately labelled synthetic relative admission check remain distinct. Physical mouse feel, gamepad hardware behaviour and owner enjoyment remain unqualified. The earlier failed headless pointer assumption is retained below. No new failure occurred in this final run.

## Earlier execution boundaries

At source boundary `51c73f4`, packaged Chromium 141.0.7390.37 with Python Playwright 1.56.0 passed the chapter control/continuity route in 6.115 seconds of automation wall time. The local receipt `.evidence/sec-fix-001/chapter-attempt-3/manifest.json` has SHA-256 `00685ea11e003bdfcd1ea7ad13506402390bca4d934f49064f2ccc9ded8d53a6`. [Genuine chapter gameplay](images/playability-chapter.png) shows the resulting view; a local WebM is retained beside that receipt. Attempt 1 is retained as a failed harness assumption: headless CDP issued trusted relative motion followed by equal reverse warps, so net aim could cancel. The passing driver records those native events and separately labels a controlled relative event for aim admission. This is a headless input limitation, not evidence of natural mouse feel on owner hardware.

The current-only route in `src/lab/playable-night-route.js` uses A/D for chassis steering and recorded independent mounted aim. The historical route driver is unchanged. The complete current Guild and Circuit routes exercise all eight assignments and ground/road/air progression; they remain direct automated routes, not human pacing claims. The browser driver additionally executes `scripts/playability_night_receipt.mjs` under pinned Bun and compares both complete journals byte for byte with Chromium from the same packaged modules. Failed peer comparisons remain failures; a test name alone never authorizes evidence reuse.

At `9bc64a22776ad7aa34da6eb9e1f2bce3df3fcda5` (tree `8190392f942ff8e64724580c32c87098222fea98`), the integrated current chapter browser route and both full faction peer comparisons passed. Package manifest SHA-256: `1cc14ebdd94e3579cda13fed5e06b40d57d6a0daed595f350d9e1fc04e5a7e01`. Receipt `.evidence/sec-fix-001/chapter-attempt-4/manifest.json`: `e097658192662e002b8ad0652b9a1244c4f99b32629d14ce22688847e6dc0afa`. The Guild route is 21,005 ticks / 350.08 simulated seconds; Circuit is 20,141 ticks / 335.68 simulated seconds. Both eight-operation journals are byte-identical in Bun 1.4.5 and Chromium 141.0.7390.37. Journal digests: Guild `f7921fef5ec22b64ff4dde4ee81732f24fc7c07a5e0f55125859636662a1a528`; Circuit `1e9198ff7634ea05707c7f578a3c89d0af3c224f52efc98af6b0e64ea9b961d2`. This confirms current-rule progression and peer reconstruction, while the small-world pacing shortfall remains for GENESIS.

Foundry standalone `chapter-run.v2` and historical linked-v1 custom actor proofs retain their original simulation; only their shared input presentation is corrected here. New solid collision and independent mounted ownership apply to explicit linked-v2/current official Night. No historical proof is relabelled as current gameplay.
