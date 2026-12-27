# 06 · LUMEN C–05 II — IGNITION

*Ignition + coachwork clips, night mode*

- Archive: `Lumen-C05-II-Archive`
- Drive folder: `Car Design Studio — Project Archives`
- Files analysed: **39** on disk + **33** members inside the shipped source zip
- Checksums: 38/38 entries verified, 0 mismatches

## Model (GLB)

| metric | value |
| --- | --- |
| triangles | 990,556 |
| vertices | 529,322 |
| nodes / meshes | 1408 / 1390 |
| materials | 26 |
| animations | 2 |
| bounding box (m) | [4.4446, 1.531, 2.21] (x = length, y = height, z = width) |
| generator | `Khronos glTF Blender I/O v5.1.20` |
| extensions | KHR_materials_clearcoat |
| sha256 | `79c070fc9fa2f7f22c9a578f747b9e1db97ec4b15aa732ca4828884474e93613` |

**Animation clips** (hand-injected or Blender-exported):

| clip | duration (s) | channels | targets |
| --- | --- | --- | --- |
| Ignition | lift, sweep and spin | 7.958 | 10 | `Popup_L.rotation`, `Popup_R.rotation`, `CoolingFan.rotation`, `Crank.rotation`, `Sweep_Needle.rotation`, `Sweep_Needle_001.rotation` |
| Coachwork | hood, doors and glass | 7.958 | 4 | `HoodPivot.rotation`, `HatchPivot.rotation`, `Door_L.rotation`, `Door_R.rotation` |

**Material slots** (numeric prefix is a semantic tag the studio keys on):

| # | material | base colour | metallic | roughness | role cue |
| --- | --- | --- | --- | --- | --- |
| 01 | ice silver | [0.47, 0.56, 0.64] | 0.77 | 0.23 | primary paint / livery base |
| 15 | smoke glass | [0.036, 0.065, 0.089] | 0.23 | 0.11 | visor / dark glass skin |
| 13 | black anodized | [0.014, 0.017, 0.023] | 0.61 | 0.24 |  |
| 04 | graphite twill | [1.0, 1.0, 1.0] | 0.35 | 0.31 |  |
| 07 | forged tungsten | [0.108, 0.126, 0.15] | 0.86 | 0.26 |  |
| 02 | cavity | [0.004, 0.004, 0.004] | 0.1 | 0.47 |  |
| 22 | alcantara | [0.019, 0.017, 0.024] | 0.0 | 0.67 |  |
| 16 | bordeaux | [0.281, 0.015, 0.032] | 0.01 | 0.47 |  |
| 17 | espresso hide | [0.086, 0.008, 0.016] | 0.03 | 0.5 |  |
| 19 | linen thread | [0.57, 0.102, 0.047] | 0.04 | 0.53 |  |
| 06 | turned alloy | [0.42, 0.42, 0.42] | 0.89 | 0.24 |  |
| 12 | bright alloy | [0.64, 0.699, 0.74] | 0.87 | 0.2 |  |
| 05 | smoked sapphire | [0.007, 0.014, 0.023] | 0.36 | 0.1 | glass |
| 20 | instruments | [0.97, 0.316, 0.039] | 0.1 | 0.24 |  |
| 21 | OLED | [0.96, 0.258, 0.028] | 0.08 | 0.21 |  |
| 23 | vermilion | [0.87, 0.051, 0.008] | 0.38 | 0.24 |  |
| 08 | ion DRL | [0.8, 0.91, 1.0] | 0.15 | 0.19 | front lamp (emissive) |
| 14 | persimmon | [1.0, 0.105, 0.006] | 0.24 | 0.25 |  |
| 09 | ruby light guide | [1.0, 0.001, 0.001] | 0.2 | 0.21 | rear lamp (emissive) |
| 26 | oxblood grain | [0.175, 0.009, 0.019] | 0.04 | 0.51 |  |
| 25 | footlight | [1.0, 0.323, 0.084] | 0.07 | 0.2 | brake / airbrake LED |
| 24 | bronze headers | [0.46, 0.198, 0.094] | 0.85 | 0.27 |  |
| 11 | ceramic rotor | [0.17, 0.17, 0.17] | 0.65 | 0.41 | brake rotor |
| 27 | black insulation | [0.009, 0.009, 0.009] | 0.06 | 0.38 |  |
| 03 | sport compound | [1.0, 1.0, 1.0] | 0.0 | 0.56 | tyre compound |
| 10 | ceramic saffron | [0.94, 0.39, 0.056] | 0.45 | 0.28 |  |

**Heaviest instanced name stems**: `Index`×186, `Tail matrix`×78, `Turbine vane`×72, `Radiator fin`×61, `Radiator side tube`×48, `Radiator side fin`×30, `Grille vane`×29, `Pillar`×28, `Radiator tube`×25, `Clock`×24, `Flute`×20, `Titanium lug`×20

## Blender source

- container: **zstd** frames, header `BLENDER17-01v0501`, 2.21 MB on disk → **19.05 MB** uncompressed
- SDNA: 5225 names / 1131 types / 981 structs (132.9 kB)
- datablocks: objects 1411, meshes 582, curves 805, materials 27, actions 20, collections 10, images 2

Collections (this is the layer system the studio mirrors):

- `05   SELLA  /  bordeaux`
- `06   COCKPIT  /  analog instruments`
- `07  /  Glasshouse`
- `11   WHEEL  /  FL`
- `12   WHEEL  /  FR`
- `13   WHEEL  /  RL`
- `14   WHEEL  /  RR`
- `21  /  Pop-up L`
- `22  /  Pop-up R`
- `90   STUDIO  /  excluded from GLB`

Actions: `08 | ion DRLAction`, `09 | ruby light guideAction`, `14 | persimmonAction`, `20 | instrumentsAction`, `21 | OLEDAction`, `25 | footlightAction`, `CoolingFanAction`, `CrankAction`, `Door_LAction`, `Door_RAction`, `HatchPivotAction`, `HoodPivotAction`, `Popup_LAction.001`, `Popup_RAction.001`, `Sweep_Needle_001Action`, `Sweep_Needle_002Action`, `Sweep_Needle_003Action`, `Sweep_Needle_004Action`, `Sweep_Needle_005Action`, `Sweep_NeedleAction`

## Studio runtime

| property | value |
| --- | --- |
| single-file size | 11.87 MB |
| embedded GLB payload | 7.19 MB gzip → 17.17 MB (4-lane byte interleave) |
| payload == shipped GLB | True |
| inlined artwork | 5 data-URIs, 1.0190000000000001 B |
| CSS / inline JS | 222.1 kB / 680.2 kB |
| DOM ids | 44 |
| swatches / camera presets / inspect levels | 7 / 11 / 6 |

Feature flags detected in the bundle: `livery_shader`, `paint_swatches`, `ride_height`, `airflow_paths`, `xray_mechanical`, `steering`, `wheel_spin`, `glb_export`, `blueprint_modal`, `spec_sheet`, `orbit_controls`, `decompression_stream`, `pmrem_env`, `contact_shadow`, `reduced_motion`, `aria_live`

## Build scripts

| script | lines | defined functions | DSL calls |
| --- | --- | --- | --- |
| `cabin.py` | 88 | 3 | line×32, grid×12, group×2, shift×2 |
| `contact.py` | 21 | 0 |  |
| `detail.py` | 14 | 3 | mesh×1, grid×1, line×1, ring×1, duct×1, case×1 |
| `drawings.py` | 44 | 7 | line×3 |
| `export.py` | 29 | 1 |  |
| `finish.py` | 106 | 1 | line×23, grid×21, group×4, shift×3, top×3 |
| `inspectmodel.py` | 10 | 0 |  |
| `lumen.py` | 104 | 9 | grid×17, top×10, line×5, profile×5, cap×2, side×2, mesh×1, group×1, shift×1, trace×1 |
| `mechanics.py` | 83 | 4 | line×21, grid×13, case×9, empty×4, group×3, top×3, mesh×1, ring×1, trace×1 |
| `pack.py` | 9 | 0 |  |
| `paths.py` | 25 | 1 |  |
| `power.py` | 58 | 0 | line×16, case×8, ring×4, grid×3, empty×3, duct×2, group×2 |
| `sections.py` | 13 | 0 | empty×2 |
| `studio.py` | 20 | 2 | mesh×1, group×1 |
| `tools.py` | 50 | 9 | profile×3, mesh×2, grid×2, line×2, patch×1, group×1, shift×1, trace×1 |
| `wheels.py` | 55 | 2 | ring×8, grid×3, mesh×1, line×1, group×1 |

## Files on disk

| file | role | size | sha256 (16) |
| --- | --- | --- | --- |
| `01.png` | blueprint-sheet | 301.1 kB | `d24378891e519117` |
| `02.png` | blueprint-sheet | 391.3 kB | `174e56008c0cab6e` |
| `Beauty.jpg` | render | 243.4 kB | `5271d0b9ed9f3b73` |
| `Elevation.png` | blueprint-sheet | 75.3 kB | `343ac12a4d60ec5a` |
| `Engine.jpg` | render | 308.7 kB | `aa3c69ba48d2af96` |
| `Lumen-C05-II-Blueprints.pdf` | blueprint-pdf | 685.6 kB | `20897d5d3ee427d3` |
| `Lumen-C05-II-Source.zip` | source-zip | 1.75 MB | `c83cf05ba9b89edb` |
| `Lumen-C05-II-Studio.html` | studio-html | 11.87 MB | `344867e868bac9a8` |
| `Lumen-C05-II.blend` | blend-source | 2.21 MB | `3e7c1abae121dcc6` |
| `Lumen-C05-II.glb` | glb-model | 17.17 MB | `79c070fc9fa2f7f2` |
| `README.txt` | readme | 2.2 kB | `efe46021cced70da` |
| `Touring.jpg` | render | 259.2 kB | `011c8a4d65885090` |
| `cabin.py` | build-script | 7.2 kB | `17a5e05333bef88b` |
| `check.cjs` | validator | 2.0 kB | `db72059f81a69200` |
| `contact.py` | build-script | 1.2 kB | `636ef6f5c727dcbc` |
| `detail.py` | build-script | 1.2 kB | `b7c03d510ad5525c` |
| `drawings.py` | build-script | 5.4 kB | `4d89e2fbd744c5ab` |
| `export.py` | build-script | 2.9 kB | `f76b39982be8e876` |
| `finish.py` | build-script | 8.5 kB | `b97c947d1ee4296a` |
| `inspectmodel.py` | build-script | 675 B | `f9ac88614505be34` |
| `layout.html` | studio-html | 231.8 kB | `29838c9686201737` |
| `licenses.txt` | licenses | 16.6 kB | `35f448fa19d7e8e9` |
| `lumen.py` | build-script | 8.4 kB | `5ea40a68474e6455` |
| `mechanics.py` | build-script | 6.9 kB | `8b89fcc14e5c7f4c` |
| `pack.py` | build-script | 893 B | `581ea8b2095e249b` |
| `paths.json` | viewer-src | 4.2 kB | `e211430003e31ac9` |
| `paths.py` | build-script | 1.1 kB | `10649d9f4a72f7e1` |
| `power.py` | build-script | 4.9 kB | `3ea96ea5d0c91ee8` |
| `raster.c` | shader-source | 619 B | `3218ef9838c151c0` |
| `sections.py` | build-script | 1.1 kB | `f98bb658cf697bda` |
| `studio.py` | build-script | 2.0 kB | `fb2035aad9bcd7d8` |
| `tools.py` | build-script | 3.5 kB | `1bf2f676b96d300e` |
| `validate.cjs` | validator | 261 B | `953b71365f3e5efb` |
| `verify.mjs` | validator | 1.3 kB | `beaaa201916a8ae7` |
| `viewer.js` | viewer-src | 19.5 kB | `eae4d405189bde23` |
| `wheels.py` | build-script | 4.3 kB | `c774cc616f9b1363` |
| `SHA256SUMS.txt` | checksums | 3.2 kB | `f3c39dfda503e7f7` |
| `package-lock.json` | package | 15.5 kB | `e5c11678849f37dd` |
| `package.json` | package | 148 B | `de0598cc1ba11b75` |

## Members inside the source zip (33)

`Lumen/01.png`, `Lumen/02.png`, `Lumen/Beauty.jpg`, `Lumen/Elevation.png`, `Lumen/Engine.jpg`, `Lumen/README.txt`, `Lumen/Touring.jpg`, `Lumen/cabin.py`, `Lumen/check.cjs`, `Lumen/contact.py`, `Lumen/detail.py`, `Lumen/drawings.py`, `Lumen/export.py`, `Lumen/finish.py`, `Lumen/inspectmodel.py`, `Lumen/layout.html`, `Lumen/licenses.txt`, `Lumen/lumen.py`, `Lumen/mechanics.py`, `Lumen/pack.py`, `Lumen/paths.json`, `Lumen/paths.py`, `Lumen/power.py`, `Lumen/raster.c`, `Lumen/sections.py`, `Lumen/studio.py`, `Lumen/tools.py`, `Lumen/validate.cjs`, `Lumen/verify.mjs`, `Lumen/viewer.js`, `Lumen/wheels.py`, `package-lock.json`, `package.json`

## Blueprint sheet

- pages 2, page size [594.0, 420.0] mm (A2 = 594 × 420 mm)
- text is outlined/rasterised, so the PDF carries no extractable strings; the drawings are bitmap-embedded into the PDF by `drawings.py`

## Author's own documentation (verbatim, README.txt)

```text
LUMEN C–05 II   /   IGNITION    •    Ice Silver / Bordeaux

Open Lumen-C05-II-Studio.html offline in a current WebGL2 browser. Start with N, then S. Start/Stop animates dashboard illumination, six needle sweeps, pop-up lamps, crank pulley and fan. H independently toggles the lights. In reduced motion mode transitions are instant and continuous engine redraw is suppressed. The sequence is visual only.

P: Panels menu. D: both doors. B: hood. T: hatch. Panels can operate together; Close all returns them. 1–8: camera presets, including Cabin roof cutaway. 9: Engine. 0: Boot. F: airflow overlay; choose a color to isolate its paths, tap again to restore. Layers switches between Body, X-ray and Mechanical. Wheel test controls steering and wheel rotation. Model specs downloads the original animated GLB. Paint and lighting controls affect Studio only.

4445 x 1972 x 1183 mm closed; 2210 mm acros
```
