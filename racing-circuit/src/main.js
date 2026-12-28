// Villa Regalia Circuit — entry point.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

import { Track, buildTrackWorld, HALF_WIDTH } from './track.js';
import { buildTerrain } from './terrain.js';
import { createSky, TIMES } from './sky.js';
import { buildTrees, buildPit, buildTrackside, buildPaddock, grandstand } from './scenery.js';
import { loadCarModel, decodePayload } from './car.js';
import { Vehicle, AIDriver } from './physics.js';
import { Race, Racer } from './race.js';
import { HUD, fmt } from './hud.js';
import { CameraRig } from './camera.js';
import { RaceAudio } from './audio.js';
import { Particles } from './particles.js';

const params = new URLSearchParams(location.search);
const QUALITY = {
  high: { pr: 1.75, shadow: 2048, post: true, trees: 1.0, terrain: 'high' },
  med: { pr: 1.25, shadow: 1536, post: true, trees: 0.72, terrain: 'med' },
  low: { pr: 1.0, shadow: 1024, post: false, trees: 0.45, terrain: 'low' },
};
let qName = (params.get('q') || 'high').toLowerCase();
if (!QUALITY[qName]) qName = 'high';
let Q = QUALITY[qName];
if (params.get('post') === '1') Q = { ...Q, post: true };   // force the film chain on any preset
const preset = params.get('t') || 'golden';
const autostart = params.get('autostart') === '1';
const still = params.get('still') === '1';
const soloCar = params.get('solo') === '1';
const freeCam = params.get('free') === '1';
const noRender = params.get('norender') === '1';
const warp = Number(params.get('warp') || 0);
const autodrive = params.get('autodrive') === '1';
const raceLaps = Math.min(99, Math.max(1, parseInt(params.get('laps') || '3', 10) || 3));
const driverName = params.get('driver');

/* ------------------------------------------------------------------ render */
const canvas = document.getElementById('view');
const vidMode = params.get('vid') === '1';   // frame-capture mode: cheap readback, no MSAA
const renderer = new THREE.WebGLRenderer({
  canvas, antialias: !Q.post && !vidMode, powerPreference: 'high-performance', stencil: false,
  preserveDrawingBuffer: vidMode,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.pr));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.35, 14000);
camera.position.set(0, 30, 120);

const sky = createSky(renderer, scene, preset);
const particles = new Particles(scene, 300);

let composer = null;
let bloom = null;
if (Q.post) {
  composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(window.innerWidth, window.innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.16, 0.55, 1.45);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(new SMAAPass(window.innerWidth * renderer.getPixelRatio(), window.innerHeight * renderer.getPixelRatio()));
}

/* -------------------------------------------------------------------- HUD */
const hud = new HUD(new Track());
const audio = new RaceAudio();
const rig = new CameraRig(camera, hud.track);
const track = hud.track;

hud.progress(0.03, 'decoding payload…');

/* --------------------------------------------------------------- build world */
let world, terrain, trees, model, race, player, input = { throttle: 0, brake: 0, steer: 0 };
let paused = false;
let lastMsg = '';

async function boot() {
  // 1. payload
  const payload = await decodePayload();
  hud.progress(0.12, 'reading car geometry…');

  // 2. track + terrain + scenery
  world = buildTrackWorld(scene, track, Q.terrain);
  hud.progress(0.28, 'grading terrain…');
  terrain = buildTerrain(scene, track, Q.terrain);
  hud.progress(0.44, 'planting woodland…');
  trees = buildTrees(scene, track, Q.terrain);
  if (Q.trees < 1) {
    trees.trunks.count = Math.floor(trees.count * Q.trees);
    trees.canopy.count = Math.floor(trees.count * Q.trees);
  }

  hud.progress(0.56, 'building grandstands…');
  // main grandstand on the outside of the main straight
  scene.add(grandstand(track, { s0: 45, len: 175, side: 1, rows: 16, name: 'VILLA REGALIA' }));
  scene.add(grandstand(track, { s0: 245, len: 130, side: 1, rows: 11, name: 'REGALIA L-08' }));
  // a second stand on the fast right-hander
  scene.add(grandstand(track, { s0: track.L * 0.525 - 45, len: 95, side: -1, rows: 9, name: 'AERIS' }));
  scene.add(grandstand(track, { s0: track.L * 0.755 - 40, len: 80, side: 1, rows: 8, name: 'NINE DISTRICTS' }));

  buildPit(scene, track, -1);
  buildPaddock(scene, track, -1);
  buildTrackside(scene, track, Q.terrain);
  hud.progress(0.66, 'unpacking the car…');

  // 3. car
  model = await loadCarModel(payload);
  hud.progress(0.9, 'warming up…');

  const playerVeh = new Vehicle(track, { name: 'You', colour: 0xff5a1f });
  player = new Racer(playerVeh, { name: 'YOU', colour: 0xff5a1f });

  const rivals = [
    { name: 'R. VESPER', colour: 0x39c2c9, skill: 0.99, seed: 11 },
    { name: 'A. STRATA', colour: 0xd8dee6, skill: 0.965, seed: 23 },
    { name: 'M. SOLA', colour: 0xf0b429, skill: 0.945, seed: 37 },
  ];
  const racers = [];
  const objs = [];
  playerObj = model.group;
  playerObj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(playerObj);
  objs.push(playerObj);

  for (const r of rivals) {
    const veh = new Vehicle(track, { isAI: true, name: r.name, colour: r.colour });
    const rc = new Racer(veh, { name: r.name, colour: r.colour });
    rc.driver = new AIDriver(track, r.skill, r.seed);
    racers.push(rc);
    const clone = cloneForRival(model, r.colour);
    scene.add(clone.group);
    rc.obj = clone.group;
    rc.wheels = clone.wheels;
    objs.push(clone.group);
  }
  // player lines up third
  racers.splice(2, 0, player);
  playerObj.userData.wheels = model.wheels;

  if (soloCar) { racers.length = 0; racers.push(player); }
  if (autodrive) player.driver = new AIDriver(track, 0.99, 5);
  // sharpen every texture with anisotropic filtering
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  scene.traverse((o) => {
    if (!o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const mt of mats) {
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap']) {
        if (mt && mt[k]) mt[k].anisotropy = aniso;
      }
      if (mt) mt.needsUpdate = true;
    }
  });

  /* ---- cockpit overlay: a camera-space dash, wheel and halo, shown in cockpit view */
  {
    const dark = new THREE.MeshStandardMaterial({ color: 0x15191e, roughness: 0.85, metalness: 0.12 });
    const trim = new THREE.MeshStandardMaterial({ color: 0x2b323a, roughness: 0.5, metalness: 0.5 });
    const rim = new THREE.MeshStandardMaterial({ color: 0x0d1013, roughness: 0.7 });
    const overlay = new THREE.Group();
    const put = (geo, mat, x, y, z, rx = 0, rz = 0) => {
      const o = new THREE.Mesh(geo, mat);
      o.position.set(x, y, z);
      o.rotation.set(rx, 0, rz);
      overlay.add(o);
      return o;
    };
    put(new THREE.BoxGeometry(2.6, 0.10, 0.62), dark, 0, -0.66, -1.15);            // cowl top
    put(new THREE.BoxGeometry(2.7, 0.60, 0.09), dark, 0, -0.93, -1.30);            // dash face
    put(new THREE.BoxGeometry(0.52, 0.15, 0.22), trim, 0, -0.62, -1.26);           // binnacle
    put(new THREE.BoxGeometry(0.26, 0.06, 0.02), new THREE.MeshStandardMaterial({ color: 0x38e5dd, emissive: 0x149e98, emissiveIntensity: 1.1, roughness: 0.35 }), 0, -0.61, -1.15);
    put(new THREE.TorusGeometry(0.26, 0.028, 7, 22), rim, 0, -0.88, -1.06, 1.20);  // wheel
    put(new THREE.BoxGeometry(0.50, 0.034, 0.034), trim, 0, -0.88, -1.06, 1.20);
    put(new THREE.BoxGeometry(0.034, 0.034, 0.50), trim, 0, -0.88, -1.06, 1.20);
    put(new THREE.TorusGeometry(0.78, 0.030, 5, 24), trim, 0, 0.58, -1.25, -1.46); // halo ring
    put(new THREE.BoxGeometry(0.05, 0.72, 0.05), trim, 0, 0.24, -1.38, 0.26);      // halo pillar
    overlay.visible = false;
    overlay.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
    scene.add(camera);
    camera.add(overlay);
    cockpitOverlay = overlay;
  }

  if (driverName) player.name = driverName;
  race = new Race(track, racers, { laps: raceLaps });
  rig.wide = !autostart;
  rig.setMode('cine');
  rig.snapCine(player.veh);
  hud.progress(1, 'ready');
  hud.ready(true);
  updateFacts();
  window.__ready = true;

  if (freeCam) rig.setMode('free');
  if (autostart) {
    document.getElementById('start').classList.add('gone');
    startRace(true);
  }
}

let playerObj = null;
let cockpitOverlay = null;

function cloneForRival(base, colour) {
  const group = base.group.clone(true);
  const wheels = [];
  group.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    if (o.userData && o.userData.wheelPivot) {
      const info = base.wheels.find((w) => w.name === o.userData.wheelPivot);
      if (info) wheels.push({ ...info, pivot: o });
    }
    if (o.isMesh && o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const newMats = mats.map((mm) => {
        const n = (mm.name || '');
        if (n.startsWith('01') || n.startsWith('18')) {
          const c = mm.clone();
          c.color.setHex(colour);
          if (n.startsWith('01')) { c.metalness = 0.35; c.roughness = 0.28; c.clearcoat = 1; c.clearcoatRoughness = 0.06; }
          return c;
        }
        return mm;
      });
      o.material = Array.isArray(o.material) ? newMats : newMats[0];
    }
  });
  return { group, wheels };
}

function updateFacts() {
  const el = document.getElementById('factline');
  if (el) el.textContent = `${(track.L / 1000).toFixed(2)} km · ${track.corners.length} corners`;
  const f2 = document.getElementById('fact2');
  if (f2) {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < track.n; i++) { lo = Math.min(lo, track.y[i]); hi = Math.max(hi, track.y[i]); }
    f2.textContent = `${(hi - lo).toFixed(0)} m elevation · 13.2 m wide`;
  }
}

/* ------------------------------------------------------------------ input */
const keys = new Set();
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return;                      // one-shot actions must not fire on key repeat
  if (k === 'c') { const m = rig.next(); hud.toast(`CAMERA · ${m.toUpperCase()}`, 1.2); }
  if (k === 'p') { paused = !paused; hud.toast(paused ? 'PAUSED' : 'RESUME', 1.2); }
  if (k === 'm') { audio.setMuted(!audio.muted); hud.toast(audio.muted ? 'MUTED' : 'SOUND ON', 1.2); }
  if (k === 'r' && race && race.state === 'racing') resetCar();
  if (k === 'q' && race && race.state === 'racing') { const v = player.veh; if (v.gear < 7) { v.gear++; v.rpm *= 0.75; } }
  if (k === 'e' && race && race.state === 'racing') { const v = player.veh; if (v.gear > 1) { v.gear--; v.rpm *= 1.2; } }
  if (k === 'enter' && race && race.state === 'intro') startRace(false);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

/* gamepad: analog triggers and stick, deadzone + response curve (see input-systems) */
const DEAD = 0.12;
const curve = (v, exp = 1.7) => {
  const a = Math.abs(v);
  if (a <= DEAD) return 0;
  const n = (a - DEAD) / (1 - DEAD);
  return Math.sign(v) * Math.pow(n, exp);
};
const padButtons = [];
function pollPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = pads && pads[0] && pads[0].connected ? pads[0] : null;
  if (!gp) { padButtons.length = 0; return null; }
  return gp;
}

function readInput(dt) {
  const gp = pollPad();
  const up = keys.has('w') || keys.has('arrowup');
  const dn = keys.has('s') || keys.has('arrowdown');
  const brakeKey = keys.has(' ');
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');

  // pad: A = camera, X = reset, B = brake, RT/LT analog, left stick steering
  let padActive = false, targetT = up ? 1 : 0, targetB = brakeKey ? 1 : dn ? 0.55 : 0;
  let targetS = (left ? -1 : 0) + (right ? 1 : 0);
  let rawT = null, rawB = null;
  if (gp) {
    const btn = (i) => (gp.buttons[i] ? (gp.buttons[i].value || (gp.buttons[i].pressed ? 1 : 0)) : 0);
    const trigger = Math.max(btn(7), btn(5) > 0.5 ? 1 : 0);
    const brake = Math.max(btn(6), btn(4) > 0.5 ? 1 : 0);
    const steer = curve(gp.axes[0] || 0);
    rawT = trigger > 0.03 ? trigger : 0;
    rawB = brake > 0.03 ? brake : 0;
    padActive = rawT > 0 || rawB > 0 || steer !== 0;
    if (padActive) { targetS = steer; targetT = rawT; targetB = rawB; }
    const edge = (i) => (btn(i) > 0.5 ? 1 : 0);
    const now = [edge(0), edge(2), edge(9)];
    if (padButtons.length && now[0] && !padButtons[0]) { const m = rig.next(); hud.toast(`CAMERA · ${m.toUpperCase()}`, 1.2); }
    if (padButtons.length && now[1] && !padButtons[1] && race && race.state === 'racing') resetCar();
    if (padButtons.length && now[2] && !padButtons[2]) { paused = !paused; hud.toast(paused ? 'PAUSED' : 'RESUME', 1.2); }
    padButtons[0] = now[0]; padButtons[1] = now[1]; padButtons[2] = now[2];
  }
  // analog sources go straight through, digital keys keep the filter for a progressive pedal
  if (padActive) {
    input.throttle += (targetT - input.throttle) * Math.min(1, dt * 30);
    input.brake += (targetB - input.brake) * Math.min(1, dt * 30);
  } else {
    input.throttle += (targetT - input.throttle) * Math.min(1, dt * 9);
    input.brake += (targetB - input.brake) * Math.min(1, dt * 12);
  }
  input.steer += (targetS - input.steer) * Math.min(1, dt * (padActive ? 18 : 11));
  return input;
}

function resetCar() {
  const v = player.veh;
  const s = v.trackS + 2;
  const lat = track.lineOffsetAt(s);
  v.placeAt(s, lat);
  v.setSpeed(16);
  rig.snap(v);
  hud.toast('RESET', 1.0);
}

/* ------------------------------------------------------------------- start */
function startRace(silent) {
  if (!race) return;
  document.getElementById('start').classList.add('gone');
  hud.showHUD(true);
  if (!silent) audio.start();
  race.beginCountdown();
  rig.wide = false;
  rig.setMode('chase');
  rig.snap(player.veh);
}

document.getElementById('go').addEventListener('click', () => startRace(false));

document.querySelectorAll('#qsel button').forEach((b) => {
  b.classList.toggle('on', b.dataset.q === qName);
  b.addEventListener('click', () => {
    const q = b.dataset.q;
    if (q === qName) return;
    qName = q; Q = QUALITY[q];
    document.querySelectorAll('#qsel button').forEach((x) => x.classList.toggle('on', x.dataset.q === q));
    applyQuality();
  });
});

function applyQuality() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.pr));
  renderer.setSize(window.innerWidth, window.innerHeight);
  const sc = sky.sun.shadow;
  sc.mapSize.set(Q.shadow, Q.shadow);
  if (sc.map) { sc.map.dispose(); sc.map = null; }
  renderer.shadowMap.enabled = Q.shadow > 0;
  if (composer) composer.setPixelRatio(renderer.getPixelRatio());
  if (trees) {
    const shown = Math.floor(trees.count * Q.trees);
    trees.trunks.count = shown; trees.canopy.count = shown;
  }
  hud.toast(`QUALITY · ${qName.toUpperCase()}`, 1.4);
}

/* ------------------------------------------------------------------ resize */
addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  if (composer) { composer.setSize(w, h); composer.setPixelRatio(renderer.getPixelRatio()); }
});

/* -------------------------------------------------------------------- loop */
let last = performance.now();
let acc = 0;
let lastGear = 1;
let hitLatch = false;
const STEP = 1 / 120;

let frameCount = 0;
function frame() {
  frameCount++;
  if (!still || frameCount < 24) requestAnimationFrame(frame);
  const now = performance.now();
  const dt = Math.min(0.06, (now - last) / 1000);
  last = now;
  if (!race) { render(); return; }

  if (!paused) {
    if (warp > 0) {
      for (let i = 0; i < warp; i++) { stepPhysics(STEP); race.update(STEP); }
    } else {
      acc += dt;
      let guard = 0;
      while (acc >= STEP && guard++ < 8) {
        stepPhysics(STEP);
        acc -= STEP;
      }
      race.update(dt);
    }
  }

  syncCars(paused || warp > 0 ? 1 : Math.min(1, acc / STEP));
  spawnEffects(warp > 0 ? 0.12 : dt);
  const speedNorm = Math.min(1, player.veh.speed / 78);

  // ---- feel: continuous vibration for this frame, plus impulse triggers (see game-feel)
  const pv = player.veh;
  let vibe = 0.02 + speedNorm * 0.05;
  if (pv.surface === 'kerb') vibe = 0.40 + speedNorm * 0.35;
  else if (pv.surface === 'verge' || pv.surface === 'runoff') vibe = 0.55 * (0.4 + speedNorm);
  else if (pv.surface === 'grass' || pv.surface === 'gravel') vibe = 0.85 * (0.5 + speedNorm);
  if (pv.gear !== lastGear) { lastGear = pv.gear; rig.addTrauma(0.05); }
  if (pv.wallHit > 1.2 && !hitLatch) { hitLatch = true; rig.addTrauma(Math.min(0.7, 0.12 + pv.wallHit * 0.06)); }
  if (pv.wallHit < 0.4) hitLatch = false;
  rig.setVibe(vibe);
  rig.update(playerObj, player.veh, warp > 0 ? 0.08 : dt, speedNorm);
  if (cockpitOverlay) cockpitOverlay.visible = rig.mode === 'cockpit';
  followSun(player.veh.pos);
  if (!paused) audio.update(player.veh, rig.mode);

  // start lights: HUD panel + the gantry lamps
  const lstep = race.lightsStep;
  hud.lights(race.state === 'racing' && lstep === -1 ? -1 : race.state === 'racing' && race.countdown < 6.6 ? 6 : lstep);
  if (world && world.gantry) {
    const lamps = world.gantry.userData.lamps || [];
    lamps.forEach((l, i) => {
      const on = lstep === 6 ? false : i < lstep;
      const green = lstep === 6;
      if (l.material) {
        l.material.emissive = l.material.emissive || new THREE.Color();
        l.material.emissive.setHex(green ? 0x1fff5a : on ? 0xff2a10 : 0x220804);
        l.material.emissiveIntensity = green || on ? 3.2 : 0.25;
      }
    });
  }
  hud.update(race, dt);
  if (race.message && race.message !== lastMsg) {
    lastMsg = race.message;
    hud.toast(race.message, 2.0);
    race.message = '';
  }
  render();
}

function stepPhysics(dt) {
  if (race.state === 'countdown' || race.state === 'intro') {
    // hold still while the lights are on
  } else if (player.driver) {
    const ai = player.driver.drive(player.veh, dt);
    input = ai;
    player.veh.update(dt, ai);
  } else {
    const inp = readInput(dt);
    player.veh.update(dt, inp);
  }
  for (const c of race.cars) {
    if (!c.driver || c === player) continue;
    if (race.state === 'countdown' || race.state === 'intro') continue;
    const ai = c.driver.drive(c.veh, dt);
    c.veh.update(dt, ai);
  }
  if (player.veh.shiftFlash > 0.1) audio.shift();
  if (player.veh.wallHit > 1.2) audio.impact(player.veh.wallHit / 8);
}

const _lerpH = (a, b, t) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * t;
};

function syncCars(alpha = 1) {
  for (const c of race.cars) {
    const obj = c === player ? playerObj : c.obj;
    const wheels = c === player ? model.wheels : c.wheels;
    if (!obj) continue;
    // display interpolation between the last two fixed steps (see physics-tuning)
    const v = c.veh;
    obj.position.lerpVectors(v.prevPos, v.pos, alpha);
    const h = _lerpH(v.prevH, v.h, alpha);
    obj.rotation.y = Math.PI / 2 - h;          // glTF forward is +Z
    const steer = c.veh.steer;
    for (const w of wheels) {
      w.pivot.rotation.order = 'YXZ';
      w.pivot.rotation.y = w.front ? steer : 0;
      w.pivot.rotation.x = c.veh.wheelSpin;
    }
    if (c === player) {
      const b = c.veh;
      for (const m of model.brakeMats) m.emissiveIntensity = b.brake > 0.12 ? 2.7 : 0.6;
      const rot = model.mats;
      for (const [orig, tuned] of rot) {
        if ((orig.name || '').startsWith('11')) tuned.emissiveIntensity = b.brakeTemp * 1.2;
      }
    }
  }
}

function spawnEffects(dt) {
  for (const c of race.cars) {
    const v = c.veh;
    if (v.speed < 4) continue;
    const h = v.h;
    const fx = Math.cos(h), fz = Math.sin(h);
    const nx = -Math.sin(h), nz = Math.cos(h);
    const dust = v.surface === 'gravel' || v.surface === 'grass' || v.surface === 'verge';
    const rate = dust ? 26 : v.slip * 55;
    const n = Math.min(4, Math.floor(rate * dt + Math.random()));
    const tint = dust
      ? (v.surface === 'grass' ? [0.34, 0.32, 0.22] : [0.55, 0.50, 0.40])
      : [0.80, 0.81, 0.83];
    for (let k = 0; k < n; k++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const bx = v.pos.x - fx * 1.35 + nx * side * 0.82;
      const bz = v.pos.z - fz * 1.35 + nz * side * 0.82;
      particles.spawn(
        bx, v.pos.y + 0.18, bz,
        -fx * (1.5 + Math.random() * 2) + (Math.random() - 0.5) * 1.6,
        0.5 + Math.random() * 1.1,
        -fz * (1.5 + Math.random() * 2) + (Math.random() - 0.5) * 1.6,
        0.55 + Math.random() * 0.7, dust ? 0.85 : 1.25, tint
      );
    }
  }
  particles.update(dt);
}

function followSun(p) {
  const s = sky.sun;
  s.position.set(p.x + sky.sunDir.x * 420, p.y + sky.sunDir.y * 420, p.z + sky.sunDir.z * 420);
  s.target.position.copy(p);
  s.target.updateMatrixWorld();
  sky.sky.position.set(p.x, 0, p.z);
}

function render() {
  if (noRender) return;
  if (composer && Q.post) composer.render();
  else renderer.render(scene, camera);
}

/* sky preset cycling on 'n' (nice for screenshots) */
let presetIdx = Object.keys(TIMES).indexOf(preset);
addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'n') return;
  presetIdx = (presetIdx + 1) % Object.keys(TIMES).length;
  const name = Object.keys(TIMES)[presetIdx];
  sky.sky.visible = false;
  sky.sun.visible = false;
  sky.hemi.visible = false;
  const next = createSky(renderer, scene, name);
  Object.assign(sky, next);
  hud.toast(`LIGHTING · ${name.toUpperCase()}`, 1.4);
});

/* ------------------------------------------------------------------- boot */
boot().catch((err) => {
  console.error(err);
  const load = document.getElementById('load');
  if (load) load.textContent = 'ERROR · ' + (err && err.message ? err.message : err);
  const go = document.getElementById('go');
  if (go) go.textContent = 'Failed to load';
});
frame();

// expose for headless capture / debugging
window.__app = {
  step: (n, every = 30) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      stepPhysics(STEP); race.update(STEP);
      if (i % every === 0) out.push({
        s: +player.veh.trackS.toFixed(1), kmh: +(player.veh.speed * 3.6).toFixed(1),
        lat: +player.veh.lateral.toFixed(1), surf: player.veh.surface, gear: player.veh.gear,
        h: +player.veh.h.toFixed(2), x: +player.veh.pos.x.toFixed(1), z: +player.veh.pos.z.toFixed(1),
      });
    }
    return out;
  },
  pause: (on) => { paused = on; },
  go: () => { if (race) race.release(); },
  sync: () => { syncCars(); },
  draw: () => { render(); },
  get race() { return race; }, get player() { return player; }, get rig() { return rig; },
  get scene() { return scene; }, track, camera, renderer, startRace, THREE,
  get world() { return world; }, get terrain() { return terrain; }, get composer() { return composer; },
  get hud() { return hud; }, get audio() { return audio; },
  setCam: (m) => rig.setMode(m),
};
