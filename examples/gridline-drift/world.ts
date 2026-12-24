import { nearestRoad, ROAD_NETWORK, TRACK, terrainHeight, WATER_LEVEL, type Collider } from './physics.ts';

export interface WorldPoint { x: number; y: number; z: number; yaw: number; }
export interface SpeedTrap extends WorldPoint { name: string; targetKmh: number; }
export interface DriftZone { name: string; s0: number; s1: number; }
export interface Destination extends WorldPoint { name: string; }
export interface BuildingSite { name: string; x: number; z: number; r: number; }
export interface ScatterItem { x: number; z: number; y: number; yaw: number; scale: number; chunk: string; type?: number; tint?: number; }
export interface WorldChunk { key: string; trees: ScatterItem[]; rocks: ScatterItem[]; bushes: ScatterItem[]; houses: ScatterItem[]; tents: ScatterItem[]; }
export interface WorldChunkCenter extends WorldChunk { cx: number; cz: number; }
export interface WorldData { trees: ScatterItem[]; rocks: ScatterItem[]; bushes: ScatterItem[]; houses: ScatterItem[]; tents: ScatterItem[]; colliders: Collider[]; chunks: WorldChunkCenter[]; }

export const WORLD_SEED = 1729;
export const CHUNK_SIZE = 240;
export const VIEW_RADIUS = 980;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const chunkKey = (x: number, z: number): string => `${Math.floor((x + VIEW_RADIUS) / CHUNK_SIZE)},${Math.floor((z + VIEW_RADIUS) / CHUNK_SIZE)}`;

function roadDistance(x: number, z: number): number {
  return nearestRoad(x, z).d;
}

function networkPoint(roadId: string, fraction: number): WorldPoint {
  const road = ROAD_NETWORK.find((r) => r.id === roadId)!;
  const index = Math.floor(fraction * (road.points.length - 1));
  const pt = road.points[index];
  const next = road.points[Math.min(road.points.length - 1, index + 1)];
  const yaw = Math.atan2(next.x - pt.x, -(next.z - pt.z));
  return { x: pt.x, y: pt.y, z: pt.z, yaw };
}

function mainPointAt(fraction: number): WorldPoint {
  const target = fraction * TRACK.length;
  const smp = TRACK.samples.reduce((best, cur) => (Math.abs(cur.s - target) < Math.abs(best.s - target) ? cur : best));
  return { x: smp.x, y: terrainHeight(smp.x, smp.z, 0), z: smp.z, yaw: Math.atan2(smp.tx, -smp.tz) };
}

export const SPEED_TRAPS: SpeedTrap[] = [
  { name: 'Harbor Straight', targetKmh: 100, ...networkPoint('harbor', 0.42) },
  { name: 'Cedar Pass', targetKmh: 80, ...networkPoint('cedar', 0.55) },
  { name: 'Lakeside Sweep', targetKmh: 120, ...mainPointAt(0.15) },
  { name: 'Meadow Dash', targetKmh: 110, ...networkPoint('meadow', 0.62) },
];

export const DRIFT_ZONES: DriftZone[] = [
  { name: 'Cedar Climb', s0: TRACK.length * 0.24, s1: TRACK.length * 0.36 },
  { name: 'Lakeside Sweep', s0: TRACK.length * 0.66, s1: TRACK.length * 0.78 },
  { name: 'Village Bend', s0: TRACK.length * 0.88, s1: TRACK.length * 0.96 },
];

export function buildDestinations(): Destination[] {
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

function slopeAt(x: number, z: number, hint: number): number {
  const h = terrainHeight(x, z, hint);
  const dx = Math.abs(terrainHeight(x + 2, z, hint) - h) + Math.abs(terrainHeight(x, z + 2, hint) - h);
  return dx / 4;
}

function nearDestination(x: number, z: number, r: number): boolean {
  for (const d of DESTINATIONS) {
    const dx = x - d.x, dz = z - d.z;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

const BUILDING_RADII: Record<string, number> = { Festival: 44, 'Harbor Junction': 38, 'Summit Junction': 55, 'South Shore': 30, 'Old Village': 44 };
export const BUILDING_SITES = DESTINATIONS.map((d) => ({ name: d.name, x: d.x, z: d.z, r: BUILDING_RADII[d.name] || 24 }));

function nearBuildingSite(x: number, z: number): boolean {
  for (const s of BUILDING_SITES) {
    const dx = x - s.x, dz = z - s.z;
    if (dx * dx + dz * dz < s.r * s.r) return true;
  }
  return false;
}

export const BUILDING_COLLIDERS: Collider[] = [];

export function buildWorldData(seed: number = WORLD_SEED): WorldData {
  const rand = mulberry32(seed);
  const trees: ScatterItem[] = [];
  const rocks: ScatterItem[] = [];
  const bushes: ScatterItem[] = [];
  const houses: ScatterItem[] = [];
  const tents: ScatterItem[] = [];
  const colliders = [...BUILDING_COLLIDERS];

  const chunks = new Map<string, WorldChunk>();
  const addTo = (list: ScatterItem[], kind: 'trees' | 'rocks' | 'bushes' | 'houses' | 'tents') => {
    for (const item of list) {
      const key = item.chunk;
      let chunk = chunks.get(key);
      if (!chunk) {
        chunk = { key, trees: [], rocks: [], bushes: [], houses: [], tents: [] };
        chunks.set(key, chunk);
      }
      chunk[kind].push(item);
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

export function nearbyColliders(colliders: Collider[], x: number, z: number, radius: number = 70): Collider[] {
  const out: Collider[] = [];
  const r2 = radius * radius;
  for (const c of colliders) {
    const dx = c.x - x, dz = c.z - z;
    if (dx * dx + dz * dz < r2) out.push(c);
  }
  return out;
}
