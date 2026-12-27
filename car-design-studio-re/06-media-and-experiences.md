# 06 · Media, documents and the two standalone experiences

## Blueprint sheets

| property | value |
| --- | --- |
| raster sheets | **2970 × 2100 px** (32 files) — A2 proportion (√2) at ~127 dpi |
| PDF wrapper | A2 page **594 × 420 mm** (17 PDFs, 2 pages each; Regalia 6 pages at 495.7 × 270.9 mm) |
| extractable text | none — the page contains one bitmap (see `04-geometry-pipeline.md`) |
| colour system | background `#091c2b`, ink `#e4f0f7`, rule `#92b5ca`, accent `#76cdec`, dimension `#cfff48` |
| sheet 1 | *General arrangement*: left profile, front, plan, rear + dimension chains (length, wheelbase, width) + hard-point table + scale `1:15` (Vesper) / `1:12.5` elsewhere |
| sheet 2 | *Air systems*: ghosted body + colour-coded passages + five geometry notes (powertrain, cooling, cover, active aero, scope) |
| provenance | `sections.py` → `raster.c` depth/label buffers → edge extraction → Pillow → PyMuPDF |

Vesper's hard-point table, read out of `drawings.py` because the PDF cannot be text-extracted:

```
Front / rear tire diameter   712 / 752
Overall height               1120
Front / rear track           1638 / 1652
Width including mirrors      2124
```

and its dimension chains are `4800` (length), `2880` (wheelbase), `2040` (width) — matching the
README's `4,800 × 2,040 × 1,120 mm closed; 2,124 across mirrors`.

## Renders

| class | resolution | count | notes |
| --- | --- | --- | --- |
| beauty / detail JPEGs | 1920 × 1200 or 1920 × 1255 | 74 renders | Beauty, Clamshell, Engine, Airbrake, Cockpit, Hub, Body-off, Chassis, Garage, Day/Dusk/Night variants |
| Forma plate series | 1920 × 1255 | 14 | studio/night/day/circuit AI plates + close-ups (Headlamp, Lens, Scoop, Tail, Steer) |
| poster / elevation PNGs | 1900 × 445 … 1400 × 760 | 37 | side / top / front / rear elevations, `poster.png` |
| studio screenshots | 1440 × 900, 1120 × 700, 1312 × 816 | 15 | Playwright captures from `check.cjs` |
| livery artwork | **4096 × 3151** PNG + SVG | 4 | `Solar.png`/`Solar.svg` (Aeris), `RIFT.svg`, `KAIRO.svg` — the editable team marks |

SVG artwork is the design source: 16 files, 7 – 483 kB, e.g. `Solar.svg` (5200 × 4000 viewBox, 290
paths), `Aeris-Profile.svg` (1000 × 262 viewBox, 44 paths, `title: "Aeris R–09 • Solar 09 • left
elevation"`), `blueprint.svg`/`blueprint2.svg` (1760 × 1245 with live `<text>` labels — the only
searchable drawings in the collection).

## Reels (Drive-side, not inside the archives)

`Car Design Studio — Reels` holds nine finished vertical videos, one per car:

| # | file | geometry | duration | size |
| --- | --- | --- | --- | --- |
| 01 | Vesper K-04 II | 1080 × 1920 | 30 s | 72.2 MB |
| 02 | Vane 02 II | 1080 × 1920 | 30 s | 70.3 MB |
| 03 | Aeris R-09 II | 1080 × 1920 | 30 s | 62.2 MB |
| 04 | Noctis G-12 III | 1080 × 1920 | 30 s | 77.2 MB |
| 05 | Sola S-06 II | 1080 × 1920 | 30 s | 66.1 MB |
| 06 | Lumen C-05 II | 1080 × 1920 | 30 s | 77.2 MB |
| 07 | Strata X-03 II | 1080 × 1920 | 30 s | 68.7 MB |
| 08 | Forma P-16 II | 1080 × 1920 | 30 s | 76.4 MB |
| 09 | Regalia L-08 | 1080 × 1920 | 30 s | 62.5 MB |

The nested `Regalia Reels` folder holds five alternative 30 s cuts of the same car — a deliberate A/B
set rather than a new render: *Original Edit* (55.8 MB), *Quiet Luxury* (31.8 MB), *Exploded Build*
(31.1 MB), *Colour Switch* (27.9 MB), *Midnight City Run* (54.8 MB). All 14 are 1080 × 1920 / 30 s,
i.e. one edit decision per concept: 30 seconds, vertical, no audio track metadata exposed by Drive.

## The collection guide

`00 - Collection Guide.pdf` — one A4 page, fully text-extractable (unlike the blueprint PDFs),
listing the eleven projects and their archive links:

```
CAR DESIGN STUDIO    /    COLLECTION 01 - 11
01 VESPER K-04    RIFT livery        ORIGINAL / UPDATED
02 VANE 02        KAIRO livery       ORIGINAL / UPDATED
03 AERIS R-09     Track hypercar     ORIGINAL / UPDATED
04 NOCTIS G-12    Front-engine GT    ORIGINAL / UPDATED
05 SOLA S-06      Open speedster     ORIGINAL / UPDATED
06 LUMEN C-05     Pop-up headlights  ORIGINAL / UPDATED
07 STRATA X-03    Rally raid         ORIGINAL / UPDATED
08 FORMA P-16     Serviceable track car       ORIGINAL / UPDATED
09 REGALIA L-08   Four-door Gran Turismo      ARCHIVE
10 TIDEWATER 63   Oval-track GT racer         ARCHIVE
11 TAMARACK 62    Fendered oval racer         ARCHIVE
OFFLINE VIEWING: download and extract a ZIP, then open its Studio HTML in a WebGL browser.
Vesper and Vane share an original archive. Noctis original is Series II.
FORMA II includes Scarlatto, Polaris and Kintsugi in Studio.
```

That answers a structural question the folder listing raises: the archives contain **18 zips for 11
cars** because six cars ship `-II` revisions, the two "originals" (Vesper-RIFT, Vane-KAIRO) survive
*inside* later archives, and the last three cars only exist in their final form.

## The two standalone experiences (different technology)

`nine-districts.html` (15.8 MB) and `regalia_grand_tour.html` (30.5 MB) sit at the root of the Drive
folder. They are **not** studio pages, and they are not the same build system at all.

### What they are technically

| | nine-districts.html | regalia_grand_tour.html |
| --- | --- | --- |
| size | 15 806 917 B | 30 527 960 B |
| inline JS | 15.4 MB | 30.4 MB |
| CSS | 404 kB | 124 kB |
| script tags | 3 app scripts + Cloudflare beacon + `rocket-loader.min.js` | same pattern |
| asset blobs | 32 base64 blobs, 14.91 MB total | 31 blobs, 29.59 MB total |
| audio | 9 `data:audio/mpeg` URIs (4.38 MB) + references to 90 `.ogg`, 33 `.mp3`, 37 `.wav` names | audio names only (96 `.ogg`, 52 `.mp3`) |
| models | glTF payload inside the blobs | `car_hi.bin` / `car_lo.bin` (two LODs), textures `t_asphalt_d/n`, `t_bark_d/n`, `t_cliff_d/n`, `foliage`, `regalia.png` |
| HUD | `rpm`, `kmh`, `nos`, `gear`, `map`, `gname`, `hud`, `drive` | `rpm`, `kmh`, `gc`, `gs`, `sd`, `si`, `sv`, `sx`, `bar`, `cin`, `mp`, `pp`, `shot` |
| mode ids | `garage`, `paints`, `menu`, `results`, `event`, `photo` | `atelier`, `home`, `nav`, `tools`, `obj`, `lim`, `liq`, `msg` |

The Cloudflare `rocket-loader` tag and `static.cloudflareinsights.com/beacon` mean both files are
**saved copies of web pages** (they were served from a site that inlined everything), not local
builds: the app code was optimised by Cloudflare's HTML rewriter before being saved.

That rewriting is not cosmetic. Every `<script type>` was replaced with a tokenised MIME
(`type="25a334c6c2e72e00bcb05c98-text/javascript"`, `…-module`), and browsers ignore script types they
do not recognise — so **as downloaded, neither file executes any application JavaScript**. Rendered
from disk they sit on *"Building the world"* / *"Preparing the car"* forever, with byte-identical
screenshots over time and one failed request: the `rocket-loader.min.js` that would have restored the
types. Rewriting the four `type` attributes (and dropping the beacon + loader tags) makes both run
offline — garage → drive for Nine Districts, menu → driving for the Grand Tour. The run log and the
screenshots are in `07-render-verification.md`.

### What they contain

**Nine Districts** — a driving game built on the same car line:

* a district map with nine districts ("Raising nine districts"), roads called *Gold Avenue*, *Coast
  Road*;
* events: **Avenue Dash**, **Golden Circuit**, **Midnight Circuit**;
* a garage with "Choose a car" over the collection — `VESPER`, `VANE 02`, `AERIS`/`SOLAR 09`,
  `NOCTIS`, `SOLA`, `LUMEN`, `STRATA`, `FORMA` (+ `Scarlatto`), `REGALIA`;
* driving model with `rpm` / `kmh` / gear / **nitro** / **drift** / brake, HUD + minimap,
  photo mode ("Save picture"), pause/continue/leave-event flow, and nine engine/ambience MP3 beds.

**Regalia Grand Tour** — a narrative driving experience around one car:

* a procedural coast road with terrain materials (asphalt, bark, cliff, foliage) built at load time
  ("Building the coast road");
* locations **Porto Regalia** / **Villa Regalia**;
* an **Atelier** configurator ("Polishing the car", "Whole car", `Regalia Teal` paint) — an evolution
  of the studio's paint/livery system into a configurator;
* **Time trials** and tour tasks ("Carry guests without spilling a drop"), arrival states, photo shots;
* two model LODs (`car_hi` / `car_lo`) instead of one 15–25 MB GLB — the only place in the whole
  collection where LODs appear.

### Reading the collection as a whole

The order is clear: **studio page** (offline, one car, deterministic) → **reel** (30 s of it) →
**game/experience** (one or many cars, online-served, procedural environments). The archived projects
are the design authority; the two HTML experiences are the *consumers*, and they are the only
artefacts that use LODs, audio, terrain streaming and Cloudflare-hosted delivery.

What this dossier cannot say: neither experience is reproducible from the archives — they have no
source, no build scripts and no manifests, unlike every archived car. If you want to rebuild them,
the archives give you the models, the livery systems and the studio UI conventions, but not the game.
