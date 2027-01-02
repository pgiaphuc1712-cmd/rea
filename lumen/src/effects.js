import * as THREE from 'three';
import { radialTexture } from './util.js';

const MAX_PARTICLES = 420;
const MAX_RINGS = 6;

export class Effects {
  constructor(scene, quality = 'high') {
    this.scene = scene;
    this.quality = quality;
    this.texture = radialTexture(64);
    this.particles = [];
    const positions = new Float32Array(MAX_PARTICLES * 3);
    const colors = new Float32Array(MAX_PARTICLES * 3);
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      positions[i * 3 + 1] = -100;
      this.particles.push({ life: 0, maxLife: 1, velocity: new THREE.Vector3(), color: new THREE.Color(), size: 1 });
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.points = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        size: quality === 'low' ? 0.7 : 0.9,
        map: this.texture,
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.positions = positions;
    this.colors = colors;
    this.cursor = 0;

    this.rings = [];
    for (let i = 0; i < MAX_RINGS; i += 1) {
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(0.86, 1, 64),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      scene.add(mesh);
      this.rings.push({ mesh, life: 0, maxLife: 1, maxRadius: 5 });
    }
    this.ringCursor = 0;
  }

  burst(position, color = 0xffd9a0, count = 24, speed = 6, life = 0.9) {
    const total = this.quality === 'low' ? Math.ceil(count * 0.5) : count;
    const c = new THREE.Color(color);
    for (let i = 0; i < total; i += 1) {
      const particle = this.particles[this.cursor];
      const index = this.cursor;
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const magnitude = speed * (0.35 + Math.random() * 0.65);
      particle.velocity.set(
        Math.sin(phi) * Math.cos(theta) * magnitude,
        Math.abs(Math.cos(phi)) * magnitude * 0.8 + 1.2,
        Math.sin(phi) * Math.sin(theta) * magnitude,
      );
      particle.life = life * (0.6 + Math.random() * 0.6);
      particle.maxLife = particle.life;
      particle.color.copy(c);
      this.positions[index * 3] = position.x;
      this.positions[index * 3 + 1] = position.y;
      this.positions[index * 3 + 2] = position.z;
    }
  }

  ring(position, color = 0xffe0a8, maxRadius = 5, life = 0.55) {
    const entry = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % MAX_RINGS;
    entry.mesh.position.set(position.x, Math.max(position.y - 1.1, 0.25), position.z);
    entry.mesh.material.color.setHex(color);
    entry.mesh.material.opacity = 0.9;
    entry.mesh.scale.setScalar(0.4);
    entry.mesh.visible = true;
    entry.life = life;
    entry.maxLife = life;
    entry.maxRadius = maxRadius;
  }

  update(dt) {
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      const particle = this.particles[i];
      if (particle.life <= 0) {
        if (this.positions[i * 3 + 1] > -50) this.positions[i * 3 + 1] = -100;
        continue;
      }
      particle.life -= dt;
      particle.velocity.y -= 5.5 * dt;
      particle.velocity.multiplyScalar(1 - 1.6 * dt);
      this.positions[i * 3] += particle.velocity.x * dt;
      this.positions[i * 3 + 1] += particle.velocity.y * dt;
      this.positions[i * 3 + 2] += particle.velocity.z * dt;
      const t = Math.max(particle.life / particle.maxLife, 0);
      this.colors[i * 3] = particle.color.r * t;
      this.colors[i * 3 + 1] = particle.color.g * t;
      this.colors[i * 3 + 2] = particle.color.b * t;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;

    for (const entry of this.rings) {
      if (entry.life <= 0) continue;
      entry.life -= dt;
      const t = 1 - Math.max(entry.life / entry.maxLife, 0);
      const radius = 0.4 + t * entry.maxRadius;
      entry.mesh.scale.setScalar(radius);
      entry.mesh.material.opacity = Math.max(0, (1 - t) * 0.9);
      if (entry.life <= 0) entry.mesh.visible = false;
    }
  }

  reset() {
    for (const particle of this.particles) particle.life = 0;
    for (const entry of this.rings) {
      entry.life = 0;
      entry.mesh.visible = false;
    }
  }
}
