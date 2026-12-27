# 06 · LUMEN C–05 — pop-up coupé

*Pop-up headlight coupé, retract/raise clip*

- Archive: `Lumen-C05-Archive`
- Drive folder: `Car Design Studio — Project Archives`
- Files analysed: **33** on disk + **27** members inside the shipped source zip
- Checksums: 32/32 entries verified, 0 mismatches

## Model (GLB)

| metric | value |
| --- | --- |
| triangles | 991,112 |
| vertices | 540,406 |
| nodes / meshes | 1030 / 1024 |
| materials | 22 |
| animations | 1 |
| bounding box (m) | [4.4446, 1.5308, 2.21] (x = length, y = height, z = width) |
| generator | `Khronos glTF Blender I/O v5.1.20` |
| extensions | KHR_materials_clearcoat, KHR_materials_emissive_strength |
| sha256 | `aa634ad022dd69f4bccd7ee24ce421e14bd5e3293bd3b98c37ba92f6d3adbde8` |

**Animation clips** (hand-injected or Blender-exported):

| clip | duration (s) | channels | targets |
| --- | --- | --- | --- |
| Twin lights | retract and raise | 2.5 | 2 | `Popup_L.rotation`, `Popup_R.rotation` |

**Material slots** (numeric prefix is a semantic tag the studio keys on):

| # | material | base colour | metallic | roughness | role cue |
| --- | --- | --- | --- | --- | --- |
| 01 | ice silver | [0.47, 0.56, 0.64] | 0.77 | 0.23 | primary paint / livery base |
| 15 | smoke glass | [0.036, 0.065, 0.089] | 0.23 | 0.11 | visor / dark glass skin |
| 13 | black anodized | [0.014, 0.017, 0.023] | 0.61 | 0.24 |  |
| 04 | graphite twill | [1.0, 1.0, 1.0] | 0.35 | 0.31 |  |
| 02 | cavity | [0.004, 0.004, 0.004] | 0.1 | 0.47 |  |
| 07 | forged tungsten | [0.108, 0.126, 0.15] | 0.86 | 0.26 |  |
| 22 | alcantara | [0.019, 0.017, 0.024] | 0.0 | 0.67 |  |
| 17 | espresso hide | [0.086, 0.008, 0.016] | 0.03 | 0.5 |  |
| 16 | bordeaux | [0.281, 0.015, 0.032] | 0.01 | 0.47 |  |
| 12 | bright alloy | [0.64, 0.699, 0.74] | 0.87 | 0.2 |  |
| 19 | linen thread | [0.57, 0.102, 0.047] | 0.04 | 0.53 |  |
| 06 | turned alloy | [0.42, 0.42, 0.42] | 0.89 | 0.24 |  |
| 05 | smoked sapphire | [0.007, 0.014, 0.023] | 0.36 | 0.1 | glass |
| 20 | instruments | [0.97, 0.316, 0.039] | 0.1 | 0.24 |  |
| 09 | ruby light guide | [1.0, 0.001, 0.001] | 0.2 | 0.21 | rear lamp (emissive) |
| 21 | OLED | [0.96, 0.258, 0.028] | 0.08 | 0.21 |  |
| 23 | vermilion | [0.87, 0.051, 0.008] | 0.38 | 0.24 |  |
| 08 | ion DRL | [0.8, 0.91, 1.0] | 0.15 | 0.19 | front lamp (emissive) |
| 14 | persimmon | [1.0, 0.105, 0.006] | 0.24 | 0.25 |  |
| 03 | sport compound | [1.0, 1.0, 1.0] | 0.0 | 0.56 | tyre compound |
| 10 | ceramic saffron | [0.94, 0.39, 0.056] | 0.45 | 0.28 |  |
| 11 | ceramic rotor | [0.17, 0.17, 0.17] | 0.65 | 0.41 | brake rotor |

**Heaviest instanced name stems**: `Index`×186, `Tail matrix`×78, `Turbine vane`×72, `Radiator side fin`×30, `Grille vane`×29, `Clock`×24, `Pillar`×22, `Flute`×20, `Titanium lug`×20, `Pedal grip`×18, `Seat piping`×16, `Fog reflector`×16

## Blender source

- container: **zstd** frames, header `BLENDER17-01v0501`, 2.01 MB on disk → **16.39 MB** uncompressed
- SDNA: 5225 names / 1131 types / 981 structs (132.9 kB)
- datablocks: objects 1033, meshes 483, curves 538, materials 23, actions 2, collections 10, images 2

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

Actions: `Popup_LAction`, `Popup_RAction`

## Studio runtime

| property | value |
| --- | --- |
| single-file size | 12.33 MB |
| embedded GLB payload | 7.39 MB gzip → 17.81 MB (4-lane byte interleave) |
| payload == shipped GLB | True |
| inlined artwork | 5 data-URIs, 1.186 B |
| CSS / inline JS | 220.1 kB / 652.6 kB |
| DOM ids | 35 |
| swatches / camera presets / inspect levels | 7 / 9 / 4 |

Feature flags detected in the bundle: `livery_shader`, `paint_swatches`, `ride_height`, `airflow_paths`, `xray_mechanical`, `steering`, `wheel_spin`, `glb_export`, `blueprint_modal`, `spec_sheet`, `orbit_controls`, `decompression_stream`, `pmrem_env`, `contact_shadow`, `reduced_motion`, `aria_live`

## Build scripts

| script | lines | defined functions | DSL calls |
| --- | --- | --- | --- |
| `cabin.py` | 93 | 3 | line×34, grid×14, group×2, shift×2 |
| `drawings.py` | 44 | 7 | line×3 |
| `export.py` | 23 | 1 |  |
| `finish.py` | 111 | 1 | grid×24, line×24, group×4, shift×3, top×3, trace×1 |
| `inspectmodel.py` | 10 | 0 |  |
| `lumen.py` | 94 | 9 | grid×15, top×9, profile×5, line×4, cap×2, side×2, mesh×1, group×1, shift×1, trace×1 |
| `pack.py` | 7 | 0 |  |
| `sections.py` | 19 | 0 | empty×2 |
| `studio.py` | 20 | 2 | mesh×1, group×1 |
| `tools.py` | 50 | 9 | profile×3, mesh×2, grid×2, line×2, patch×1, group×1, shift×1, trace×1 |
| `wheels.py` | 55 | 2 | ring×8, grid×3, mesh×1, line×1, group×1 |

## Files on disk

| file | role | size | sha256 (16) |
| --- | --- | --- | --- |
| `01.png` | blueprint-sheet | 299.5 kB | `c082a7c7227da940` |
| `02.png` | blueprint-sheet | 356.1 kB | `dd5486f9bde13fb7` |
| `Beauty.jpg` | render | 446.2 kB | `d1fb1783687511cd` |
| `Cabin.jpg` | render | 393.8 kB | `e2b385a3e579624a` |
| `Closed.jpg` | render | 442.2 kB | `df07d079f752f746` |
| `Elevation.png` | blueprint-sheet | 75.3 kB | `14170b308ce98c49` |
| `Lumen-C05-Blueprints.pdf` | blueprint-pdf | 644.0 kB | `3b40da00e138b468` |
| `Lumen-C05-Source.zip` | source-zip | 2.60 MB | `fc08ec792dd15278` |
| `Lumen-C05-Studio.html` | studio-html | 12.33 MB | `0ad3d364a25b29ef` |
| `Lumen-C05.blend` | blend-source | 2.01 MB | `f2881cf0ac9fbe9f` |
| `Lumen-C05.glb` | glb-model | 17.81 MB | `aa634ad022dd69f4` |
| `README.txt` | readme | 1.8 kB | `0f5d845dd3ddba2a` |
| `Rear.jpg` | render | 447.0 kB | `154aa278ca0c92da` |
| `cabin.py` | build-script | 7.8 kB | `b9449d64b11e1dca` |
| `check.cjs` | validator | 1.4 kB | `bdb8c65908caafba` |
| `drawings.py` | build-script | 5.4 kB | `520405cc5612cdda` |
| `export.py` | build-script | 2.3 kB | `6c97a8ecdaf06554` |
| `finish.py` | build-script | 8.9 kB | `93cf5499051698f8` |
| `inspectmodel.py` | build-script | 672 B | `a6e10cf5a81a2c9e` |
| `layout.html` | studio-html | 228.4 kB | `f9eb67a002d56db8` |
| `licenses.txt` | licenses | 16.6 kB | `35f448fa19d7e8e9` |
| `lumen.py` | build-script | 7.3 kB | `1f4d8c9fd93bd3c6` |
| `pack.py` | build-script | 735 B | `16e7354521455df8` |
| `raster.c` | shader-source | 619 B | `3218ef9838c151c0` |
| `sections.py` | build-script | 1.3 kB | `9cc9d36aa98caea8` |
| `studio.py` | build-script | 2.0 kB | `fcf6fddf9eb3be6b` |
| `tools.py` | build-script | 3.5 kB | `1bf2f676b96d300e` |
| `validate.cjs` | validator | 258 B | `1a92fcf19ca643b6` |
| `viewer.js` | viewer-src | 12.5 kB | `4f33a4830429b198` |
| `wheels.py` | build-script | 4.3 kB | `c774cc616f9b1363` |
| `SHA256SUMS.txt` | checksums | 2.7 kB | `54a8dc993b94d1d0` |
| `package-lock.json` | package | 15.5 kB | `e5c11678849f37dd` |
| `package.json` | package | 148 B | `de0598cc1ba11b75` |

## Members inside the source zip (27)

`01.png`, `02.png`, `Beauty.jpg`, `Cabin.jpg`, `Closed.jpg`, `Elevation.png`, `README.txt`, `Rear.jpg`, `cabin.py`, `check.cjs`, `dependencies/package-lock.json`, `dependencies/package.json`, `drawings.py`, `export.py`, `finish.py`, `inspectmodel.py`, `layout.html`, `licenses.txt`, `lumen.py`, `pack.py`, `raster.c`, `sections.py`, `studio.py`, `tools.py`, `validate.cjs`, `viewer.js`, `wheels.py`

## Blueprint sheet

- pages 2, page size [594.0, 420.0] mm (A2 = 594 × 420 mm)
- text is outlined/rasterised, so the PDF carries no extractable strings; the drawings are bitmap-embedded into the PDF by `drawings.py`

## Author's own documentation (verbatim, README.txt)

```text
LUMEN C–05  /  ICE SILVER   •   01

Start with Lumen-C05-Studio.html. Works offline in a modern WebGL 2 browser. Drag to orbit, scroll/pinch for zoom. Keys 1–8 jump to presets. Press H or tap the headlamp icon to raise or lower the pods. Cabin is a cutaway, not a retracting roof. Inspection layers highlight modeled parts, not a CFD simulation. The GLB button downloads the original silver model; the paint selector changes only the preview.

Lumen-C05.blend • Blender 5.1.2. Metres, nose toward -X, Z up. Play frames 1–61 for the pop-up mechanism. Popup_L and Popup_R rotate about local Y. Roll Wheel_FL, Wheel_FR, Wheel_RL and Wheel_RR on their Y axes. Calipers are separate. Packed tire/graphite textures, native panels, subdivision and detail curves. Collection 90 is studio lighting, camera and floor.

Lumen-C05.glb • Animated, reduced subdivision. Play “Twin lights | retract and raise” in an
```
