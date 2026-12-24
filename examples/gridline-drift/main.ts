
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { advance, clamp, driftAngle, Lap, nearby, ROAD_NETWORK, SkillChain, spawn, STEP, surfaceAt, surfaceHeightAt, TRACK, verifyLap, type CarState, type LapResult } from './physics.ts';
import { buildCar, buildScene3D, loadCarGLB, loadMapGLB, type CarRig, type TimePreset } from './scene3d.ts';
import { DESTINATIONS, DRIFT_ZONES, nearbyColliders, SPEED_TRAPS } from './world.ts';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const $ = (id: string): HTMLElement => document.getElementById(id)!;
const els = {
  speed: $('hud-speed'), gear: $('hud-gear'), rpm: $('rpmfill'), surface: $('hud-surface'),
};
const fmtTime = (ms: number): string => {
  const m = Math.floor(ms / 60000), s = Math.floor(ms % 60000 / 1000), t = Math.floor(ms % 1000 / 100);
  return m + ':' + String(s).padStart(2, '0') + '.' + t;
};
const angleLerp = (a: number, b: number, t: number): number => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 7000);
const world = buildScene3D();
const scene = world.scene;
scene.add(camera);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.4;
await loadMapGLB(world);

let carMesh: CarRig;
let carId = 'kairo';
let carMeshToken = 0;
async function swapCarMesh(id: string): Promise<void> {
  const token = ++carMeshToken;
  let rig: CarRig | null = null;
  try {
    rig = await loadCarGLB(id);
  } catch {
    rig = null;
  }
  if (token !== carMeshToken) return;
  if (carMesh) {
    scene.remove(carMesh.vehicle);
    carMesh.vehicle.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : (mesh.material ? [mesh.material] : []);
      for (const m of mats) m.dispose();
    });
  }
  carMesh = rig || buildCar(id);
  scene.add(carMesh.vehicle);
}
await swapCarMesh(carId);

let car = spawn(0, carId);
let lap = new Lap(30);

const RAIN_N = 650;
const rainPos = new Float32Array(RAIN_N * 3);
for (let i = 0; i < RAIN_N; i++) {
  rainPos[i * 3] = (Math.random() - 0.5) * 76;
  rainPos[i * 3 + 1] = Math.random() * 30;
  rainPos[i * 3 + 2] = (Math.random() - 0.5) * 76;
}
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xa8c4e0, size: 0.16, transparent: true, opacity: 0.55, depthWrite: false }));
rain.frustumCulled = false;
rain.visible = false;
scene.add(rain);

function updateRain(dt: number): void {
  if (!wet) return;
  rain.position.set(car.x, surfaceHeightAt(car.x, car.z, car.hint), car.z);
  for (let i = 0; i < RAIN_N; i++) {
    rainPos[i * 3 + 1] -= 26 * dt;
    if (rainPos[i * 3 + 1] < 0) rainPos[i * 3 + 1] = 30;
  }
  rainGeo.attributes.position.needsUpdate = true;
}

let tickCount = 0;
let puffAcc = 0;
let puffSide = 1;
let trafficHitTick = -9999;
let chain = new SkillChain();
let damage = 0;
let zonePoints = 0;
let currentZone = -1;
const trapLast = SPEED_TRAPS.map(() => -9999);
let xp = 0;
try { xp = Number(localStorage.getItem('gridline-drift-xp')) || 0; } catch {}
let eventTimer: number | null = null;
let currentPreset: TimePreset | null = null;
let orbitYaw = 0.7;
let orbitPitch = 0.32;
let orbitRadius = 10;
let travelIdx = 1;

let prevCar = { ...car };
let wet = false;
let substep = false;
let freeRoam = true;
let finished = false;
let gameState = 'menu';
let lightsOn = true;
let menuAngle = 0.6;
let camMode = 0;
let todIndex = 0;
const TOD_NAMES = ['midday', 'golden', 'dusk'];
const TOD_LABELS = { midday: 'Midday', golden: 'Golden hour', dusk: 'Dusk' };
let quality = 'high';
let best: { carId: string; result: LapResult } | null = null;
try { const raw = localStorage.getItem('gridline-drift-best'); if (raw) best = JSON.parse(raw) as { carId: string; result: LapResult }; } catch {}

const QUALITY: Record<string, { pr: number; shadow: number; view: number; lod: number }> = {
  high: { pr: 2, shadow: 2048, view: 980, lod: 380 },
  med: { pr: 1.5, shadow: 1024, view: 700, lod: 260 },
  low: { pr: 1, shadow: 1024, view: 500, lod: 180 },
};

const keys = new Set<string>();
const touch: Record<string, boolean> = { left: false, right: false, gas: false, brake: false, handbrake: false, nitro: false };
const held = (name: string): boolean => keys.has(name) || touch[name]!;

function readInput() {
  const left = held('arrowleft') || held('a') || touch.left;
  const right = held('arrowright') || held('d') || touch.right;
  return {
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    throttle: held('arrowup') || held('w') || touch.gas ? 1 : 0,
    brake: held('arrowdown') || held('s') || touch.brake ? 1 : 0,
    handbrake: held(' ') || touch.handbrake,
    nitro: held('shift') || touch.nitro,
  };
}

const SKID_MAX = 4096;
const skidPos = new Float32Array(SKID_MAX * 4 * 3);
const skidIdx = new Uint32Array(SKID_MAX * 6);
for (let i = 0; i < SKID_MAX; i++) {
  const a = i * 4, b = i * 6;
  skidIdx[b] = a; skidIdx[b + 1] = a + 1; skidIdx[b + 2] = a + 2;
  skidIdx[b + 3] = a + 2; skidIdx[b + 4] = a + 1; skidIdx[b + 5] = a + 3;
}
const skidGeo = new THREE.BufferGeometry();
skidGeo.setAttribute('position', new THREE.BufferAttribute(skidPos, 3));
skidGeo.setIndex(new THREE.BufferAttribute(skidIdx, 1));
skidGeo.setDrawRange(0, 0);
const skidMesh = new THREE.Mesh(skidGeo, new THREE.MeshBasicMaterial({ color: 0x0b0b0d, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
skidMesh.frustumCulled = false;
skidMesh.renderOrder = 2;
scene.add(skidMesh);
let skidHead = 0;
let skidCount = 0;
let lastSkid: [number, number] | null = null;

let lastSkidL: [number, number] | null = null;
let lastSkidR: [number, number] | null = null;
function addSkid(x: number, z: number, yaw: number): void {
  const rx = Math.cos(yaw), rz = Math.sin(yaw);
  const fx = Math.sin(yaw), fz = -Math.cos(yaw);
  const cx = x - fx * 1.33, cz = z - fz * 1.33;
  const curL: [number, number] = [cx - rx * 0.8, cz - rz * 0.8];
  const curR: [number, number] = [cx + rx * 0.8, cz + rz * 0.8];
  if (lastSkid && Math.hypot(cx - lastSkid[0], cz - lastSkid[1]) < 0.55) return;
  const prevL = lastSkidL ?? curL;
  const prevR = lastSkidR ?? curR;
  lastSkid = [cx, cz];
  lastSkidL = curL;
  lastSkidR = curR;
  const q = skidHead;
  skidHead = (skidHead + 1) % SKID_MAX;
  skidCount = Math.min(SKID_MAX, skidCount + 1);
  const put = (vi: number, px: number, pz: number): void => {
    skidPos[vi * 3] = px;
    skidPos[vi * 3 + 1] = surfaceHeightAt(px, pz, car.hint) + 0.06;
    skidPos[vi * 3 + 2] = pz;
  };
  put(q * 4, prevL[0], prevL[1]);
  put(q * 4 + 1, prevR[0], prevR[1]);
  put(q * 4 + 2, curL[0], curL[1]);
  put(q * 4 + 3, curR[0], curR[1]);
  skidGeo.attributes.position.needsUpdate = true;
  skidGeo.setDrawRange(0, skidCount * 6);
}

const PMAX = 900;
const pPos = new Float32Array(PMAX * 3);
const pCol = new Float32Array(PMAX * 3);
const pVel = new Float32Array(PMAX * 3);
const pLife = new Float32Array(PMAX);
let pHead = 0;
const dotTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.55, map: dotTex, transparent: true, depthWrite: false, vertexColors: true, opacity: 0.45 }));
points.frustumCulled = false;
points.renderOrder = 3;
scene.add(points);
for (let i = 0; i < PMAX; i++) pPos[i * 3 + 1] = -100;

function spawnParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number, r: number, g: number, b: number): void {
  const i = pHead;
  pHead = (pHead + 1) % PMAX;
  pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
  pVel[i * 3] = vx; pVel[i * 3 + 1] = vy; pVel[i * 3 + 2] = vz;
  pCol[i * 3] = r; pCol[i * 3 + 1] = g; pCol[i * 3 + 2] = b;
  pLife[i] = 0.45 + Math.random() * 0.55;
}

function updateParticles(dt: number): void {
  for (let i = 0; i < PMAX; i++) {
    if (pLife[i] <= 0) continue;
    pLife[i] -= dt;
    if (pLife[i] <= 0) { pPos[i * 3 + 1] = -100; continue; }
    pPos[i * 3] += pVel[i * 3] * dt;
    pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt;
    pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
    pVel[i * 3 + 1] += dt * 1.2;
  }
  pGeo.attributes.position.needsUpdate = true;
  pGeo.attributes.color.needsUpdate = true;
}

interface AudioRig { ctxA: AudioContext; osc: OscillatorNode; sub: OscillatorNode; filter: BiquadFilterNode; gain: GainNode; nGain: GainNode; }
let audio: AudioRig | null = null;
function toggleSound(on: boolean): void {
  if (on && !audio) {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctxA = new AudioCtor();
    const osc = ctxA.createOscillator();
    osc.type = 'sawtooth';
    const sub = ctxA.createOscillator();
    sub.type = 'square';
    const filter = ctxA.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    const gain = ctxA.createGain();
    gain.gain.value = 0.0;
    osc.connect(filter); sub.connect(filter); filter.connect(gain); gain.connect(ctxA.destination);
    osc.start(); sub.start();
    const noiseBuf = ctxA.createBuffer(1, ctxA.sampleRate, ctxA.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctxA.createBufferSource();
    noise.buffer = noiseBuf; noise.loop = true;
    const nFilter = ctxA.createBiquadFilter();
    nFilter.type = 'bandpass'; nFilter.frequency.value = 900;
    const nGain = ctxA.createGain();
    nGain.gain.value = 0;
    noise.connect(nFilter); nFilter.connect(nGain); nGain.connect(ctxA.destination);
    noise.start();
    audio = { ctxA, osc, sub, filter, gain, nGain };
  }
  if (audio) {
    if (on) audio.ctxA.resume(); else { audio.gain.gain.value = 0; audio.nGain.gain.value = 0; }
  }
}

function updateAudio(): void {
  if (!audio) return;
  const rpmT = car.rpm / 8440;
  audio.osc.frequency.value = 42 + rpmT * 235;
  audio.sub.frequency.value = (42 + rpmT * 235) * 0.5;
  audio.filter.frequency.value = 380 + rpmT * 2100 + car.gas * 500;
  audio.gain.gain.value = 0.028 + car.gas * 0.045;
  audio.nGain.gain.value = clamp(Math.abs(car.forward) / 45, 0, 1) * 0.05 + car.skid * 0.05;
}

function updateCarButtons() {
  document.querySelectorAll<HTMLElement>('[data-car]').forEach((b) => b.classList.toggle('selected', b.dataset.car === carId));
}

let renderScaleFactor = 1;
let govRung = 0;
let govGood = 0;
let govCool = 0;
let govNoticeT = 0;
let govBound = 'gpu';
let frameWorkMs = 4;
let govViewNow = QUALITY.high.view;
let govLodNow = QUALITY.high.lod;
const GOV_LADDERS: Record<string, string[]> = {
  gpu: ['scale85', 'shadow1024', 'scale70', 'view78', 'shadowOff', 'scale60'],
  cpu: ['view85', 'scale85', 'view68', 'shadow1024', 'scale70', 'shadowOff'],
};
function applyGov() {
  const q = QUALITY[quality];
  const active = GOV_LADDERS[govBound].slice(0, govRung);
  let scale = 1, shadow = q.shadow, viewF = 1, shadowsOff = false;
  for (const step of active) {
    if (step === 'scale85') scale = Math.min(scale, 0.85);
    else if (step === 'scale70') scale = Math.min(scale, 0.7);
    else if (step === 'scale60') scale = Math.min(scale, 0.6);
    else if (step === 'shadow1024') shadow = Math.min(shadow, 1024);
    else if (step === 'shadowOff') shadowsOff = true;
    else if (step === 'view85') viewF = Math.min(viewF, 0.85);
    else if (step === 'view78') viewF = Math.min(viewF, 0.78);
    else if (step === 'view68') viewF = Math.min(viewF, 0.68);
  }
  renderScaleFactor = scale;
  govViewNow = q.view * viewF;
  govLodNow = q.lod * (viewF < 1 ? Math.max(0.8, viewF) : 1);
  world.sun.castShadow = !shadowsOff;
  if (world.sun.shadow.mapSize.x !== shadow) {
    world.sun.shadow.mapSize.set(shadow, shadow);
    if (world.sun.shadow.map) { world.sun.shadow.map.dispose(); world.sun.shadow.map = null; }
  }
  applyPixelRatio();
}
function applyPixelRatio() {
  const q = QUALITY[quality];
  const base = Math.min(window.devicePixelRatio || 1, q.pr);
  renderer.setPixelRatio(base * renderScaleFactor);
}

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = clamp(camera.fov, 47.5, 78);
  camera.updateProjectionMatrix();
  applyPixelRatio();
}
window.addEventListener('resize', resize);

function setQuality(name: string): void {
  quality = name;
  govRung = 0;
  govGood = 0;
  govCool = 0;
  document.querySelectorAll<HTMLElement>('[data-quality]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.quality === name)));
  applyGov();
}

function reset(nextCarId?: string): void {
  if (nextCarId && nextCarId !== carId) {
    carId = nextCarId;
    swapCarMesh(carId);
  }
  car = spawn(30, carId);
  prevCar = { ...car };
  lap = new Lap(car.s);
  chain = new SkillChain();
  damage = 0;
  zonePoints = 0;
  currentZone = -1;
  finished = false;
  skidHead = 0; skidCount = 0; lastSkid = null; lastSkidL = null; lastSkidR = null;
  skidGeo.setDrawRange(0, 0);
  for (let i = 0; i < PMAX; i++) { pLife[i] = 0; pPos[i * 3 + 1] = -100; }
  camYaw = car.yaw;
  camOffset = 0;
  updateCarButtons();
}

let wheelSpin = 0;
let bodyRoll = 0;
let bodyPitch = 0;
let camYaw = 0;
let camOffset = 0;
let dragging = false;
let dragX = 0;
let dragY = 0;

canvas.addEventListener('pointerdown', (e) => { dragging = true; dragX = e.clientX; dragY = e.clientY; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  camOffset -= (e.clientX - dragX) * 0.005;
  dragX = e.clientX;
  dragY = e.clientY;
});
canvas.addEventListener('pointerup', () => { dragging = false; });
canvas.addEventListener('pointercancel', () => { dragging = false; });

function stepOnce() {
  tickCount++;
  prevCar = { ...car };
  const input = readInput();
  if (assistsOn && !input.handbrake) {
    if (input.throttle > 0 && car.ndSlipR > 0.9) input.throttle *= clamp(1 - (car.ndSlipR - 0.9) * 1.1, 0.35, 1);
    const ndTotal = (car.ndSlipF + car.ndSlipR) / 2;
    if (input.brake > 0 && ndTotal > 1.02 && Math.abs(car.forward) * 3.6 > 25) input.brake *= clamp(1 - (ndTotal - 1.02) * 1.3, 0.45, 1);
  }
  if (!freeRoam) lap.record(input);
  const colliders = freeRoam ? nearbyColliders(world.data.colliders, car.x, car.z, 70) : null;
  let hit = advance(car, input, STEP, { substep, wet, freeRoam, colliders });
  const speedNow = Math.hypot(car.forward, car.sideways);

  if (hit && car.impact > 2) damage = clamp(damage + car.impact * 1.35, 0, 100);


  if (!freeRoam) lap.advance(car, hit);
  wheelSpin -= car.forward * STEP / 0.3266;
  if (damage > 45 && tickCount % 9 === 0) {
    const nfx = Math.sin(car.yaw), nfz = -Math.cos(car.yaw);
    spawnParticle(car.x + nfx * 1.9, surfaceHeightAt(car.x, car.z, car.hint) + 1.05, car.z + nfz * 1.9,
      (Math.random() - 0.5) * 1.5, 2.2, (Math.random() - 0.5) * 1.5, 0.22, 0.22, 0.24);
  }
  puffAcc += speedNow * STEP;
  if (car.skid > 0.2 || (car.surface === 'Gravel' && Math.abs(car.forward) > 12)) {
    addSkid(car.x, car.z, car.yaw);
    if (puffAcc > 1.4) {
    puffAcc = 0;
    puffSide = -puffSide;
    const fx = Math.sin(car.yaw), fz = -Math.cos(car.yaw);
    const rx = Math.cos(car.yaw), rz = Math.sin(car.yaw);
    const side = puffSide * 0.8;
    const px = car.x - fx * 1.33 + rx * side;
    const pz = car.z - fz * 1.33 + rz * side;
    const py = surfaceHeightAt(px, pz, car.hint) + 0.25;
    const water = car.surface === 'Water';
    const dusty = car.surface === 'Gravel' || car.surface === 'Dirt';
    spawnParticle(px, py, pz,
      -fx * car.forward * 0.25 + (Math.random() - 0.5) * 2,
      1 + Math.random() * 2,
      -fz * car.forward * 0.25 + (Math.random() - 0.5) * 2,
      water ? 0.75 : dusty ? 0.72 : 0.82,
      water ? 0.85 : dusty ? 0.62 : 0.84,
      water ? 0.95 : dusty ? 0.45 : 0.88);
    }
  }
}

const camNames = ['Chase cam', 'Low chase', 'Bonnet cam', 'Drone cam'];
const camPos = new THREE.Vector3(0, 4, 10);
const lookTarget = new THREE.Vector3();
let smoothFov = 62;

function updateCamera(dt: number, renderX: number, renderZ: number, renderYaw: number, carY: number): void {
  const speed = Math.hypot(car.forward, car.sideways);
  const vx = Math.sin(car.yaw) * car.forward + Math.cos(car.yaw) * car.sideways;
  const vz = -Math.cos(car.yaw) * car.forward + Math.sin(car.yaw) * car.sideways;
  const velHeading = Math.atan2(vx, -vz);
  const baseYaw = speed > 1.2 ? velHeading : car.yaw;
  if (!dragging) camOffset *= Math.exp(-dt * 0.7);
  const rate = clamp(3.2 - speed * 0.025, 0.9, 3.2);
  camYaw = angleLerp(camYaw, baseYaw, 1 - Math.exp(-dt * rate));
  const effYaw = camYaw + camOffset;
  const dir = new THREE.Vector3(Math.sin(effYaw), 0, -Math.cos(effYaw));

  if (camMode === 2) {
    carMesh.vehicle.updateMatrixWorld();
    const p = carMesh.vehicle.localToWorld(new THREE.Vector3(0, 1.05, -2.1));
    const ahead = carMesh.vehicle.localToWorld(new THREE.Vector3(0, 0.82, -28));
    camera.position.copy(p);
    lookTarget.copy(ahead);
  } else if (camMode === 3) {
    const a = performance.now() / 1000 * 0.22 + camYaw;
    camera.position.set(renderX + Math.sin(a) * 11, carY + 4.6, renderZ - Math.cos(a) * 11);
    lookTarget.set(renderX, carY + 0.9, renderZ);
  } else {
    const low = camMode === 1;
    const dist = low ? 6.4 : 7.4 + speed * 0.03;
    const height = low ? 1.15 : 2.05 + speed * 0.008;
    camPos.set(renderX - dir.x * dist, carY + height, renderZ - dir.z * dist);
    const groundAtCam = surfaceHeightAt(camPos.x, camPos.z, car.hint) + 0.55;
    camPos.y = Math.max(camPos.y, groundAtCam);
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 14));
    lookTarget.set(renderX + dir.x * 5, carY + (low ? 0.75 : 1.0), renderZ + dir.z * 5);
  }
  camera.lookAt(lookTarget);
  camera.rotation.z += clamp(camOffset * -0.12, -0.05, 0.05);

  const speedKmh = speed * 3.6;
  const targetFov = camMode === 2 ? 66 + clamp(speedKmh - 80, 0, 160) * 0.08
    : 60 + clamp(speedKmh - 50, 0, 170) * 0.075 + (car.nitroTicks > 0 ? 5 : 0);
  smoothFov += (clamp(targetFov, 55, 80) - smoothFov) * Math.min(1, dt * 5);
  if (Math.abs(camera.fov - smoothFov) > 0.05) {
    camera.fov = smoothFov;
    camera.updateProjectionMatrix();
  }
}

function updateVehicle(alpha: number, time: number): { x: number; z: number; yaw: number; y: number } {
  const x = prevCar.x + (car.x - prevCar.x) * alpha;
  const z = prevCar.z + (car.z - prevCar.z) * alpha;
  const yaw = angleLerp(prevCar.yaw, car.yaw, alpha);
  const y = surfaceHeightAt(x, z, car.hint);
  carMesh.vehicle.position.set(x, y, z);
  carMesh.vehicle.rotation.order = 'YXZ';
  carMesh.vehicle.rotation.y = -yaw;
  carMesh.vehicle.rotation.x = Math.atan(car.grade || 0) * 0.72;

  const rx = Math.cos(yaw), rz = Math.sin(yaw);
  const hRight = surfaceHeightAt(x + rx * 0.85, z + rz * 0.85, car.hint);
  const hLeft = surfaceHeightAt(x - rx * 0.85, z - rz * 0.85, car.hint);
  const terrainRoll = clamp(Math.atan2(hLeft - hRight, 1.7) * 0.55, -0.14, 0.14);
  bodyRoll += (clamp(-car.yawRate * car.forward * 0.0036, -0.085, 0.085) + terrainRoll - bodyRoll) * 0.16;
  bodyPitch += (clamp((car.gas - (car.braking ? 0.7 : 0)) * -0.035, -0.05, 0.05) - bodyPitch) * 0.12;
  carMesh.body.rotation.z = bodyRoll;
  carMesh.body.rotation.x = bodyPitch;
  carMesh.body.position.y = Math.sin(time * 27) * clamp(Math.abs(car.forward) / 40, 0, 1) * 0.008 + car.skid * Math.sin(time * 43) * 0.006;

  for (const w of carMesh.wheels) {
    if (w.front) w.steerG.rotation.y = car.wheelAngle;
    w.spin.rotation.x = wheelSpin;
  }
  for (const m of carMesh.tailMats || [carMesh.tailMat]) m.emissiveIntensity = car.braking ? 2.6 : (lightsOn ? 1.5 : 0.55);
  carMesh.flame.visible = car.nitroTicks > 0;
  if (carMesh.flame.visible) carMesh.flame.scale.set(1, 1, 0.8 + Math.random() * 0.7);
  const lf = lightsOn ? Math.max(world.state.headlightFactor, 0.55) : 0;
  for (const s of carMesh.headlights) s.intensity = lf * 300;
  for (const m of carMesh.headMats || [carMesh.headMat]) m.emissiveIntensity = lightsOn ? 1.2 + lf * 3 : 0.35;

  world.sun.position.set(x + world.state.sunDir.x * 170, world.state.sunDir.y * 170 + y, z + world.state.sunDir.z * 170);
  world.sun.target.position.set(x, y, z);
  world.sun.target.updateMatrixWorld();
  return { x, z, yaw, y };
}


function updateHud() {
  els.speed.textContent = String(Math.round(Math.abs(car.forward) * 3.6));
  els.gear.textContent = car.gear === 0 ? 'R' : String(car.gear);
  els.rpm.style.width = Math.round(Math.min(100, car.rpm / 8440 * 100)) + '%';
  els.surface.textContent = car.surface + (wet ? ' · wet' : '');
}
let lastTs = 0;
let acc = 0;
let statTimer = 0;
let fpsFrames = 0;
let fpsTime = 0;
let goodSeconds = 0;
let chunkTimer = 0;
let currentFps = 0;

function frame(ts: number): void {
  requestAnimationFrame(frame);
  if (!lastTs) lastTs = ts;
  let dt = (ts - lastTs) / 1000;
  lastTs = ts;
  if (dt > 0.25) dt = 0.25;
  if (dt <= 0) dt = 0.001;
  const workStart = performance.now();

  fpsFrames++; fpsTime += dt;
  if (fpsTime >= 1) {
    currentFps = fpsFrames / fpsTime;
    fpsFrames = 0; fpsTime = 0;
    {
      if (govCool > 0) govCool--;
      if (govNoticeT > 0) govNoticeT--;
      const bound = frameWorkMs > (1000 / Math.max(1, currentFps)) * 0.55 ? 'cpu' : 'gpu';
      if (bound !== govBound && govRung === 0) govBound = bound;
      if (currentFps < 50) {
        govGood = 0;
        if (govCool <= 0 && govRung < GOV_LADDERS[govBound].length) {
          govRung++;
          govCool = 3;
          applyGov();
        }
      } else if (currentFps > 58.5) {
        govGood++;
        if (govGood >= 6 && govRung > 0 && govCool <= 0) {
          govRung--;
          govGood = 0;
          govCool = 3;
          applyGov();
        }
      } else govGood = 0;
    }
  }

  if (gameState === 'drive') {
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard++ < 40) {
      stepOnce();
      acc -= STEP;
    }
    if (guard >= 40) acc = 0;
  } else {
    acc = 0;
  }
  const alpha = gameState === 'drive' ? clamp(acc / STEP, 0, 1) : 1;
  const posed = updateVehicle(alpha, ts / 1000);
  updateCamera(dt, posed.x, posed.z, posed.yaw, posed.y);
  if (gameState === 'menu') {
    menuAngle += dt * 0.18;
    const gy = surfaceHeightAt(car.x, car.z, car.hint);
    camera.position.set(car.x + Math.sin(menuAngle) * 9.5, gy + 2.3, car.z + Math.cos(menuAngle) * 9.5);
    camera.lookAt(car.x, gy + 0.9, car.z);
  }
  updateParticles(dt);
  updateAudio();

  chunkTimer -= dt;
  if (chunkTimer <= 0) {
    chunkTimer = 0.25;
    world.updateChunks(car.x, car.z, govViewNow, govLodNow);
  }
  updateRain(dt);
  world.updateSkyAndClouds(car.x, car.z, dt);

  renderer.render(scene, camera);
  frameWorkMs = frameWorkMs * 0.85 + (performance.now() - workStart) * 0.15;

  statTimer -= dt;
  if (statTimer <= 0) {
    statTimer = 0.05;
    updateHud();
  }

}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return;
  keys.add(k);
  if (k === 'escape') { togglePause(); return; }
  if (gameState !== 'drive') return;
  if (k === 'r') reset();
  if (k === 'c') camMode = (camMode + 1) % 4;
  if (k === 'l') { lightsOn = !lightsOn; syncToggle('tgl-lights', lightsOn); }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

let assistsOn = true;
let soundOn = false;
const menuMain = $('menu-main');
const menuPause = $('menu-pause');
const hudEl = $('hud');

function syncToggle(id: string, on: boolean): void {
  $(id).setAttribute('aria-pressed', String(on));
}

function selectCar(id: string): void {
  document.querySelectorAll<HTMLElement>('[data-car]').forEach((b) => b.classList.toggle('selected', b.dataset.car === id));
  if (id !== carId) reset(id);
}
document.querySelectorAll<HTMLElement>('[data-car]').forEach((b) => b.addEventListener('click', () => selectCar(b.dataset.car!)));

document.querySelectorAll<HTMLElement>('[data-quality]').forEach((b) => b.addEventListener('click', () => setQuality(b.dataset.quality!)));

function applyTod(name: string): void {
  todIndex = TOD_NAMES.indexOf(name);
  currentPreset = world.applyTimeOfDay(name);
  if (wet) (scene.fog as THREE.FogExp2).density = currentPreset.fogDensity * 1.8;
  renderer.toneMappingExposure = currentPreset.exposure;
  document.querySelectorAll<HTMLElement>('[data-tod]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tod === name)));
}
document.querySelectorAll<HTMLElement>('[data-tod]').forEach((b) => b.addEventListener('click', () => applyTod(b.dataset.tod!)));

function enterDrive() {
  gameState = 'drive';
  keys.clear();
  menuMain.classList.add('hidden');
  menuPause.classList.add('hidden');
  hudEl.classList.remove('hidden');
  if (!soundOn) {
    soundOn = true;
    syncToggle('tgl-sound', true);
    toggleSound(true);
  }
  setTimeout(() => $('hint').classList.add('fade'), 7000);
}

function openPause() {
  if (gameState !== 'drive') return;
  gameState = 'pause';
  keys.clear();
  menuPause.classList.remove('hidden');
}

function closePause() {
  if (gameState !== 'pause') return;
  gameState = 'drive';
  menuPause.classList.add('hidden');
}

function togglePause() {
  if (gameState === 'drive') openPause();
  else if (gameState === 'pause') closePause();
}

$('btn-drive').addEventListener('click', enterDrive);
$('btn-resume').addEventListener('click', closePause);
$('btn-menu').addEventListener('click', openPause);
$('btn-reset-car').addEventListener('click', () => { reset(); closePause(); });
$('btn-main-menu').addEventListener('click', () => {
  gameState = 'menu';
  menuPause.classList.add('hidden');
  hudEl.classList.add('hidden');
  menuMain.classList.remove('hidden');
  reset();
  keys.clear();
});
$('tgl-sound').addEventListener('click', () => {
  soundOn = !soundOn;
  syncToggle('tgl-sound', soundOn);
  toggleSound(soundOn);
});
$('tgl-assists').addEventListener('click', () => {
  assistsOn = !assistsOn;
  syncToggle('tgl-assists', assistsOn);
});
$('tgl-wet').addEventListener('click', () => {
  wet = !wet;
  syncToggle('tgl-wet', wet);
  rain.visible = wet;
  if (currentPreset) (scene.fog as THREE.FogExp2).density = currentPreset.fogDensity * (wet ? 1.8 : 1);
});
$('tgl-substep').addEventListener('click', () => {
  substep = !substep;
  syncToggle('tgl-substep', substep);
});
$('tgl-lights').addEventListener('click', () => {
  lightsOn = !lightsOn;
  syncToggle('tgl-lights', lightsOn);
});
document.querySelectorAll<HTMLElement>('[data-touch]').forEach((btn) => {
  const name = btn.dataset.touch!;
  const on = (e: PointerEvent): void => { e.preventDefault(); touch[name] = true; };
  const off = (e: PointerEvent): void => { e.preventDefault(); touch[name] = false; };
  btn.addEventListener('pointerdown', on);
  btn.addEventListener('pointerup', off);
  btn.addEventListener('pointerleave', off);
  btn.addEventListener('pointercancel', off);
});

currentPreset = world.applyTimeOfDay('golden');
todIndex = 1;
renderer.toneMappingExposure = 1.12;
document.querySelectorAll<HTMLElement>('[data-tod]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tod === 'golden')));
setQuality('high');
reset();
resize();
requestAnimationFrame(frame);
