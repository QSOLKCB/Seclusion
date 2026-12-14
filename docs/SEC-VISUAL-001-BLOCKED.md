# Reconstruction dependency boundary

**SEC-VISUAL-001 remains deferred.** The original v2.0.0 target referred to a proposed story campaign renderer. The [v2.0.0 release](../ROADMAP.md#release-history) shipped Open Streets · Afterglow with a separate street renderer. The dependency findings below describe the campaign proposal.

The 5 December 2026 read-only recheck found VANILLAJS still released at
[v3.5.0](https://github.com/QSOLKCB/VANILLAJS/releases/tag/v3.5.0), commit
`9d95d74b355ec17add32db0b55f0f71130f9c004`, and FPSJS at
[v1.0.0](https://github.com/QSOLKCB/FPSJS/releases/tag/v1.0.0), commit
`f0cc54bb5b9df01b3a65ea1c90f3cbedb43050e12c1107b0c112890bff8862e7`.
Remote main identities, exact local trees, inspected-file hashes and source
locations are in [the dependency receipt](evidence/SEC-VISUAL-001-DEPENDENCIES.json).
Existing licenses, API inspection and dependency closure remain recorded in
[the upstream audit](PLAYABILITY-UPSTREAM.md) and donor manifest.

The local VANILLAJS worktree has advanced since the initial audit to clean
`75c5ffce268632195692489bbb218eb71b8dd4dc`, tree
`50dbf6682d29d23229861afb96987c312b4e0464`. Its Third Dimension recovery record
reports completed CI-INVARIANT-002 qualification and BUN-002 as the next work.
That progress does not supply the requested graphical integration. Donor files
and refs were not changed by Seclusion work.

The consuming PR requires these precise upstream contracts:

- INTEROP-001: optional Three.js presentation interoperability with lifecycle,
  context recovery and native-renderer fallback.
- ASSET-001: bounded offline GLB/glTF admission and original asset provenance.
- ANIM-001: caller-time skeletal/keyframe sampling independent of simulation.
- MATERIAL-002: qualified enhanced materials, lights and feature profiles.
- A compatible released FPSJS presentation API consuming those contracts.

Released navigation, static geometry and scene sampling are useful but do not
establish these capabilities. PROC-001/002/003 were also unavailable; Genesis's
finite application-specific generator and consolidation boundary are documented
separately. No speculative imports or competing Three.js gameplay engine have
been added. The native renderer remains the presentation path for the first
three review candidates, with a single authoritative simulation.

After the upstream releases exist, inspect exact commits, licenses, dependency
closure and execution evidence before opening the fourth implementation PR.
Then qualify backend/replay parity, pose synchronization, original assets,
offline loading, context recovery, resource lifecycle and large-world rendering.
Owner hardware performance and qualitative gameplay acceptance remain separate
requirements. The owner retains merge, tag, release and final gameplay authority.
