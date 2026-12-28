// Camera rig: chase, cockpit, trackside TV and cinematic orbit.
import * as THREE from 'three';

const MODES = ['chase', 'cockpit', 'tv', 'cine'];

export class CameraRig {
  constructor(camera, track) {
    this.cam = camera;
    this.track = track;
    this.mode = 'cine';
    this.pos = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.prevPos = new THREE.Vector3();
    this.shake = 0;          // additive shake offset length, metres (diagnostics)
    this.trauma = 0;         // decaying impulse channel, 0..1 (game-feel: shake = trauma^2)
    this.vibe = 0;           // continuous channel from kerbs, grass, engine, 0..1
    this.shakeT = 0;
    this._n = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3();
    this.cockLook = new THREE.Vector3();
    this.chaseLook = new THREE.Vector3();
    this.hasLook = false;
    this.tvIndex = -1;
    this.tvTimer = 0;
    this.fov = camera.fov;
    this.orbit = 2.1;
    this.wide = false;   // wide framing for the start screen
    this.buildTVCameras();
  }

  buildTVCameras() {
    const t = this.track;
    this.tv = [];
    const spots = [
      [0.012, -22, 5.2], [0.085, 24, 6.4], [0.17, -26, 7.5], [0.26, 27, 5.0],
      [0.35, -24, 8.2], [0.45, 25, 6.0], [0.55, -27, 7.0], [0.64, 26, 9.0],
      [0.72, -25, 6.2], [0.80, 24, 7.6], [0.88, -26, 5.4], [0.95, 27, 8.0],
    ];
    for (const [f, lat, h] of spots) {
      const s = f * t.L;
      const p = t.posAt(s, lat, 0);
      p.y += h;
      this.tv.push({ s, pos: p });
    }
  }

  setMode(m) {
    this.mode = m;
    this.tvTimer = 0;
    this.tvIndex = -1;
  }

  /** fire a shake impulse; v ~0.05 (gear change) .. 0.6 (heavy wall hit) */
  addTrauma(v) {
    this.trauma = Math.min(1, this.trauma + v);
  }

  /** continuous vibration for this frame: kerbs ~0.5, grass ~0.8, engine idle ~0.03 */
  setVibe(v) {
    this.vibe = Math.max(0, Math.min(1, v));
  }

  next() {
    const i = MODES.indexOf(this.mode);
    this.setMode(MODES[(i + 1) % MODES.length]);
    return this.mode;
  }

  update(carObj, veh, dt, speedNorm = 0) {
    if (this.mode === 'free') return;
    const cam = this.cam;
    const p = veh.pos;
    const h = veh.h;
    const fx = Math.cos(h), fz = Math.sin(h);

    if (this.mode === 'chase') {
      const want = new THREE.Vector3(
        p.x - fx * (6.4 + speedNorm * 1.9),
        p.y + 2.15 + speedNorm * 0.35,
        p.z - fz * (6.4 + speedNorm * 1.9)
      );
      const k = 1 - Math.pow(0.0016, dt);
      this.pos.lerp(want, k);
      // aim between where the car points and where the road goes, so corners read early
      const lead = this._lead(veh, p, 13, 0.45);
      const lookAhead = this._n.set(p.x + lead.x * 13, p.y + 1.15, p.z + lead.z * 13);
      this.look.lerp(lookAhead, 1 - Math.pow(0.0008, dt));
      cam.position.copy(this.pos);
      cam.lookAt(this.look);
      this.setFov(62 + speedNorm * 8, dt);
    } else if (this.mode === 'cockpit') {
      const up = 1.00;
      const want = new THREE.Vector3(p.x + fx * -0.15, p.y + up, p.z + fz * -0.15);
      this.pos.lerp(want, 1 - Math.pow(0.0001, dt));
      cam.position.copy(this.pos);
      // look down the road rather than down the nose: 62 % track tangent, 38 % heading
      const lead = this._lead(veh, p, 30, 0.62);
      const wantLook = this._n.set(p.x + lead.x * 26, p.y + 1.72, p.z + lead.z * 26);
      if (!this.hasLook || this.mode !== this.lastMode) this.cockLook.copy(wantLook);
      else this.cockLook.lerp(wantLook, 1 - Math.exp(-8 * dt));
      cam.lookAt(this.cockLook);
      cam.rotateZ(-veh.yawRate * 0.022);
      this.setFov(72 + speedNorm * 6, dt);
    } else if (this.mode === 'tv') {
      this.tvTimer += dt;
      let best = null, bestD = Infinity;
      for (const c of this.tv) {
        let d = c.s - veh.trackS;
        const L = this.track.L;
        if (d < 0) d += L;
        if (d < bestD) { bestD = d; best = c; }
      }
      if (!best) return;
      if (this.tvIndex !== this.tv.indexOf(best) && bestD < 520) {
        this.tvIndex = this.tv.indexOf(best);
        cam.position.copy(best.pos);
        this.pos.copy(best.pos);
      }
      if (this.tvIndex < 0) {
        cam.position.copy(best.pos);
        this.pos.copy(best.pos);
        this.tvIndex = this.tv.indexOf(best);
      }
      const dist = cam.position.distanceTo(p);
      const look = new THREE.Vector3(p.x + fx * 3, p.y + 0.9, p.z + fz * 3);
      this.look.lerp(look, 1 - Math.pow(0.00005, dt));
      cam.position.copy(this.pos);
      cam.lookAt(this.look);
      this.setFov(THREE.MathUtils.clamp(4200 / Math.max(40, dist), 10, 62), dt);
    } else {
      this.orbit += dt * 0.12;
      const r0 = this.wide ? 21 : 8.0;
      const amp = this.wide ? 3.2 : 1.4;
      const r = r0 + Math.sin(this.orbit * 0.7) * amp;
      const want = new THREE.Vector3(
        p.x + Math.cos(this.orbit) * r,
        p.y + (this.wide ? 6.4 : 1.9) + Math.sin(this.orbit * 0.9) * (this.wide ? 1.2 : 0.7),
        p.z + Math.sin(this.orbit) * r
      );
      // first frame: snap instead of easing (software renderers may show only a few frames)
      const k = this.pos.lengthSq() < 1 ? 1 : 1 - Math.pow(0.02, dt);
      this.pos.lerp(want, k);
      cam.position.copy(this.pos);
      const look = new THREE.Vector3(p.x, p.y + (this.wide ? 1.4 : 0.72), p.z);
      this.look.lerp(look, k);
      cam.lookAt(this.look);
      this.setFov(52, dt);
    }

    this.lastMode = this.mode;
    this.hasLook = true;
    this._applyShake(dt);

    // keep the camera above the ground
    const ground = this.track.posAt(this.track.nearest(cam.position.x, cam.position.z).s, 0, 0).y;
    if (cam.position.y < ground + 0.4 && this.mode !== 'cockpit') cam.position.y = ground + 0.4;
    cam.updateProjectionMatrix();
  }

  /** unit direction that blends the car's heading with the tangent of the road ahead,
   *  clamped to `maxDev` radians off the nose so a spin never whips the view sideways */
  _lead(veh, p, ahead, mix, maxDev = 0.65) {
    const L = this.track.L;
    const sAhead = (veh.trackS + ahead) % L;
    const lat = Math.max(-5, Math.min(5, (veh.lateral || 0) * 0.5));
    const tp = this.track.posAt(sAhead, lat, 0);
    let tx = tp.x - p.x, tz = tp.z - p.z;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl; tz /= tl;
    const h = veh.h;
    let bx = Math.cos(h) * (1 - mix) + tx * mix;
    let bz = Math.sin(h) * (1 - mix) + tz * mix;
    const bl = Math.hypot(bx, bz) || 1;
    const ang = Math.atan2(bz / bl, bx / bl);
    let dev = ang - h;
    dev = Math.atan2(Math.sin(dev), Math.cos(dev));
    const clamped = h + THREE.MathUtils.clamp(dev, -maxDev, maxDev);
    return { x: Math.cos(clamped), z: Math.sin(clamped) };
  }

  /** trauma^2 shake plus continuous vibration, applied in camera space after the pose */
  _applyShake(dt) {
    const t = this.trauma, vib = this.vibe;
    if (t <= 0.001 && vib <= 0.001) { this.trauma = 0; this.shake = 0; return; }
    this.shakeT += dt;
    const time = this.shakeT;
    const n = (x) => Math.sin(x) * 0.55 + Math.sin(x * 2.37 + 1.7) * 0.3 + Math.sin(x * 5.11 + 4.2) * 0.15;
    const s = t * t;
    const amp = s * 0.40 + vib * 0.045;
    const cam = this.cam;
    this._right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    this._up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    cam.position.addScaledVector(this._right, n(time * 25.0) * amp * 0.55);
    cam.position.addScaledVector(this._up, n(time * 25.0 + 37.1) * amp * 0.75);
    cam.rotateZ(n(time * 19.0 + 91.3) * 0.022 * (s + vib * 0.35));
    this.shake = amp;
    this.trauma = Math.max(0, t - dt / 1.5);   // fully decays in 1.5 s from a full hit
  }

  setFov(target, dt) {
    this.fov += (target - this.fov) * Math.min(1, dt * 3.2);
    this.cam.fov = this.fov;
  }

  /** put the cinematic camera on its orbit immediately (start screen) */
  snapCine(veh) {
    const r = this.wide ? 21 : 8.0;
    this.pos.set(veh.pos.x + Math.cos(this.orbit) * r, veh.pos.y + (this.wide ? 6.4 : 1.9), veh.pos.z + Math.sin(this.orbit) * r);
    this.look.set(veh.pos.x, veh.pos.y + (this.wide ? 1.4 : 0.72), veh.pos.z);
    this.cam.position.copy(this.pos);
    this.cam.lookAt(this.look);
  }

  snap(veh) {
    const h = veh.h;
    this.pos.set(veh.pos.x - Math.cos(h) * 6.4, veh.pos.y + 2.15, veh.pos.z - Math.sin(h) * 6.4);
    this.look.set(veh.pos.x + Math.cos(h) * 8, veh.pos.y + 1.1, veh.pos.z + Math.sin(h) * 8);
    this.cam.position.copy(this.pos);
    this.cam.lookAt(this.look);
  }
}
