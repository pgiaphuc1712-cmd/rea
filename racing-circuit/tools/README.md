# tools

Development-time helpers. None of them is needed to play the build — `dist/index.html` is self-contained.

## Track generation (Python)

```bash
pip install numpy pillow
python3 final_design.py     # writes ../src/track.json  + final_layout.png
```

`design5.py` builds the base 17-corner polygon, `fillet.py` rounds each vertex with its target radius
(`Rdes`), and `final_design.py` resamples the result at a constant 2.0 m arc length, adds the elevation
profile, banking and kerb flags, then writes `src/track.json`:

```
{ name, length, step, points: [[x, z, y, heading, curvature, bank, kerb], …], corners, sectors, max_grade, elev }
```

The fillet radius must stay below ~0.42 × the adjacent edge length or neighbouring arcs overlap.

## Headless capture (Node)

Used to verify the game where no GPU is available. Requires `playwright-core` and a Chromium build:

```bash
export LD_LIBRARY_PATH=/path/to/chromium/libs
node probe.mjs "http://127.0.0.1:8080/dist/index.html?autostart=1&q=med&still=1&norender=1" q16.js
node shot.mjs  "http://127.0.0.1:8080/dist/index.html?q=med&still=1" out.jpg 9000
node final.mjs   # the six-shot set into ../shots (edit OUT first)
```

- `probe.mjs` runs a snippet against `window.__app` and prints its JSON result — used for physics laps,
  raycasts and occupancy checks.
- `shot.mjs` waits for `__ready`, optionally evaluates a file, then grabs a JPEG over the CDP session
  (`page.screenshot` is far too slow on SwiftShader).
- `final.mjs` reuses one page load for all camera setups; a world build costs ~18 s and a 1280×700 frame
  1–3 min under software rasterisation, so batching matters.
- `q16.js` is the intrusion probe: it casts rays across the circuit from an aerial viewpoint and reports the
  first hits (mesh colour, triangle count, distance), which is how the floating ridge slab defect was found.

`final.mjs`, `shot.mjs` and `probe.mjs` contain absolute paths (`/tmp/chromium`, `createRequire` target) —
adjust those two lines for your machine.
