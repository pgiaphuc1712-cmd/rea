# 04 · NOCTIS G–12 III — V12

*Third issue: engine bay, four-revolution V12 crank clip*

- Archive: `Noctis-G12-III-Archive`
- Drive folder: `Car Design Studio — Project Archives`
- Files analysed: **40** on disk + **34** members inside the shipped source zip
- Checksums: 39/39 entries verified, 0 mismatches

## Model (GLB)

| metric | value |
| --- | --- |
| triangles | 1,462,064 |
| vertices | 797,868 |
| nodes / meshes | 1873 / 1841 |
| materials | 27 |
| animations | 2 |
| bounding box (m) | [4.6939, 1.6665, 2.242] (x = length, y = height, z = width) |
| generator | `Khronos glTF Blender I/O v5.1.20` |
| extensions | KHR_materials_clearcoat, KHR_materials_emissive_strength |
| sha256 | `77d7f20e96d2e62fed15964bc29b7c52d10416313d31512e5c91f5fc0b37dc80` |

**Animation clips** (hand-injected or Blender-exported):

| clip | duration (s) | channels | targets |
| --- | --- | --- | --- |
| V12 • four revolutions | 8.0 | 37 | `Crankshaft.rotation`, `Piston_L1.translation`, `Conrod_L1.translation`, `Conrod_L1.rotation`, `Piston_L2.translation`, `Conrod_L2.translation` |
| Coachwork • hood and doors | 8.0 | 3 | `Door_L.rotation`, `Door_R.rotation`, `HoodPivot.rotation` |

**Material slots** (numeric prefix is a semantic tag the studio keys on):

| # | material | base colour | metallic | roughness | role cue |
| --- | --- | --- | --- | --- | --- |
| 01 | oxblood lacquer | [0.34, 0.009, 0.019] | 0.54 | 0.23 | primary paint / livery base |
| 15 | heat reflective glass | [0.031, 0.068, 0.086] | 0.28 | 0.13 | visor / dark glass skin |
| 13 | enamel | [0.022, 0.025, 0.034] | 0.52 | 0.24 |  |
| 12 | brushed argent | [0.65, 0.65, 0.61] | 0.82 | 0.28 |  |
| 04 | graphite twill | [1.0, 1.0, 1.0] | 0.35 | 0.31 |  |
| 07 | forged tungsten | [0.108, 0.126, 0.15] | 0.86 | 0.26 |  |
| 02 | cavity | [0.004, 0.004, 0.004] | 0.1 | 0.47 |  |
| 05 | smoked sapphire | [0.007, 0.014, 0.023] | 0.36 | 0.1 | glass |
| 08 | ion DRL | [0.8, 0.91, 1.0] | 0.15 | 0.19 | front lamp (emissive) |
| 06 | turned alloy | [0.42, 0.42, 0.42] | 0.89 | 0.24 |  |
| 09 | ruby light guide | [1.0, 0.001, 0.001] | 0.2 | 0.21 | rear lamp (emissive) |
| 22 | alcantara | [0.034, 0.031, 0.032] | 0.0 | 0.67 |  |
| 16 | saddle leather | [0.52, 0.181, 0.059] | 0.01 | 0.47 |  |
| 17 | espresso hide | [0.076, 0.023, 0.014] | 0.03 | 0.5 |  |
| 19 | linen thread | [0.83, 0.588, 0.314] | 0.04 | 0.53 |  |
| 20 | instruments | [0.94, 0.745, 0.44] | 0.1 | 0.24 |  |
| 21 | OLED | [0.19, 0.69, 0.92] | 0.08 | 0.21 |  |
| 24 | champagne bronze | [0.68, 0.33, 0.112] | 0.84 | 0.26 |  |
| 29 | amber silk | [1.0, 0.429, 0.118] | 0.1 | 0.25 |  |
| 27 | titanium | [0.246, 0.267, 0.282] | 0.79 | 0.29 |  |
| 25 | turned nickel | [0.54, 0.568, 0.59] | 0.78 | 0.23 | brake / airbrake LED |
| 28 | cutaway liner | [0.121, 0.234, 0.342] | 0.28 | 0.25 |  |
| 26 | wrinkle red | [0.36, 0.012, 0.019] | 0.26 | 0.32 |  |
| 30 | braided hoses | [0.008, 0.008, 0.008] | 0.11 | 0.44 |  |
| 03 | sport compound | [1.0, 1.0, 1.0] | 0.0 | 0.56 | tyre compound |
| 10 | ceramic bronze | [0.94, 0.39, 0.056] | 0.45 | 0.28 |  |
| 11 | ceramic rotor | [0.17, 0.17, 0.17] | 0.65 | 0.41 | brake rotor |

**Heaviest instanced name stems**: `Index`×186, `Fine lattice`×68, `Radiator fin`×61, `Ring gear tooth`×60, `Bearing shell`×48, `Machined ridge`×40, `Fluted seam`×36, `Compression ring`×36, `Trumpet trim`×36, `Radiator core`×34, `Drive CV boot`×28, `Nav compass`×24

## Blender source

- container: **zstd** frames, header `BLENDER17-01v0501`, 2.60 MB on disk → **23.39 MB** uncompressed
- SDNA: 5225 names / 1131 types / 981 structs (132.9 kB)
- datablocks: objects 1836, meshes 585, curves 1213, materials 28, actions 28, collections 23, images 2

Collections (this is the layer system the studio mirrors):

- `01   COACHWORK  /  Berlinetta`
- `03   BRIGHTWORK  /  signature`
- `04   NOSE  /  woven grille`
- `05   SELLA  /  saddle leather`
- `06   COCKPIT  /  analog instruments`
- `11   WHEEL  /  FL`
- `12   WHEEL  /  FR`
- `13   WHEEL  /  RL`
- `14   WHEEL  /  RR`
- `32 / Cylinder L1`
- `32 / Cylinder L2`
- `32 / Cylinder L3`
- `32 / Cylinder L4`
- `32 / Cylinder L5`
- `32 / Cylinder L6`
- `33 / Cylinder R1`
- `33 / Cylinder R2`
- `33 / Cylinder R3`
- `33 / Cylinder R4`
- `33 / Cylinder R5`
- `33 / Cylinder R6`
- `35 / Torque tube and running gear`
- `90   STUDIO  /  excluded from GLB`

Actions: `Conrod_L1Action`, `Conrod_L2Action`, `Conrod_L3Action`, `Conrod_L4Action`, `Conrod_L5Action`, `Conrod_L6Action`, `Conrod_R1Action`, `Conrod_R2Action`, `Conrod_R3Action`, `Conrod_R4Action`, `Conrod_R5Action`, `Conrod_R6Action`, `CrankshaftAction`, `Door_LAction`, `Door_RAction`, `HoodPivotAction`, `Piston_L1Action`, `Piston_L2Action`, `Piston_L3Action`, `Piston_L4Action`, `Piston_L5Action`, `Piston_L6Action`, `Piston_R1Action`, `Piston_R2Action`, `Piston_R3Action`, `Piston_R4Action`, `Piston_R5Action`, `Piston_R6Action`

## Studio runtime

| property | value |
| --- | --- |
| single-file size | 18.54 MB |
| embedded GLB payload | 12.08 MB gzip → 27.86 MB (4-lane byte interleave) |
| payload == shipped GLB | True |
| inlined artwork | 5 data-URIs, 1.1360000000000001 B |
| CSS / inline JS | 222.2 kB / 689.1 kB |
| DOM ids | 50 |
| swatches / camera presets / inspect levels | 7 / 9 / 5 |

Feature flags detected in the bundle: `livery_shader`, `paint_swatches`, `ride_height`, `airflow_paths`, `xray_mechanical`, `steering`, `wheel_spin`, `glb_export`, `blueprint_modal`, `spec_sheet`, `orbit_controls`, `decompression_stream`, `pmrem_env`, `contact_shadow`, `reduced_motion`, `aria_live`

## Build scripts

| script | lines | defined functions | DSL calls |
| --- | --- | --- | --- |
| `cabin.py` | 91 | 3 | line×33, grid×14, shift×3, group×2 |
| `canopy.py` | 41 | 2 | grid×7, line×4, top×4, profile×1, shift×1 |
| `coach.py` | 53 | 3 | line×19, grid×9, case×3, empty×3, group×2, ring×1 |
| `contact.py` | 21 | 0 |  |
| `detail.py` | 14 | 3 | mesh×1, grid×1, line×1, ring×1, duct×1, case×1 |
| `drawings.py` | 44 | 7 | line×3 |
| `export.py` | 34 | 1 |  |
| `gt.py` | 80 | 7 | grid×16, shift×11, profile×5, top×5, side×4, line×3, mesh×1, group×1 |
| `inspectmodel.py` | 10 | 0 |  |
| `pack.py` | 9 | 0 |  |
| `paths.py` | 25 | 1 |  |
| `studio.py` | 20 | 2 | mesh×1, group×1 |
| `tools.py` | 50 | 9 | profile×3, mesh×2, grid×2, line×2, patch×1, group×1, shift×1, trace×1 |
| `trim.py` | 78 | 3 | line×16, trace×9, grid×6, patch×5, group×2, profile×1 |
| `v12.py` | 114 | 3 | line×22, case×15, ring×14, group×4, grid×3, duct×3, empty×3, mesh×1 |
| `wheels.py` | 55 | 2 | ring×6, grid×3, line×2, mesh×1, group×1 |

## Files on disk

| file | role | size | sha256 (16) |
| --- | --- | --- | --- |
| `01.png` | blueprint-sheet | 358.6 kB | `9d264215eec2e79f` |
| `02.png` | blueprint-sheet | 432.9 kB | `d14f9d10cdf913c6` |
| `Beauty.jpg` | render | 253.0 kB | `00efa4644173cb73` |
| `Elevation.png` | blueprint-sheet | 82.0 kB | `98186187391c679b` |
| `Engine-Bay.jpg` | render | 330.0 kB | `6f4657d54199f2a2` |
| `Noctis-G12-III-Blueprints.pdf` | blueprint-pdf | 722.8 kB | `2f7ebf3c8bfc12ae` |
| `Noctis-G12-III-Source.zip` | source-zip | 1.86 MB | `396ae84807914e22` |
| `Noctis-G12-III-Studio.html` | studio-html | 18.54 MB | `0f22a9bf1420f9a2` |
| `Noctis-G12-III.blend` | blend-source | 2.60 MB | `b76100c2cce575c8` |
| `Noctis-G12-III.glb` | glb-model | 27.86 MB | `77d7f20e96d2e62f` |
| `README.txt` | readme | 2.4 kB | `e1cef34aaf8ccf8b` |
| `V12.jpg` | render | 239.7 kB | `d681893efd8647aa` |
| `cabin.py` | build-script | 7.5 kB | `392b7028bcf23639` |
| `canopy.py` | build-script | 2.8 kB | `daacf9893c9a5fea` |
| `check.cjs` | validator | 2.5 kB | `966faa3ecd755c53` |
| `coach.py` | build-script | 5.0 kB | `03e6c00ae7091977` |
| `contact.py` | build-script | 1.2 kB | `938f8e81964beed9` |
| `detail.py` | build-script | 1.2 kB | `b7c03d510ad5525c` |
| `drawings.py` | build-script | 5.5 kB | `6bacf5193939905c` |
| `export.py` | build-script | 2.9 kB | `3890d381460ef4dd` |
| `gt.py` | build-script | 6.5 kB | `99ba4674f03486d3` |
| `inspectmodel.py` | build-script | 677 B | `fd51e1384266ff7b` |
| `layout.html` | studio-html | 231.3 kB | `1e9dcdbc50828ec4` |
| `licenses.txt` | licenses | 16.6 kB | `35f448fa19d7e8e9` |
| `pack.py` | build-script | 897 B | `968f055636be02df` |
| `paths.json` | viewer-src | 3.7 kB | `5edd0fa89b2a6b0c` |
| `paths.py` | build-script | 1.0 kB | `cf4bd418e27e51be` |
| `raster.c` | shader-source | 619 B | `3218ef9838c151c0` |
| `sections.mjs` | other | 1.1 kB | `67834f340227a214` |
| `studio.py` | build-script | 2.0 kB | `793bcfbbf3bebe49` |
| `tools.py` | build-script | 3.5 kB | `d00870ba696304f3` |
| `trim.py` | build-script | 6.0 kB | `d9c8bfd260000c95` |
| `v12.py` | build-script | 10.0 kB | `a34559d67ffcf93e` |
| `validate.cjs` | validator | 263 B | `deb1e8f9ad92c65d` |
| `verify.mjs` | validator | 1.6 kB | `76a641eac2c6ce5d` |
| `viewer.js` | viewer-src | 16.3 kB | `da395509a16357c5` |
| `wheels.py` | build-script | 4.4 kB | `e424ded597d2f67c` |
| `SHA256SUMS.txt` | checksums | 3.3 kB | `1e63765d626d86b1` |
| `package-lock.json` | package | 15.5 kB | `e5c11678849f37dd` |
| `package.json` | package | 148 B | `de0598cc1ba11b75` |

## Members inside the source zip (34)

`Noctis/01.png`, `Noctis/02.png`, `Noctis/Beauty.jpg`, `Noctis/Elevation.png`, `Noctis/Engine-Bay.jpg`, `Noctis/README.txt`, `Noctis/V12.jpg`, `Noctis/cabin.py`, `Noctis/canopy.py`, `Noctis/check.cjs`, `Noctis/coach.py`, `Noctis/contact.py`, `Noctis/detail.py`, `Noctis/drawings.py`, `Noctis/export.py`, `Noctis/gt.py`, `Noctis/inspectmodel.py`, `Noctis/layout.html`, `Noctis/licenses.txt`, `Noctis/pack.py`, `Noctis/paths.json`, `Noctis/paths.py`, `Noctis/raster.c`, `Noctis/sections.mjs`, `Noctis/studio.py`, `Noctis/tools.py`, `Noctis/trim.py`, `Noctis/v12.py`, `Noctis/validate.cjs`, `Noctis/verify.mjs`, `Noctis/viewer.js`, `Noctis/wheels.py`, `package-lock.json`, `package.json`

## Blueprint sheet

- pages 2, page size [594.0, 420.0] mm (A2 = 594 × 420 mm)
- text is outlined/rasterised, so the PDF carries no extractable strings; the drawings are bitmap-embedded into the PDF by `drawings.py`

## Author's own documentation (verbatim, README.txt)

```text
NOCTIS G–12 III    /    OXBLOOD    /    PROJECT RE:ENGINEER

Open Noctis-G12-III-Studio.html in a browser with WebGL 2. No network needed. Drag to orbit, scroll or pinch to zoom. Use 1–8 for the standard cameras, 9 for Bay and 0 for the V12. B opens the hood, D toggles both doors, F shows airflow. Use the separate buttons for left and right. Select Body in Model specs or use Reset to return. The GLB button saves the original oxblood model, independent of paint and camera choices.

V12: Pause or drag through 360 degrees. Liners overlays the bores. At 330 degrees, L1 and L6 are at top dead center, R3 and R4 are at bottom dead center. The desktop telemetry shows travel down from TDC in millimetres. The 60-degree V12 uses two offset banks, a 40 mm crank radius, six shared throws, 156 mm rods and a nominal 89 mm bore. Motion is slowed for inspection. The GLB contains separate V12 and Coachwor
```
