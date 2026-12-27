# 09 · REGALIA L–08 — flagship saloon

*Python-only build (no Blender), 5 clips, exec suite*

- Archive: `Regalia-L08-Archive`
- Drive folder: `Car Design Studio — Project Archives`
- Files analysed: **28** on disk + **15** members inside the shipped source zip
- Checksums: 27/27 entries verified, 0 mismatches

## Model (GLB)

| metric | value |
| --- | --- |
| triangles | 618,566 |
| vertices | 532,092 |
| nodes / meshes | 462 / 243 |
| materials | 32 |
| animations | 5 |
| bounding box (m) | [5.2997, 1.9016, 1.8764] (x = length, y = height, z = width) |
| generator | `regalia-studio build.py` |
| extensions | KHR_materials_clearcoat, KHR_materials_emissive_strength |
| sha256 | `af9205a1e7dc144cc477037402ded571a8db6c1968529b888b2260e81ee4e083` |

**Animation clips** (hand-injected or Blender-exported):

| clip | duration (s) | channels | targets |
| --- | --- | --- | --- |
| Doors | 1.6 | 4 | `Door_FR.rotation`, `Door_FL.rotation`, `Door_RR.rotation`, `Door_RL.rotation` |
| Boot | 1.6 | 1 | `Boot.rotation` |
| Hood | 1.6 | 1 | `Hood.rotation` |
| Executive | 1.6 | 8 | `Seatback_RL.rotation`, `Seatback_RR.rotation`, `Footrest_RL.rotation`, `Footrest_RR.rotation`, `Table_FL.rotation`, `Table_FR.rotation` |
| Ride | 4.0 | 37 | `SprungBody.translation`, `Lower_FR.translation`, `Lower_FR.rotation`, `Lower_FR.scale`, `Upper_FR.translation`, `Upper_FR.rotation` |

**Material slots** (numeric prefix is a semantic tag the studio keys on):

| # | material | base colour | metallic | roughness | role cue |
| --- | --- | --- | --- | --- | --- |
| 01 | Regalia teal | [0.011, 0.089, 0.1] | 0.42 | 0.3 | primary paint / livery base |
| 02 | ivory two-tone | [0.8, 0.715, 0.56] | 0.06 | 0.32 |  |
| 03 | satin copper | [0.66, 0.3, 0.165] | 1.0 | 0.24 | tyre compound |
| 04 | bright metal | [0.86, 0.87, 0.88] | 1.0 | 0.15 |  |
| 05 | gloss black | [0.006, 0.008, 0.01] | 0.2 | 0.16 | glass |
| 06 | satin black | [0.013, 0.015, 0.017] | 0.1 | 0.62 |  |
| 07 | dark mesh | [0.1, 0.115, 0.125] | 0.85 | 0.34 |  |
| 08 | headlight LED | [0.82, 0.95, 1.0] | 0.0 | 0.3 | front lamp (emissive) |
| 08 | daytime light | [0.82, 0.95, 1.0] | 0.0 | 0.3 | front lamp (emissive) |
| 09 | tail light | [0.85, 0.012, 0.01] | 0.0 | 0.25 | rear lamp (emissive) |
| 10 | indicator amber | [0.75, 0.16, 0.02] | 0.0 | 0.2 |  |
| 11 | crystal | [0.9, 0.93, 0.96] | 0.55 | 0.05 | brake rotor |
| 12 | tyre | [0.012, 0.012, 0.013] | 0.0 | 0.83 |  |
| 13 | bronze blade | [0.66, 0.33, 0.2] | 1.0 | 0.22 |  |
| 13 | dark bronze | [0.15, 0.085, 0.06] | 1.0 | 0.3 |  |
| 14 | dark wheel | [0.03, 0.029, 0.03] | 0.8 | 0.36 |  |
| 14 | brake disc | [0.33, 0.34, 0.36] | 1.0 | 0.34 |  |
| 15 | cabin glass | [0.01, 0.022, 0.026] | 0.1 | 0.05 | visor / dark glass skin |
| 15 | panoramic glass | [0.004, 0.008, 0.011] | 0.2 | 0.05 | visor / dark glass skin |
| 16 | clear lens | [0.55, 0.66, 0.74] | 0.0 | 0.03 |  |
| 16 | smoked lens | [0.1, 0.06, 0.06] | 0.0 | 0.04 |  |
| 17 | ivory leather | [0.43, 0.345, 0.245] | 0.0 | 0.56 |  |
| 18 | dark teal leather | [0.014, 0.034, 0.038] | 0.0 | 0.58 |  |
| 19 | carpet | [0.016, 0.022, 0.024] | 0.0 | 0.95 |  |
| 20 | display | [0.004, 0.006, 0.008] | 0.1 | 0.1 |  |
| 21 | mirror glass | [0.8, 0.84, 0.87] | 1.0 | 0.03 |  |
| 25 | engine alloy | [0.4, 0.41, 0.43] | 1.0 | 0.38 | brake / airbrake LED |
| 26 | engine cover | [0.045, 0.05, 0.055] | 0.55 | 0.42 |  |
| 24 | ambient light | [0.02, 0.02, 0.02] | 0.0 | 0.4 |  |
| 27 | rear display | [0.01, 0.02, 0.03] | 0.1 | 0.25 |  |
| 28 | suspension steel | [0.3, 0.31, 0.33] | 0.9 | 0.42 |  |
| 14 | lamp housing | [0.2, 0.21, 0.22] | 0.9 | 0.3 |  |

**Heaviest instanced name stems**: `Wishbone_FR`×2, `Brace_FR`×2, `Wishbone_FL`×2, `Brace_FL`×2, `Wishbone_RR`×2, `Brace_RR`×2, `Wishbone_RL`×2, `Brace_RL`×2, `Regalia`×1, `SprungBody`×1, `Side_Right`×1, `Side_Left`×1

## Blender source

_No `.blend` shipped — this project is built without Blender (see scripts)._

## Studio runtime

| property | value |
| --- | --- |
| single-file size | 26.29 MB |
| embedded GLB payload | 10.03 MB gzip → 18.78 MB (4-lane byte interleave) |
| payload == shipped GLB | True |
| inlined artwork | 5 data-URIs, 8.98 B |
| CSS / inline JS | 223.8 kB / 692.4 kB |
| DOM ids | 53 |
| swatches / camera presets / inspect levels | 7 / 11 / 6 |

Feature flags detected in the bundle: `paint_swatches`, `ride_height`, `airflow_paths`, `xray_mechanical`, `steering`, `wheel_spin`, `glb_export`, `blueprint_modal`, `spec_sheet`, `orbit_controls`, `decompression_stream`, `pmrem_env`, `contact_shadow`, `reduced_motion`, `aria_live`

## Build scripts

| script | lines | defined functions | DSL calls |
| --- | --- | --- | --- |
| `build.py` | 415 | 25 | mesh×16, line×6, tube×6, patch×4, side×2 |
| `curves.py` | 101 | 4 |  |
| `gltf.py` | 55 | 1 | mesh×1 |
| `make_assets.py` | 65 | 2 |  |
| `pack.py` | 9 | 0 |  |
| `panels.py` | 257 | 17 | side×17, cut×2 |
| `paths.py` | 126 | 6 |  |
| `shapes.py` | 70 | 15 | tube×1 |
| `surface.py` | 162 | 17 | line×1, empty×1, C(×1 |

## Files on disk

| file | role | size | sha256 (16) |
| --- | --- | --- | --- |
| `01.png` | blueprint-sheet | 7.17 MB | `55e92f4ccd694dc4` |
| `02.png` | blueprint-sheet | 1.30 MB | `1a7e7afec01e1eb3` |
| `Beauty.jpg` | render | 169.3 kB | `a9285089b87a359f` |
| `Elevation.png` | blueprint-sheet | 334.5 kB | `4d7e752ee88e926a` |
| `Engine-Bay-Studio.jpg` | render | 85.6 kB | `2ada37350cac5cee` |
| `Engine-Bay.jpg` | render | 138.3 kB | `b7d1560147cb9dcd` |
| `README.txt` | readme | 2.7 kB | `f0239173951ff6f1` |
| `Regalia-Blueprints.pdf` | blueprint-pdf | 830.4 kB | `421d5bd914fc2a1b` |
| `Regalia-Source.zip` | source-zip | 216.1 kB | `23e9536804118248` |
| `Regalia-Studio.html` | studio-html | 26.29 MB | `aca73983d1cb67a0` |
| `Regalia.glb` | glb-model | 18.78 MB | `af9205a1e7dc144c` |
| `V12.jpg` | render | 41.5 kB | `f0ad8e885b9042cc` |
| `build.py` | build-script | 44.9 kB | `caf944787658ee2f` |
| `curves.py` | build-script | 6.2 kB | `6c91c8815ce33863` |
| `gltf.py` | build-script | 4.1 kB | `2c041d4fb83775a3` |
| `layout.html` | studio-html | 236.0 kB | `6c01cd8c9056eee1` |
| `licenses.txt` | licenses | 16.6 kB | `35f448fa19d7e8e9` |
| `make_assets.py` | build-script | 3.1 kB | `aa5812f479273fb4` |
| `pack.py` | build-script | 883 B | `75fb4a6f856c2fe7` |
| `panels.py` | build-script | 23.0 kB | `b1f0a8354ba55fbc` |
| `paths.json` | viewer-src | 3.6 kB | `9d3d745ae566f3ca` |
| `paths.py` | build-script | 6.3 kB | `89f13015eaa82e25` |
| `shapes.py` | build-script | 6.3 kB | `8bef884378367b77` |
| `surface.py` | build-script | 8.6 kB | `dcc99a944c304c1c` |
| `validate.mjs` | validator | 464 B | `3b1fa59b15ec090a` |
| `viewer.js` | viewer-src | 20.0 kB | `2adb6b7522ea1d0f` |
| `SHA256SUMS.txt` | checksums | 2.5 kB | `896545dd4c367b50` |
| `package.json` | package | 148 B | `de0598cc1ba11b75` |

## Members inside the source zip (15)

`build.py`, `curves.py`, `gltf.py`, `layout.html`, `licenses.txt`, `make_assets.py`, `pack.py`, `panels.py`, `paths.json`, `paths.json`, `paths.py`, `shapes.py`, `surface.py`, `validate.mjs`, `viewer.js`

## Blueprint sheet

- pages 6, page size [495.7, 270.9] mm (A2 = 594 × 420 mm)
- text is outlined/rasterised, so the PDF carries no extractable strings; the drawings are bitmap-embedded into the PDF by `drawings.py`

## Author's own documentation (verbatim, README.txt)

```text
REGALIA L-08 FLAGSHIP SALOON
===========================

One self-contained studio page plus the full source to rebuild everything.

FILES
  Regalia-Studio.html   The studio. Open it in any modern browser - the car,
                        studio lighting and all artwork are embedded in this
                        single file. No internet or server needed.
  Regalia.glb           The car model (glTF 2.0 binary), 5.295 m long,
                        2.044 m wide, 1.531 m high, 3.267 m wheelbase.
  Regalia-Blueprints.pdf  The source blueprint sheets this car was traced from.
  Regalia-Source.zip    Model + viewer source (same files, loose, alongside).
  Beauty.jpg / Elevation.png   Studio poster and side elevation renders.
  Engine-Bay.jpg / Engine-Bay-Studio.jpg / V12.jpg   Engine bay renders.
  01.png / 02.png       Blueprint sheets embedded in the studio's Blueprint view.
  viewer.js
```
