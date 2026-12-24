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
    x: villageSmp.x + villageSmp.rx * 4,
    z: villageSmp.z + villageSmp.rz * 4,
    y: terrainHeight(villageSmp.x + villageSmp.rx * 4, villageSmp.z + villageSmp.rz * 4, 0),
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

const BUILDING_RADII = { Festival: 44, 'Harbor Junction': 38, 'Summit Junction': 55, 'South Shore': 30, 'Old Village': 44 };
export const BUILDING_SITES = DESTINATIONS.map((d) => ({ name: d.name, x: d.x, z: d.z, r: BUILDING_RADII[d.name] || 24 }));

function nearBuildingSite(x, z) {
  for (const s of BUILDING_SITES) {
    const dx = x - s.x, dz = z - s.z;
    if (dx * dx + dz * dz < s.r * s.r) return true;
  }
  return false;
}

export const BUILDING_COLLIDERS = [];

export function buildWorldData(seed = WORLD_SEED) {
  const rand = mulberry32(seed);
  const trees = [];
  const rocks = [];
  const bushes = [];
  const houses = [];
  const tents = [];
  const colliders = [...BUILDING_COLLIDERS];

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
