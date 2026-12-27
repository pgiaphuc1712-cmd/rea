# 05 · SOLA S–06 II — VERDE MARINA

*Deck, wind deflector and cooling-fan clips*

- Archive: `Sola-S06-II-Archive`
- Drive folder: `Car Design Studio — Project Archives`
- Files analysed: **40** on disk + **34** members inside the shipped source zip
- Checksums: 39/39 entries verified, 0 mismatches

## Model (GLB)

| metric | value |
| --- | --- |
| triangles | 1,087,452 |
| vertices | 604,245 |
| nodes / meshes | 1507 / 1495 |
| materials | 24 |
| animations | 3 |
| bounding box (m) | [4.3526, 1.5182, 2.216] (x = length, y = height, z = width) |
| generator | `Khronos glTF Blender I/O v5.1.20` |
| extensions | KHR_materials_clearcoat, KHR_materials_emissive_strength |
| sha256 | `19d651ac3e37cb91d90190869add328b9585aff795bfca517e685391b30ca99b` |

**Animation clips** (hand-injected or Blender-exported):

| clip | duration (s) | channels | targets |
| --- | --- | --- | --- |
| Rear deck | 6.0 | 7 | `Cofano.rotation`, `Barrel-1.rotation`, `Barrel1.rotation`, `Piston-1.translation`, `Piston-1.rotation`, `Piston1.translation` |
| Wind deflector | 6.0 | 1 | `Brezza.translation` |
| Cooling fan | 6.0 | 1 | `Turbina.rotation` |

**Material slots** (numeric prefix is a semantic tag the studio keys on):

| # | material | base colour | metallic | roughness | role cue |
| --- | --- | --- | --- | --- | --- |
| 01 | verde marina | [0.006, 0.142, 0.094] | 0.57 | 0.22 | primary paint / livery base |
| 13 | midnight enamel | [0.009, 0.018, 0.019] | 0.52 | 0.24 |  |
| 04 | graphite twill | [1.0, 1.0, 1.0] | 0.35 | 0.31 |  |
| 07 | forged tungsten | [0.108, 0.126, 0.15] | 0.86 | 0.26 |  |
| 12 | satin champagne | [0.82, 0.548, 0.267] | 0.84 | 0.28 |  |
| 02 | cavity | [0.004, 0.004, 0.004] | 0.1 | 0.47 |  |
| 15 | sea glass | [0.048, 0.147, 0.157] | 0.22 | 0.14 | visor / dark glass skin |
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
| 25 | courtesy light | [1.0, 0.496, 0.16] | 0.08 | 0.21 | brake / airbrake LED |
| 26 | linen enamel | [0.86, 0.764, 0.527] | 0.21 | 0.29 |  |
| 24 | Verde cam covers | [0.009, 0.124, 0.094] | 0.51 | 0.23 |  |
| 23 | burnished copper | [0.58, 0.218, 0.084] | 0.85 | 0.28 |  |
| 03 | sport compound | [1.0, 1.0, 1.0] | 0.0 | 0.56 | tyre compound |
| 10 | ceramic saffron | [0.94, 0.39, 0.056] | 0.45 | 0.28 |  |
| 11 | ceramic rotor | [0.17, 0.17, 0.17] | 0.65 | 0.41 | brake rotor |

**Heaviest instanced name stems**: `Index`×186, `Machined ridge`×72, `Radiator side core`×62, `Radiator slat`×56, `Sei cylinder rib`×48, `Grille vane`×31, `Radiator side fin`×30, `Radiator honeycomb`×26, `Nav compass`×24, `Rear pixel`×22, `Flute`×20, `Titanium lug`×20

## Blender source

- container: **zstd** frames, header `BLENDER17-01v0501`, 2.15 MB on disk → **17.16 MB** uncompressed
- SDNA: 5225 names / 1131 types / 981 structs (132.9 kB)
- datablocks: objects 1438, meshes 335, curves 1085, materials 25, actions 7, collections 10, images 2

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

Actions: `Barrel-1Action`, `Barrel1Action`, `BrezzaAction`, `CofanoAction`, `Piston-1Action`, `Piston1Action`, `TurbinaAction`

## Studio runtime

| property | value |
| --- | --- |
| single-file size | 14.34 MB |
| embedded GLB payload | 8.73 MB gzip → 20.93 MB (4-lane byte interleave) |
| payload == shipped GLB | True |
| inlined artwork | 6 data-URIs, 1.333 B |
| CSS / inline JS | 221.8 kB / 697.4 kB |
| DOM ids | 46 |
| swatches / camera presets / inspect levels | 7 / 9 / 5 |

Feature flags detected in the bundle: `livery_shader`, `paint_swatches`, `ride_height`, `airflow_paths`, `xray_mechanical`, `steering`, `wheel_spin`, `glb_export`, `blueprint_modal`, `spec_sheet`, `orbit_controls`, `decompression_stream`, `pmrem_env`, `contact_shadow`, `reduced_motion`, `aria_live`

## Build scripts

| script | lines | defined functions | DSL calls |
| --- | --- | --- | --- |
| `cabin.py` | 93 | 3 | line×34, grid×14, group×2, shift×2 |
| `contact.py` | 21 | 0 |  |
| `detail.py` | 83 | 1 | line×26, grid×15, shift×5, patch×2, group×2, trace×2 |
| `drawings.py` | 44 | 7 | line×3 |
| `export.py` | 36 | 1 |  |
| `hardware.py` | 14 | 3 | mesh×1, grid×1, line×1, ring×1, duct×1, case×1 |
| `inspectmodel.py` | 10 | 0 |  |
| `marina.py` | 137 | 6 | line×62, case×14, ring×6, group×6, grid×4, duct×4, shift×1 |
| `pack.py` | 10 | 0 |  |
| `paths.py` | 36 | 0 |  |
| `sola.py` | 101 | 8 | grid×17, line×7, top×7, profile×3, shift×3, mesh×2, side×2, group×1 |
| `studio.py` | 20 | 2 | mesh×1, group×1 |
| `tools.py` | 50 | 9 | profile×3, mesh×2, grid×2, line×2, patch×1, group×1, shift×1, trace×1 |
| `wheels.py` | 55 | 2 | ring×6, grid×3, line×2, mesh×1, group×1 |

## Files on disk

| file | role | size | sha256 (16) |
| --- | --- | --- | --- |
| `SHA256SUMS.txt` | checksums | 3.2 kB | `1c557de4fdd2a7b7` |
| `01.png` | blueprint-sheet | 374.3 kB | `d764c594c4ee5681` |
| `02.png` | blueprint-sheet | 436.0 kB | `07aa4c147c79bbc3` |
| `Beauty.jpg` | render | 263.3 kB | `5650c13559b9f9ad` |
| `Brezza.jpg` | render | 609.2 kB | `df23e0d6ec2ef18c` |
| `Elevation.png` | blueprint-sheet | 77.8 kB | `cb78344a63240641` |
| `Marina.jpg` | render | 173.4 kB | `08ea70c7522b1c48` |
| `README.txt` | readme | 2.6 kB | `388e690018ec071f` |
| `Riviera.jpg` | render | 665.7 kB | `d96caf1cb9bbde8c` |
| `Sei.jpg` | render | 772.2 kB | `a2af4de3dd30026e` |
| `Sola-S06-II-Blueprints.pdf` | blueprint-pdf | 742.1 kB | `f86e26ff802f8c71` |
| `Sola-S06-II-Source.zip` | source-zip | 3.48 MB | `d09df411b9108ccc` |
| `Sola-S06-II-Studio.html` | studio-html | 14.34 MB | `e93046fdb92dfa1a` |
| `Sola-S06-II.blend` | blend-source | 2.15 MB | `6314e63c04f0296b` |
| `Sola-S06-II.glb` | glb-model | 20.93 MB | `19d651ac3e37cb91` |
| `cabin.py` | build-script | 7.8 kB | `743064a4bc40ac00` |
| `check.cjs` | validator | 1.8 kB | `318981a2c5eb3cfb` |
| `contact.py` | build-script | 1.2 kB | `f6eab366d29da13f` |
| `detail.py` | build-script | 7.0 kB | `34324d6cfbdecc1e` |
| `drawings.py` | build-script | 5.5 kB | `3b1b67f8fa128781` |
| `export.py` | build-script | 2.8 kB | `842c7b6948e0d773` |
| `hardware.py` | build-script | 1.2 kB | `b7c03d510ad5525c` |
| `inspectmodel.py` | build-script | 674 B | `d49285c024305112` |
| `layout.html` | studio-html | 230.9 kB | `0cfe9fae221074b2` |
| `licenses.txt` | licenses | 16.6 kB | `35f448fa19d7e8e9` |
| `marina.py` | build-script | 11.4 kB | `53bdf4b45a11d2e8` |
| `pack.py` | build-script | 993 B | `f17051ee9d2c91b8` |
| `paths.json` | viewer-src | 11.9 kB | `86e997f7b2e045b0` |
| `paths.py` | build-script | 1.5 kB | `627aaa9d35780627` |
| `raster.c` | shader-source | 619 B | `3218ef9838c151c0` |
| `sections.mjs` | other | 1.0 kB | `dda09281873045d0` |
| `sola.py` | build-script | 7.9 kB | `6b6fca30d5500dc3` |
| `studio.py` | build-script | 2.0 kB | `f17e91af85ecbd40` |
| `tools.py` | build-script | 3.5 kB | `6c4e0e6f278b3d2f` |
| `validate.cjs` | validator | 260 B | `5fb2cf4d22d89b98` |
| `verify.mjs` | validator | 1.3 kB | `cdfc28b500a23ed3` |
| `viewer.js` | viewer-src | 16.9 kB | `ca9d5e57440e5bf7` |
| `wheels.py` | build-script | 4.4 kB | `36a1be4a62b9f1bc` |
| `package-lock.json` | package | 15.5 kB | `e5c11678849f37dd` |
| `package.json` | package | 148 B | `de0598cc1ba11b75` |

## Members inside the source zip (34)

`Sola/01.png`, `Sola/02.png`, `Sola/Beauty.jpg`, `Sola/Brezza.jpg`, `Sola/Elevation.png`, `Sola/Marina.jpg`, `Sola/README.txt`, `Sola/Riviera.jpg`, `Sola/Sei.jpg`, `Sola/cabin.py`, `Sola/check.cjs`, `Sola/contact.py`, `Sola/detail.py`, `Sola/drawings.py`, `Sola/export.py`, `Sola/hardware.py`, `Sola/inspectmodel.py`, `Sola/layout.html`, `Sola/licenses.txt`, `Sola/marina.py`, `Sola/pack.py`, `Sola/paths.json`, `Sola/paths.py`, `Sola/raster.c`, `Sola/sections.mjs`, `Sola/sola.py`, `Sola/studio.py`, `Sola/tools.py`, `Sola/validate.cjs`, `Sola/verify.mjs`, `Sola/viewer.js`, `Sola/wheels.py`, `package-lock.json`, `package.json`

## Blueprint sheet

- pages 2, page size [594.0, 420.0] mm (A2 = 594 × 420 mm)
- text is outlined/rasterised, so the PDF carries no extractable strings; the drawings are bitmap-embedded into the PDF by `drawings.py`

## Author's own documentation (verbatim, README.txt)

```text
SOLA S–06 II    /    VERDE MARINA    /    PROJECT RE:ENGINEER

Start with Sola-S06-II-Studio.html. A current WebGL 2 browser is required; no network is needed. Drag to orbit, pinch or scroll to zoom. Keys 1–8 select the main views. D opens the rear deck; 9 selects Flat-six and starts the cooling fan; S toggles the fan. W raises or stows the rear wind deflector. 0 selects the Breeze camera with the glass raised. M isolates the chassis. F shows illustrative airflow with the deck and deflector stowed. R switches between the studio and the fixed Riviera background with warmer lighting. Photo saves the current view as a clean JPEG (1920 pixels on its long side). In a restricted preview, open the downloaded HTML in a browser to save images or the GLB. Model specs offers the original animated Verde Marina GLB. Paint, photo effects, wheel spin and steering are Studio controls.

The two-seat spee
```
