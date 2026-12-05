# SEC-WORLD-001 · finite city generation

GENESIS constructs a finite 1,024 × 1,024 metre city from four 512 metre
districts, or one 512 metre district. Its graph is built before structures.
Seeded district themes, street offsets, building dimensions and infill produce
different layouts; the default city contains Ferrite Works, Lantern Terraces,
Copper Exchange and Signal Gardens. The origin city core remains reserved for
the host integration. This module alone does not establish playable integration
or owner acceptance.

`src/genesis/generator.js` is a bounded Seclusion content constructor, not a new
general engine. The upstream procedural APIs remain unavailable as recorded in
[PLAYABILITY-UPSTREAM.md](PLAYABILITY-UPSTREAM.md). No donor was modified.
Native ES modules, original geometry and the pinned FPSJS/VANILLAJS collision
closure are used without new runtime assets or dependencies.

## Content contract

`generateCity(settings)` returns deeply frozen ordinary data. The explicit
generator identity is `seclusion.genesis.generator.v1`; world format is
`seclusion.genesis.world.v1`. `admitCitySpec` supplies canonical defaults and
rejects unknown fields, executable property descriptors, invalid bounds and
budgets. The full canonical specification is included in `contentId`. It is a
deterministic structural identity, not an authenticity signature.

Settings admit a uint32 seed, city size/district count, road/interior/resource
density 1–3, encounter density 0–3, one of four themes or a mixed city, and a
256–1,600 box budget. The default budget is 1,280 to reserve capacity for retained
core geometry. At most 32 manual box edits are admitted, each containing exactly
`id`, `center`, `size` and `color`. Edits refer to existing generated IDs, are
sorted canonically, use finite bounded vectors and receive unique material
identities. Unknown IDs, duplicate edits and executable vectors are rejected.
Full physical admission runs after edits; blocked roads, rooms, supplies or
landing routes cannot be exported as an admitted generated world.

World records expose `districts`, `roads`, `network`, `boxes`, `sites`,
`interiors`, `lifts`, `encounters`, `structures` and `anchors`. Boxes contain
consistent `min`, `max`, `center`, `size`, `color`, `material`, `district`,
`layer` and `solid` fields. Purely visual entry lights and basement floors have
`solid:false`. Site records give a stable ID, readable name, kind, district,
position, elevation, layer and required clearance. Sources of supplies are
positions; resource ownership and collection remain the host simulation's job.

Interiors use a connected hallway/room graph with three rear rooms, 3.4 metre
doorways, original props and explicit foot routes from public roads. This small
reusable room-graph construction was chosen over recursive BSP: all required
doors, objectives and supply offsets have straightforward swept physical
witnesses. Closed windowless utility volumes advertise no entrance. Important
locations and the retained core remain deliberately authored.

Each district has parking, a garage, a landing apron, trading, a remote dispatch
facility and a maintenance lift. The basement has actual floor, ceiling and wall
geometry at elevation −4.8 metres, a partitioned objective space and a clear
return pose. Host gameplay must implement the explicit lift transition; no
floor traversal or playable basement is claimed by this content module.

## Physical admission and working sets

`admitGeneratedWorld` checks budgets, unique identities, consistent visual and
physical bounds, the preserved core exclusion, road surfaces and the connected
road graph. Every road edge has a radius-two vehicle sweep. Pedestrian paths
use a 0.3 metre radius and 1.8 metre height. Parked/air movement uses the existing
1.45 × 0.55 × 1.45 half extents. Interior routes, room doors, supply offsets,
garage approaches, lift return poses, encounter spawns, landing climbs and
district flight routes are checked against real generated boxes.

`createWorldQueries(world, extraBoxes)` uses fixed 64 metre conservative bins
and stable candidate order. It delegates collision to the pinned `sweepAABB`
and rejects initial overlaps. Rendering selection never changes this index.
`query` selects boxes, `clear` admits a bounded swept body, `clearGround` admits
radii 0–2 at elevation 0 or −4.8, and `clearAir` admits aircraft centres at
altitude 1.2–64. The host supplies retained core boxes and separately qualifies
the connection from `[0,60]` to `[0,80]` and the merged world.

The optional `scene-adapter.js` compiles each district separately through the
pinned FPSJS SDK at 64 × 64 cells of eight metres. This qualifies the existing
scene limits without presenting a single 64-cell scene as a whole city. Its
coarse floor grid is a presentation/compatibility aid; physical movement uses
the finer witnesses and authoritative sweeps. No dormant simulation policy or
infinite streaming is introduced.

## Qualification

`bun test tests/genesis-generator.test.js` checks deterministic layouts,
canonical edits, hostile input descriptors, blocked roads/doors/pads, basement
return paths, retained core exclusion, indexed-versus-linear pinned sweeps and
24 representative worlds compiled per district through the pinned SDK.

`bun scripts/genesis_generation_receipt.mjs --out NEW_DIRECTORY` executes 1,000
city seeds plus 64 single-district seeds, regenerates each byte-for-byte, samples
67 worlds through the pinned scene compiler, and separately records 32 deliberate
budget rejections. The receipt binds exact source-file bytes, producer checkout,
environment, accepted/rejected inventories, observed generation/query costs and
Bun memory observations. It does not measure browser frame time, GPU use,
navigation under live actors, save/replay integration or human travel duration.

The first development sweep accepted all 1,064 seeds with no unexpected
rejections. Its source/file digest helper encoded byte buffers as JSON; that
attempt is retained under `.evidence/sec-world-001/generation-attempt-1` and is
not used as qualified hash evidence.

The corrected committed-generator run passed: **1,000 city seeds and 64
single-district seeds accepted, 32 intentional budget rejections, zero unexpected
rejections**. All 1,064 full-world serializations reproduced exactly and all
1,064 geometry fingerprints were distinct. Generation including admission took
7.26 ms median, 12.17 ms p95 and 16.97 ms maximum in Bun 1.4.5 on this Linux x64
environment. Sampled query-plus-sweep pairs took 0.00320 ms median and 0.00594 ms
p95. Worlds contained 76–692 boxes, 7–100 rooms and 17–280 sites. Raw world
JSON occupied 36,020–346,798 bytes. These are generation observations, not save
sizes or browser performance claims. The sequential receipt process ended at
116.4 MB RSS; retained receipts and serialization are included in that process.

The exact receipt is
[SEC-WORLD-001-GENERATION.json](evidence/SEC-WORLD-001-GENERATION.json), SHA-256
`22c0a9a8b90a21c7cc2c59858102e081b1f3d5b06857d923d638e5c89bead593`.
It binds generator commit `d9727a8f9efe7ac868a661a9aeb6fd84e1ddb6c9`, tree
`338212ff50ff9acba591460227dcfb9319971af0` and exact source bytes. Other agents'
concurrent integration edits are explicitly listed as dirty and were not part
of this generator-only execution. The
[accepted seed inventory](evidence/SEC-WORLD-001-ACCEPTED.csv) is a compact
projection of the full local inventory; the
[rejected inventory](evidence/SEC-WORLD-001-REJECTED.json) is copied verbatim.
Full local receipts remain in `.evidence/sec-world-001/generation-attempt-2`.

A separate independent source probe of 64 merged worlds (seeds 0–63, varying
road/interior density) checked 5,660 road edges, 17,760 room-route edges and 256
landing climbs against both generated and retained core boxes. All passed,
including the constructor's opened gateway check. This targeted observation
does not replace the subsequent packaged gameplay route and owner playthrough.
