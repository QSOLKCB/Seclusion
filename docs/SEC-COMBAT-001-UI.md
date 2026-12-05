# Current equipment and Foundry acceptance

The current root, all four weapon profiles, mounted equipment transactions,
save continuation and graphics recovery are exercised through ordinary packaged
Chromium controls. The driver never assigns simulation state or calls live
simulation commands. Supplemental saves come from documented public-command
routes and enter through the ordinary verified file input. Exported practice
replays are independently reconstructed in Bun.

`scripts/hostile_ui_acceptance.py` accepts `--package`, `--out`, `--funded-save`,
`--historical-save` and optional `--historical-reloading-save`. The funded
fixture is `scripts/hostile_route_receipt.mjs` Guild extraction (350 CR at the
Garage counter). The historical fixture producer `scripts/hostile_ui_fixtures.mjs` uses
`fundedGarage()`, purchase/equip
of heavy equipment, a completed R reload, and optionally one shot plus R. Their
exact files, producer records and hashes are retained in the local receipt.

`scripts/hostile_foundry_acceptance.py --package PATH --out NEW_DIRECTORY`
exercises the changed Foundry-to-current-edition boundary only: enter seed 17,
edit a generated box through the forms, play, move/fire, save/Continue, and
Restart with the same edited specification. The frozen earlier workbench
experiments and seed inventory remain separate evidence.

Final frozen runtime `4e5c7d1e853355af006710b6573b2650060241f4` passed
12 equipment checks in 97.133 seconds and four Foundry checks in 8.586 seconds.
All 176 served runtime files matched that commit. The final offline ZIP SHA-256
is `1f65957e93c01f682e3497f53e8509f1d39e2fd1d7d36b495d67d278341bf782`.
The preserved [equipment receipt](evidence/sec-combat-001/equipment-ui.json) and
[Foundry receipt](evidence/sec-combat-001/current-foundry.json) bind producer,
fixture, replay, screenshot and local recording hashes. Their raw receipt
SHA-256 values are respectively
`a8e8e6a0ef90b9f2d2e36ec15fe208945758937562670841cbeb3a455f127ec8` and
`b234a2fc86d8a1c6114b02329ab29ce8f579e39d38083a17c6c5807cdc125fdf`.
Earlier successful `3bced16` receipts remain archived separately; the late
checkpoint/resume correction prompted this new final execution.

Each profile's displayed magazine, damage, range, interval, reload and heat
matched its versioned statistics. Native quick LMB with RMB held fired, pointer
capture did not fire, held discharge timing matched the profile, and reloads
conserved ammunition. Practice left the campaign replay byte-identical. Remote
mounted purchase rejected without spending; a physical Garage purchase fitted
the owned road projector and retained its independent cell ledger. Three actual
`WEBGL_lose_context` cycles released every tracked view buffer and restored the
same state with 49 buffers each time. Continue Game retained the fitted rig;
explicit heavy continuation moved two excess loaded cells to reserve, retained
the old slot and safely cancelled an incompatible historical reload timer.

Actual native practice screenshots show the
[heavy projector](evidence/sec-combat-001/heavy-practice.png) and
[precision instrument](evidence/sec-combat-001/signal-practice.png).
The [edited current city](evidence/sec-combat-001/edited-hostile-city.png)
retains the Foundry specification after Restart. These are real application
screenshots, distinct from the asset inspection board.

Failures remain visible: equipment attempt 1 exhausted an automation camera
budget because 18 ms keyboard taps could fall between slow SwiftShader frames;
the driver now uses bounded held keyboard aim. Foundry attempt 1 used a
sub-frame keyboard fire tap and timed out; held keyboard fire passed. Native
quick mouse edges are tested independently and passed. Headless pointer-lock
warp can generate paired motion deltas, so natural aiming feel remains an owner
check. Buffer interception observes device ownership only; forced context loss
is an explicit device experiment. No native GPU performance, enjoyment or owner
acceptance is claimed.

Independent UI source review found that current range playback returned before
sending audio events or updating readiness and ammunition datasets. Root
corrected the current range path at `d2e3196`; the formal browser checks above
exercise those actual displayed profiles and reload indicators. Current range
shots/reloads now use the same original cue set, with bounded audio voices.
Historical PCM and event tests passed separately; this is not inferred from the
appearance of the four model previews.

A focused checkpoint gate also passed on the final package: two checks in
62.725 seconds. `scripts/hostile_checkpoint_acceptance.py --package PATH
--save VERIFIED_CHECKPOINT --out NEW_DIRECTORY` loads the exact accepted
36,000-tick anchor from the public Guild route. The ordinary **Continue journey**
button was enabled, advanced the next segment, preserved resources/objectives
and exported a save whose source anchor was byte-identical after Bun replay.
The [receipt](evidence/sec-combat-001/checkpoint-ui.json) binds the input and
exported save; raw receipt SHA-256 is
`f4592917e66fecb1639cfe7feb45f338c23cba0171e2f926ab993970b8f883ca`. The producer
`hostile_ui_fixtures.mjs --checkpoint-source FINAL_ROUTE_SAVE` extracts and
verifies this accepted history without editing a state or command.
