// Circuit: centerline math, road surface, kerbs, run-off, barriers, pit lane and trackside furniture.
import * as THREE from 'three';
import DATA from './track.json';
import * as T from './textures.js';

export const HALF_WIDTH = 6.6;          // asphalt half width (13.2 m)
export const KERB_W = 1.25;
const CROWN = 0.045;

/* -------------------------------------------------------------------------- */
/*  Centerline                                                                */
/* -------------------------------------------------------------------------- */
export class Track {
  constructor() {
    const pts = DATA.points;
    this.n = pts.length;
    this.step = DATA.step;
    this.length = DATA.length;
    this.x = new Float32Array(this.n);
    this.z = new Float32Array(this.n);
    this.y = new Float32Array(this.n);
    this.hdg = new Float32Array(this.n);
    this.kap = new Float32Array(this.n);
    this.bank = new Float32Array(this.n);
    this.kerb = new Uint8Array(this.n);
    this.s = new Float32Array(this.n + 1);
    for (let i = 0; i < this.n; i++) {
      const [x, z, y, h, k, b, kb] = pts[i];
      this.x[i] = x; this.z[i] = z; this.y[i] = y;
      this.hdg[i] = h; this.kap[i] = k; this.bank[i] = b; this.kerb[i] = kb;
      this.s[i + 1] = this.s[i] + Math.hypot(
        (pts[(i + 1) % this.n][0] - x), (pts[(i + 1) % this.n][1] - z));
    }
    this.L = this.s[this.n];
    this.corners = DATA.corners;
    this.sectors = DATA.sectors;
    this.buildGrid();
    this.buildRacingLine();
  }

  wrapS(s) { return ((s % this.L) + this.L) % this.L; }
  idxAt(s) {
    s = this.wrapS(s);
    let i = Math.floor(s / this.step);
    return Math.min(this.n - 1, Math.max(0, i));
  }
  // interpolated frame at arc length s
  frameAt(s, out = {}) {
    s = this.wrapS(s);
    const f = s / this.step;
    let i = Math.floor(f) % this.n, j = (i + 1) % this.n, t = f - Math.floor(f);
    const lerp = (a, b) => a + (b - a) * t;
    let h0 = this.hdg[i], h1 = this.hdg[j];
    let dh = h1 - h0;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    out.x = lerp(this.x[i], this.x[j]);
    out.z = lerp(this.z[i], this.z[j]);
    out.y = lerp(this.y[i], this.y[j]);
    out.h = h0 + dh * t;
    out.k = lerp(this.kap[i], this.kap[j]);
    out.bank = lerp(this.bank[i], this.bank[j]);
    out.kerb = this.kerb[i] || this.kerb[j];
    out.i = i;
    return out;
  }
  posAt(s, lateral = 0, lift = 0) {
    const f = this.frameAt(s);
    const nx = -Math.sin(f.h), nz = Math.cos(f.h);   // left normal
    const camber = f.bank * Math.PI / 180;
    const y = f.y + lateral * Math.tan(camber) * -1 + CROWN * (1 - (lateral / HALF_WIDTH) ** 2) + lift;
    return new THREE.Vector3(f.x + nx * lateral, y, f.z + nz * lateral);
  }

  /* spatial hash for nearest() */
  buildGrid() {
    this.cell = 50;
    this.grid = new Map();
    for (let i = 0; i < this.n; i++) {
      const k = `${Math.floor(this.x[i] / this.cell)},${Math.floor(this.z[i] / this.cell)}`;
      if (!this.grid.has(k)) this.grid.set(k, []);
      this.grid.get(k).push(i);
    }
  }
  /** nearest point on the centerline; returns {s, lateral, dist, kappa, i} */
  nearest(x, z) {
    const cx = Math.floor(x / this.cell), cz = Math.floor(z / this.cell);
    let best = -1, bestD = Infinity;
    for (let r = 0; r <= 3 && best < 0; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const arr = this.grid.get(`${cx + dx},${cz + dz}`);
          if (!arr) continue;
          for (const i of arr) {
            const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2;
            if (d < bestD) { bestD = d; best = i; }
          }
        }
      }
    }
    if (best < 0) {
      // far away: coarse scan
      for (let i = 0; i < this.n; i += 4) {
        const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2;
        if (d < bestD) { bestD = d; best = i; }
      }
    }
    // refine on neighbouring segments
    let s = this.s[best], bestLat = 0, bd = Infinity;
    for (let k = -2; k <= 2; k++) {
      const i = (best + k + this.n) % this.n, j = (i + 1) % this.n;
      const ax = this.x[i], az = this.z[i];
      const bx = this.x[j], bz = this.z[j];
      const ex = bx - ax, ez = bz - az;
      const len2 = ex * ex + ez * ez || 1e-6;
      let t = ((x - ax) * ex + (z - az) * ez) / len2;
      t = Math.max(0, Math.min(1, t));
      const px = ax + ex * t, pz = az + ez * t;
      const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < bd) {
        bd = d;
        s = this.s[i] + t * Math.sqrt(len2);
        // lateral: sign from left normal
        const h = this.hdg[i];
        bestLat = (x - px) * -Math.sin(h) + (z - pz) * Math.cos(h);
      }
    }
    return { s, lateral: bestLat, dist: Math.sqrt(bd), i: best, kappa: this.kap[best] };
  }

  /** racing line: lateral offset per sample, inside of corner, smoothed around the loop */
  buildRacingLine() {
    const n = this.n;
    const kap = new Float32Array(n);
    // smooth curvature over ~55 m so the line anticipates corners
    const win = Math.round(28 / this.step);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let k = -win; k <= win; k++) sum += this.kap[(i + k + n) % n];
      kap[i] = sum / (2 * win + 1);
    }
    let off = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const target = THREE.MathUtils.clamp(-kap[i] * 720, -HALF_WIDTH * 0.62, HALF_WIDTH * 0.62);
      off[i] = target;
    }
    // relax (Laplacian) so the line is continuous and cuts apexes smoothly
    for (let it = 0; it < 260; it++) {
      const next = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const a = off[(i - 1 + n) % n], b = off[(i + 1) % n];
        next[i] = off[i] + 0.30 * ((a + b) * 0.5 - off[i]);
      }
      off = next;
    }
    // pull the line out to the edge before the braking zones
    this.line = off;
    this.lineSpeed = this.computeSpeedProfile(off);
  }

  /** quasi-static speed profile along the racing line (m/s) */
  computeSpeedProfile(off) {
    const n = this.n;
    const v = new Float32Array(n);
    const mu = 1.62, g = 9.81;
    for (let i = 0; i < n; i++) {
      const lat = Math.abs(off[i]);
      const k = Math.abs(this.kap[i]);
      // effective radius grows when running wide; kerbs/astroturf reduce grip
      const R = k > 1e-6 ? 1 / k : 1e6;
      const grip = mu * (1 - 0.14 * Math.min(1, lat / HALF_WIDTH));
      v[i] = Math.min(96, Math.sqrt(Math.max(6, grip * g * R)));
    }
    // backwards pass: braking (1.35 g), forwards pass: traction
    for (let pass = 0; pass < 2; pass++) {
      for (let i = n - 1; i >= 0; i--) {
        const j = (i + 1) % n;
        const ds = this.step;
        const vj = v[j];
        const vmax = Math.sqrt(vj * vj + 2 * 1.35 * g * ds);
        if (v[i] > vmax) v[i] = vmax;
      }
      for (let i = 0; i < n; i++) {
        const j = (i - 1 + n) % n;
        const ds = this.step;
        const vmax = Math.sqrt(v[j] * v[j] + 2 * 0.95 * g * ds);
        if (v[i] > vmax) v[i] = vmax;
      }
    }
    return v;
  }
  lineOffsetAt(s) {
    const i = Math.floor(this.wrapS(s) / this.step) % this.n;
    return this.line[i];
  }
  targetSpeedAt(s) {
    const i = Math.floor(this.wrapS(s) / this.step) % this.n;
    return this.lineSpeed[i];
  }
}

/* -------------------------------------------------------------------------- */
/*  Geometry helpers                                                          */
/* -------------------------------------------------------------------------- */
function stripGeometry(track, lateralFn, yFn, i0 = 0, i1 = null, segs = null) {
  const n = track.n;
  if (i1 === null) i1 = n;
  const idx = [];
  const verts = [];
  const uvs = [];
  const cols = [];
  for (let i = i0; i < i1; i++) idx.push(i % n);
  const m = idx.length;
  const lat = new Float32Array(m), yy = new Float32Array(m);
  for (let a = 0; a < m; a++) {
    const i = idx[a];
    lat[a] = lateralFn(i, a);
    yy[a] = yFn(i, a);
  }
  // build two rails: outer edge of the strip and inner edge
  // caller supplies lateralFn returning [l0,l1]
  return { idx, lat, yy };
}

/* cross-section based ribbon: for each sample, a list of lateral offsets and heights */
function ribbon(track, sections, { step = 1, uScale = 1 / 12 } = {}) {
  const n = track.n;
  const idxList = [];
  for (let i = 0; i < n; i += step) idxList.push(i);
  const rings = idxList.length;
  const cols = sections.length;
  const pos = new Float32Array(rings * cols * 3);
  const uv = new Float32Array(rings * cols * 2);
  const index = [];
  let s = 0;
  for (let r = 0; r < rings; r++) {
    const i = idxList[r];
    const x = track.x[i], z = track.z[i], y = track.y[i];
    const h = track.hdg[i];
    const nx = -Math.sin(h), nz = Math.cos(h);
    const camber = track.bank[i] * Math.PI / 180;
    for (let c = 0; c < cols; c++) {
      const sec = sections[c];
      const lat = sec.lat(i);
      const lift = sec.y(i, lat);
      const k = (r * cols + c) * 3;
      pos[k] = x + nx * lat;
      pos[k + 1] = y + lat * Math.tan(camber) * -1 + CROWN * (1 - Math.min(1, (lat / HALF_WIDTH) ** 2)) + lift;
      pos[k + 2] = z + nz * lat;
      uv[(r * cols + c) * 2] = s * uScale;
      uv[(r * cols + c) * 2 + 1] = (lat / (Math.abs(sec.lat(i)) > 1 ? 1 : 1)) * 0.5 + 0.5;
    }
    if (r > 0) {
      for (let c = 0; c < cols - 1; c++) {
        const a = (r - 1) * cols + c, b = (r - 1) * cols + c + 1;
        const d = r * cols + c, e = r * cols + c + 1;
        index.push(a, b, d, b, e, d);
      }
    }
    if (r < rings - 1) s += Math.hypot(track.x[idxList[r + 1]] - x, track.z[idxList[r + 1]] - z);
  }
  // close the loop
  const last = rings - 1;
  for (let c = 0; c < cols - 1; c++) {
    const a = last * cols + c, b = last * cols + c + 1;
    const d = c, e = cols + c;
    index.push(a, b, d, b, e, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/* -------------------------------------------------------------------------- */
/*  World builder                                                             */
/* -------------------------------------------------------------------------- */
export function buildTrackWorld(scene, track, quality = 'high') {
  const group = new THREE.Group();
  const hi = quality !== 'low';
  const tex = {
    asphalt: T.asphalt(7, hi ? 1024 : 512),
    kerb: T.kerb(),
    gravel: T.gravel(),
    concrete: T.concrete(),
    metal: T.metal(),
    crowd: T.crowd(),
    fence: T.fence(),
    check: T.checkered(),
    shadow: T.radialShadow(),
  };

  /* ---- asphalt ---------------------------------------------------------- */
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: tex.asphalt.map, roughnessMap: tex.asphalt.rough, normalMap: tex.asphalt.normal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 1.0, metalness: 0.0, color: 0xc3c7cb,
    envMapIntensity: 0.45,
  });
  tex.asphalt.map.repeat.set(1, 1);

  const asphaltGeo = ribbon(track, [
    { lat: () => -HALF_WIDTH, y: () => 0 },
    { lat: () => -HALF_WIDTH * 0.55, y: () => 0.002 },
    { lat: () => 0, y: () => 0 },
    { lat: () => HALF_WIDTH * 0.55, y: () => 0.002 },
    { lat: () => HALF_WIDTH, y: () => 0 },
  ], { step: hi ? 1 : 2, uScale: 1 / 14 });
  const road = new THREE.Mesh(asphaltGeo, asphaltMat);
  road.receiveShadow = true;
  group.add(road);

  /* ---- white edge lines ------------------------------------------------- */
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xf2f3f5, roughness: 0.62, metalness: 0 });
  for (const side of [-1, 1]) {
    const g = ribbon(track, [
      { lat: () => side * (HALF_WIDTH - 0.34), y: () => 0.012 },
      { lat: () => side * (HALF_WIDTH - 0.10), y: () => 0.012 },
    ], { step: hi ? 1 : 2, uScale: 1 / 4 });
    const m = new THREE.Mesh(g, lineMat);
    m.receiveShadow = true;
    group.add(m);
  }

  /* ---- kerbs (only where the circuit is kerbed) ------------------------- */
  const kerbMat = new THREE.MeshStandardMaterial({ map: tex.kerb, roughness: 0.72, metalness: 0, color: 0xffffff });
  tex.kerb.repeat.set(1, 1);
  {
    // build kerb segments as separate ribbons so the stripes line up
    const runs = [];
    let start = -1;
    for (let i = 0; i < track.n; i++) {
      const on = track.kerb[i] === 1;
      if (on && start < 0) start = i;
      if (!on && start >= 0) { runs.push([start, i]); start = -1; }
    }
    if (start >= 0) runs.push([start, track.n]);
    const km = new THREE.MeshStandardMaterial({ map: tex.kerb, roughness: 0.75, metalness: 0.0 });
    for (const [a, b] of runs) {
      for (const side of [-1, 1]) {
        const secs = side > 0
          ? [{ lat: () => HALF_WIDTH, y: () => 0.005 }, { lat: () => HALF_WIDTH + KERB_W * 0.5, y: () => 0.028 }, { lat: () => HALF_WIDTH + KERB_W, y: () => 0.005 }]
          : [{ lat: () => -HALF_WIDTH - KERB_W, y: () => 0.005 }, { lat: () => -HALF_WIDTH - KERB_W * 0.5, y: () => 0.028 }, { lat: () => -HALF_WIDTH, y: () => 0.005 }];
        const g = buildSegment(track, a, b, secs, hi ? 1 : 2, 1 / 3.2);
        const mesh = new THREE.Mesh(g, km);
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    }
  }

  /* ---- run-off: asphalt apron on fast corners, gravel on slow ones ------ */
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x6d7176, roughness: 0.92, metalness: 0 });
  const gravelMat = new THREE.MeshStandardMaterial({ map: tex.gravel, roughness: 1, metalness: 0, color: 0xbdb6a8 });
  tex.gravel.repeat.set(6, 3);

  for (const side of [-1, 1]) {
    for (let i = 0; i < track.n; i++) {
      const k = Math.abs(track.kap[i]);
      const slow = k > 1 / 95;
      const fast = k > 1 / 700 && k <= 1 / 95;
      if (!slow && !fast) continue;
      const w = fast ? 7.5 : 9.0;
      const secs = [
        { lat: (ii) => side * (HALF_WIDTH + KERB_W * (track.kerb[ii] ? 1 : 0)), y: () => -0.01 },
        { lat: () => side * (HALF_WIDTH + w), y: () => -0.18 },
      ];
      const g = buildSegment(track, i, Math.min(track.n, i + 1), secs, 1, 1 / 10);
      const m = new THREE.Mesh(g, slow ? gravelMat : apronMat);
      m.receiveShadow = true;
      group.add(m);
    }
  }

  /* ---- grass verge: bridges the run-off to the terrain surface --------- */
  {
    const vergeTex = T.grass(8);
    vergeTex.wrapS = vergeTex.wrapT = THREE.RepeatWrapping;
    vergeTex.repeat.set(1, 1);
    const vergeMat = new THREE.MeshStandardMaterial({ map: vergeTex, color: 0x93a878, roughness: 1.0, metalness: 0 });
    for (const side of [-1, 1]) {
      const secs = [
        { lat: () => side * (HALF_WIDTH + 7.4), y: () => -0.14 },
        { lat: () => side * (HALF_WIDTH + 13), y: () => -0.30 },
        { lat: () => side * (HALF_WIDTH + 24), y: () => -0.62 },
        { lat: () => side * (HALF_WIDTH + 34), y: () => -0.98 },
      ];
      const g = ribbon(track, secs, { step: hi ? 2 : 3, uScale: 1 / 13 });
      const m = new THREE.Mesh(g, vergeMat);
      m.receiveShadow = true;
      group.add(m);
    }
  }

  /* ---- barriers --------------------------------------------------------- */
  const barrierMat = new THREE.MeshStandardMaterial({ map: tex.metal, color: 0xb9bfc6, roughness: 0.42, metalness: 0.75, envMapIntensity: 0.9 });
  tex.metal.repeat.set(14, 1);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x8d949b, roughness: 0.55, metalness: 0.7 });
  const BARRIER = HALF_WIDTH + 13.5;
  const railGeo = [];
  for (const side of [-1, 1]) {
    for (const [y0, h] of [[0.42, 0.30], [0.80, 0.30]]) {
      const g = ribbon(track, [
        { lat: () => side * BARRIER, y: () => y0 },
        { lat: () => side * BARRIER, y: () => y0 + h },
      ], { step: 1, uScale: 1 / 30 });
      const m = new THREE.Mesh(g, barrierMat);
      m.castShadow = true; m.receiveShadow = true;
      group.add(m);
    }
    // posts
    const count = Math.floor(track.L / 4);
    const postGeo = new THREE.BoxGeometry(0.12, 1.15, 0.12);
    const inst = new THREE.InstancedMesh(postGeo, postMat, count * 1);
    inst.castShadow = true;
    const mtx = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const s = i * 4;
      const p = track.posAt(s, side * (BARRIER + 0.09), 0.55);
      mtx.makeTranslation(p.x, p.y, p.z);
      inst.setMatrixAt(i, mtx);
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  /* ---- start / finish line, grid boxes ---------------------------------- */
  const startS = 0;
  {
    const secs = [{ lat: () => -HALF_WIDTH, y: () => 0.02 }, { lat: () => HALF_WIDTH, y: () => 0.02 }];
    const g = buildSegment(track, 0, 4, secs, 1, 1);
    const uvA = g.getAttribute('uv');
    for (let i = 0; i < uvA.count; i++) uvA.setXY(i, i % 2, Math.floor(i / 2) % 2);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex.check, roughness: 0.7 }));
    m.receiveShadow = true;
    group.add(m);
  }
  // grid boxes after the line
  const gridMat = new THREE.MeshBasicMaterial({ color: 0xdfe3e8, transparent: true, opacity: 0.8 });
  for (let slot = 0; slot < 4; slot++) {
    const s0 = 18 + slot * 11;
    const side = slot % 2 ? 1 : -1;
    const lat = side * 2.6;
    const a = track.idxAt(s0), b = track.idxAt(s0 + 4.6);
    // side bars
    for (const e of [-1, 1]) {
      const secs = [{ lat: () => lat + e * 1.3 - 0.08, y: () => 0.025 }, { lat: () => lat + e * 1.3 + 0.08, y: () => 0.025 }];
      const m = new THREE.Mesh(buildSegment(track, a, b, secs, 1, 1), gridMat);
      m.receiveShadow = true;
      group.add(m);
    }
    // front + back bars
    for (const off of [0, 4.6]) {
      const secs = [{ lat: () => lat - 1.3, y: () => 0.025 }, { lat: () => lat - 1.14, y: () => 0.025 }, { lat: () => lat + 1.14, y: () => 0.025 }, { lat: () => lat + 1.3, y: () => 0.025 }];
      const m = new THREE.Mesh(buildSegment(track, track.idxAt(s0 + off), track.idxAt(s0 + off + 0.55), secs, 1, 1), gridMat);
      m.receiveShadow = true;
      group.add(m);
    }
  }

  /* ---- start gantry with lights ----------------------------------------- */
  const gantry = new THREE.Group();
  {
    const p = track.posAt(track.length - 6, 0, 0);
    const h = track.hdg[track.idxAt(track.length - 6)];
    gantry.position.set(p.x, p.y, p.z);
    gantry.rotation.y = -h + Math.PI / 2;
    const steel = new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.45, metalness: 0.85 });
    const legGeo = new THREE.BoxGeometry(0.55, 7.4, 0.55);
    for (const sgn of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, steel);
      leg.position.set(sgn * (HALF_WIDTH + 1.6), 3.7, 0);
      leg.castShadow = true;
      gantry.add(leg);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry((HALF_WIDTH + 1.9) * 2, 1.5, 0.9), steel);
    beam.position.y = 7.1; beam.castShadow = true;
    gantry.add(beam);
    const podMat = new THREE.MeshStandardMaterial({ color: 0x14171b, roughness: 0.6, metalness: 0.3 });
    const pod = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 0.5), podMat);
    pod.position.set(0, 6.1, 0.2);
    gantry.add(pod);
    gantry.userData.lamps = [];
    for (let i = 0; i < 5; i++) {
      const lm = new THREE.Mesh(
        new THREE.SphereGeometry(0.19, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0x1a1d20, emissive: 0xff1a08, emissiveIntensity: 0 })
      );
      lm.position.set((i - 2) * 0.62, 6.1, 0.5);
      gantry.add(lm);
      gantry.userData.lamps.push(lm);
    }
  }
  group.add(gantry);

  /* ---- distance boards & marshal posts at the slow corners -------------- */
  const boardMat = new THREE.MeshStandardMaterial({ map: T.sign('100', { bg: '#f0f2f5', fg: '#131619', accent: '#d0221c', font: 'bold 74px system-ui' }), roughness: 0.7 });
  const boardMat2 = new THREE.MeshStandardMaterial({ map: T.sign('200', { bg: '#f0f2f5', fg: '#131619', accent: '#d0221c', font: 'bold 74px system-ui' }), roughness: 0.7 });
  let placed = 0;
  for (let i = 0; i < track.n && placed < 26; i++) {
    if (Math.abs(track.kap[i]) < 1 / 60) continue;
    if (i % 40) continue;
    const side = track.kap[i] > 0 ? -1 : 1;
    const p = track.posAt(track.s[i], side * (BARRIER - 1.0), 0.9);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), placed % 2 ? boardMat : boardMat2);
    b.position.copy(p);
    b.rotation.y = -track.hdg[i] + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
    group.add(b);
    placed++;
  }

  /* ---- tyre walls on the outside of the slow corners -------------------- */
  const tyreGeo = new THREE.TorusGeometry(0.32, 0.14, 8, 14);
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.9, metalness: 0.05 });
  const tyreSlots = [];
  for (let i = 0; i < track.n; i += 3) {
    if (Math.abs(track.kap[i]) < 1 / 70) continue;
    const side = track.kap[i] > 0 ? -1 : 1;
    for (let k = 0; k < 3; k++) tyreSlots.push([track.s[i], side, k]);
  }
  const tyres = new THREE.InstancedMesh(tyreGeo, tyreMat, tyreSlots.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), pv = new THREE.Vector3();
  tyreSlots.forEach(([s, side, k], i) => {
    const p = track.posAt(s, side * (BARRIER - 1.6), 0.16 + k * 0.31);
    q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
    m4.compose(p, q, sc);
    tyres.setMatrixAt(i, m4);
  });
  tyres.castShadow = true;
  tyres.instanceMatrix.needsUpdate = true;
  group.add(tyres);

  /* ---- catch fencing along the main straight ---------------------------- */
  {
    const fenceMat = new THREE.MeshStandardMaterial({
      map: tex.fence, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide,
      roughness: 0.5, metalness: 0.6, color: 0xaab2ba, depthWrite: false,
    });
    tex.fence.repeat.set(18, 2);
    // only the main straight and the two quickest corners are fenced.
    // runs are arc lengths in metres and are converted to sample indices;
    // the main straight is fenced on the outside only so it never screens the pits.
    const runs = [[10, 700, [1]], [3120, 3300, [-1, 1]], [3560, 3720, [-1, 1]]];
    for (const [s0, s1, sides] of runs) {
      const ia = Math.round(s0 / track.step), ib = Math.max(Math.round(s1 / track.step), ia + 1);
      for (const side of sides) {
        const g = buildSegment(track, ia, ib, [
          { lat: () => side * (BARRIER + 0.15), y: () => 1.05 },
          { lat: () => side * (BARRIER + 0.15), y: () => 4.6 },
        ], 1, 1 / 8);
        const m = new THREE.Mesh(g, fenceMat);
        m.renderOrder = 2;
        group.add(m);
      }
    }
  }

  scene.add(group);
  return { group, mats: { asphaltMat, kerbMat, barrierMat }, tex, gantry, BARRIER };
}

/** ribbon restricted to [a,b) — used for kerbs and run-off patches */
function buildSegment(track, a, b, sections, step = 1, uScale = 1 / 8) {
  const cols = sections.length;
  const list = [];
  for (let i = a; i < b; i += step) list.push(i % track.n);
  const rings = list.length;
  const pos = new Float32Array(rings * cols * 3);
  const uv = new Float32Array(rings * cols * 2);
  const index = [];
  let sAcc = 0;
  for (let r = 0; r < rings; r++) {
    const i = list[r];
    const x = track.x[i], z = track.z[i], y = track.y[i], h = track.hdg[i];
    const nx = -Math.sin(h), nz = Math.cos(h);
    const camber = track.bank[i] * Math.PI / 180;
    for (let c = 0; c < cols; c++) {
      const lat = sections[c].lat(i);
      const lift = sections[c].y(i, lat);
      const k = (r * cols + c) * 3;
      pos[k] = x + nx * lat;
      pos[k + 1] = y + lat * Math.tan(camber) * -1 + CROWN * (1 - Math.min(1, (lat / HALF_WIDTH) ** 2)) + lift;
      pos[k + 2] = z + nz * lat;
      uv[(r * cols + c) * 2] = sAcc * uScale;
      uv[(r * cols + c) * 2 + 1] = c / (cols - 1);
    }
    if (r > 0) {
      for (let c = 0; c < cols - 1; c++) {
        const A = (r - 1) * cols + c, B = (r - 1) * cols + c + 1;
        const C = r * cols + c, D = r * cols + c + 1;
        index.push(A, B, C, B, D, C);
      }
    }
    sAcc += track.step;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
