# SEC-COMBAT-001 packaged operation

The complete Guild operation passed in packaged Chromium using native controls,
then both exported histories restored byte-for-byte in Bun 1.4.5. This is executed
gameplay correctness evidence. It does not establish owner enjoyment or acceptance.

The served runtime was `4e5c7d1e853355af006710b6573b2650060241f4`, tree
`679f3a8e10cae777c838208dbe17c6e213f537c7`, candidate v1.9.0. The package ZIP SHA-256
is `1f65957e93c01f682e3497f53e8509f1d39e2fd1d7d36b495d67d278341bf782`.
The browser verified every packaged file and recorded
`servedMatchesSourceAtStart: true`. Its source checkout at producer `9c58cd8`
contained concurrent documentation and evidence edits, explicitly recorded in the
receipt; served runtime files matched. The later recovery-button wording change
is covered by separate targeted UI evidence, not silently attributed to this run.

## Actual route and results

A clean profile opened the packaged `/Seclusion/` root and selected New Game. The
starter carbine had 12 loaded rounds and 48 reserve. Native movement reached the
Garage terminal and selected the Guild relief operation. The same run then:

1. Boarded the starter car, used its mounted weapon against ordinary and mission
   opponents, reloaded its separate ammunition, and reached the district depot.
2. Parked, walked the connected facility corridors, defeated the guardian with
   the carbine, recovered the breaker key and collected its finite physical drop.
3. Reboarded the actual parked car and returned the key to Garage 09.
4. Reached and boarded the original aircraft, defeated generated and mission
   airborne opponents, then landed at the remote apron and disembarked.
5. Followed district roads on foot, fought a mobile patrol, heavy unit and drone,
   recovered the clinic shipment, used the real lift and collected the underground
   routing cipher.
6. Returned to the same aircraft, flew back, delivered both mission items and
   received the Guild reward. Save/Continue preserved the complete history.

The [browser receipt](evidence/SEC-COMBAT-001-BROWSER.json) includes native combat
observations, route checkpoints, resource states, runtime inventory, frame and
working-set observations. The [Bun peer receipt](evidence/SEC-COMBAT-001-PEER.json)
records independent restoration using the same package's authoritative module.

| Observation | Actual result |
| --- | --- |
| Operation and persistence route | 708.10 simulated seconds (11 min 48.10 s); 745.02 wall seconds |
| Sampled travel | Ground 1,901.9 m; road 465.6 m; air 1,095.2 m |
| Highest sampled speed | Road 8.64 m/s; air 18.0 m/s |
| Hostile City defeats | Eight, plus legacy local opponents; defeated targets were removed from active hit queries |
| Progression | Guild branch, stage 10 complete, 350 credits; Guild +2 / Black Circuit −1 |
| Final carried resources | Carbine 8 loaded / 36 reserve; guardian drop collected once |
| Final vehicle condition | Road hull 34%; aircraft hull 60%; separate mounted ammunition retained |
| Health | Fell to 61 during the remote route; completed-operation recovery restored it to 100 |
| Exact persistence | Both 979,087-byte exports identical in Chromium and Bun at tick 42,486 |
| Browser save / Continue | 15.690 s / 16.062 s, including complete history validation |
| Bun restoration | 22.915 s / 23.041 s |

Both exports have SHA-256
`028f9ef77a4e63c49e762f64788981fa705dc131ff31b99239261a203edacf1b`.
The browser crossed the ordinary 36,000-tick continuation boundary without losing
mission, resources or assets. The route used no position, health, ammunition,
progression or opponent-state injection. Read-only HUD/contact observations and
bounded route queries selected destinations; only public native controls changed
the active game. Keyboard fire is the supported alternative to LMB. Supplementary
mouse and equipment qualification is recorded in [the UI evidence](SEC-COMBAT-001-UI.md).

Planar travel samples exclude vertical climbing and lift movement. Native polling,
aiming, braking and known routes affect duration; this is not a human playthrough
estimate. The long remote pedestrian return is real traversal and remains a
pacing question for the owner. No empty waiting was added to meet duration targets.

## Environment and performance

Playwright 1.56.0 drove pinned Chromium 141.0.7390.37 at a 960×800 viewport,
919×517 drawing buffer and DPR 1. The renderer was ANGLE Vulkan SwiftShader.
There were 19,636 active frame intervals: median **33.4 ms**, p95 **50.1 ms**,
worst **383.3 ms**. These include native automation, read-only route queries and
screenshots. They do not establish 60 FPS or performance on the owner's hardware.

Page readiness was 430.1 ms, with local navigation load 411.5 ms. Visible chunks
ranged from 1 to 63 of 76; retained chunks from 16 to 69; submitted vertices from
432 to 175,932. Retained buffers ranged from 1,233,792 to 4,518,720 bytes; generated
CPU geometry remained 9,764,928 bytes. Nearby interaction sites ranged from zero
to three. The coarse JavaScript heap reading was 33,100,000 bytes before and after
the route; this is not process memory or proof against resource growth.

Save/Continue validation has a visible multi-second cost at this history length.
That limitation is reported alongside the successful exact restoration. Navigation
and collision kernel evidence and measured optimization are separate records.

## Genuine captures

- [Live guardian at five metres](images/hostile-live-guardian.png).
- [Native shot damages the same live guardian](images/hostile-guardian-hit.png).
- [Road combat arrival and vehicle condition](images/hostile-road.png).
- [Completed aerial interception and separate mounted stores](images/hostile-air.png).
- [Underground cipher recovery](images/hostile-underground.png).
- [Completed operation, reward and faction consequences](images/hostile-complete.png).

The two live guardian images are supplementary captures. Their input save was
produced by replaying the first 6,200 ticks and public faction action from the
successful Chromium history through the same authoritative module, exporting a
valid save and verifying it. The public Load Game interface admitted that save.
Native WASD then approached through the corridor to five metres; native aim and
fire reduced the live guardian from 20 to 18 health. Its geometry was not enlarged
or repositioned. The [supplementary receipt](evidence/SEC-COMBAT-001-LIVE-GUARDIAN.json)
binds the prefix, original full history, native capture script, screenshots and
video. This supplementary branch does not replace the complete clean-profile run.

The full normal-speed local recording is
`.evidence/sec-combat-001/native-guild-3/video/1b6d3711dc20e263867187a14483cb0f.webm`
(68,275,425 bytes; SHA-256
`3bd2185259d39fd43030796fcf8425ff44e8bdce5f5f6afc637485a315de0d7e`).
A continuous 20-second guardian-combat excerpt starts at recording second 103.
Its derivation and hash are in the [video receipt](evidence/SEC-COMBAT-001-VIDEO.json).
The images are unchanged browser captures; the excerpt uses ordinary video
encoding with no speed alteration. Large videos and raw frame samples remain local.

## Preserved failures and reproducibility

- `native-guild-1` failed its aiming driver. A duplicate diagnostic argument name
  then prevented the intended failure capture; both failures remain recorded.
- `native-guild-2` defeated the first drone but failed the sortie-target aiming
  budget. Manual very short key-down/key-up pulses repeatedly fell between browser
  frames. It retained its screenshot and public failure replay. Native key presses
  with bounded varying durations corrected this controller issue; no target body,
  simulation tolerance or actual-hit requirement changed.
- `native-guild-3` passed the complete route described here. The latest driver also
  carries WORLD's post-dispatch interaction wait and bounded aircraft-mode check;
  its subsequent CI execution is a separate result. The local successful producer
  hash is retained rather than rewritten to imply a newer driver was executed.

```sh
uv run --offline --no-project --with playwright==1.56.0 python scripts/hostile_browser.py --package .evidence/sec-combat-001/current-final-site --out NEW_OUTPUT_DIRECTORY
bun scripts/hostile_replay_peer.mjs .evidence/sec-combat-001/current-final-site NEW_OUTPUT_DIRECTORY NEW_PEER_RECEIPT.json
```

Use new output paths. Runtime and producer identities are in the receipts. The full
local browser receipt SHA-256 is
`0fd9173c969c1096eb36fdeb4b9020996b2f5dd636b0f9dd5233cee2948a6bef`;
peer receipt SHA-256 is
`0d9774e8f472f37dc92973740a2ee040c527200170c6638f80b022e3376b4913`.
No frozen historical browser run is represented as a new execution here.

Models and furnishings remain simple, objective text can overlap cockpit geometry,
and large outdoor spaces can feel sparse. The owner must assess enemy readability,
weapon feel, road/air utility and the long exploration/return pacing using
[GAMEPLAY-001](GAMEPLAY-001.md). A passed route does not remove that boundary.
