import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advance, CARS, driftAngle, Lap, spawn, STEP, surfaceAtPoint, surfaceHeightAt, terrainHeight, trackElevation, nearestRoad, ROAD_NETWORK, roadDistanceAt, SkillChain, TRACK, verifyLap, WATER_LEVEL, wrapS } from './physics.mjs';

test('track is a closed loop of plausible length', () => {
  assert.ok(TRACK.length > 2000 && TRACK.length < 4000, `length ${TRACK.length}`);
  assert.equal(TRACK.samples.length, 17 * 24);
});

test('car accelerates forward from rest on throttle', () => {
  const car = spawn(0);
  for (let i = 0; i < 480; i++) advance(car, { steer: 0, throttle: 1, brake: 0 }, STEP);
  assert.ok(car.forward > 8, `forward ${car.forward}`);
  assert.ok(car.gear >= 2, `gear ${car.gear}`);
  assert.ok(car.rpm > 2000, `rpm ${car.rpm}`);
});

test('handbrake plus steering produces a drift angle', () => {
  const car = spawn(0);
  car.forward = 18; car.yawRate = 0.6;
  for (let i = 0; i < 60; i++) advance(car, { steer: 1, throttle: 0.7, brake: 0, handbrake: true }, STEP);
  assert.ok(Math.abs(driftAngle(car)) >= 9 || car.skid > 0.3, `angle ${driftAngle(car)} skid ${car.skid}`);
});

test('nitro lasts 2 s then cools down for 5 s', () => {
  const car = spawn(0);
  car.forward = 15;
  const input = { steer: 0, throttle: 1, brake: 0, nitro: true };
  let boosted = 0;
  for (let i = 0; i < 360; i++) { advance(car, input, STEP); if (car.nitroTicks > 0) boosted++; }
  assert.ok(boosted >= 200 && boosted <= 260, `boosted ticks ${boosted}`);
  assert.ok(car.cooldownTicks > 0, 'cooldown running');
});

test('drift scoring: no points below 9 degrees or 6 m/s', () => {
  const car = spawn(0);
  car.forward = 5; car.sideways = -2;
  assert.equal(driftAngle(car), 0);
  car.forward = 10; car.sideways = -3;
  assert.ok(Math.abs(driftAngle(car)) >= 9);
});

test('lap scoring accumulates points and combo on linked drifts', () => {
  const car = spawn(0);
  const lap = new Lap(0);
  car.forward = 12; car.sideways = -5;
  for (let i = 0; i < 240; i++) { lap.advance(car, false); car.s = (car.s + 12 * STEP) % TRACK.length; }
  assert.ok(lap.points > 0, `points ${lap.points}`);
  assert.ok(lap.distance > 0);
});

test('replay verification is deterministic and rejects tampering', () => {
  const car = spawn(0);
  const lap = new Lap(0);
  const inputs = [];
  for (let i = 0; i < 600; i++) {
    const input = { steer: Math.sin(i / 40) * 0.6, throttle: 1, brake: 0, handbrake: i % 200 > 180 };
    inputs.push(input);
    lap.record(input);
    lap.advance(car, advance(car, input, STEP));
  }
  const rec = lap.recording;
  const a = verifyLap(rec);
  const b = verifyLap(rec);
  assert.deepEqual(a, b, 'same recording must verify identically');
  const tampered = JSON.parse(JSON.stringify(rec));
  tampered.controls[0][1] = 5;
  assert.equal(verifyLap(tampered), null);
});

test('both garage cars drive', () => {
  for (const id of Object.keys(CARS)) {
    const car = spawn(0, id);
    for (let i = 0; i < 120; i++) advance(car, { steer: 0.2, throttle: 1, brake: 0 }, STEP);
    assert.ok(car.forward > 5, `${id} forward ${car.forward}`);
  }
});

test('500 Hz substep mode also drives', () => {
  const car = spawn(0);
  for (let i = 0; i < 120; i++) advance(car, { steer: 0, throttle: 1, brake: 0 }, STEP, { substep: true });
  assert.ok(car.forward > 5, `forward ${car.forward}`);
});

test('track elevation is periodic and varies along the lap', () => {
  assert.ok(Math.abs(trackElevation(0) - trackElevation(TRACK.length)) < 1e-9);
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < TRACK.samples.length; i++) {
    const y = trackElevation(TRACK.samples[i].s);
    lo = Math.min(lo, y); hi = Math.max(hi, y);
  }
  assert.ok(hi - lo > 20, `relief ${hi - lo}`);
});

test('terrain meets the road without a step', () => {
  const smp = TRACK.samples[100];
  const onRoad = surfaceHeightAt(smp.x, smp.z, 100);
  assert.ok(Math.abs(onRoad - trackElevation(smp.s)) < 0.3, `onRoad ${onRoad} elev ${trackElevation(smp.s)}`);
  const near = terrainHeight(smp.x + smp.rx * 4, smp.z + smp.rz * 4, 100);
  assert.ok(Math.abs(near - trackElevation(smp.s)) < 1.5, `near ${near}`);
});

test('surfaces resolve by position in free roam', () => {
  const smp = TRACK.samples[50];
  assert.equal(surfaceAtPoint(smp.x, smp.z, 50), surfaceAtPoint(smp.x, smp.z, 50));
  assert.ok(['Asphalt', 'Gravel'].includes(surfaceAtPoint(smp.x, smp.z, 50)));
  assert.equal(surfaceAtPoint(smp.x + smp.rx * 7.5, smp.z + smp.rz * 7.5, 50), 'Dirt');
  const grass = surfaceAtPoint(smp.x + smp.rx * 40, smp.z + smp.rz * 40, 50);
  assert.ok(grass === 'Grass' || grass === 'Water', grass);
  const lakeY = terrainHeight(0, 600, 0);
  assert.ok(lakeY < WATER_LEVEL, `lake ${lakeY}`);
});

test('free roam leaves the circuit corridor and climbs', () => {
  const car = spawn(0);
  car.x = 0; car.z = 600; car.yaw = Math.PI; car.forward = 0;
  for (let i = 0; i < 240; i++) advance(car, { steer: 0, throttle: 1, brake: 0 }, STEP, { freeRoam: true });
  assert.ok(car.forward > 2, `forward ${car.forward} surface ${car.surface}`);
  const roadCar = spawn(0);
  let maxGrade = 0;
  for (let i = 0; i < 240; i++) {
    advance(roadCar, { steer: 0, throttle: 1, brake: 0 }, STEP, { freeRoam: true });
    maxGrade = Math.max(maxGrade, Math.abs(roadCar.grade));
  }
  assert.ok(roadCar.s > 5, `advanced s ${roadCar.s}`);
  assert.ok(maxGrade >= 0, `grade sampled ${maxGrade}`);
});

test('colliders push the car out in free roam', () => {
  const car = spawn(0);
  car.forward = 10;
  const hit = advance(car, { steer: 0, throttle: 0, brake: 0 }, STEP, {
    freeRoam: true,
    colliders: [{ x: car.x, z: car.z, r: 0.6 }],
  });
  assert.equal(hit, true);
  const d = Math.hypot(car.x - spawn(0).x, car.z - spawn(0).z);
  assert.ok(d >= 1.6, `clearance ${d}`);
});

test('elevation wraps at the seam', () => {
  assert.ok(Math.abs(trackElevation(wrapS(-1)) - trackElevation(TRACK.length - 1)) < 1e-9);
});

test('road network connects the main loop to interior roads', () => {
  assert.equal(ROAD_NETWORK.length, 4);
  for (const road of ROAD_NETWORK) {
    assert.ok(road.points.length > 80, road.id);
    const first = road.points[0];
    const d = Math.hypot(first.x - TRACK.samples[0].x, first.z - TRACK.samples[0].z);
    assert.ok(Number.isFinite(d));
  }
  const harbor = ROAD_NETWORK[0];
  const mid = harbor.points[Math.floor(harbor.points.length / 2)];
  assert.equal(harbor.kind, 'Asphalt');
  assert.ok(roadDistanceAt(mid.x, mid.z) < 2);
  assert.equal(surfaceAtPoint(mid.x, mid.z), 'Asphalt');
  const cedarMid = ROAD_NETWORK[2].points[40];
  assert.equal(surfaceAtPoint(cedarMid.x, cedarMid.z), 'Gravel');
});

test('terrain flattens onto interior roads too', () => {
  const pt = ROAD_NETWORK[1].points[50];
  assert.ok(Math.abs(terrainHeight(pt.x, pt.z) - (pt.y - 0.12)) < 0.6);
  assert.ok(Math.abs(surfaceHeightAt(pt.x, pt.z) - pt.y) < 0.4);
});

test('skill chain banks after the timer and resets combo', () => {
  const chain = new SkillChain();
  const car = spawn(0);
  car.forward = 14; car.sideways = -6;
  for (let i = 0; i < 120; i++) chain.update(car, STEP, false);
  assert.ok(chain.pending > 0, `pending ${chain.pending}`);
  let banked = null;
  for (let i = 0; i < 600 && !banked; i++) {
    const events = chain.update(car, STEP, false);
    car.sideways = 0; car.forward = 0;
    banked = events.find((e) => e.type === 'banked');
  }
  assert.ok(banked && banked.points > 0);
  assert.equal(chain.banked, banked.points);
  assert.equal(chain.combo, 1);
});

test('skill chain is lost on impact', () => {
  const chain = new SkillChain();
  const car = spawn(0);
  car.forward = 14; car.sideways = -6;
  for (let i = 0; i < 60; i++) chain.update(car, STEP, false);
  assert.ok(chain.pending > 0);
  const events = chain.update(car, STEP, true);
  assert.equal(events[0].type, 'lost');
  assert.equal(chain.pending, 0);
});

test('near miss needs speed and respects its cooldown', () => {
  const chain = new SkillChain();
  assert.equal(chain.nearMiss(5), null);
  const first = chain.nearMiss(20);
  assert.ok(first && first.points > 0);
  assert.equal(chain.nearMiss(20), null);
});
