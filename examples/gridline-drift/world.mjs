import { nearestRoad, ROAD_NETWORK, TRACK, terrainHeight, WATER_LEVEL } from './physics.mjs';

export const WORLD_SEED = 1729;
export const CHUNK_SIZE = 240;
export const VIEW_RADIUS = 980;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const chunkKey = (x, z) => `${Math.floor((x + VIEW_RADIUS) / CHUNK_SIZE)},${Math.floor((z + VIEW_RADIUS) / CHUNK_SIZE)}`;

function roadDistance(x, z) {
  return nearestRoad(x, z).d;
}

function networkPoint(roadId, fraction) {
  const road = ROAD_NETWORK.find((r) => r.id === roadId);
  const index = Math.floor(fraction * (road.points.length - 1));
  const pt = road.points[index];
  const next = road.points[Math.min(road.points.length - 1, index + 1)];
  const yaw = Math.atan2(next.x - pt.x, -(next.z - pt.z));
  return { x: pt.x, y: pt.y, z: pt.z, yaw };
}

function mainPointAt(fraction) {
  const target = fraction * TRACK.length;
  const smp = TRACK.samples.reduce((best, cur) => (Math.abs(cur.s - target) < Math.abs(best.s - target) ? cur : best));
  return { x: smp.x, y: terrainHeight(smp.x, smp.z, 0), z: smp.z, yaw: Math.atan2(smp.tx, -smp.tz) };
}

export const SPEED_TRAPS = [
  { name: 'Harbor Straight', targetKmh: 100, ...networkPoint('harbor', 0.42) },
  { name: 'Cedar Pass', targetKmh: 80, ...networkPoint('cedar', 0.55) },
  { name: 'Lakeside Sweep', targetKmh: 120, ...mainPointAt(0.15) },
  { name: 'Meadow Dash', targetKmh: 110, ...networkPoint('meadow', 0.62) },
];

export const DRIFT_ZONES = [
  { name: 'Cedar Climb', s0: TRACK.length * 0.24, s1: TRACK.length * 0.36 },
  { name: 'Lakeside Sweep', s0: TRACK.length * 0.66, s1: TRACK.length * 0.78 },
  { name: 'Village Bend', s0: TRACK.length * 0.88, s1: TRACK.length * 0.96 },
];

export function buildDestinations() {
  const festival = mainPointAt(0.01);
  const villageSmp = TRACK.samples.reduce((best, cur) => (Math.abs(cur.s - 30) < Math.abs(best.s - 30) ? cur : best));
  const village = {
    x: villageSmp.x + villageSmp.rx * 19,
    z: villageSmp.z + villageSmp.rz * 19,
    y: terrainHeight(villageSmp.x + villageSmp.rx * 19, villageSmp.z + villageSmp.rz * 19, 0),
    yaw: Math.atan2(villageSmp.tx, -villageSmp.tz),
  };
  return [
    { name: 'Festival', ...festival },
    { name: 'Harbor Junction', ...networkPoint('harbor', 0.5) },
    { name: 'Summit Junction', ...networkPoint('cedar', 0.5) },
    { name: 'South Shore', ...networkPoint('shore', 0.62) },
    { name: 'Old Village', ...village },
  ];
}

export const DESTINATIONS = buildDestinations();

function slopeAt(x, z, hint) {
  const h = terrainHeight(x, z, hint);
  const dx = Math.abs(terrainHeight(x + 2, z, hint) - h) + Math.abs(terrainHeight(x, z + 2, hint) - h);
  return dx / 4;
}

function nearDestination(x, z, r) {
  for (const d of DESTINATIONS) {
    const dx = x - d.x, dz = z - d.z;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

export function buildWorldData(seed = WORLD_SEED) {
  const rand = mulberry32(seed);
  const trees = [];
  const rocks = [];
  const bushes = [];
  const colliders = [];

  for (let attempt = 0; attempt < 15000 && trees.length < 4200; attempt++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 950;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    const forest = 0.5 + 0.5 * Math.sin(x * 0.006 + 1.3) * Math.cos(z * 0.005 - 0.8);
    if (rand() > 0.22 + forest * 0.72) continue;
    if (roadDistance(x, z) < 13) continue;
    if (nearDestination(x, z, 9)) continue;
    const y = terrainHeight(x, z, 0);
    if (y < WATER_LEVEL + 0.5) continue;
    if (slopeAt(x, z, 0) > 0.85) continue;
    const type = rand() < 0.52 ? 0 : rand() < 0.62 ? 1 : 2;
    const scale = 0.7 + rand() * 0.7;
    trees.push({ x, z, y, yaw: rand() * Math.PI * 2, scale, type, chunk: chunkKey(x, z) });
    colliders.push({ x, z, r: 0.4 * scale });
  }

  for (let attempt = 0; attempt < 2600 && rocks.length < 650; attempt++) {
    const ang = rand() * Math.PI * 2;
    const rad = 30 + Math.sqrt(rand()) * 920;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (roadDistance(x, z) < 9) continue;
    if (nearDestination(x, z, 9)) continue;
    const y = terrainHeight(x, z, 0);
    if (y < WATER_LEVEL + 0.2) continue;
    const scale = 0.5 + rand() * 2.4;
    rocks.push({ x, z, y, yaw: rand() * Math.PI * 2, scale, chunk: chunkKey(x, z) });
    if (scale > 1.1) colliders.push({ x, z, r: scale * 0.55 });
  }

  for (let attempt = 0; attempt < 5200 && bushes.length < 1100; attempt++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 930;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (roadDistance(x, z) < 8.5) continue;
    if (nearDestination(x, z, 8)) continue;
    const y = terrainHeight(x, z, 0);
    if (y < WATER_LEVEL + 0.3) continue;
    bushes.push({ x, z, y, yaw: rand() * Math.PI * 2, scale: 0.6 + rand() * 1.1, chunk: chunkKey(x, z) });
  }

  const houses = [];
  const clusters = [30, 0.24, 0.4, 0.55, 0.72, 0.88];
  for (const f of clusters) {
    const s = f * TRACK.length;
    const smp = TRACK.samples.reduce((best, cur) => (Math.abs(cur.s - s) < Math.abs(best.s - s) ? cur : best));
    const side = rand() < 0.5 ? -1 : 1;
    const count = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i++) {
      const along = (i - count / 2) * 13 + (rand() - 0.5) * 5;
      const out = side * (17 + rand() * 9);
      const x = smp.x + smp.tx * along + smp.rx * out;
      const z = smp.z + smp.tz * along + smp.rz * out;
      if (terrainHeight(x, z, 0) < WATER_LEVEL + 0.6) continue;
      if (nearDestination(x, z, 12)) continue;
      const yaw = Math.atan2(smp.tx, -smp.tz) + (rand() - 0.5) * 0.5 + (side < 0 ? Math.PI : 0);
      const house = { x, z, y: terrainHeight(x, z, 0), yaw, scale: 0.85 + rand() * 0.5, tint: rand(), chunk: chunkKey(x, z) };
      houses.push(house);
      colliders.push({ x, z, r: 5.2 * house.scale });
    }
  }

  const tents = [];
  {
    const smp = TRACK.samples[0];
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? -1 : 1;
      const along = 12 + i * 9;
      const out = side * (13 + (i % 3) * 3);
      const x = smp.x + smp.tx * along + smp.rx * out;
      const z = smp.z + smp.tz * along + smp.rz * out;
      if (nearDestination(x, z, 12)) continue;
      tents.push({ x, z, y: terrainHeight(x, z, 0), yaw: rand() * Math.PI * 2, scale: 0.9 + rand() * 0.4, tint: rand(), chunk: chunkKey(x, z) });
      colliders.push({ x, z, r: 2.6 });
    }
  }

  const chunks = new Map();
  const addTo = (list, kind) => {
    for (const item of list) {
      const key = item.chunk;
      if (!chunks.has(key)) chunks.set(key, { key, trees: [], rocks: [], bushes: [], houses: [], tents: [] });
      chunks.get(key)[kind].push(item);
    }
  };
  addTo(trees, 'trees');
  addTo(rocks, 'rocks');
  addTo(bushes, 'bushes');
  addTo(houses, 'houses');
  addTo(tents, 'tents');

  const chunkCenters = [...chunks.values()].map((c) => {
    const [cx, cz] = c.key.split(',').map(Number);
    return { ...c, cx: cx * CHUNK_SIZE - VIEW_RADIUS + CHUNK_SIZE / 2, cz: cz * CHUNK_SIZE - VIEW_RADIUS + CHUNK_SIZE / 2 };
  });

  return { trees, rocks, bushes, houses, tents, colliders, chunks: chunkCenters };
}

export function nearbyColliders(colliders, x, z, radius = 70) {
  const out = [];
  const r2 = radius * radius;
  for (const c of colliders) {
    const dx = c.x - x, dz = c.z - z;
    if (dx * dx + dz * dz < r2) out.push(c);
  }
  return out;
}
