import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advance, nearby, spawn, STEP, surfaceHeightAt, TRACK, WATER_LEVEL } from './physics.mjs';
import { buildWorldData, chunkKey, DESTINATIONS, DRIFT_ZONES, nearbyColliders, SPEED_TRAPS, VIEW_RADIUS } from './world.mjs';
import { nearestRoad, roadDistanceAt } from './physics.mjs';

test('world generation is deterministic', () => {
  const a = buildWorldData(1729);
  const b = buildWorldData(1729);
  assert.equal(a.trees.length, b.trees.length);
  assert.deepEqual(a.trees[0], b.trees[0]);
  assert.deepEqual(a.houses[0], b.houses[0]);
});

test('trees avoid the road corridor and the lake', () => {
  const world = buildWorldData(1729);
  assert.ok(world.trees.length > 3000, `trees ${world.trees.length}`);
  for (const tree of world.trees) {
    assert.ok(tree.y > WATER_LEVEL + 0.4, `tree in water at ${tree.x},${tree.z}`);
    const d = Math.abs(nearby(tree.x, tree.z, 0).d);
    assert.ok(d >= 12.5, `tree near road d=${d} at ${tree.x},${tree.z}`);
    assert.ok(roadDistanceAt(tree.x, tree.z) >= 12.5, `tree on network road at ${tree.x},${tree.z}`);
  }
});

test('rocks and bushes stay off the racing surface', () => {
  const world = buildWorldData(1729);
  for (const rock of world.rocks) assert.ok(roadDistanceAt(rock.x, rock.z) >= 8.9);
  for (const bush of world.bushes) assert.ok(roadDistanceAt(bush.x, bush.z) >= 8.4);
});

test('houses form clusters off the track with colliders', () => {
  const world = buildWorldData(1729);
  assert.ok(world.houses.length >= 15, `houses ${world.houses.length}`);
  for (const house of world.houses) {
    assert.ok(Math.abs(nearby(house.x, house.z, 0).d) > 12);
    assert.ok(house.y > WATER_LEVEL);
  }
  assert.ok(world.colliders.length >= world.trees.length);
});

test('chunks tile the explorable disc', () => {
  const world = buildWorldData(1729);
  assert.ok(world.chunks.length >= 40, `chunks ${world.chunks.length}`);
  for (const chunk of world.chunks) {
    const total = chunk.trees.length + chunk.rocks.length + chunk.bushes.length + chunk.houses.length;
    assert.ok(total > 0, `empty chunk ${chunk.key}`);
    assert.ok(Math.hypot(chunk.cx, chunk.cz) < VIEW_RADIUS + 240);
  }
  assert.equal(chunkKey(0, 0), chunkKey(10, 10));
  assert.notEqual(chunkKey(0, 0), chunkKey(2000, 0));
});

test('nearby colliders filters by radius', () => {
  const world = buildWorldData(1729);
  const smp = TRACK.samples[0];
  const near = nearbyColliders(world.colliders, smp.x, smp.z, 70);
  for (const c of near) assert.ok(Math.hypot(c.x - smp.x, c.z - smp.z) < 70);
  assert.equal(nearbyColliders(world.colliders, 4000, 4000, 70).length, 0);
});

test('events sit on real roads', () => {
  assert.ok(SPEED_TRAPS.length >= 4);
  for (const trap of SPEED_TRAPS) {
    assert.ok(roadDistanceAt(trap.x, trap.z) < 3, `${trap.name} off road`);
    assert.ok(trap.targetKmh >= 70);
  }
  for (const zone of DRIFT_ZONES) assert.ok(zone.s1 > zone.s0 && zone.s1 <= TRACK.length);
  assert.ok(DESTINATIONS.length >= 5);
  for (const dest of DESTINATIONS) assert.ok(Number.isFinite(dest.x) && Number.isFinite(dest.yaw));
});

test('destinations have no height cliffs along their heading', () => {
  for (const dest of DESTINATIONS) {
    const fx = Math.sin(dest.yaw), fz = -Math.cos(dest.yaw);
    let prev = surfaceHeightAt(dest.x - fx * 20, dest.z - fz * 20, 0);
    for (let t = -18; t <= 20; t += 2) {
      const h = surfaceHeightAt(dest.x + fx * t, dest.z + fz * t, 0);
      assert.ok(Math.abs(h - prev) < 3.5, `${dest.name} cliff near ${t}m: ${prev.toFixed(1)} -> ${h.toFixed(1)}`);
      prev = h;
    }
  }
});

test('every destination is driveable straight ahead', () => {
  const world = buildWorldData(1729);
  for (const dest of DESTINATIONS) {
    const car = spawn(30, 'kairo');
    car.x = dest.x; car.z = dest.z; car.yaw = dest.yaw;
    const input = { steer: 0, throttle: 1, brake: 0, handbrake: false, nitro: false };
    const x0 = car.x, z0 = car.z;
    for (let t = 0; t < 720; t++) {
      advance(car, input, STEP, { freeRoam: true, colliders: nearbyColliders(world.colliders, car.x, car.z, 24) });
    }
    const travelled = Math.hypot(car.x - x0, car.z - z0);
    assert.ok(travelled > 30, `${dest.name} travelled only ${travelled.toFixed(1)}m`);
  }
});
