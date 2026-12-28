// Vehicle dynamics: slip-angle tyre model, load transfer, aero, gearbox, surfaces.
// Heading `h` points along the car's forward axis in world (x, z); left normal is (-sin h, cos h).
import * as THREE from 'three';
import { HALF_WIDTH, KERB_W } from './track.js';

const G = 9.81;
const DEG = Math.PI / 180;
const GEARS = [3.35, 2.42, 1.92, 1.58, 1.32, 1.12, 0.96];
const FINAL = 3.05;
const WHEEL_R = 0.335;

export class Vehicle {
  constructor(track, { isAI = false, name = 'You', colour = 0xff5a1f } = {}) {
    this.track = track;
    this.isAI = isAI;
    this.name = name;
    this.colour = colour;

    // mass & geometry — a 900 kg single-seat prototype
    this.m = 900;
    this.L = 2.96;
    this.a = 1.44;
    this.b = this.L - this.a;
    this.hCg = 0.33;
    this.Iz = 1080;
    this.CdA = 1.08;
    this.ClA = 2.05;
    this.rho = 1.225;

    this.muBase = 1.72;
    this.alphaPeak = 0.13;
    this.maxTorque = 620;
    this.idleRpm = 1500;
    this.limitRpm = 9200;

    this.pos = new THREE.Vector3();
    this.prevPos = new THREE.Vector3();   // last fixed step, for display interpolation
    this.prevH = 0;
    this.h = 0;              // heading (radians, x-z plane)
    this.yawRate = 0;
    this.vel = new THREE.Vector2();
    this.u = 0; this.v = 0;
    this.steer = 0;
    this.gear = 1;
    this.rpm = this.idleRpm;
    this.speed = 0;
    this.ax = 0; this.ay = 0;
    this.slip = 0;
    this.wheelSpin = 0;
    this.brakeTemp = 0;
    this.surface = 'asphalt';
    this.grip = 1;
    this.onKerb = false;
    this.wallHit = 0;
    this.trackS = 0;
    this.lateral = 0;
    this.distance = 0;
    this.shiftFlash = 0;
    this.offTrack = 0;
  }

  placeAt(s, lateral = 0) {
    const f = this.track.frameAt(s);
    this.pos.copy(this.track.posAt(s, lateral, 0.02));
    this.prevPos.copy(this.pos);
    this.prevH = f.h;
    this.h = f.h;
    this.vel.set(0, 0);
    this.u = 0; this.v = 0; this.yawRate = 0;
    this.trackS = s; this.lateral = lateral;
    this.distance = s;
  }

  setSpeed(mps) {
    this.u = mps;
    this.vel.set(Math.cos(this.h) * mps, Math.sin(this.h) * mps);
  }

  engineForce(throttle) {
    if (throttle <= 0.001) return 0;
    const frac = Math.min(1, this.rpm / this.limitRpm);
    const curve = Math.sin(Math.min(1, frac * 1.04) * Math.PI * 0.60) * 0.92 + 0.18;
    const torque = this.maxTorque * curve * (this.rpm > this.limitRpm * 0.998 ? 0 : 1);
    return (torque * GEARS[this.gear - 1] * FINAL * 0.9) / WHEEL_R;
  }

  update(dt, input) {
    this.prevPos.copy(this.pos);
    this.prevH = this.h;
    const thr = THREE.MathUtils.clamp(input.throttle || 0, 0, 1);
    const brk = THREE.MathUtils.clamp(input.brake || 0, 0, 1);

    // steering: speed-sensitive lock, input filtered
    const lock = 33 * DEG * (1 - 0.60 * Math.min(1, this.speed / 60));
    const rate = this.isAI ? 11 : 8.5;
    this.steer += (THREE.MathUtils.clamp(input.steer || 0, -1, 1) * lock - this.steer) * Math.min(1, rate * dt);

    // ------------------------------------------------------------- surface
    const near = this.track.nearest(this.pos.x, this.pos.z);
    this.trackS = near.s;
    this.lateral = near.lateral;
    const latAbs = Math.abs(near.lateral);
    const k = Math.abs(this.track.kap[near.i]);
    let grip = 1, roll = 0.014, extraDrag = 0;
    if (latAbs <= HALF_WIDTH) { grip = 1; this.surface = 'asphalt'; }
    else if (latAbs <= HALF_WIDTH + KERB_W && this.track.kerb[near.i]) { grip = 0.95; this.surface = 'kerb'; roll = 0.02; }
    else if (latAbs <= HALF_WIDTH + 1.5) { grip = 0.70; this.surface = 'verge'; roll = 0.06; extraDrag = 0.5; }
    else if (k > 1 / 95) { grip = 0.50; this.surface = 'gravel'; roll = 0.18; extraDrag = 3.0; }
    else if (latAbs < 19.6) { grip = 0.62; this.surface = 'runoff'; roll = 0.09; extraDrag = 1.1; }
    else { grip = 0.42; this.surface = 'grass'; roll = 0.24; extraDrag = 3.6; }
    this.grip = grip;
    this.onKerb = this.surface === 'kerb';
    this.offTrack = this.surface === 'grass' || this.surface === 'gravel' ? this.offTrack + dt : 0;

    // -------------------------------------------------- body-frame velocity
    const ch = Math.cos(this.h), sh = Math.sin(this.h);
    let u = this.vel.x * ch + this.vel.y * sh;          // forward
    let v = -this.vel.x * sh + this.vel.y * ch;         // left
    const speed = Math.hypot(u, v);

    const sgnU = u >= 0 ? 1 : -1;

    // ---------------------------------------------------- grip & aero budget
    const mu = this.muBase * grip;
    const q = 0.5 * this.rho * speed * speed;
    const downforce = this.ClA * q;
    const dragF = this.CdA * q + extraDrag * speed;
    const FzR = Math.max(600, (this.m * G * this.a) / this.L + downforce * 0.57);
    const longUse = Math.min(1, thr * 0.7 + brk * 0.9 + (input.reverse ? 0.5 : 0));
    const aLatMax = mu * G * (1 + (downforce / (this.m * G)) * 0.85) * (1 - 0.18 * longUse * longUse);

    // ---------------------------------------------------------- longitudinal
    const rev = input.reverse ? 1 : 0;
    const drive = (rev ? -4200 * grip : this.engineForce(thr) * grip);
    const brakeF = brk * this.m * G * 1.5 * grip;
    let Fx = drive - dragF - roll * this.m * G - brakeF * sgnU;
    const traction = mu * FzR * (1 - 0.25 * Math.min(1, Math.abs(this.yawRate * u) / Math.max(1, aLatMax)));
    if (drive > traction) Fx -= (drive - traction * 1.0);
    const uDot = Fx / this.m;

    // ------------------------------------------------------------- steering
    // kinematic yaw demand from the steering angle, limited by the tyre budget
    const yawKin = (u / this.L) * Math.tan(this.steer);
    const yawMax = aLatMax / Math.max(6, Math.abs(u));
    const yawWant = THREE.MathUtils.clamp(yawKin, -yawMax, yawMax);
    const response = this.surface === 'asphalt' ? 9.5 : 5.5;
    this.yawRate += (yawWant - this.yawRate) * Math.min(1, dt * response);
    this.h += this.yawRate * dt;

    // ------------------------------------------------------------- integrate
    u += uDot * dt;
    // sideslip is scrubbed by the tyres; low grip lets the car slide
    const scrub = this.surface === 'asphalt' ? 9.0 : 5.0;
    v *= Math.exp(-scrub * dt);
    v += (this.yawRate * u - (u / this.L) * Math.tan(this.steer)) * 0.0;
    if (Math.abs(u) < 0.04 && thr < 0.02) u *= 0.86;

    const ch2 = Math.cos(this.h), sh2 = Math.sin(this.h);
    this.vel.set(ch2 * u - sh2 * v, sh2 * u + ch2 * v);
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.y * dt;
    this.u = u; this.v = v;
    this.speed = Math.hypot(u, v);
    this.slip = Math.min(1, Math.abs(v) / Math.max(4, Math.abs(u)) * 2.2);
    this.ax += (uDot - this.ax) * Math.min(1, dt * 12);
    this.ay += (this.yawRate * u - this.ay) * Math.min(1, dt * 12);

    // -------------------------------------------------------- track limits
    const near2 = this.track.nearest(this.pos.x, this.pos.z);
    const maxLat = 19.7;
    if (Math.abs(near2.lateral) > maxLat) {
      const sign = Math.sign(near2.lateral);
      const fr = this.track.frameAt(near2.s);
      const nx = -Math.sin(fr.h), nz = Math.cos(fr.h);
      const over = Math.abs(near2.lateral) - maxLat;
      this.pos.x -= nx * sign * over;
      this.pos.z -= nz * sign * over;
      const impact = Math.abs(this.vel.x * nx * sign + this.vel.y * nz * sign);
      if (impact > 0.6) {
        this.wallHit = Math.max(this.wallHit, impact);
        this.vel.x -= nx * sign * impact * 0.8;
        this.vel.y -= nz * sign * impact * 0.8;
        this.vel.multiplyScalar(0.97);
        this.yawRate *= 0.55;
        const c3 = Math.cos(this.h), s3 = Math.sin(this.h);
        this.u = this.vel.x * c3 + this.vel.y * s3;
        this.v = -this.vel.x * s3 + this.vel.y * c3;
      }
    }
    this.pos.y = this.track.posAt(near2.s, this.track.wrapS(near2.s) && near2.lateral, 0).y;

    // ------------------------------------------------------------ drivetrain
    const wheelRpm = (Math.abs(u) / (2 * Math.PI * WHEEL_R)) * 60 * GEARS[this.gear - 1] * FINAL;
    const target = Math.max(this.idleRpm, wheelRpm + thr * 700);
    this.rpm += (target - this.rpm) * Math.min(1, dt * 10);
    if (this.rpm > this.limitRpm - 150 && this.gear < GEARS.length && thr > 0.1) {
      this.gear++; this.rpm *= 0.74; this.shiftFlash = 0.14;
    } else if (this.rpm < this.idleRpm + 900 && this.gear > 1 && u > 3) {
      this.gear--; this.rpm *= 1.16;
    }
    this.shiftFlash = Math.max(0, this.shiftFlash - dt);
    this.wheelSpin += (u / WHEEL_R) * dt;
    this.brakeTemp = THREE.MathUtils.clamp(this.brakeTemp + (brk * Math.abs(u) * 0.05 - 0.35) * dt, 0, 1);
    this.wallHit = Math.max(0, this.wallHit - dt * 6);
    return this;
  }
}

/* -------------------------------------------------------------------------- */
/*  AI driver                                                                 */
/* -------------------------------------------------------------------------- */
export class AIDriver {
  constructor(track, skill = 0.95, seed = 7) {
    this.track = track;
    this.skill = skill;
    let a = seed * 9301 + 49297;
    this.rnd = () => { a = (a * 9301 + 49297) % 233280; return a / 233280; };
    this.bias = (this.rnd() - 0.5) * 1.4;
    this.brakeSkill = 0.88 + this.rnd() * 0.14;
    this.k = 1.55;
  }

  drive(veh, dt = 0.008) {
    const track = this.track;
    // recovery: if we are pinned against something, reverse out
    if (veh.speed < 2.5) this.stuck = (this.stuck || 0) + dt; else this.stuck = 0;
    if (this.recovering) {
      this.recoverT = (this.recoverT || 0) + dt;
      if (this.recoverT > 1.1 || veh.speed > 3.5) { this.recovering = false; this.stuck = 0; }
      return { throttle: 0, brake: 0, steer: 0, reverse: true };
    }
    if ((this.stuck || 0) > 1.4) { this.recovering = true; this.recoverT = 0; return { throttle: 0, brake: 0, steer: 0, reverse: true }; }
    const v = Math.max(2, veh.speed);
    const s = veh.trackS;

    // ---- steering: pure pursuit on the racing line + yaw-rate damping
    const Ld = Math.max(7, 3.2 + 0.52 * v);
    const lineLat0 = THREE.MathUtils.clamp(track.lineOffsetAt(s + Ld * 0.7) + this.bias, -5.2, 5.2);
    const tp = track.posAt(s + Ld, lineLat0, 0);
    const dx = tp.x - veh.pos.x, dz = tp.z - veh.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const ch = Math.cos(veh.h), sh = Math.sin(veh.h);
    const dot = (dx * ch + dz * sh) / dist;
    const cross = (dx * -sh + dz * ch) / dist;
    const alpha = Math.atan2(cross, dot);
    let delta = Math.atan2(2 * veh.L * Math.sin(alpha), Math.max(3, dist));
    // grip-limited steering angle for the current speed
    const aLat = 9.81 * (0.95 + this.skill * 0.42);
    const deltaMax = Math.atan((veh.L * aLat) / Math.max(9, v * v)) * 1.35;
    delta = THREE.MathUtils.clamp(delta, -deltaMax, deltaMax);
    const lock = 33 * Math.PI / 180 * (1 - 0.60 * Math.min(1, v / 60));
    let steer = THREE.MathUtils.clamp(delta / Math.max(0.02, lock) - veh.yawRate * 0.06, -1, 1);

    // ---- speed: corner-limited profile ahead, blended with the local radius
    let vt = 1e9;
    for (let d = 10; d < 220; d += 10) {
      const vv = track.targetSpeedAt(s + d) * this.skill;
      vt = Math.min(vt, Math.sqrt(vv * vv + 2 * 9.5 * this.brakeSkill * d));
    }
    const kNow = Math.abs(track.kap[track.idxAt(s + v * 0.30)]);
    if (kNow > 1e-5) {
      const vLocal = Math.sqrt(0.86 * 1.72 * 9.81 / kNow);
      vt = Math.min(vt, vLocal);
    }
    vt = Math.min(vt, 84);

    let throttle = 0, brake = 0;
    if (veh.speed < vt * 0.985) throttle = THREE.MathUtils.clamp((vt - veh.speed) / 5 + 0.30, 0, 1);
    else if (veh.speed > vt * 1.005) brake = THREE.MathUtils.clamp((veh.speed - vt) / 6, 0, 1);
    // limit throttle while the front is loaded, and never power out of a slide
    const load = Math.min(1, Math.abs(steer));
    throttle *= 1 - load * 0.45;
    if (veh.slip > 0.55) throttle *= 0.35;
    const off = Math.max(0, Math.abs(veh.lateral) - 4.5);
    throttle *= THREE.MathUtils.clamp(1 - off / 9, 0.25, 1);
    if (Math.abs(veh.lateral) > 12) { throttle = Math.min(throttle, 0.3); brake = Math.max(brake, 0.1); }
    return { throttle, brake, steer };
  }
}
