export const STEP = 1 / 120;
export const SUBSTEPS = 4;
export const NITRO_DURATION = 2;
export const NITRO_COOLDOWN = 5;
export const WHEELBASE = 2.665;
export const GRAVITY = 9.81;
export const FRICTION: Record<SurfaceName, number> = { Asphalt: 1.87, Concrete: 1.73, Gravel: 1.55, Dirt: 1.28, Grass: 1.02, Water: 0.55 };
export const WORLD_RADIUS = 980;
export const WATER_LEVEL = -1.5;

export type SurfaceName = 'Asphalt' | 'Concrete' | 'Gravel' | 'Dirt' | 'Grass' | 'Water';
export type RoadKind = 'Asphalt' | 'Gravel';

export interface TrackSample { x: number; z: number; s: number; tx: number; tz: number; rx: number; rz: number; }
export interface TrackData { samples: TrackSample[]; length: number; halfWidth: number; boundary: number; }
export interface NearbyResult { s: number; d: number; index: number; tx: number; tz: number; rx: number; rz: number; }
export interface RoadPoint { x: number; z: number; y: number; s: number; }
export interface NetworkRoad { id: string; name: string; kind: RoadKind; points: RoadPoint[]; closed: boolean; }
export interface RoadAnchorPoint extends RoadPoint { kind: SurfaceName; road: string; }
export interface NearestRoadResult extends RoadAnchorPoint { d: number; }
export interface Collider { x: number; z: number; r: number; }

export interface CarProfile {
  id: string; name: string; drive: string; rearShare: number;
  power: number; grip: number; note: string;
}

export interface AxleThermal { surf: number[]; bulk: number[]; gas: number; }

export interface CarState {
  carId: string; x: number; z: number; s: number; yaw: number; hint: number;
  forward: number; sideways: number; yawRate: number; steering: number; wheelAngle: number;
  gas: number; lock: number; skid: number; transfer: number; lift: number;
  gear: number; rpm: number; boost: number; shiftTime: number;
  nitroTicks: number; cooldownTicks: number; nitroHeld: boolean;
  wrongWayTicks: number; recovered: boolean; impact: number; braking: boolean;
  tyre: number[]; wear: number; grade: number; surface: SurfaceName;
  deflF: number; deflR: number; ndSlipF: number; ndSlipR: number;
  tyrePressure: number; gasTemp: number; latGSmooth: number; latSide: number;
  thF: AxleThermal; thR: AxleThermal;
  brakeTime?: number;
}

export interface DriveInput {
  steer: number; throttle: number; brake: number;
  handbrake?: boolean; nitro?: boolean;
}

export interface DriveOpts { freeRoam?: boolean; colliders?: Collider[] | null; }
export interface AdvanceOpts { substep?: boolean; wet?: boolean; freeRoam?: boolean; colliders?: Collider[] | null; }
export interface VerifyOpts { substep?: boolean; wet?: boolean; carId?: string; }

export interface LapRecording { start: number; controls: number[][]; }
export interface LapResult { points: number; distance: number; ms: number; }
export interface ChainEvent { type: string; points: number; }

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export function smooth(x: number, a: number, b: number): number {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

const CONTROL = [
  [0, 150], [60, 150], [110, 130], [150, 90], [160, 40], [140, -10],
  [150, -70], [120, -120], [60, -150], [-10, -150], [-70, -130],
  [-120, -90], [-140, -30], [-120, 20], [-130, 80], [-90, 120], [-40, 140],
].map(([x, z]) => [x * 2.8, z * 2.8]);

function catmull(p0: number[], p1: number[], p2: number[], p3: number[], t: number): number[] {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(): TrackData {
  const pts: number[][] = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    const steps = 24;
    for (let j = 0; j < steps; j++) pts.push(catmull(p0, p1, p2, p3, j / steps));
  }

  const samples: TrackSample[] = [];
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    const [nx, nz] = pts[(i + 1) % pts.length];
    if (i > 0) s += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
    const len = Math.hypot(nx - x, nz - z) || 1;
    const tx = (nx - x) / len, tz = (nz - z) / len;
    samples.push({ x, z, s, tx, tz, rx: tz, rz: -tx });
  }
  const length = s + Math.hypot(pts[0][0] - pts.at(-1)![0], pts[0][1] - pts.at(-1)![1]);
  return { samples, length, halfWidth: 6, boundary: 8.5 };
}

export const TRACK = buildTrack();
export const wrapS = (s: number): number => ((s % TRACK.length) + TRACK.length) % TRACK.length;

export function nearby(x: number, z: number, hint = 0): NearbyResult {
  const { samples } = TRACK;
  let best = hint, bestD = Infinity;
  for (let k = -40; k <= 40; k++) {
    const i = (hint + k + samples.length) % samples.length;
    const d = (x - samples[i].x) ** 2 + (z - samples[i].z) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  if (bestD > 60 * 60) {
    for (let i = 0; i < samples.length; i++) {
      const d = (x - samples[i].x) ** 2 + (z - samples[i].z) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  const smp = samples[best];
  const d = (x - smp.x) * smp.rx + (z - smp.z) * smp.rz;
  return { s: smp.s, d, index: best, tx: smp.tx, tz: smp.tz, rx: smp.rx, rz: smp.rz };
}

export function surfaceAt(s: number): SurfaceName {
  const f = wrapS(s) / TRACK.length;
  return (f >= 0.24 && f <= 0.46) || (f >= 0.68 && f <= 0.86) ? 'Gravel' : 'Asphalt';
}

export function trackElevation(s: number): number {
  return 0;
}

export function rawHeight(x: number, z: number): number {
  return 0;
}

function samplePolyline(controls: number[][], closed: boolean): number[][] {
  const pts: number[][] = [];
  const n = controls.length;
  const spans = closed ? n : n - 1;
  for (let i = 0; i < spans; i++) {
    const p0 = controls[(i - 1 + n) % n];
    const p1 = controls[i];
    const p2 = controls[(i + 1) % n];
    const p3 = controls[(i + 2) % n];
    const steps = 16;
    for (let j = 0; j < steps; j++) {
      const point = catmull(p0, p1, p2, p3, j / steps);
      if (!closed && i === 0 && j === 0) pts.push([p1[0], p1[1]]);
      pts.push(point);
    }
  }
  if (!closed) pts.push([controls[n - 1][0], controls[n - 1][1]]);
  return pts;
}

function nearestTrackPoint(x: number, z: number): TrackSample {
  let best: TrackSample = TRACK.samples[0];
  let bestD = Infinity;
  for (const smp of TRACK.samples) {
    const d = (x - smp.x) ** 2 + (z - smp.z) ** 2;
    if (d < bestD) { bestD = d; best = smp; }
  }
  return best;
}

function buildNetworkRoad(id: string, name: string, kind: RoadKind, controls: number[][]): NetworkRoad {
  const snapped = controls.map(([x, z], i) => {
    if (i === 0 || i === controls.length - 1) {
      const smp = nearestTrackPoint(x, z);
      return [smp.x, smp.z];
    }
    return [x, z];
  });
  const raw = samplePolyline(snapped, false);
  const ys = raw.map(([x, z]) => rawHeight(x, z));
  const smoothYs = ys.map((_, i) => {
    let sum = 0, count = 0;
    for (let k = -5; k <= 5; k++) {
      const j = clamp(i + k, 0, ys.length - 1);
      sum += ys[j]; count++;
    }
    return sum / count;
  });
  const startSmp = nearestTrackPoint(snapped[0][0], snapped[0][1]);
  const endSmp = nearestTrackPoint(snapped[snapped.length - 1][0], snapped[snapped.length - 1][1]);
  const startY = trackElevation(startSmp.s);
  const endY = trackElevation(endSmp.s);
  const taper = 18;
  const points = raw.map(([x, z], i) => {
    let y = smoothYs[i];
    if (i < taper) y = lerp(startY, y, i / taper);
    const fromEnd = raw.length - 1 - i;
    if (fromEnd < taper) y = lerp(y, endY, fromEnd / taper);
    y = Math.max(y, WATER_LEVEL + 0.6);
    return { x, z, y, s: i };
  });
  return { id, name, kind, points, closed: false };
}

export const ROAD_NETWORK = [
  buildNetworkRoad('harbor', 'Harbor Road', 'Asphalt', [[0, 420], [-15, 300], [10, 190], [-25, 80], [15, -40], [-10, -160], [20, -280], [0, -400]]),
  buildNetworkRoad('meadow', 'Meadow Road', 'Asphalt', [[-360, 60], [-240, 25], [-120, -15], [0, -30], [150, -5], [260, 30], [420, 90]]),
  buildNetworkRoad('cedar', 'Cedar Pass', 'Gravel', [[-336, -252], [-240, -190], [-150, -230], [-60, -170], [40, -215], [140, -160], [230, -200], [360, -60]]),
  buildNetworkRoad('shore', 'South Shore Road', 'Asphalt', [[420, 252], [360, 330], [250, 390], [120, 430], [0, 420], [-150, 400], [-280, 360], [-364, 224]]),
];

function reconcileRoadHeights() {
  const mains = TRACK.samples.map((smp) => ({ x: smp.x, z: smp.z, y: trackElevation(smp.s) }));
  const radius = 48;
  for (let pass = 0; pass < 3; pass++) {
    for (const road of ROAD_NETWORK) {
      for (const pt of road.points) {
        let ty = 0, tw = 0;
        for (const m of mains) {
          const d = Math.hypot(pt.x - m.x, pt.z - m.z);
          if (d < radius) { const w = 0.9 * (1 - smooth(d, 8, radius)); ty += m.y * w; tw += w; }
        }
        for (const other of ROAD_NETWORK) {
          if (other === road) continue;
          for (const q of other.points) {
            const d = Math.hypot(pt.x - q.x, pt.z - q.z);
            if (d < radius) { const w = 0.35 * (1 - smooth(d, 8, radius)); ty += q.y * w; tw += w; }
          }
        }
        if (tw > 0) pt.y = (pt.y + ty) / (1 + tw);
      }
    }
  }
  for (const road of ROAD_NETWORK) {
    for (let pass = 0; pass < 2; pass++) {
      const ys = road.points.map((pt) => pt.y);
      road.points.forEach((pt, i) => {
        const prev = ys[Math.max(0, i - 1)], next = ys[Math.min(ys.length - 1, i + 1)];
        pt.y = (prev + ys[i] * 2 + next) / 4;
      });
    }
  }
}

reconcileRoadHeights();

export const ROAD_POINTS: RoadAnchorPoint[] = [
  ...TRACK.samples.map((smp) => ({ x: smp.x, z: smp.z, y: trackElevation(smp.s), kind: surfaceAt(smp.s), road: 'main', s: smp.s })),
  ...ROAD_NETWORK.flatMap((road) => road.points.map((pt) => ({ ...pt, kind: road.kind, road: road.id }))),
];

const ROAD_CELL = 40;
const roadGrid = new Map<string, number[]>();
ROAD_POINTS.forEach((pt, index) => {
  const key = `${Math.floor(pt.x / ROAD_CELL)},${Math.floor(pt.z / ROAD_CELL)}`;
  if (!roadGrid.has(key)) roadGrid.set(key, []);
  roadGrid.get(key)!.push(index);
});

export function nearestRoad(x: number, z: number): NearestRoadResult {
  const cx = Math.floor(x / ROAD_CELL);
  const cz = Math.floor(z / ROAD_CELL);
  let best: RoadAnchorPoint | null = null;
  let bestD = Infinity;
  for (let gx = cx - 2; gx <= cx + 2; gx++) {
    for (let gz = cz - 2; gz <= cz + 2; gz++) {
      const cell = roadGrid.get(`${gx},${gz}`);
      if (!cell) continue;
      for (const index of cell) {
        const pt = ROAD_POINTS[index];
        const d = (x - pt.x) ** 2 + (z - pt.z) ** 2;
        if (d < bestD) { bestD = d; best = pt; }
      }
    }
  }
  if (!best) {
    for (const pt of ROAD_POINTS) {
      const d = (x - pt.x) ** 2 + (z - pt.z) ** 2;
      if (d < bestD) { bestD = d; best = pt; }
    }
  }
  return { ...(best as RoadAnchorPoint), d: Math.sqrt(bestD) };
}

export function roadDistanceAt(x: number, z: number): number {
  return nearestRoad(x, z).d;
}

export function terrainHeight(x: number, z: number, hint = 0): number {
  const road = nearestRoad(x, z);
  return lerp(rawHeight(x, z), road.y - 0.12, 1 - smooth(road.d, 7, 26));
}

export function surfaceHeightAt(x: number, z: number, hint = 0): number {
  const road = nearestRoad(x, z);
  if (road.d <= 6.5) return road.y + 0.14 * Math.max(0, 1 - (road.d / 6) ** 2);
  return terrainHeight(x, z);
}

export function surfaceAtPoint(x: number, z: number, hint = 0): SurfaceName {
  return 'Asphalt';
}

export const CARS: Record<string, CarProfile> = {
  kairo: {
    id: 'kairo', name: 'Vane 02 KAIRO', drive: 'AWD', rearShare: 0.625,
    power: 1.0, grip: 1.0, note: 'Rear-biased AWD. Forgiving, pulls out of slides.',
  },
  vetra: {
    id: 'vetra', name: 'Vesper K-04 II', drive: 'RWD', rearShare: 0.92,
    power: 1.06, grip: 0.97, note: 'Rear-wheel drive. Loose, faster on the straight.',
  },
};

export function spawn(s = 0, carId: string = 'kairo'): CarState {
  const smp = TRACK.samples.reduce((a, b) => (Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a));
  const yaw = Math.atan2(smp.tx, -smp.tz);
  return {
    carId, x: smp.x, z: smp.z, s: wrapS(s), yaw, hint: TRACK.samples.indexOf(smp),
    forward: 0, sideways: 0, yawRate: 0, steering: 0, wheelAngle: 0,
    gas: 0, lock: 0, skid: 0, transfer: 0, lift: 0,
    gear: 1, rpm: 935, boost: 0, shiftTime: 0,
    nitroTicks: 0, cooldownTicks: 0, nitroHeld: false,
    wrongWayTicks: 0, recovered: false, impact: 0, braking: false,

    tyre: [85, 92, 85], wear: 0, grade: 0, surface: 'Asphalt',
    deflF: 0, deflR: 0, ndSlipF: 0, ndSlipR: 0, tyrePressure: 30, gasTemp: 20,
    latGSmooth: 0, latSide: 1,
    thF: { surf: [85, 92, 85], bulk: [76, 83, 76], gas: 20 },
    thR: { surf: [85, 92, 85], bulk: [76, 83, 76], gas: 20 },
  };
}

export const slip = (car: CarState): number => Math.atan2(-car.sideways, car.forward);

function axleSlip(car: CarState, front: boolean): number {
  const half = WHEELBASE / 2;
  const sideways = car.sideways + (front ? half : -half) * car.yawRate;
  const steering = front ? car.wheelAngle * clamp(car.forward / 3, -1, 1) : 0;
  return steering - Math.atan2(sideways, Math.max(3, Math.abs(car.forward)));
}

function tyre(angle: number, load: number, longitudinal: number, stiffness: number, falloff: number): number {
  const capacity = Math.sqrt(Math.max(0, load * load - longitudinal * longitudinal));
  return capacity * Math.tanh(stiffness * angle) * (1 - falloff * smooth(Math.abs(angle), 0.14, 0.55));
}

const GEARS = [3.28, 3.83, 2.36, 1.685, 1.31, 1, 0.793];
const WHEEL_R = 0.3266;

function powertrain(car: CarState, dt: number, backing: boolean, slide: number, spec: CarProfile): number {
  const speed = Math.abs(car.forward);
  const toRPM = (3.545 * 30) / (Math.PI * WHEEL_R);
  const turning = speed * toRPM;
  const gas = backing ? 0.43 : car.gas;
  let next = car.gear;
  if (backing || car.forward < -0.1) next = 0;
  else if (!car.gear || speed < 1) next = 1;
  else if (car.shiftTime <= 0 && car.lock < 0.12) {
    const rpm = turning * GEARS[car.gear];
    if (rpm > lerp(5450, 7840, gas) && car.gear < 6 && gas > 0.21 && slide < 0.35) next++;
    else if (rpm < 3340 + 760 * gas && car.gear > 1 && turning * GEARS[car.gear - 1] < 7020) next--;
  }
  if (next !== car.gear) {
    car.shiftTime = next && car.gear ? (next > car.gear ? 0.146 : 0.187) : 0;
    car.gear = next;
  }
  car.shiftTime = Math.max(0, car.shiftTime - dt);
  const coupling = 1 - smooth(car.shiftTime, 0, 0.115);
  const spool = smooth(car.rpm, 2100, 4970) * gas * lerp(0.54, 1, coupling);
  car.boost += (spool - car.boost) * dt * (spool > car.boost ? 6.1 : 9.5);
  const idleSpeed = 935 + (backing ? 1200 : 2420) * gas;
  const engaged = turning * GEARS[next] * (1 + 0.21 * slide * gas);
  const launch = 935 + (idleSpeed - 935) * (0.66 + 0.34 * clamp(engaged / idleSpeed, 0, 1));
  const target = lerp(Math.max(launch, engaged), idleSpeed, car.lock);
  car.rpm += (clamp(target, 935, 8440) - car.rpm) * dt * (15 - 6 * (1 - coupling));
  const torque = 0.974 + 0.029 * car.boost - 0.01 * smooth(car.rpm, 7600, 8450);
  return torque * (1 - 0.27 * (1 - coupling)) * spec.power;
}

function nitro(car: CarState, input: DriveInput, dt: number): number {
  const pressed = input.nitro && !car.nitroHeld;
  car.nitroHeld = !!input.nitro;
  const enabled = input.nitro && !input.brake && car.forward >= 0;
  if (car.nitroTicks && (!enabled || car.nitroTicks * dt >= NITRO_DURATION)) {
    car.nitroTicks = 0;
    car.cooldownTicks = Math.round(NITRO_COOLDOWN / dt);
  }
  if (car.cooldownTicks > 0) { car.cooldownTicks--; return 0; }
  if (!enabled || (!pressed && !car.nitroTicks)) return 0;
  car.nitroTicks++;
  return 14 * (1 - smooth(car.forward, 30, 52));
}

function approach(v: number, target: number, rate: number, dt: number): number {
  return v + clamp(target - v, -rate * dt, rate * dt);
}

const HEAT_K = 0.3;
const SIGMA_F = 0.55;
const SIGMA_R = 0.42;

export const loadFactor = (share: number, exponent: number): number => Math.pow(Math.max(0.15, share / 0.5), exponent - 1);

function ensureTyreState(car: CarState): void {
  if (!car.thF) car.thF = { surf: [85, 92, 85], bulk: [76, 83, 76], gas: 20 };
  if (!car.thR) car.thR = { surf: [85, 92, 85], bulk: [76, 83, 76], gas: 20 };
  if (!car.tyre) car.tyre = [85, 92, 85];
  if (car.deflF === undefined) car.deflF = 0;
  if (car.deflR === undefined) car.deflR = 0;
  if (car.ndSlipF === undefined) car.ndSlipF = 0;
  if (car.ndSlipR === undefined) car.ndSlipR = 0;
  if (car.latGSmooth === undefined) car.latGSmooth = 0;
  if (car.latSide === undefined) car.latSide = 1;
  if (car.tyrePressure === undefined) car.tyrePressure = 30;
}

function bandPerf(temp: number, optTemp: number): number {
  const below = optTemp - temp;
  if (below > 0) {
    const t = clamp(below / 52, 0, 1);
    return 1 - 0.3 * t * t;
  }
  const t = clamp((temp - optTemp) / 42, 0, 1);
  return 1 - 0.24 * t * t;
}

function bandShares(latG: number, side: number): number[] {
  const shares = [0.3, 0.4, 0.3];
  const shift = clamp(latG, 0, 1.3) * 0.11;
  if (side >= 0) { shares[0] -= shift; shares[2] += shift; }
  else { shares[2] -= shift; shares[0] += shift; }
  const sum = shares[0] + shares[1] + shares[2];
  return shares.map((v) => Math.max(0.1, v / sum));
}

function axlePressure(th: AxleThermal): number {
  const coldAbs = 30 + 14.7;
  const raw = coldAbs * (th.gas + 273.15) / (20 + 273.15);
  return coldAbs + (raw - coldAbs) * 0.88 - 14.7;
}

function axleThermalGrip(th: AxleThermal, pressurePsi: number, shares: number[]): number {
  const opt = 100 + (pressurePsi - 32) * 0.12;
  let g = 0;
  for (let b = 0; b < 3; b++) g += shares[b] * bandPerf(0.62 * th.surf[b] + 0.38 * th.bulk[b], opt);
  return clamp(g, 0.5, 1.08);
}

function stepAxleThermal(th: AxleThermal, heatPower: number, shares: number[], dt: number, amb: number, speedNorm: number, wetCool: number): void {
  const roadCool = 0.024 + 0.04 * speedNorm + wetCool;
  for (let b = 0; b < 3; b++) {
    const heatIn = heatPower * (0.3 + shares[b] * 1.6);
    th.surf[b] += heatIn * dt;
    const cond = (th.bulk[b] - th.surf[b]) * 0.3 * dt;
    th.surf[b] += cond;
    th.bulk[b] -= cond * 0.7;
    th.surf[b] -= (th.surf[b] - amb) * roadCool * dt;
    th.bulk[b] -= (th.bulk[b] - amb) * 0.012 * dt;
    th.surf[b] = clamp(th.surf[b], amb - 5, 165);
    th.bulk[b] = clamp(th.bulk[b], amb - 5, 150);
  }
  const bulkMean = (th.bulk[0] + th.bulk[1] + th.bulk[2]) / 3;
  th.gas += (bulkMean - th.gas) * Math.min(1, dt * 0.25);
}

export function drive(car: CarState, input: DriveInput, dt: number = STEP, wet: boolean = false, opts: DriveOpts = {}): boolean {
  const spec = CARS[car.carId] ?? CARS.kairo;
  const road = nearby(car.x, car.z, car.hint);
  car.hint = road.index;
  car.s = road.s;
  const material = opts.freeRoam ? surfaceAtPoint(car.x, car.z, car.hint) : surfaceAt(car.s);
  car.surface = material;
  const gravel = material === 'Gravel' || material === 'Dirt';

  const u = car.forward, v = car.sideways;
  const speed = Math.abs(u);
  const fast = smooth(Math.hypot(u, v), 3, 8);
  const lock = !!input.handbrake;
  const pedal = clamp(Number(input.throttle) || 0, 0, 1);
  const pressure = clamp(Number(input.brake) || 0, 0, 1);
  const reverse = pressure > 0 && !pedal && !lock;
  car.brakeTime = (car.brakeTime || 0);
  car.brakeTime = reverse && u <= 0.1 ? car.brakeTime + dt : 0;
  const backing = car.brakeTime > 0.32 || (reverse && u < -0.1);
  const stopping = u < -0.1 && pedal > 0;
  const footBrake = backing || lock ? 0 : stopping ? pedal : pressure;
  car.braking = lock || footBrake > 0;
  const gas = car.braking || backing ? 0 : pedal;
  car.lift = car.braking ? 0 : Math.max(0, car.lift - dt * 2.3, car.gas - gas);
  car.gas = approach(car.gas, gas, gas > car.gas ? 7 : 6, dt);
  car.lock = approach(car.lock, Number(lock), lock ? 14 : 6, dt);

  const turnIn = gravel ? lerp(6.2, 4.2, smooth(speed, 6, 16)) : 6.2;
  const steerRate = lock ? 6.2 : lerp(turnIn, 6.2, car.skid);
  const rate = input.steer === 0 ? 12 : input.steer * car.steering < 0 ? 10 : steerRate;
  car.steering = approach(car.steering, clamp(input.steer, -1, 1), rate, dt);
  const limit = 0.095 + 0.44 / (1 + (speed / 9) ** 2);
  const opposite = Math.max(0, -Math.sign(car.steering) * slip(car));
  car.wheelAngle = car.steering * Math.min(0.68, limit + 0.88 * smooth(u, 6, 11) * opposite);

  const frontSlip = axleSlip(car, true);
  const rearSlip = axleSlip(car, false);
  const slide = fast * smooth(Math.abs(rearSlip), 0.115, 0.25);
  car.skid = Math.max(slide, fast * car.lock, car.skid - dt * 1.4);

  const bite = 1 - car.skid;
  const torque = powertrain(car, dt, backing, slide, spec);
  const power = lerp(torque, 1, 0.7 * car.skid) * Math.min(10.3, (216 + 42 * smooth(speed, 26, 40)) / Math.max(1, speed));
  const scrub = fast * smooth(Math.abs(frontSlip), 0.09, 0.22);
  const thrust = car.braking ? 0 : car.gas * power * (1 - 0.8 * bite * scrub);
  const brake = footBrake * 0.94 * (GRAVITY * FRICTION[material] * spec.grip);
  const coast = backing || lock ? 0 : (1 - footBrake) * (1 - smooth(car.gas, 0, 0.3));
  const engineBrake = coast * (1.25 + 2 * fast * bite);

  const unload = car.lift * fast * smooth(Math.abs(rearSlip), 0.02, 0.085);
  const demand = thrust - brake - (engineBrake + 18 * unload) * bite - 18 * car.lock;
  car.transfer += (clamp(demand * 0.006, -0.08, 0.05) - car.transfer) * dt * 18;

  ensureTyreState(car);
  const verge = smooth(Math.abs(road.d), 7, 8);
  const wetFactor = wet ? lerp(0.82, 0.52, smooth(Math.abs(u), 14, 42)) : 1;
  const baseGrip = GRAVITY * FRICTION[material] * spec.grip * lerp(1, 0.92, verge) * wetFactor;
  const grip = baseGrip;
  const shareF = clamp(0.49 - car.transfer, 0.18, 0.82);
  const shareR = 1 - shareF;
  const bandF = bandShares(car.latGSmooth, car.latSide);
  const bandR = bandShares(car.latGSmooth, car.latSide);
  const thermF = axleThermalGrip(car.thF, axlePressure(car.thF), bandF);
  const thermR = axleThermalGrip(car.thR, axlePressure(car.thR), bandR);
  const wearF = 1 - 0.08 * car.wear;
  const tractionLat = grip * (1.24 - 0.24 * car.skid) * wearF;
  const frontLoad = tractionLat * shareF * loadFactor(shareF, 0.84) * thermF;
  const rearLoad = tractionLat * shareR * loadFactor(shareR, 0.84) * thermR;
  const frontLongCap = tractionLat * shareF * loadFactor(shareF, 0.92) * thermF;
  const rearLongCap = tractionLat * shareR * loadFactor(shareR, 0.92) * thermR;

  const rearDrive = Math.min(thrust * (spec.rearShare + 0.08 * car.skid), rearLongCap);
  const frontDrive = Math.min(thrust - rearDrive, frontLongCap);
  const frontBrake = Math.min(brake * 0.62, frontLongCap);
  const rearBrake = Math.min(brake * 0.38 + 5 * car.lock, rearLongCap);
  const frontX = frontDrive - frontBrake;
  const rearX = rearDrive - rearBrake;
  const stiffness = gravel ? 14 - 3 * car.skid : 16;
  const frontRaw = tyre(frontSlip, frontLoad, frontX, stiffness, 0.24);
  const rearRaw = tyre(rearSlip, rearLoad, rearX, stiffness, 0.12) * (1 - 0.85 * car.lock);
  const distF = Math.abs(u + car.yawRate * (WHEELBASE / 2)) * dt;
  const distR = Math.abs(u - car.yawRate * (WHEELBASE / 2)) * dt;
  car.deflF += (frontRaw - car.deflF) * (1 - Math.exp(-distF / SIGMA_F));
  car.deflR += (rearRaw - car.deflR) * (1 - Math.exp(-distR / SIGMA_R));
  if (Math.abs(u) < 0.4 && Math.abs(car.yawRate) < 0.05) {
    const bleed = Math.exp(-dt * 1.2);
    car.deflF *= bleed;
    car.deflR *= bleed;
  }
  const front = car.deflF;
  const rear = car.deflR;
  const utilF = frontLoad > 1e-3 ? clamp(Math.abs(frontX) / frontLoad, 0, 1.6) : 0;
  const utilR = rearLoad > 1e-3 ? clamp(Math.abs(rearX) / rearLoad, 0, 1.6) : 0;
  car.ndSlipF = Math.min(3, Math.hypot(Math.abs(Math.tan(frontSlip)) / 0.12, utilF));
  car.ndSlipR = Math.min(3, Math.hypot(Math.abs(Math.tan(rearSlip)) / 0.12, utilR));
  const sin = Math.sin(car.wheelAngle), cos = Math.cos(car.wheelAngle);
  const frontSide = front * cos + frontX * sin;
  const lateral = frontSide + rear;
  const reverseDrive = backing ? 4 * pressure * smooth(u, -8, -7.5) : 0;
  const engine = rearDrive + frontDrive * cos - reverseDrive;

  const hx = Math.sin(car.yaw), hz = -Math.cos(car.yaw);
  const hAhead = surfaceHeightAt(car.x + hx * 2.5, car.z + hz * 2.5, car.hint);
  const hBehind = surfaceHeightAt(car.x - hx * 2.5, car.z - hz * 2.5, car.hint);
  car.grade = (hAhead - hBehind) / 5;
  const drag = 0.34 + 0.0024 * u * u + verge * (1 + Math.abs(u) * 0.5) + (wet ? 0.15 : 0)
    + (material === 'Water' ? 2.2 + Math.abs(u) * 0.35 : 0) + (material === 'Grass' ? Math.abs(u) * 0.06 : 0);
  let forward = u + (engine - fast * front * sin + nitro(car, input, dt) - GRAVITY * car.grade) * dt;
  const resistance = drag + frontBrake * cos + rearBrake + engineBrake;
  forward -= clamp(forward, -resistance * dt, resistance * dt);

  const rolling = clamp((forward * Math.tan(car.wheelAngle)) / WHEELBASE, -1.05, 1.05);
  const yawAccel = 0.93 * (frontSide - rear) - 1.65 * car.yawRate;
  car.yawRate = lerp(rolling, car.yawRate + yawAccel * dt, fast);
  const turn = dt * car.yawRate;
  const sideways = v + lateral * dt;
  car.forward = lerp(forward, forward * Math.cos(turn) + sideways * Math.sin(turn), fast);
  car.sideways = lerp(rolling * WHEELBASE / 2, sideways * Math.cos(turn) - forward * Math.sin(turn), fast);
  car.yaw += turn;
  car.x += (Math.sin(car.yaw) * car.forward + Math.cos(car.yaw) * car.sideways) * dt;
  car.z += (Math.sin(car.yaw) * car.sideways - Math.cos(car.yaw) * car.forward) * dt;

  const amb = wet ? 21 : 28;
  const speedNorm = smooth(Math.abs(u), 0, 30);
  const uF = Math.abs(u + car.yawRate * (WHEELBASE / 2));
  const uR = Math.abs(u - car.yawRate * (WHEELBASE / 2));
  const slipPowF = (Math.abs(front) * Math.abs(Math.tan(frontSlip)) * uF + Math.abs(frontX) * Math.abs(u) * utilF * 0.55 + Math.abs(front) * 0.4) * HEAT_K;
  const slipPowR = (Math.abs(rear) * Math.abs(Math.tan(rearSlip)) * uR + Math.abs(rearX) * Math.abs(u) * utilR * 0.55 + Math.abs(rear) * 0.4) * HEAT_K;
  const wetCool = wet ? 0.032 : 0;
  stepAxleThermal(car.thF, slipPowF * (wet ? 0.8 : 1), bandF, dt, amb, speedNorm, wetCool);
  stepAxleThermal(car.thR, slipPowR * (wet ? 0.8 : 1), bandR, dt, amb, speedNorm, wetCool);
  for (let b = 0; b < 3; b++) car.tyre[b] = (car.thF.surf[b] + car.thR.surf[b]) / 2;
  car.tyrePressure = (axlePressure(car.thF) + axlePressure(car.thR)) / 2;
  car.gasTemp = (car.thF.gas + car.thR.gas) / 2;
  car.latGSmooth = lerp(car.latGSmooth, clamp(Math.abs(lateral) / Math.max(1, baseGrip), 0, 1.4), Math.min(1, dt * 7));
  if (Math.abs(lateral) > 0.4) car.latSide = Math.sign(lateral);
  car.wear = clamp(car.wear + car.skid * dt * 0.0004, 0, 1);

  let hit = false;
  const road2 = nearby(car.x, car.z, car.hint);
  car.hint = road2.index;
  car.s = road2.s;
  if (!opts.freeRoam && Math.abs(road2.d) > TRACK.boundary) {
    const side = Math.sign(road2.d);
    const nx = side * road2.rx, nz = side * road2.rz;
    const pen = Math.abs(road2.d) - TRACK.boundary;
    car.x -= pen * nx; car.z -= pen * nz;
    const s2 = Math.sin(car.yaw), c2 = Math.cos(car.yaw);
    const along = nx * s2 - nz * c2, across = nx * c2 + nz * s2;
    const impact = along * car.forward + across * car.sideways;
    if (impact > 0) {
      car.impact = Math.max(car.impact, impact);
      car.forward -= 1.12 * impact * along;
      car.sideways -= 1.12 * impact * across;
      const scrubK = Math.max(0.48, 1 - impact * 0.085);
      car.forward *= scrubK; car.sideways *= scrubK;
      car.yawRate -= clamp(impact * across * Math.sign(car.forward) * 0.14, -1.6, 1.6);
    }
    hit = true;
  }
  car.impact *= Math.exp(-14 * dt);

  if (opts.freeRoam) {
    const distC = Math.hypot(car.x, car.z);
    if (distC > WORLD_RADIUS) {
      const nx = car.x / distC, nz = car.z / distC;
      car.x = nx * WORLD_RADIUS; car.z = nz * WORLD_RADIUS;
      const out = nx * (Math.sin(car.yaw) * car.forward + Math.cos(car.yaw) * car.sideways)
        + nz * (-Math.sin(car.yaw) * car.forward + Math.cos(car.yaw) * car.sideways);
      car.forward *= 0.4; car.sideways *= 0.4;
      if (out > 0) { car.impact = Math.max(car.impact, out); hit = true; }
    }
    if (opts.colliders) {
      for (const c of opts.colliders) {
        const dx = car.x - c.x, dz = car.z - c.z;
        const rr = c.r + 1.1;
        const dd = dx * dx + dz * dz;
        if (dd < rr * rr && dd > 1e-6) {
          const dist = Math.sqrt(dd);
          car.x = c.x + dx / dist * rr; car.z = c.z + dz / dist * rr;
          const s2 = Math.sin(car.yaw), c2 = Math.cos(car.yaw);
          const along = dx / dist * s2 - dz / dist * c2, across = dx / dist * c2 + dz / dist * s2;
          const impact = along * car.forward + across * car.sideways;
          if (impact > 0) {
            car.impact = Math.max(car.impact, impact);
            car.forward -= 1.05 * impact * along;
            car.sideways -= 1.05 * impact * across;
            car.forward *= 0.62; car.sideways *= 0.62;
            car.yawRate -= clamp(impact * across * 0.1, -1.2, 1.2);
          }
          hit = true;
        }
      }
    }
  }

  const alongRoad = (road2.tx * Math.sin(car.yaw) - road2.tz * Math.cos(car.yaw)) * car.forward
    + (road2.tx * Math.cos(car.yaw) + road2.tz * Math.sin(car.yaw)) * car.sideways;
  car.wrongWayTicks = alongRoad < -0.5 ? car.wrongWayTicks + 1 : 0;
  car.recovered = false;
  if (!opts.freeRoam && car.wrongWayTicks * dt >= 3) {
    const keep = { tyre: car.tyre, wear: car.wear };
    Object.assign(car, spawn(car.s, car.carId), keep, { recovered: true });
    return hit;
  }
  return hit;
}

export function advance(car: CarState, input: DriveInput, dt: number, { substep = false, wet = false, freeRoam = false, colliders = null }: AdvanceOpts = {}): boolean {
  const step = substep ? STEP / SUBSTEPS : STEP;
  let hit = false;
  let remaining = dt;
  while (remaining > 1e-9) {
    const h = Math.min(step, remaining);
    hit = drive(car, input, h, wet, { freeRoam, colliders }) || hit;
    remaining -= h;
  }
  return hit;
}

export function driftAngle(car: CarState): number {
  const angle = Math.round(slip(car) * 180 / Math.PI);
  return car.forward > 0 && Math.abs(angle) >= 9 && Math.hypot(car.forward, car.sideways) > 6 ? angle : 0;
}

export class Lap {
  start: number;
  ticks: number;
  progress: number;
  distance: number;
  points: number;
  combo: number;
  station: number;
  furthest: number;
  lastSlide: number;
  direction: number;
  linkedMeters: number;
  recording: LapRecording;
  constructor(start = 0) {
    this.start = start;
    this.ticks = 0;
    this.progress = 0;
    this.distance = 0;
    this.points = 0;
    this.combo = 1;
    this.station = start;
    this.furthest = 0;
    this.lastSlide = -Infinity;
    this.direction = 0;
    this.linkedMeters = 0;
    this.recording = { start, controls: [] };
  }
  get finished() { return this.progress >= TRACK.length; }
  get result(): LapResult {
    return {
      points: Math.round(this.points),
      distance: Math.round(this.distance),
      ms: Math.round(this.ticks * STEP * 1000),
    };
  }
  record(input: DriveInput): void {
    const { controls } = this.recording;
    const prev = controls.at(-1);
    const flags = Number(!!input.handbrake) + (input.nitro ? 2 : 0);
    const steer = clamp(Number(input.steer) || 0, -1, 1);
    const throttle = clamp(Number(input.throttle) || 0, 0, 1);
    const brake = clamp(Number(input.brake) || 0, 0, 1);
    if (prev && prev[1] === steer && prev[2] === throttle && prev[3] === brake && prev[4] === flags) prev[0]++;
    else controls.push([1, steer, throttle, brake, flags]);
  }
  advance(car: CarState, hit: boolean): void {
    this.ticks++;
    const L = TRACK.length;
    this.progress += (((car.s - this.station + L / 2) % L + L) % L - L / 2);
    this.station = car.s;
    const gained = Math.max(0, Math.min(this.progress, L) - this.furthest);
    this.furthest += gained;
    if (hit || car.recovered || (this.ticks - this.lastSlide) * STEP > 2) {
      this.combo = 1; this.direction = this.linkedMeters = 0;
    }
    const angle = driftAngle(car);
    if (!angle || !gained || hit || car.recovered) return;
    this.lastSlide = this.ticks;
    const side = Math.sign(angle);
    if (this.direction !== side) {
      if (this.linkedMeters >= 8) this.combo = Math.min(3, this.combo + 0.5);
      this.direction = side; this.linkedMeters = 0;
    }
    this.linkedMeters += gained;
    const speed = Math.hypot(car.forward, car.sideways);
    this.distance += gained;
    this.points += gained * 5 * (1 + clamp((Math.abs(angle) - 9) / 36, 0, 1))
      * (1 + clamp((speed - 6) / 24, 0, 1)) * this.combo;
  }
}


export class SkillChain {
  pending: number;
  banked: number;
  combo: number;
  timer: number;
  direction: number;
  linked: number;
  nearMissCooldown: number;
  driftDistance: number;
  constructor() {
    this.pending = 0;
    this.banked = 0;
    this.combo = 1;
    this.timer = 0;
    this.direction = 0;
    this.linked = 0;
    this.nearMissCooldown = 0;
    this.driftDistance = 0;
  }
  get active(): boolean { return this.pending > 0; }
  update(car: CarState, dt: number, hit: boolean): ChainEvent[] {
    const events: ChainEvent[] = [];
    this.nearMissCooldown = Math.max(0, this.nearMissCooldown - dt);
    if (hit) {
      if (this.pending > 0) events.push({ type: 'lost', points: Math.round(this.pending) });
      this.pending = 0;
      this.combo = 1;
      this.direction = 0;
      this.linked = 0;
      this.timer = 0;
      return events;
    }
    const speed = Math.hypot(car.forward, car.sideways);
    const travelled = speed * dt;
    const angle = driftAngle(car);
    if (angle && travelled > 0) {
      const side = Math.sign(angle);
      if (this.direction !== side) {
        if (this.linked >= 8) this.combo = Math.min(3, this.combo + 0.5);
        this.direction = side;
        this.linked = 0;
      }
      this.linked += travelled;
      this.driftDistance += travelled;
      this.pending += travelled * 5 * (1 + clamp((Math.abs(angle) - 9) / 36, 0, 1))
        * (1 + clamp((speed - 6) / 24, 0, 1)) * this.combo;
      this.timer = 4;
    }
    if (this.timer > 0) {
      this.timer -= dt;
      if (this.timer <= 0 && this.pending > 0) {
        const amount = Math.round(this.pending);
        this.banked += amount;
        this.pending = 0;
        this.combo = 1;
        this.direction = 0;
        this.linked = 0;
        events.push({ type: 'banked', points: amount });
      }
    }
    return events;
  }
  nearMiss(speed: number): ChainEvent | null {
    if (this.nearMissCooldown > 0 || speed < 12) return null;
    this.nearMissCooldown = 0.9;
    const points = Math.round(120 * this.combo);
    this.pending += points;
    this.timer = 4;
    return { type: 'nearmiss', points };
  }
}

export function verifyLap(recording: LapRecording, { substep = false, wet = false, carId = 'kairo' }: VerifyOpts = {}): LapResult | null {
  const { start, controls } = recording;
  if (!Number.isFinite(start) || start < 0 || start >= TRACK.length || !Array.isArray(controls)) return null;
  let ticks = 0;
  for (const seg of controls) {
    if (!Array.isArray(seg) || seg.length !== 5 || !seg.every(Number.isFinite)) return null;
    const [n, steer, gas, brake, flags] = seg;
    if (!Number.isInteger(n) || n < 1 || Math.abs(steer) > 1 || gas < 0 || gas > 1
      || brake < 0 || brake > 1 || !Number.isInteger(flags) || flags < 0 || flags > 3) return null;
    ticks += n;
    if (ticks * STEP > 600) return null;
  }
  if (ticks * STEP < TRACK.length / 100) return null;
  const car = spawn(start, carId);
  const lap = new Lap(start);
  for (const [n, steer, throttle, brake, flags] of controls) {
    const input = { steer, throttle, brake, handbrake: !!(flags & 1), nitro: !!(flags & 2) };
    for (let i = 0; i < n; i++) {
      lap.record(input);
      lap.advance(car, advance(car, input, STEP, { substep, wet }));
      if (lap.finished) return lap.ticks === ticks ? lap.result : null;
    }
  }
  return null;
}
