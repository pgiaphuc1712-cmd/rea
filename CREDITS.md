# CREDITS — LUMEN: Keeper of the Drowned Light

## Third-party code

| Component | Version | License | How it is used |
| --- | --- | --- | --- |
| [Three.js](https://github.com/mrdoob/three.js) | r188 (npm `three@0.188.0`) | MIT | WebGL2 renderer, math, post-processing addons (EffectComposer, RenderPass, UnrealBloomPass, OutputPass, FXAA) |
| [puppeteer-core](https://github.com/puppeteer/puppeteer) | dev-only | Apache-2.0 | Automated playtesting (not shipped in the game) |
| [@sparticuz/chromium](https://github.com/Sparticuz/chromium) | dev-only | MIT | Headless Chromium binary used only for automated playtesting (not shipped) |

Three.js is vendored into `lumen/vendor/` by `lumen/scripts/vendor.mjs` so the game runs
with no install step. Its MIT licence text is kept at `lumen/vendor/three.LICENSE`.

puppeteer-core and @sparticuz/chromium live in the git-ignored `.cache/harness/` folder
and are **test tooling only** — they are never loaded by the game.

## Art, audio and design

- **All 3D art is procedural and original to this project**: terrain, water, sky, mist,
  columns, braziers, altar, bell, the wisp, hollows, particles and every texture are
  generated in code at runtime (canvas 2D textures, shader code, buffer geometry).
- **All audio is synthesized at runtime with WebAudio** (oscillators, noise buffers,
  filters). No samples, no music files, no external sound libraries.
- **All UI is original HTML/CSS/SVG** written for this project.
- No downloaded models, textures, HDRIs, fonts, icons or music were used. Nothing from
  the optional skill/model repositories listed in the brief was executed or incorporated
  (see DESIGN.md §0 for why).

## Licence of the game code

The game code in `lumen/` is provided under the MIT licence, matching this repository's
own licence (see the repository root `LICENSE`).
