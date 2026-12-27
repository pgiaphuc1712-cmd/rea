# 03 · AERIS R–09 II — SOLAR 09

*Second issue: yoke, twin rear motors, canopy + aero clips*

- Archive: `Aeris-R09-II-Archive`
- Drive folder: `Car Design Studio — Project Archives`
- Files analysed: **47** on disk + **41** members inside the shipped source zip
- Checksums: 46/46 entries verified, 0 mismatches

## Model (GLB)

| metric | value |
| --- | --- |
| triangles | 697,166 |
| vertices | 404,090 |
| nodes / meshes | 724 / 712 |
| materials | 17 |
| animations | 2 |
| bounding box (m) | [5.0, 1.4499, 2.0812] (x = length, y = height, z = width) |
| generator | `Khronos glTF Blender I/O v5.1.20` |
| extensions | KHR_materials_clearcoat, KHR_materials_emissive_strength |
| sha256 | `32f90e5d326709415b8fe3a5dd5afa1a7e57eea9a9fabe3a97e6931e27d8613d` |

**Animation clips** (hand-injected or Blender-exported):

| clip | duration (s) | channels | targets |
| --- | --- | --- | --- |
| Canopy | 6.0 | 7 | `Canopy.rotation`, `Sleeve-1.rotation`, `Sleeve1.rotation`, `Plunger-1.translation`, `Plunger-1.rotation`, `Plunger1.translation` |
| Aero | 6.0 | 3 | `ApexWing.translation`, `ApexWing.rotation`, `Carriage.translation` |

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
| 05 | smoked sapphire | [0.007, 0.014, 0.023] | 0.36 | 0.1 | glass |
| 08 | ion DRL | [0.13, 0.91, 1.0] | 0.15 | 0.19 | front lamp (emissive) |
| 10 | ceramic teal | [0.04, 0.78, 0.72] | 0.45 | 0.28 |  |
| 09 | ruby light guide | [1.0, 0.013, 0.005] | 0.2 | 0.21 | rear lamp (emissive) |
| 13 | amber metal | [1.0, 0.29, 0.035] | 0.68 | 0.23 |  |
| 06 | turned alloy | [0.42, 0.42, 0.42] | 0.89 | 0.24 |  |
| 12 | frost ceramic | [0.72, 0.81, 0.83] | 0.41 | 0.28 |  |
| 19 | telemetry | [1.0, 1.0, 1.0] | 0.0 | 0.42 |  |
| 03 | sport compound | [1.0, 1.0, 1.0] | 0.0 | 0.56 | tyre compound |
| 11 | ceramic rotor | [0.17, 0.17, 0.17] | 0.65 | 0.41 | brake rotor |

**Heaviest instanced name stems**: `Machined ridge`×48, `Drive cooling`×28, `Drive rib`×26, `Drive fastener`×24, `Yoke notch`×24, `Titanium lug`×20, `Tunnel wishbone`×16, `Drive cell`×16, `Drive bus`×16, `Drive boot`×14, `Shift light`×13, `Pilot switch`×12

## Blender source

- container: **zstd** frames, header `BLENDER17-01v0501`, 1.61 MB on disk → **10.01 MB** uncompressed
- SDNA: 5225 names / 1131 types / 981 structs (132.9 kB)
- datablocks: objects 676, meshes 185, curves 473, materials 18, actions 7, collections 17, images 4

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
- `20   ACCESS / forward canopy`
- `21   ACTIVE / telescopic mainplane`
- `22   PILOT / telemetry and restraint`
- `23   VECTOR / twin rear motors`
- `24   STEER / quick release`
- `90   STUDIO  /  excluded from GLB`

Actions: `ApexWingAction`, `CanopyAction`, `CarriageAction`, `Plunger-1Action`, `Plunger1Action`, `Sleeve-1Action`, `Sleeve1Action`

## Studio runtime

| property | value |
| --- | --- |
| single-file size | 13.75 MB |
| embedded GLB payload | 8.55 MB gzip → 15.91 MB (4-lane byte interleave) |
| payload == shipped GLB | False |
| inlined artwork | 4 data-URIs, 1.061 B |
| CSS / inline JS | 221.3 kB / 692.0 kB |
| DOM ids | 45 |
| swatches / camera presets / inspect levels | 7 / 10 / 5 |

Feature flags detected in the bundle: `livery_shader`, `paint_swatches`, `ride_height`, `airflow_paths`, `xray_mechanical`, `steering`, `wheel_spin`, `glb_export`, `blueprint_modal`, `spec_sheet`, `orbit_controls`, `decompression_stream`, `pmrem_env`, `contact_shadow`, `reduced_motion`, `aria_live`

## Build scripts

| script | lines | defined functions | DSL calls |
| --- | --- | --- | --- |
| `active.py` | 117 | 5 | line×48, case×11, ring×8, group×5, mesh×1, duct×1 |
| `aeris.py` | 128 | 12 | grid×16, profile×7, group×5, line×4, ring×3, cut×3, C(×2, mesh×1 |
| `contact.py` | 21 | 0 |  |
| `detail.py` | 59 | 1 | line×25, grid×3, shift×3, patch×2, group×2, trace×1, C(×1 |
| `drawings.py` | 45 | 7 | line×2 |
| `export.py` | 34 | 1 |  |
| `graphic.py` | 58 | 10 |  |
| `hardware.py` | 14 | 3 | mesh×1, grid×1, line×1, ring×1, duct×1, case×1 |
| `inspectmodel.py` | 10 | 0 |  |
| `pack.py` | 9 | 0 |  |
| `paint.py` | 22 | 1 |  |
| `paths.py` | 28 | 0 |  |
| `profile.py` | 43 | 0 |  |
| `render.py` | 5 | 0 |  |
| `studio.py` | 20 | 2 | mesh×1, group×1 |
| `tools.py` | 50 | 9 | profile×3, mesh×2, grid×2, line×2, patch×1, group×1, shift×1, trace×1 |
| `wheels.py` | 55 | 2 | ring×6, grid×3, line×2, mesh×1, group×1 |

## Files on disk

| file | role | size | sha256 (16) |
| --- | --- | --- | --- |
| `01.png` | blueprint-sheet | 369.4 kB | `eca9611efa372ffb` |
| `02.png` | blueprint-sheet | 404.6 kB | `5c6544a5e2b3834c` |
| `Aeris-Profile.svg` | vector-mark | 7.1 kB | `5b058c3d93f36486` |
| `Aeris-R09-II-Blueprints.pdf` | blueprint-pdf | 696.3 kB | `0d768a522ba363bb` |
| `Aeris-R09-II-Source.zip` | source-zip | 2.83 MB | `45d60e292e7ca6ba` |
| `Aeris-R09-II-Studio.html` | studio-html | 13.75 MB | `04efb6aa09ef07c2` |
| `Aeris-R09-II.blend` | blend-source | 1.61 MB | `c67d99960f427edb` |
| `Aeris-R09-II.glb` | glb-model | 15.91 MB | `32f90e5d32670941` |
| `Airbrake.jpg` | render | 301.2 kB | `701e634b08908d9e` |
| `Beauty.jpg` | render | 278.1 kB | `01ffdb8396bbb300` |
| `Canopy.jpg` | render | 258.6 kB | `6021d9aa8a9b774a` |
| `Cockpit.jpg` | render | 349.0 kB | `28f7b9087d8c837a` |
| `Pilot.jpg` | render | 271.7 kB | `b88a0452edfeef5e` |
| `README.txt` | readme | 2.1 kB | `fdd9e5bf86ca24b5` |
| `Solar.png` | image | 194.6 kB | `6669ec42ae0f59b5` |
| `Solar.svg` | vector-mark | 69.6 kB | `d45a76e4d80becd1` |
| `Specs.png` | image | 223.7 kB | `bfbbb17f6ede0837` |
| `Yoke.png` | image | 21.7 kB | `7c7d013f08487ace` |
| `active.py` | build-script | 9.7 kB | `159f9846f08eaf6c` |
| `aeris.py` | build-script | 9.6 kB | `e4b17953fa44324e` |
| `check.cjs` | validator | 1.6 kB | `c7734651281279f9` |
| `contact.py` | build-script | 1.3 kB | `cc768d380c10c262` |
| `detail.py` | build-script | 4.9 kB | `ebdaf2deefb06f30` |
| `drawings.py` | build-script | 5.3 kB | `5f43a05c4d5df306` |
| `export.py` | build-script | 2.4 kB | `14884b6e16f8f80a` |
| `graphic.py` | build-script | 4.4 kB | `359374d306c03d0b` |
| `hardware.py` | build-script | 1.2 kB | `b7c03d510ad5525c` |
| `inspectmodel.py` | build-script | 675 B | `08d7cf54a0393707` |
| `layout.html` | studio-html | 239.9 kB | `5c23770db66b3fc7` |
| `licenses.txt` | licenses | 16.6 kB | `35f448fa19d7e8e9` |
| `pack.py` | build-script | 835 B | `8566d4ed214e17b6` |
| `paint.py` | build-script | 1.3 kB | `75cd1755b2ab32e9` |
| `paths.json` | viewer-src | 8.3 kB | `39d2134f25d3dbde` |
| `paths.py` | build-script | 1.4 kB | `b26996db18b8832f` |
| `profile.py` | build-script | 6.9 kB | `3f2c60a63502f178` |
| `raster.c` | shader-source | 619 B | `3218ef9838c151c0` |
| `render.py` | build-script | 538 B | `deb9a21371228f2b` |
| `sections.mjs` | other | 1.0 kB | `8c6adb35de5744f4` |
| `studio.py` | build-script | 2.0 kB | `15c86dd847d81623` |
| `tools.py` | build-script | 3.5 kB | `f40e62f9000f1fc1` |
| `validate.cjs` | validator | 261 B | `30a2f0f33ad8f5fc` |
| `verify.mjs` | validator | 1.3 kB | `ce92ca7c3996b731` |
| `viewer.js` | viewer-src | 15.0 kB | `2a2fdb44baeedb96` |
| `wheels.py` | build-script | 4.4 kB | `2ad455f7c0a42acb` |
| `SHA256SUMS.txt` | checksums | 3.9 kB | `3a7b722c6fabba15` |
| `package-lock.json` | package | 15.5 kB | `e5c11678849f37dd` |
| `package.json` | package | 148 B | `de0598cc1ba11b75` |

## Members inside the source zip (41)

`Aeris/01.png`, `Aeris/02.png`, `Aeris/Aeris-Profile.svg`, `Aeris/Airbrake.jpg`, `Aeris/Beauty.jpg`, `Aeris/Canopy.jpg`, `Aeris/Cockpit.jpg`, `Aeris/Pilot.jpg`, `Aeris/README.txt`, `Aeris/Solar.png`, `Aeris/Solar.svg`, `Aeris/Specs.png`, `Aeris/Yoke.png`, `Aeris/active.py`, `Aeris/aeris.py`, `Aeris/check.cjs`, `Aeris/contact.py`, `Aeris/detail.py`, `Aeris/drawings.py`, `Aeris/export.py`, `Aeris/graphic.py`, `Aeris/hardware.py`, `Aeris/inspectmodel.py`, `Aeris/layout.html`, `Aeris/licenses.txt`, `Aeris/pack.py`, `Aeris/paint.py`, `Aeris/paths.json`, `Aeris/paths.py`, `Aeris/profile.py`, `Aeris/raster.c`, `Aeris/render.py`, `Aeris/sections.mjs`, `Aeris/studio.py`, `Aeris/tools.py`, `Aeris/validate.cjs`, `Aeris/verify.mjs`, `Aeris/viewer.js`, `Aeris/wheels.py`, `package-lock.json`, `package.json`

## Blueprint sheet

- pages 2, page size [594.0, 420.0] mm (A2 = 594 × 420 mm)
- text is outlined/rasterised, so the PDF carries no extractable strings; the drawings are bitmap-embedded into the PDF by `drawings.py`

## Author's own documentation (verbatim, README.txt)

```text
AERIS R–09 II   /   SOLAR 09   /   SINGLE-SEAT ELECTRIC TRACK STUDY

Open Aeris-R09-II-Studio.html offline in a WebGL 2 browser. All assets are embedded. Drag to orbit, pinch or scroll to zoom, Reset to return home. Try C for canopy, 7 for Seat, 8 for Pilot, 9 for Wing, H to cycle wing settings and F to trace the airflow paths. The wheel test steers the yoke as well as the front wheels. The dashboard is static artwork. The GLB download always gives the original Solar 09 model. Chassis isolates the twin rear motors, suspension, steering and actuator assemblies. Layers cycles Body, X-ray and Aero. Airflow restores Speed trim: the 32 ray-tested centerlines are illustrative geometry checks, not simulated air speeds, cooling or downforce.

Blender 5.1+, metres, Z up, −X forward. Packed textures. Four Wheel_FL, FR, RL, RR roots rotate about local Y. Calipers are separate. SteeringRoot is the y
```
