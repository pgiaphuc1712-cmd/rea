# 05 · SOLA S–06 — open speedster

*Open speedster, flat-six*

- Archive: `Sola-S06-Archive`
- Drive folder: `Car Design Studio — Project Archives`
- Files analysed: **33** on disk + **27** members inside the shipped source zip
- Checksums: 32/32 entries verified, 0 mismatches

## Model (GLB)

| metric | value |
| --- | --- |
| triangles | 868,076 |
| vertices | 484,414 |
| nodes / meshes | 1006 / 1002 |
| materials | 20 |
| animations | 0 |
| bounding box (m) | [4.3526, 1.5182, 2.216] (x = length, y = height, z = width) |
| generator | `Khronos glTF Blender I/O v5.1.20` |
| extensions | KHR_materials_clearcoat, KHR_materials_emissive_strength |
| sha256 | `7c190b860d1aff26eb2d9a50bfa896b8431d450447d3ffcb145386b14b4e0b93` |

**Material slots** (numeric prefix is a semantic tag the studio keys on):

| # | material | base colour | metallic | roughness | role cue |
| --- | --- | --- | --- | --- | --- |
| 01 | verde marina | [0.006, 0.142, 0.094] | 0.57 | 0.22 | primary paint / livery base |
| 04 | graphite twill | [1.0, 1.0, 1.0] | 0.35 | 0.31 |  |
| 02 | cavity | [0.004, 0.004, 0.004] | 0.1 | 0.47 |  |
| 07 | forged tungsten | [0.108, 0.126, 0.15] | 0.86 | 0.26 |  |
| 13 | midnight enamel | [0.009, 0.018, 0.019] | 0.52 | 0.24 |  |
| 15 | sea glass | [0.048, 0.147, 0.157] | 0.22 | 0.14 | visor / dark glass skin |
| 12 | satin champagne | [0.82, 0.548, 0.267] | 0.84 | 0.28 |  |
| 22 | alcantara | [0.034, 0.031, 0.032] | 0.0 | 0.67 |  |
| 17 | espresso hide | [0.037, 0.016, 0.011] | 0.03 | 0.5 |  |
| 16 | saddle leather | [0.53, 0.196, 0.067] | 0.01 | 0.47 |  |
| 19 | linen thread | [0.83, 0.588, 0.314] | 0.04 | 0.53 |  |
| 06 | turned alloy | [0.42, 0.42, 0.42] | 0.89 | 0.24 |  |
| 05 | smoked sapphire | [0.007, 0.014, 0.023] | 0.36 | 0.1 | glass |
| 20 | instruments | [0.94, 0.745, 0.44] | 0.1 | 0.24 |  |
| 09 | ruby light guide | [1.0, 0.001, 0.001] | 0.2 | 0.21 | rear lamp (emissive) |
| 21 | OLED | [0.19, 0.69, 0.92] | 0.08 | 0.21 |  |
| 08 | ion DRL | [0.8, 0.91, 1.0] | 0.15 | 0.19 | front lamp (emissive) |
| 03 | sport compound | [1.0, 1.0, 1.0] | 0.0 | 0.56 | tyre compound |
| 10 | ceramic saffron | [0.94, 0.39, 0.056] | 0.45 | 0.28 |  |
| 11 | ceramic rotor | [0.17, 0.17, 0.17] | 0.65 | 0.41 | brake rotor |

**Heaviest instanced name stems**: `Index`×186, `Machined ridge`×72, `Radiator slat`×56, `Grille vane`×31, `Radiator side fin`×30, `Nav compass`×24, `Rear pixel`×22, `Flute`×20, `Titanium lug`×20, `Pedal grip`×18, `Seat piping`×16, `Deck vent`×14

## Blender source

- container: **zstd** frames, header `BLENDER17-01v0501`, 1.82 MB on disk → **13.90 MB** uncompressed
- SDNA: 5225 names / 1131 types / 981 structs (132.9 kB)
- datablocks: objects 937, meshes 244, curves 683, materials 21, actions 0, collections 10, images 2

Collections (this is the layer system the studio mirrors):

- `01  /  Barchetta shell`
- `05   SELLA  /  saddle leather`
- `06   COCKPIT  /  analog instruments`
- `07  /  Cuir and cockpit rails`
- `08  /  Fins and transom`
- `11   WHEEL  /  FL`
- `12   WHEEL  /  FR`
- `13   WHEEL  /  RL`
- `14   WHEEL  /  RR`
- `90   STUDIO  /  excluded from GLB`

## Studio runtime

| property | value |
| --- | --- |
| single-file size | 12.08 MB |
| embedded GLB payload | 7.12 MB gzip → 16.99 MB (4-lane byte interleave) |
| payload == shipped GLB | True |
| inlined artwork | 5 data-URIs, 1.2690000000000001 B |
| CSS / inline JS | 220.1 kB / 652.0 kB |
| DOM ids | 35 |
| swatches / camera presets / inspect levels | 7 / 9 / 4 |

Feature flags detected in the bundle: `livery_shader`, `paint_swatches`, `ride_height`, `airflow_paths`, `xray_mechanical`, `steering`, `wheel_spin`, `glb_export`, `blueprint_modal`, `spec_sheet`, `orbit_controls`, `decompression_stream`, `pmrem_env`, `contact_shadow`, `reduced_motion`, `aria_live`

## Build scripts

| script | lines | defined functions | DSL calls |
| --- | --- | --- | --- |
| `cabin.py` | 93 | 3 | line×34, grid×14, group×2, shift×2 |
| `detail.py` | 88 | 1 | line×29, grid×16, shift×5, patch×2, group×2, trace×2 |
| `drawings.py` | 44 | 7 | line×3 |
| `export.py` | 11 | 0 |  |
| `inspectmodel.py` | 10 | 0 |  |
| `pack.py` | 7 | 0 |  |
| `sections.py` | 16 | 0 | empty×2 |
| `sola.py` | 77 | 8 | grid×15, top×7, line×4, profile×3, shift×3, side×2, mesh×1, group×1 |
| `studio.py` | 20 | 2 | mesh×1, group×1 |
| `tools.py` | 50 | 9 | profile×3, mesh×2, grid×2, line×2, patch×1, group×1, shift×1, trace×1 |
| `wheels.py` | 55 | 2 | ring×6, grid×3, line×2, mesh×1, group×1 |

## Files on disk

| file | role | size | sha256 (16) |
| --- | --- | --- | --- |
| `SHA256SUMS.txt` | checksums | 2.6 kB | `ea0d08370897c82f` |
| `01.png` | blueprint-sheet | 368.7 kB | `1c7ada05972d011f` |
| `02.png` | blueprint-sheet | 370.9 kB | `78df72f5b31c9254` |
| `Beauty.jpg` | render | 444.5 kB | `77a6d2fdde3e58d5` |
| `Cabin.jpg` | render | 488.4 kB | `5d6b5f1d23d97ea8` |
| `Elevation.png` | blueprint-sheet | 76.4 kB | `42dfef8d1de09d38` |
| `README.txt` | readme | 1.4 kB | `db36ea951d5cf2c5` |
| `Rear.jpg` | render | 437.0 kB | `1e8a137017e6d183` |
| `Sola-S06-Blueprints.pdf` | blueprint-pdf | 686.1 kB | `377041729363f400` |
| `Sola-S06-Source.zip` | source-zip | 2.51 MB | `8dfa45ca1bacd0a4` |
| `Sola-S06-Studio.html` | studio-html | 12.08 MB | `891875e3eb465183` |
| `Sola-S06.blend` | blend-source | 1.82 MB | `5bdb9fc513dfade9` |
| `Sola-S06.glb` | glb-model | 16.99 MB | `7c190b860d1aff26` |
| `Studio.jpg` | render | 182.5 kB | `2087bc089dd2d83e` |
| `cabin.py` | build-script | 7.8 kB | `743064a4bc40ac00` |
| `check.cjs` | validator | 1.3 kB | `c934572c192afc29` |
| `detail.py` | build-script | 7.4 kB | `51e8e96207424a9b` |
| `drawings.py` | build-script | 5.4 kB | `fbac4ad7c33adb0e` |
| `export.py` | build-script | 929 B | `3aa18d9031306169` |
| `inspectmodel.py` | build-script | 671 B | `01d2b2e529deba89` |
| `layout.html` | studio-html | 228.4 kB | `6fe31a8d149ad9e4` |
| `licenses.txt` | licenses | 16.6 kB | `35f448fa19d7e8e9` |
| `pack.py` | build-script | 733 B | `ae3dfb669cd126af` |
| `raster.c` | shader-source | 619 B | `3218ef9838c151c0` |
| `sections.py` | build-script | 1.2 kB | `8815303b2e198c10` |
| `sola.py` | build-script | 6.1 kB | `e5f2caa7d99067ee` |
| `studio.py` | build-script | 2.0 kB | `493a6c16203c2928` |
| `tools.py` | build-script | 3.5 kB | `6c4e0e6f278b3d2f` |
| `validate.cjs` | validator | 257 B | `051adb5d45a1a7df` |
| `viewer.js` | viewer-src | 11.8 kB | `c08f6f71b7e792df` |
| `wheels.py` | build-script | 4.4 kB | `36a1be4a62b9f1bc` |
| `package-lock.json` | package | 15.5 kB | `e5c11678849f37dd` |
| `package.json` | package | 148 B | `de0598cc1ba11b75` |

## Members inside the source zip (27)

`01.png`, `02.png`, `Beauty.jpg`, `Cabin.jpg`, `Elevation.png`, `README.txt`, `Rear.jpg`, `Studio.jpg`, `cabin.py`, `check.cjs`, `dependencies/package-lock.json`, `dependencies/package.json`, `detail.py`, `drawings.py`, `export.py`, `inspectmodel.py`, `layout.html`, `licenses.txt`, `pack.py`, `raster.c`, `sections.py`, `sola.py`, `studio.py`, `tools.py`, `validate.cjs`, `viewer.js`, `wheels.py`

## Blueprint sheet

- pages 2, page size [594.0, 420.0] mm (A2 = 594 × 420 mm)
- text is outlined/rasterised, so the PDF carries no extractable strings; the drawings are bitmap-embedded into the PDF by `drawings.py`

## Author's own documentation (verbatim, README.txt)

```text
SOLA S–06   /   VERDE MARINA   /   01

Open Sola-S06-Studio.html offline in a WebGL2 browser. Drag to orbit, scroll or pinch to zoom, use 1–8 for cameras. The GLB download is the original Verde Marina model; other finishes, steering and rotation are viewer controls. Opening the Blender file does not require the scripts. It contains native subdivision surfaces, packed tire and graphite maps, curve detailing and a studio collection omitted from the GLB. Nose -X, metres, Z up. Rotate Wheel_FL / FR / RL / RR about local Y. Brake calipers are separate.

Two-seat design study. Use Cabin (8) to view the open cockpit. Not an engine model or production CAD assembly. Front intake and side ducts terminate at radiator faces. Straight path samples in sections.py are geometric checks, not CFD. The drawing is A2, 1:12.5 at full size.

Regeneration (optional; use a separate working directory): Python 3.
```
