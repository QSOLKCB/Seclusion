<p align="center">
  <img src="assets/seclusion-banner.svg" alt="Seclusion — Open Streets · Afterglow" width="100%">
</p>

<h1 align="center">SECLUSION v2.0.1</h1>

<p align="center"><strong>Open Streets · Afterglow</strong><br><em>The 1996 cyberpunk game that never existed.</em></p>

<p align="center">
  <a href="https://qsolkcb.github.io/Seclusion/"><strong>Play in your browser</strong></a> ·
  <a href="https://qsolkcb.github.io/Seclusion/shift/?view=cockpit">Start in the cockpit</a> ·
  <a href="docs/OPEN-STREETS.md">Driver’s guide</a> ·
  <a href="OFFLINE.md">Offline play</a> ·
  <a href="ROADMAP.md">Roadmap</a>
</p>

It’s 2096 in Stillwater. You rent Cab 09. You’ve got **30 minutes** to turn passenger fares into upgrades, keep the cab running and earn enough to buy it outright. Take the beltway, cut through the back streets or go off duty and explore 16 connected districts, 32 stops and roughly 143 km of roads.

![Yellow Cab 09 approaches Garage 09 under the elevated railway at sunset](docs/images/afterglow.jpg)

## Your first fare

1. Choose **Start shift** and hold **W**. The gold ring 65 metres ahead is Vera Lux’s pickup.
2. Keep driving straight to the teal ring at Radio Arcade. The trip pays **220 CR**, plus **50 CR** if you keep the cab undamaged.
3. Press **G** between rides. You can already afford street brakes, rapid-fire Arc or armour. Save **1,500 CR** to buy the cab for free towing and an extra 50 CR per delivery.
4. Press **B** to pick your next passenger or go off duty. **M** pauses the shift and opens the city map.

Only deliveries pay. Each one restores up to 25 hull and brings three fresh offers from a cast of 22 riders. Miss a tip and you still earn the quoted fare.

| Fare | Tip | How to earn it |
| --- | ---: | --- |
| Local | 50 CR | Keep the cab undamaged |
| Express | 80 CR | Arrive before the deadline |
| Quiet | 100 CR | Finish the ride without firing |

Civilian traffic pulls towards the shoulder during alerts and blocks fire in both directions. A blocked shot preserves your Quiet tip. After five paid fares, the garage offers **Comet** for 950 CR. [See all garage upgrades](docs/OPEN-STREETS.md#garage) · [View the city map](docs/images/open-streets-map.webp)

## Behind the wheel

![Cab 09 dashboard and independent sights in cockpit view](docs/images/combat-cockpit.webp)

| Action | Keyboard and mouse |
| --- | --- |
| Drive and brake | **WASD** or arrows, **Space** to brake |
| Switch views | **C** for chase or hood, **V** to enter or leave the cockpit |
| Aim and fire | Mouse or **Q / E** to aim, **F** or left click to fire, **R** to restore assist |
| Dispatch, garage and map | **B**, **G**, **M** |
| Switch equipment | **X** to cycle, **1–4** to select |
| Change track | Enable the speaker, then press **N** |
| Pause, save or change settings | **Esc** |

Open **Esc → Controls, sound & backups** to set up your drive.

- **Steering** starts on Balanced. Try Steady for gentler high-speed turns or Original for the earlier response.
- **Controllers** support Triggers, Arcade and Southpaw layouts with adjustable stick dead zones. On touchscreens, use the pedals and drag across the windscreen to aim.
- **Graphics** offer Afterglow for neon reflections, lit shopfronts and elevated trains, or Retro for a lighter presentation. Both require WebGL 2.
- **Radio** rotates through *Neon Arteries*, *Midnight Relay*, *Glass Harbour* and *Double Shift*. Music and effects have separate volume controls.

[Controller layouts](docs/OPEN-STREETS.md#driver-setup) · [Cockpit controls](docs/OPEN-STREETS.md#combat-cockpit) · [Try a five-fare recording](docs/OPEN-STREETS.md#traffic-and-comet)

## Keep your shift

**Save before leaving, starting fresh or choosing New layout.** A tow keeps your gear but ends the current fare unpaid. A fresh shift resets cash, upgrades and cab ownership. Choose **Load shift** to resume a saved drive.

New shifts use Afterglow **v4** recordings. Classic **v1–v2** and Night Fares **v3** recordings retain their original rules. All four share one local save and a backup. Export a portable recording under **Controls, sound & backups** before changing browsers, ports or builds. Older builds cannot read v4.

[Recording compatibility](docs/OPEN-STREETS.md#recording-compatibility) · [Classic](https://qsolkcb.github.io/Seclusion/shift/?classic) · [Night Fares](https://qsolkcb.github.io/Seclusion/shift/?night)

## Play offline

From a checkout or the extracted game folder, start a local server with an installed Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Alternatively, use `uv run --no-project python -m http.server 8000 --bind 127.0.0.1`. Open [127.0.0.1:8000](http://127.0.0.1:8000/). Use HTTP so the browser can load ES modules. The game serves its code, art and audio locally. No account, CDN or package installation is required to play.

## Story campaign and creator tools

**Open Streets stays on the road.** Choose **Story campaign & tools** on the title screen for Hostile City, the separate four-district courier campaign. Start at Garage 09 and choose a Guild or Black Circuit operation. The campaign has its own on-foot, driving and flight controls, equipment, missions and save vault. Arcade earnings stay with Cab 09.

| Explore | Guide |
| --- | --- |
| [Hostile City](https://qsolkcb.github.io/Seclusion/#campaign) | [Campaign controls and progression](docs/SEC-COMBAT-001.md) |
| [Genesis workbench](https://qsolkcb.github.io/Seclusion/foundry/genesis.html) | [Generate and edit a district](docs/SEC-WORLD-001.md) |
| [Foundry II](https://qsolkcb.github.io/Seclusion/foundry/studio.html) | [Build and playtest a campaign](docs/SEC-207.md) |
| [Night Dispatch](https://qsolkcb.github.io/Seclusion/long-night/) | [Continue into Long Night](docs/SEC-208.md) |

## About this patch

This maintenance patch brings the Cab 09 banner, browser titles, package version and player guides into line with [v2.0.0 · Afterglow](https://github.com/QSOLKCB/Seclusion/releases/tag/v2.0.0). Driving physics, fares, maps, save formats and replay rules are unchanged.

## Development and verification

Seclusion runs as a static HTML, CSS and JavaScript game. Open Streets uses Three.js r180 for rendering, [FPSJS](https://github.com/QSOLKCB/FPSJS) for its fixed clock and [VANILLAJS](https://github.com/QSOLKCB/VANILLAJS) for collision and audio. The street renderer is separate from the story campaign. See [integration details](docs/OPEN-STREETS.md#scope-and-integration) and the [FOUNDRY vehicle checks](docs/evidence/open-streets/afterglow-vehicles.json).

Use **Bun 1.4.5** for tests and evidence utilities. Python handles verification and packaging. From the repository root, run the following commands.

```sh
bun --version
bun test ./tests
uv run --no-project python -m unittest discover -s tests
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python scripts/package_offline.py --out .evidence/seclusion.zip
```

For the score and endurance checks, run `bun run scripts/music_receipt.mjs` and `bun run scripts/containment_endurance.mjs`. See [packaged Chromium checks](docs/OPEN-STREETS.md#reproduction), [Bun qualification](docs/BUN-001.md) and the [development charter](AGENTS.md). Software-rendered browser checks and physical controller tests cover different conditions.

<details>
<summary>Project history and original design references</summary>

The [original project brief and candidate history](https://github.com/QSOLKCB/Seclusion/blob/3d7f6b702f130183451d6b40b185bff86635902a/README.md) trace the campaign’s development. The [roadmap](ROADMAP.md) records the release sequence and links to the original mission contracts.

- [Playability](docs/SEC-FIX-001.md) · [The Free City](docs/SEC-205.md) · [The Armoury](docs/SEC-204.md) · [Machine Garage](docs/SEC-206.md)
- [Machine Music](docs/SEC-007.md) · [City Foundry](docs/SEC-008.md) · [Containment Lab](docs/SEC-009.md) · [Original campaign](docs/SEC-010.md)
- [Gameplay checklist](docs/GAMEPLAY-001.md) · [Campaign recovery](docs/PLAYABILITY-REVOLUTION-RECOVERY.md) · [Third-generation handoff](docs/THIRD-GENERATION-HANDOFF.md)

## Donor programme

Seclusion is intended to integrate bounded, verified capabilities from existing QSOL-IMC projects rather than copy entire games. The following inventory preserves the original project brief; every candidate requires a compatibility, provenance, asset-rights and licensing audit before reuse.

| Domain | Candidate donor repositories |
| --- | --- |
| Street | [Circuit-Overdrive](https://github.com/QSOLKCB/Circuit-Overdrive), [Outruin](https://github.com/QSOLKCB/Outruin) |
| Ground | [Bullet-Time](https://github.com/QSOLKCB/Bullet-Time), [Boomer-Shooter](https://github.com/QSOLKCB/Boomer-Shooter), [Strike Pixel](https://github.com/QSOLKCB/Games2/tree/main/strikepixel), [BLOAT-OPS](https://github.com/QSOLKCB/BLOAT-OPS), [QUICKSCOPER](https://github.com/QSOLKCB/QUICKSCOPER), [Ski-Shooter](https://github.com/QSOLKCB/Ski-Shooter), [CorpoWars3d](https://github.com/QSOLKCB/CorpoWars3d), [CorpoWars](https://github.com/QSOLKCB/CorpoWars), [QwakeTF](https://github.com/QSOLKCB/QwakeTF), [AFTER-ZERO](https://github.com/QSOLKCB/AFTER-ZERO), [PULL](https://github.com/QSOLKCB/PULL) |
| Air | [Vehicular-Warfare](https://github.com/QSOLKCB/Vehicular-Warfare), [OFFLINE-GAMES](https://github.com/QSOLKCB/OFFLINE-GAMES) |
| Atmosphere / additional systems | [Spooky](https://github.com/QSOLKCB/Spooky) |

The [donor register](DONORS.md) records the source revisions, licences and checks for imported material.

</details>

## Licence

Seclusion is an original QSOL-IMC game released under [Apache 2.0](LICENSE). See [NOTICE](NOTICE) and the [dependency register](DONORS.md) for third-party attribution.
