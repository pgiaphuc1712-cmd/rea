// Race control: rolling start, lap timing with a live delta trace, standings, finish.
import { AIDriver } from './physics.js';

export class Racer {
  constructor(veh, { name, colour, ai = null }) {
    this.veh = veh;
    this.name = name;
    this.colour = colour;
    this.ai = ai;
    this.started = false;
    this.lap = 1;
    this.lapTime = 0;
    this.lastLap = null;
    this.bestLap = null;
    this.total = 0;
    this.prevS = veh.trackS;
    this.gridS = veh.trackS;
    this.finished = false;
    this.totalTime = null;
    this.delta = null;
    this.gapToLeader = 0;
    this.trace = null;
    this.bestTrace = null;
    this.lastCross = 0;
  }
}

export class Race {
  constructor(track, entries, { laps = 3 } = {}) {
    this.track = track;
    this.laps = laps;
    this.cars = entries;
    this.player = entries.find((e) => !e.ai) || entries[0];
    this.clock = 0;
    this.state = 'intro';
    this.input = { throttle: 0, brake: 0, steer: 0 };
    this.lightsStep = -1;
    this.countdown = 0;
    this.now = 0;
    this.message = '';
    this.reset();
  }

  reset() {
    const L = this.track.L;
    this.clock = 0;
    // 2 x 2 grid, 40 m before the line
    const slots = [[20, 2.6], [31, -2.6], [42, 2.6], [53, -2.6]];
    this.cars.forEach((c, i) => {
      const [gs, lat] = slots[i % slots.length];
      const s = gs;
      c.veh.placeAt(s, lat);
      c.veh.setSpeed(0);
      c.gridS = s;
      c.prevS = s;
      c.total = -gs;            // distance is counted from the line
      c.started = false;
      c.lap = 1;
      c.lapTime = 0;
      c.lastLap = null;
      c.bestLap = null;
      c.finished = false;
      c.totalTime = null;
      c.delta = null;
      c.trace = new Float32Array(this.track.n).fill(NaN);
      c.bestTrace = null;
      c.lastCross = 0;
      c.veh.gear = 1;
      c.veh.rpm = c.veh.idleRpm;
    });
    this.lightsStep = -1;
  }

  beginCountdown() {
    this.state = 'countdown';
    this.countdown = 0;
    this.lightsStep = 0;
    this.cars.forEach((c) => c.veh.setSpeed(0));
  }

  release() {
    this.state = 'racing';
    this.lightsStep = 6;
    this.startTime = this.clock;
    this.cars.forEach((c) => {
      c.veh.setSpeed(14);                     // rolling start
      c.started = true;
      c.lap = 1;
      c.lapStart = this.clock;
      c.trace.fill(NaN);
      c.total = -c.veh.trackS;                // re-based on the grid slot
    });
  }

  update(dt) {
    this.clock += dt;
    this.now = this.clock;

    if (this.state === 'countdown') {
      this.countdown += dt;
      const step = Math.min(5, Math.floor(this.countdown / 0.85));
      this.lightsStep = step;
      if (this.countdown > 5.1) this.release();
    }
    if (this.state === 'racing' || this.state === 'done') {
      if (this.lightsStep === 6 && this.countdown > 0) {
        this.countdown += dt;
        if (this.countdown > 6.6) this.lightsStep = -1;
      }
    }

    const L = this.track.L;
    for (const c of this.cars) {
      const v = c.veh;
      let dS = v.trackS - c.prevS;
      if (dS > L / 2) dS -= L;
      if (dS < -L / 2) dS += L;
      c.prevS = v.trackS;
      if (this.state === 'racing' || this.state === 'done') c.total += dS;

      // start line crossing
      const crossed = c.prevCross != null && c.prevCross > L * 0.75 && v.trackS < L * 0.25 && dS > 0;
      if (crossed && this.state !== 'countdown') {
        if (!c.started) {
          c.started = true;
          c.lap = 1;
          c.lapStart = this.clock;
          c.trace.fill(NaN);
        } else if (!c.finished) {
          const t = this.clock - c.lapStart;
          c.lastLap = t * 1000;
          if (c.bestLap == null || c.lastLap < c.bestLap) {
            c.bestLap = c.lastLap;
            c.bestTrace = c.trace.slice();
          }
          c.lapStart = this.clock;
          c.trace.fill(NaN);
          if (c.lap >= this.laps) {
            c.finished = true;
            c.totalTime = this.clock - this.startTime;
            c.lap = this.laps;
            if (c === this.player) this.state = 'done';
          } else {
            c.lap++;
            if (c === this.player) this.announce(`LAP ${c.lap} · ${this.fmt(c.lastLap)}`);
          }
        }
      }
      c.prevCross = v.trackS;

      // timing trace + delta
      if (c.started && !c.finished) {
        c.lapTime = (this.clock - c.lapStart) * 1000;
        const idx = this.track.idxAt(v.trackS);
        c.trace[idx] = c.lapTime;
        if (c.bestTrace) {
          const bt = this.sampleTrace(c.bestTrace, v.trackS);
          c.delta = bt == null ? null : c.lapTime - bt;
        }
      } else if (c.finished) {
        c.delta = null;
      }
    }
    this.rank();
  }

  sampleTrace(trace, s) {
    const n = this.track.n;
    let i = this.track.idxAt(s);
    for (let k = 0; k < 40; k++) {
      const a = trace[(i - k + n) % n];
      if (!isNaN(a)) return a;
    }
    return null;
  }

  rank() {
    const order = [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.totalTime - b.totalTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.total - a.total;
    });
    const leader = order[0];
    const refSpeed = Math.max(25, leader.veh.speed);
    order.forEach((c) => {
      c.position = order.indexOf(c) + 1;
      c.gapToLeader = c === leader ? 0 : (leader.total - c.total) / refSpeed * 1000;
      if (c.finished) c.gapToLeader = (c.totalTime - (leader.totalTime ?? c.totalTime)) * 1000;
    });
    return order;
  }

  standings() { return this.rank(); }

  fmt(ms) {
    if (ms == null) return '—';
    const m = Math.floor(ms / 60000);
    const s = (ms % 60000) / 1000;
    return `${m}:${s.toFixed(3).padStart(6, '0')}`;
  }

  announce(msg) { this.message = msg; this.messageTime = this.clock; }
}

export function makeAI(track, veh, skill = 0.95, seed = 7) {
  return new AIDriver(track, skill, seed);
}
