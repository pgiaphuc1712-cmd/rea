# 04 · The geometry pipeline (how a car is actually made)

## The short version

Every car body in this collection is a **closed-form parametric surface** written in Python:

```
side(x, z, s)   →   y,z from (x,u) with analytic masks
top(x, u, s)    →   z from (x,u)
width(x) base(x) peak(x) roof(x)   →   PCHIP splines through 9–11 control points each
ax = [(-1.448, .356, .312, .819, .394), (1.432, .376, .336, .826, .415)]   →   axle constants
```

`Vesper/model.py` is 220 lines and 21 functions and produces an 832 440-triangle car, because the
lines are *samplers*, not geometry: `grid()` evaluates the surface on an (x, u) lattice, `patch()`
lifts panels between control stations, `trace()`/`line()` sweep bevelled curves, `duct()` sweeps
circular sections, `cut()` deletes faces by predicate to punch real perforations, and Blender's
Subdivision / Solidify modifiers give thickness. The design lives in ~40 numbers plus a dozen masks.

Quoting the actual core of Vesper:

```python
cl = lambda x: max(0, min(1, x));      ss = lambda x: cl(x)**2*(3-2*cl(x));   G = lambda x: exp(-x*x)
width = profile((-2.4,.913),(-2.05,.969),(-1.448,1),(-.92,.971),(-.18,.926),
                (.42,.944),(1.432,1.01515),(2.03,1.),(2.4,.935))
base  = profile((-2.4,.365),(-2.32,.457),(-2.08,.564),(-1.6,.653),(-1.13,.69),
                (-.65,.718),(.4,.727),(1.39,.757),(2.15,.727),(2.4,.71))
peak  = profile((-2.4,.434),(-2.27,.548),(-2.02,.66),(-1.448,.825),(-.94,.728),
                (-.55,.678),(-.21,.657),(.66,.754),(1.432,.866),(2.1,.765),(2.4,.728))
roof  = profile((-1.14,0),(-.99,.052),(-.58,.245),(-.25,.363),(.02,.4),
                (.33,.394),(.63,.322),(1.04,.145),(1.5,.035),(1.82,0))
```

`profile()` is `scipy.interpolate.PchipInterpolator` wrapped in a callable — monotone cubic
interpolation, so no overshoot between control points (a straight `splprep` would bulge the
silhouette). `ss()` (smoothstep) is the universal *feature mask*: every local feature — a haunch, a
nose droop, a roof scoop — is added by multiplying a shape by a smoothstep window in x, u or both:
`ss((-x-1.89)/.51)` fades a bulge in over 0.51 m near the tail, `ss((t-.31)/.54)` fades across the
shoulder. `G()` (Gaussian) is used for spot features.

## The DSL (the reusable half of every build script)

Reconstructed from `model.py`, `tools.py`, `wheels.py`, `Regalia/surface.py`, `Regalia/shapes.py`:

| function | signature | what it does |
| --- | --- | --- |
| `group(n)` | name | creates a Blender collection and makes it current — this is how `01 SURFACES`, `06 AIR`, `90 STUDIO` come into being |
| `mat(n,c,m,r,e,coat)` | name, colour, metallic, roughness, emissive, clearcoat | creates a Principled BSDF; colour may be a scalar or RGB tuple |
| `mesh(n,v,f,m,sub,th,flip,closed)` | verts, faces, material, subsurf level, solidify thickness, normal flip, recalc | the primitive: `from_pydata` + assertions + modifiers |
| `grid(n,rows,m,sub,th,flip,loop,around)` | lattice of rows | indexed quad grid with wrap/loop, normals recalculated when `closed` |
| `line(n,pts,m,r,cycle)` | polyline → bevelled curve | `bevel_depth=r`, `bevel_resolution=1`, fill caps unless cyclic |
| `trace(n,fn,ps,m,r,cycle)` | samples a function into a polyline | used for shut-lines, trim strips |
| `patch(n,fn,ps,m,rev,th,steps,num,sub)` | control stations | longitudinal isoparms interpolated between stations → a panel with thickness |
| `surface` / `side` / `top` / `arch` / `cap` / `X` / `C` | analytic | the body itself (project-specific) |
| `duct(tag,loops,…)` | section loops | swept air passage with wall thickness, tagged `Path`/`Ends`/`Skin mm` extras |
| `ring(n,p,normal,r,m,w)` | centre + axis | circle of a given radius, for wheel rims, bolts, LED rings |
| `case(n,p,dim,m,c)` | position + size | chamfered box (battery packs, pedals, brackets) |
| `cut(o,fn)` | mesh + predicate | deletes faces whose centroid matches — punches real holes |
| `empty(n,p)` | position | root/pivot empties (`Wheel_FL`, `ClamshellPivot` parents) |
| `grille(...)` | surface + hole pattern | hexagonal screen with per-cell tapered walls, no back plane |
| `perforated(...)` | lattice + hole rects | grid with *real missing faces* inside port perimeters (Vesper's quad ports) |
| `child`, `shift`, `side`, `empty`, `wp`, `C`, `X` | helpers | parenting, vector edits, world transforms, corner/axis tables |

Two conventions make the DSL work across eleven cars:

1. **Collections carry the layer semantics.** `group('06   AIR / L / frontal bypass')` is not
   cosmetic — the studio's x-ray/mechanical layer and the `export.py` exclusion both read collection
   names (anything under `90 STUDIO` never ships).
2. **Names carry the rig semantics.** `Wheel_FL`, `WingLift`, `AIR 01 nose to hood L` are chosen so
   that the *runtime* (not the modeller) can find them, and so that `probes.py` can select airflow
   ducts by prefix.

## Per-project build-script roles

The scripts differ per car only in how the design is decomposed. Representative decompositions:

| project | scripts (lines) | how the design is split |
| --- | --- | --- |
| Vesper K-04 II | `model.py` 220, `k04.py` 244, `air.py` 107 | shell+surfaces in `model.py`; historic geometry reference `k04.py`; ducts/ports in `air.py` |
| Vane 02 II | `cell.py` 77, `pit.py` 84, `power.py` 38, `couplings.py`, `sequence.py`, `motion.py` | body cells, pit rig, powertrain, couplings; `sequence.py`/`motion.py` build the 14 s pit action |
| Aeris R-09 II | `aeris.py` 128, `active.py` 117, `detail.py` 59, `hardware.py`, `wheels.py` | main shell, active aero, detail parts |
| Noctis G-12 III | `gt.py` 80, `cabin.py` 91, `trim.py` 78, `v12.py` 114, `coach.py` 53, `canopy.py` 41 | GT shell, interior, trim, engine, coachwork pivots, canopy |
| Sola S-06 II | `sola.py` 101, `marina.py` 137, `cabin.py` 93, `detail.py` 83 | shell, marine-trim details, cabin |
| Lumen C-05 II | `lumen.py` 104, `finish.py` 106, `cabin.py` 88, `mechanics.py` 83, `power.py` 58 | shell, shut-lines/surface finish, cabin, pop-up mechanism, powertrain |
| Strata X-03 II | `finish.py` 136, `mechanical.py` 110, `strata.py` 75, `rig.py` 36, `panels.py` 23 | finish, suspension rig, shell, ride-height rig, hood/vents |
| Forma P-16 | `forma.py`, `sculpt.py`, `refine.py`, `fuse.py`, `vents.py`, `optics.py`, `induction.py`, `glazing.py`, `motion.py`, `airflow.py`, `drive.py`, `tail.py`, `build.sh` | 13-stage build driven by a shell script — the most decomposed pipeline in the collection |
| Regalia L-08 | `build.py` 415, `surface.py` 162, `panels.py` 257, `curves.py` 101, `shapes.py` 70, `gltf.py` 55 | **no Blender**: own surface kernel, own panel system, own GLB writer |
| Tamarack 62 / Tidewater 63 | `make_layout.py` 180, `make_blueprint.py` 271, `make_blueprint_pdfs.py` 111, `make_paths.py` 55, `pack.py` 14 | model arrives pre-built; scripts generate the viewer, the paths and the sheets |

`tools.py`, `wheels.py`, `drawings.py`, `pack.py` recur nearly verbatim across the Blender-based
projects (Veper/Aeris/Lumen/Noctis/Sola/Strata all ship a 50-line `tools.py` with 9 functions and a
55-line `wheels.py` with 2). That is the toolchain being copied forward, project to project.

## Wheels: the one part that is genuinely parametric-hardware

`wheels.py` is reused almost unchanged and is worth reading as the model of "hardware done properly"
for a design study:

* `ring()` builds rim barrel, centre face, bolt circle and disc vents,
* each corner is parented to an `empty` named `Wheel_*`, so the studio can rotate it about local Y,
* calipers and pistons are *siblings*, never children of the wheel (`Monobloc caliper FL`),
* tyre sidewall, tread and silica grain are separate meshes with separate materials (`03`, `04`),
* the rear roll ratio used by the studio (`0.94681` in Vesper) is exactly the rear/front tyre radius
  ratio — the viewer encodes the hardware, not a guess.

## Airflow "paths": authored, then *proved clear*

The airflow guides are not particles and not CFD. They are geometry tests:

1. `probes.py` opens the `.blend`, sets Subdivision to 1 and curve bevel to 0 (i.e. the *export*
   configuration), then walks a lattice over the `AIR 0x` duct surfaces:
   `for u in range(3,18): for v in arange(.17,.86,.04)` builds a centreline across the duct, extends it
   by a documented offset at each end (per-system, e.g. `(-.21,0,0)`, `(0,s*.196,0)`), and ray-casts
   the whole path (`sc.ray_cast`) — **any hit rejects the sample**.
2. Surviving paths are written to `paths.json` as `[[systemIndex, [[x,y,z],…]], …]`, three samples
   per system per side.
3. `verify.mjs` re-runs the same test **in three.js on the exported GLB** (`Raycaster`, with materials
   forced `DoubleSide`, coordinates mapped `(x,y,z) → (x,z,−y)`), printing `blocked: N`. Vesper's
   README says "32 displayed centerline traces clear in exported rest geometry" — that is this number.
4. The studio then draws those verified polylines as tubes + dots and labels them as illustrative.

Counting across the collection: Vesper 32 traces, Aeris II 32, Strata II 17, Sola II 48,
Forma 48 + 12 external, Noctis III 17, Vane (ports.json) — with the system taxonomy
(nose / brakes / gills / coolers / turbo / floor / roof scoop) mapped to fixed legend colours.

## Drawings: from triangles to a drawing sheet

1. `sections.py` evaluates every mesh, triangulates (`calc_loop_triangles`), transforms to world, and
   dumps `p` (triangles), `ids` (object index) and `a` (a boolean "is this a system part?") to
   `/tmp/tri.npz`.
2. `raster.c` is 12 lines of C: barycentric fill into an `float` z-buffer and an `int` label buffer.
   Called through `ctypes` for speed; the Python side only passes pointers.
3. `drawings.py` projects the triangles onto a view plane (`side`, `front`, `rear`, `plan`, `base`
   axis permutations), rasterises at 2× then downsamples with `INTER_AREA`, and derives **line art**
   from three tests on the buffers:
   * label change (object silhouette / occlusion boundary),
   * depth jump > 22 mm (hard edges),
   * Laplacian of depth > 2.5 mm (creases).
   Edges are dilated 2×2 and composited: fill `#0e2d40`, edge `#d1efff`, systems teal.
4. The sheet is assembled at **2970 × 2100 px** (A2 at ~127 dpi) with a grid, border, title block
   (`PROGRAMME / ISSUE / OUTPUT / SCALE`), dimension arrows with break-out labels, and a hard-point
   table — all drawn with Pillow + DejaVu Sans.
5. `doc.new_page(594×72/25.4, 420×72/25.4)` then `insert_image(page.rect, filename='01.png')` — the
   PDF is an A2 page containing the bitmap. That is why no text is extractable from the PDFs.

`Elevation.png` (side-view silhouette with a wheelbase dimension line) is produced by cropping the
sheet, converting the light-blue fill into an alpha channel, and erasing the title bar — a 20-line
trick, and the image the studio shows in its "Model specs" sheet.
