# Research: what a Forza-Horizon-scale browser racer actually requires

Deep teardown of the three reference games, measured (not vibes), plus the
architecture and roadmap for reaching Horizon scale in a browser.
Everything below is either quoted from the source repositories linked at
the bottom, measured from the downloaded assets, or flagged as inference.

## Executive verdict

A Horizon-scale browser game is possible, but not by scaling up a toy.
The two open-source games prove the two halves separately:

- **Fuji Drift proves the rendering ceiling.** One hand-built 3.56 km
  circuit, photoreal-leaning, at ~59 fps on an M1 — bought almost
  entirely with **precomputation**: baked sunlight, baked ambient
  occlusion, a region-cached reflection probe, terrain occlusion
  culling, and adaptive resolution. It deliberately keeps ~1.1 GB of
  retained data in the tab.
- **LibreCorsa proves the content pipeline.** 24 circuits (40 layouts),
  15 cars, career, AI races, online — delivered as compressed glTF
  (18–55 MB per circuit) from object storage, decoded in Web Workers,
  with 500 Hz physics also in a worker and a quality ladder that sheds
  draw calls before it sheds pixels.

Horizon needs both: Fuji-grade frames *and* LibreCorsa-grade streaming,
plus the parts neither has — a road network you can leave, traffic,
events, seasons, progression, and multiplayer at population scale.
The honest target for a browser build is not "FH5 at 100 GB", it is
"FH5's loop and feel at 300 MB streamed progressively". The native
game itself only reaches browsers today by streaming pixels from a
datacenter (Xbox Cloud / GeForce Now); a native WebGL/WebGPU build is
a different, cheaper delivery model with a lower ceiling.

## 1. Fuji Drift — how photoreal-in-a-tab is actually done

Source: `diffusionstudio/fuji-drift`, MIT, TypeScript + Three.js 0.187,
~29k lines in `src/` across ~120 modules (world-building modules for
the village, farms, shrine, lake, river, meadow, guardrails…).

### World construction

- The route is a Catmull-Rom spline through knots measured in a
  1448×1086 painting's coordinates (`meters = 1250/1448`), closed,
  clockwise, **3.56 km**, with surveyed heights (lake level Y=0,
  climb to ~knot height 132 units ≈ 114 m).
- Terrain is generated heightfield grids (`land.ts`): detailed tiles
  near the road, a coarse "skirt" beyond, a dedicated lake mesh with
  depth-graded colour, and a river mesh following its own channel
  bumps. Distant ranges are a simplified elevation mesh (`mountains.ts`),
  each ridge at its own depth with parallax.
- The road is a ribbon of cross-sections concentrated at the ruts
  (12 lateral sections), with crown, worn wheel lines baked into
  four 1254×1254 relief layers, and gravel stones scattered onto the
  actual road triangles (32 bytes of instance data per stone).
- Scenery placement is table-driven: tree sockets per 32-unit cell,
  grass clipped against terrain/path/building masks (15.31 MB of
  CPU tables), buildings as instanced batches per house type with
  shared window/reflection materials.
- The hero car (`assets/r34/r34.glb`, measured here): **11.4 MB,
  302,330 triangles, 7 meshes, 28 materials, 2 embedded images**,
  with separate steer/spin nodes per wheel. The driver is another
  251 KB / 6,172 tris. The repo ships ~218 model/RGBA texture assets
  (WebP albedo + surface/normal maps) for the world.

### The precompute budget (the important part)

`PRECOMPUTATION.md` sets a 1.5 GB soft limit and gates CI at
**1.1 GB retained including a 64 MB reserve**:

| Retained data | MB |
| --- | ---: |
| JS heap + backing storage (geometry, route, visibility tables, recordings) | 338 |
| GPU geometry (one copy per unique buffer) | 160 |
| Generated mipmaps | 290 |
| Landscape depth (two 16-bit sun-depth textures) | 101 |
| Generated data textures / material arrays | 87 |
| Road sunlight (28 R8 tile layers) | 26 |
| Ground AO mask 3840×2400 R8 + mips | 9 |
| Reflection instance buffers | 6 |
| Reserve | 64 |

What that buys, measured on an M1 at 1280×720:

- Terrain occlusion culling (skip a batch if a ridge covers its whole
  bounding box from the camera cell): draw calls **543 → 498**,
  triangles 2.38M → 2.30M per frame, mean frame 23.38 → 22.63 ms.
- Reflection face-list caching by 64-unit region: reflection
  triangles **207,510 → 73,651 (−64.5%)**, draws 70 → 58.
- Detailed-tree distance selection: −9.7% tree triangles.
- Ambient-occlusion bake at startup: ~263 ms one-off.
- Replay caches: all four built-in driver laps (inputs at 120 Hz,
  full state every 8th tick, seek = ≤7 steps) cost ~10 MB total,
  down from 62 MB.
- Full-lap 1080p with adaptive resolution averaged **58.7 fps**;
  time at full/85% scale rose from 45.2 s to 55.5 s of the 131.6 s
  lap after their optimisation pass.

Rendering rules that make this survivable in a tab:

- Drawing buffer capped at 2.304M pixels, DPR ≤ 1.65.
- `renderScale()` steps 100% → 85% → 70% → 60% (floors 900k/640k
  pixels) when sustained FPS < 56, and steps back up only after
  6–20 s of headroom. MSAA is dropped at reduced scales in favour
  of the camera pass's own smoothing.
- Shadows are **static**: the sun never moves during play, so its
  depth maps are baked once. Only the car gets a live moving shadow.
- The car/road reflection probe is a 256² cube map; faces refresh
  in turn when the car travels >6 units, reusing per-region face
  lists. Water (harbour mirror) has its own cheaper list.
- HDR camera pass with temporal filtering that tracks the car
  separately from scenery, depth-based motion blur, lens diffusion
  at quarter resolution, colour grading.

### Driving (already reconstructed in `physics.mjs`)

120 Hz fixed step sampled under each tyre from the same relief the
mesh uses; single-track bicycle model with load transfer; surface
friction Asphalt 1.87 / Concrete 1.73 / Gravel 1.55 (with moisture
modifiers); six-speed powertrain with boost spool and shift-time
torque cuts; nitro 2 s / 5 s; wrong-way recovery at 3 s; scoring
and deterministic input-replay lap verification server-side.

**Lesson for Horizon scale:** baked-everything works for *one*
circuit you fully control. It does not stream. A Horizon build
needs Fuji's culling/adaptive/probe discipline but with dynamic
cascaded shadows and per-chunk assets instead of a 1.1 GB bake.

## 2. LibreCorsa — how content at scale is delivered

Source: `librecorsa/librecorsa`, AGPL-3.0 (concepts only were reused
here — no code). Next.js 16 static export + Three.js 0.187 + an
optional Cloudflare Worker (R2 for assets, D1 for boards, Durable
Objects for rooms/races). `src/lib/sim/` alone is ~254 files;
`src/lib/render/` ~435.

### Delivery pipeline

- **Cars and circuits are not in git.** Everything is hosted
  (R2 behind librecorsa.org); the repo holds physics data and the
  converters. Circuit downloads: **18–55 MB** each (Las Vegas Strip
  34 MB sealed / 89 MB raw). Browser cache capped at 1 GB or half
  the site quota, pruned after 45 days. Desktop app cache 500 MB–4 GB.
- Assets are **glTF + meshopt + KTX2/Basis**. The meshopt decoder
  runs on 2–4 worker threads (half the cores, probed with a 5 s
  fallback to main-thread decode): main-thread decode cost drops
  from **18–82 ms to 3–14 ms** per model. KTX2 textures stay
  GPU-compressed (transcoded BC/ETC/ASTC), which is what makes
  2K/4K texture sets survivable; mobile caps are explicit
  (96 MB per car body, KTX2 everywhere).
- Circuits ship physics colliders as hidden `Track_Collider_*`
  meshes inside the same GLB, plus a `track_data.json` (samples
  every few metres, racing lines, DRS zones, cameras, grid, pit
  lane). Visual road and physics surface are the same geometry —
  no floating/hover mismatch.

### Simulation architecture

- **Physics in a Web Worker by default**: 500 Hz fixed steps
  (2 ms, four 2 kHz sub-steps), worker tick 4 ms catching up to
  wall-clock, main thread extrapolates state ≤50 ms. Wheel FFB
  forces the sim onto the main thread (torque must emit in-frame) —
  a real architectural fork they maintain explicitly.
- 6-DOF rigid body, double-wishbone hardpoint suspension, five
  ground samples per wheel over the contact patch, Pacejka-style
  thermal tyre (three-strip patch, 9 thermal nodes, load-sensitive
  grip, relaxation-length carcass). Validated against MoTeC-style
  reference data with published error bars, including honest
  misses (LC26 corners 14% below its table at 86 km/h).
- Frame-rate independence is a tested property: a 3 s launch ends
  within 0.3 km/h and 0.2 m across 30/60/144/240 fps.
- AI: MPC-style line following + racecraft layer (spatial decisions
  around neighbours) + per-car learning; headless full-physics
  races via `npm run race:headless`.
- Multiplayer: WebRTC P2P rooms (binary packets ~90 B at 60 Hz for
  ≤8 cars) or server-relayed 20 Hz for 9–24 cars — under 1 Mbps.

### Quality ladder (the part most browser games skip)

`adaptive-quality.ts` runs separate CPU and GPU rung ladders.
Their measurements: mirrors/probe/shadow passes are the costly
extras (mirror pass 4.3–8.7 ms/frame depending on preset); CPU
rungs cut draw calls (slower mirrors, far-LOD one-draw car
handover, shorter scenery reach); GPU rungs cut resolution/passes.
Presets: Low (no shadows/bloom/MSMA/reflections, 2K textures) →
Medium (+ shadows, reflections, sky) → High (bloom, 4× MSAA, AO,
4K) → Ultra (**WebGPU**: TRAA/TAAU upscaling, 4-cascade shadows,
SSR/SSGI, volumetric fog, GPU particles, windscreen rain).
Hardware floors are published: High/60 fps at 1080p wants a
GTX 1650 / RTX 2060+ with 4–6 GB VRAM; Ultra wants RTX 3060+ /
8 GB. Anything at Intel UHD 620 level falls to Low automatically.

**Lesson for Horizon scale:** treat quality as a measured ladder,
not a settings menu. Budget draw calls on the CPU side first —
LibreCorsa's own notes call Ultra "mostly held by the CPU
(draw calls)" even on WebGPU.

## 3. Gamelarp Gridline — the closed reference

Only the public surface is observable (the 3D client did not render
for automated fetchers; direct curl to `gridline.gamelarp.com`
returns an empty TLS response):

- Garage: Road series **Kairo R** (free) and **Vetra RS**, 6 cars,
  33 circuits ("Spielberg" named in the loader tips), both passes
  $4.99 (was $5.98). A loader tip tells school-laptop users to
  enable Chrome hardware acceleration — i.e. it is a real-time 3D
  WebGL client with a software-rendering fallback problem, same as
  every other entry here.
- Design system (`gamelarp.com/#game/gridline`): Abyss `#070B16`,
  Sapphire `#2C6BEF`, Gem gold, Mona Sans/Archivo, dark-only,
  "quiet UI, loud worlds".

No mechanics, physics rates, track lengths or rendering techniques
could be extracted, and none are claimed in this reconstruction.
Gridline's value to the study is presentation + garage structure.

## 4. The Horizon gap, quantified

Forza Horizon 5 (native, ForzaTech) is the wrong comparison target
in one specific way: it ships ~100 GB+ of installed content. Its
Rally Adventure expansion alone is 16.2 km² drivable with 61 km of
roads — roughly **4.6× Fuji's entire drivable area**, before
counting the base game. (The base FH5 world is routinely described
as ~50% larger than FH4's, built from photogrammetry of 11 biomes;
the browser-native attempts at "Horizon in a tab" instead stream a
single corridor — e.g. the Three.js *Highway 1* project streams
250 m sectors of a 17 km road with a ~6 ms/frame build budget so
there are never loading screens.)

The gap decomposes into five budgets. A browser Horizon must fit
all five simultaneously; Fuji and LibreCorsa each fit four:

| Budget | Browser ceiling | Fuji | LibreCorsa | FH5-class need |
| --- | --- | --- | --- | --- |
| Download to first drive | <25 s stall timeouts; progressive | procedural world, textures local | 18–55 MB/circuit, cached | streamed chunks, placeholder LOD first |
| Retained memory | ~1–1.5 GB tab kill (iOS), 4–8 GB desktop | 1.1 GB by design | 0.5–1 GB cache + KTX2 | chunk eviction, <1 GB resident |
| Draw calls / frame | CPU-bound ≳300–600 desktop, ~100 mobile | 498 after culling | ladder sheds draws first | instancing + merging everywhere |
| Triangles / frame | ~2–3M desktop GPU | 2.3M | far-LOD handovers | cluster/LOD streaming |
| Physics | fixed-step, worker-preferred | 120 Hz main thread + 120 Hz replay verify | 500 Hz worker, 6-DOF | 120–500 Hz, traffic-scale agents |

## 5. Target architecture for a browser Horizon-like game

What this showcase implements at vertical-slice scale, and what
each layer becomes at full scale:

1. **Engine**: Three.js WebGL2 now (universal reach), WebGPU
   renderer as the Ultra tier later — WebGPU's win is CPU
   submission cost (render bundles, compute compaction), so it
   pays off exactly when the world is draw-call-heavy. Keep the
   scene graph API-compatible between them.
2. **World streaming**: fixed-size chunks (Fuji uses 64-unit
   regions; Highway 1 uses 250 m sectors; this build uses 240 m
   chunks) built under a per-frame time budget (~4–6 ms), evicted
   behind the player. Each chunk: merged static geometry per
   material, instanced vegetation/props, near/far LOD pair,
   precomputed bounds for frustum + occlusion tests.
3. **Terrain & roads**: heightfield tiles with a road-graph ribbon
   *fitted* to the terrain (LibreCorsa's "fit visual road" step),
   physics sampling the same surfaces the eyes see. Deformable
   dirt (FH5 Rally, Fuji's rut layers) = a baked relief texture
   per surface type, updated by tyre tracks — visual first,
   grip second.
4. **Asset pipeline**: Blender → glTF → meshopt (geometry) +
   KTX2/Basis (textures), worker-parallel decode, texture-size
   tiers per platform (4K desktop hero assets, 2K mobile).
   Dedupe/instance at export time; publish per-chunk bundles to
   CDN/R2 with content hashing and ETag cache.
5. **Physics**: fixed-step simulation in a worker (120 Hz arcade
   or 500 Hz sim-derived), deterministic — the same step function
   runs on the server to verify leaderboard laps from recorded
   inputs (Fuji's model, including its flying-start token scheme
   so clients can't forge entry speed).
6. **Rendering discipline**: baked sun + AO where the world is
   static (sell it with time-of-day *presets*, not free sun
   motion); following shadow camera otherwise; region-cached
   reflection probe (256², refresh on travel); adaptive pixel
   scale 100/85/70/60% with hysteresis; renderer.info budgets
   (draws, tris, texture memory) treated as CI-checked numbers.
7. **Feel layers** (the Horizon part): chase camera that trails
   velocity and widens FOV with speed, speed-sensitive steering,
   drift scoring with chained combos, skill-chain style popups,
   traffic AI on the road graph, events (speed traps, drift
   zones, danger signs) as data over the same streamed world.

## 6. Roadmap, with exit criteria

- **Phase 0 — this slice (done).** One loop + free-roam island,
  two cars, chunked LOD scenery, adaptive resolution, replay
  verification, quality presets. Exit: full lap drivable and
  verifiable in-browser (met: 15 physics tests + headless drive).
- **Phase 1 — open world.** Replace the loop with a road graph
  (junctions, districts, biomes), stream chunks from CDN bundles
  with placeholder LOD, traffic on graph paths, festival hub.
  Exit: 50+ km² drivable, <1 GB resident, no loading screens.
- **Phase 2 — content & feel.** Car factory in Blender with
  authored LODs/damage, weather + time cycle, deformable dirt,
  synthesized engine audio (Fuji's AudioWorklet approach),
  gamepad + FFB wheel support (LibreCorsa's WebHID path).
  Exit: drive feel within striking distance of FH5 on a wheel.
- **Phase 3 — live.** Accounts, server-verified leaderboards
  (replay model), ghosts, P2P/relayed multiplayer at LC's packet
  budgets, seasonal events. Exit: 24-car sessions at <1 Mbps.
- **Phase 4 — Ultra.** WebGPU tier: upscaling, GPU particles,
  clustered lights, meshlet-style culling as the format matures.
  Exit: High-tier visuals on mid GPUs at 60 fps.

## 7. Risks and honest limits

- Browser memory is the hard wall (iOS kills tabs near 1–1.5 GB);
  Fuji's 1.1 GB design would not survive mobile — hence tiers.
- Shader-compile hitches and first-frame stalls are the top
  support issue in both open games; budget a warm-up behind menus.
- CPU draw-call cost, not GPU triangles, caps most web racers;
  measure with `renderer.info`, not fps alone.
- Licensing: Fuji is MIT (model values reused here with notice);
  LibreCorsa is AGPL-3.0 — concepts reimplemented, zero code
  copied, and that boundary has to be policed in any larger build.
  Real car shapes/liveries are trademarked; ship fictional cars.
- This prototype is procedural art. It proves budgets, streaming
  and feel integration — it does not prove photoreal content,
  which is a pipeline (scanning/Blender/texture authoring) cost,
  not a code cost.

## Sources

- Fuji Drift: https://github.com/diffusionstudio/fuji-drift
  (`DEVELOPMENT.md`, `PRECOMPUTATION.md`, `CONCEPT.md`, `src/`)
- LibreCorsa: https://github.com/librecorsa/librecorsa
  (`docs/ARCHITECTURE.md`, `docs/PERFORMANCE.md`, `README.md`)
- Gridline: https://gamelarp.com/play/gridline and
  https://gamelarp.com/#game/gridline (public pages only)
- FH5 Rally Adventure scope:
  https://forza.net/news/forza-horizon-5-rally-adventure-now-available
- Highway 1 (Three.js, streamed sectors):
  https://discourse.threejs.org/t/highway-1-racing-on-californias-real-route-1-made-with-three-js/98617
- Three.js/WebGPU performance budgets (draw calls, KTX2, meshopt):
  https://www.utsubo.com/blog/threejs-best-practices-100-tips
