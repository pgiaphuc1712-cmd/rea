# 08 · FORMA P–16 — Endurance

*Endurance prototype, 20 s baked service animation (18 tracks)*

- Archive: `Forma-P16-Archive`
- Drive folder: `Car Design Studio — Project Archives`
- Files analysed: **23** on disk + **69** members inside the shipped source zip
- Checksums: none shipped

## Model (GLB)

| metric | value |
| --- | --- |
| triangles | 834,160 |
| vertices | 495,734 |
| nodes / meshes | 1378 / 1358 |
| materials | 35 |
| animations | 1 |
| bounding box (m) | [5.002, 1.5219, 2.0918] (x = length, y = height, z = width) |
| generator | `Khronos glTF Blender I/O v5.1.20` |
| extensions | KHR_materials_clearcoat, KHR_materials_emissive_strength |
| sha256 | `b82bc2dd2d1f20bf4060d6af958663b771c814f8ea887ac0b9e50c18bd5872bb` |

**Animation clips** (hand-injected or Blender-exported):

| clip | duration (s) | channels | targets |
| --- | --- | --- | --- |
| Forma 16 - Endurance service | 20.0 | 18 | `Lift.translation`, `Feet.translation`, `Fore.translation`, `Aft.translation`, `DoorL.rotation`, `DoorR.rotation` |

**Material slots** (numeric prefix is a semantic tag the studio keys on):

| # | material | base colour | metallic | roughness | role cue |
| --- | --- | --- | --- | --- | --- |
| 07 | forged tungsten | [0.108, 0.126, 0.15] | 0.86 | 0.26 |  |
| In |  midnight | [0.008, 0.013, 0.027] | 0.32 | 0.31 |  |
| Fi | | corsa | [1.0, 0.032, 0.009] | 0.28 | 0.26 |  |
| Go | | film | [1.0, 0.36, 0.014] | 0.42 | 0.26 |  |
| 02 | cavity | [0.004, 0.004, 0.004] | 0.1 | 0.47 |  |
| 09 | ruby light guide | [1.0, 0.013, 0.005] | 0.2 | 0.21 | rear lamp (emissive) |
| Nu | r | electroluminescent | [0.76, 1.0, 0.95] | 0.0 | 0.31 |  |
| Mi | | pearl | [0.92, 0.9, 0.81] | 0.18 | 0.3 |  |
| Ga | t | reflector | [0.29, 0.003, 0.008] | 0.41 | 0.24 |  |
| 04 | graphite twill | [1.0, 1.0, 1.0] | 0.35 | 0.31 |  |
| 06 | turned alloy | [0.42, 0.42, 0.42] | 0.89 | 0.24 |  |
| Ga | t | optical cover | [0.41, 0.011, 0.013] | 0.12 | 0.13 |  |
| La | ate | windscreen | [0.028, 0.081, 0.116] | 0.0 | 0.09 |  |
| Fr | | edge black | [0.006, 0.009, 0.012] | 0.08 | 0.36 |  |
| La | ate | quarter | [0.028, 0.081, 0.116] | 0.0 | 0.09 |  |
| Vi |  | fused silica | [0.18, 0.34, 0.5] | 0.19 | 0.08 |  |
| La | | prism | [0.68, 0.91, 1.0] | 0.18 | 0.21 |  |
| Op |  | anodised | [0.018, 0.028, 0.044] | 0.78 | 0.18 |  |
| Op |  | ice blue glass | [0.048, 0.22, 0.35] | 0.48 | 0.09 |  |
| Ma | r | amber | [1.0, 0.15, 0.002] | 0.1 | 0.23 |  |
| 02 | cavity | [0.004, 0.004, 0.004] | 0.1 | 0.47 |  |
| 07 | forged tungsten | [0.108, 0.126, 0.15] | 0.86 | 0.26 |  |
| Go | | film | [1.0, 0.36, 0.014] | 0.42 | 0.26 |  |
| 11 | ceramic rotor | [0.17, 0.17, 0.17] | 0.65 | 0.41 | brake rotor |
| 06 | turned alloy | [0.42, 0.42, 0.42] | 0.89 | 0.24 |  |
| 03 | sport compound | [1.0, 1.0, 1.0] | 0.0 | 0.56 | tyre compound |
| Fi | | corsa | [1.0, 0.032, 0.009] | 0.28 | 0.26 |  |
| Mi | | pearl | [0.92, 0.9, 0.81] | 0.18 | 0.3 |  |
| In |  midnight | [0.008, 0.013, 0.027] | 0.32 | 0.31 |  |
| 04 | graphite twill | [1.0, 1.0, 1.0] | 0.35 | 0.31 |  |
| 05 | smoked sapphire | [0.007, 0.014, 0.023] | 0.36 | 0.1 | glass |
| Fi |  | harness red | [0.68, 0.016, 0.004] | 0.0 | 0.69 |  |
| Ma | r | amber | [1.0, 0.15, 0.002] | 0.1 | 0.23 |  |
| La | | prism | [0.68, 0.91, 1.0] | 0.18 | 0.21 |  |
| 09 | ruby light guide | [1.0, 0.013, 0.005] | 0.2 | 0.21 | rear lamp (emissive) |

**Heaviest instanced name stems**: `Tyre tick`×96, `Facet`×72, `Fin`×64, `Prism vane`×54, `Machined ridge`×48, `Radiator lattice`×34, `Flush pin`×24, `Bank bolt`×24, `AIR Gills louvre`×20, `AIR Gills tip`×20, `Rain diode`×20, `Titanium lug`×20

## Blender source

- container: **zstd** frames, header `BLENDER17-01v0501`, 2.60 MB on disk → **20.03 MB** uncompressed
- SDNA: 5225 names / 1131 types / 981 structs (132.9 kB)
- datablocks: objects 1326, meshes 469, curves 837, materials 24, actions 14, collections 4, images 2

Collections (this is the layer system the studio mirrors):

- `11   WHEEL  /  FL`
- `12   WHEEL  /  FR`
- `13   WHEEL  /  RL`
- `14   WHEEL  /  RR`

Actions: `AftAction`, `DoorLAction`, `DoorRAction`, `FeetAction`, `ForeAction`, `LiftAction`, `LockFLAction`, `LockFRAction`, `LockRLAction`, `LockRRAction`, `Wheel_FLAction`, `Wheel_FRAction`, `Wheel_RLAction`, `Wheel_RRAction`

## Studio runtime

| property | value |
| --- | --- |
| single-file size | 12.18 MB |
| embedded GLB payload | 6.89 MB gzip → 17.82 MB (4-lane byte interleave) |
| payload == shipped GLB | True |
| inlined artwork | 5 data-URIs, 1.477 B |
| CSS / inline JS | 206.0 kB / 787.3 kB |
| DOM ids | 1 |
| swatches / camera presets / inspect levels | 0 / 0 / 0 |

Feature flags detected in the bundle: `ride_height`, `clamshell`, `airflow_paths`, `xray_mechanical`, `steering`, `wheel_spin`, `glb_export`, `spec_sheet`, `orbit_controls`, `decompression_stream`, `pmrem_env`, `contact_shadow`, `reduced_motion`, `aria_live`

## Build scripts

## Files on disk

| file | role | size | sha256 (16) |
| --- | --- | --- | --- |
| `Airflow-16.jpg` | render | 222.9 kB | `d835ae04c2c191fd` |
| `Corsa-16.jpg` | render | 221.6 kB | `f9d9089f3e714345` |
| `Dark-16.jpg` | render | 302.0 kB | `0f06b5bdc63c4cd4` |
| `Dusk-16.jpg` | render | 426.2 kB | `09a58fdf135f7ca5` |
| `Factory-study.jpg` | render | 198.0 kB | `34589dd60bc403fd` |
| `Forma-P16-Blueprints.pdf` | blueprint-pdf | 731.2 kB | `cec7b3f119864021` |
| `Forma-P16-Source.zip` | source-zip | 1.67 MB | `750cb8511d740b17` |
| `Forma-P16-Studio.html` | studio-html | 12.18 MB | `ba3d741c6404708f` |
| `Forma-P16.blend` | blend-source | 2.60 MB | `ad6250f15e41a38c` |
| `Forma-P16.glb` | glb-model | 17.82 MB | `b82bc2dd2d1f20bf` |
| `Glass-16.jpg` | render | 336.5 kB | `7c4f8df1a9997b83` |
| `Glass-Night-16.jpg` | render | 367.1 kB | `edb8c303ce676122` |
| `Headlamp-16.jpg` | render | 341.7 kB | `d746d65fe96f289e` |
| `Lens-16.jpg` | render | 288.2 kB | `7b171983ce4afc65` |
| `Original-Day.jpg` | render | 558.4 kB | `104014c85bc925f0` |
| `Original-Motor.jpg` | render | 329.8 kB | `00630bea77485d3c` |
| `Original-Service.jpg` | render | 395.8 kB | `65a9316d312d66fd` |
| `Original-Source.zip` | source-zip | 1.30 MB | `1ea26b490872586f` |
| `README.txt` | readme | 4.3 kB | `de08f4e3dcb4f329` |
| `Scoop-16.jpg` | render | 196.7 kB | `a34c888617247aa7` |
| `Specs-mobile.jpg` | render | 59.4 kB | `91a5539fe11f8c61` |
| `Steer-16.jpg` | render | 426.8 kB | `78a365185327ec3d` |
| `Tail-16.jpg` | render | 212.9 kB | `a44e706510b5f4b4` |

## Members inside the source zip (69)

`Forma/01.png`, `Forma/02.png`, `Forma/Circuit.jpg`, `Forma/Day.jpg`, `Forma/Elevation.png`, `Forma/README.txt`, `Forma/aero_trim.py`, `Forma/airflow.py`, `Forma/build.sh`, `Forma/cell.py`, `Forma/check.cjs`, `Forma/contact.py`, `Forma/drawings.py`, `Forma/drive.py`, `Forma/ducts.json`, `Forma/export.py`, `Forma/forma.py`, `Forma/fuse.py`, `Forma/glass.js`, `Forma/glazing.py`, `Forma/hardware.py`, `Forma/induction.py`, `Forma/layout.html`, `Forma/licenses.txt`, `Forma/motion.py`, `Forma/optics.py`, `Forma/pack.py`, `Forma/paths.json`, `Forma/raster.c`, `Forma/refine.py`, `Forma/sculpt.py`, `Forma/sections.mjs`, `Forma/tail.py`, `Forma/tools.py`, `Forma/validate.cjs`, `Forma/vents.py`, `Forma/verify.mjs`, `Forma/viewer.js`, `Forma/wheels.py`, `package-lock.json`, `package.json`, `Forma/01.png`, `Forma/02.png`, `Forma/Circuit.jpg`, `Forma/Day.jpg`, `Forma/README.txt`, `Forma/build.sh`, `Forma/cell.py`, `Forma/check.cjs`, `Forma/contact.py`, `Forma/drawings.py`, `Forma/drive.py`, `Forma/export.py`, `Forma/forma.py`, `Forma/hardware.py`, `Forma/layout.html`, `Forma/licenses.txt`, `Forma/motion.py`, `Forma/pack.py`, `Forma/raster.c`, `Forma/refine.py`, `Forma/sections.mjs`, `Forma/tools.py`, `Forma/validate.cjs`, `Forma/verify.mjs`, `Forma/viewer.js`, `Forma/wheels.py`, `package-lock.json`, `package.json`

## Blueprint sheet

- pages 2, page size [594.0, 420.0] mm (A2 = 594 × 420 mm)
- text is outlined/rasterised, so the PDF carries no extractable strings; the drawings are bitmap-embedded into the PDF by `drawings.py`

## Author's own documentation (verbatim, README.txt)

```text
FORMA P–16   /   08     ENDURANCE PROTOTYPE   /   REVISION 05

Open Forma-P16-Studio.html in a current WebGL 2 browser. No server or internet required. If a preview blocks local downloads, save the HTML and open that copy. Start with the moon icon, then Service → Play. Pause at 10 s for both clamshells off. Drag to orbit and pinch or scroll to zoom. On slower devices playback may take longer than the nominal 20 seconds. Reset returns to the grid while preserving environment and paint.

G / Glass: windscreen close-up and adjustable tint. Factory returns to 23%. This is a visual control, not a measured light transmission value. Studio uses a view-dependent reflection shader. The exported Blender and GLB scenes use transparent materials at fixed tint. Side windows move with the doors.

N cycles studio > night > day. L lights. P plays/pauses. Use the slider in either direction. J lifts, W wi
```
