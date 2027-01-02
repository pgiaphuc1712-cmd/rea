import * as THREE from 'three';
import { clamp, damp, lerp, Emitter, radialTexture, glowSprite } from './util.js';
import { groundHeight, WATER_LEVEL, ARENA_RADIUS } from './world.js';

const TRAIL_LENGTH = 42;

export class Player {
  constructor(scene, world, quality = 'high') {
    this.scene = scene;
    this.world = world;
    this.events = new Emitter();
    this.position = new THREE.Vector3(0, 3, 20);
    this.velocity = new THREE.Vector3();
    this.dashDirection = new THREE.Vector3(0, 0, -1);
    this.maxGlow = 100;
    this.glow = 100;
    this.speed = 9;
    this.dashSpeed = 25;
    this.dashCost = 18;
    this.dashDuration = 0.18;
    this.dashCooldownTime = 0.55;
    this.invulnerabilityTime = 0.25;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invulnerability = 0;
    this.sinceHit = 99;
    this.carrying = null;
    this.fading = false;
    this.fadeTimer = 0;
    this.checkpoint = new THREE.Vector3(0, 3, 20);
    this.time = 0;
    this.dashCount = 0;

    const glowTexture = radialTexture(128);
    this.group = new THREE.Group();
    this.group.position.copy(this.position);

    this.core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.22, 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    this.group.add(this.core);

    this.halo = glowSprite(0xffd9a0, 1.3, glowTexture);
    this.group.add(this.halo);
    this.outerHalo = glowSprite(0xffb86b, 3.2, glowTexture);
    this.outerHalo.material.opacity = 0.09;
    this.group.add(this.outerHalo);

    this.ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.016, 6, 40),
      new THREE.MeshBasicMaterial({ color: 0xffe9b8, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.ring.rotation.x = Math.PI / 2.6;
    this.group.add(this.ring);
    this.ring2 = this.ring.clone();
    this.ring2.rotation.set(Math.PI / 1.7, 0.6, 0);
    this.ring2.scale.setScalar(0.8);
    this.group.add(this.ring2);

    this.carryHalo = glowSprite(0xfff0c0, 2.2, glowTexture);
    this.carryHalo.position.set(0, 0.85, 0);
    this.carryHalo.visible = false;
    this.group.add(this.carryHalo);

    this.light = new THREE.PointLight(0xffd9a8, 12, 18, 1.8);
    this.group.add(this.light);

    const trailPositions = new Float32Array(TRAIL_LENGTH * 3);
    const trailColors = new Float32Array(TRAIL_LENGTH * 3);
    for (let i = 0; i < TRAIL_LENGTH; i += 1) {
      trailPositions[i * 3 + 1] = -50;
    }
    const trailGeometry = new THREE.BufferGeometry();
    trailGeometry.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    trailGeometry.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
    this.trail = new THREE.Points(
      trailGeometry,
      new THREE.PointsMaterial({
        size: 0.3,
        map: glowTexture,
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    this.trail.frustumCulled = false;
    scene.add(this.trail);
    this.trailPositions = trailPositions;
    this.trailColors = trailColors;
    this.trailTimer = 0;

    scene.add(this.group);
    this.quality = quality;
  }

  get isDashing() {
    return this.dashTimer > 0;
  }

  get canDash() {
    return !this.fading && this.dashCooldown <= 0 && this.glow >= this.dashCost;
  }

  tryDash(moveDirection) {
    if (!this.canDash) return false;
    this.glow -= this.dashCost;
    this.dashTimer = this.dashDuration;
    this.dashCooldown = this.dashCooldownTime;
    this.invulnerability = this.invulnerabilityTime;
    if (moveDirection && moveDirection.lengthSq() > 0.01) {
      this.dashDirection.copy(moveDirection).normalize();
    } else if (this.velocity.lengthSq() > 0.5) {
      this.dashDirection.copy(this.velocity).normalize();
    } else {
      this.dashDirection.set(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.facingYaw || 0);
    }
    this.dashCount += 1;
    this.events.emit('dash', { position: this.position.clone(), direction: this.dashDirection.clone() });
    return true;
  }

  takeHit(dt, amount) {
    if (this.invulnerability > 0 || this.fading) return false;
    this.glow = Math.max(0, this.glow - amount * dt);
    this.sinceHit = 0;
    if (this.glow <= 0) this.startFade();
    return true;
  }

  knockback(direction, force) {
    if (this.fading) return;
    this.velocity.addScaledVector(direction, force);
  }

  startFade() {
    if (this.fading) return;
    this.fading = true;
    this.fadeTimer = 1.5;
    this.velocity.set(0, 0, 0);
    this.events.emit('fade', { position: this.position.clone() });
  }

  respawn() {
    this.fading = false;
    this.fadeTimer = 0;
    this.glow = 60;
    this.position.copy(this.checkpoint);
    this.position.y = Math.max(groundHeight(this.checkpoint.x, this.checkpoint.z), WATER_LEVEL) + 1.3;
    this.velocity.set(0, 0, 0);
    this.invulnerability = 1.2;
    this.group.position.copy(this.position);
    this.events.emit('respawn', { position: this.position.clone() });
  }

  pickUp(mote) {
    if (this.carrying || !mote.active) return false;
    mote.active = false;
    mote.group.visible = false;
    this.carrying = mote;
    this.carryHalo.visible = true;
    this.events.emit('pickup', { mote });
    return true;
  }

  dropCarried() {
    const mote = this.carrying;
    this.carrying = null;
    this.carryHalo.visible = false;
    return mote;
  }

  setCheckpoint(position) {
    this.checkpoint.copy(position);
  }

  update(dt, move, cameraYaw) {
    this.time += dt;
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.invulnerability = Math.max(0, this.invulnerability - dt);
    this.sinceHit += dt;

    if (this.fading) {
      this.fadeTimer -= dt;
      const t = clamp(this.fadeTimer / 1.5, 0, 1);
      this.light.intensity = 12 * t;
      this.halo.material.opacity = t;
      this.outerHalo.material.opacity = 0.09 * t;
      this.core.scale.setScalar(Math.max(0.05, t));
      if (this.fadeTimer <= 0) this.respawn();
      this.updateTrail(dt);
      return;
    }

    this.light.intensity = damp(this.light.intensity, 12, 6, dt);
    this.halo.material.opacity = damp(this.halo.material.opacity, 1, 6, dt);
    this.outerHalo.material.opacity = damp(this.outerHalo.material.opacity, 0.09, 6, dt);
    this.core.scale.setScalar(damp(this.core.scale.x, 1, 6, dt));

    const forward = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
    const right = new THREE.Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
    const desired = new THREE.Vector3()
      .addScaledVector(forward, move.y)
      .addScaledVector(right, move.x);
    if (desired.lengthSq() > 1) desired.normalize();
    desired.multiplyScalar(this.speed);

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.velocity.copy(this.dashDirection).multiplyScalar(this.dashSpeed);
    } else {
      this.velocity.x = damp(this.velocity.x, desired.x, 9, dt);
      this.velocity.z = damp(this.velocity.z, desired.z, 9, dt);
    }

    this.position.addScaledVector(this.velocity, dt);

    for (const collider of this.world.colliders) {
      const dx = this.position.x - collider.x;
      const dz = this.position.z - collider.z;
      const dist = Math.hypot(dx, dz);
      const minDist = collider.r + 0.55;
      if (dist < minDist && dist > 0.0001) {
        const push = (minDist - dist) / dist;
        this.position.x += dx * push;
        this.position.z += dz * push;
      }
    }

    const radius = Math.hypot(this.position.x, this.position.z);
    if (radius > ARENA_RADIUS) {
      const scale = ARENA_RADIUS / radius;
      this.position.x *= scale;
      this.position.z *= scale;
    }

    const groundY = Math.max(groundHeight(this.position.x, this.position.z), WATER_LEVEL);
    const targetY = groundY + 1.25 + Math.sin(this.time * 2.1) * 0.07;
    this.position.y = damp(this.position.y, targetY, 9, dt);

    const horizontalSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (horizontalSpeed > 0.6) this.facingYaw = Math.atan2(this.velocity.x, this.velocity.z);

    this.group.position.copy(this.position);
    const lean = clamp(horizontalSpeed / this.speed, 0, 1.4);
    this.group.rotation.x = damp(this.group.rotation.x, this.velocity.z * 0.012 * lean, 6, dt);
    this.group.rotation.z = damp(this.group.rotation.z, -this.velocity.x * 0.012 * lean, 6, dt);
    this.ring.rotation.z += dt * 2.2;
    this.ring2.rotation.y += dt * 1.7;
    const pulse = 1 + Math.sin(this.time * 3.4) * 0.06 + (this.isDashing ? 0.35 : 0);
    this.halo.scale.setScalar(1.3 * pulse);
    this.carryHalo.position.y = 0.85 + Math.sin(this.time * 4) * 0.08;

    const nearLitBrazier = this.world.braziers.some(
      (b) => b.lit && b.basePosition.distanceTo(this.position) < 9,
    );
    const regen = this.sinceHit > 1.2 ? (nearLitBrazier ? 12 : 3) : 0;
    this.glow = clamp(this.glow + regen * dt, 0, this.maxGlow);
    if (this.glow <= 0) this.startFade();

    this.updateTrail(dt);
  }

  updateTrail(dt) {
    this.trailTimer += dt;
    if (this.trailTimer > 0.016) {
      this.trailTimer = 0;
      this.trailPositions.copyWithin(3, 0, (TRAIL_LENGTH - 1) * 3);
      this.trailPositions[0] = this.position.x;
      this.trailPositions[1] = this.position.y;
      this.trailPositions[2] = this.position.z;
    }
    const brightness = this.fading ? clamp(this.fadeTimer / 1.5, 0, 1) : 1;
    for (let i = 0; i < TRAIL_LENGTH; i += 1) {
      const t = 1 - i / TRAIL_LENGTH;
      const v = t * t * 0.9 * brightness;
      this.trailColors[i * 3] = v;
      this.trailColors[i * 3 + 1] = v * 0.82;
      this.trailColors[i * 3 + 2] = v * 0.55;
    }
    this.trail.geometry.attributes.position.needsUpdate = true;
    this.trail.geometry.attributes.color.needsUpdate = true;
  }

  reset() {
    this.position.set(0, 3, 20);
    this.velocity.set(0, 0, 0);
    this.glow = this.maxGlow;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invulnerability = 0;
    this.fading = false;
    this.fadeTimer = 0;
    this.carrying = null;
    this.carryHalo.visible = false;
    this.checkpoint.set(0, 3, 20);
    this.group.position.copy(this.position);
    this.light.intensity = 12;
    this.core.scale.setScalar(1);
    this.halo.material.opacity = 1;
    this.outerHalo.material.opacity = 0.09;
    for (let i = 0; i < TRAIL_LENGTH; i += 1) this.trailPositions[i * 3 + 1] = -50;
  }
}
