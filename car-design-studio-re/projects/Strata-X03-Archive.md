# 07 · STRATA X–03 — Dune Series

*Rally raid with ride-height rig (37-channel clip)*

- Archive: `Strata-X03-Archive`
- Drive folder: `Car Design Studio — Project Archives`
- Files analysed: **38** on disk + **32** members inside the shipped source zip
- Checksums: 37/37 entries verified, 0 mismatches

## Model (GLB)

| metric | value |
| --- | --- |
| triangles | 941,992 |
| vertices | 549,959 |
| nodes / meshes | 1252 / 1188 |
| materials | 24 |
| animations | 1 |
| bounding box (m) | [4.6739, 2.5563, 2.336] (x = length, y = height, z = width) |
| generator | `Khronos glTF Blender I/O v5.1.20` |
| extensions | KHR_materials_clearcoat, KHR_materials_emissive_strength |
| sha256 | `915c2b36ead9267352d57158130d5d544a2531a421cdaa94bdc40a50277b7f21` |

**Animation clips** (hand-injected or Blender-exported):

| clip | duration (s) | channels | targets |
| --- | --- | --- | --- |
| Ride height | Dune - Stage - Transit | 4 | 37 | `SprungBody.translation`, `Lower_FL.translation`, `Lower_FL.rotation`, `Lower_FL.scale`, `Upper_FL.translation`, `Upper_FL.rotation` |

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

**Heaviest instanced name stems**: `Index`×186, `Lock bolt`×96, `Dzus fastener`×44, `Raid spoke`×24, `Spoke ridge`×24, `Clock`×24, `Reserve Lock bolt`×24, `Lightbar module`×23, `Pillar`×22, `Titanium lug`×20, `Flute`×20, `Grille vane`×19

## Blender source

- container: **zstd** frames, header `BLENDER17-01v0501`, 2.53 MB on disk → **18.63 MB** uncompressed
- SDNA: 5225 names / 1131 types / 981 structs (132.9 kB)
- datablocks: objects 1259, meshes 330, curves 849, materials 25, actions 13, collections 10, images 3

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

Actions: `Coil_FLAction`, `Coil_FRAction`, `Coil_RLAction`, `Coil_RRAction`, `Lower_FLAction`, `Lower_FRAction`, `Lower_RLAction`, `Lower_RRAction`, `SprungBodyAction`, `Upper_FLAction`, `Upper_FRAction`, `Upper_RLAction`, `Upper_RRAction`

## Studio runtime

| property | value |
| --- | --- |
| single-file size | 12.73 MB |
| embedded GLB payload | 7.43 MB gzip → 19.13 MB (4-lane byte interleave) |
| payload == shipped GLB | True |
| inlined artwork | 5 data-URIs, 1.444 B |
| CSS / inline JS | 220.5 kB / 667.2 kB |
| DOM ids | 38 |
| swatches / camera presets / inspect levels | 7 / 9 / 4 |

Feature flags detected in the bundle: `livery_shader`, `paint_swatches`, `ride_height`, `xray_mechanical`, `steering`, `wheel_spin`, `glb_export`, `blueprint_modal`, `spec_sheet`, `orbit_controls`, `decompression_stream`, `pmrem_env`, `contact_shadow`, `reduced_motion`, `aria_live`

## Build scripts

| script | lines | defined functions | DSL calls |
| --- | --- | --- | --- |
| `cabin.py` | 93 | 3 | line×34, grid×14, group×2, shift×2 |
| `drawings.py` | 44 | 7 | line×3 |
| `export.py` | 30 | 1 |  |
| `finish.py` | 142 | 2 | line×51, grid×15, group×3, top×2, trace×1 |
| `inspectmodel.py` | 10 | 0 |  |
| `pack.py` | 7 | 0 |  |
| `paint.py` | 44 | 7 |  |
| `rig.py` | 33 | 1 | line×9, empty×3, group×1 |
| `sections.py` | 19 | 0 | empty×2 |
| `strata.py` | 73 | 8 | grid×11, top×6, profile×5, cap×3, line×2, group×1, shift×1 |
| `studio.py` | 20 | 2 | mesh×1, group×1 |
| `tools.py` | 50 | 9 | profile×3, mesh×2, grid×2, line×2, patch×1, group×1, shift×1, trace×1 |
| `wheels.py` | 72 | 2 | ring×8, grid×3, line×3, mesh×2, group×2 |

## Files on disk

| file | role | size | sha256 (16) |
| --- | --- | --- | --- |
| `SHA256SUMS.txt` | checksums | 3.1 kB | `8dbe63fc89627981` |
| `01.png` | blueprint-sheet | 475.8 kB | `ab7df4aa713b73cd` |
| `02.png` | blueprint-sheet | 410.6 kB | `3858f3fefb7da252` |
| `Beauty.jpg` | render | 442.7 kB | `1798b4819198285b` |
| `Cabin.jpg` | render | 426.5 kB | `c18114f0551d8b05` |
| `Dune.jpg` | render | 500.3 kB | `3f13b72a2d376c2f` |
| `Elevation.png` | blueprint-sheet | 104.8 kB | `08a7f3378dedb959` |
| `README.txt` | readme | 2.0 kB | `e008e7abe9448f4c` |
| `Raid.png` | image | 182.3 kB | `2f527e132932fdff` |
| `Raid.svg` | vector-mark | 65.9 kB | `9a64551b4b7f1be8` |
| `Rear.jpg` | render | 410.9 kB | `898539454c0928a3` |
| `Strata-X03-Blueprints.pdf` | blueprint-pdf | 785.9 kB | `4d0dd59f3c9af18b` |
| `Strata-X03-Source.zip` | source-zip | 3.58 MB | `f0322d40a663cbef` |
| `Strata-X03-Studio.html` | studio-html | 12.73 MB | `4ff4135c463046cb` |
| `Strata-X03.blend` | blend-source | 2.53 MB | `40a645b8f4c0ee16` |
| `Strata-X03.glb` | glb-model | 19.13 MB | `915c2b36ead92673` |
| `Transit.jpg` | render | 491.4 kB | `4385f5302f326a80` |
| `cabin.py` | build-script | 7.7 kB | `c05cccf8860c3004` |
| `check.cjs` | validator | 1.5 kB | `775415d0d1ef8976` |
| `drawings.py` | build-script | 5.5 kB | `009072b2b2e89532` |
| `export.py` | build-script | 2.7 kB | `59ec7d33a5e56ea1` |
| `finish.py` | build-script | 10.6 kB | `cd6fb1286c2631eb` |
| `inspectmodel.py` | build-script | 673 B | `26af1a9f431626a9` |
| `layout.html` | studio-html | 229.2 kB | `e5c89b563a83ddec` |
| `licenses.txt` | licenses | 16.6 kB | `35f448fa19d7e8e9` |
| `pack.py` | build-script | 737 B | `dac98d78df9224c0` |
| `paint.py` | build-script | 3.5 kB | `ff709ca17e98b943` |
| `raster.c` | shader-source | 619 B | `3218ef9838c151c0` |
| `rig.py` | build-script | 2.0 kB | `0a658052aea0f420` |
| `sections.py` | build-script | 1.3 kB | `905d9921db63810d` |
| `strata.py` | build-script | 5.7 kB | `ad993effcc3491dc` |
| `studio.py` | build-script | 2.0 kB | `28a721d7b3040cea` |
| `tools.py` | build-script | 3.5 kB | `c3d73800c8c77214` |
| `validate.cjs` | validator | 259 B | `e0d11c61ed6c9859` |
| `viewer.js` | viewer-src | 13.2 kB | `7bd8902d95326684` |
| `wheels.py` | build-script | 5.6 kB | `0856f0ae53933ba1` |
| `package-lock.json` | package | 15.5 kB | `e5c11678849f37dd` |
| `package.json` | package | 148 B | `de0598cc1ba11b75` |

## Members inside the source zip (32)

`Strata/01.png`, `Strata/02.png`, `Strata/Beauty.jpg`, `Strata/Cabin.jpg`, `Strata/Dune.jpg`, `Strata/Elevation.png`, `Strata/README.txt`, `Strata/Raid.png`, `Strata/Raid.svg`, `Strata/Rear.jpg`, `Strata/Transit.jpg`, `Strata/cabin.py`, `Strata/check.cjs`, `Strata/drawings.py`, `Strata/export.py`, `Strata/finish.py`, `Strata/inspectmodel.py`, `Strata/layout.html`, `Strata/licenses.txt`, `Strata/pack.py`, `Strata/paint.py`, `Strata/raster.c`, `Strata/rig.py`, `Strata/sections.py`, `Strata/strata.py`, `Strata/studio.py`, `Strata/tools.py`, `Strata/validate.cjs`, `Strata/viewer.js`, `Strata/wheels.py`, `package-lock.json`, `package.json`

## Blueprint sheet

- pages 2, page size [594.0, 420.0] mm (A2 = 594 × 420 mm)
- text is outlined/rasterised, so the PDF carries no extractable strings; the drawings are bitmap-embedded into the PDF by `drawings.py`

## Author's own documentation (verbatim, README.txt)

```text
STRATA X–03   /   07   •   Dune Series
Original two-seat rally-raid concept. Dimensions in mm at Stage: 4668 long, 2333 wide (2336 with mirrors), 2106 high including aerial. 2920 wheelbase, 1894 track, nominal 900 × 334 tires.

Open Strata-X03-Studio.html offline in a current WebGL2 browser. Drag to orbit, scroll/pinch for distance. Select Side, press H (or use lift icon) to cycle Stage → Dune +90 → Transit −70 → Stage. Steering wheel panel selects height directly, steers and spins the four wheels. Layers isolates the links; Cabin hides upper trim. Download the original animated GLB from Model specs; Studio paint changes are local previews.

Blender 5.1.2 • meters • Z up • nose toward −X. Use Material Preview for packed livery. Play frames 1–97. SprungBody carries shell, runners, spare and cockpit. Upper_*, Lower_* and Coil_* move at each corner. Wheel_FL/FR/RL/RR rotate about Y; keep ca
```
