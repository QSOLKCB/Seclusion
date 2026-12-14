# SECLUSION — Offline play

Extract the complete ZIP into a new directory. From that directory:

```sh
uv run --no-project python -m http.server 8000 --bind 127.0.0.1
```

Or use an installed Python 3: `python3 -m http.server 8000 --bind 127.0.0.1`.
Open http://127.0.0.1:8000/ in a WebGL-capable browser. No installation, Node runtime, CDN or internet access is needed to serve and play the extracted files. Do not use file:// (ES module restrictions). Keep the server loopback-only. Browser audio and pointer lock require explicit gestures; gamepad support depends on standard Gamepad API mappings. Enable touch controls in Universal Control. See docs/SEC-010.md for the full controls and campaign guide.

**Open Streets · Afterglow** starts at the root with **Start shift** or directly at `/shift/`. It uses WebGL 2 and local Three.js modules. Tap the speaker to enable sound. Touch controls appear on coarse pointers. **B** opens fares and **G** opens the garage. **Esc** or the pause button opens explicit save and load actions. Export a shift under **Controls, sound & backups**. Classic (v1–v2), Night Fares (v3) and Afterglow (v4) share the `seclusion.shift.v1` slot and its backup. Older builds cannot read newer formats. Export before switching builds. **Story campaign & tools** opens the original game. [Controls and recovery](docs/OPEN-STREETS.md)

Campaign saves, historical recordings and profile settings use browser-local storage scoped to the origin (including port). Explicitly export portable saves before clearing data, changing browser/origin or updating. Old campaigns remain at /music/. Import verifies old rules before migration; incompatible paths reject without deleting originals. Foundry remains isolated. The manifest records package file bytes; hashes are integrity evidence, not authenticity.

Offline package contains original project assets and pinned vendor licenses/notices. No online authentication, analytics or service worker. The hosted Pages site needs an initial network load; the extracted package is the supported offline distribution.

## Hosted GitHub Pages deployment

The [Pages workflow](https://github.com/QSOLKCB/Seclusion/blob/main/.github/workflows/pages.yml) builds the same verified static package into an isolated directory, runs the packaged browser campaign smoke at the /Seclusion/ project-relative path, and uploads only that directory as the Pages artifact. Pull requests validate without publishing. Pushes to main and manual runs on main deploy only after the package/browser checks pass. The existing Seclusion verification workflow remains unchanged.

Repository maintainer: open Settings → Pages → Build and deployment → Source, select **GitHub Actions**. Configure the github-pages environment to allow deployments from main only. After merging the workflow, use Actions → Deploy Seclusion to GitHub Pages → Run workflow (main) if an initial deployment is needed. The intended site is https://qsolkcb.github.io/Seclusion/. This hosted deployment does not replace the offline ZIP; network access is needed for a first visit. Hosted origin and loopback saves remain separate; export/import portable saves to transfer them.

## Campaign compatibility and creator tools

The second-generation city loads its 512² material atlas, modular equipment, inspection view and gallery entirely from local JavaScript. The static package includes the Armoury at the campaign root and the city observatory at lab/city.html. Serve the extracted directory via local HTTP. Menu presets and the v4 campaign slot are local to that browser origin. Export loadouts, saves and replays to transfer them between machines.

New patrol campaigns use separate v5 save slots; v3/v4 historical replays remain verifiable. In the campaign vault, load an older running Armoury campaign and choose Enable patrols to explicitly continue from its verified checkpoint without altering the original stored save.

Free City adds locally served interiors, contracts, markets and mission actors without a network dependency. Its separate v6 vault preserves v3/v4/v5 slots. Use **Continue verified campaign in Free City** for an explicit upgrade; export a portable save first. At the 36,000-tick segment boundary, save and explicitly continue within the eight-segment/8 MiB history cap. The original ending remains resolved. See [SEC-205](docs/SEC-205.md) for compatibility and limits.

Machine Garage uses the same local server and project-relative root. Its v7 save, backup and damaged archive use separate local storage keys. The workshop and six practice courses work from the extracted static package. [Machine Garage guide](docs/SEC-206.md)

Open `foundry/studio.html` on the local server to edit, validate, export and play custom campaigns. Browser storage is origin-specific. Export your campaign and progress before changing servers or clearing site storage.


Night Dispatch and both official content files live under `long-night/`. Serve the extracted package as a local directory or beneath a Pages project path. Enter from the main campaign, continue a saved v8 journey, or import a city recording. The city-to-dispatch handoff uses same-origin IndexedDB and keeps the previous city vault. If the browser denies temporary storage, export the city recording and import it on Night Dispatch. Browser storage can run out before a portable recording reaches its 32 MiB limit. [Long Night](docs/SEC-208.md)
