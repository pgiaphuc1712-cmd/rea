# 10 · TIDEWATER 63 — oval-track GT

*SVG-composed blueprints, minimal GLB (166 k tris)*

- Archive: `Tidewater-63-Archive`
- Drive folder: `Car Design Studio — Project Archives`
- Files analysed: **31** on disk + **0** members inside the shipped source zip
- Checksums: 29/29 entries verified, 0 mismatches

## Model (GLB)

| metric | value |
| --- | --- |
| triangles | 166,262 |
| vertices | 113,008 |
| nodes / meshes | 175 / 166 |
| materials | 29 |
| animations | 0 |
| bounding box (m) | [2.0088, 1.6264, 4.6392] (x = length, y = height, z = width) |
| generator | `Khronos glTF Blender I/O v5.3.43` |
| extensions | KHR_materials_clearcoat, KHR_materials_transmission, KHR_materials_emissive_strength, KHR_materials_specular, KHR_materials_ior, KHR_materials_sheen |
| sha256 | `050773f40ce24dd0c9ef9fce3a6e6ad1ffbd2870d489041b96ee2644b331a831` |

**Material slots** (numeric prefix is a semantic tag the studio keys on):

| # | material | base colour | metallic | roughness | role cue |
| --- | --- | --- | --- | --- | --- |
| Tr | Trim_GlossBlack | [0.006, 0.006, 0.007] | 0.0 | 0.1 |  |
| Tr | Trim_SatinBlack | [0.012, 0.012, 0.013] | 0.0 | 0.42 |  |
| Tr | Trim_MatteBlack | [0.008, 0.008, 0.009] | 0.0 | 0.78 |  |
| Da | Dash_Display | [0.01, 0.02, 0.02] | 0.0 | 0.2 |  |
| Ca | CarbonFibre_Clearcoat | [1.0, 1.0, 1.0] | 0.15 | 0.34 |  |
| Me | Metal_BrushedSteel | [0.56, 0.56, 0.57] | — | 0.3 |  |
| Fa | Fabric_BlackSuede | [0.014, 0.014, 0.016] | 0.0 | 0.92 |  |
| Pa | Paint_Tidewater_Clearcoat | [1.0, 1.0, 1.0] | — | — |  |
| Ca | CarbonFibre_Clearcoat | [1.0, 1.0, 1.0] | 0.15 | 0.34 |  |
| Gl | Glass_Tinted | [0.46, 0.52, 0.52] | 0.0 | 0.0 |  |
| Gl | Glass_CeramicFrit | [0.004, 0.004, 0.005] | 0.0 | 0.07 |  |
| Ex | Exhaust_HeatTintedSteel | [0.4, 0.33, 0.3] | — | 0.28 |  |
| Fa | Fabric_TowStrap | [0.6, 0.2, 0.06] | 0.0 | 0.8 |  |
| St | Structure_Black | [0.006, 0.006, 0.007] | 0.0 | 0.85 |  |
| Me | Metal_AnodisedCopper | [0.62, 0.25, 0.1] | — | 0.3 |  |
| Me | Metal_Chrome | [0.86, 0.87, 0.88] | — | 0.05 |  |
| Li | Light_White | [0.9, 0.95, 1.0] | 0.0 | 0.3 |  |
| Le | Lens_Clear | [0.96, 0.97, 0.98] | 0.0 | 0.0 |  |
| Le | Lens_Projector | [0.5, 0.56, 0.62] | — | 0.04 |  |
| Fa | Fabric_IvoryWebbing | [0.62, 0.56, 0.44] | 0.0 | 0.85 |  |
| Me | Metal_DarkSteel | [0.09, 0.09, 0.095] | — | 0.42 |  |
| Mi | Mirror_Glass | [0.9, 0.92, 0.93] | — | 0.01 |  |
| Li | Light_Red | [0.6, 0.01, 0.01] | 0.0 | 0.3 |  |
| Ca | Cage_PowdercoatGrey | [0.3, 0.32, 0.33] | 0.0 | 0.38 |  |
| Le | Lens_SmokedRed | [0.62, 0.1, 0.08] | 0.0 | 0.02 |  |
| Br | Brake_CaliperIvory | [0.8, 0.73, 0.58] | 0.0 | 0.32 |  |
| Br | Brake_Disc | [1.0, 1.0, 1.0] | — | — |  |
| Wh | Wheel_CopperSatin | [0.52, 0.215, 0.085] | — | 0.27 |  |
| Ty | Tyre_Rubber | [1.0, 1.0, 1.0] | — | — |  |

**Heaviest instanced name stems**: `BPillarTrim_L`×1, `BPillarTrim_R`×1, `BrakeDuct_L`×1, `BrakeDuct_Mesh_L`×1, `BrakeDuct_Mesh_R`×1, `BrakeDuct_R`×1, `CowlPanel`×1, `Dash_Display`×1, `Dash_DisplayHousing`×1, `Dash_SwitchPanel`×1, `Dash_Toggles`×1, `Dashboard`×1

## Blender source

_No `.blend` shipped — this project is built without Blender (see scripts)._

## Studio runtime

| property | value |
| --- | --- |
| single-file size | 9.76 MB |
| embedded GLB payload | 5.19 MB gzip → 7.01 MB (4-lane byte interleave) |
| payload == shipped GLB | True |
| inlined artwork | 5 data-URIs, 1.427 B |
| CSS / inline JS | 223.8 kB / 696.2 kB |
| DOM ids | 38 |
| swatches / camera presets / inspect levels | 6 / 10 / 5 |

Feature flags detected in the bundle: `livery_shader`, `paint_swatches`, `ride_height`, `airflow_paths`, `xray_mechanical`, `steering`, `wheel_spin`, `glb_export`, `blueprint_modal`, `spec_sheet`, `orbit_controls`, `decompression_stream`, `pmrem_env`, `contact_shadow`, `reduced_motion`, `aria_live`

## Build scripts

| script | lines | defined functions | DSL calls |
| --- | --- | --- | --- |
| `make_blueprint.py` | 271 | 6 | profile×1 |
| `make_blueprint_pdfs.py` | 111 | 2 |  |
| `make_layout.py` | 180 | 4 |  |
| `make_paths.py` | 55 | 5 |  |
| `pack.py` | 14 | 0 |  |

## Files on disk

| file | role | size | sha256 (16) |
| --- | --- | --- | --- |
| `SHA256SUMS.txt` | checksums | 3.0 kB | `e4794db28d84830d` |
| `01.png` | blueprint-sheet | 804.7 kB | `2735511d4f03bb21` |
| `02.png` | blueprint-sheet | 779.2 kB | `b5d0d326093fc4a4` |
| `README.txt` | readme | 4.8 kB | `48f849fcd298eed0` |
| `Tidewater-63-Blueprints.pdf` | blueprint-pdf | 1.53 MB | `4302bdffe1efa86e` |
| `Tidewater-63-Studio.html` | studio-html | 9.76 MB | `c4054b33a1412f04` |
| `Tidewater-63.glb` | glb-model | 7.01 MB | `050773f40ce24dd0` |
| `blueprint.svg` | vector-mark | 481.5 kB | `c2bac350d2bd86ab` |
| `front_dark.png` | image | 98.1 kB | `0fd0602c21e6aa83` |
| `metrics.json` | other | 1.2 kB | `48e5a6bf9e0433fd` |
| `plan_dark.png` | image | 110.9 kB | `acaea1271fa832fe` |
| `plan_ghost.png` | image | 106.6 kB | `2b77c57b77d4089b` |
| `rear_dark.png` | image | 48.2 kB | `0ca19741f47a4d49` |
| `side_dark.png` | image | 91.6 kB | `64aa864a9c86ed97` |
| `side_ghost.png` | image | 87.3 kB | `dacaaa73e221f6d4` |
| `side_light.png` | image | 90.9 kB | `f0b6152f7009a64e` |
| `blueprint2.svg` | vector-mark | 283.2 kB | `4ab0136f95ce4415` |
| `layout.html` | studio-html | 357.6 kB | `e5c93030f7c2648d` |
| `licenses.txt` | licenses | 16.6 kB | `35f448fa19d7e8e9` |
| `make_blueprint.py` | build-script | 17.6 kB | `58df1431ccec9e7e` |
| `make_blueprint_pdfs.py` | build-script | 4.4 kB | `16bf9ee78bb54954` |
| `make_layout.py` | build-script | 13.4 kB | `7be9006018118f3c` |
| `make_paths.py` | build-script | 3.1 kB | `b91698a0ff5d8afc` |
| `pack.py` | build-script | 983 B | `bf761c286509e307` |
| `paths.json` | viewer-src | 2.0 kB | `111800a6745c5b67` |
| `poster.png` | image | 321.4 kB | `cd1db3742b4db5fc` |
| `side.png` | image | 619.6 kB | `ccb5353220ddca24` |
| `side_elevation.svg` | vector-mark | 122.9 kB | `4c1595e7ebc5d032` |
| `top.png` | image | 385.8 kB | `fa15eede7667844e` |
| `viewer.js` | viewer-src | 28.2 kB | `5fddcebf72a77062` |
| `package.json` | package | 78 B | `d7a3a53cfb99568a` |

## Blueprint sheet

- pages 2, page size [594.0, 420.0] mm (A2 = 594 × 420 mm)
- text is outlined/rasterised, so the PDF carries no extractable strings; the drawings are bitmap-embedded into the PDF by `drawings.py`

## Author's own documentation (verbatim, README.txt)

```text
TIDEWATER 63 GT RACER
=====================

One self-contained studio page plus the source used to build it.

FILES
  Tidewater-63-Studio.html   The studio. Open it in any modern browser - the car,
                        studio lighting and all artwork are embedded in this
                        single file. No internet or server needed.
  Tidewater-63.glb           The car model (glTF 2.0 binary, unmodified original),
                        4.639 m long, 2.009 m wide, 1.302 m high, 2.790 m wheelbase.
  poster.png / side.png / top.png   Poster render and side/top elevations.
  blueprint.svg / blueprint/*.png   General-arrangement blueprint sheet and the projected
                              view tiles it is composed from.
  blueprint2.svg            Second sheet (Systems and channels): ghosted views with
                              airflow passage guides and passage-study notes.
```
