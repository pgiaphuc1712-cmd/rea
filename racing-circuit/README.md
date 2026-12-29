# Villa Regalia Circuit

A complete, playable 3.8 km race circuit that runs in a browser tab: real road geometry generated from a
hand-designed layout, a driving model with proper grip/load transfer, four AI cars, a timed race with
grid start and countdown, a broadcast-style HUD, and a physical sky. Everything ships as **one
self-contained HTML file**.

![chase](shots/03-chase.jpg)

---

## Onboard film

[`video/vesper-onboard-5laps.mp4`](video/vesper-onboard-5laps.mp4) — 38 s, 1280×720, 24 fps, H.264 + AAC.

A five-lap time attack from the cockpit of the Vesper (driver **R. VESPER**) during a solo run at golden
hour: 2.5 s title card, 32 s of onboard driving (one 6 s segment per lap, cut from a continuous autodrive
stint), 4 s end card with the best lap — **1:39.758** — and every lap time.

The picture is a real capture of the app, not a mock-up: frames come out of `gl.readPixels` at 12 fps,
are motion-interpolated to 24 fps, then get the broadcast HUD (lap/time/last/best, speed, gear, pedal
bars, minimap), a vignette and film grain burned in on the way out. The sound is synthesised from the
same telemetry — an 18-harmonic engine note driven by rpm and throttle, gear-change dips and clacks,
tyre scrub from lateral load, kerb rumble, wind and road noise.


[`video/vesper-time-attack-5min.mp4`](video/vesper-time-attack-5min.mp4) — 5:18, 1280×720, 24 fps, H.264 + AAC.

The Vesper K-04 II from the [Car Design Studio](../car-design-studio-re/projects/Vesper-K04-II-Archive.md)
livery and geometry, driven from the grid through three complete flying laps of Villa Regalia
(**1:39.758**, 1:42.292, 1:42.283) — 5:08 of unbroken onboard — captured from the cockpit. Same pipeline as the five-lap reel: raw `gl.readPixels`
captures at 6 fps, motion-interpolated to 24 fps, upscaled, HUD/vignette/grain burned in, audio
synthesised from telemetry.

---

## Quick start

```bash
node build.mjs                 # -> dist/index.html  (~12 MB, three.js + car GLB inlined)
npx serve dist                 # or: python3 -m http.server 8080 --directory dist
```

Then open `index.html`. It must be served over HTTP (a `file://` page cannot fetch the inlined modules).

Press **Enter** (or click *Start engine*) to leave the grid.

### Controls

| Key | Action |
| --- | --- |
| `W` / `↑` | throttle |
| `S` / `↓` | brake (soft) |
| `Space` | brake (full) |
| `A` `D` / `←` `→` | steer |
| `Q` / `E` | shift up / down (auto box also runs) |
| `C` | cycle camera: chase → cockpit → TV → cinematic → free |
| `R` | reset to the racing line |
| `P` | pause |
| `M` | mute |
| `N` | cycle lighting preset (golden / afternoon / dusk) |
| `Enter` | start from the intro flyover |

A standard gamepad also works: left stick steers (12 % deadzone, exponential response), the analog
triggers are throttle and brake, `A`/`R2`-style face buttons cycle the camera, `X` resets and `Start`
pauses. Touch is still not wired up.

![grid](shots/02-grid.jpg)

---

## The circuit

`src/track.json` is the single source of truth (1905 samples at 2.0 m spacing).

| | |
| --- | --- |
| Length | **3810.98 m** |
| Corners | **17** (radii 32 m … 220 m) |
| Elevation | **0.83 m … 17.86 m**, max grade 3.55 % |
| Extent | 1311 × 922 m |
| Width | 13.2 m of asphalt, 1.0 m kerbs, barriers at ±19.7 m |
| Speed range | 77 km/h (hairpin) … 346 km/h (main straight) |
| Best AI lap | **1:39.76** |

The layout was designed as a waypoint sketch, then densified with curvature-limited fillets and resampled at
constant arc length, so curvature, banking (up to 2.9°), kerb flags and the racing line are all analytic
functions of arc length `s`. `Track.frameAt(s)` gives position + heading + tangent; `posAt(s, lat, lift)` is
used everywhere by geometry, physics and cameras, which is why kerbs, fences, grid boxes and the pit wall all
follow the same curve exactly.

Elevation is a real height field sampled along the ribbon — the lap climbs 17 m into the forest section and
drops back through the last two corners, so the car loads and unloads over crests.

---

## Driving model

`src/physics.js` — a lightweight but load-sensitive bicycle model at 120 Hz fixed step:

- Longitudinal: engine torque curve × 8-speed auto box with shift cut, drag + rolling resistance,
  mechanical and aero braking.
- Lateral: friction ellipse with `mu = 1.72 · grip`, downforce `ClA = 2.05` feeding into vertical load
  (`FzR` splits front/rear on the aero balance plus static weight), so grip rises with speed and the car
  understeers when the driver asks for throttle mid-corner.
- Yaw: target yaw rate clamped by the available lateral force, with separate response rates for turn-in and
  release; sideslip is scrubbed exponentially so the car settles instead of oscillating.
- Surfaces: asphalt, kerb, grass, gravel and wall. Grass and gravel cut `mu` hard; walls kill the lateral
  velocity and trigger a HUD hit flash.

![trackside](shots/04-trackside.jpg)

## AI

`src/race.js` — four cars on a pure-pursuit controller with a speed profile computed from the curvature of
the *racing line*, not the centreline: lookahead `Ld = max(7, 3.2 + 0.52 v)`, a forward brake scan out to
220 m at `9.5 m/s²`, and a lateral ceiling of `9.81 · (0.95 + skill · 0.42)`. Per-car `skill` and a seeded
RNG give different lines and small mistakes, so the field spreads out naturally instead of driving as a
train. Cars that spin or befriend a barrier reverse out and rejoin.

The start is a real race start: four slots on a staggered grid (`s = 18 + 11·slot`, ±2.6 m), 14 m/s rolling
release, five red lamps that light one per second, then all green and the AI let go.

---

## Rendering

- **Sky**: Preetham-style scattering (`Sky` shader) with three hand-tuned presets. Sun direction drives the
  directional light, the shadow camera follows the player, and the hemisphere light picks up the sky's
  ground colour, so shadows read as warm in the golden preset and cool at dusk.
- **Post**: MSAA render target → bloom (strength 0.16, radius 0.55, threshold 1.45, so only genuine
  highlights bleed) → tone mapping → vignette + grain + slight chromatic fringe.
- **Track**: one ribbon mesh for asphalt (vertex-coloured texture with a generated `CanvasTexture` including
  wear band, seams and oil line), separate kerb ribbons, low concrete walls with a metal rail, three
  catch-fence runs, sponsor boards on posts, marshal posts, tyre stacks, a start gantry with working lamps
  and a pit complex (garages, paddock building, pit wall, fuel rigs).
- **Terrain**: height field with mown grass bands, then ridge slabs 2.6–4.4 km wide placed 5.2–7.8 km out so
  the horizon is mountains, not a wall.
- **Trees**: instanced, three species, placed by density masks that avoid the track corridor.
- **Car**: the aeris-R09 GLB (14.2 MB) with 275 unique materials re-tuned for `MeshPhysicalMaterial`
  (papaya satin paint, ceramic teal accents, solar-tint glass at 0.46 opacity), plus blob shadows.
- **Cockpit view**: the model is an exterior shell, so the cockpit camera carries its own dash, wheel and
  halo in camera space — it reads as a cockpit without faking an interior the car does not have.
- **Camera feel**: every rig eases with `1 - exp(-rate * dt)` rather than a per-frame `lerp(0.1)`, so the
  follow trails the car by the same distance at 30, 60 and 144 fps (11.07 m vs 11.43 m at 30/144 fps in the
  headless check). Chase and cockpit aim between the nose and the tangent of the road ~30 m ahead, clamped
  to ±37°, so corners open up early without the view whipping round on a spin. A trauma channel
  (`rig.addTrauma`) fires on wall hits and gear changes and decays to zero in 1.5 s of real time, and a
  continuous vibration channel rides the kerbs, verge and grass; both compose as an additive camera-space
  offset on top of the pose, so the follow itself stays clean.
- **Display interpolation**: physics runs at a fixed 120 Hz; the rendered car is interpolated between the
  last two steps, so frames that land between steps do not judder.

Quality presets: `q=low` disables post and reflections, `q=med` (default) keeps bloom + planar reflection at
half res, `q=high` raises shadow resolution and MSAA.

---

## Verification

Every claim above was checked in headless Chromium with SwiftShader (no GPU in this environment), driving
the game through `window.__app`:

- Lap validation: the AI completes the full 3810.98 m lap repeatedly, best 99.76 s, no barriers clipped,
  no NaN in position/heading over 40+ simulated laps.
- Camera shots: `shots/01-start.jpg` … `06-complex.jpg` are unmodified frames from those runs at 1280×700.
- Raycast probes confirm the track ribbon is wound correctly (upward normals), the racing line sits inside
  the barrier corridor, and nothing (hills, trees, props) intrudes inside the circuit bounding box.

Honest limits: SwiftShader renders at roughly one frame every couple of minutes at `q=med`, so the on-screen
frame *rate* has not been measured on real hardware, and the audio (engine synth, tyre scrub, wind) is
synthesised with WebAudio and was verified by inspection, not by listening.

![cockpit](shots/05-cockpit.jpg)

---

## Repo layout

```
racing-circuit/
├── build.mjs          esbuild bundle (IIFE) + gzip/base64 GLB inline -> dist/index.html
├── src/
│   ├── track.json     generated centreline: 1905 samples, corners, elevation
│   ├── track.js       ribbon meshes, kerbs, walls, fences, gantry, grid boxes
│   ├── terrain.js     height field, mown bands, ridges, trees
│   ├── scenery.js     pit complex, paddock, sponsor boards, marshal posts
│   ├── car.js         GLB loading, 275 material retune, blob shadow, wheels
│   ├── physics.js     vehicle model + AIDriver
│   ├── race.js        grid, countdown, timing, laps, AI field, results
│   ├── camera.js      chase / cockpit / TV / cinematic / free rigs
│   ├── hud.js         broadcast HUD, timing tower, minimap, toasts
│   ├── sky.js         sky shader, sun, hemisphere, presets, fog
│   ├── textures.js    procedural canvases: asphalt, kerb, grass, concrete, fence
│   ├── particles.js   dust and smoke
│   ├── audio.js       WebAudio engine/tyre/wind synth
│   ├── main.js        wiring, input, composer, quality presets, debug API
│   └── index.html     start screen, overlay, HUD markup, fonts
├── dist/index.html    build output (self-contained, ~12 MB)
├── shots/             captured frames
└── video/             rendered onboard films
```

### URL parameters

`q=low|med|high` · `t=golden|afternoon|dusk` · `autostart=1` · `still=1` · `solo=1` (AI off) ·
`autodrive=1` (AI drives the player car) · `warp=<frames>` · `norender=1` (physics only, for headless probes).

### Debug API

```js
__app.step(1200, 60)   // advance physics 20 s, sample state every 60 steps
__app.pause(true)
__app.setCam('tv'); __app.rig.look.copy(__app.player.veh.pos)
__app.track.posAt(400, -6, 0)   // world point 400 m in, 6 m left of centre
__app.race.state                // 'intro' | 'countdown' | 'racing' | 'finished'
```
