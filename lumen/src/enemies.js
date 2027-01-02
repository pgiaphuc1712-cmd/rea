import * as THREE from 'three';
import { clamp, damp, lerp, mulberry32, radialTexture, TAU } from './util.js';
import { groundHeight, WATER_LEVEL } from './world.js';

const POOL_SIZE = 12;

function makeBodyGeometry(seed) {
  const random = mulberry32(seed);
  const geometry = new THREE.IcosahedronGeometry(0.85, 1);
  const position = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    v.fromBufferAttribute(position, i);
    const noise = 0.72 + random() * 0.55;
    v.multiplyScalar(noise);
    v.y *= 1.25;
    position.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export class HollowManager {
  constructor(scene, world, quality = 'high') {
    this.scene = scene;
    this.world = world;
    this.quality = quality;
    this.events = null;
    this.hollows = [];
    this.random = mulberry32(4242);
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: 0x0a0812,
      roughness: 0.85,
      metalness: 0.25,
      emissive: 0x1a0b2e,
      emissiveIntensity: 0.7,
      flatShading: true,
    });
    const eyeMaterial = new THREE.MeshBasicMaterial({ color: 0xc79bff });
    const smokeTexture = radialTexture(128, [
      [0, 'rgba(120,70,190,0.55)'],
      [0.4, 'rgba(70,30,120,0.25)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    const geometries = [makeBodyGeometry(11), makeBodyGeometry(22), makeBodyGeometry(33)];
    for (let i = 0; i < POOL_SIZE; i += 1) {
      const group = new THREE.Group();
      const body = new THREE.Mesh(geometries[i % geometries.length], bodyMaterial);
      body.castShadow = quality !== 'low';
      group.add(body);
      const eyeLeft = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), eyeMaterial);
      eyeLeft.position.set(-0.2, 0.18, 0.62);
      group.add(eyeLeft);
      const eyeRight = eyeLeft.clone();
      eyeRight.position.x = 0.2;
      group.add(eyeRight);
      const smoke = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: smokeTexture, color: 0x8a5cd0, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      smoke.scale.setScalar(3.4);
      group.add(smoke);
      group.visible = false;
      scene.add(group);
      this.hollows.push({
        group,
        body,
        smoke,
        active: false,
        velocity: new THREE.Vector3(),
        wanderAngle: this.random() * TAU,
        seed: this.random() * 100,
        spawnPosition: new THREE.Vector3(),
        deathTimer: 0,
      });
    }
  }

  get activeCount() {
    return this.hollows.filter((h) => h.active).length;
  }

  spawn(position) {
    const hollow = this.hollows.find((h) => !h.active);
    if (!hollow) return null;
    hollow.active = true;
    hollow.group.visible = true;
    hollow.group.position.set(position.x, Math.max(groundHeight(position.x, position.z), WATER_LEVEL) + 1.0, position.z);
    hollow.spawnPosition.copy(hollow.group.position);
    hollow.velocity.set(0, 0, 0);
    hollow.group.scale.setScalar(0.01);
    return hollow;
  }

  spawnRing(count, radius = 24) {
    const spawned = [];
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * TAU + this.random() * 0.4;
      const hollow = this.spawn(new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius));
      if (hollow) spawned.push(hollow);
    }
    return spawned;
  }

  burst(position, radius) {
    let killed = 0;
    for (const hollow of this.hollows) {
      if (!hollow.active) continue;
      const distance = hollow.group.position.distanceTo(position);
      if (distance <= radius) {
        hollow.active = false;
        hollow.group.visible = false;
        killed += 1;
        if (this.events) this.events.emit('banish', { position: hollow.group.position.clone() });
      }
    }
    return killed;
  }

  pushAway(position, radius, force = 14) {
    for (const hollow of this.hollows) {
      if (!hollow.active) continue;
      const offset = hollow.group.position.clone().sub(position);
      offset.y = 0;
      const distance = offset.length();
      if (distance < radius && distance > 0.001) {
        hollow.velocity.addScaledVector(offset.normalize(), force);
      }
    }
  }

  clear() {
    for (const hollow of this.hollows) {
      hollow.active = false;
      hollow.group.visible = false;
    }
  }

  update(dt, player, elapsed) {
    const active = this.hollows.filter((h) => h.active);
    for (const hollow of active) {
      const position = hollow.group.position;
      const toPlayer = new THREE.Vector3().subVectors(player.position, position);
      toPlayer.y = 0;
      const distance = toPlayer.length();
      const desired = new THREE.Vector3();
      if (distance < 26 && !player.fading) {
        desired.copy(toPlayer).normalize().multiplyScalar(4.4);
      } else {
        hollow.wanderAngle += dt * 0.6;
        desired.set(Math.cos(hollow.wanderAngle), 0, Math.sin(hollow.wanderAngle)).multiplyScalar(1.6);
        const fromSpawn = new THREE.Vector3().subVectors(position, hollow.spawnPosition);
        fromSpawn.y = 0;
        if (fromSpawn.length() > 6) desired.addScaledVector(fromSpawn.normalize(), -2.4);
      }
      for (const other of active) {
        if (other === hollow) continue;
        const offset = new THREE.Vector3().subVectors(position, other.group.position);
        offset.y = 0;
        const d = offset.length();
        if (d < 1.9 && d > 0.001) desired.addScaledVector(offset.normalize(), (1.9 - d) * 5);
      }
      hollow.velocity.x = damp(hollow.velocity.x, desired.x, 3.5, dt);
      hollow.velocity.z = damp(hollow.velocity.z, desired.z, 3.5, dt);
      position.addScaledVector(hollow.velocity, dt);
      const radius = Math.hypot(position.x, position.z);
      if (radius > 27) {
        position.x *= 27 / radius;
        position.z *= 27 / radius;
      }
      const groundY = Math.max(groundHeight(position.x, position.z), WATER_LEVEL);
      position.y = damp(position.y, groundY + 1.0 + Math.sin(elapsed * 2.6 + hollow.seed) * 0.16, 6, dt);
      if (distance > 0.01) hollow.group.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
      const appear = clamp(hollow.group.scale.x + dt * 3, 0.01, 1);
      hollow.group.scale.setScalar(appear * (1 + Math.sin(elapsed * 4 + hollow.seed) * 0.05));
      hollow.smoke.position.set(0, 0.2, -0.5);
      hollow.smoke.material.opacity = 0.35 + 0.15 * Math.sin(elapsed * 3 + hollow.seed);

      if (distance < 1.45 && !player.fading) {
        const hit = player.takeHit(dt, 26);
        if (hit) {
          const away = toPlayer.clone().normalize().negate();
          player.knockback(away, 26 * dt * 4);
          if (this.events) this.events.emit('hit', { position: player.position.clone() });
        }
      }
    }
  }
}
