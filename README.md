<p align="center">
  <img src="assets/seclusion-banner.svg" alt="SECLUSION — Three domains. One world. No escape." width="100%">
</p>

<h1 align="center">SECLUSION</h1>

<p align="center"><strong>A retro-futuristic cyberpunk action adventure powered by FPSJS and VANILLAJS.</strong></p>

<p align="center">
  <a href="https://github.com/QSOLKCB/FPSJS">FPSJS</a> ·
  <a href="https://github.com/QSOLKCB/VANILLAJS">VANILLAJS</a> ·
  <a href="AGENTS.md">Development Charter</a> ·
  <a href="ROADMAP.md">Roadmap</a> ·
  <a href="DONORS.md">Donors</a> ·
  <a href="LICENSE">Apache-2.0</a>
</p>

## Open Streets · Afterglow

![Cab 09 at sunset with neon shopfronts and the elevated train](docs/images/afterglow.jpg)

**Esc → Controls, sound & backups** opens the driver setup. Try Balanced steering, change controller layout, or switch to lighter Retro graphics. Enable sound and press **N** to change chiptunes. Six visiting riders join the district regulars. Traffic now yields during patrol alerts and blocks fire from both directions. After five deliveries, the garage offers the **Comet** twin missile launcher for 950 CR.


**Start shift** puts you behind the wheel of Cab 09. Drive straight through the gold ring to pick up Vera Lux, then through the teal ring at Radio Arcade. That first trip pays enough to upgrade the cab. Press **B** to pick your next passenger or go off duty and explore.

![Vera Lux aboard Cab 09 on the way to Radio Arcade, passing a wreck on Neon Mile](docs/images/night-ride.webp)

Only passenger deliveries earn credits. Take a local fare without a scratch, race an express deadline or keep quiet for a bigger tip. Firing alerts patrols for four seconds. Open the **G** garage between rides for new weapons, brakes, armour, overdrive or repairs. Save up to buy the cab and keep more of each fare. **X** cycles owned weapons.

**WASD** or arrows drive, **Space** brakes and **F** or left click fires at red cars ahead. **C** changes between hood and chase views. **M** opens the city map. **Esc** opens the pause menu to save or start another layout. Select the speaker for music and effects.

Select **Cockpit view** or press **V** to drive from inside Cab 09. Move the mouse or hold **Q / E** to aim across the windscreen, click or press **F** to fire, and press **R** to return to aim assist. [See the dashboard and save compatibility](docs/OPEN-STREETS.md#combat-cockpit).

The 4,096 × 4,096 m city has 16 districts, 32 stops and about 143 km of roads. Cash and upgrades survive towing and saved games for the current 30-minute shift. Starting a fresh shift resets them. The story has separate saves. [Fares, garage and controls](docs/OPEN-STREETS.md) · [See the map](docs/images/open-streets-map.webp)

## Story campaign · Hostile City

Choose **Story campaign & tools** below the driving menu to reach the existing game, saves and editors.

**New Game** starts with a loaded **12 / 48 pulse carbine**, an armed car and an aircraft in Stillwater’s four connected districts. Approach the gold Garage 09 terminal and press **E** to choose a Guild relief operation or Black Circuit disclosure. Fight through a supply facility, clear its road interceptor, fly to the far district, explore a clinic or security facility, and recover an underground routing cipher before returning.

Seven original hostile classes have distinct silhouettes, movement and combat behavior. Four handheld instruments and four mounted profiles offer different damage, speed, range, magazine, heat and reload trade-offs. Enemy supplies, city caches, depot services and defeat recovery share the same recorded resource state. **WASD** moves, mouse aims, **LMB** fires, **RMB** focuses, **R** reloads and **E** interacts. **Space** brakes, **Q/Z** changes altitude, and **M** opens the city map.

[Hostile City player guide and qualification](docs/SEC-COMBAT-001.md) · [Owner playthrough checklist](docs/GAMEPLAY-001.md) · [Foundry world workbench](foundry/genesis.html) · [Recovery](docs/PLAYABILITY-REVOLUTION-RECOVERY.md)

Existing campaigns retain their recorded edition; Load Game offers explicit validated continuation. Historical verification remains available in the vault. Current correctness, packaged browser qualification and owner acceptance are recorded separately. Enhanced graphics are [blocked on qualified engine releases](docs/SEC-VISUAL-001-BLOCKED.md); this candidate uses the native renderer.

<details>
<summary>Previous candidate history and evidence</summary>

## Genesis · v1.8.0 candidate

**New Game** opens a finite 1,024 × 1,024 metre city with four connected districts, accessible rooms, maintenance lifts, motor depots and landing aprons. Your car faces the north gate. Board with **E**, drive with **WASD**, brake with **Space**, and open the city map with **M**. Follow the gold objective marker to recover supplies, reconnect aerial carriers, repair an underground relay and link the district depots.

The loaded starter carbine, independent mounted pulse rigs and physical supplies from Playability remain. Aircraft are available from the start at the original pad. Lit cabinets provide ammunition, medicine and portable repair kits; salvage and depot recovery are recorded in the same campaign ledger. **R** reloads; **E** interacts, exits a stopped car or lands above a clear apron.

[Genesis guide and qualification](docs/SEC-WORLD-001.md) · [Foundry world workbench](foundry/genesis.html) · [Owner playthrough checklist](docs/GAMEPLAY-001.md) · [Recovery](docs/PLAYABILITY-REVOLUTION-RECOVERY.md)

Foundry accepts a seed and bounded generation settings, displays the admitted road/interior routes, allows geometry edits, and exports/imports playable world settings. No JSON editing is required. A fresh campaign uses the new world rules; existing saves retain their original history. Explicit continuation is available in Load Game. Previous Long Night campaigns remain in the vault; generated-world progress is not silently discarded to enter an older chapter format.

Generator qualification accepted 1,000 city seeds and 64 individual districts, with 32 intentional budget rejections recorded separately. The complete four-operation public-command route took 20 min 23 s of simulation. These are automated results, not a human pacing or enjoyment claim. Generated opposition belongs to Hostile City; enhanced graphics remain [blocked on released engine capabilities](docs/PLAYABILITY-UPSTREAM.md). Final packaged traversal and peer replay checks passed; exact-head CI and owner acceptance are tracked in the evidence guide.


> **The Armoury · v1.3.0 candidate.** Four fictional frames, a modification laboratory, isolated seeded practice, replayed service transactions and a v4 campaign vault. [Implementation and acceptance](docs/SEC-204.md).

**v1.3.1 combat-feedback candidate:** distinctive original weapon frames, quick/chorded mouse fire and five optional hostile security patrols in new city campaigns. See [SEC-204](docs/SEC-204.md#v131--combat-feedback-correction).

**Long Night · v1.7.0 candidate.** Continue from either Northern Exchange ending with your courier, credits, weapon and machines. Work the night shift across six story assignments and two optional contracts. [Night dispatch](long-night/) · [Player and creator guide](docs/SEC-208.md) · [Third-generation handoff](docs/THIRD-GENERATION-HANDOFF.md)

**Foundry II · v1.6.0 candidate.** Design districts, configure assets and build a campaign with the visual editor. Local campaigns have their own playtests, saves and verified replays. [Open the editor](foundry/studio.html) · [Creator manual](docs/SEC-207.md)

**v1.5.0 · Machine Garage candidate.** Continue a verified campaign at the Machine Garage panel to buy, refit, test and deploy original road vehicles and aircraft. The workshop shares the campaign's credits, cargo and equipment. [Machines, courses and v7 saves](docs/SEC-206.md)

**v1.4.0 · THE FREE CITY candidate:** eight playable optional contracts, accessible faction/Works interiors, finite commodity trading, services, mission encounters and a separate v6 campaign vault. Start or explicitly continue a verified campaign using the **Free City** controls at the game root. BUN-001 is locally and CI qualified; SEC-205 cumulative candidate gates passed on PR #23. [Player guide, limits and evidence](docs/SEC-205.md).

## Playability correction · v1.7.1 candidate

Choose **New Game** at the root page to begin with Free City, the Armoury and Machine Garage enabled. Your service carbine has **6 loaded / 48 reserve**; the parked car has its own **12 / 48** mounted pulse rig. Use WASD, mouse aim, LMB fire, RMB focus, R reload and E interact. Lit supply cases near Garage 09 contain ammunition, medicine and repairs. The emergency station behind the dispatch terminal supplies a completely depleted courier without credits or combat.

Enemies now occupy solid volumes, and mounted weapons can hit ordinary hostile units. Supplies, spent rounds and defeated opponents survive a verified save/reload. Old saves retain their recorded rules. Use **Load Game → Continue this verified save with current gameplay** to adopt corrections explicitly. Current departures also carry corrected controls, collision and mounted resources into Long Night.

[Player guide and limits](docs/SEC-FIX-001.md) · [Reproduced defects](docs/SEC-FIX-001-REPRODUCTION.md) · [Owner playthrough checklist](docs/GAMEPLAY-001.md) · [Recovery](docs/PLAYABILITY-REVOLUTION-RECOVERY.md)

This correction does not enlarge the city. Genesis and Hostile City remain the next work; enhanced presentation is [blocked on engine prerequisites](docs/PLAYABILITY-UPSTREAM.md). Owner gameplay acceptance is outstanding.


</details>

## The city is your prison.

In the proposed setting of 2096, an automated containment system has sealed a futuristic metropolis from the outside world. Its infrastructure still operates, but corporate remnants, autonomous machines, mercenaries and independent settlements compete for control.

You are an independent courier with a battered vehicle, an underground garage and a malfunctioning communications terminal. Take contracts, explore forbidden facilities, trade salvage, acquire equipment, fly above the containment wall and uncover the cause of the lockdown.

Seclusion is envisioned as an original single-player cyberpunk action adventure with RPG elements, combining three gameplay domains in one persistent world. The setting and narrative remain subject to development and owner approval.

## Three domains. One world.

| Domain | Planned gameplay | Design inspiration |
| --- | --- | --- |
| **STREET** | Urban driving, vehicular combat, courier contracts, garages and vehicle customization | [Quarantine (1994)](https://en.wikipedia.org/wiki/Quarantine_(video_game)) |
| **GROUND** | First-person exploration, combat, hacking, equipment and environmental storytelling | [System Shock (1994)](https://en.wikipedia.org/wiki/System_Shock) |
| **AIR** | Arcade flight, aerial combat, reconnaissance and aircraft-based missions | [Terminal Velocity (1995)](https://en.wikipedia.org/wiki/Terminal_Velocity_(video_game)) |

These are not intended to be separate minigames. Each domain will interact with the same player state, inventory, economy, factions, missions and world clock.

A contract might start at the garage, take the player through a hostile district by road, continue on foot inside a corporate facility and conclude in an aircraft above the city. Progress and consequences should carry across the entire journey.

## Gameplay systems — planned

- **Persistent world:** interconnected districts, traffic, patrols, territorial control and environmental events.
- **Garage and hangar:** buy, repair, customize and deploy vehicles and aircraft.
- **Economy:** credits, salvage, trading, equipment, repairs and black-market contracts.
- **Character progression:** cybernetic upgrades, inventory, reputation and faction relationships.
- **Cyberdeck:** interact with terminals, security systems, locked facilities and infrastructure.
- **Narrative:** original mission chains, intercepted communications, hidden locations and a containment mystery.
- **City Foundry:** bounded local authoring of districts and missions using validated content formats.
- **Local persistence:** versioned saves, import/export, recovery and replay verification.

## The engine

Open Streets uses the offline Three.js r180 presentation modules from FOUNDRY v1.0.0. FPSJS supplies the fixed clock. Driving, collision and audio reuse Seclusion’s VANILLAJS integration. FOUNDRY can also inspect the seven original car models offline. [Pins and notices](DONORS.md#open-streets--threejs-via-foundry)

| Project | Intended responsibility |
| --- | --- |
| [FPSJS](https://github.com/QSOLKCB/FPSJS) | First-person SDK, scene representation, interaction and Foundry capabilities |
| [VANILLAJS](https://github.com/QSOLKCB/VANILLAJS) | Core simulation, physics, rendering, input and audio capabilities |

SEC-001 selects FPSJS v1.0.0 and its documented VANILLAJS v3.5.0 dependency. See [DONORS.md](DONORS.md) and [vendor/LOCK.json](vendor/LOCK.json) for immutable provenance. The target is a static, offline-capable web game using native HTML, CSS, ES modules and browser APIs, without a required backend, account, CDN or runtime package manager.

```text
                      SECLUSION
                 Authoritative world state
                           |
              +------------+------------+
              |            |            |
           GROUND        STREET        AIR
          FPS / RPG      Vehicles     Aircraft
              |            |            |
              +------------+------------+
                           |
           Inventory / Economy / Missions / Factions
            World clock / Persistence / Replays
                           |
                   FPSJS + VANILLAJS
```

This is the proposed full-game architecture; SEC-004 implements bounded ground, street and air domains in one continuous XYZ world with authoritative shared state. Gameplay transitions will be explicit and validated; rendering and audio must not independently mutate authoritative simulation state.

## Donor programme

Seclusion is intended to integrate bounded, verified capabilities from existing QSOL-IMC projects rather than copy entire games. The following inventory preserves the original project brief; every candidate requires a compatibility, provenance, asset-rights and licensing audit before reuse.

| Domain | Candidate donor repositories |
| --- | --- |
| Street | [Circuit-Overdrive](https://github.com/QSOLKCB/Circuit-Overdrive), [Outruin](https://github.com/QSOLKCB/Outruin) |
| Ground | [Bullet-Time](https://github.com/QSOLKCB/Bullet-Time), [Boomer-Shooter](https://github.com/QSOLKCB/Boomer-Shooter), [Strike Pixel](https://github.com/QSOLKCB/Games2/tree/main/strikepixel), [BLOAT-OPS](https://github.com/QSOLKCB/BLOAT-OPS), [QUICKSCOPER](https://github.com/QSOLKCB/QUICKSCOPER), [Ski-Shooter](https://github.com/QSOLKCB/Ski-Shooter), [CorpoWars3d](https://github.com/QSOLKCB/CorpoWars3d), [CorpoWars](https://github.com/QSOLKCB/CorpoWars), [QwakeTF](https://github.com/QSOLKCB/QwakeTF), [AFTER-ZERO](https://github.com/QSOLKCB/AFTER-ZERO), [PULL](https://github.com/QSOLKCB/PULL) |
| Air | [Vehicular-Warfare](https://github.com/QSOLKCB/Vehicular-Warfare), [OFFLINE-GAMES](https://github.com/QSOLKCB/OFFLINE-GAMES) |
| Atmosphere / additional systems | [Spooky](https://github.com/QSOLKCB/Spooky) |

The gameplay donor inventory is recorded in [DONORS.md](DONORS.md); no gameplay donor code has been imported. Record exact source revisions, paths, licenses, modifications, attribution and verification before admitting donor material.

## Visual and musical identity

**The 1996 cyberpunk game that never existed.**

The intended aesthetic combines low-poly geometry, industrial architecture, procedural surfaces, atmospheric fog, functional terminals and restrained cyan/amber interface accents.

Original deterministic 1990s demoscene-inspired music and synthesized sound effects are planned, using compatible VANILLAJS audio capabilities. Ambient, industrial and high-energy combat arrangements should react to gameplay events. Deterministic event sequences and actual device audio output are separate verification domains.

The named commercial games are design inspirations only. Seclusion is not a remake or port and is not intended to reuse their protected art, code, maps, characters, dialogue or music.

## Proposed roadmap

| Candidate | Mission | Deliverable | Status |
| --- | --- | --- | --- |
| v0.1.0 | SEC-001 — FOUNDATION | Donor/engine audit, pinned engines, static shell, authoritative state, small playable test scene, deterministic harness and CI | Merged; post-merge CI passed |
| v0.2.0 | SEC-002 — THE STREETS | Driveable district, garage, vehicle entry/exit and basic contracts | Merged; post-merge CI passed |
| v0.3.0 | SEC-003 — BOOTS ON THE GROUND | First-person exploration, interactions and a bounded combat encounter | Merged |
| v0.4.0 | SEC-004 — ABOVE THE WALL | Flight-capable craft and shared-state aircraft transitions | Merged |
| v0.5.0 | SEC-005 — THE UNDERWORLD | Economy, salvage, factions, repairs and progression | Merged |
| v0.6.0 | SEC-006 — SIGNAL LOST | Narrative, cyberdeck, terminals and mission chain | Merged; post-merge CI passed |
| v0.7.0 | SEC-007 — MACHINE MUSIC | Original deterministic soundtrack, sound effects and audio controls | Merged |
| v0.8.0 | SEC-008 — CITY FOUNDRY | Validated local district and mission authoring | Merged |
| v0.9.0 | SEC-009 — THE CONTAINMENT LAB | Adversarial testing, replay/save migration, performance and endurance | Merged; post-merge CI passed |
| v1.0.0 | SEC-010 — SECLUSION | Complete playable original campaign, universal controls, offline operation and owner acceptance | Candidate; gates pending |

See [ROADMAP.md](ROADMAP.md) for detailed v1.0.0 mission acceptance gates and [ROADMAP-V2.md](ROADMAP-V2.md) for proposed post-release quality, OPT v1.6.0, asset, campaign and creator-tool expansions leading to v2.0.0. Versions and scope are proposed, not release commitments. An integrated vertical slice takes priority over world size or feature count.

## Engineering and verification

- Offline-first, minimal dependencies and inspectable native web standards.
- Seeded simulation, explicit update order and versioned shared state.
- Validated gameplay transitions, saves, scenes and replay inputs.
- Immutable dependency provenance and reproducible evidence.
- Bounded endurance testing and evidence-gated optimization.
- A target of 60 FPS on an owner-defined native baseline; performance remains unmeasured.
- Independent exact-head review, green applicable CI and owner authorization before merge or release.

Read [AGENTS.md](AGENTS.md) before contributing. It defines development constraints, architecture invariants, licensing gates, testing expectations and release authority.

## Development verification — BUN-001

Bun **1.4.5** is the selected JavaScript test and utility runtime. The migration is in implementation; full baseline parity, browser acceptance, CI and independent review are separate gates. The [original inventory](docs/BUN-001-inventory.json) records 81 tests in 15 files. Historical evidence keeps its original runtime attribution.

```sh
bun --version
bun test ./tests
bun run scripts/music_receipt.mjs
bun run scripts/containment_endurance.mjs
uv run --no-project python -m unittest discover -s tests
uv run --no-project python scripts/verify_vendor.py
```

There are no JavaScript package dependencies to install. The music utility writes `.evidence/machine-score.json`; endurance writes `.evidence/containment/` unless `SECLUSION_LAB_OUT` selects a separate evidence directory. Preserve earlier evidence before rerunning. Python Playwright and real Chromium still verify the native browser application; see [SEC-009](docs/SEC-009.md) and the applicable milestone browser commands. Bun's JavaScriptCore results do not establish Chromium/V8 or native GPU performance. The permanent tooling rule is in [AGENTS.md](AGENTS.md#3a-bun-001--permanent-javascript-tooling-contract).

## Build and play

The SEC-010 candidate adds a connected northern city and original campaign conclusion. See [SEC-010](docs/SEC-010.md) and [offline play](OFFLINE.md). The historical [Containment Lab](lab/) and City Foundry remain available. See [SEC-009](docs/SEC-009.md) for exact-head verification, performance and evidence commands. From a checkout, run:

```sh
uv run --no-project python -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000/ and choose **Start shift** for Open Streets (WebGL 2), or **Story campaign & tools** for the earlier game. In the campaign, enable audio and start playing, then adjust music and effects independently, mute or export original tracks to stereo WAV. See [SEC-007](docs/SEC-007.md). Open [City Foundry](foundry/) to author, validate, export and playtest districts and missions; see [SEC-008](docs/SEC-008.md). Foundry replays and content remain separate from the campaign. Historical references: [SEC-001](foundation/), [SEC-002](streets/), [SEC-003](boots/), [SEC-004](air/), [SEC-005](underworld/), [SEC-006](signal/). The [Machine Music reference](music/) retains v2 saves. The root supports seven campaign replay formats and separate v3 saves, with projection-gated migration. Four connected districts in a bounded city; no multiplayer or cloud services. Larger city/content/tools remain post-release work subject to owner acceptance.

## License

Seclusion is licensed under the [Apache License 2.0](LICENSE). Imported dependencies and assets must retain applicable licenses, notices and attribution; inclusion in the donor programme is not a grant of additional rights.

---

<p align="center"><strong>SECLUSION</strong><br>Three domains. One world. No escape.<br><sub>QSOL-IMC · Original game project</sub></p>
