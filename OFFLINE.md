# SECLUSION — Offline play

Extract the complete ZIP into a new directory. From that directory:

```sh
uv run --no-project python -m http.server 8000 --bind 127.0.0.1
```

Or use an installed Python 3: `python3 -m http.server 8000 --bind 127.0.0.1`.
Open http://127.0.0.1:8000/ in a WebGL-capable browser. No installation, Node runtime, CDN or internet access is needed to serve and play the extracted files. Do not use file:// (ES module restrictions). Keep the server loopback-only. Browser audio and pointer lock require explicit gestures; gamepad support depends on standard Gamepad API mappings. Enable touch controls in Universal Control. See docs/SEC-010.md for the full controls and campaign guide.

Campaign v3 saves, v2 historical saves and profile settings use browser-local storage scoped to the origin (including port). Explicitly export portable saves before clearing data, changing browser/origin or updating. Old campaigns remain at /music/. Import verifies old rules before migration; incompatible paths reject without deleting originals. Foundry remains isolated. The manifest records package file bytes; hashes are integrity evidence, not authenticity.

Offline package contains original project assets and pinned vendor licenses/notices. No online authentication, analytics or service worker. The hosted Pages site needs an initial network load; the extracted package is the supported offline distribution.
