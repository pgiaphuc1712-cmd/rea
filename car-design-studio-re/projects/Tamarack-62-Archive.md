# 11 · TAMARACK 62 — fendered oval racer

*Same toolchain as Tidewater, 687 k tris*

- Archive: `Tamarack-62-Archive`
- Drive folder: `Car Design Studio — Project Archives`
- Files analysed: **31** on disk + **0** members inside the shipped source zip
- Checksums: 29/29 entries verified, 0 mismatches

## Model (GLB)

| metric | value |
| --- | --- |
| triangles | 686,920 |
| vertices | 379,329 |
| nodes / meshes | 157 / 157 |
| materials | 29 |
| animations | 0 |
| bounding box (m) | [4.897, 1.6361, 2.1018] (x = length, y = height, z = width) |
| generator | `Khronos glTF Blender I/O v5.1.18` |
| extensions | KHR_materials_clearcoat, KHR_materials_transmission, KHR_materials_emissive_strength, KHR_materials_specular, KHR_materials_ior |
| sha256 | `a66cf198f4a5e03d2a2eab32ceef05c35d0e12d80f233f4309f3030b989ae320` |

**Material slots** (numeric prefix is a semantic tag the studio keys on):

| # | material | base colour | metallic | roughness | role cue |
| --- | --- | --- | --- | --- | --- |
| Ca | Carbon_Fibre | [1.0, 1.0, 1.0] | — | — |  |
| Pa | Paint_Black_Satin | [0.012, 0.012, 0.013] | 0.0 | 0.42 |  |
| Me | Metal_Steel | [0.52, 0.52, 0.53] | — | 0.34 |  |
| Pa | Paint_Livery | [1.0, 1.0, 1.0] | — | — |  |
| Pl | Plastic_Black | [0.016, 0.016, 0.017] | 0.0 | 0.62 |  |
| Ru | Rubber_Seal | [0.009, 0.009, 0.01] | 0.0 | 0.78 |  |
| Me | Metal_Polished | [0.83, 0.83, 0.84] | — | 0.13 |  |
| Li | Liner_Black | [0.007, 0.007, 0.008] | 0.0 | 0.95 |  |
| Mi | Mirror_Glass | [0.8, 0.83, 0.85] | — | 0.01 |  |
| Ti | Titanium_Heat | [1.0, 1.0, 1.0] | — | 0.28 |  |
| Ra | Radiator | [0.035, 0.035, 0.038] | 0.6 | 0.55 |  |
| Gl | Glass_Frit | [0.004, 0.004, 0.005] | 0.0 | 0.09 |  |
| Gl | Glass_Tinted | [0.3, 0.345, 0.335] | 0.0 | 0.0 |  |
| Al | Alcantara | [0.03, 0.031, 0.033] | 0.0 | 0.96 |  |
| Di | Display | [1.0, 1.0, 1.0] | 0.0 | 0.25 |  |
| Co | Copper_Anodised | [0.6, 0.205, 0.075] | — | 0.3 |  |
| Ha | Harness | [0.42, 0.14, 0.05] | 0.0 | 0.8 |  |
| Ca | Cage_Paint | [0.6, 0.56, 0.47] | 0.0 | 0.36 |  |
| Se | Seat_Fabric | [0.03, 0.04, 0.036] | 0.0 | 0.92 |  |
| Me | Metal_Dark | [0.055, 0.056, 0.06] | 0.85 | 0.42 |  |
| Gl | Glass_Clear | [0.97, 0.985, 0.985] | 0.0 | 0.0 |  |
| LE | LED_White | [0.9, 0.93, 1.0] | 0.0 | 0.3 |  |
| Le | Lens_Optic | [0.93, 0.96, 1.0] | 0.0 | 0.02 |  |
| Ch | Chrome | [0.9, 0.9, 0.91] | — | 0.05 |  |
| LE | LED_Red | [0.55, 0.01, 0.008] | 0.0 | 0.3 |  |
| Le | Lens_Red | [0.62, 0.02, 0.018] | 0.0 | 0.05 |  |
| Br | Brake_Disc | [1.0, 1.0, 1.0] | — | — |  |
| Wh | Wheel_Bronze | [0.255, 0.15, 0.062] | 0.92 | 0.33 |  |
| Ti | Tire_Rubber | [1.0, 1.0, 1.0] | — | — |  |

**Heaviest instanced name stems**: `Diffuser_Fins`×1, `Diffuser_Floor`×1, `Rear_Valance`×1, `Side_Skirt_L`×1, `Side_Skirt_R`×1, `Splitter`×1, `Splitter_Fences`×1, `Splitter_Rods`×1, `Spoiler_Blade`×1, `Spoiler_End_Plates`×1, `Spoiler_Struts`×1, `Antenna`×1

## Blender source

_No `.blend` shipped — this project is built without Blender (see scripts)._

## Studio runtime

| property | value |
| --- | --- |
| single-file size | 24.01 MB |
| embedded GLB payload | 16.37 MB gzip → 23.80 MB (4-lane byte interleave) |
| payload == shipped GLB | True |
| inlined artwork | 5 data-URIs, 0.9309999999999999 B |
| CSS / inline JS | 223.8 kB / 696.6 kB |
| DOM ids | 38 |
| swatches / camera presets / inspect levels | 6 / 10 / 5 |

Feature flags detected in the bundle: `livery_shader`, `paint_swatches`, `ride_height`, `airflow_paths`, `xray_mechanical`, `steering`, `wheel_spin`, `glb_export`, `blueprint_modal`, `spec_sheet`, `orbit_controls`, `decompression_stream`, `pmrem_env`, `contact_shadow`, `reduced_motion`, `aria_live`

## Build scripts

| script | lines | defined functions | DSL calls |
| --- | --- | --- | --- |
| `make_blueprint.py` | 271 | 6 | profile×1 |
| `make_blueprint_pdfs.py` | 111 | 2 |  |
| `make_layout.py` | 180 | 4 |  |
| `make_paths.py` | 55 | 5 |  |
| `pack.py` | 14 | 0 |  |

## Files on disk

| file | role | size | sha256 (16) |
| --- | --- | --- | --- |
| `SHA256SUMS.txt` | checksums | 3.0 kB | `9089d22b5904e176` |
| `01.png` | blueprint-sheet | 695.6 kB | `717504dd3079e327` |
| `02.png` | blueprint-sheet | 717.1 kB | `4ed5865a90115b74` |
| `README.txt` | readme | 4.9 kB | `10542b26a3eb02c5` |
| `Tamarack-62-Blueprints.pdf` | blueprint-pdf | 1.39 MB | `8730304a1fb57fb2` |
| `Tamarack-62-Studio.html` | studio-html | 24.01 MB | `c2146221f1e29375` |
| `Tamarack-62.glb` | glb-model | 23.80 MB | `a66cf198f4a5e03d` |
| `blueprint.svg` | vector-mark | 385.8 kB | `f8a360399c19742c` |
| `front_dark.png` | image | 68.7 kB | `38fe1aae901eb09d` |
| `metrics.json` | other | 1.2 kB | `c8888264e066e7fd` |
| `plan_dark.png` | image | 99.7 kB | `bfd9ecfcb00f4204` |
| `plan_ghost.png` | image | 95.2 kB | `6e88003bb1d178db` |
| `rear_dark.png` | image | 42.3 kB | `7cce12d364fedda1` |
| `side_dark.png` | image | 66.2 kB | `34e21dd616e9f7b4` |
| `side_ghost.png` | image | 67.5 kB | `7070241b1a9e99b3` |
| `side_light.png` | image | 65.8 kB | `5d474fad41066c44` |
| `blueprint2.svg` | vector-mark | 241.8 kB | `9bcbc7cb8f301f3b` |
| `layout.html` | studio-html | 324.5 kB | `cc213d3816f0a52f` |
| `licenses.txt` | licenses | 16.6 kB | `35f448fa19d7e8e9` |
| `make_blueprint.py` | build-script | 17.6 kB | `58df1431ccec9e7e` |
| `make_blueprint_pdfs.py` | build-script | 4.4 kB | `16bf9ee78bb54954` |
| `make_layout.py` | build-script | 13.4 kB | `7be9006018118f3c` |
| `make_paths.py` | build-script | 3.1 kB | `b91698a0ff5d8afc` |
| `pack.py` | build-script | 981 B | `7a61c3767b6fbb2f` |
| `paths.json` | viewer-src | 2.0 kB | `73b350d83c21f5b8` |
| `poster.png` | image | 249.6 kB | `cc0b5492cfecafc9` |
| `side.png` | image | 394.6 kB | `09073e8c66141498` |
| `side_elevation.svg` | vector-mark | 89.5 kB | `071cb3246f86755c` |
| `top.png` | image | 211.3 kB | `8ae7898afc8cfb96` |
| `viewer.js` | viewer-src | 28.2 kB | `5fddcebf72a77062` |
| `package.json` | package | 78 B | `d7a3a53cfb99568a` |

## Blueprint sheet

- pages 2, page size [594.0, 420.0] mm (A2 = 594 × 420 mm)
- text is outlined/rasterised, so the PDF carries no extractable strings; the drawings are bitmap-embedded into the PDF by `drawings.py`

## Author's own documentation (verbatim, README.txt)

```text
TAMARACK 62 GT RACER
====================

One self-contained studio page plus the source used to build it.

FILES
  Tamarack-62-Studio.html   The studio. Open it in any modern browser - the car,
                        studio lighting and all artwork are embedded in this
                        single file. No internet or server needed.
  Tamarack-62.glb           The car model (glTF 2.0 binary, unmodified original),
                        4.897 m long, 2.102 m wide, 1.283 m high, 2.794 m wheelbase.
  poster.png / side.png / top.png   Poster render and side/top elevations.
  blueprint.svg / blueprint/*.png   General-arrangement blueprint sheet and the projected
                              view tiles it is composed from.
  blueprint2.svg            Second sheet (Systems and channels): ghosted views with
                              airflow passage guides and passage-study notes.
  01
```
