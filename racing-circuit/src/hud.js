// HUD: timing tower, telemetry, tachometer, minimap, start lights, toasts.
const $ = (id) => document.getElementById(id);
export const fmt = (ms) => {
  if (ms == null || !isFinite(ms)) return '—';
  const t = Math.max(0, ms);
  const m = Math.floor(t / 60000);
  const s = (t % 60000) / 1000;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(3)}`;
};
export const fmtGap = (ms) => {
  if (ms == null || !isFinite(ms)) return '—';
  const s = ms / 1000;
  if (Math.abs(s) >= 60) return `${s > 0 ? '+' : '−'}${Math.floor(Math.abs(s) / 60)}:${(Math.abs(s) % 60).toFixed(1).padStart(4, '0')}`;
  return `${s >= 0 ? '+' : '−'}${Math.abs(s).toFixed(3)}`;
};

// only touch the DOM when a value actually changes (event-driven HUD, see game-ui-ux)
const txt = (el, v) => { const s = String(v); if (el.__t !== s) { el.__t = s; el.textContent = s; } };
const width = (el, v) => { const s = String(v); if (el.__w !== s) { el.__w = s; el.style.width = s; } };

export class HUD {
  constructor(track) {
    this.track = track;
    this.el = {
      hud: $('hud'), lapno: $('lapno'), laptime: $('laptime'), lastlap: $('lastlap'), bestlap: $('bestlap'),
      delta: $('delta'), deltawrap: $('deltawrap'), kmh: $('kmh'), gear: $('gear'), rpm: $('rpm'),
      pfill: $('pfill'), bfill: $('bfill'), board: $('board'), minimap: $('minimap'), lights: $('lights'),
      toast: $('toast'), center: $('center'), start: $('start'), go: $('go'), barfill: $('barfill'),
      load: $('load'), qsel: $('qsel'), trackmap: $('trackmap'),
    };
    this.rctx = this.el.rpm.getContext('2d');
    this.mctx = this.el.minimap.getContext('2d');
    this.toastTimer = 0;
    this.lastBoard = 0;
    this.prepareMinimap();
    this.prepareTrackMap();
  }

  /* ------------------------------------------------------------ track maps */
  bbox() {
    const t = this.track;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < t.n; i++) {
      minX = Math.min(minX, t.x[i]); maxX = Math.max(maxX, t.x[i]);
      minY = Math.min(minY, t.z[i]); maxY = Math.max(maxY, t.z[i]);
    }
    return { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY };
  }

  prepareTrackMap() {
    const svg = this.el.trackmap;
    if (!svg) return;
    const b = this.bbox();
    const pad = 14, size = 200;
    const sc = Math.min((size - pad * 2) / b.w, (size - pad * 2) / b.h);
    const ox = (size - b.w * sc) / 2 - b.minX * sc;
    const oy = (size - b.h * sc) / 2 - b.minY * sc;
    const d = [];
    for (let i = 0; i <= this.track.n; i++) {
      const k = i % this.track.n;
      const X = (this.track.x[k] * sc + ox).toFixed(1);
      const Y = (this.track.z[k] * sc + oy).toFixed(1);
      d.push(`${i ? '' : 'M'}${X} ${Y}`);
    }
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    svg.innerHTML = `<path d="${d.join(' ')} Z" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="6" stroke-linejoin="round"/>
      <path d="${d.join(' ')} Z" fill="none" stroke="#ff7a3c" stroke-width="2.2" stroke-linejoin="round" stroke-dasharray="none"/>
      <circle cx="${(this.track.x[0] * sc + ox).toFixed(1)}" cy="${(this.track.z[0] * sc + oy).toFixed(1)}" r="3" fill="#fff"/>`;
  }

  prepareMinimap() {
    const b = this.bbox();
    const W = this.el.minimap.width, H = this.el.minimap.height;
    const pad = 22;
    const sc = Math.min((W - pad * 2) / b.w, (H - pad * 2) / b.h);
    this.map = {
      sc,
      ox: (W - b.w * sc) / 2 - b.minX * sc,
      oy: (H - b.h * sc) / 2 - b.minY * sc,
      W, H,
    };
    // static layer
    const off = document.createElement('canvas');
    off.width = W; off.height = H;
    const c = off.getContext('2d');
    const path = new Path2D();
    for (let i = 0; i <= this.track.n; i++) {
      const k = i % this.track.n;
      const X = this.track.x[k] * sc + this.map.ox;
      const Y = this.track.z[k] * sc + this.map.oy;
      if (i === 0) path.moveTo(X, Y); else path.lineTo(X, Y);
    }
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 17; c.stroke(path);
    c.strokeStyle = 'rgba(150,168,188,.28)'; c.lineWidth = 11; c.stroke(path);
    c.strokeStyle = 'rgba(226,236,246,.86)'; c.lineWidth = 3.2; c.stroke(path);
    // start / finish
    const sx = this.track.x[0] * sc + this.map.ox, sy = this.track.z[0] * sc + this.map.oy;
    c.save(); c.translate(sx, sy); c.rotate(-this.track.hdg[0]);
    c.fillStyle = '#fff'; c.fillRect(-2, -9, 4, 18); c.restore();
    // sector splits
    c.fillStyle = 'rgba(255,255,255,.45)';
    [1 / 3, 2 / 3].forEach((f) => {
      const i = Math.floor(f * this.track.n);
      c.beginPath();
      c.arc(this.track.x[i] * sc + this.map.ox, this.track.z[i] * sc + this.map.oy, 3.4, 0, 7);
      c.fill();
    });
    this.mapLayer = off;
  }

  drawMinimap(cars, player) {
    const c = this.mctx;
    const { W, H, sc, ox, oy } = this.map;
    c.clearRect(0, 0, W, H);
    c.drawImage(this.mapLayer, 0, 0);
    // corner numbers
    for (const car of cars) {
      const X = car.veh.pos.x * sc + ox, Y = car.veh.pos.z * sc + oy;
      if (car === player) {
        c.beginPath(); c.arc(X, Y, 9, 0, 7); c.fillStyle = 'rgba(255,90,31,.28)'; c.fill();
        c.beginPath(); c.arc(X, Y, 5.4, 0, 7); c.fillStyle = '#ff7a3c'; c.fill();
        c.lineWidth = 2.4; c.strokeStyle = '#fff'; c.stroke();
      } else {
        c.beginPath(); c.arc(X, Y, 4.6, 0, 7);
        c.fillStyle = '#' + car.veh.colour.toString(16).padStart(6, '0'); c.fill();
        c.lineWidth = 1.6; c.strokeStyle = 'rgba(0,0,0,.6)'; c.stroke();
      }
    }
  }

  /* --------------------------------------------------------------- tach */
  drawTach(veh) {
    const c = this.rctx;
    const W = this.el.rpm.width, H = this.el.rpm.height;
    c.clearRect(0, 0, W, H);
    const pad = 6;
    const segs = 46;
    const gap = 2.4;
    const sw = (W - pad * 2) / segs;
    const frac = Math.min(1, veh.rpm / veh.limitRpm);
    const redline = 0.86;
    for (let i = 0; i < segs; i++) {
      const on = i / segs < frac;
      const isRed = i / segs >= redline;
      c.fillStyle = on
        ? (isRed ? '#ff3b25' : i / segs > 0.7 ? '#ffb02e' : '#7ee08a')
        : 'rgba(255,255,255,.10)';
      const h = isRed ? H - 6 : H - 14;
      c.fillRect(pad + i * sw, H - h, sw - gap, h);
    }
    // shift flash
    if (veh.shiftFlash > 0) {
      c.fillStyle = `rgba(255,90,40,${Math.min(0.9, veh.shiftFlash * 5)})`;
      c.fillRect(0, 0, W, 4);
    }
  }

  /* ------------------------------------------------------------- panels */
  setRace(race) {
    const el = this.el;
    txt(el.lapno, `${Math.min(race.laps, race.player.lap)}/${race.laps}`);
    txt(el.laptime, fmt(race.player.lapTime));
    txt(el.lastlap, fmt(race.player.lastLap));
    txt(el.bestlap, fmt(race.player.bestLap));
    const d = race.player.delta;
    if (d == null) {
      txt(el.delta, '—');
      el.deltawrap.className = 'stat';
    } else {
      txt(el.delta, fmtGap(d));
      el.deltawrap.className = 'stat ' + (d <= 0 ? 'good' : 'bad');
    }
    txt(el.kmh, Math.round(race.player.veh.speed * 3.6));
    txt(el.gear, race.player.veh.gear);
    width(el.pfill, `${Math.round((race.input.throttle || 0) * 100)}%`);
    width(el.bfill, `${Math.round((race.input.brake || 0) * 100)}%`);

    if (race.now - this.lastBoard > 0.22) {
      this.lastBoard = race.now;
      const rows = race.standings().slice(0, 5).map((c, i) => {
        const me = c === race.player ? ' me' : '';
        return `<div class="row${me}"><span><span class="pos">${i + 1}</span>${c.name}</span><span class="gap">${c === race.player ? '' : fmtGap(c.gapToLeader)}</span></div>`;
      });
      this.el.board.innerHTML = rows.join('');
    }
  }

  update(race, dt = 1 / 60) {
    this.setRace(race);
    this.drawTach(race.player.veh);
    this.drawMinimap(race.cars, race.player);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.el.toast.classList.remove('on');
    }
  }

  lights(step) {
    // step 0..5 = reds, 6 = green, -1 = off
    const lamps = [...this.el.lights.querySelectorAll('.lamp')];
    this.el.lights.classList.toggle('on', step >= 0);
    lamps.forEach((l, i) => {
      l.className = 'lamp' + (step === 6 ? ' green' : i < step ? ' red' : '');
    });
  }

  toast(msg, secs = 2.2) {
    this.el.toast.textContent = msg;
    this.el.toast.classList.add('on');
    this.toastTimer = secs;
  }

  showHUD(on) { this.el.hud.classList.toggle('on', on); }

  progress(frac, label) {
    this.el.barfill.style.width = `${Math.round(frac * 100)}%`;
    if (label) this.el.load.textContent = label;
  }

  ready(on) {
    this.el.go.disabled = !on;
    this.el.go.textContent = on ? 'Drive' : 'Loading…';
  }
}
