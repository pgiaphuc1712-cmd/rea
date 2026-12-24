import { ROAD_NETWORK, TRACK, WATER_LEVEL, surfaceAt, terrainHeight, trackElevation } from '../physics.mjs';
import { DESTINATIONS } from '../world.mjs';
import { writeFileSync } from 'node:fs';

const main = TRACK.samples.map((smp) => ({
  x: smp.x, y: trackElevation(smp.s), z: smp.z,
  rx: smp.rx, rz: smp.rz, s: smp.s, kind: surfaceAt(smp.s),
}));

function withNormals(points, closed) {
  return points.map((pt, i) => {
    const prev = closed ? points[(i - 1 + points.length) % points.length] : points[Math.max(0, i - 1)];
    const next = closed ? points[(i + 1) % points.length] : points[Math.min(points.length - 1, i + 1)];
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    tx /= len; tz /= len;
    return { ...pt, rx: tz, rz: -tx };
  });
}

const roads = [
  { id: 'main', closed: true, kind: 'Asphalt', points: main },
  ...ROAD_NETWORK.map((road) => ({
    id: road.id,
    closed: false,
    kind: road.kind,
    points: withNormals(road.points.map((pt) => ({ x: pt.x, y: pt.y, z: pt.z, s: pt.s, kind: road.kind })), false),
  })),
];

let seed = 123456789;
const rnd = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};
const validation = [];
for (let i = 0; i < 400; i++) {
  const x = (rnd() * 2 - 1) * 1000;
  const z = (rnd() * 2 - 1) * 1000;
  validation.push({ x, z, h: terrainHeight(x, z, 0) });
}

const data = {
  waterLevel: WATER_LEVEL,
  roads,
  destinations: DESTINATIONS.map((d) => ({
    name: d.name, x: d.x, y: d.y, z: d.z, yaw: d.yaw,
    rx: Math.cos(d.yaw), rz: -Math.sin(d.yaw),
    fx: Math.sin(d.yaw), fz: -Math.cos(d.yaw),
  })),
  validation,
};

writeFileSync(new URL('./mapdata.json', import.meta.url), JSON.stringify(data));
console.log('mapdata written:', roads.map((r) => `${r.id}:${r.points.length}`).join(' '), 'dests', data.destinations.length);
