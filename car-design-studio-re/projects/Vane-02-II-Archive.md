# 02 · VANE 02 II — KAIRO

*Pit-service show car with a motorised pit sequence*

- Archive: `Vane-02-II-Archive`
- Drive folder: `Car Design Studio — Project Archives`
- Files analysed: **45** on disk + **39** members inside the shipped source zip
- Checksums: 44/44 entries verified, 0 mismatches

## Model (GLB)

| metric | value |
| --- | --- |
| triangles | 851,324 |
| vertices | 481,022 |
| nodes / meshes | 1034 / 1014 |
| materials | 25 |
| animations | 1 |
| bounding box (m) | [4.32, 1.5919, 2.1469] (x = length, y = height, z = width) |
| generator | `Khronos glTF Blender I/O v5.1.20` |
| extensions | KHR_materials_clearcoat, KHR_materials_emissive_strength |
| sha256 | `1b0e14878f3fd8349a33f5e29aac12278f9875a0b192bceeed053cebd47aec39` |

**Animation clips** (hand-injected or Blender-exported):

| clip | duration (s) | channels | targets |
| --- | --- | --- | --- |
| KAIRO 02 • Pit service | 14.0 | 15 | `PitLift.translation`, `JackFeet.translation`, `Shell.translation`, `Wheel_FL.translation`, `Lock_FL.translation`, `Lock_FL.rotation` |

**Material slots** (numeric prefix is a semantic tag the studio keys on):

| # | material | base colour | metallic | roughness | role cue |
| --- | --- | --- | --- | --- | --- |
| 04 | graphite twill | [1.0, 1.0, 1.0] | 0.35 | 0.31 |  |
| 22 | nitrided steel | [0.078, 0.093, 0.116] | 0.74 | 0.31 |  |
| 21 | titanium | [0.48, 0.53, 0.59] | 0.82 | 0.26 |  |
| 23 | hard anodised | [0.85, 0.398, 0.072] | 0.79 | 0.25 |  |
| 24 | vermilion | [0.71, 0.017, 0.026] | 0.32 | 0.29 |  |
| 20 | EPDM | [0.009, 0.009, 0.009] | 0.05 | 0.44 |  |
| 17 | end trims | [0.001, 0.029, 0.039] | 0.39 | 0.32 |  |
| 26 | chalk | [0.858, 0.798, 0.647] | 0.22 | 0.31 |  |
| 27 | suede | [0.023, 0.027, 0.036] | 0.0 | 0.73 |  |
| 25 | jade | [0.006, 0.48, 0.475] | 0.48 | 0.24 | brake / airbrake LED |
| 12 | anodised graphite | [0.013, 0.016, 0.022] | 0.46 | 0.44 |  |
| 02 | cavity | [0.004, 0.004, 0.004] | 0.1 | 0.47 |  |
| 07 | forged tungsten | [0.42, 0.222, 0.072] | 0.78 | 0.31 |  |
| 11 | ceramic rotor | [0.17, 0.17, 0.17] | 0.65 | 0.41 | brake rotor |
| 06 | turned alloy | [0.42, 0.42, 0.42] | 0.89 | 0.24 |  |
| 10 | ochre | [0.87, 0.028, 0.006] | 0.35 | 0.32 |  |
| 16 | end plates | [0.87, 0.028, 0.006] | 0.25 | 0.26 |  |
| 03 | sport compound | [1.0, 1.0, 1.0] | 0.0 | 0.56 | tyre compound |
| 28 | telemetry | [0.18, 0.95, 0.91] | 0.1 | 0.21 |  |
| 29 | exhaust | [0.49, 0.216, 0.071] | 0.86 | 0.25 |  |
| 08 | honey light | [1.0, 0.59, 0.18] | 0.15 | 0.19 | front lamp (emissive) |
| 05 | smoked sapphire | [0.007, 0.014, 0.023] | 0.36 | 0.1 | glass |
| 01 | KAIRO • race | [1.0, 1.0, 1.0] | 0.15 | 0.31 | primary paint / livery base |
| 09 | ruby light guide | [1.0, 0.013, 0.005] | 0.2 | 0.21 | rear lamp (emissive) |
| 15 | KAIRO • visor | [1.0, 1.0, 1.0] | 0.21 | 0.2 | visor / dark glass skin |

**Heaviest instanced name stems**: `Rotor slot`×72, `Rotor rivet`×48, `Machined ridge`×40, `Boss thread`×28, `Pedal dimple`×27, `Cooler tube`×24, `Top nut`×24, `Caliper slash`×20, `Drive peg`×20, `Titanium lug`×20, `K4 gaiter`×20, `Oil cooler rib`×20

## Blender source

- container: **zstd** frames, header `BLENDER17-01v0501`, 1.70 MB on disk → **12.55 MB** uncompressed
- SDNA: 5225 names / 1131 types / 981 structs (132.9 kB)
- datablocks: objects 993, meshes 263, curves 704, materials 24, actions 11, collections 14, images 3

Collections (this is the layer system the studio mirrors):

- `01   SURFACES  /  main shell`
- `02   CABIN / fixed glass & pillars`
- `03   NOSE / three open throats`
- `04   CHANNELS / L`
- `04   CHANNELS / R`
- `05   LIGHTING / copper signature`
- `06   TRIM / left`
- `06   TRIM / right`
- `07   TAIL / floating roof extension`
- `11   WHEEL  /  FL`
- `12   WHEEL  /  FR`
- `13   WHEEL  /  RL`
- `14   WHEEL  /  RR`
- `90   STUDIO  /  excluded from GLB`

Actions: `JackFeetAction`, `Lock_FLAction`, `Lock_FRAction`, `Lock_RLAction`, `Lock_RRAction`, `PitLiftAction`, `ShellAction`, `Wheel_FLAction`, `Wheel_FRAction`, `Wheel_RLAction`, `Wheel_RRAction`

All Blender files in this archive:

| file | header | uncompressed | objects | meshes | materials | actions |
| --- | --- | --- | --- | --- | --- | --- |
| `Vane-02-II.blend` | `BLENDER17-01v0501` | 12.55 MB | 993 | 263 | 24 | 11 |
| `Vane-02-KAIRO.blend` | `BLENDER17-01v0501` | 8.65 MB | 299 | 180 | 14 | 0 |

## Studio runtime

| property | value |
| --- | --- |
| single-file size | 13.40 MB |
| embedded GLB payload | 8.21 MB gzip → 18.39 MB (4-lane byte interleave) |
| payload == shipped GLB | True |
| inlined artwork | 6 data-URIs, 1.153 B |
| CSS / inline JS | 222.6 kB / 688.5 kB |
| DOM ids | 53 |
| swatches / camera presets / inspect levels | 7 / 10 / 5 |

Feature flags detected in the bundle: `livery_shader`, `paint_swatches`, `ride_height`, `airflow_paths`, `xray_mechanical`, `steering`, `wheel_spin`, `glb_export`, `blueprint_modal`, `spec_sheet`, `orbit_controls`, `decompression_stream`, `pmrem_env`, `contact_shadow`, `reduced_motion`, `aria_live`

## Build scripts

| script | lines | defined functions | DSL calls |
| --- | --- | --- | --- |
| `cell.py` | 77 | 1 | case×17, line×15, ring×4, grid×2, group×1 |
| `contact.py` | 25 | 0 |  |
| `couplings.py` | 16 | 0 | grid×1 |
| `drawings.py` | 44 | 7 | line×3 |
| `export.py` | 28 | 1 |  |
| `hardware.py` | 14 | 3 | mesh×1, grid×1, line×1, ring×1, duct×1, case×1 |
| `motion.py` | 11 | 1 |  |
| `pack.py` | 10 | 0 |  |
| `paths.py` | 24 | 0 |  |
| `pit.py` | 84 | 4 | line×11, ring×3, group×3, case×2, grid×1, duct×1 |
| `power.py` | 38 | 0 | case×13, duct×4, line×3, ring×3, group×1 |
| `sequence.py` | 10 | 0 |  |
| `tools.py` | 43 | 8 | mesh×2, line×2, grid×1, profile×1, group×1, shift×1, trace×1 |

## Files on disk

| file | role | size | sha256 (16) |
| --- | --- | --- | --- |
| `SHA256SUMS.txt` | checksums | 3.7 kB | `0eee3bf2d5dc1c13` |
| `01.png` | blueprint-sheet | 305.3 kB | `b985897641c0ce9b` |
| `02.png` | blueprint-sheet | 410.9 kB | `2daec18ccf30336e` |
| `Beauty.jpg` | render | 269.5 kB | `ae7ce531cf59a874` |
| `Body-off.jpg` | render | 473.2 kB | `4e2078c45bf650cb` |
| `Chassis.jpg` | render | 451.9 kB | `caa3a092c54def88` |
| `Elevation.png` | blueprint-sheet | 66.5 kB | `2474b7c4d0f14378` |
| `Garage.jpg` | render | 91.0 kB | `c5618651300d0699` |
| `Hub.jpg` | render | 529.5 kB | `fefceb3fbc396556` |
| `KAIRO-Garage.jpg` | render | 480.0 kB | `06b2465a645bf431` |
| `KAIRO.jpg` | render | 124.7 kB | `03df05806e8a6009` |
| `KAIRO.png` | image | 198.3 kB | `2b2f0613faaae8c2` |
| `KAIRO.svg` | vector-mark | 74.9 kB | `cb5640e5dd7d739d` |
| `README.txt` | readme | 2.6 kB | `073a567b5be80bc0` |
| `Vane-02-II-Blueprints.pdf` | blueprint-pdf | 669.7 kB | `7ad942d51bb28b0b` |
| `Vane-02-II-Source.zip` | source-zip | 5.08 MB | `509fad5c3f0c2ddd` |
| `Vane-02-II-Studio.html` | studio-html | 13.40 MB | `86091be1990860fc` |
| `Vane-02-II.blend` | blend-source | 1.70 MB | `f9f2971f05356d1a` |
| `Vane-02-II.glb` | glb-model | 18.39 MB | `1b0e14878f3fd834` |
| `Vane-02-KAIRO.blend` | blend-source | 1.61 MB | `6ee5e1830fda36bf` |
| `cell.py` | build-script | 5.6 kB | `ea029206b3df00f2` |
| `check.cjs` | validator | 2.1 kB | `b5bb9e8853d20e8a` |
| `contact.py` | build-script | 1.2 kB | `e10e2de7d1e8a1ba` |
| `couplings.py` | build-script | 1.0 kB | `ceb04a59e59042e4` |
| `drawings.py` | build-script | 5.5 kB | `c70fd3b8e33022ba` |
| `export.py` | build-script | 2.1 kB | `c74d23701ea01e08` |
| `hardware.py` | build-script | 1.2 kB | `c6413bb4324d9558` |
| `layout.html` | studio-html | 232.0 kB | `6bdbef99606dddf6` |
| `licenses.txt` | licenses | 16.6 kB | `35f448fa19d7e8e9` |
| `motion.py` | build-script | 539 B | `a198be8ce943b13c` |
| `pack.py` | build-script | 991 B | `7f93fbed62095441` |
| `paths.json` | viewer-src | 15.1 kB | `9a96cc0fe25f946f` |
| `paths.py` | build-script | 1.3 kB | `15ff47e6a4ea8483` |
| `pit.py` | build-script | 6.5 kB | `adec4a568b66d533` |
| `ports.json` | other | 94.8 kB | `d3099f73e755dcb0` |
| `power.py` | build-script | 2.9 kB | `c75ac8cb5d3d6021` |
| `raster.c` | shader-source | 619 B | `3218ef9838c151c0` |
| `sections.mjs` | other | 1.1 kB | `98293407260703dc` |
| `sequence.py` | build-script | 569 B | `00a1a21ec1f5359e` |
| `tools.py` | build-script | 2.5 kB | `138cf2d14df10856` |
| `validate.cjs` | validator | 259 B | `f5f7255a0dae16e0` |
| `verify.mjs` | validator | 1.6 kB | `85168089856c7816` |
| `viewer.js` | viewer-src | 19.6 kB | `b05b8d4bacb1d4bd` |
| `package-lock.json` | package | 15.5 kB | `e5c11678849f37dd` |
| `package.json` | package | 148 B | `de0598cc1ba11b75` |

## Members inside the source zip (39)

`Vane/01.png`, `Vane/02.png`, `Vane/Beauty.jpg`, `Vane/Body-off.jpg`, `Vane/Chassis.jpg`, `Vane/Elevation.png`, `Vane/Garage.jpg`, `Vane/Hub.jpg`, `Vane/KAIRO-Garage.jpg`, `Vane/KAIRO.jpg`, `Vane/KAIRO.png`, `Vane/KAIRO.svg`, `Vane/README.txt`, `Vane/Vane-02-KAIRO.blend`, `Vane/cell.py`, `Vane/check.cjs`, `Vane/contact.py`, `Vane/couplings.py`, `Vane/drawings.py`, `Vane/export.py`, `Vane/hardware.py`, `Vane/layout.html`, `Vane/licenses.txt`, `Vane/motion.py`, `Vane/pack.py`, `Vane/paths.json`, `Vane/paths.py`, `Vane/pit.py`, `Vane/ports.json`, `Vane/power.py`, `Vane/raster.c`, `Vane/sections.mjs`, `Vane/sequence.py`, `Vane/tools.py`, `Vane/validate.cjs`, `Vane/verify.mjs`, `Vane/viewer.js`, `package-lock.json`, `package.json`

## Blueprint sheet

- pages 2, page size [594.0, 420.0] mm (A2 = 594 × 420 mm)
- text is outlined/rasterised, so the PDF carries no extractable strings; the drawings are bitmap-embedded into the PDF by `drawings.py`

## Author's own documentation (verbatim, README.txt)

```text
VANE 02 II    /    KAIRO #02    /    PIT SERVICE

Open Vane-02-II-Studio.html offline in a WebGL 2 browser. For the introduction, select Garage, then Pit stop. The animation plays a 14-second disassembly and rebuild. Pause to inspect; drag the timeline in either direction. At 7 seconds the shell is fully separated. Jacks, Wheels off and Body off command individual stages. FL, FR, RL, RR remove or refit each wheel in manual mode. Rebuild returns the assembly to the ground. Pit stop uses a synchronized timeline; resuming after a custom arrangement returns to the corresponding time on the full sequence.

Drag to orbit, scroll or pinch to zoom. Keys 1–9: cameras, including Hub, Driver (racing cell) and Engine. P play/pause, J jacks, W wheels, B body, M chassis, R rebuild, F airflow, G garage. Chassis hides the shell rather than translating it. Layers cycles body, X-ray and isolated ducts. Ph
```
