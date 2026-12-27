# 03 · The model contract (GLB)

Everything downstream — the studio, the airflow overlays, the drawings — depends on conventions baked
into the GLB. This is that contract, reconstructed from the 17 shipped models, `export.py`,
`model.py` and the viewers.

## Container facts

| property | value |
| --- | --- |
| format | glTF 2.0 binary (`glTF`, version 2), single JSON + single BIN chunk |
| generator | `Khronos glTF Blender I/O v5.1.20` (14 models), v5.1.18 (Tamarack), v5.3.43 (Tidewater), `regalia-studio build.py` (Regalia) |
| extensions | 14 models: `KHR_materials_clearcoat` + `KHR_materials_emissive_strength`; `Lumen C-05 II`: clearcoat only; `Tamarack`, `Tidewater`: + `KHR_materials_transmission / specular / ior` (Tidewater also `sheen`) — i.e. the two newest cars carry physically-transmissive glass, the rest fake it with a dark clearcoated surface |
| geometry | one mesh per node, ~1 primitive each, `POSITION / NORMAL / TEXCOORD_0`, mode 4 |
| textures | packed PNGs inside the BIN chunk (e.g. `RIFT` livery, `2x2 graphite twill`, `Silica grain`) |
| extras | enabled (`export_extras=True`) — custom properties survive export |
| scale | metres, glTF Y-up; **the Blender file is Z-up with the nose toward −X** |
| triangles | 166 262 (Tidewater) … 1 462 064 (Noctis III); 14.5 M across the collection |

`extras` are not decorative — they are the self-documentation of the rig:

```json
{ "name": "Wheel_FL",                 "extras": { "Roll axis": "local Y • radians" } }
{ "name": "AIR 01 nose to hood L",    "extras": { "Path": "01 nose to hood", "Ends": "Open / uncapped", "Skin mm": 3.0 } }
```

That is how a reader of the GLB alone can know which axis a wheel rolls about and that the airflow
ducts are uncapped, 3 mm skins.

## Material slots: a two-digit type system

Material names are `NN | human name` where `NN` is a semantic tag consumed by the runtime
(`01`/`15` paint, `08`/`09` lamps, `25` LED). Across the collection the tags recur:

| # | observed names | physical intent | runtime use |
| --- | --- | --- | --- |
| 01 | `RIFT • race base`, `<livery> base` | primary paint, textured livery | paint swatches + livery shader |
| 02 | `cavity base` | black interior cavities | — |
| 03 | `sport compound` | tyre rubber | — |
| 04 | `graphite twill` | carbon weave (textured) | — |
| 05 | `smoked sapphire` | glass | visor/glass skin |
| 06 | `turned alloy` | machined metal | — |
| 07 | `forged tungsten` | dark anodised metal | — |
| 08 | `ion DRL` | **emissive** front lamp | lights toggle, x-ray |
| 09 | `ruby light guide` | **emissive** rear lamp | lights toggle, x-ray |
| 10 | `ceramic teal` | accent ceramic | — |
| 11 | `ceramic rotor` | brake disc | — |
| 15 | `<livery> • visor base` | dark glass skin | second paint channel |
| 16/17 | `end plates`, `end trims` | aero furniture | mechanical layer |
| 18…24 | `ultraviolet`, `thermal bronze`, `shot peened`, `carbon satin`, `acid yellow`, `hot ceramic`, `satin carbon` | material accents | — |
| 25 | `airbrake LED` | brake/airbrake strip | emissive ramp with trim state |

430 material slots exist across 17 models (14 – 40 per car). The prefix is *not* an index: it is a
lookup key, and the viewer's regexes fail silently if it changes.

## Node naming: the rig vocabulary

The studio moves objects by name. The recurring vocabulary, by mechanism:

| purpose | node names seen | note |
| --- | --- | --- |
| wheels | `Wheel_FL/FR/RL/RR` | rotate about **local Y**, radians; calipers (`Monobloc caliper FL`…) stay fixed |
| body carrier | `SprungBody` (Strata), `Lift` (Forma) | shell, runners, spare, cockpit ride on it |
| active aero | `WingLift`, `WingBlade_L`, `WingBlade_R` | lift translates Z, blades rotate Y |
| covers | `ClamshellPivot` (Vesper), `HoodPivot` (Strata), `Cofano`, `Bonnet` | hinge axes documented per README |
| doors / glass | `setDoor`, `Door_*`, `Windshield`, `Rear saddle` | Regalia exposes all four doors |
| steering | `SteeringRoot` (Aeris II), `Volante` (Sola) | yoke/wheel pivot, drives front wheel yaw |
| suspension | `Upper_*`, `Lower_*`, `Coil_*` | 37-channel ride clip animates them |
| vents | `Vent_L`, `Vent_R` | pivot about X (Strata II) |
| airflow ducts | `AIR 01…05 …`, `Ram_*`, `Tip_rib*`, `Extractor*`, `Pressure_louvre*` | tagged with `Path`/`Ends`/`Skin mm` extras |
| engine | `V8`, `Ram_*`, `Radiator`, `Twin turbo`, `V12` | mechanical layer |

Two naming styles coexist: **space-separated human names** (`K04 • perforated quad shell`) and
**underscore rig names** (`WingBlade_L`). Instances are Blender-style `.001`, `.002` suffixes — e.g.
Noctis III has 1 873 nodes over 322 distinct stems, so the model is heavily instanced and the studio
addresses it only by stem prefix.

## The animation clips (23 across the collection)

Two different mechanisms produce the clips:

**(a) Blender-exported** (Forma, Regalia, and the newer multi-stage cars): a single long action baked
from the authoring timeline (`Forma 16 - Endurance service`, 20 s, 18 tracks; `Regalia` — 5 separate
clips of 1.6 s and a 4 s ride clip).

**(b) Hand-injected by `export.py`** (Vesper, Strata, Aeris II, Sola II, Lumen II, Noctis III,
Vane): the exporter is asked *not* to write animations, then this code appends them:

```python
times = track([k/12 for k in range(61)], 'SCALAR')          # 61 samples @ 12 Hz → 5.0 s
for label, names in [('Vector | Speed - Track - Airbrake', ['WingLift','WingBlade_L','WingBlade_R']),
                     ('V8 | Clamshell access', ['ClamshellPivot'])]:
    for n in names:
        rot = n != 'WingLift'
        for f in range(1, 122, 2):                          # Blender frames 1..121 step 2
            sc.frame_set(f)
            a = obj.rotation_euler.y * .5                   # half-angle
            v.extend([0, 0, -sin(a), cos(a)] if rot else [0, obj.location.z, 0])
        ...  # sampler: LINEAR, VEC4 for rotation / VEC3 for translation
```

Consequences worth knowing:

* the clips are **not** continuous with anything in the `.blend`; they are a sampled view of the rig,
* rotation is emitted as a quaternion built from `−Z` with a half-angle, i.e. the Blender Y rotation
  maps to glTF −Z because of the Y-up conversion — the sign matters,
* `min`/`max` are written only for `SCALAR` time accessors, which is legal but minimal,
* the runtime never *plays* them: it sets `action.time` from a UI parameter and reads the resulting
  transform (`act.time = ride; mixer.update(0)`).

Clip inventory highlights:

| model | clips | duration | channels |
| --- | --- | --- | --- |
| Forma P-16 / P-16 II | 1 (`… service`) | 20 s | 18 |
| Noctis G-12 III | V12 four revolutions / coachwork | 8 s | 37 + 3 |
| Strata X-03 / II | ride height (Stage/Dune/Transit) (+ engine access) | 4 s | 37 (+1) |
| Vane 02 II | KAIRO pit service | 14 s | 15 |
| Lumen C-05 II | ignition / coachwork | 7.958 s | 10 + 4 |
| Vesper K-04 II | wing trim / clamshell | 5 s | 3 + 1 |
| Aeris R-09 II | canopy / aero | 6 s | 7 + 3 |
| Sola S-06 II | deck / deflector / fan | 6 s | 7 + 1 + 1 |
| Regalia L-08 | doors, boot, hood, executive, ride | 1.6 / 4 s | 4/1/1/8/37 |

Models **without** clips (`Aeris R-09`, `Lumen C-05`, `Noctis G-12 II`, `Sola S-06`,
`Tamarack 62`, `Tidewater 63`) leave all motion to the studio, which is why their viewers manipulate
nodes directly (`openLid`, `makePivot`, `poseSusp`).

## Geometry statistics (full table in `MATRICES.md`)

| model | tris | verts | nodes | mats | bbox (m) |
| --- | --- | --- | --- | --- | --- |
| Vesper K-04 II | 832 440 | 481 305 | 688 | 22 | 4.80 × 1.50 × 2.12 |
| Vane 02 II | 851 324 | 481 022 | 1 034 | 25 | 4.32 × 1.59 × 2.15 |
| Aeris R-09 / II | 618 328 / 697 166 | 357 k / 404 k | 367 / 724 | 14 / 17 | 5.00 × 1.45 × 2.08 |
| Noctis G-12 II / III | 997 368 / 1 462 064 | 549 k / 798 k | 971 / 1 873 | 20 / 27 | 4.69 × 1.67 × 2.24 |
| Sola S-06 / II | 868 076 / 1 087 452 | 484 k / 604 k | 1 006 / 1 507 | 20 / 24 | 4.35 × 1.52 × 2.22 |
| Lumen C-05 / II | 991 112 / 990 556 | 540 k / 529 k | 1 030 / 1 408 | 22 / 26 | 4.44 × 1.53 × 2.21 |
| Strata X-03 / II | 941 992 / 1 018 524 | 550 k / 595 k | 1 252 / 1 568 | 24 | 4.67 × 2.56 × 2.34 |
| Forma P-16 / II | 834 160 / 853 300 | 496 k / 484 k | 1 378 / 1 320 | 35 / 40 | 5.00 × 1.52 × 2.09 |
| Regalia L-08 | 618 566 | 532 092 | 462 | 32 | 5.30 × 1.90 × 1.88 |
| Tidewater 63 | 166 262 | 113 008 | 175 | 29 | 2.01 × 1.63 × 4.64 |
| Tamarack 62 | 686 920 | 379 329 | 157 | 29 | 4.90 × 1.64 × 2.10 |

Two anomalies worth noting:

* **Tidewater's bounding box is rotated** (`2.01 × 1.63 × 4.64`): the model's length runs along Z, not
  X. It is the only car that breaks the `-X nose` convention in the export, and its studio therefore
  works with a different node/pivot set (`makePivot`, `ball`, `tube`).
* **Regalia carries many more vertices than triangles imply** (532 k verts / 619 k tris, 462 nodes for
  243 meshes): its hand-written exporter emits non-indexed, duplicated geometry rather than sharing
  vertices — the cost of not using Blender.

## What a rebuild must preserve

1. Material name prefixes `01`, `08`, `09`, `15`, `25` — otherwise paint, lamps and LED stop working.
2. Wheel node names `Wheel_FL/FR/RL/RR` and separate calipers — otherwise steering/spin breaks.
3. One mesh per node, node transforms authored in the rig — the studio assumes node-level animation.
4. Airflow duct objects named with the `AIR`/`Ram`/`Extractor` vocabulary and their `Path` extras —
   otherwise the x-ray layer and `paths.json` no longer correlate.
5. Empty collection `90 STUDIO` for anything that must not ship.
6. Total triangle budget ≈ 0.6 – 1.5 M: the largest studio (Noctis III, 27.9 MB of model) already
   produces an 18.5 MB HTML.
