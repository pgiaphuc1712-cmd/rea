# 05 · Quality gates, integrity and the rebuild recipe

The collection is unusual for a design portfolio because every archive ships its own **test rig**.
This document reconstructs what each gate actually proves — and what it does not.

## Toolchain (identical in every Blender-based archive)

```json
{ "dependencies": { "esbuild": "^0.28.2", "gltf-validator": "^2.0.0-dev.3.10",
                    "playwright": "^1.66.0", "three": "^0.187.0" } }
```

`three` r187 is both the runtime and the *test* library (verification re-loads the GLB in Node with a
stubbed texture loader, then raycasts and animates it). The newer archives (Forma II, Regalia,
Tamarack, Tidewater) ship a metadata-only `package.json` — their dependencies live in the parent
project.

## Gate 1 — glTF validity (`validate.cjs`)

```js
require('gltf-validator').validateBytes(fs.readFileSync('<Car>.glb'), { maxIssues: 0 })
  .then(x => console.log(x.issues.numErrors, x.issues.numWarnings, x.info?.totalTriangleCount, …))
```

Three claims and one consequence: `maxIssues: 0` means any issue fails the run; the printed triangle
count is the number quoted in the READMEs (Vesper 832 440, Strata 941 992 / 1 018 524, Noctis III
1 462 064 …), which is exactly the number this dossier's `MATRICES.md` reproduces from the GLB
directly. The consequence is that the hand-injected animation clips must be schema-valid — the
`min`/`max` on time accessors and the `LINEAR` interpolation in `export.py` exist to keep that
validator quiet.

## Gate 2 — airflow clearance (`verify.mjs`, `test.py`)

Two independent implementations of the same test:

* **Node/three.js** (`verify.mjs`): loads the shipped GLB, forces `material.side = DoubleSide`,
  maps path points `(x,y,z) → (x,z,−y)`, casts a ray per segment with
  `Raycaster.intersectObject(scene, true)`, filters hits `distance <= len`, and prints
  `blocked: N` plus the first two colliding object names per path. Then it instantiates an
  `AnimationMixer`, plays every clip, and prints the driven transforms at t = 0…5 s — i.e. the *clip*
  is verified, not just the mesh.
* **Blender** (`test.py`, `probes.py`, `paths.py`): the same rays with `scene.ray_cast`, on the
  reduced-subdivision evaluation (the export configuration). Strata II additionally prints
  `HoodPivot.rotation_euler.y` and `SprungBody.location.z` at frames 1/13/25/73/97 to prove the
  ride/hood clips do what the README claims.

The README language is precise about scope: "centreline clearance against the exported assembled
triangles, not computed from fluid dynamics" (Forma), "the 32 ray-tested centerlines are illustrative
geometry checks, not simulated air speeds, cooling or downforce" (Aeris II).

## Gate 3 — panel/interference sampling (`contact.py`, `clear.py`)

`contact.py` (21 – 25 lines) builds `BVHTree`s for every mesh, then for a list of frames rotates the
moving sub-assembly about its pivot and counts `tree.overlap(...)` pairs between movers and fixed
geometry. `clear.py` (15 lines) does the same for the clamshell at 0°, 3°, 10°, 24°, 42°, 55°, 62°
against a *filtered* fixed set (only geometry within the hinge envelope). The output is a
frame-by-frame list of contacting object pairs.

This is a **contact detector, not a clearance certificate** — the READMEs say so: "intentional bearing
contact", "sampled panel checks do not certify clearances; joint and seal contact is expected".

## Gate 4 — browser smoke test (`check.cjs`, Playwright)

```js
chromium.launch({args:['--no-sandbox','--enable-unsafe-swiftshader']})   // software WebGL in CI
page.on('pageerror', console.log); page.on('console', m => m.type()==='error' && console.log(…))
await page.goto('file://' + process.cwd() + '/<Car>-Studio.html')
await page.waitForSelector('body.ready', {timeout: 18000})
```

Then a tiny scripted vocabulary drives the app and screenshots each state:

| token | action |
| --- | --- |
| `main`, `0…9`, `1…8` | click camera preset *n* |
| `b`, `f`, `h`, `w` | press the mechanism key (clamshell / airflow / trim / wing) |
| `rig` | open the steering panel |
| `down`, `low`, `resetH` | cycle ride height and read the HUD (`#offset`) |
| `x` | cycle inspection level |
| `phone` (390×844), `hd` (1600×1000) | responsive viewport checks |
| `hide` | inject CSS to hide the UI chrome for clean renders |
| `save` | click *Model specs* → `#exportRace`, accept the download to `/tmp/A09.glb` |

So the studio is tested for **console errors, app-ready state, every interaction path, two viewports,
and that the download produces a file** — a genuine end-to-end gate, run headless against
SwiftShader.

**This gate, executed (see `07-render-verification.md`).** The 17 shipped pages were run against a
headless Chromium 158 / SwiftShader (software WebGL 2) rather than the authors' own CI:

| result | measured |
| --- | --- |
| pages reaching `body.ready` | **17 / 17**, with 0 `pageerror` and 0 console errors |
| load time (software rasteriser, 2 shared cores) | 2.1 s – 7.8 s, median 4.7 s |
| frame pacing | 16.6 – 16.8 ms median (vsync-clamped at 60 Hz) |
| live controls found | 7 – 10 camera presets, 6 – 7 paint swatches, `#info`/`#blueprint`/`#exportRace`/`#levels` |
| *Download GLB* → file | 17 / 17 produce a file; **16 byte-identical** to the shipped `.glb`, Forma-P16-II rebuilds with its finish kit |
| WebGL 2 removed (`getContext` → `null`) | `body.offline` + *"Open in a browser with WebGL 2 enabled for interactive 3D."*, no exceptions |

The gate is therefore real, but note what it does **not** cover. It never compares pixels, so a
regression that changes the look (material factor, camera framing) still passes; the 18 s
`waitForSelector` timeout is generous enough to hide a slow-loading payload — Forma and Noctis III
take 4–5 s even in software; and it only watches `console.error`, which is why it misses a real,
present defect: the 99 KB **Archivo** `@font-face` fails to decode in 15 of the 17 studios and is
logged as a *warning* (`07-render-verification.md`).

## Gate 5 — dimensional sanity (`inspectmodel.py`, `sections.py`)

`inspectmodel.py` evaluates every mesh at export settings, prints per-object bounding boxes that
exceed limits (`z > 1.12`, `|y| > 1.02`, `|x| > 2.4`) and the overall extent for "everything" and
"everything except mirrors". That is how the README numbers (length, width over mirrors, height) are
cross-checked against the mesh rather than against the design intent. Forma II's README documents a
correction found this way: track revised `1,636 → 1,638 mm` from tyre centrelines.

## Gate 6 — checksum manifest (`SHA256SUMS.txt`)

16 archives ship a manifest covering their own files. This dossier re-verified all of them:

| | value |
| --- | --- |
| manifests | 16 |
| entries checked | 576 |
| mismatches | **0** |
| missing | **0** |

(The 17th archive, `Forma-P16-II`, does ship a manifest (33 entries) — the count above covers all
16 that have one; `Tamarack`/`Tidewater`/`Regalia` are included.) Verification was performed on the *extracted* archives, so this also proves the ZIPs
transferred intact from Drive.

## What is *not* verified by any gate

* no CFD, no structural analysis, no watertightness (all READMEs disclaim this explicitly),
* no material/lighting reference (the studio environment is invented, not measured),
* no accessibility audit beyond the `aria-*` plumbing,
* no performance budget: the largest studio (Noctis III) is an 18.5 MB HTML with a 27.9 MB model and
  1.46 M triangles, and nothing in the pipeline measures load time beyond the 18 s Playwright timeout.

## The rebuild recipe (as documented by the authors)

For a Blender-based project, in a clean Linux directory:

```bash
npm ci                                   # esbuild, three, gltf-validator, playwright
python <car>.py            # or bash build.sh (Forma) → writes/overwrites <Car>.blend
python export.py                         # → <Car>.glb  (+ injected clips)
python contact.py                        # clearance sampling (optional but expected)
python paths.py            # or probes.py → paths.json
node verify.mjs                          # raycast + animation check
node validate.cjs                        # gltf-validator, maxIssues 0
gcc -O3 -shared -fPIC raster.c -lm -o /tmp/ax.so
node sections.mjs          # or python sections.py → /tmp/tri.npz
python drawings.py                       # → 01.png, 02.png, Elevation.png, Blueprints.pdf
python pack.py                           # → <Car>-Studio.html
node check.cjs save main entry 6         # headless browser smoke test
sha256sum … > SHA256SUMS.txt
```

Environment assumed throughout: Linux, CPython 3.13, `bpy` 5.1.2, `numpy<2.4`, `scipy`,
`opencv-python(-headless)`, `Pillow`, `PyMuPDF`, `fonttools`/`cairosvg` (livery artwork), DejaVu
fonts at `/usr/share/fonts/truetype/dejavu/`, gcc, Node 20. This dossier did not run the Blender
stages (no `bpy` in this sandbox); everything above was reconstructed statically and by parsing the
artefacts.
