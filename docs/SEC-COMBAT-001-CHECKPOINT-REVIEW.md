# Checkpoint UI review and repeatable browser fixtures

The ordinary current-edition checkpoint flow was independently inspected against
`4e5c7d1e853355af006710b6573b2650060241f4`, tree
`679f3a8e10cae777c838208dbe17c6e213f537c7`. Scope: root-authored city app and
Hostile controls, shared device/input reset, and the pinned clock adapter. The
reviewer authored the Hostile simulation kernel; that kernel is explicitly
excluded from this independent-review claim.

No blocking checkpoint-flow defect remains in the inspected scope:

- The active frame loop admits the last tick before continuation. The `ended`
  guard prevents an extra simulation command during remaining clock callbacks.
  Continuation anchors the accepted same-edition run and resets frame debt.
- Imported/paused checkpoints enable **Continue journey**. `toggle()` performs
  continuation before the ordinary ended-state guard; it resets input before
  resuming. Controller admission and held-key release rules remain in the shared
  input layer. Uninterrupted automatic continuation preserves existing live
  control ownership.
- A recovery result at the final tick is a checkpoint. The recovery control's
  `resume()` callback reaches the same ordinary continuation path. Repeated
  Resume cannot create another segment until a new checkpoint exists.
- Errors retain the accepted run and pause. Finite ancestry/byte limits remain
  explicit limits; this review does not claim unlimited campaign history.

The source review found two small presentation inconsistencies. They were not
claimed as independently executed public reproductions:

| Finding at 4e5c7d1 | Effect | Closure |
| --- | --- | --- |
| `src/city/app.js:149` used the historical disabled-vehicle notice | Current players were told to restart despite an available rescue | Current-only notice now points to Garage recovery; historical wording remains selected for historical editions |
| `src/hostile/ui.js:36` displayed road recovery for a disabled machine at a checkpoint | Its reducer would reject until ordinary continuation, although the recovery button was visible | Recovery is displayed for dead/crashed runs or a running disabled-road case; checkpoints first offer Continue journey |

Both corrections were read back at
`b3a733788e9d9e1bc62e789776579225593ee2f9`, tree
`76b05cae533220b9a8f6a30d1b22850ed057f5aa`. They alter presentation only. Root
reported seven UI/state tests passing in 3.38s; that execution is separate from
this source review. The independent packaged checkpoint test is recorded in
[SEC-COMBAT-001-UI.md](SEC-COMBAT-001-UI.md) and binds its actual earlier runtime.
Neither the later copy correction nor this review retroactively changes a browser
receipt's source identity.

## Repeatable fixture producer

`scripts/hostile_ui_fixtures.mjs` was committed at `fc3dec3`. It uses the existing
`sec-205-public-gameplay.v1` `fundedGarage()` route, purchases and equips the
historical heavy configuration, then issues real reload/fire inputs. It emits:

- `heavy.json`: historical six-cell loaded magazine.
- `heavy-reloading.json`: a historical reload in progress.
- `continued-heavy.json`: explicit verified current continuation, four loaded
  cells and the two excess cells retained in reserve.
- Optional `public-checkpoint.json`: a verified checkpoint extracted from an
  actual accepted route anchor, without editing its state or command history.

```sh
bun scripts/hostile_ui_fixtures.mjs --out NEW_DIRECTORY
bun scripts/hostile_ui_fixtures.mjs --out NEW_DIRECTORY --checkpoint-source FINAL_GUILD_SAVE
```

The actual committed-source execution captured HEAD
`1285a2198e2c66cb0e4cd73c3ba0d10d535b7ba7`, tree
`05ccf4aa01231160fbd14e1bd1edd0924ab4af0b`. All four fixtures passed fresh replay
verification in 50.138s including the 36,000-tick checkpoint. All four outputs
were byte-identical to the previously used local fixtures. Reusing the output
directory rejected with exit 1 and left its manifest unchanged.

The producer emits an environment/source identity, 169 source-file hashes,
explicit production operations, per-segment command inventories and every save's
SHA-256. The tracked [qualification receipt](evidence/SEC-COMBAT-001-UI-FIXTURES.json)
contains that inventory and the independent review identities. Full local output:
`.evidence/hostile-ui-fixtures-fc3dec3`. This qualifies reproducible browser inputs,
not enjoyment, native hardware performance or owner acceptance.
