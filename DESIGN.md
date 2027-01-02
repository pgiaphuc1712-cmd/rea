# DESIGN — LUMEN: Keeper of the Drowned Light

## 0. Environment audit (done first, as requested)

| Item | Finding |
| --- | --- |
| OS | Debian GNU/Linux 12 (bookworm), kernel 6.1, x86_64 |
| CPU | 2 cores |
| RAM | 3.8 GiB total, ~3.4 GiB free |
| Disk | 21 GB volume, ~20 GB free |
| GPU | **None.** No NVIDIA card, no `nvidia-smi`, no Vulkan SDK, no `glxinfo` |
| Blender | **Not installed**, and no allowed download host for it → skipped |
| Browsers | None installed |
| Node / npm | Node v22.22.3, npm 10.9.8 |
| Python | 3.11.2 (pip available) |
| Network | npm registry reachable; only GitHub/npm/PyPI hosts allowed |

Consequences, and the decisions they forced:

1. **No GPU → no native game engine.** Unity/Unreal/Godot binaries are not obtainable
   from the allowed hosts, and even if they were, they would need a GPU to run.
   → **Engine: Three.js (WebGL2)**, running in the browser. It is also the only way to
   give you a live, playable preview in this session.
2. **No Blender / no model-generation services** (TRELLIS, TripoSG, Infinigen all need
   GPUs or external compute). → **All art is procedural**: geometry generated in code,
   textures painted into canvases at runtime, audio synthesized with WebAudio.
   This is also the safest licensing position (see CREDITS.md).
3. **No browser for automated testing.** → Installed `puppeteer-core` +
   `@sparticuz/chromium` into the git-ignored `.cache/harness` folder. Chromium runs
   headless with **ANGLE + SwiftShader (software Vulkan)**, which gives real WebGL2 and
   real screenshots. Verified: `WebGL 2.0`, renderer `ANGLE (Google, Vulkan 1.3.0
   (SwiftShader Device (Subzero)))`, max texture 8192.
4. **2 CPU cores / 3.8 GB RAM** → the game must be light: low draw-call count,
   procedural geometry only, no shadow-map cascades, no heavy post stack by default.
   A quality setting (high / medium / low) exists and auto-detects SwiftShader.

Optional resources from the brief that were evaluated and **skipped**:
`open-3d-skills`, `blender-skills`, `scenario-labs/skills` (Blender/asset pipeline —
no Blender here), `mcp-for-blender` (needs Blender), `TRELLIS.2`, `TripoSG`,
`PartCrafter` (need GPU inference), `infinigen`, `blosm` (need GPU + heavy datasets),
`armory3d/armory` (Blender-based engine — same blocker), `material-design-icons`
(not needed: all UI is hand-built CSS/SVG, which keeps the visual language consistent).
Nothing was run from those repositories, so no third-party code entered the build.

## 1. Brief

A finished 3–5 minute 3D game with AAA-*inspired* polish at small scale: one strong
mechanic, one memorable setting, a satisfying finale, no open world, no multiplayer,
no lifelike humans, no heavy dialogue.

## 2. Ideas brainstormed and scored

Scores are 1–10. Weights: **Wow (first 10 s) 20 %, Core action fun 25 %,
Achievable visual quality 15 %, Chance of finishing + fully testing 25 %, Originality 15 %.**
The finishability weight is deliberately high: a small finished game beats a large broken one.

| # | Concept | Wow | Fun | Visual | Finish | Original | **Weighted** |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **LUMEN: Keeper of the Drowned Light** — third-person light-spirit action in a flooded night shrine; carry motes, light braziers, survive the shadow surge | 9 | 8 | 8 | 9 | 7 | **8.30** |
| 2 | Mirror of Noon — first-person light-beam mirror puzzle across a desert ruin | 8 | 6 | 7 | 6 | 8 | 6.85 |
| 3 | Tidebound — top-down twin-stick, redirect water currents to drown shadow beasts | 7 | 8 | 6 | 6 | 9 | 7.15 |
| 4 | Neon Monorail: Last Train — third-person runner on a collapsing maglev in a rain-soaked city | 9 | 8 | 7 | 5 | 6 | 7.00 |
| 5 | Ember Golem — tiny stone golem rolls boulders to feed a magma vent | 6 | 7 | 6 | 7 | 5 | 6.35 |
| 6 | Glass Orchard — first-person harvesting of crystal fruit while cold drains you | 6 | 5 | 7 | 6 | 7 | 6.05 |

### Why each lost

- **#2 Mirror of Noon**: beautiful and original, but a beam-reflection puzzle is mostly
  logic, not "core action", and a broken beam state is hard to test automatically.
- **#3 Tidebound**: strong original mechanic, but fluid simulation + readable 2D-ish
  presentation costs more visual quality than it earns on this machine.
- **#4 Neon Monorail**: best raw wow, worst finishability — procedurally generated
  track, collision and camera at speed is where small projects die. Cut, not attempted.
- **#5 Ember Golem**: charming but the weakest originality and the least cinematic.
- **#6 Glass Orchard**: low core-action fun (harvest + timer), closest to a tech demo.

## 3. Chosen concept

**LUMEN: Keeper of the Drowned Light**

- **Genre**: third-person action-adventure, single small arena, 3–5 minutes.
- **Setting**: *The Drowned Choir* — a circular cliff shrine above a black sea at night.
  Shallow reflective water over dark stone, broken columns, drifting mist, a huge bell
  hanging in a stone arch at the altar, three cold braziers around the ring.
- **Player**: **Lumen**, a wisp of living light (abstract glowing form + particle trail —
  deliberately not a human character; no uncanny modeling required).
- **Story in one line**: the lighthouse-shrine has gone dark and the shadow tide is
  rising; rekindle the three braziers and wake the bell before the dark takes the shrine.
  Told with **no dialogue at all** — only light, sound and HUD text.
- **One strong mechanic**: **light as a resource you spend to fight and to reveal.**
  Dash = a burst of light that costs glow, grants brief invulnerability and destroys
  shadows in a radius. Glow refills near lit braziers. Carrying a mote to a brazier
  permanently raises the light level of the shrine.
- **Loop**: explore the fog → grab a mote → carry it to a cold brazier → the area
  ignites, shadows recoil, more shadows come → repeat ×3 → **the surge**: shadows
  converge on the altar, hold the light ring to fill the Dawn meter while dashing them
  back → **finale**: the bell tolls, a column of dawn light erupts, the shadows dissolve.
- **Finale payoff**: full-screen light bloom, bell toll chord, slow orbit camera,
  results screen with time / fades / shadows banished.
- **Failure model (deliberate)**: no hard game over. At zero glow the wisp *fades* and
  respawns at the last lit brazier with 60 glow, and the run counter records the fade.
  This keeps a 3–5 minute game finishable instead of punishing.

## 4. Scope cuts (decided up front)

- No jumping physics: Lumen **floats** just above the terrain, which follows an analytic
  heightfield. This removes an entire physics/collision subsystem and makes movement smooth.
- No open world, no quests, no inventory, no dialogue, no NPCs, no save files.
- Enemies are one type (hollows) with one behaviour (chase / wander), plus a finale wave.
- Audio is synthesized, not sampled: layered ambient pad + bell tones + ~10 SFX.
- All UI is DOM/CSS over the canvas (crisp text, easy to test) — no in-world text meshes.

## 5. Tech plan

| Layer | Choice |
| --- | --- |
| Engine | Three.js r188 (WebGL2), ES modules, **no build step** |
| Serving | tiny dependency-free Node static server (`lumen/server.mjs`), bound to 0.0.0.0 |
| Post | EffectComposer: RenderPass → UnrealBloomPass → OutputPass → custom grade pass (vignette, grain, chromatic aberration, teal/amber grade) |
| Art | procedural geometry + canvas-generated sprite/noise textures + custom water/sky/mist shaders |
| Audio | WebAudio synthesis (pads, bells, noise-based SFX), volume settings persisted to localStorage |
| Tests | puppeteer-core + @sparticuz/chromium (SwiftShader) driving real keyboard/mouse input, reading a `window.__LUMEN__` state API, capturing screenshots and logs |
| Quality | high / medium / low presets; SwiftShader auto-detected → medium; `?quality=` override |
