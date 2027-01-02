# LUMEN — Keeper of the Drowned Light

A finished 3–5 minute third-person 3D action game that runs entirely in the browser.
You are a wisp of living light in a flooded night shrine. Carry three motes of light to
the cold braziers, then hold the altar until dawn breaks.

Everything you see and hear is generated in code: geometry, textures, shaders, music and
sound effects. The only third-party runtime dependency is Three.js (MIT).

## Run it

```bash
cd lumen
node server.mjs --port 3000
```

Then open <http://localhost:3000>. Any static file server works too (ES modules and an
import map are used, so `file://` will not work).

There is no build step and no install step: Three.js is vendored in `vendor/three/`.

To regenerate the vendored files after changing the Three.js version:

```bash
cd lumen && npm install && node scripts/vendor.mjs
```

## Controls

| Input | Action |
| --- | --- |
| W A S D / arrow keys | Glide (movement is relative to the camera) |
| Shift or Space | Light dash — costs 18 glow, brief invulnerability, destroys nearby shadows |
| Mouse drag or Q / E | Orbit the camera |
| Mouse wheel | Zoom (6–20 units) |
| Walk into a mote | Pick it up (one at a time) |
| Walk into a cold brazier while carrying | Rekindle it |
| Esc | Pause / resume |
| M | Mute |
| R | Restart (while paused or on the results screen) |
| Enter | Start from the title screen |

## Rules in one screen

- Your **glow** is health and ammunition. It refills on its own, and much faster beside a
  lit brazier.
- Shadows (*hollows*) chase you and drain glow on contact. At zero glow you **fade** and
  reform at the last brazier you lit — there is no hard game over.
- Light all **three braziers** to wake the bell, then stand inside the **altar ring** to
  fill the **Dawn** meter while dashing the surge back.
- A full run takes about 3–5 minutes.

## Quality presets

Settings → Visual quality: **Auto / High / Medium / Low**.

- **High**: bloom at full resolution, 4× MSAA, 2048 shadow maps, up to 1.5× pixel ratio.
- **Medium**: half-resolution bloom, 1024 shadow maps (auto-selected on software renderers).
- **Low**: no post-processing, no shadow maps, reduced geometry and particles, 0.7× pixel
  ratio — for weak machines.

`?quality=high|medium|low` overrides the setting from the URL.

## Automated playtest

`lumen/tests/playtest.mjs` drives the real game in headless Chromium (WebGL2 via
SwiftShader), plays a full run with keyboard and mouse input, and asserts the acceptance
criteria in `../ACCEPTANCE.md`. It writes screenshots and a JSON report to
`lumen/test-artifacts/`.

```bash
# requires puppeteer-core and @sparticuz/chromium, resolvable from the repo,
# lumen/, or .cache/harness (the sandbox keeps its test harness there)
LD_LIBRARY_PATH=/tmp/al2023/lib node lumen/tests/playtest.mjs
```

On this machine (no GPU) the tests run on software rendering at roughly 8–11 FPS at
800×450 on the low preset; that says nothing about performance on real hardware.

Useful URL flags for testing: `?debug=1` exposes `window.__LUMEN__.debug` (teleport,
spawn hollows, set glow/dawn, read positions) next to the read-only
`window.__LUMEN__.state()` API.

## Layout

```
index.html          DOM shell, HUD and overlays, import map
style.css           all UI styling
src/main.js         game state machine, camera rig, input, objectives, debug API
src/world.js        procedural shrine: terrain, water, sky, mist, architecture, braziers
src/player.js       the wisp: movement, dash, glow, fade/respawn, trail
src/enemies.js      pooled hollow enemies and their behaviour
src/effects.js      pooled particle bursts and expanding rings
src/audio.js        WebAudio synthesis: ambient pad, bells, pulses, SFX
src/postfx.js       bloom + output + colour-grade/vignette/grain pass
src/ui.js           HUD, menus, settings persistence
scripts/vendor.mjs  copies Three.js and its addon dependency closure into vendor/
server.mjs          dependency-free static server (binds 0.0.0.0)
tests/playtest.mjs  automated end-to-end playtest
vendor/three/       vendored Three.js r188 + required addons (MIT)
```
