# 07 · Putting it on screen: render verification

Every earlier chapter reads the artefacts. This one **runs** them: a real browser loads each of the 17
studio pages, drives its public UI, hashes what its buttons produce and screenshots what it draws. It
also explains why the intended engine for this step —
[Obscura](https://github.com/h4ckf0r0day/obscura) — could not do the job, and where it *would*.

## The harness

| | |
| --- | --- |
| engine | Chromium **158.0.8127.0** headless shell (binary shipped inside the `@sparticuz/chromium` npm tarball — no browser CDN needed) |
| driver | `playwright-core` over CDP (`chromium.launch` or, for Obscura, `connectOverCDP`) |
| GL stack | ANGLE → **Vulkan → SwiftShader (Subzero)**, i.e. pure software WebGL 2 |
| probe | `getContext('webgl2').getParameter(VERSION)` → `WebGL 2.0 (OpenGL ES 3.0 Chromium)`; `MAX_TEXTURE_SIZE` 8192; `clearColor` + `readPixels` round-trip verified |
| viewport | 1120 × 700 (and 390 × 844 for the phone check) |
| corpus | `/tmp/cds/x`, the 17 extracted archives |

```bash
npm i playwright-core @sparticuz/chromium        # binary arrives with the package
node tools/render-check.mjs /tmp/cds/x --executable /path/to/chromium --out renders/raw \
     --shots default,spec,blueprint,cam:Top,export
```

## What actually rendered

All seventeen pages reach `body.ready` with **zero `pageerror`s and zero console errors**. Load time is
2.1 – 7.8 s of software rasterisation and GLB decode; frame pacing is 16.6 – 16.8 ms in every build,
which is the rAF loop sitting on the 60 Hz vsync cap — proof that SwiftShader keeps up, not a GPU
benchmark.

| Studio | ready | frame | camera presets | swatches | *Download GLB* vs the shipped file |
| --- | --- | --- | --- | --- | --- |
| Aeris-R09 | 4.7 s | 16.7 ms | 7 | 7 | identical, 14,223,200 B |
| Aeris-R09-II | 3.6 s | 16.7 ms | 9 | 7 | identical, 15,908,616 B |
| Forma-P16 | 3.8 s | 16.7 ms | – | – | identical, 17,815,444 B |
| Forma-P16-II | 4.3 s | 16.6 ms | – | – | **differs: 19,474,804 vs 17,386,768 B** |
| Lumen-C05 | 4.3 s | 16.7 ms | 8 | 7 | identical, 17,811,588 B |
| Lumen-C05-II | 2.1 s | 16.7 ms | 10 | 7 | identical, 17,168,816 B |
| Noctis-G12-II | 4.4 s | 16.7 ms | 8 | 7 | identical, 19,207,256 B |
| Noctis-G12-III | 4.9 s | 16.8 ms | 8 | 7 | identical, 27,860,028 B |
| Regalia | 5.7 s | 16.8 ms | 10 | 7 | identical, 18,778,804 B |
| Sola-S06 | 4.3 s | 16.7 ms | 8 | 7 | identical, 16,990,708 B |
| Sola-S06-II | 4.4 s | 16.8 ms | 8 | 7 | identical, 20,933,608 B |
| Strata-X03 | 5.0 s | 16.7 ms | 8 | 7 | identical, 19,126,308 B |
| Strata-X03-II | 5.0 s | 16.7 ms | 10 | 7 | identical, 20,847,612 B |
| Tamarack-62 | 7.8 s | 16.7 ms | 9 | 6 | identical, 23,803,620 B |
| Tidewater-63 | 5.6 s | 16.7 ms | 9 | 6 | identical, 7,014,228 B |
| Vane-02-II | 4.7 s | 16.7 ms | 9 | 7 | identical, 18,392,100 B |
| Vesper-K04-II | 5.5 s | 16.8 ms | 10 | 7 | identical, 18,870,428 B |

Two cells need a footnote. The **Forma pair reports no `.preset` and no `.swatch`** because it is not
the same UI generation: its dock uses `.row` / `.box` / `.color`, its toolbar is
*Service · Airflow · Photo · Blueprints* instead of *Blueprint · Model specs*, and its camera row is
collapsible (`More ⌃`). It still sets `body.ready` and still exports. Tidewater shows the other
divergence: six finishes, nine cameras including `Nose`, `Cabin`, `Bay`.

| | |
| --- | --- |
| ![Aeris front](renders/01-aeris-front.jpg) | ![Aeris top](renders/02-aeris-top.jpg) |
| **01** Aeris R–09, default ¾ camera: PMREM softbox streak down the shoulder, carbon twill, decals, contact shadow | **02** the same scene from the `Top` preset — the livery reads as a printed sheet |
| ![Aeris spec sheet](renders/03-aeris-spec-sheet.jpg) | ![Aeris blueprint](renders/04-aeris-blueprint.jpg) |
| **03** *Model specs* modal: 5,000 × 2,080 × 1,084 mm, 2,960 mm wheelbase, three inspection modes, and the download button labelled with the active finish | **04** *Blueprint* overlay: the A2 general-arrangement sheet, four views, rolling-package table |
| ![Tidewater](renders/05-tidewater-front.jpg) | ![Noctis III](renders/06-noctis-iii-front.jpg) |
| **05** Tidewater 63 — the 166 k-triangle outlier | **06** Noctis G–12 III — 1.46 M triangles, plus its extra inspection row (`Hood / Ldoor / Rdoor / Airflow / Chassis / Bay / V12`) |
| ![Regalia](renders/07-regalia-front.jpg) | ![Forma P-16](renders/08-forma-p16-studio.jpg) |
| **07** Regalia L–08, the only car that is not a Blender scene | **08** Forma P–16 — the second studio generation: Service/Airflow/Photo toolbar, `Corsa16` finish row, `More ⌃` cameras |

## What the run settles

1. **The payload is the model.** For 16 of 17 studios the *Download* button returns the embedded
   GLB byte-for-byte (sha-256 of the download equals the shipped `.glb`), which is what
   `02-studio-runtime.md` claimed from static analysis. The studios are therefore viewer + payload,
   nothing else: no re-export, no simplification.
2. **The DOM vocabulary in `02` is right.** Preset counts (7–10), swatch counts (6–7), the `#info` /
   `#blueprint` / `#exportRace` / `#levels` / `#aero` / `#wire` / `#lights` controls and the modal
   structure all exist and respond exactly as the static read predicted.
3. **The lighting is the seven-plane PMREM rig, not an environment map.** Visible in every shot: hard
   vertical highlight strips repeated along the shoulder line, floor bounce, no shadow map — the
   contact shadow is the blurred canvas texture, and it drops out the moment the camera reaches floor
   height, exactly as `sh.visible = camera.position.y > 0` predicts:

   ![Floor preset](renders/14-aeris-floor-preset.jpg)

   **14** — the `Floor` preset: underbody fills the frame, no contact shadow, UI unchanged.
4. **Loading a 1.46 M-triangle GLB costs ~5 s under software GL** and 2–4 s for the rest — the only
   performance figure this setup can honestly produce.
5. **Forma-P16-II is not a viewer.** Its export is a *rebuild*: the shipped 17,386,768-byte GLB plus
   the applied **Scarlatto** finish kit — 6 added materials (`Scarlatto | Wrap`, `| Ink`,
   `| Lettering`, `| Detail`, `| Hardware`, `| Off`), one added JPEG wrap texture, 71 extra
   bufferViews, same 1300 meshes / 1320 nodes, +2.09 MB. The collection guide says as much
   ("FORMA II includes Scarlatto, Polaris and Kintsugi in Studio"), and this is what that sentence
   costs in bytes.

## A defect that only appears when you render

The boot log is clean — but the console is not silent if you stop filtering for errors. Each studio
embeds three `@font-face` rules as base64 woff2: **Manrope** (23 KB, weight 200–800), **Archivo**
(99 KB, *italic*, weight 100–900) and **IBM Plex Mono** (14 KB, weight 500). Read live from
`document.fonts` after load:

| face | loaded | error |
| --- | --- | --- |
| Manrope | 17 / 17 | 0 |
| IBM Plex Mono | 17 / 17 | 0 |
| **Archivo** | **2 / 17** (the Aeris pair) | **15 / 17** |

```
warning: Failed to decode downloaded font: data:font/woff2;base64,d09GMgABAAAAAY0s…
warning: OTS parsing error: Failed to convert WOFF 2.0 font to SFNT
```

There are four distinct 99 KB Archivo payloads across the corpus (`d63de74e` in the Aeris pair,
`efd0022e` in seven builds, `83dc9b62` in six, `9302073e` in the Lumen pair); only `d63de74e` decodes.
The face is requested by `h1.word` — the big model name — and one span, so in 15 of 17 studios the
headline quietly renders in the next family of the stack. Nothing crashes, and a gate that watches
`console.error` only will never see it: it is logged at **warning** level. (The `pack.py` font
injection is described in `02-studio-runtime.md`; this is its one visible failure mode.)

## WebGL 2 is the load-bearing dependency — and why Obscura stops here

The studios are three.js **r187**, which requires a WebGL 2 context. Their own failure path is
explicit:

```js
boot().catch(e => { console.error(e); document.body.classList.add('offline');
  Re('message').textContent = 'Open in a browser with WebGL 2 enabled for interactive 3D.'; });
```

Forcing `canvas.getContext('webgl'|'webgl2')` to return `null` reproduces the environment Obscura
presents. Both probed studios then set `body.offline`, hide the dock and tools, show that exact
sentence over an **embedded poster image**, and raise no errors:

![WebGL 2-less fallback](renders/09-webgl2-less-fallback.jpg)

**09** — the page degraded, not crashed: the poster is one of the base64 assets baked in by `pack.py`.

Obscura is a Rust headless browser (V8 via `deno_core`, its own DOM/layout/paint, CDP for
Puppeteer/Playwright). Its WebGL backend is documented as *"Experimental Linux WebGL 1 backend for
`canvas.getContext("webgl")`"*, and its own test suite asserts the capability set that matters here:

```rust
// crates/obscura-js/tests/webgl.rs
assert_eq!(result, json!([null, null, null, true, "static fallback"]));
//                        webgl  webgl2  experimental-webgl  fallback connected
```

`webgl2` is `null` in both the plain and the `-webgl-preview` build, so three.js r187 fails at context
creation and every studio lands in the branch above. Obscura is a good engine for the **HTML, CSS,
layout and 2D canvas** layers of these pages — and useless for verifying the car, which is the whole
point of them.

What I could not do here: **run it**. `obscura-v0.2.9-x86_64-linux.tar.gz` lives on
`release-assets.githubusercontent.com`, which this sandbox cannot reach (`EOF` on every attempt);
v0.3.0 ships no platform binaries yet; the npm wrapper `@chegger/node-obscura-aws-lambda` downloads
from the same host; a source build needs the V8 toolchain fetch, also blocked. Everything above about
Obscura is read from its source and tests, not measured.

So `tools/obscura-check.mjs` is included, wired and ready for a machine that has the binary:

```bash
./obscura serve --port 9222
node tools/obscura-check.mjs /tmp/cds/x --out obscura-renders      # probes webgl2, records the verdict
```

It prints one verdict per studio (`no WebGL 2 — studio shows its own fallback screen`) and keeps the
screenshot, so the claim in this chapter becomes a measurement the moment the binary is reachable.

## The two standalone experiences: they do not run as downloaded

`nine-districts.html` and `regalia_grand_tour.html` were previously characterised from their inlined
JS. Rendered from disk, both freeze on their loading screen — *"Building the world"*, *"Preparing the
car"* — with **byte-identical screenshots four seconds apart** and a single failed request:

```
file:///cdn-cgi/scripts/7d0fa10a/cloudflare-static/rocket-loader.min.js :: net::ERR_FILE_NOT_FOUND
```

The cause is visible in the markup: Cloudflare's HTML rewriter replaced every script MIME with a
tokenised one, and browsers ignore unknown `type` values, so **no application JavaScript executes at
all**:

```html
<script type="25a334c6c2e72e00bcb05c98-module" src="…beacon.min.js"></script>
<script type="25a334c6c2e72e00bcb05c98-text/javascript">/* 15.4 MB of app */</script>
```

The missing `rocket-loader.min.js` is the script that would have restored those types. Rewriting the
four `type` attributes per file (plus dropping the beacon and loader tags) is enough:

```python
s = re.sub(r'type="[0-9a-f]{24}-(text/javascript|module)"', r'type="\1"', s)
```

Both then run, offline, from `file://`:

| ![Nine Districts garage](renders/10-nine-districts-garage.jpg) | ![Nine Districts driving](renders/11-nine-districts-drive.jpg) |
| --- | --- |
| **10** `body.s-garage`: eleven-car roster, finish chips, `Drive` | **11** `body.s-drive`: *Light Ring*, live `km/h`, minimap, `WASD / Space / Shift / C` legend |
| ![Grand Tour menu](renders/12-grand-tour-menu.jpg) | ![Grand Tour driving](renders/13-grand-tour-driving.jpg) |
| **12** Grand Tour: `Drive · Time trials · Chauffeur · Atelier · Settings` over a real 3D hero | **13** third-person driving on the coastal road, gear HUD, minimap |

Observed state transitions: Nine Districts `s-load → s-garage → s-drive` (speedo live at 1 km/h,
district named, camera and reel controls present); Regalia Grand Tour loader → menu → driving view
(*"You are being driven. Press a driving control to take the wheel"* → gear 1, km/h). The only
remaining console error is the `/cdn-cgi/` script that does not exist on disk.

That is the real answer to *"do the two experiences work?"* — **the files are the served page, not a
local build.** Unmodified, they never leave the loading screen, because their bootstrap was delegated
to a Cloudflare edge script that is not in the folder. The archives' own studios have no such
dependency, which is exactly why they were shipped as single files.

## Limits of this verification

* SwiftShader is a software rasteriser. It proves geometry, materials, textures, livery decals,
  lighting rig, transparency and the UI wiring all arrive intact; it says nothing about real GPU
  performance, and a few precision-sensitive effects (anisotropic filtering, high-sample MSAA,
  driver-specific derivative behaviour) are approximations.
* Frame time is vsync-clamped, so "16.7 ms" means "kept up at 60 Hz", not "rendered in 16.7 ms".
* The exported GLBs were verified by hash and by parsing their JSON/BIN chunks — they were not
  re-imported into Blender.
* Obscura itself never executed in this environment (see above); its capability claims are quoted
  from its source and tests.
* Screenshots in `renders/` are downscaled to 1000 px wide and re-encoded; the raw captures live
  outside the repo.
