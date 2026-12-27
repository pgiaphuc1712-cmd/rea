# 03 · AERIS R–09 — SOLAR 09

*Single-seat electric track study, canopy*

- Archive: `Aeris-R09-Archive`
- Drive folder: `Car Design Studio — Project Archives`
- Files analysed: **38** on disk + **29** members inside the shipped source zip
- Checksums: 37/37 entries verified, 0 mismatches

## Model (GLB)

| metric | value |
| --- | --- |
| triangles | 618,328 |
| vertices | 357,311 |
| nodes / meshes | 367 / 363 |
| materials | 14 |
| animations | 0 |
| bounding box (m) | [5.0, 1.447, 2.0812] (x = length, y = height, z = width) |
| generator | `Khronos glTF Blender I/O v5.1.20` |
| extensions | KHR_materials_clearcoat, KHR_materials_emissive_strength |
| sha256 | `a4a16a18dc1f4af3f3c2a0523878525bb3f47923111084c1fd5b472648388a26` |

**Material slots** (numeric prefix is a semantic tag the studio keys on):

| # | material | base colour | metallic | roughness | role cue |
| --- | --- | --- | --- | --- | --- |
| 18 | Solar 09 | [1.0, 1.0, 1.0] | 0.25 | 0.34 |  |
| 07 | forged tungsten | [0.108, 0.126, 0.15] | 0.86 | 0.26 |  |
| 15 | solar tint | [0.026, 0.081, 0.088] | 0.23 | 0.12 | visor / dark glass skin |
| 04 | graphite twill | [1.0, 1.0, 1.0] | 0.35 | 0.31 |  |
| 02 | cavity | [0.004, 0.004, 0.004] | 0.1 | 0.47 |  |
| 01 | papaya satin | [1.0, 0.14, 0.009] | 0.46 | 0.27 | primary paint / livery base |
| 14 | suede | [0.019, 0.019, 0.019] | 0.0 | 0.74 |  |
| 10 | ceramic teal | [0.04, 0.78, 0.72] | 0.45 | 0.28 |  |
| 09 | ruby light guide | [1.0, 0.013, 0.005] | 0.2 | 0.21 | rear lamp (emissive) |
| 05 | smoked sapphire | [0.007, 0.014, 0.023] | 0.36 | 0.1 | glass |
| 08 | ion DRL | [0.13, 0.91, 1.0] | 0.15 | 0.19 | front lamp (emissive) |
| 06 | turned alloy | [0.42, 0.42, 0.42] | 0.89 | 0.24 |  |
| 03 | sport compound | [1.0, 1.0, 1.0] | 0.0 | 0.56 | tyre compound |
| 11 | ceramic rotor | [0.17, 0.17, 0.17] | 0.65 | 0.41 | brake rotor |

**Heaviest instanced name stems**: `Machined ridge`×48, `Titanium lug`×20, `Tunnel wishbone`×16, `Shift light`×13, `Engine vent`×12, `Arch extractor`×8, `Louvre edge`×8, `Tail cooling foil`×8, `Y00 • swept tine`×8, `Y01 • swept tine`×8, `Y02 • swept tine`×8, `Y03 • swept tine`×8

## Blender source

- container: **zstd** frames, header `BLENDER17-01v0501`, 1.52 MB on disk → **8.01 MB** uncompressed
- SDNA: 5225 names / 1131 types / 981 structs (132.9 kB)
- datablocks: objects 319, meshes 140, curves 169, materials 15, actions 0, collections 12, images 3

Collections (this is the layer system the studio mirrors):

- `01   MONOCOQUE / split spine`
- `02   CANOPY / central seat`
- `03   PONTOONS / quad arches`
- `04   PASSAGES / twin tunnels`
- `05   EMPENNAGE / fin and wing`
- `06   COCKPIT / seat 01`
- `07   SIGNATURE / optics`
- `11   WHEEL  /  FL`
- `12   WHEEL  /  FR`
- `13   WHEEL  /  RL`
- `14   WHEEL  /  RR`
- `90   STUDIO  /  excluded from GLB`

## Studio runtime

| property | value |
| --- | --- |
| single-file size | 12.88 MB |
| embedded GLB payload | 8.09 MB gzip → 14.22 MB (4-lane byte interleave) |
| payload == shipped GLB | False |
| inlined artwork | 4 data-URIs, 0.892 B |
| CSS / inline JS | 219.7 kB / 665.6 kB |
| DOM ids | 36 |
| swatches / camera presets / inspect levels | 7 / 8 / 4 |

Feature flags detected in the bundle: `livery_shader`, `paint_swatches`, `ride_height`, `airflow_paths`, `xray_mechanical`, `steering`, `wheel_spin`, `glb_export`, `blueprint_modal`, `spec_sheet`, `orbit_controls`, `decompression_stream`, `pmrem_env`, `contact_shadow`, `reduced_motion`, `aria_live`

## Build scripts

| script | lines | defined functions | DSL calls |
| --- | --- | --- | --- |
| `aeris.py` | 128 | 12 | grid×15, profile×7, line×5, group×5, ring×3, cut×3, C(×2, mesh×1 |
| `detail.py` | 60 | 1 | line×26, grid×3, shift×3, patch×2, group×2, trace×1, C(×1 |
| `drawings.py` | 45 | 7 | line×2 |
| `export.py` | 11 | 0 |  |
| `graphic.py` | 58 | 10 |  |
| `inspectmodel.py` | 10 | 0 |  |
| `pack.py` | 7 | 0 |  |
| `paint.py` | 18 | 1 |  |
| `profile.py` | 43 | 0 |  |
| `render.py` | 5 | 0 |  |
| `sections.py` | 15 | 0 | empty×2 |
| `studio.py` | 20 | 2 | mesh×1, group×1 |
| `tools.py` | 50 | 9 | profile×3, mesh×2, grid×2, line×2, patch×1, group×1, shift×1, trace×1 |
| `update.py` | 15 | 0 |  |
| `wheels.py` | 55 | 2 | ring×6, grid×3, line×2, mesh×1, group×1 |

## Files on disk

| file | role | size | sha256 (16) |
| --- | --- | --- | --- |
| `01.png` | blueprint-sheet | 339.3 kB | `a45a84f40e4a0c28` |
| `02.png` | blueprint-sheet | 365.3 kB | `a830e6de6b63e792` |
| `Aeris-Profile.svg` | vector-mark | 7.1 kB | `5b058c3d93f36486` |
| `Aeris-R09-Blueprints.pdf` | blueprint-pdf | 646.5 kB | `5efaabdbeac163de` |
| `Aeris-R09-Source.zip` | source-zip | 1.66 MB | `7b7087a76bbd08a4` |
| `Aeris-R09-Studio.html` | studio-html | 12.88 MB | `2e1521cc3fd7e3c3` |
| `Aeris-R09.blend` | blend-source | 1.52 MB | `e11de1b1ba702dc6` |
| `Aeris-R09.glb` | glb-model | 14.22 MB | `a4a16a18dc1f4af3` |
| `Beauty.jpg` | render | 178.6 kB | `832b75a444360658` |
| `Cockpit.jpg` | render | 235.1 kB | `0675f4e1e865a63b` |
| `README.txt` | readme | 1.9 kB | `ef47012af778000d` |
| `Solar.png` | image | 194.6 kB | `6669ec42ae0f59b5` |
| `Solar.svg` | vector-mark | 69.6 kB | `d45a76e4d80becd1` |
| `Specs.png` | image | 223.7 kB | `bfbbb17f6ede0837` |
| `Studio.jpg` | render | 200.1 kB | `660b8cb24cbf5d06` |
| `aeris.py` | build-script | 9.5 kB | `7ad320f14fdd4e11` |
| `check.cjs` | validator | 1.2 kB | `1f93817a03904fa1` |
| `detail.py` | build-script | 4.9 kB | `236fa236e40abc05` |
| `drawings.py` | build-script | 5.3 kB | `cb7bf42d03131de1` |
| `export.py` | build-script | 540 B | `43c29e9deb9e3ef9` |
| `graphic.py` | build-script | 4.4 kB | `359374d306c03d0b` |
| `inspectmodel.py` | build-script | 672 B | `f89a9aa2b6ac861d` |
| `layout.html` | studio-html | 237.6 kB | `97574fca96783059` |
| `licenses.txt` | licenses | 16.6 kB | `35f448fa19d7e8e9` |
| `pack.py` | build-script | 677 B | `6a577cb809bcf6bd` |
| `paint.py` | build-script | 1.1 kB | `9dc76dd5b8cb40b8` |
| `profile.py` | build-script | 6.9 kB | `3f2c60a63502f178` |
| `raster.c` | shader-source | 619 B | `3218ef9838c151c0` |
| `render.py` | build-script | 535 B | `e2d9c5d36d3d098e` |
| `sections.py` | build-script | 1.3 kB | `45601dac491aa404` |
| `studio.py` | build-script | 2.0 kB | `a61fc9993e23d1f6` |
| `tools.py` | build-script | 3.5 kB | `f40e62f9000f1fc1` |
| `update.py` | build-script | 5.9 kB | `dae02189ef4e3787` |
| `viewer.js` | viewer-src | 12.3 kB | `02b864af74ceeb5b` |
| `wheels.py` | build-script | 4.4 kB | `2ad455f7c0a42acb` |
| `SHA256SUMS.txt` | checksums | 3.1 kB | `204a95f8f10e779a` |
| `package-lock.json` | package | 15.5 kB | `e5c11678849f37dd` |
| `package.json` | package | 148 B | `de0598cc1ba11b75` |

## Members inside the source zip (29)

`01.png`, `02.png`, `Aeris-Profile.svg`, `Beauty.jpg`, `Cockpit.jpg`, `README.txt`, `Solar.png`, `Solar.svg`, `Studio.jpg`, `aeris.py`, `dependencies/package.json`, `detail.py`, `drawings.py`, `export.py`, `graphic.py`, `inspectmodel.py`, `layout.html`, `licenses.txt`, `pack.py`, `paint.py`, `profile.py`, `raster.c`, `render.py`, `sections.py`, `studio.py`, `tools.py`, `update.py`, `viewer.js`, `wheels.py`

## Blueprint sheet

- pages 2, page size [594.0, 420.0] mm (A2 = 594 × 420 mm)
- text is outlined/rasterised, so the PDF carries no extractable strings; the drawings are bitmap-embedded into the PDF by `drawings.py`

## Author's own documentation (verbatim, README.txt)

```text
AERIS R–09  |  SOLAR 09  |  TRACK STUDY

Start with Aeris-R09-Studio.html in a WebGL 2 browser. No network connection is needed. Choose Seat to raise the canopy and inspect the single seat. The canopy button toggles the glass. Drag to orbit and pinch/scroll to zoom. The layers control cycles the shaded study, X-ray and aerodynamic parts. Cyan path guides are illustrations, not flow results. The viewer adds steering, canopy motion and orbit controls; no baked animations are included in the GLB.

Aeris-R09.blend: Blender 5.1+, metre scale, +Z up, nose toward -X. Wheel_FL, FR, RL, RR are root empties. Rotate around Y for roll. The calipers stay fixed. The visor is a separate object called Bubble. The track livery is material 18, Solar 09. Images are packed. Solar.svg is the editable artwork with outlined marks; preserve canvas size when replacing the PNG.

Aeris-R09-Blueprints.pdf: derived
```
