# Gridline Drift 3D — reverse-engineering three browser racers, rebuilt

A playable 3D reconstruction built from three sources. Serve this
folder and open `index.html`:

```bash
python3 -m http.server 4173 --bind 0.0.0.0 --directory examples/gridline-drift
```

It is a vertical slice toward a Horizon-scale browser game: a
2.8 km loop joined by a four-road network (Harbor Road, Meadow
Road, Cedar Pass gravel, South Shore Road) across a free-roam
island (fields, village, lake shore, mountains), living traffic,
speed traps, drift zones, fast travel, XP levels, chunked LOD
scenery streaming, adaptive resolution, quality presets, drift
scoring with replay verification, and a live draw-call/triangle
budget readout. A second teardown, `LIBRECORSA_TEARDOWN.md`, covers LibreCorsa's worker physics clock, tyre model and quality governor, and maps each system to what this build adopted.

## Deeper research

`RESEARCH.md` is the full teardown: Fuji Drift's 1.1 GB precompute
budget and measured frame costs, LibreCorsa's meshopt/KTX2/worker
pipeline and quality ladders, what could (and could not) be
extracted from Gridline, the five budgets a Horizon-scale browser
build must fit at once, a target architecture, and a phased roadmap.

## Files

| File | What it is |
| --- | --- |
| `physics.mjs` | Fuji Drift driving model reimplemented (120 Hz step, friction-circle bicycle tyre, load transfer, powertrain/boost, nitro, wrong-way recovery), plus elevation/terrain/surfaces for free roam, a height-reconciled four-road network joining the loop with no cliffs at the junctions, LibreCorsa-inspired thermal tyres (banded surface/bulk layers plus inflation pressure), relaxation-length transient response, load-sensitive grip, drift scoring (`Lap`, `SkillChain`) and deterministic replay verification (`verifyLap`) |
| `world.mjs` | Deterministic procedural world data: 4,200 trees, rocks, bushes, houses, festival tents and colliders, tiled into 240 m chunks; speed traps, drift zones and fast-travel destinations placed on the road network |
| `scene3d.mjs` | Three.js scene: terrain heightfield, road ribbons for the loop and the four network roads with gravel sectors, guardrails, gantry, lake, mountain ring, sky/clouds, chunked instanced scenery with near/far LOD, instanced traffic routes, speed-trap camera props, time-of-day presets, and the player cars loaded from Blender-built GLBs (`loadCarGLB`, meshopt-decoded, with the procedural builder kept as fallback) and the island terrain/road ribbons/destination buildings loaded from the Blender-built map GLB (`loadMapGLB`, procedural ground kept as fallback) |
| `index.html` | The game: chase/bonnet/drone cameras, circuit + free-roam modes, traffic collisions and near-misses, SkillChain banking, speed traps and drift zones awarding XP/levels, impact damage with smoke, rain, fast travel, photo mode, skid marks, particles, minimap (network roads, traps, destinations, traffic), HUD with live fps/draws/tris, rung-ladder adaptive quality governor, slip-based pedal assists |
| `index-2d.html` | The earlier top-down version, kept so the same physics can be compared in 2D |
| `vendor/` | Three.js r187 (`three.module.js` + `three.core.js`) and its MIT license |
| `assets/cars/` | Blender-modelled Kairo R and Vetra RS hero cars (64 KB each after gltfpack meshopt compression), with lathe-profile tyres, brake discs/calipers and steer/spin wheel pivots baked into the node hierarchy |
| `assets/map.glb` | Blender-built island (516 KB meshopt): terrain mesh and road ribbons ported vertex-exact from the JS height/road functions (validated against dumped samples), plus modelled festival/harbor/depot/beach/village buildings with matching colliders in `world.mjs` |
| `tools/` | `build_cars.py` and `build_map.py` (headless-Blender modelling + GLB export; cars/map built with Blender 5.3.1 via a source-built CPython 3.13 + PyPI `bpy` wheel), `dump_mapdata.mjs` + generated `mapdata.json`/`building_colliders.json`, and `mk_blender_stubs.py` (X11/GL stub libraries so `bpy` runs headless) |
| `physics.test.mjs`, `world.test.mjs` | 35 tests: model behaviour, scoring, replay determinism/tamper rejection, elevation/terrain, free roam, colliders, world placement rules, road-network height reconciliation, destination cliff/driveability guards, tyre thermal/load-sensitivity/relaxation behaviour |
| `LIBRECORSA_TEARDOWN.md` | Teardown of LibreCorsa's worker physics clock, tyre model, streaming pipeline and quality governor, mapped against what this build adopted | |

## Controls

W/↑ throttle · S/↓ brake/reverse · A/D steer · Space handbrake ·
Shift nitro · C camera · R reset · T fast travel to the next destination · P photo mode (drag to orbit, wheel to zoom) · drag mouse to look.
The Assists button toggles slip-margin pedal easing based on normalised tyre slip. Touch buttons appear on coarse pointers.

Modes: **Circuit** (boundary + lap scoring + replay verification)
and **Free roam** (the whole island road network, off-road surfaces, traffic cars you can hit or near-miss, tree/house collisions, lake, speed traps, drift zones and fast travel). Quality presets High/Medium/Low change pixel
ratio, shadow resolution, view distance and LOD range; the
renderer also adapts its internal scale (100% → 85% → 70% → 60%)
under sustained load, Fuji-style.

## Sources and licensing

- **Fuji Drift** (`diffusionstudio/fuji-drift`, MIT): the driving
  model values and scoring rules are reimplemented in `physics.mjs`
  under the MIT license (see `vendor/THREE-LICENSE.txt` for Three).
  Measured asset facts used in the research: hero GLB 11.4 MB /
  302k triangles.
- **LibreCorsa** (`librecorsa/librecorsa`, AGPL-3.0): concepts only
  (500 Hz sub-steps, thermal three-band tyre, streaming/quality
  discipline). No code copied.
- **Gamelarp Gridline** (closed): public pages only — design system
  (Abyss `#070b16`, Sapphire `#2c6bef`, gem gold) and the
  Kairo R / Vetra RS garage pairing (AWD vs RWD cars here). No
  mechanics are claimed; none could be observed.

Scatter nature (trees/rocks/houses/tents) is procedural code; the
hero cars and the island map itself are modelled in Blender by
`tools/build_cars.py` / `tools/build_map.py` — no third-party assets
are shipped.

## Run the checks

```bash
node --test examples/gridline-drift/physics.test.mjs examples/gridline-drift/world.test.mjs
```
