
import { advance, driftAngle, Lap, spawn, STEP, surfaceAt, TRACK, verifyLap, type LapResult } from './physics.ts';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
const $ = (id: string): HTMLElement => document.getElementById(id)!;
const els = {
  points: $('hud-points'), angle: $('hud-angle'), combo: $('hud-combo'), surface: $('hud-surface'),
  speed: $('hud-speed'), gear: $('hud-gear'), rpm: $('rpmfill'), nitrobar: $('nitrobar'), nitrofill: $('nitrofill'),
  wrongway: $('hud-wrongway'), tyre: $('hud-tyre'), lap: $('hud-lap'), time: $('hud-time'), best: $('hud-best'),
  finish: $('finish'), finPoints: $('fin-points'), finDist: $('fin-dist'), finTime: $('fin-time'), finVerify: $('fin-verify'),
};
const fmtTime = (ms: number): string => {
  const m = Math.floor(ms / 60000), s = Math.floor(ms % 60000 / 1000), t = Math.floor(ms % 1000 / 100);
  return m + ':' + String(s).padStart(2, '0') + '.' + t;
};

let car = spawn(0, 'kairo');
let lap = new Lap(0);
let wet = false;
let substep = false;
let finished = false;
let best: { carId: string; result: LapResult } | null = null;
try { const raw = localStorage.getItem('gridline-drift-best'); if (raw) best = JSON.parse(raw) as { carId: string; result: LapResult }; } catch {}

const keys = new Set<string>();
const touch: Record<string, boolean> = { left: false, right: false, gas: false, brake: false, handbrake: false, nitro: false };
const held = (name: string): boolean => keys.has(name) || touch[name]!;

function readInput() {
  const left = held('arrowleft') || held('a') || touch.left;
  const right = held('arrowright') || held('d') || touch.right;
  return {
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    throttle: held('arrowup') || held('w') || touch.gas ? 1 : 0,
    brake: held('arrowdown') || held('s') || touch.brake ? 1 : 0,
    handbrake: held(' ') || touch.handbrake,
    nitro: held('shift') || touch.nitro,
  };
}

const skidSegs: number[][] = [];
interface SmokePuff { x: number; z: number; life: number; vx: number; vz: number; }
const smoke: SmokePuff[] = [];
let lastRear: [number, number] | null = null;
const bounds = TRACK.samples.reduce((b, s) => ({
  minX: Math.min(b.minX, s.x), maxX: Math.max(b.maxX, s.x),
  minZ: Math.min(b.minZ, s.z), maxZ: Math.max(b.maxZ, s.z),
}), { minX: 1e9, maxX: -1e9, minZ: 1e9, maxZ: -1e9 });

function reset(carId?: string): void {
  car = spawn(0, carId || car.carId);
  lap = new Lap(0);
  finished = false;
  skidSegs.length = 0;
  smoke.length = 0;
  lastRear = null;
  els.finish.classList.remove('show');
  updateCarButtons();
  updateBest();
}

function updateCarButtons() {
  $('car-kairo').setAttribute('aria-pressed', String(car.carId === 'kairo'));
  $('car-vetra').setAttribute('aria-pressed', String(car.carId === 'vetra'));
}

function updateBest() {
  els.best.innerHTML = best && best.carId === car.carId
    ? 'Best <b>' + best.result.points.toLocaleString() + ' pts</b> · ' + fmtTime(best.result.ms)
    : '';
}

function finishLap() {
  finished = true;
  const result = lap.result;
  const rec = lap.recording;
  const verified = verifyLap(rec, { substep, wet, carId: car.carId });
  const match = verified && verified.points === result.points && verified.ms === result.ms;
  els.finPoints.textContent = result.points.toLocaleString();
  els.finDist.textContent = result.distance + ' m';
  els.finTime.textContent = fmtTime(result.ms);
  els.finVerify.textContent = match && verified
    ? 'Replay verified — re-simulation reproduced ' + verified.points.toLocaleString() + ' pts exactly.'
    : 'Replay could not be verified (recording ended early).';
  els.finish.classList.add('show');
  if (!best || result.points > best.result.points) {
    best = { carId: car.carId, result };
    try { localStorage.setItem('gridline-drift-best', JSON.stringify(best)); } catch {}
    updateBest();
  }
  $('btn-again').focus();
}

function stepOnce() {
  const input = readInput();
  lap.record(input);
  const hit = advance(car, input, STEP, { substep, wet });
  lap.advance(car, hit);
  if (car.skid > 0.15) {
    const rearX = car.x - Math.sin(car.yaw) * 1.4;
    const rearZ = car.z + Math.cos(car.yaw) * 1.4;
    if (lastRear) skidSegs.push([lastRear[0], lastRear[1], rearX, rearZ]);
    lastRear = [rearX, rearZ];
    if (Math.random() < 0.5) smoke.push({ x: rearX, z: rearZ, life: 1, vx: (Math.random() - 0.5) * 2, vz: (Math.random() - 0.5) * 2 });
  } else {
    lastRear = null;
  }
  if (skidSegs.length > 3000) skidSegs.splice(0, 500);
  if (smoke.length > 220) smoke.splice(0, 60);
}

function drawTrack() {
  const { samples, halfWidth, boundary } = TRACK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  samples.forEach((s, i) => i ? ctx.lineTo(s.x, s.z) : ctx.moveTo(s.x, s.z));
  ctx.closePath();
  ctx.strokeStyle = '#17233c';
  ctx.lineWidth = boundary * 2;
  ctx.stroke();
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    ctx.beginPath();
    ctx.moveTo(a.x, a.z); ctx.lineTo(b.x, b.z);
    ctx.strokeStyle = surfaceAt(a.s) === 'Gravel' ? '#6f5c40' : '#3a465e';
    ctx.lineWidth = halfWidth * 2;
    ctx.stroke();
  }
  ctx.beginPath();
  for (let i = 0; i < samples.length; i += 6) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    ctx.moveTo(a.x, a.z); ctx.lineTo(b.x, b.z);
  }
  ctx.strokeStyle = 'rgba(232,238,252,0.28)';
  ctx.lineWidth = 0.35;
  ctx.stroke();
  const s0 = samples[0];
  ctx.fillStyle = '#e8eefc';
  for (let k = -halfWidth; k < halfWidth; k += 1) {
    if (Math.round(k) % 2) continue;
    ctx.fillRect(s0.x + s0.rx * k - 0.6, s0.z + s0.rz * k - 0.6, 1.2, 1.2);
  }
}

function drawCar() {
  const isKairo = car.carId === 'kairo';
  ctx.save();
  ctx.translate(car.x, car.z);
  ctx.rotate(car.yaw);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-1.15, -2.0, 2.3, 4.5);
  ctx.fillStyle = isKairo ? '#2c6bef' : '#d98a1f';
  ctx.beginPath();
  ctx.roundRect(-0.95, -2.2, 1.9, 4.4, 0.45);
  ctx.fill();
  ctx.fillStyle = isKairo ? '#5b8cff' : '#e8b64c';
  ctx.beginPath();
  ctx.roundRect(-0.8, -0.9, 1.6, 1.7, 0.35);
  ctx.fill();
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(-0.85, -2.25, 1.7, 0.45);
  ctx.fillStyle = '#101828';
  const wheel = (x: number, y: number, ang: number): void => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillRect(-0.18, -0.42, 0.36, 0.84);
    ctx.restore();
  };
  wheel(-0.95, -1.45, car.wheelAngle);
  wheel(0.95, -1.45, car.wheelAngle);
  wheel(-0.95, 1.45, 0);
  wheel(0.95, 1.45, 0);
  if (car.nitroTicks > 0) {
    ctx.fillStyle = 'rgba(91,140,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(-0.4, 2.2); ctx.lineTo(0, 3.6 + Math.random() * 0.7); ctx.lineTo(0.4, 2.2);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawMinimap(w: number, h: number): void {
  const bw = 148, bh = 128, x0 = 14, y0 = h - bh - 14;
  const sx = bw / (bounds.maxX - bounds.minX + 40);
  const sz = bh / (bounds.maxZ - bounds.minZ + 40);
  const sc = Math.min(sx, sz);
  const ox = x0 + (bw - (bounds.maxX - bounds.minX) * sc) / 2 - bounds.minX * sc;
  const oy = y0 + (bh - (bounds.maxZ - bounds.minZ) * sc) / 2 - bounds.minZ * sc;
  ctx.fillStyle = 'rgba(13,21,38,0.78)';
  ctx.beginPath(); ctx.roundRect(x0 - 6, y0 - 6, bw + 12, bh + 12, 10); ctx.fill();
  ctx.beginPath();
  TRACK.samples.forEach((s, i) => i ? ctx.lineTo(s.x * sc + ox, s.z * sc + oy) : ctx.moveTo(s.x * sc + ox, s.z * sc + oy));
  ctx.closePath();
  ctx.strokeStyle = '#5b8cff'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#e8b64c';
  ctx.beginPath(); ctx.arc(car.x * sc + ox, car.z * sc + oy, 4, 0, Math.PI * 2); ctx.fill();
}

function render() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0d1728';
  ctx.fillRect(0, 0, w, h);
  const speed = Math.hypot(car.forward, car.sideways);
  const zoom = 17 / (1 + speed * 0.014);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-car.yaw);
  ctx.scale(zoom, zoom);
  ctx.translate(-car.x, -car.z);
  drawTrack();
  ctx.strokeStyle = 'rgba(10,14,24,0.55)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (const [x1, z1, x2, z2] of skidSegs) { ctx.moveTo(x1, z1); ctx.lineTo(x2, z2); }
  ctx.stroke();
  for (const p of smoke) {
    ctx.fillStyle = 'rgba(200,212,235,' + (p.life * 0.35).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.z, 0.7 + (1 - p.life) * 1.6, 0, Math.PI * 2); ctx.fill();
  }
  drawCar();
  ctx.restore();
  drawMinimap(w, h);
}

function updateHud() {
  const angle = driftAngle(car);
  const speedKmh = Math.round(Math.abs(car.forward) * 3.6);
  els.points.textContent = Math.round(lap.points).toLocaleString();
  els.angle.textContent = angle + '°';
  els.combo.textContent = '×' + lap.combo.toFixed(1);
  els.surface.textContent = surfaceAt(car.s) + (wet ? ' · wet' : '') + (car.nitroTicks > 0 ? ' · NITRO' : '');
  els.speed.textContent = String(speedKmh);
  els.gear.textContent = car.gear === 0 ? 'R' : String(car.gear);
  els.rpm.style.width = Math.round(Math.min(100, car.rpm / 8440 * 100)) + '%';
  const nitroReady = car.cooldownTicks === 0;
  els.nitrobar.className = 'nitrobar' + (nitroReady ? ' ready' : '');
  els.nitrofill.style.width = nitroReady ? '100%' : Math.round(100 * (1 - car.cooldownTicks * STEP / 5)) + '%';
  els.wrongway.style.display = car.wrongWayTicks > 20 ? 'block' : 'none';
  els.tyre.textContent = car.tyre.map((t) => Math.round(t) + '°C').join(' · ');
  els.lap.textContent = Math.min(100, Math.max(0, lap.progress / TRACK.length * 100)).toFixed(1) + '%';
  els.time.textContent = fmtTime(lap.ticks * STEP * 1000);
}

let lastTs = 0;
let acc = 0;
function frame(ts: number): void {
  requestAnimationFrame(frame);
  if (!lastTs) lastTs = ts;
  let dt = (ts - lastTs) / 1000;
  lastTs = ts;
  if (dt > 0.25) dt = 0.25;
  if (!finished) {
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard++ < 40) {
      stepOnce();
      acc -= STEP;
      if (lap.finished) { finishLap(); break; }
    }
    if (guard >= 40) acc = 0;
  }
  for (let i = smoke.length - 1; i >= 0; i--) {
    const p = smoke[i];
    p.life -= dt * 0.9; p.x += p.vx * dt; p.z += p.vz * dt;
    if (p.life <= 0) smoke.splice(i, 1);
  }
  render();
  updateHud();
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === 'r') reset();
  if (k === 'enter' && finished) reset();
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

$('car-kairo').addEventListener('click', () => reset('kairo'));
$('car-vetra').addEventListener('click', () => reset('vetra'));
$('btn-reset').addEventListener('click', () => reset());
$('btn-again').addEventListener('click', () => reset());
$('btn-wet').addEventListener('click', (e) => {
  wet = !wet;
  (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(wet));
});
$('btn-substep').addEventListener('click', (e) => {
  substep = !substep;
  (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(substep));
});
document.querySelectorAll<HTMLElement>('[data-touch]').forEach((btn) => {
  const name = btn.dataset.touch!;
  const on = (e: PointerEvent): void => { e.preventDefault(); touch[name] = true; };
  const off = (e: PointerEvent): void => { e.preventDefault(); touch[name] = false; };
  btn.addEventListener('pointerdown', on);
  btn.addEventListener('pointerup', off);
  btn.addEventListener('pointerleave', off);
  btn.addEventListener('pointercancel', off);
});

updateBest();
requestAnimationFrame(frame);
