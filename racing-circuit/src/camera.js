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
    this.shake = 0;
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
      const lookAhead = new THREE.Vector3(p.x + fx * 9, p.y + 1.15, p.z + fz * 9);
      this.look.lerp(lookAhead, 1 - Math.pow(0.0008, dt));
      cam.position.copy(this.pos);
      cam.lookAt(this.look);
      this.setFov(62 + speedNorm * 8, dt);
    } else if (this.mode === 'cockpit') {
      const up = 1.00;
      const want = new THREE.Vector3(p.x + fx * -0.15, p.y + up, p.z + fz * -0.15);
      this.pos.lerp(want, 1 - Math.pow(0.0001, dt));
      cam.position.copy(this.pos);
      const look = new THREE.Vector3(p.x + fx * 22, p.y + up * 0.92 + 0.25, p.z + fz * 22);
      cam.lookAt(look);
      cam.rotateZ(-veh.yawRate * 0.018);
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

    // keep the camera above the ground
    const ground = this.track.posAt(this.track.nearest(cam.position.x, cam.position.z).s, 0, 0).y;
    if (cam.position.y < ground + 0.4 && this.mode !== 'cockpit') cam.position.y = ground + 0.4;
    cam.updateProjectionMatrix();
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
