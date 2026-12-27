# 01 · VESPER K–04 II — RIFT

*Active-aero twin-turbo V8 concept, rear clamshell*

- Archive: `Vesper-K04-II-Archive`
- Drive folder: `Car Design Studio — Project Archives`
- Files analysed: **38** on disk + **32** members inside the shipped source zip
- Checksums: 37/37 entries verified, 0 mismatches

## Model (GLB)

| metric | value |
| --- | --- |
| triangles | 832,440 |
| vertices | 481,305 |
| nodes / meshes | 688 / 682 |
| materials | 22 |
| animations | 2 |
| bounding box (m) | [4.7998, 1.495, 2.124] (x = length, y = height, z = width) |
| generator | `Khronos glTF Blender I/O v5.1.20` |
| extensions | KHR_materials_clearcoat, KHR_materials_emissive_strength |
| sha256 | `14372d1ad6c53dba3fb4e991124032a26bcb22ffc8c5f13f5fe1139c133ee621` |

**Animation clips** (hand-injected or Blender-exported):

| clip | duration (s) | channels | targets |
| --- | --- | --- | --- |
| Vector | Speed - Track - Airbrake | 5 | 3 | `WingLift.translation`, `WingBlade_L.rotation`, `WingBlade_R.rotation` |
| V8 | Clamshell access | 5 | 1 | `ClamshellPivot.rotation` |

**Material slots** (numeric prefix is a semantic tag the studio keys on):

| # | material | base colour | metallic | roughness | role cue |
| --- | --- | --- | --- | --- | --- |
| 01 | RIFT • race | [1.0, 1.0, 1.0] | 0.15 | 0.31 | primary paint / livery base |
| 02 | cavity | [0.004, 0.004, 0.004] | 0.1 | 0.47 |  |
| 15 | RIFT • visor | [1.0, 1.0, 1.0] | 0.21 | 0.2 | visor / dark glass skin |
| 05 | smoked sapphire | [0.007, 0.014, 0.023] | 0.36 | 0.1 | glass |
| 07 | forged tungsten | [0.082, 0.072, 0.126] | 0.78 | 0.31 |  |
| 16 | end plates | [0.63, 1.0, 0.001] | 0.25 | 0.26 |  |
| 04 | graphite twill | [1.0, 1.0, 1.0] | 0.35 | 0.31 |  |
| 06 | turned alloy | [0.42, 0.42, 0.42] | 0.89 | 0.24 |  |
| 17 | end trims | [0.007, 0.009, 0.025] | 0.39 | 0.32 |  |
| 10 | ceramic teal | [0.63, 1.0, 0.001] | 0.35 | 0.32 |  |
| 08 | ion DRL | [0.13, 0.91, 1.0] | 0.15 | 0.19 | front lamp (emissive) |
| 09 | ruby light guide | [1.0, 0.013, 0.005] | 0.2 | 0.21 | rear lamp (emissive) |
| 03 | sport compound | [1.0, 1.0, 1.0] | 0.0 | 0.56 | tyre compound |
| 11 | ceramic rotor | [0.17, 0.17, 0.17] | 0.65 | 0.41 | brake rotor |
| 21 | carbon satin | [0.012, 0.009, 0.024] | 0.39 | 0.33 |  |
| 24 | satin carbon | [0.027, 0.031, 0.046] | 0.42 | 0.29 |  |
| 22 | acid yellow | [0.686, 1.0, 0.008] | 0.23 | 0.31 |  |
| 23 | hot ceramic | [0.153, 0.136, 0.16] | 0.87 | 0.3 |  |
| 18 | ultraviolet | [0.19, 0.013, 0.72] | 0.48 | 0.27 |  |
| 20 | shot peened | [0.54, 0.54, 0.54] | 0.74 | 0.34 |  |
| 19 | thermal bronze | [0.48, 0.218, 0.112] | 0.85 | 0.25 |  |
| 25 | airbrake LED | [0.97, 0.001, 0.005] | 0.1 | 0.26 | brake / airbrake LED |

**Heaviest instanced name stems**: `Machined ridge`×56, `Wing brake`×24, `Radiator fin L`×21, `Radiator fin R`×21, `Titanium lug`×20, `V8 torx`×16, `Cooler tube L`×13, `Cooler tube R`×13, `Deck intake vane`×12, `V8 heat shield rib`×12, `Matrix lens`×8, `Y00 • swept tine`×8

## Blender source

- container: **zstd** frames, header `BLENDER17-01v0501`, 1.78 MB on disk → **10.59 MB** uncompressed
- SDNA: 5225 names / 1131 types / 981 structs (132.9 kB)
- datablocks: objects 634, meshes 310, curves 311, materials 21, actions 5, collections 16, images 3

Collections (this is the layer system the studio mirrors):

- `01   SURFACES  /  main shell`
- `02   GLASS  /  panorama`
- `03   AERO  /  sill blades & arches`
- `04   OPTICS  /  lamps & intakes`
- `05   PORTS / L`
- `05   PORTS / R`
- `06   AIR / L / frontal bypass`
- `06   AIR / R / frontal bypass`
- `07   AIR / L / flank bypass`
- `07   AIR / R / flank bypass`
- `08   AIR / Venturi floor`
- `11   WHEEL  /  FL`
- `12   WHEEL  /  FR`
- `13   WHEEL  /  RL`
- `14   WHEEL  /  RR`
- `90   STUDIO  /  excluded from GLB`

Actions: `25 | airbrake LEDAction`, `ClamshellPivotAction`, `WingBlade_LAction`, `WingBlade_RAction`, `WingLiftAction`

All Blender files in this archive:

| file | header | uncompressed | objects | meshes | materials | actions |
| --- | --- | --- | --- | --- | --- | --- |
| `Vesper-K04-II.blend` | `BLENDER17-01v0501` | 10.59 MB | 634 | 310 | 21 | 5 |
| `Vesper-RIFT.blend` | `BLENDER17-01v0501` | 8.68 MB | 350 | 217 | 13 | 0 |

## Studio runtime

| property | value |
| --- | --- |
| single-file size | 14.26 MB |
| embedded GLB payload | 8.77 MB gzip → 18.87 MB (4-lane byte interleave) |
| payload == shipped GLB | True |
| inlined artwork | 5 data-URIs, 1.218 B |
| CSS / inline JS | 222.4 kB / 699.2 kB |
| DOM ids | 45 |
| swatches / camera presets / inspect levels | 7 / 11 / 6 |

Feature flags detected in the bundle: `livery_shader`, `paint_swatches`, `ride_height`, `clamshell`, `airflow_paths`, `xray_mechanical`, `steering`, `wheel_spin`, `glb_export`, `blueprint_modal`, `spec_sheet`, `orbit_controls`, `decompression_stream`, `pmrem_env`, `contact_shadow`, `reduced_motion`, `aria_live`

## Build scripts

| script | lines | defined functions | DSL calls |
| --- | --- | --- | --- |
| `air.py` | 107 | 9 | grid×13, duct×5, top×5, group×4, mesh×2, line×2, grille×2, X(×1 |
| `clear.py` | 15 | 0 |  |
| `drawings.py` | 44 | 7 | line×3 |
| `export.py` | 28 | 1 |  |
| `inspectmodel.py` | 10 | 0 |  |
| `k04.py` | 244 | 20 | grid×15, trace×14, top×12, shift×10, side×9, line×8, profile×8, ring×6, group×6, X(×6, mesh×5, patch×5, cut×4, arch×3, cap×2 |
| `model.py` | 220 | 21 | line×34, C(×11, ring×10, tube×9, case×9, top×8, surface×7, profile×7, cut×6, grid×5, duct×5, child×5, group×5, wp×5, mesh×3, empty×3, shift×3, trace×3, X(×3, cap×2, grille×2, patch×1, arch×1, side×1 |
| `pack.py` | 9 | 0 |  |
| `probes.py` | 31 | 1 |  |
| `sections.py` | 13 | 0 | empty×2 |

## Files on disk

| file | role | size | sha256 (16) |
| --- | --- | --- | --- |
| `SHA256SUMS.txt` | checksums | 3.2 kB | `e163dabe18631d09` |
| `01.png` | blueprint-sheet | 304.5 kB | `e27e7c757e108c2b` |
| `02.png` | blueprint-sheet | 351.3 kB | `c2f4c891e3dbbf77` |
| `Airbrake.jpg` | render | 362.9 kB | `9a5e37c41860abac` |
| `Beauty.jpg` | render | 490.0 kB | `10ba3370df07fcef` |
| `Clamshell.jpg` | render | 458.1 kB | `80f7a0006367a90e` |
| `Elevation.png` | blueprint-sheet | 64.2 kB | `57e0c25c4d6ee6f2` |
| `Engine.jpg` | render | 534.1 kB | `d4d76297f8435b38` |
| `README.txt` | readme | 2.5 kB | `3d7b9a62339f00ec` |
| `RIFT.jpg` | render | 119.8 kB | `e1e16a639d1bb0d9` |
| `RIFT.png` | image | 254.4 kB | `b6e37e4812a41167` |
| `RIFT.svg` | vector-mark | 83.6 kB | `20cfc6b06df3fcc5` |
| `Vesper-K04-II-Blueprints.pdf` | blueprint-pdf | 627.5 kB | `c92834b129796e70` |
| `Vesper-K04-II-Source.zip` | source-zip | 4.64 MB | `27c2bc3331cea483` |
| `Vesper-K04-II-Studio.html` | studio-html | 14.26 MB | `523f6d2dbac443d1` |
| `Vesper-K04-II.blend` | blend-source | 1.78 MB | `1edfa7aa581af060` |
| `Vesper-K04-II.glb` | glb-model | 18.87 MB | `14372d1ad6c53dba` |
| `Vesper-RIFT.blend` | blend-source | 1.59 MB | `9f793eaa2415147e` |
| `air.py` | build-script | 7.3 kB | `d8a76ea8f2b6c5f5` |
| `check.cjs` | validator | 1.7 kB | `55733ecfe36ce961` |
| `clear.py` | build-script | 971 B | `6fc1c968c7db31a2` |
| `drawings.py` | build-script | 5.4 kB | `8f56656c90cf5afc` |
| `export.py` | build-script | 2.1 kB | `889e346c9dec7641` |
| `inspectmodel.py` | build-script | 676 B | `27e4e5289faa4f95` |
| `k04.py` | build-script | 17.4 kB | `24c02832fe464b67` |
| `layout.html` | studio-html | 231.9 kB | `33f0e696ff7e93af` |
| `licenses.txt` | licenses | 16.6 kB | `35f448fa19d7e8e9` |
| `model.py` | build-script | 16.7 kB | `9644652a1323b4ad` |
| `pack.py` | build-script | 895 B | `7abebe99060493cd` |
| `paths.json` | viewer-src | 14.5 kB | `c7c249e7d1a44d20` |
| `probes.py` | build-script | 1.8 kB | `2ebf980c6db2d5af` |
| `raster.c` | shader-source | 619 B | `3218ef9838c151c0` |
| `sections.py` | build-script | 1.1 kB | `cda62191e257ad74` |
| `validate.cjs` | validator | 262 B | `7ce1944aa629a1ff` |
| `verify.mjs` | validator | 1.4 kB | `6df45ad0ccb8646f` |
| `viewer.js` | viewer-src | 16.5 kB | `20888c963709c169` |
| `package-lock.json` | package | 15.5 kB | `e5c11678849f37dd` |
| `package.json` | package | 148 B | `de0598cc1ba11b75` |

## Members inside the source zip (32)

`Vesper/01.png`, `Vesper/02.png`, `Vesper/Airbrake.jpg`, `Vesper/Beauty.jpg`, `Vesper/Clamshell.jpg`, `Vesper/Elevation.png`, `Vesper/Engine.jpg`, `Vesper/README.txt`, `Vesper/RIFT.jpg`, `Vesper/RIFT.png`, `Vesper/RIFT.svg`, `Vesper/Vesper-RIFT.blend`, `Vesper/air.py`, `Vesper/check.cjs`, `Vesper/clear.py`, `Vesper/drawings.py`, `Vesper/export.py`, `Vesper/inspectmodel.py`, `Vesper/k04.py`, `Vesper/layout.html`, `Vesper/licenses.txt`, `Vesper/model.py`, `Vesper/pack.py`, `Vesper/paths.json`, `Vesper/probes.py`, `Vesper/raster.c`, `Vesper/sections.py`, `Vesper/validate.cjs`, `Vesper/verify.mjs`, `Vesper/viewer.js`, `package-lock.json`, `package.json`

## Blueprint sheet

- pages 2, page size [594.0, 420.0] mm (A2 = 594 × 420 mm)
- text is outlined/rasterised, so the PDF carries no extractable strings; the drawings are bitmap-embedded into the PDF by `drawings.py`

## Author's own documentation (verbatim, README.txt)

```text
VESPER K–04 II  /  RIFT 04   •   Active aero and twin turbo concept
Original RIFT project preserved separately. Extract before use. Open Vesper-K04-II-Studio.html in a current WebGL 2 browser (offline, no server needed).

B  Rear clamshell, 62 degrees. Engine preset opens the cover.
W  Wing close-up and automatic deployment of Airbrake.
H  Cycle wing modes. Speed 0 mm/0°, Track 82 mm/10°, Airbrake 143 mm/43°. Angles are relative to the starting profile. Steering wheel tool also selects trim and operates the wheel test.
F  Illustrative airflow. Select a legend chip to isolate a system. The deck closes so the dual inlet openings line up with the induction trumpets. Air lines are guides and drawn over the car for visibility, not fluid simulation or sealing verification. The brake duct and wheelhouse outlet are separate paths. Engine, suspension and aero performance are not simulated. The da
```
