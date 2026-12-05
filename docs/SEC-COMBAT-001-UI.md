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
Garage counter). The historical fixtures use `fundedGarage()`, purchase/equip
of heavy equipment, a completed R reload, and optionally one shot plus R. Their
exact files, producer records and hashes are retained in the local receipt.

`scripts/hostile_foundry_acceptance.py --package PATH --out NEW_DIRECTORY`
exercises the changed Foundry-to-current-edition boundary only: enter seed 17,
edit a generated box through the forms, play, move/fire, save/Continue, and
Restart with the same edited specification. The frozen earlier workbench
experiments and seed inventory remain separate evidence.

At runtime `3bced16`, the equipment driver passed 12 checks in 129.205 seconds
and the Foundry driver passed four checks in 8.824 seconds. All 176 served
runtime files matched that commit. The preserved
[equipment receipt](evidence/sec-combat-001/equipment-ui.json) and
[Foundry receipt](evidence/sec-combat-001/current-foundry.json) bind package,
producer, fixture, replay, screenshot and local recording hashes. Subsequent
checkpoint-recovery/resume corrections require new final qualification.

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
