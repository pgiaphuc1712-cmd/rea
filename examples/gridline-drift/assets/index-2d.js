// physics.ts
var STEP = 1 / 120;
var SUBSTEPS = 4;
var NITRO_DURATION = 2;
var NITRO_COOLDOWN = 5;
var WHEELBASE = 2.665;
var GRAVITY = 9.81;
var FRICTION = { Asphalt: 1.87, Concrete: 1.73, Gravel: 1.55, Dirt: 1.28, Grass: 1.02, Water: 0.55 };
var WORLD_RADIUS = 980;
var WATER_LEVEL = -1.5;
var clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
var lerp = (a, b, t) => a + (b - a) * t;
function smooth(x, a, b) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
var CONTROL = [
  [0, 150],
  [60, 150],
  [110, 130],
  [150, 90],
  [160, 40],
  [140, -10],
  [150, -70],
  [120, -120],
  [60, -150],
  [-10, -150],
  [-70, -130],
  [-120, -90],
  [-140, -30],
  [-120, 20],
  [-130, 80],
  [-90, 120],
  [-40, 140]
].map(([x, z]) => [x * 2.8, z * 2.8]);
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
  ];
}
function buildTrack() {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    const steps = 24;
    for (let j = 0; j < steps; j++) pts.push(catmull(p0, p1, p2, p3, j / steps));
  }
  const samples = [];
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    const [nx, nz] = pts[(i + 1) % pts.length];
    if (i > 0) s += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
    const len = Math.hypot(nx - x, nz - z) || 1;
    const tx = (nx - x) / len, tz = (nz - z) / len;
    samples.push({ x, z, s, tx, tz, rx: tz, rz: -tx });
  }
  const length = s + Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]);
  return { samples, length, halfWidth: 6, boundary: 8.5 };
}
var TRACK = buildTrack();
var wrapS = (s) => (s % TRACK.length + TRACK.length) % TRACK.length;
function nearby(x, z, hint = 0) {
  const { samples } = TRACK;
  let best2 = hint, bestD = Infinity;
  for (let k = -40; k <= 40; k++) {
    const i = (hint + k + samples.length) % samples.length;
    const d2 = (x - samples[i].x) ** 2 + (z - samples[i].z) ** 2;
    if (d2 < bestD) {
      bestD = d2;
      best2 = i;
    }
  }
  if (bestD > 60 * 60) {
    for (let i = 0; i < samples.length; i++) {
      const d2 = (x - samples[i].x) ** 2 + (z - samples[i].z) ** 2;
      if (d2 < bestD) {
        bestD = d2;
        best2 = i;
      }
    }
  }
  const smp = samples[best2];
  const d = (x - smp.x) * smp.rx + (z - smp.z) * smp.rz;
  return { s: smp.s, d, index: best2, tx: smp.tx, tz: smp.tz, rx: smp.rx, rz: smp.rz };
}
function surfaceAt(s) {
  const f = wrapS(s) / TRACK.length;
  return f >= 0.24 && f <= 0.46 || f >= 0.68 && f <= 0.86 ? "Gravel" : "Asphalt";
}
function trackElevation(s) {
  return 0;
}
function rawHeight(x, z) {
  return 0;
}
function samplePolyline(controls, closed) {
  const pts = [];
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
function nearestTrackPoint(x, z) {
  let best2 = TRACK.samples[0];
  let bestD = Infinity;
  for (const smp of TRACK.samples) {
    const d = (x - smp.x) ** 2 + (z - smp.z) ** 2;
    if (d < bestD) {
      bestD = d;
      best2 = smp;
    }
  }
  return best2;
}
function buildNetworkRoad(id, name, kind, controls) {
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
      sum += ys[j];
      count++;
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
var ROAD_NETWORK = [
  buildNetworkRoad("harbor", "Harbor Road", "Asphalt", [[0, 420], [-15, 300], [10, 190], [-25, 80], [15, -40], [-10, -160], [20, -280], [0, -400]]),
  buildNetworkRoad("meadow", "Meadow Road", "Asphalt", [[-360, 60], [-240, 25], [-120, -15], [0, -30], [150, -5], [260, 30], [420, 90]]),
  buildNetworkRoad("cedar", "Cedar Pass", "Gravel", [[-336, -252], [-240, -190], [-150, -230], [-60, -170], [40, -215], [140, -160], [230, -200], [360, -60]]),
  buildNetworkRoad("shore", "South Shore Road", "Asphalt", [[420, 252], [360, 330], [250, 390], [120, 430], [0, 420], [-150, 400], [-280, 360], [-364, 224]])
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
          if (d < radius) {
            const w = 0.9 * (1 - smooth(d, 8, radius));
            ty += m.y * w;
            tw += w;
          }
        }
        for (const other of ROAD_NETWORK) {
          if (other === road) continue;
          for (const q of other.points) {
            const d = Math.hypot(pt.x - q.x, pt.z - q.z);
            if (d < radius) {
              const w = 0.35 * (1 - smooth(d, 8, radius));
              ty += q.y * w;
              tw += w;
            }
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
var ROAD_POINTS = [
  ...TRACK.samples.map((smp) => ({ x: smp.x, z: smp.z, y: trackElevation(smp.s), kind: surfaceAt(smp.s), road: "main", s: smp.s })),
  ...ROAD_NETWORK.flatMap((road) => road.points.map((pt) => ({ ...pt, kind: road.kind, road: road.id })))
];
var ROAD_CELL = 40;
var roadGrid = /* @__PURE__ */ new Map();
ROAD_POINTS.forEach((pt, index) => {
  const key = `${Math.floor(pt.x / ROAD_CELL)},${Math.floor(pt.z / ROAD_CELL)}`;
  if (!roadGrid.has(key)) roadGrid.set(key, []);
  roadGrid.get(key).push(index);
});
function nearestRoad(x, z) {
  const cx = Math.floor(x / ROAD_CELL);
  const cz = Math.floor(z / ROAD_CELL);
  let best2 = null;
  let bestD = Infinity;
  for (let gx = cx - 2; gx <= cx + 2; gx++) {
    for (let gz = cz - 2; gz <= cz + 2; gz++) {
      const cell = roadGrid.get(`${gx},${gz}`);
      if (!cell) continue;
      for (const index of cell) {
        const pt = ROAD_POINTS[index];
        const d = (x - pt.x) ** 2 + (z - pt.z) ** 2;
        if (d < bestD) {
          bestD = d;
          best2 = pt;
        }
      }
    }
  }
  if (!best2) {
    for (const pt of ROAD_POINTS) {
      const d = (x - pt.x) ** 2 + (z - pt.z) ** 2;
      if (d < bestD) {
        bestD = d;
        best2 = pt;
      }
    }
  }
  return { ...best2, d: Math.sqrt(bestD) };
}
function terrainHeight(x, z, hint = 0) {
  const road = nearestRoad(x, z);
  return lerp(rawHeight(x, z), road.y - 0.12, 1 - smooth(road.d, 7, 26));
}
function surfaceHeightAt(x, z, hint = 0) {
  const road = nearestRoad(x, z);
  if (road.d <= 6.5) return road.y + 0.14 * Math.max(0, 1 - (road.d / 6) ** 2);
  return terrainHeight(x, z);
}
function surfaceAtPoint(x, z, hint = 0) {
  return "Asphalt";
}
var CARS = {
  kairo: {
    id: "kairo",
    name: "Vane 02 KAIRO",
    drive: "AWD",
    rearShare: 0.625,
    power: 1,
    grip: 1,
    note: "Rear-biased AWD. Forgiving, pulls out of slides."
  },
  vetra: {
    id: "vetra",
    name: "Vesper K-04 II",
    drive: "RWD",
    rearShare: 0.92,
    power: 1.06,
    grip: 0.97,
    note: "Rear-wheel drive. Loose, faster on the straight."
  }
};
function spawn(s = 0, carId = "kairo") {
  const smp = TRACK.samples.reduce((a, b) => Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a);
  const yaw = Math.atan2(smp.tx, -smp.tz);
  return {
    carId,
    x: smp.x,
    z: smp.z,
    s: wrapS(s),
    yaw,
    hint: TRACK.samples.indexOf(smp),
    forward: 0,
    sideways: 0,
    yawRate: 0,
    steering: 0,
    wheelAngle: 0,
    gas: 0,
    lock: 0,
    skid: 0,
    transfer: 0,
    lift: 0,
    gear: 1,
    rpm: 935,
    boost: 0,
    shiftTime: 0,
    nitroTicks: 0,
    cooldownTicks: 0,
    nitroHeld: false,
    wrongWayTicks: 0,
    recovered: false,
    impact: 0,
    braking: false,
    tyre: [85, 92, 85],
    wear: 0,
    grade: 0,
    surface: "Asphalt",
    deflF: 0,
    deflR: 0,
    ndSlipF: 0,
    ndSlipR: 0,
    tyrePressure: 30,
    gasTemp: 20,
    latGSmooth: 0,
    latSide: 1,
    thF: { surf: [85, 92, 85], bulk: [76, 83, 76], gas: 20 },
    thR: { surf: [85, 92, 85], bulk: [76, 83, 76], gas: 20 }
  };
}
var slip = (car2) => Math.atan2(-car2.sideways, car2.forward);
function axleSlip(car2, front) {
  const half = WHEELBASE / 2;
  const sideways = car2.sideways + (front ? half : -half) * car2.yawRate;
  const steering = front ? car2.wheelAngle * clamp(car2.forward / 3, -1, 1) : 0;
  return steering - Math.atan2(sideways, Math.max(3, Math.abs(car2.forward)));
}
function tyre(angle, load, longitudinal, stiffness, falloff) {
  const capacity = Math.sqrt(Math.max(0, load * load - longitudinal * longitudinal));
  return capacity * Math.tanh(stiffness * angle) * (1 - falloff * smooth(Math.abs(angle), 0.14, 0.55));
}
var GEARS = [3.28, 3.83, 2.36, 1.685, 1.31, 1, 0.793];
var WHEEL_R = 0.3266;
function powertrain(car2, dt, backing, slide, spec) {
  const speed = Math.abs(car2.forward);
  const toRPM = 3.545 * 30 / (Math.PI * WHEEL_R);
  const turning = speed * toRPM;
  const gas = backing ? 0.43 : car2.gas;
  let next = car2.gear;
  if (backing || car2.forward < -0.1) next = 0;
  else if (!car2.gear || speed < 1) next = 1;
  else if (car2.shiftTime <= 0 && car2.lock < 0.12) {
    const rpm = turning * GEARS[car2.gear];
    if (rpm > lerp(5450, 7840, gas) && car2.gear < 6 && gas > 0.21 && slide < 0.35) next++;
    else if (rpm < 3340 + 760 * gas && car2.gear > 1 && turning * GEARS[car2.gear - 1] < 7020) next--;
  }
  if (next !== car2.gear) {
    car2.shiftTime = next && car2.gear ? next > car2.gear ? 0.146 : 0.187 : 0;
    car2.gear = next;
  }
  car2.shiftTime = Math.max(0, car2.shiftTime - dt);
  const coupling = 1 - smooth(car2.shiftTime, 0, 0.115);
  const spool = smooth(car2.rpm, 2100, 4970) * gas * lerp(0.54, 1, coupling);
  car2.boost += (spool - car2.boost) * dt * (spool > car2.boost ? 6.1 : 9.5);
  const idleSpeed = 935 + (backing ? 1200 : 2420) * gas;
  const engaged = turning * GEARS[next] * (1 + 0.21 * slide * gas);
  const launch = 935 + (idleSpeed - 935) * (0.66 + 0.34 * clamp(engaged / idleSpeed, 0, 1));
  const target = lerp(Math.max(launch, engaged), idleSpeed, car2.lock);
  car2.rpm += (clamp(target, 935, 8440) - car2.rpm) * dt * (15 - 6 * (1 - coupling));
  const torque = 0.974 + 0.029 * car2.boost - 0.01 * smooth(car2.rpm, 7600, 8450);
  return torque * (1 - 0.27 * (1 - coupling)) * spec.power;
}
function nitro(car2, input, dt) {
  const pressed = input.nitro && !car2.nitroHeld;
  car2.nitroHeld = !!input.nitro;
  const enabled = input.nitro && !input.brake && car2.forward >= 0;
  if (car2.nitroTicks && (!enabled || car2.nitroTicks * dt >= NITRO_DURATION)) {
    car2.nitroTicks = 0;
    car2.cooldownTicks = Math.round(NITRO_COOLDOWN / dt);
  }
  if (car2.cooldownTicks > 0) {
    car2.cooldownTicks--;
    return 0;
  }
  if (!enabled || !pressed && !car2.nitroTicks) return 0;
  car2.nitroTicks++;
  return 14 * (1 - smooth(car2.forward, 30, 52));
}
function approach(v, target, rate, dt) {
  return v + clamp(target - v, -rate * dt, rate * dt);
}
var HEAT_K = 0.3;
var SIGMA_F = 0.55;
var SIGMA_R = 0.42;
var loadFactor = (share, exponent) => Math.pow(Math.max(0.15, share / 0.5), exponent - 1);
function ensureTyreState(car2) {
  if (!car2.thF) car2.thF = { surf: [85, 92, 85], bulk: [76, 83, 76], gas: 20 };
  if (!car2.thR) car2.thR = { surf: [85, 92, 85], bulk: [76, 83, 76], gas: 20 };
  if (!car2.tyre) car2.tyre = [85, 92, 85];
  if (car2.deflF === void 0) car2.deflF = 0;
  if (car2.deflR === void 0) car2.deflR = 0;
  if (car2.ndSlipF === void 0) car2.ndSlipF = 0;
  if (car2.ndSlipR === void 0) car2.ndSlipR = 0;
  if (car2.latGSmooth === void 0) car2.latGSmooth = 0;
  if (car2.latSide === void 0) car2.latSide = 1;
  if (car2.tyrePressure === void 0) car2.tyrePressure = 30;
}
function bandPerf(temp, optTemp) {
  const below = optTemp - temp;
  if (below > 0) {
    const t2 = clamp(below / 52, 0, 1);
    return 1 - 0.3 * t2 * t2;
  }
  const t = clamp((temp - optTemp) / 42, 0, 1);
  return 1 - 0.24 * t * t;
}
function bandShares(latG, side) {
  const shares = [0.3, 0.4, 0.3];
  const shift = clamp(latG, 0, 1.3) * 0.11;
  if (side >= 0) {
    shares[0] -= shift;
    shares[2] += shift;
  } else {
    shares[2] -= shift;
    shares[0] += shift;
  }
  const sum = shares[0] + shares[1] + shares[2];
  return shares.map((v) => Math.max(0.1, v / sum));
}
function axlePressure(th) {
  const coldAbs = 30 + 14.7;
  const raw = coldAbs * (th.gas + 273.15) / (20 + 273.15);
  return coldAbs + (raw - coldAbs) * 0.88 - 14.7;
}
function axleThermalGrip(th, pressurePsi, shares) {
  const opt = 100 + (pressurePsi - 32) * 0.12;
  let g = 0;
  for (let b = 0; b < 3; b++) g += shares[b] * bandPerf(0.62 * th.surf[b] + 0.38 * th.bulk[b], opt);
  return clamp(g, 0.5, 1.08);
}
function stepAxleThermal(th, heatPower, shares, dt, amb, speedNorm, wetCool) {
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
function drive(car2, input, dt = STEP, wet2 = false, opts = {}) {
  const spec = CARS[car2.carId] ?? CARS.kairo;
  const road = nearby(car2.x, car2.z, car2.hint);
  car2.hint = road.index;
  car2.s = road.s;
  const material = opts.freeRoam ? surfaceAtPoint(car2.x, car2.z, car2.hint) : surfaceAt(car2.s);
  car2.surface = material;
  const gravel = material === "Gravel" || material === "Dirt";
  const u = car2.forward, v = car2.sideways;
  const speed = Math.abs(u);
  const fast = smooth(Math.hypot(u, v), 3, 8);
  const lock = !!input.handbrake;
  const pedal = clamp(Number(input.throttle) || 0, 0, 1);
  const pressure = clamp(Number(input.brake) || 0, 0, 1);
  const reverse = pressure > 0 && !pedal && !lock;
  car2.brakeTime = car2.brakeTime || 0;
  car2.brakeTime = reverse && u <= 0.1 ? car2.brakeTime + dt : 0;
  const backing = car2.brakeTime > 0.32 || reverse && u < -0.1;
  const stopping = u < -0.1 && pedal > 0;
  const footBrake = backing || lock ? 0 : stopping ? pedal : pressure;
  car2.braking = lock || footBrake > 0;
  const gas = car2.braking || backing ? 0 : pedal;
  car2.lift = car2.braking ? 0 : Math.max(0, car2.lift - dt * 2.3, car2.gas - gas);
  car2.gas = approach(car2.gas, gas, gas > car2.gas ? 7 : 6, dt);
  car2.lock = approach(car2.lock, Number(lock), lock ? 14 : 6, dt);
  const turnIn = gravel ? lerp(6.2, 4.2, smooth(speed, 6, 16)) : 6.2;
  const steerRate = lock ? 6.2 : lerp(turnIn, 6.2, car2.skid);
  const rate = input.steer === 0 ? 12 : input.steer * car2.steering < 0 ? 10 : steerRate;
  car2.steering = approach(car2.steering, clamp(input.steer, -1, 1), rate, dt);
  const limit = 0.095 + 0.44 / (1 + (speed / 9) ** 2);
  const opposite = Math.max(0, -Math.sign(car2.steering) * slip(car2));
  car2.wheelAngle = car2.steering * Math.min(0.68, limit + 0.88 * smooth(u, 6, 11) * opposite);
  const frontSlip = axleSlip(car2, true);
  const rearSlip = axleSlip(car2, false);
  const slide = fast * smooth(Math.abs(rearSlip), 0.115, 0.25);
  car2.skid = Math.max(slide, fast * car2.lock, car2.skid - dt * 1.4);
  const bite = 1 - car2.skid;
  const torque = powertrain(car2, dt, backing, slide, spec);
  const power = lerp(torque, 1, 0.7 * car2.skid) * Math.min(10.3, (216 + 42 * smooth(speed, 26, 40)) / Math.max(1, speed));
  const scrub = fast * smooth(Math.abs(frontSlip), 0.09, 0.22);
  const thrust = car2.braking ? 0 : car2.gas * power * (1 - 0.8 * bite * scrub);
  const brake = footBrake * 0.94 * (GRAVITY * FRICTION[material] * spec.grip);
  const coast = backing || lock ? 0 : (1 - footBrake) * (1 - smooth(car2.gas, 0, 0.3));
  const engineBrake = coast * (1.25 + 2 * fast * bite);
  const unload = car2.lift * fast * smooth(Math.abs(rearSlip), 0.02, 0.085);
  const demand = thrust - brake - (engineBrake + 18 * unload) * bite - 18 * car2.lock;
  car2.transfer += (clamp(demand * 6e-3, -0.08, 0.05) - car2.transfer) * dt * 18;
  ensureTyreState(car2);
  const verge = smooth(Math.abs(road.d), 7, 8);
  const wetFactor = wet2 ? lerp(0.82, 0.52, smooth(Math.abs(u), 14, 42)) : 1;
  const baseGrip = GRAVITY * FRICTION[material] * spec.grip * lerp(1, 0.92, verge) * wetFactor;
  const grip = baseGrip;
  const shareF = clamp(0.49 - car2.transfer, 0.18, 0.82);
  const shareR = 1 - shareF;
  const bandF = bandShares(car2.latGSmooth, car2.latSide);
  const bandR = bandShares(car2.latGSmooth, car2.latSide);
  const thermF = axleThermalGrip(car2.thF, axlePressure(car2.thF), bandF);
  const thermR = axleThermalGrip(car2.thR, axlePressure(car2.thR), bandR);
  const wearF = 1 - 0.08 * car2.wear;
  const tractionLat = grip * (1.24 - 0.24 * car2.skid) * wearF;
  const frontLoad = tractionLat * shareF * loadFactor(shareF, 0.84) * thermF;
  const rearLoad = tractionLat * shareR * loadFactor(shareR, 0.84) * thermR;
  const frontLongCap = tractionLat * shareF * loadFactor(shareF, 0.92) * thermF;
  const rearLongCap = tractionLat * shareR * loadFactor(shareR, 0.92) * thermR;
  const rearDrive = Math.min(thrust * (spec.rearShare + 0.08 * car2.skid), rearLongCap);
  const frontDrive = Math.min(thrust - rearDrive, frontLongCap);
  const frontBrake = Math.min(brake * 0.62, frontLongCap);
  const rearBrake = Math.min(brake * 0.38 + 5 * car2.lock, rearLongCap);
  const frontX = frontDrive - frontBrake;
  const rearX = rearDrive - rearBrake;
  const stiffness = gravel ? 14 - 3 * car2.skid : 16;
  const frontRaw = tyre(frontSlip, frontLoad, frontX, stiffness, 0.24);
  const rearRaw = tyre(rearSlip, rearLoad, rearX, stiffness, 0.12) * (1 - 0.85 * car2.lock);
  const distF = Math.abs(u + car2.yawRate * (WHEELBASE / 2)) * dt;
  const distR = Math.abs(u - car2.yawRate * (WHEELBASE / 2)) * dt;
  car2.deflF += (frontRaw - car2.deflF) * (1 - Math.exp(-distF / SIGMA_F));
  car2.deflR += (rearRaw - car2.deflR) * (1 - Math.exp(-distR / SIGMA_R));
  if (Math.abs(u) < 0.4 && Math.abs(car2.yawRate) < 0.05) {
    const bleed = Math.exp(-dt * 1.2);
    car2.deflF *= bleed;
    car2.deflR *= bleed;
  }
  const front = car2.deflF;
  const rear = car2.deflR;
  const utilF = frontLoad > 1e-3 ? clamp(Math.abs(frontX) / frontLoad, 0, 1.6) : 0;
  const utilR = rearLoad > 1e-3 ? clamp(Math.abs(rearX) / rearLoad, 0, 1.6) : 0;
  car2.ndSlipF = Math.min(3, Math.hypot(Math.abs(Math.tan(frontSlip)) / 0.12, utilF));
  car2.ndSlipR = Math.min(3, Math.hypot(Math.abs(Math.tan(rearSlip)) / 0.12, utilR));
  const sin = Math.sin(car2.wheelAngle), cos = Math.cos(car2.wheelAngle);
  const frontSide = front * cos + frontX * sin;
  const lateral = frontSide + rear;
  const reverseDrive = backing ? 4 * pressure * smooth(u, -8, -7.5) : 0;
  const engine = rearDrive + frontDrive * cos - reverseDrive;
  const hx = Math.sin(car2.yaw), hz = -Math.cos(car2.yaw);
  const hAhead = surfaceHeightAt(car2.x + hx * 2.5, car2.z + hz * 2.5, car2.hint);
  const hBehind = surfaceHeightAt(car2.x - hx * 2.5, car2.z - hz * 2.5, car2.hint);
  car2.grade = (hAhead - hBehind) / 5;
  const drag = 0.34 + 24e-4 * u * u + verge * (1 + Math.abs(u) * 0.5) + (wet2 ? 0.15 : 0) + (material === "Water" ? 2.2 + Math.abs(u) * 0.35 : 0) + (material === "Grass" ? Math.abs(u) * 0.06 : 0);
  let forward = u + (engine - fast * front * sin + nitro(car2, input, dt) - GRAVITY * car2.grade) * dt;
  const resistance = drag + frontBrake * cos + rearBrake + engineBrake;
  forward -= clamp(forward, -resistance * dt, resistance * dt);
  const rolling = clamp(forward * Math.tan(car2.wheelAngle) / WHEELBASE, -1.05, 1.05);
  const yawAccel = 0.93 * (frontSide - rear) - 1.65 * car2.yawRate;
  car2.yawRate = lerp(rolling, car2.yawRate + yawAccel * dt, fast);
  const turn = dt * car2.yawRate;
  const sideways = v + lateral * dt;
  car2.forward = lerp(forward, forward * Math.cos(turn) + sideways * Math.sin(turn), fast);
  car2.sideways = lerp(rolling * WHEELBASE / 2, sideways * Math.cos(turn) - forward * Math.sin(turn), fast);
  car2.yaw += turn;
  car2.x += (Math.sin(car2.yaw) * car2.forward + Math.cos(car2.yaw) * car2.sideways) * dt;
  car2.z += (Math.sin(car2.yaw) * car2.sideways - Math.cos(car2.yaw) * car2.forward) * dt;
  const amb = wet2 ? 21 : 28;
  const speedNorm = smooth(Math.abs(u), 0, 30);
  const uF = Math.abs(u + car2.yawRate * (WHEELBASE / 2));
  const uR = Math.abs(u - car2.yawRate * (WHEELBASE / 2));
  const slipPowF = (Math.abs(front) * Math.abs(Math.tan(frontSlip)) * uF + Math.abs(frontX) * Math.abs(u) * utilF * 0.55 + Math.abs(front) * 0.4) * HEAT_K;
  const slipPowR = (Math.abs(rear) * Math.abs(Math.tan(rearSlip)) * uR + Math.abs(rearX) * Math.abs(u) * utilR * 0.55 + Math.abs(rear) * 0.4) * HEAT_K;
  const wetCool = wet2 ? 0.032 : 0;
  stepAxleThermal(car2.thF, slipPowF * (wet2 ? 0.8 : 1), bandF, dt, amb, speedNorm, wetCool);
  stepAxleThermal(car2.thR, slipPowR * (wet2 ? 0.8 : 1), bandR, dt, amb, speedNorm, wetCool);
  for (let b = 0; b < 3; b++) car2.tyre[b] = (car2.thF.surf[b] + car2.thR.surf[b]) / 2;
  car2.tyrePressure = (axlePressure(car2.thF) + axlePressure(car2.thR)) / 2;
  car2.gasTemp = (car2.thF.gas + car2.thR.gas) / 2;
  car2.latGSmooth = lerp(car2.latGSmooth, clamp(Math.abs(lateral) / Math.max(1, baseGrip), 0, 1.4), Math.min(1, dt * 7));
  if (Math.abs(lateral) > 0.4) car2.latSide = Math.sign(lateral);
  car2.wear = clamp(car2.wear + car2.skid * dt * 4e-4, 0, 1);
  let hit = false;
  const road2 = nearby(car2.x, car2.z, car2.hint);
  car2.hint = road2.index;
  car2.s = road2.s;
  if (!opts.freeRoam && Math.abs(road2.d) > TRACK.boundary) {
    const side = Math.sign(road2.d);
    const nx = side * road2.rx, nz = side * road2.rz;
    const pen = Math.abs(road2.d) - TRACK.boundary;
    car2.x -= pen * nx;
    car2.z -= pen * nz;
    const s2 = Math.sin(car2.yaw), c2 = Math.cos(car2.yaw);
    const along = nx * s2 - nz * c2, across = nx * c2 + nz * s2;
    const impact = along * car2.forward + across * car2.sideways;
    if (impact > 0) {
      car2.impact = Math.max(car2.impact, impact);
      car2.forward -= 1.12 * impact * along;
      car2.sideways -= 1.12 * impact * across;
      const scrubK = Math.max(0.48, 1 - impact * 0.085);
      car2.forward *= scrubK;
      car2.sideways *= scrubK;
      car2.yawRate -= clamp(impact * across * Math.sign(car2.forward) * 0.14, -1.6, 1.6);
    }
    hit = true;
  }
  car2.impact *= Math.exp(-14 * dt);
  if (opts.freeRoam) {
    const distC = Math.hypot(car2.x, car2.z);
    if (distC > WORLD_RADIUS) {
      const nx = car2.x / distC, nz = car2.z / distC;
      car2.x = nx * WORLD_RADIUS;
      car2.z = nz * WORLD_RADIUS;
      const out = nx * (Math.sin(car2.yaw) * car2.forward + Math.cos(car2.yaw) * car2.sideways) + nz * (-Math.sin(car2.yaw) * car2.forward + Math.cos(car2.yaw) * car2.sideways);
      car2.forward *= 0.4;
      car2.sideways *= 0.4;
      if (out > 0) {
        car2.impact = Math.max(car2.impact, out);
        hit = true;
      }
    }
    if (opts.colliders) {
      for (const c of opts.colliders) {
        const dx = car2.x - c.x, dz = car2.z - c.z;
        const rr = c.r + 1.1;
        const dd = dx * dx + dz * dz;
        if (dd < rr * rr && dd > 1e-6) {
          const dist = Math.sqrt(dd);
          car2.x = c.x + dx / dist * rr;
          car2.z = c.z + dz / dist * rr;
          const s2 = Math.sin(car2.yaw), c2 = Math.cos(car2.yaw);
          const along = dx / dist * s2 - dz / dist * c2, across = dx / dist * c2 + dz / dist * s2;
          const impact = along * car2.forward + across * car2.sideways;
          if (impact > 0) {
            car2.impact = Math.max(car2.impact, impact);
            car2.forward -= 1.05 * impact * along;
            car2.sideways -= 1.05 * impact * across;
            car2.forward *= 0.62;
            car2.sideways *= 0.62;
            car2.yawRate -= clamp(impact * across * 0.1, -1.2, 1.2);
          }
          hit = true;
        }
      }
    }
  }
  const alongRoad = (road2.tx * Math.sin(car2.yaw) - road2.tz * Math.cos(car2.yaw)) * car2.forward + (road2.tx * Math.cos(car2.yaw) + road2.tz * Math.sin(car2.yaw)) * car2.sideways;
  car2.wrongWayTicks = alongRoad < -0.5 ? car2.wrongWayTicks + 1 : 0;
  car2.recovered = false;
  if (!opts.freeRoam && car2.wrongWayTicks * dt >= 3) {
    const keep = { tyre: car2.tyre, wear: car2.wear };
    Object.assign(car2, spawn(car2.s, car2.carId), keep, { recovered: true });
    return hit;
  }
  return hit;
}
function advance(car2, input, dt, { substep: substep2 = false, wet: wet2 = false, freeRoam = false, colliders = null } = {}) {
  const step = substep2 ? STEP / SUBSTEPS : STEP;
  let hit = false;
  let remaining = dt;
  while (remaining > 1e-9) {
    const h = Math.min(step, remaining);
    hit = drive(car2, input, h, wet2, { freeRoam, colliders }) || hit;
    remaining -= h;
  }
  return hit;
}
function driftAngle(car2) {
  const angle = Math.round(slip(car2) * 180 / Math.PI);
  return car2.forward > 0 && Math.abs(angle) >= 9 && Math.hypot(car2.forward, car2.sideways) > 6 ? angle : 0;
}
var Lap = class {
  start;
  ticks;
  progress;
  distance;
  points;
  combo;
  station;
  furthest;
  lastSlide;
  direction;
  linkedMeters;
  recording;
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
  get finished() {
    return this.progress >= TRACK.length;
  }
  get result() {
    return {
      points: Math.round(this.points),
      distance: Math.round(this.distance),
      ms: Math.round(this.ticks * STEP * 1e3)
    };
  }
  record(input) {
    const { controls } = this.recording;
    const prev = controls.at(-1);
    const flags = Number(!!input.handbrake) + (input.nitro ? 2 : 0);
    const steer = clamp(Number(input.steer) || 0, -1, 1);
    const throttle = clamp(Number(input.throttle) || 0, 0, 1);
    const brake = clamp(Number(input.brake) || 0, 0, 1);
    if (prev && prev[1] === steer && prev[2] === throttle && prev[3] === brake && prev[4] === flags) prev[0]++;
    else controls.push([1, steer, throttle, brake, flags]);
  }
  advance(car2, hit) {
    this.ticks++;
    const L = TRACK.length;
    this.progress += ((car2.s - this.station + L / 2) % L + L) % L - L / 2;
    this.station = car2.s;
    const gained = Math.max(0, Math.min(this.progress, L) - this.furthest);
    this.furthest += gained;
    if (hit || car2.recovered || (this.ticks - this.lastSlide) * STEP > 2) {
      this.combo = 1;
      this.direction = this.linkedMeters = 0;
    }
    const angle = driftAngle(car2);
    if (!angle || !gained || hit || car2.recovered) return;
    this.lastSlide = this.ticks;
    const side = Math.sign(angle);
    if (this.direction !== side) {
      if (this.linkedMeters >= 8) this.combo = Math.min(3, this.combo + 0.5);
      this.direction = side;
      this.linkedMeters = 0;
    }
    this.linkedMeters += gained;
    const speed = Math.hypot(car2.forward, car2.sideways);
    this.distance += gained;
    this.points += gained * 5 * (1 + clamp((Math.abs(angle) - 9) / 36, 0, 1)) * (1 + clamp((speed - 6) / 24, 0, 1)) * this.combo;
  }
};
function verifyLap(recording, { substep: substep2 = false, wet: wet2 = false, carId = "kairo" } = {}) {
  const { start, controls } = recording;
  if (!Number.isFinite(start) || start < 0 || start >= TRACK.length || !Array.isArray(controls)) return null;
  let ticks = 0;
  for (const seg of controls) {
    if (!Array.isArray(seg) || seg.length !== 5 || !seg.every(Number.isFinite)) return null;
    const [n, steer, gas, brake, flags] = seg;
    if (!Number.isInteger(n) || n < 1 || Math.abs(steer) > 1 || gas < 0 || gas > 1 || brake < 0 || brake > 1 || !Number.isInteger(flags) || flags < 0 || flags > 3) return null;
    ticks += n;
    if (ticks * STEP > 600) return null;
  }
  if (ticks * STEP < TRACK.length / 100) return null;
  const car2 = spawn(start, carId);
  const lap2 = new Lap(start);
  for (const [n, steer, throttle, brake, flags] of controls) {
    const input = { steer, throttle, brake, handbrake: !!(flags & 1), nitro: !!(flags & 2) };
    for (let i = 0; i < n; i++) {
      lap2.record(input);
      lap2.advance(car2, advance(car2, input, STEP, { substep: substep2, wet: wet2 }));
      if (lap2.finished) return lap2.ticks === ticks ? lap2.result : null;
    }
  }
  return null;
}

// index2d.ts
var canvas = document.getElementById("game");
var ctx = canvas.getContext("2d");
var $ = (id) => document.getElementById(id);
var els = {
  points: $("hud-points"),
  angle: $("hud-angle"),
  combo: $("hud-combo"),
  surface: $("hud-surface"),
  speed: $("hud-speed"),
  gear: $("hud-gear"),
  rpm: $("rpmfill"),
  nitrobar: $("nitrobar"),
  nitrofill: $("nitrofill"),
  wrongway: $("hud-wrongway"),
  tyre: $("hud-tyre"),
  lap: $("hud-lap"),
  time: $("hud-time"),
  best: $("hud-best"),
  finish: $("finish"),
  finPoints: $("fin-points"),
  finDist: $("fin-dist"),
  finTime: $("fin-time"),
  finVerify: $("fin-verify")
};
var fmtTime = (ms) => {
  const m = Math.floor(ms / 6e4), s = Math.floor(ms % 6e4 / 1e3), t = Math.floor(ms % 1e3 / 100);
  return m + ":" + String(s).padStart(2, "0") + "." + t;
};
var car = spawn(0, "kairo");
var lap = new Lap(0);
var wet = false;
var substep = false;
var finished = false;
var best = null;
try {
  const raw = localStorage.getItem("gridline-drift-best");
  if (raw) best = JSON.parse(raw);
} catch {
}
var keys = /* @__PURE__ */ new Set();
var touch = { left: false, right: false, gas: false, brake: false, handbrake: false, nitro: false };
var held = (name) => keys.has(name) || touch[name];
function readInput() {
  const left = held("arrowleft") || held("a") || touch.left;
  const right = held("arrowright") || held("d") || touch.right;
  return {
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    throttle: held("arrowup") || held("w") || touch.gas ? 1 : 0,
    brake: held("arrowdown") || held("s") || touch.brake ? 1 : 0,
    handbrake: held(" ") || touch.handbrake,
    nitro: held("shift") || touch.nitro
  };
}
var skidSegs = [];
var smoke = [];
var lastRear = null;
var bounds = TRACK.samples.reduce((b, s) => ({
  minX: Math.min(b.minX, s.x),
  maxX: Math.max(b.maxX, s.x),
  minZ: Math.min(b.minZ, s.z),
  maxZ: Math.max(b.maxZ, s.z)
}), { minX: 1e9, maxX: -1e9, minZ: 1e9, maxZ: -1e9 });
function reset(carId) {
  car = spawn(0, carId || car.carId);
  lap = new Lap(0);
  finished = false;
  skidSegs.length = 0;
  smoke.length = 0;
  lastRear = null;
  els.finish.classList.remove("show");
  updateCarButtons();
  updateBest();
}
function updateCarButtons() {
  $("car-kairo").setAttribute("aria-pressed", String(car.carId === "kairo"));
  $("car-vetra").setAttribute("aria-pressed", String(car.carId === "vetra"));
}
function updateBest() {
  els.best.innerHTML = best && best.carId === car.carId ? "Best <b>" + best.result.points.toLocaleString() + " pts</b> \xB7 " + fmtTime(best.result.ms) : "";
}
function finishLap() {
  finished = true;
  const result = lap.result;
  const rec = lap.recording;
  const verified = verifyLap(rec, { substep, wet, carId: car.carId });
  const match = verified && verified.points === result.points && verified.ms === result.ms;
  els.finPoints.textContent = result.points.toLocaleString();
  els.finDist.textContent = result.distance + " m";
  els.finTime.textContent = fmtTime(result.ms);
  els.finVerify.textContent = match && verified ? "Replay verified \u2014 re-simulation reproduced " + verified.points.toLocaleString() + " pts exactly." : "Replay could not be verified (recording ended early).";
  els.finish.classList.add("show");
  if (!best || result.points > best.result.points) {
    best = { carId: car.carId, result };
    try {
      localStorage.setItem("gridline-drift-best", JSON.stringify(best));
    } catch {
    }
    updateBest();
  }
  $("btn-again").focus();
}
function stepOnce() {
  const input = readInput();
  lap.record(input);
  const hit = advance(car, input, STEP, { substep, wet });
  lap.advance(car, hit);
  if (car.skid > 0.15) {
    const rearX = car.x - Math.sin(car.yaw) * 1.4;
    const rearZ = car.z + Math.cos(car.yaw) * 1.4;
    if (lastRear) skidSegs.push([lastRear[0], lastRear[1], rearX, rearZ]);
    lastRear = [rearX, rearZ];
    if (Math.random() < 0.5) smoke.push({ x: rearX, z: rearZ, life: 1, vx: (Math.random() - 0.5) * 2, vz: (Math.random() - 0.5) * 2 });
  } else {
    lastRear = null;
  }
  if (skidSegs.length > 3e3) skidSegs.splice(0, 500);
  if (smoke.length > 220) smoke.splice(0, 60);
}
function drawTrack() {
  const { samples, halfWidth, boundary } = TRACK;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  samples.forEach((s, i) => i ? ctx.lineTo(s.x, s.z) : ctx.moveTo(s.x, s.z));
  ctx.closePath();
  ctx.strokeStyle = "#17233c";
  ctx.lineWidth = boundary * 2;
  ctx.stroke();
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    ctx.beginPath();
    ctx.moveTo(a.x, a.z);
    ctx.lineTo(b.x, b.z);
    ctx.strokeStyle = surfaceAt(a.s) === "Gravel" ? "#6f5c40" : "#3a465e";
    ctx.lineWidth = halfWidth * 2;
    ctx.stroke();
  }
  ctx.beginPath();
  for (let i = 0; i < samples.length; i += 6) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    ctx.moveTo(a.x, a.z);
    ctx.lineTo(b.x, b.z);
  }
  ctx.strokeStyle = "rgba(232,238,252,0.28)";
  ctx.lineWidth = 0.35;
  ctx.stroke();
  const s0 = samples[0];
  ctx.fillStyle = "#e8eefc";
  for (let k = -halfWidth; k < halfWidth; k += 1) {
    if (Math.round(k) % 2) continue;
    ctx.fillRect(s0.x + s0.rx * k - 0.6, s0.z + s0.rz * k - 0.6, 1.2, 1.2);
  }
}
function drawCar() {
  const isKairo = car.carId === "kairo";
  ctx.save();
  ctx.translate(car.x, car.z);
  ctx.rotate(car.yaw);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(-1.15, -2, 2.3, 4.5);
  ctx.fillStyle = isKairo ? "#2c6bef" : "#d98a1f";
  ctx.beginPath();
  ctx.roundRect(-0.95, -2.2, 1.9, 4.4, 0.45);
  ctx.fill();
  ctx.fillStyle = isKairo ? "#5b8cff" : "#e8b64c";
  ctx.beginPath();
  ctx.roundRect(-0.8, -0.9, 1.6, 1.7, 0.35);
  ctx.fill();
  ctx.fillStyle = "#0b1220";
  ctx.fillRect(-0.85, -2.25, 1.7, 0.45);
  ctx.fillStyle = "#101828";
  const wheel = (x, y, ang) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillRect(-0.18, -0.42, 0.36, 0.84);
    ctx.restore();
  };
  wheel(-0.95, -1.45, car.wheelAngle);
  wheel(0.95, -1.45, car.wheelAngle);
  wheel(-0.95, 1.45, 0);
  wheel(0.95, 1.45, 0);
  if (car.nitroTicks > 0) {
    ctx.fillStyle = "rgba(91,140,255,0.85)";
    ctx.beginPath();
    ctx.moveTo(-0.4, 2.2);
    ctx.lineTo(0, 3.6 + Math.random() * 0.7);
    ctx.lineTo(0.4, 2.2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
function drawMinimap(w, h) {
  const bw = 148, bh = 128, x0 = 14, y0 = h - bh - 14;
  const sx = bw / (bounds.maxX - bounds.minX + 40);
  const sz = bh / (bounds.maxZ - bounds.minZ + 40);
  const sc = Math.min(sx, sz);
  const ox = x0 + (bw - (bounds.maxX - bounds.minX) * sc) / 2 - bounds.minX * sc;
  const oy = y0 + (bh - (bounds.maxZ - bounds.minZ) * sc) / 2 - bounds.minZ * sc;
  ctx.fillStyle = "rgba(13,21,38,0.78)";
  ctx.beginPath();
  ctx.roundRect(x0 - 6, y0 - 6, bw + 12, bh + 12, 10);
  ctx.fill();
  ctx.beginPath();
  TRACK.samples.forEach((s, i) => i ? ctx.lineTo(s.x * sc + ox, s.z * sc + oy) : ctx.moveTo(s.x * sc + ox, s.z * sc + oy));
  ctx.closePath();
  ctx.strokeStyle = "#5b8cff";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = "#e8b64c";
  ctx.beginPath();
  ctx.arc(car.x * sc + ox, car.z * sc + oy, 4, 0, Math.PI * 2);
  ctx.fill();
}
function render() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#0d1728";
  ctx.fillRect(0, 0, w, h);
  const speed = Math.hypot(car.forward, car.sideways);
  const zoom = 17 / (1 + speed * 0.014);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-car.yaw);
  ctx.scale(zoom, zoom);
  ctx.translate(-car.x, -car.z);
  drawTrack();
  ctx.strokeStyle = "rgba(10,14,24,0.55)";
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (const [x1, z1, x2, z2] of skidSegs) {
    ctx.moveTo(x1, z1);
    ctx.lineTo(x2, z2);
  }
  ctx.stroke();
  for (const p of smoke) {
    ctx.fillStyle = "rgba(200,212,235," + (p.life * 0.35).toFixed(3) + ")";
    ctx.beginPath();
    ctx.arc(p.x, p.z, 0.7 + (1 - p.life) * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  drawCar();
  ctx.restore();
  drawMinimap(w, h);
}
function updateHud() {
  const angle = driftAngle(car);
  const speedKmh = Math.round(Math.abs(car.forward) * 3.6);
  els.points.textContent = Math.round(lap.points).toLocaleString();
  els.angle.textContent = angle + "\xB0";
  els.combo.textContent = "\xD7" + lap.combo.toFixed(1);
  els.surface.textContent = surfaceAt(car.s) + (wet ? " \xB7 wet" : "") + (car.nitroTicks > 0 ? " \xB7 NITRO" : "");
  els.speed.textContent = String(speedKmh);
  els.gear.textContent = car.gear === 0 ? "R" : String(car.gear);
  els.rpm.style.width = Math.round(Math.min(100, car.rpm / 8440 * 100)) + "%";
  const nitroReady = car.cooldownTicks === 0;
  els.nitrobar.className = "nitrobar" + (nitroReady ? " ready" : "");
  els.nitrofill.style.width = nitroReady ? "100%" : Math.round(100 * (1 - car.cooldownTicks * STEP / 5)) + "%";
  els.wrongway.style.display = car.wrongWayTicks > 20 ? "block" : "none";
  els.tyre.textContent = car.tyre.map((t) => Math.round(t) + "\xB0C").join(" \xB7 ");
  els.lap.textContent = Math.min(100, Math.max(0, lap.progress / TRACK.length * 100)).toFixed(1) + "%";
  els.time.textContent = fmtTime(lap.ticks * STEP * 1e3);
}
var lastTs = 0;
var acc = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  if (!lastTs) lastTs = ts;
  let dt = (ts - lastTs) / 1e3;
  lastTs = ts;
  if (dt > 0.25) dt = 0.25;
  if (!finished) {
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard++ < 40) {
      stepOnce();
      acc -= STEP;
      if (lap.finished) {
        finishLap();
        break;
      }
    }
    if (guard >= 40) acc = 0;
  }
  for (let i = smoke.length - 1; i >= 0; i--) {
    const p = smoke[i];
    p.life -= dt * 0.9;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    if (p.life <= 0) smoke.splice(i, 1);
  }
  render();
  updateHud();
}
window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === "r") reset();
  if (k === "enter" && finished) reset();
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());
$("car-kairo").addEventListener("click", () => reset("kairo"));
$("car-vetra").addEventListener("click", () => reset("vetra"));
$("btn-reset").addEventListener("click", () => reset());
$("btn-again").addEventListener("click", () => reset());
$("btn-wet").addEventListener("click", (e) => {
  wet = !wet;
  e.currentTarget.setAttribute("aria-pressed", String(wet));
});
$("btn-substep").addEventListener("click", (e) => {
  substep = !substep;
  e.currentTarget.setAttribute("aria-pressed", String(substep));
});
document.querySelectorAll("[data-touch]").forEach((btn) => {
  const name = btn.dataset.touch;
  const on = (e) => {
    e.preventDefault();
    touch[name] = true;
  };
  const off = (e) => {
    e.preventDefault();
    touch[name] = false;
  };
  btn.addEventListener("pointerdown", on);
  btn.addEventListener("pointerup", off);
  btn.addEventListener("pointerleave", off);
  btn.addEventListener("pointercancel", off);
});
updateBest();
requestAnimationFrame(frame);
