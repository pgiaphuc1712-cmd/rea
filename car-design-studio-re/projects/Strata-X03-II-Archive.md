# 07 · STRATA X–03 II — Desert Spec

*Adds 68° hood engine access + vent outlets*

- Archive: `Strata-X03-II-Archive`
- Drive folder: `Car Design Studio — Project Archives`
- Files analysed: **43** on disk + **37** members inside the shipped source zip
- Checksums: 42/42 entries verified, 0 mismatches

## Model (GLB)

| metric | value |
| --- | --- |
| triangles | 1,018,524 |
| vertices | 595,209 |
| nodes / meshes | 1568 / 1501 |
| materials | 24 |
| animations | 2 |
| bounding box (m) | [4.6739, 2.5563, 2.336] (x = length, y = height, z = width) |
| generator | `Khronos glTF Blender I/O v5.1.20` |
| extensions | KHR_materials_clearcoat, KHR_materials_emissive_strength |
| sha256 | `0064bffd005a72173457161cf0a06ab46fed749feeee7aded7d3a25e908b5f56` |

**Animation clips** (hand-injected or Blender-exported):

| clip | duration (s) | channels | targets |
| --- | --- | --- | --- |
| Ride height | Dune - Stage - Transit | 4 | 37 | `SprungBody.translation`, `Lower_FL.translation`, `Lower_FL.rotation`, `Lower_FL.scale`, `Upper_FL.translation`, `Upper_FL.rotation` |
| Engine access | 68 degrees | 4 | 1 | `HoodPivot.rotation` |

**Material slots** (numeric prefix is a semantic tag the studio keys on):

| # | material | base colour | metallic | roughness | role cue |
| --- | --- | --- | --- | --- | --- |
| 03 | sport compound | [1.0, 1.0, 1.0] | 0.0 | 0.56 | tyre compound |
| 23 | tangerine | [1.0, 0.105, 0.004] | 0.21 | 0.26 |  |
| 02 | cavity | [0.004, 0.004, 0.004] | 0.1 | 0.47 |  |
| 06 | turned alloy | [0.42, 0.42, 0.42] | 0.89 | 0.24 |  |
| 07 | forged tungsten | [0.108, 0.126, 0.15] | 0.86 | 0.26 |  |
| 12 | satin magnesium | [0.55, 0.56, 0.54] | 0.84 | 0.26 |  |
| 10 | ceramic saffron | [1.0, 0.116, 0.008] | 0.45 | 0.28 |  |
| 11 | ceramic rotor | [0.17, 0.17, 0.17] | 0.65 | 0.41 | brake rotor |
| 13 | anodized | [0.014, 0.017, 0.023] | 0.59 | 0.3 |  |
| 01 | dune ivory | [0.96, 0.882, 0.715] | 0.31 | 0.29 | primary paint / livery base |
| 16 | nomex | [0.031, 0.044, 0.063] | 0.01 | 0.47 |  |
| 17 | espresso hide | [0.011, 0.018, 0.032] | 0.03 | 0.5 |  |
| 18 | Dune 07 | [1.0, 1.0, 1.0] | 0.28 | 0.32 |  |
| 24 | cobalt | [0.007, 0.052, 0.541] | 0.37 | 0.26 |  |
| 20 | instruments | [0.97, 0.316, 0.039] | 0.1 | 0.24 |  |
| 22 | alcantara | [0.019, 0.017, 0.024] | 0.0 | 0.67 |  |
| 19 | linen thread | [0.93, 0.167, 0.014] | 0.04 | 0.53 |  |
| 04 | graphite twill | [1.0, 1.0, 1.0] | 0.35 | 0.31 |  |
| 21 | OLED | [0.96, 0.258, 0.028] | 0.08 | 0.21 |  |
| 05 | smoked sapphire | [0.007, 0.014, 0.023] | 0.36 | 0.1 | glass |
| 14 | amber | [1.0, 0.154, 0.007] | 0.21 | 0.22 |  |
| 08 | ion DRL | [0.8, 0.91, 1.0] | 0.15 | 0.19 | front lamp (emissive) |
| 09 | ruby light guide | [1.0, 0.001, 0.001] | 0.2 | 0.21 | rear lamp (emissive) |
| 15 | glacier glass | [0.026, 0.061, 0.09] | 0.29 | 0.12 | visor / dark glass skin |

**Heaviest instanced name stems**: `Index`×186, `Lock bolt`×96, `Radiator fin`×55, `Dzus fastener`×44, `Raid spoke`×24, `Spoke ridge`×24, `Clock`×24, `Reserve Lock bolt`×24, `Lightbar module`×23, `Pillar`×22, `Titanium lug`×20, `Flute`×20

## Blender source

- container: **zstd** frames, header `BLENDER17-01v0501`, 2.66 MB on disk → **20.31 MB** uncompressed
- SDNA: 5225 names / 1131 types / 981 structs (132.9 kB)
- datablocks: objects 1575, meshes 387, curves 1105, materials 25, actions 14, collections 10, images 3

Collections (this is the layer system the studio mirrors):

- `05   SELLA  /  nomex`
- `06   COCKPIT  /  analog instruments`
- `09  /  Rally kit`
- `11   WHEEL  /  FL`
- `12   WHEEL  /  FR`
- `13   WHEEL  /  RL`
- `14   WHEEL  /  RR`
- `15  /  Carried spare`
- `18   /   Variable height mechanism`
- `90   STUDIO  /  excluded from GLB`

Actions: `Coil_FLAction`, `Coil_FRAction`, `Coil_RLAction`, `Coil_RRAction`, `HoodPivotAction`, `Lower_FLAction`, `Lower_FRAction`, `Lower_RLAction`, `Lower_RRAction`, `SprungBodyAction`, `Upper_FLAction`, `Upper_FRAction`, `Upper_RLAction`, `Upper_RRAction`

## Studio runtime

| property | value |
| --- | --- |
| single-file size | 13.79 MB |
| embedded GLB payload | 8.06 MB gzip → 20.85 MB (4-lane byte interleave) |
| payload == shipped GLB | True |
| inlined artwork | 5 data-URIs, 1.584 B |
| CSS / inline JS | 221.9 kB / 689.5 kB |
| DOM ids | 46 |
| swatches / camera presets / inspect levels | 7 / 11 / 6 |

Feature flags detected in the bundle: `livery_shader`, `paint_swatches`, `ride_height`, `airflow_paths`, `xray_mechanical`, `steering`, `wheel_spin`, `glb_export`, `blueprint_modal`, `spec_sheet`, `orbit_controls`, `decompression_stream`, `pmrem_env`, `contact_shadow`, `reduced_motion`, `aria_live`

## Build scripts

| script | lines | defined functions | DSL calls |
| --- | --- | --- | --- |
| `cabin.py` | 93 | 3 | line×34, grid×14, group×2, shift×2 |
| `clear.py` | 15 | 0 |  |
| `drawings.py` | 44 | 7 | line×3 |
| `export.py` | 34 | 1 |  |
| `finish.py` | 136 | 2 | line×49, grid×14, group×3, top×2, trace×1 |
| `inspectmodel.py` | 10 | 0 |  |
| `mechanical.py` | 110 | 4 | line×33, case×13, ring×8, duct×6, top×6, grid×5, group×5, mesh×1, shift×1 |
| `pack.py` | 9 | 0 |  |
| `paint.py` | 44 | 7 |  |
| `panels.py` | 23 | 4 | line×3, top×3, mesh×1, shift×1, trace×1 |
| `rig.py` | 36 | 1 | line×9, empty×3, group×1 |
| `sections.py` | 19 | 0 | empty×2 |
| `strata.py` | 75 | 8 | grid×11, top×6, profile×5, cap×3, line×2, group×1, shift×1 |
| `studio.py` | 20 | 2 | mesh×1, group×1 |
| `test.py` | 17 | 0 |  |
| `tools.py` | 50 | 9 | profile×3, mesh×2, grid×2, line×2, patch×1, group×1, shift×1, trace×1 |
| `wheels.py` | 72 | 2 | ring×8, grid×3, line×3, mesh×2, group×2 |

## Files on disk

| file | role | size | sha256 (16) |
| --- | --- | --- | --- |
| `SHA256SUMS.txt` | checksums | 3.6 kB | `68a8225a26afdaf3` |
| `01.png` | blueprint-sheet | 485.8 kB | `0ac0b509512653ef` |
| `02.png` | blueprint-sheet | 532.7 kB | `8996325fc3607a23` |
| `Airflow.jpg` | render | 369.8 kB | `cf84424799016799` |
| `Beauty.jpg` | render | 450.2 kB | `10065c76da149867` |
| `Elevation.png` | blueprint-sheet | 106.4 kB | `d9c0cb6338253bc2` |
| `Engine.jpg` | render | 531.5 kB | `763ce54f1f2bd11a` |
| `README.txt` | readme | 3.4 kB | `a258d05549042d7f` |
| `Raid.png` | image | 182.3 kB | `2f527e132932fdff` |
| `Raid.svg` | vector-mark | 65.9 kB | `9a64551b4b7f1be8` |
| `Strata-X03-II-Blueprints.pdf` | blueprint-pdf | 883.7 kB | `1f842b3ff41e03c2` |
| `Strata-X03-II-Source.zip` | source-zip | 3.06 MB | `0738549536468298` |
| `Strata-X03-II-Studio.html` | studio-html | 13.79 MB | `7c5759c02b42d925` |
| `Strata-X03-II.blend` | blend-source | 2.66 MB | `2e6142b214ed12fd` |
| `Strata-X03-II.glb` | glb-model | 20.85 MB | `0064bffd005a7217` |
| `Vents.jpg` | render | 239.3 kB | `b67f530fa004d6bd` |
| `cabin.py` | build-script | 7.7 kB | `c05cccf8860c3004` |
| `check.cjs` | validator | 1.8 kB | `22181a33fe4b6dc4` |
| `clear.py` | build-script | 1.0 kB | `a669049ec3b557d3` |
| `drawings.py` | build-script | 5.5 kB | `36fb45d89a8d0e8b` |
| `export.py` | build-script | 3.1 kB | `716754a255fed141` |
| `finish.py` | build-script | 10.2 kB | `145e8a8ce9e9434e` |
| `inspectmodel.py` | build-script | 676 B | `9562529a85de5f5f` |
| `layout.html` | studio-html | 231.6 kB | `9af0260cdbd95aa8` |
| `licenses.txt` | licenses | 16.6 kB | `35f448fa19d7e8e9` |
| `mechanical.py` | build-script | 10.0 kB | `d1ed78999a580c5d` |
| `pack.py` | build-script | 895 B | `ca724d17d8814b09` |
| `paint.py` | build-script | 3.5 kB | `ff709ca17e98b943` |
| `panels.py` | build-script | 1.7 kB | `28ee99c7d81e056a` |
| `paths.json` | viewer-src | 3.4 kB | `797d1187d84e0738` |
| `raster.c` | shader-source | 619 B | `3218ef9838c151c0` |
| `rig.py` | build-script | 2.1 kB | `8c8ce2fe95574594` |
| `sections.py` | build-script | 1.3 kB | `e1e8ca48616bc4b7` |
| `strata.py` | build-script | 5.8 kB | `4bb2deb1efe77948` |
| `studio.py` | build-script | 2.0 kB | `8df48e1f6f696eed` |
| `test.py` | build-script | 716 B | `f2f5be1f7bca5b65` |
| `tools.py` | build-script | 3.5 kB | `c3d73800c8c77214` |
| `validate.cjs` | validator | 262 B | `9af6ff1badd82abb` |
| `verify.mjs` | validator | 1.4 kB | `866500f5957b3276` |
| `viewer.js` | viewer-src | 17.1 kB | `a4bbd036d8f7a868` |
| `wheels.py` | build-script | 5.6 kB | `0856f0ae53933ba1` |
| `package-lock.json` | package | 15.5 kB | `e5c11678849f37dd` |
| `package.json` | package | 148 B | `de0598cc1ba11b75` |

## Members inside the source zip (37)

`Strata/01.png`, `Strata/02.png`, `Strata/Airflow.jpg`, `Strata/Beauty.jpg`, `Strata/Elevation.png`, `Strata/Engine.jpg`, `Strata/README.txt`, `Strata/Raid.png`, `Strata/Raid.svg`, `Strata/Vents.jpg`, `Strata/cabin.py`, `Strata/check.cjs`, `Strata/clear.py`, `Strata/drawings.py`, `Strata/export.py`, `Strata/finish.py`, `Strata/inspectmodel.py`, `Strata/layout.html`, `Strata/licenses.txt`, `Strata/mechanical.py`, `Strata/pack.py`, `Strata/paint.py`, `Strata/panels.py`, `Strata/paths.json`, `Strata/raster.c`, `Strata/rig.py`, `Strata/sections.py`, `Strata/strata.py`, `Strata/studio.py`, `Strata/test.py`, `Strata/tools.py`, `Strata/validate.cjs`, `Strata/verify.mjs`, `Strata/viewer.js`, `Strata/wheels.py`, `package-lock.json`, `package.json`

## Blueprint sheet

- pages 2, page size [594.0, 420.0] mm (A2 = 594 × 420 mm)
- text is outlined/rasterised, so the PDF carries no extractable strings; the drawings are bitmap-embedded into the PDF by `drawings.py`

## Author's own documentation (verbatim, README.txt)

```text
STRATA X–03 II   /   07   •   Dune Series
Original two-seat rally-raid concept. Dimensions in mm at Stage: 4668 long, 2333 wide (2336 with mirrors), 2106 high including aerial. 2920 wheelbase, 1894 track, nominal 900 × 334 tires.

Open Strata-X03-II-Studio.html offline in a current WebGL2 browser. Drag to orbit, scroll/pinch for distance. Select Side, press H (or use lift icon) to cycle Stage → Dune +90 → Transit −70 → Stage. Steering wheel panel selects height directly, steers and spins the four wheels. Layers isolates the links; Cabin hides upper trim. Download the original animated GLB from Model specs; Studio paint changes are local previews.

Blender 5.1.2 • meters • Z up • nose toward −X. Use Material Preview for packed livery. Play frames 1–97. SprungBody carries shell, runners, spare and cockpit. Upper_*, Lower_* and Coil_* move at each corner. Wheel_FL/FR/RL/RR rotate about Y; k
```
