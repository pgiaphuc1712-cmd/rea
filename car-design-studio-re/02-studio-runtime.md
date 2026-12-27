# 02 · The studio runtime

Every `*-Studio.html` is an offline WebGL application. This document reverse-engineers the runtime
from `viewer.js` (14 – 30 lines of dense source per project, 16 – 30 KB), `layout.html` (the DOM +
CSS shell, 0.22 – 0.36 MB) and the generated bundles inside the HTML.

## File anatomy of one studio

Taking Vesper-K04-II (14.3 MB) as the reference:

| Region | Size | Contents |
| --- | --- | --- |
| `<style>` | ~150 KB | design system: Archivo / Manrope / system mono, CSS custom-property theming, dark "studio" palette, responsive dock/tools layout, print-safe contrast |
| DOM | ~80 KB | 73 identified elements: `header.top` (brand + `hood`/`flow`/`blueprint`/`info`), `nav.tools` (orbit, lights, lift, wheels, aero, wire, reset), `section#rigPanel` (heights, angle slider, centre/spin), `footer.dock` (6 paint swatches + 10 camera presets), `div#modal` (spec sheet + blueprint + `#levels` + `#exportRace`) |
| inlined art | 1.1 MB | `Beauty.jpg`, `Elevation.png`, `01.png`, `02.png` as `data:image/...;base64` (pack.py substitutes `src="ART"`) |
| `<script type="text/plain" id="data">` | 11.7 MB base64 | gzip(de-interleave4(GLB)) — 18.9 MB of model |
| `<script>` bundle | ~1.5 MB | esbuild-minified three.js r187 + GLTFLoader + OrbitControls + the app |
| appended licences | ~17 KB | `licenses.txt` (three.js MIT, fonts) copied verbatim after the script |

## Boot sequence (`launch()`)

```js
renderer  = WebGLRenderer{ alpha, antialias }         // ACESFilmic tone mapping, exposure 0.98
            setPixelRatio(min(devicePixelRatio, 1.65)) // phone-friendly clamp
scene/camera = PerspectiveCamera(30°, …) + OrbitControls
            enablePan=false, target=(0, 0.548, 0), minDistance=0.88,
            minPolarAngle=0.035, maxPolarAngle=π·0.965, autoRotateSpeed=1.3
environment = PMREMGenerator.fromScene(env)            // env = 7 hand-placed emissive planes
sun         = DirectionalLight(0xfffafa, 1.05) at (-3, 6, 2)
shadow      = 512×256 canvas, ctx.filter='blur(17px)', two blurred slabs + 4 corner blobs,
              CanvasTexture on a 5.95×3.45 plane at y = −0.003
payload     = atob(#data) → DecompressionStream('gzip') → de-interleave 4 lanes → GLTFLoader.parseAsync
```

Three details matter if you want to reproduce the look:

1. **There is no HDRI.** Lighting is a PMREM-filtered *scene of flat emissive rectangles* — a
   seven-plane softbox rig (floor bounce, two key strips, two side fills, top, back). That is why
   every car in the collection has the same studio-grey background and the same long specular
   streaks along the shoulder line.
2. **There is no shadow map.** The contact shadow is a canvas-generated PNG-like blur, drawn with
   `depthWrite:false` at 3 mm above the floor, and it is *hidden whenever the camera goes below the
   horizon* (`sh.visible = camera.position.y > 0`).
3. **The model download is the raw payload**, not a re-export: `#exportRace` builds a Blob from the
   same `ArrayBuffer` the loader consumed, so what the user downloads is the shipped GLB. Verified by
   running all 17 and hashing the download: **16 are byte-identical** to the `.glb` next to them.
   The exception is `Forma-P16-II`, which rebuilds the file with the applied finish kit (+2.09 MB,
   6 added `Scarlatto | …` materials, one added wrap texture) — see `07-render-verification.md`.

## Material conventions the runtime depends on

The runtime never asks "is this the body?" — it pattern-matches **material and node names**:

| Rule in `viewer.js` | Effect |
| --- | --- |
| `m.name.startsWith('01')` | paint skin A (livery-bearing): anisotropy 8, envMapIntensity 0.45, clearcoat 0.14 |
| `m.name.startsWith('15')` | visor / dark glass skin, separate `MeshPhysicalMaterial` |
| `m.name.startsWith('08')` / `('09')` | front / rear lamps → collected into `lamps`, driven by the Lights toggle |
| `m.name === '25 …'` (find) | brake LED — emissive ramps with the ride profile |
| `/^Wheel_[FR][LR]$|^Monobloc_caliper/` | wheel + caliper nodes → steering/rolling |
| `p.parent.name.startsWith('WingBlade')` | wing flaps → mechanical layer |
| `/^(V8|AIR|Actuator|Aero_flap|Wing_|Ram_|Tip_rib|Cooler|Radiator|Inlet_return|Extractor|Brake_inlet|Pressure_louvre|Outlet_guide|Hex_screen|Bay_)/` | mechanical/x-ray layer membership |

Semantic layer naming is the contract that makes one 16 KB viewer work on eleven different cars:
**the modeller names things so the runtime can stay generic.**

## The paint system (and the livery shader)

`paint(i)` swaps seven livery presets by writing `color`, `metalness` and `roughness` straight onto
the `01`/`15` materials. The Vesper "RIFT" livery is *not* a texture: `onBeforeCompile` injects a
`paintPos` varying and a `livery` uniform, then recolours fragments by **world-space banding**:

```glsl
float d = paintPos.z - 0.055;
if ((d < .078 && d > -.092) || paintPos.y < .235) diffuseColor.rgb = vec3(.006,.016,.045); // deep blue
if ((d > .104 && d < .146) || (paintPos.y > .24 && paintPos.y < .265)) diffuseColor.rgb = vec3(.99,.05,.004); // red rule
```

That is a two-stripe racing livery computed from geometry position — resolution-independent, no
UV work, and it survives any re-mesh. `stripe.value = +(i===5)` toggles it, so preset 6 is
"white with livery".

## Camera rig: a fitting solver, not magic numbers

`frame(i)` implements ten presets. For each it

1. takes a direction vector from a table of ten (`[-6.01,2.13,6.5] … [1.36,0.475,-0.84]`),
2. builds an orthonormal basis **around the car's bounding proxy** — five x stations × two sides ×
   three heights (8.9 m corners at ±2.4 m),
3. computes the distance at which every proxy point fits inside the visible area, using
   `focal = 0.5·h / tan(fov/2)` and the *reduced* area left over by the UI chrome
   (`getBoundingClientRect()` of `.dock`/`.top`),
4. adds per-view overrides for the tight detail shots (brake/wing/seat),
5. `camera.setViewOffset()` so the car is centred in the *visible* part of the canvas, not the canvas,
6. animates there with `smoothstep` over 560 ms, honouring `prefers-reduced-motion`.

Presets 8/9 also *drive* the model: `frame(8)` opens the clamshell, `frame(9)` sets Airbrake trim —
camera presets double as demo states.

## Mechanisms: clips used as parameters, not playback

The injected GLB clips have no meaning to the runtime's timeline. Instead:

```js
const act = mixer.clipAction(animations[0]); act.play(); act.paused = true;
function pose(){ act.time = ride; mixer.update(0); /* read WingLift.position.y, WingBlade_L rotation */ }
```

`ride` is eased toward `goal` (0 = Speed, 1 = Track, 2 = Airbrake) at 1.32 units/s, and the HUD reads
the *actual* transform (`Math.round(WingLift.position.y*1000) + ' mm / ' + angle + '°'`) so the
numbers are measured from the rig rather than from a table. The clamshell is not animated at all:
`hinge.rotation.z = 62° · smoothstep(hood)` over 1.12 units/s, matching the 62° in the README and in
the contact-check script.

## Airflow visualisation

`paths.json` holds polylines authored by `probes.py` in Blender coordinates. The runtime converts
each point `(x, y, z) → (x, z, −y)`, builds a `CurvePath` of `LineCurve3` segments, then per system:

* a static **rail**: `TubeGeometry(path, 96, 0.005, 6)`, `depthTest:false`, `renderOrder 12`,
* a moving **particle stream**: `InstancedMesh` of a 0.013 sphere, `n = ceil(length/0.172)` dots,
  marching at `0.49` units/s with `u = (t·0.49/len + (j+0.35)/n) % 1`, scaled `(0.81, 0.81, 1.76)`.

Six systems with fixed colours (`#0474ff` nose, `#00ac62` brakes, `#ff9600` gills, `#e62e41`
coolers, `#7645ff` turbo, `#00a7be` floor) are generated as legend chips at runtime from the same
arrays. Enabling airflow closes the deck so the inlet lips line up with the trumpets — the README is
explicit that these are *illustrative guides drawn over the car*, not a fluid solution.

## Layer / inspection system

`inspect(level)` with `0 = body`, `1 = x-ray`, `2 = mechanical`:

* builds a `ghost` material (`0x0f2942`, opacity 0.095, `depthWrite:false`) once,
* classifies every mesh by regex into "system" vs "body",
* body meshes get the ghost material in x-ray, are hidden in mechanical,
* wireframe is a per-part material toggle, badge text and `aria-pressed` states follow.

## Interaction & accessibility contract

* **Keyboard**: `1…9`/`0` presets, `B` clamshell, `F` airflow, `H` cycle wing trim, `W` wing view,
  arrows orbit; `Escape` closes modals before it closes panels; handlers bail while typing in inputs.
* **Pointer**: orbit with panning disabled, pinch/scroll zoom clamped 0.88 – 25 m.
* **State**: every toggle writes `aria-pressed`, `data-hint` (visible hint text) and `title`, and
  the modal restores focus to `document.activeElement` on close.
* **Motion**: all animation paths check `prefers-reduced-motion` and snap instead of easing.
* **Failure**: `launch().catch()` sets `body.offline` and replaces the message with
  "Open in a browser with WebGL 2 enabled" — the app degrades to a readable poster instead of a
  blank canvas.

## Feature matrix (what each studio actually exposes)

Counts come from the DOM: `swatches` = paint presets, `presets` = camera keys, `levels` = inspection
layers. "Detected features" come from the bundle (see `MATRICES.md` for the raw table).

| Studio | swatches | presets | levels | notable mechanisms |
| --- | --- | --- | --- | --- |
| Vesper K-04 II | 7 | 11 | 6 | wing trim 0/82/143 mm, clamshell 62°, brake LED ramp, 6 airflow systems |
| Vane 02 II | 7 | 10 | 5 | 14 s pit-service choreography (`prepare/service/command/resetPit`) |
| Aeris R-09 | 7 | 8 | 4 | canopy (`openLid`), steer yoke, no baked clips |
| Aeris R-09 II | 7 | 10 | 5 | canopy 57° + aero clip, yoke links steering, 32 ray-tested paths |
| Noctis G-12 II | 7 | 9 | 4 | cabin/trim isolation only (no clips in GLB) |
| Noctis G-12 III | 7 | 9 | 5 | V12 four-revolution crank, panels, measurement overlay (`measure`) |
| Sola S-06 | 7 | 9 | 4 | open speedster, no clips |
| Sola S-06 II | 7 | 9 | 5 | deck 64°, wind deflector 262 mm, cooling fan + particle spin |
| Lumen C-05 | 7 | 9 | 4 | twin pop-up headlight retract/raise clip |
| Lumen C-05 II | 7 | 11 | 6 | ignition sequence, coachwork clip, night mode, power/mechanics layers |
| Strata X-03 | 7 | 9 | 4 | ride height rig (Stage/Dune +90/Transit −70) |
| Strata X-03 II | 7 | 11 | 6 | adds 68° hood engine access, vent outlets, aim-vector layer |
| Forma P-16 | 6 | 10 | 5 | **second runtime**: menu, service playback, glass tint, wheel withdraw, photo export |
| Forma P-16 II | 6 | 10 | 5 | same runtime, Issue-06 tail lights, `editions` livery set |
| Regalia L-08 | 7 | 11 | 6 | four doors, boot, hood, executive suite, ride clip, seat camera |
| Tidewater 63 | 6 | 10 | 5 | generated layout, `makePivot/ball/tube` particle case |
| Tamarack 62 | 6 | 10 | 5 | identical runtime to Tidewater, bigger model |

## Second-generation runtime (Forma P-16 / P-16 II)

Forma does not share the 15-function core. Its viewer has 27 functions and a different model:
`menu`, `preset`, `showLayer`, `routeMode`, `reflectionMap`, `lighting`, `setMode`, `setRig`, `pit`,
`flex`, `finish`, `clearPane`, `endFlow`. Structurally:

* a **full-screen menu** with staged menu entries instead of a bottom dock,
* a **20 s baked animation** (`Forma 16 - Endurance service`, 18 tracks) played back with a scrub
  slider, stage snapping and "Service → Play" semantics,
* **view-dependent glass** (`reflectionMap` shader) with a tint slider that is explicitly not a
  transmission measurement,
* **fixed AI background plates** (studio / night / day / circuit) — orbiting moves the car, not the
  plate,
* an **X-ray route mode** with 48 guides in 7 groups plus 12 external guides,
* a **photo exporter** (1920 px long edge JPEG) implemented in-canvas.

If you are looking for the "engine" of this collection, it is the 15-function core plus this
Forma branch; everything else is per-car configuration.
