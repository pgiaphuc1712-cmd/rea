# 04 · NOCTIS G–12 II — V12 GT

*Front-engine GT, cabin + trim*

- Archive: `Noctis-G12-II-Archive`
- Drive folder: `Car Design Studio — Project Archives`
- Files analysed: **36** on disk + **26** members inside the shipped source zip
- Checksums: 35/35 entries verified, 0 mismatches

## Model (GLB)

| metric | value |
| --- | --- |
| triangles | 997,368 |
| vertices | 548,860 |
| nodes / meshes | 971 / 967 |
| materials | 20 |
| animations | 0 |
| bounding box (m) | [4.6939, 1.6665, 2.242] (x = length, y = height, z = width) |
| generator | `Khronos glTF Blender I/O v5.1.20` |
| extensions | KHR_materials_clearcoat, KHR_materials_emissive_strength |
| sha256 | `2a8c9a83f455134b3cdfe2560b1ff914d566e1db09c9fd1ba711765e496cf33e` |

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
| 17 | espresso hide | [0.076, 0.023, 0.014] | 0.03 | 0.5 |  |
| 16 | saddle leather | [0.52, 0.181, 0.059] | 0.01 | 0.47 |  |
| 19 | linen thread | [0.83, 0.588, 0.314] | 0.04 | 0.53 |  |
| 20 | instruments | [0.94, 0.745, 0.44] | 0.1 | 0.24 |  |
| 21 | OLED | [0.19, 0.69, 0.92] | 0.08 | 0.21 |  |
| 03 | sport compound | [1.0, 1.0, 1.0] | 0.0 | 0.56 | tyre compound |
| 10 | ceramic bronze | [0.94, 0.39, 0.056] | 0.45 | 0.28 |  |
| 11 | ceramic rotor | [0.17, 0.17, 0.17] | 0.65 | 0.41 | brake rotor |

**Heaviest instanced name stems**: `Index`×186, `Fine lattice`×68, `Radiator fin`×61, `Machined ridge`×40, `Nav compass`×24, `Grille vane`×21, `Light vane`×20, `Flute`×20, `Titanium lug`×20, `Pedal grip`×18, `Pixel optic`×16, `Seat piping`×16

## Blender source

- container: **zstd** frames, header `BLENDER17-01v0501`, 1.91 MB on disk → **14.15 MB** uncompressed
- SDNA: 5225 names / 1131 types / 981 structs (132.9 kB)
- datablocks: objects 934, meshes 262, curves 662, materials 21, actions 0, collections 10, images 2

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
- `90   STUDIO  /  excluded from GLB`

All Blender files in this archive:

| file | header | uncompressed | objects | meshes | materials | actions |
| --- | --- | --- | --- | --- | --- | --- |
| `Noctis-G12-II.blend` | `BLENDER17-01v0501` | 14.15 MB | 934 | 262 | 21 | 0 |
| `Original.blend` | `BLENDER17-01v0501` | 8.22 MB | 369 | 143 | 14 | 0 |

## Studio runtime

| property | value |
| --- | --- |
| single-file size | 13.77 MB |
| embedded GLB payload | 8.68 MB gzip → 19.21 MB (4-lane byte interleave) |
| payload == shipped GLB | True |
| inlined artwork | 5 data-URIs, 0.98 B |
| CSS / inline JS | 220.1 kB / 652.2 kB |
| DOM ids | 35 |
| swatches / camera presets / inspect levels | 7 / 9 / 4 |

Feature flags detected in the bundle: `livery_shader`, `paint_swatches`, `ride_height`, `xray_mechanical`, `steering`, `wheel_spin`, `glb_export`, `blueprint_modal`, `spec_sheet`, `orbit_controls`, `decompression_stream`, `pmrem_env`, `contact_shadow`, `reduced_motion`, `aria_live`

## Build scripts

| script | lines | defined functions | DSL calls |
| --- | --- | --- | --- |
| `cabin.py` | 96 | 3 | line×35, grid×16, shift×3, group×2 |
| `canopy.py` | 35 | 2 | line×4, grid×3, profile×1, shift×1, top×1 |
| `drawings.py` | 44 | 7 | line×3 |
| `export.py` | 11 | 0 |  |
| `gt.py` | 74 | 7 | grid×13, shift×11, profile×5, top×5, side×4, line×3, mesh×1, group×1 |
| `inspectmodel.py` | 10 | 0 |  |
| `pack.py` | 7 | 0 |  |
| `sections.py` | 17 | 0 | empty×2 |
| `studio.py` | 20 | 2 | mesh×1, group×1 |
| `tools.py` | 50 | 9 | profile×3, mesh×2, grid×2, line×2, patch×1, group×1, shift×1, trace×1 |
| `trim.py` | 81 | 3 | line×15, trace×12, grid×7, patch×5, group×2, profile×1 |
| `wheels.py` | 55 | 2 | ring×6, grid×3, line×2, mesh×1, group×1 |

## Files on disk

| file | role | size | sha256 (16) |
| --- | --- | --- | --- |
| `01.png` | blueprint-sheet | 357.6 kB | `7d209c145da1b976` |
| `02.png` | blueprint-sheet | 370.0 kB | `d014a32ab6442dad` |
| `Beauty.jpg` | render | 161.8 kB | `e356161bb2101de9` |
| `Cabin.jpg` | render | 172.8 kB | `8fae9239bddf3bc9` |
| `Elevation.png` | blueprint-sheet | 81.5 kB | `67abbb358e48099d` |
| `Noctis-G12-II-Blueprints.pdf` | blueprint-pdf | 671.7 kB | `aa3e7c1999e436c3` |
| `Noctis-G12-II-Source.zip` | source-zip | 1.45 MB | `0aaac2dada212c50` |
| `Noctis-G12-II-Studio.html` | studio-html | 13.77 MB | `1c7ad77998a07ccd` |
| `Noctis-G12-II.blend` | blend-source | 1.91 MB | `e61600de9b11cb8c` |
| `Noctis-G12-II.glb` | glb-model | 19.21 MB | `2a8c9a83f455134b` |
| `Original.blend` | blend-source | 1.26 MB | `066d8d5a0d87d505` |
| `Original.jpg` | render | 157.5 kB | `caf4debc3b83f445` |
| `Original.zip` | source-zip | 1.19 MB | `fde5ab685dbf3dac` |
| `README.txt` | readme | 1.4 kB | `6d0fb59dc07a7ab3` |
| `Rear.jpg` | render | 155.6 kB | `4b6e137f876571d5` |
| `cabin.py` | build-script | 8.1 kB | `c456b921e53dadc2` |
| `canopy.py` | build-script | 2.1 kB | `752ea08362eb176f` |
| `check.cjs` | validator | 1.2 kB | `5beb7f3f40d993e2` |
| `drawings.py` | build-script | 5.4 kB | `84124bc8d4e78c2a` |
| `export.py` | build-script | 855 B | `1039df79f48a9305` |
| `gt.py` | build-script | 5.9 kB | `46b56d78d8e203e0` |
| `inspectmodel.py` | build-script | 676 B | `d4dfe04f3f0ef7f6` |
| `layout.html` | studio-html | 228.4 kB | `2f1a5cc888e35619` |
| `licenses.txt` | licenses | 16.6 kB | `35f448fa19d7e8e9` |
| `pack.py` | build-script | 743 B | `4d374c1d49096bf5` |
| `raster.c` | shader-source | 619 B | `3218ef9838c151c0` |
| `sections.py` | build-script | 1.3 kB | `0be2f52901af444e` |
| `studio.py` | build-script | 2.0 kB | `0f2e2539f5fa35f6` |
| `tools.py` | build-script | 3.5 kB | `d00870ba696304f3` |
| `trim.py` | build-script | 6.3 kB | `be85ae2f4f9f9ed2` |
| `validate.cjs` | validator | 262 B | `0339dcf9b879c065` |
| `viewer.js` | viewer-src | 12.0 kB | `597e4247426e5236` |
| `wheels.py` | build-script | 4.4 kB | `e424ded597d2f67c` |
| `SHA256SUMS.txt` | checksums | 3.0 kB | `44094282e46030ad` |
| `package-lock.json` | package | 15.5 kB | `e5c11678849f37dd` |
| `package.json` | package | 148 B | `de0598cc1ba11b75` |

## Members inside the source zip (26)

`01.png`, `02.png`, `Beauty.jpg`, `Cabin.jpg`, `Elevation.png`, `README.txt`, `Rear.jpg`, `cabin.py`, `canopy.py`, `check.cjs`, `dependencies/package.json`, `drawings.py`, `export.py`, `gt.py`, `inspectmodel.py`, `layout.html`, `licenses.txt`, `pack.py`, `raster.c`, `sections.py`, `studio.py`, `tools.py`, `trim.py`, `validate.cjs`, `viewer.js`, `wheels.py`

## Blueprint sheet

- pages 2, page size [594.0, 420.0] mm (A2 = 594 × 420 mm)
- text is outlined/rasterised, so the PDF carries no extractable strings; the drawings are bitmap-embedded into the PDF by `drawings.py`

## Author's own documentation (verbatim, README.txt)

```text
NOCTIS G–12    /    OXBLOOD    /    02

Open Noctis-G12-II-Studio.html offline in a WebGL2 browser. Drag to orbit, scroll or pinch to zoom, use 1–8 for cameras. The GLB download is the original oxblood model; other finishes, steering and rotation are viewer controls. Opening the Blender file does not require the scripts. It contains native subdivision surfaces, packed tire and graphite maps, curve detailing and a studio collection omitted from the GLB. Nose -X, metres, Z up. Rotate Wheel_FL / FR / RL / RR about local Y. Brake calipers are separate.

Two-seat design study. Use Cabin (8) to view the interior cutaway. Other presets restore the glazing and roof. Not an engine model or production CAD assembly. Inlet terminates at a radiator, and wing openings lead to the front arches. Straight path samples in sections.py are geometric checks, not CFD. The drawing is A2, 1:12.5 at full size.
```
