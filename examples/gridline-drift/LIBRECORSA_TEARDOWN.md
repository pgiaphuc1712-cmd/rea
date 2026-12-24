# LibreCorsa teardown — what the repo actually does, and what we took from it

Deep read of `librecorsa/librecorsa` (cloned at `0c8c1a1`), the AGPL-3.0
browser racing sim, focused on the systems a Horizon-scale browser build
needs. Licence boundary, stated once: LibreCorsa is AGPL-3.0, so this
document describes mechanisms and measured numbers; our game reimplements
the ideas in original code with its own constants. No LibreCorsa code or
assets are copied. Fuji Drift (MIT) remains the source of our driving-model
values, noted where reused.

## 1. Simulation architecture — what "500 Hz" actually means

The physics does not run on the render thread. A dedicated Web Worker
(`src/lib/sim/runtime/sim-worker.ts`, host in `worker-sim-host.ts`) owns a
`SimRuntime` and its own clock:

- **Tick contract**: `SIM_TICK_S = 0.004` — the worker wakes every 4 ms and
  steps the car, catching up by the clock when a wake is late, so a slow
  rendered frame never slows the car. Vehicle physics substeps inside the
  tick; the docs describe 500 Hz vehicle stepping and 500 Hz force-feedback
  playback. The pacer (`worker-pacer.ts`) uses `Atomics.wait` on shared
  memory for true 4 ms wakes when the page is cross-origin isolated, and
  falls back to `setTimeout` (≈4.8 ms in practice) with a console note when
  it is not — the "500 Hz" is a pacing guarantee with graceful degradation,
  not a marketing number.
- **Two drive modes**: pad/keyboard/AI cars run on the worker's free clock;
  steering-wheel and online cars run in **lockstep** — each rendered frame's
  controls step the sim as they arrive, and the worker clock only coasts
  the car through a stalled frame (`QUIET_PAGE_MS = 250` before it holds).
  Lockstep keeps FFB latency frame-true; the free clock keeps the car
  honest when frames stall. In AI races the whole field steps every
  `FIELD_TICKS = 2` ticks (8 ms / 125 Hz), amplitude-compensated for busy
  time, halving postMessage structured-clone load for 11–23 AI cars.
- **Zero-copy where available**: pose arrays move to the page as
  transferables; state can live in SharedArrayBuffer. Where it cannot
  (plain website), messages carry it — same protocol, slower transport.
- **Failure is a path, not a hang**: the host watches the worker for 20 s
  (`SIM_WORKER_START_TIMEOUT_MS`); a worker that never answers (their bug
  #357 class: module reading `window`) is terminated and the game drives
  the page's own car. Dispose runs a handshake so a wheel's last FFB force
  is stopped before termination.
- **Perf instrumentation is built in**: a `?perf=1` command makes the
  worker report ticks, busy ms and worst wake every second, and the page
  report logs FPS, frames over 50 ms, JS/sim work share and every
  automatic-quality step (`docs/PERFORMANCE.md`).

Ours: main-thread fixed-step 120 Hz with render interpolation, an optional
500 Hz substep mode, and a bounded accumulator (max 40 steps/frame). The
worker migration is the documented next step — it is what makes physics
frame-rate independent on a 30 fps laptop instead of slow-motion.

## 2. The tyre model — the crown jewel (`src/lib/sim/ac-tyre.ts`, 975 lines)

Per-wheel, contact-patch based, data-driven from per-compound `.tyre`
files. The mechanisms, in the order a force is built:

- **Relaxation-length carcass**: lateral/longitudinal deflection states
  integrate `d(defl)/dt = slipVel − |vx|/σ · defl`, solved exactly with an
  exponential per step. Response tightens slightly at high slip. At
  standstill the deflection simply integrates slip velocity — the tyre
  *holds* the car by static friction instead of creeping. Normalised slip
  is deflection over (σ × peak), so the whole downstream curve lives in
  "units of peak".
- **Slip curve**: Pacejka Magic Formula `D·sin(C·atan(Bx − E(Bx − atan Bx)))`
  on normalised slip, with B/C/E *fitted per compound* so the curve peaks
  exactly at the compound's peak slip angle/ratio and has fallen to a
  chosen level by x = 3. Combined slip projects the normalised slip vector
  through an elliptical coupling (k = 0.94 in their code) so trail-braking
  and power-on transitions stay smooth while pure-axis curves stay exact.
- **Load sensitivity**: μ = D_REF · (Fz/FZ0)^(LS_EXP − 1) with separate
  longitudinal/lateral exponents (or 16-point DY/DX curves when the data
  provides them). Grip per unit load *falls* as load rises — this is why
  load transfer costs total cornering speed in a real car, and why their
  cars understeer on exit when the rear is unloaded.
- **Camber**: a thrust term (c1·γ − c2·γ³ of load) entered as an equivalent
  slip shift, plus quadratic grip terms. A leaning tyre pushes sideways
  even at zero slip angle, and its peak moves.
- **Contact patch & steering**: vertical deflection δ = Fz/k sets patch
  length; pneumatic trail (hence self-aligning torque Mz = −Fy·tp) grows
  with load and collapses near the limit, so steering lightens exactly
  where a driver needs the cue. Rolling radius comes from the same
  deflection plus centrifugal belt growth (8.6e-6 m per rad/s).
- **Inflation**: ideal-gas pressure from a gas-temperature node, with
  carcass stretch eating part of the rise (`tyre-pressure.ts`, 34 lines,
  textbook gas law). Pressure sets radial stiffness, crowns the tread
  (centre band carries more share), and grip falls off quadratically away
  from the hot reference pressure.
- **Temperature — 9 nodes per tyre**: inner/middle/outer bands ×
  surface/bulk/carcass layers, plus the gas node. Grip temperature per band
  is `0.6·surface + 0.4·bulk` with a WLF flash-temperature shift while
  sliding; the compound's performance curve is evaluated per band and
  weighted by each band's share of contact pressure, which camber and
  lateral load walk across the tread. Heating is slip power; cooling is
  road conduction + airflow. Degradation states multiply on top: 16
  circumferential sectors track lockup flat-spots and local wear,
  graining (cold-core tearing), blistering (boiled core), off-track
  dirt pickup (0.009–0.0135/m on grass/gravel, cleaned at 1/350 m on road).

Wet tyres are the same model with a water film (`wet-tyres.ts`): film
depth thresholds (damp 0.08 mm, wet 0.5 mm, standing 1.5 mm), an
aquaplaning factor that eats grip with speed and wear, hydrodynamic drag,
flash-temperature grip while sliding on the film, and wet cooling rates
several times the dry ones. Slicks on a wet road are a managed slide, not
a binary grip cut.

**Assists read the same normalised slip** (`tyre-slip.ts`): per-axle
load-weighted ndSlip (1 = peak) plus its braking share feed steering
assist, keyboard pedal help and trigger cues. The keyboard margins are
speed-scheduled — brake help backs off *ahead* of peak slip by a margin
(0.22–0.42 normalised units), throttle help allows more slip at speed —
so a held key tracks just below the limit instead of oscillating across it.

### Adopted into Gridline Drift this session (own code, own constants)

- Relaxation-length lag on lateral force per axle (distance-integrated,
  σ_front 0.55 m / σ_rear 0.42 m, standstill bleed) — transient response
  with a measurable build-up (~25 ms at 20 m/s) instead of instant force.
- Load-sensitive μ per axle (exponents 0.84 lateral / 0.92 longitudinal):
  combined capacity under transfer is now 0.75·lf(0.75)+0.25·lf(0.25) ≈ 0.98
  of the even-load case and falls as transfer grows — trail-braking now
  costs real total grip, as it should.
- Thermal v2: 3 bands × surface/bulk per axle + gas node; slip-power
  heating (lateral scrub + longitudinal utilisation), surface↔bulk
  conduction, road/airflow cooling, wet cooling; band shares walk with
  lateral load; asymmetric per-band performance curve (cold falls faster
  than hot); ideal-gas pressure with stretch, shifting the optimum
  temperature. Measured: a hard lap settles surf ≈ 100–107 °C at
  ≈ 40 psi from a 30 psi cold fill; a 35 °C cold start is ~16 % wider
  through the same constant-steer circle than a 100 °C start; sustained
  slide scrub adds ~2.5 °C/s to the loaded band.
- Wet: speed-scheduled film grip (0.82 → 0.52 from 14 → 42 m/s) plus wet
  cooling — replaces the old flat ×0.72.
- Normalised slip per axle (`ndSlipF/R`) now drives slip-margin pedal
  assists in the page (throttle eases from nd 0.9, brake from nd 1.02),
  applied before lap recording so replays stay deterministic.

Not adopted (recorded as gaps): carcass third layer, WLF flash shift,
camber thrust/grip, pneumatic-trail steering torque, per-wheel states,
flat-spot/grain/blister/dirt states, LUT slip curves.

## 3. Rendering & streaming pipeline

- **Decode off the main thread**: three's meshopt decoder runs on 2–4
  worker threads (cores/2, clamped), each start validated by a probe
  decode with fallback to main-thread decode; workers idle-stop after
  15 s to return WASM memory. Their measured cost: 18–82 ms of main
  thread per circuit → 3–14 ms handing buffers over (phones several ×
  worse) (`gltf-loader.ts`).
- **GPU-compressed textures**: KTX2 circuits hold the transcoder for the
  load, then release texels once on the GPU. Circuit GLBs are
  meshopt+KTX2, sealed (encrypted) on R2, opened transparently inside the
  loader's `parse`; downloads run 18–55 MB (Las Vegas Strip 34 MB sealed /
  89 MB raw). Track colliders ship inside the GLB; layout/props surfaces
  come from a `track_data.json` schema.
- **Budgets** (`docs/PERFORMANCE.md`): minimum Low at 30–60 fps wants
  4 cores / 2 GB VRAM / 8 GB RAM; recommended High 60+ fps at 1080–1440p
  wants 6+ cores and 4–6 GB VRAM (4K KTX2, 4× MSAA, 4096×2048 shadow
  atlas, live reflection probe); Ultra/WebGPU wants 8 GB+. Mobile caps car
  textures at 96 MB/body and defaults to Medium — iOS kills tabs past
  ~1–1.5 GB retained. Browser cache is capped at 1 GB with 45-day pruning.
- **Frame caps never touch the sim**: a 30 fps cap lowers render rate
  only; input polling, 500 Hz physics, networking and lap timing run full
  rate — the worker clock is what makes that sentence true.

Ours: vendored three r187 core only (no GLTFLoader examples module yet),
fully procedural world in 240 m streamed chunks (~180 draws / ~310k tris
in the opening sector). Next step: GLB hero cars through three's
GLTFLoader + meshopt worker decode, KTX2 when textures exist.

## 4. The adaptive-quality governor (`adaptive-quality.ts`, 1,436 lines)

The most transferable idea in the repo. A **rung ladder** ordered
cheapest-first from costs measured on their hardware (their comments date
the measurements: GPU rungs 14 Nov 2026, CPU rungs from draw-call
measurements 5 Dec 2026), with three rules worth stealing:

1. **No rung recompiles a shader.** Switching shadows off would recompile
   every lit material, so shadows-off is *not* a rung; resolution, MSAA,
   reflections, view distance and LOD-extent rungs carry the ladder.
2. **Slow seconds are classified.** The GPU timer (plus the page's own
   work) decides whether slow frames are CPU- or GPU-bound (`frameBound`);
   the next rung taken is the first untaken rung that helps that side
   (`orderForBound`), while rungs already taken stay taken — a level
   never reshuffles under the player.
3. **Hysteresis and floors.** Step-down needs sustained pressure over a
   cooling window; missed-performance counters restore rungs one at a
   time only with sustained headroom, never past the player's preset.
   A rung that would change nothing for the chosen preset (Low has no
   reflections/MSAA/sun shadows) is not on that preset's ladder, so the
   floor arrives sooner. The HUD announces "Graphics scaled down" at most
   once a minute and Settings lists what was lowered.

Ours (this session): a 6-rung ladder over render scale, shadow-map size,
view distance and shadows-off, with two bound-dependent orders (GPU-first
vs CPU-first) selected by measuring JS frame work against the frame
budget, 3 s cooldown between changes, 6 s of good frames to step back up,
preset as floor, and the HUD readout (`gfx 3/6 gpu`). Deliberate
differences: no GPU timer query (the JS-work proxy stands in), and
shadows-off *is* included as the deep rung — on a struggling machine one
recompile hitch beats an unplayable floor.

## 5. Around the sim

- **Networking**: binary state ≈ 90 bytes/car at 60 Hz peer-to-peer
  (≤8 cars) or 20 Hz relayed (9–24 cars), under 1 Mbps; lockstep stepping
  means the same rung logic and FFB path serve local and remote cars.
- **Content**: cars/circuits/mods with documented porting pipelines
  (Assetto Corsa, rFactor, F1 mods) and a sealed-content pipeline for
  hosted files; career ladder and leagues on top.
- **FFB**: worker-side WebHID playback on the same pacer as physics —
  force at 500 Hz even when the page renders at 30 fps.

Ours: Fuji-style deterministic replay verification (recorded inputs
re-simulated; tampering rejected) covers integrity without a server.
Netcode, FFB devices and mod pipelines are roadmap items, not present.

## 6. Gap table

| Subsystem | LibreCorsa | Gridline Drift | Status |
| --- | --- | --- | --- |
| Physics clock | Worker, 4 ms paced wakes, catch-up + coast watchdog | Main-thread fixed step + interpolation, optional ×4 substeps | Worker migration next |
| Tyre transient | Relaxation-length deflections (exact exp), per wheel | Distance-lagged lateral force per axle | Adopted (simplified) |
| Load sensitivity | μ(Fz) power law or LUTs, per wheel | μ(share) exponents 0.84/0.92 per axle | Adopted |
| Thermal | 9 nodes + gas per wheel, band-share weighting | 2 layers × 3 bands + gas per axle | Adopted (simplified) |
| Pressure | Ideal gas + stretch, grip/stiffness effects | Ideal gas + stretch, grip-optimum shift | Adopted (grip only) |
| Wet | Water film mm, aquaplaning(speed, wear), hydro drag | Speed-scheduled wet grip + cooling | Adopted (simplified) |
| Degradation | Flat-spots, grain, blister, dirt, wear sectors | Wear scalar only | Gap |
| Camber / aligning torque | Thrust + grip terms, pneumatic trail Mz | None (bicycle model) | Gap |
| Assists | ndSlip-based cues + keyboard pedal margins | ndSlip pedal easing (throttle/brake) | Adopted (pedals) |
| Streaming | Meshopt workers + KTX2 + sealed GLBs, 1 GB cache | Procedural chunks, instanced LOD | Gap (pipeline) |
| Quality governor | Measured rung ladder, GPU/CPU bound split, no shader recompiles | 6-rung ladder, bound-ordered, HUD readout | Adopted (simplified) |
| Integrity | Server-side race control | Deterministic replay verification | Adopted (Fuji) |
| Online | 90 B packets, P2P/relay, lockstep | None | Roadmap |

## 7. Licence boundary

LibreCorsa is AGPL-3.0. Everything above is a description of mechanisms
and published measurements. Gridline Drift's implementations are original
code written against those mechanisms (textbook forms: relaxation-length
transients, ideal-gas inflation, degressive load sensitivity) with
constants chosen and tuned in this repo; no LibreCorsa source, data files
or assets are included. Fuji Drift's model values remain MIT-attributed
in `physics.mjs` and the README.
