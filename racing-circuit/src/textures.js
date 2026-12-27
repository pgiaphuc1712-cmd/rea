// Procedural texture library — everything is drawn into canvases at runtime.
import * as THREE from 'three';

/* ------------------------------------------------------------------ noise */
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iy, seed) {
  let h = ix * 374761393 + iy * 668265263 + seed * 1442695040;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t) => t * t * (3 - 2 * t);

export function valueNoise(x, y, seed = 1) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = smooth(x - ix), fy = smooth(y - iy);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

export function fbm(x, y, seed = 1, oct = 5, lac = 2.03, gain = 0.5) {
  let s = 0, a = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    s += a * valueNoise(x * f, y * f, seed + i * 71);
    norm += a; a *= gain; f *= lac;
  }
  return s / norm;
}

/* --------------------------------------------------------------- canvases */
export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function tex(c, { repeat = [1, 1], srgb = true, aniso = 8, wrap = THREE.RepeatWrapping } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = wrap;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

/** Sobel height -> tangent-space normal map. */
export function normalFromHeight(srcCanvas, strength = 2.2) {
  const w = srcCanvas.width, h = srcCanvas.height;
  const sctx = srcCanvas.getContext('2d');
  const s = sctx.getImageData(0, 0, w, h).data;
  const out = canvas(w, h);
  const ctx = out.getContext('2d');
  const img = ctx.createImageData(w, h);
  const at = (x, y) => s[((y & (h - 1)) * w + (x & (w - 1))) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      let nx = -dx, ny = -dy, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      const i = (y * w + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

/* ---------------------------------------------------------------- asphalt */
export function asphalt(seed = 7, size = 1024) {
  const rnd = mulberry32(seed);
  const c = canvas(size, size), x = c.getContext('2d');
  const hgt = canvas(size, size), hx = hgt.getContext('2d');

  // base coat with large-scale blotching
  const img = x.createImageData(size, size);
  const himg = hx.createImageData(size, size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = i / size, v = j / size;
      const blotch = fbm(u * 5, v * 5, seed, 4);
      const grain = fbm(u * 90, v * 90, seed + 5, 3);
      const micro = rnd();
      // asphalt is dark blue-grey, with aggregate specks and worn patches
      let base = 56 + blotch * 28 + grain * 19;
      if (micro > 0.93) base += 44 * (micro - 0.93) * 12;   // bright stone chips
      if (micro < 0.05) base -= 14;
      const r = base * 1.0, g = base * 1.01, b = base * 1.06;
      const k = (j * size + i) * 4;
      img.data[k] = r; img.data[k + 1] = g; img.data[k + 2] = b; img.data[k + 3] = 255;
      const hn = 120 + grain * 80 + (micro > 0.9 ? 60 : 0);
      himg.data[k] = himg.data[k + 1] = himg.data[k + 2] = hn; himg.data[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  hx.putImageData(himg, 0, 0);

  // laid seams (every quarter of the tile), slightly darker + a fine light edge
  const seams = 4;
  for (let i = 0; i < seams; i++) {
    const px = (i / seams) * size + 2;
    x.strokeStyle = 'rgba(16,18,20,0.55)'; x.lineWidth = 2.4;
    x.beginPath(); x.moveTo(px, 0); x.lineTo(px + rnd() * 3 - 1.5, size); x.stroke();
    x.strokeStyle = 'rgba(150,155,160,0.07)'; x.lineWidth = 1.1;
    x.beginPath(); x.moveTo(px + 2, 0); x.lineTo(px + 2, size); x.stroke();
    hx.strokeStyle = 'rgba(40,40,40,0.9)'; hx.lineWidth = 3;
    hx.beginPath(); hx.moveTo(px, 0); hx.lineTo(px, size); hx.stroke();
  }
  // repair patches
  for (let i = 0; i < 5; i++) {
    const w = 60 + rnd() * 220, h = 50 + rnd() * 190;
    const px = rnd() * (size - w), py = rnd() * (size - h);
    x.fillStyle = `rgba(${24 + rnd() * 18 | 0},${25 + rnd() * 18 | 0},${27 + rnd() * 18 | 0},0.55)`;
    x.fillRect(px, py, w, h);
    hx.fillStyle = 'rgba(150,150,150,0.5)'; hx.fillRect(px, py, w, h);
    x.strokeStyle = 'rgba(12,13,15,0.5)'; x.lineWidth = 2; x.strokeRect(px, py, w, h);
  }
  // oil / fluid stains
  for (let i = 0; i < 26; i++) {
    const px = rnd() * size, py = rnd() * size, r = 8 + rnd() * 46;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(10,10,12,0.30)');
    g.addColorStop(1, 'rgba(10,10,12,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  // speckle pass — small bright aggregate on the surface
  for (let i = 0; i < 26000; i++) {
    const px = rnd() * size, py = rnd() * size, s = 0.5 + rnd() * 1.6;
    const v = 60 + rnd() * 90;
    x.fillStyle = `rgba(${v},${v + 2},${v + 6},${0.16 + rnd() * 0.35})`;
    x.beginPath(); x.arc(px, py, s * 0.6, 0, 7); x.fill();
  }

  const rough = canvas(size, size);
  const rx = rough.getContext('2d');
  const rimg = rx.createImageData(size, size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = i / size, v = j / size;
      const n = fbm(u * 60, v * 60, seed + 11, 3);
      const r = 168 + n * 62;   // rough asphalt everywhere
      const k = (j * size + i) * 4;
      rimg.data[k] = r; rimg.data[k + 1] = r; rimg.data[k + 2] = r; rimg.data[k + 3] = 255;
    }
  }
  rx.putImageData(rimg, 0, 0);

  return {
    map: tex(c, { repeat: [1, 1] }),
    normal: tex(normalFromHeight(hgt, 1.5), { srgb: false }),
    rough: tex(rough, { srgb: false }),
  };
}

/* -------------------------------------------------------------------- kerb */
export function kerb() {
  const w = 256, h = 64;
  const c = canvas(w, h), x = c.getContext('2d');
  const rnd = mulberry32(31);
  x.fillStyle = '#e8e8e8'; x.fillRect(0, 0, w, h);
  const seg = w / 4;
  for (let i = 0; i < 4; i++) {
    x.fillStyle = i % 2 ? '#e9e9e9' : '#d0221c';
    x.fillRect(i * seg, 0, seg, h);
  }
  // grime, tyre rubber and chips
  for (let i = 0; i < 2600; i++) {
    const px = rnd() * w, py = rnd() * h;
    x.fillStyle = `rgba(20,20,22,${0.02 + rnd() * 0.12})`;
    x.fillRect(px, py, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  const grad = x.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255,255,255,0.10)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.28)');
  x.fillStyle = grad; x.fillRect(0, 0, w, h);
  return tex(c, { repeat: [1, 1] });
}

/* ------------------------------------------------------------------- grass */
export function grass(seed = 12) {
  const size = 512;
  const c = canvas(size, size), x = c.getContext('2d');
  const img = x.createImageData(size, size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = i / size, v = j / size;
      const n = fbm(u * 12, v * 12, seed, 5);
      const m = fbm(u * 60, v * 60, seed + 4, 3);
      const r = 46 + n * 40 + m * 20;
      const g = 68 + n * 62 + m * 26;
      const b = 34 + n * 26 + m * 12;
      const k = (j * size + i) * 4;
      img.data[k] = r; img.data[k + 1] = g; img.data[k + 2] = b; img.data[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  const rnd = mulberry32(seed + 9);
  for (let i = 0; i < 9000; i++) {
    const px = rnd() * size, py = rnd() * size;
    x.strokeStyle = `rgba(${60 + rnd() * 40 | 0},${100 + rnd() * 60 | 0},${40 + rnd() * 30 | 0},${0.25 + rnd() * 0.4})`;
    x.lineWidth = 1;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rnd() - 0.5) * 3, py - 2 - rnd() * 4); x.stroke();
  }
  return tex(c, { repeat: [1, 1] });
}

/* ------------------------------------------------------------------ gravel */
export function gravel(seed = 21) {
  const size = 512;
  const c = canvas(size, size), x = c.getContext('2d');
  x.fillStyle = '#8d8579'; x.fillRect(0, 0, size, size);
  const rnd = mulberry32(seed);
  for (let i = 0; i < 24000; i++) {
    const px = rnd() * size, py = rnd() * size, r = 1 + rnd() * 3.4;
    const v = 90 + rnd() * 90;
    x.fillStyle = `rgba(${v},${v * 0.95 | 0},${v * 0.86 | 0},${0.5 + rnd() * 0.5})`;
    x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  for (let i = 0; i < 3000; i++) {
    const px = rnd() * size, py = rnd() * size, r = 2 + rnd() * 4;
    x.fillStyle = `rgba(40,36,30,${0.08 + rnd() * 0.2})`;
    x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  return tex(c, { repeat: [1, 1] });
}

/* ---------------------------------------------------------------- concrete */
export function concrete(seed = 33) {
  const size = 512;
  const c = canvas(size, size), x = c.getContext('2d');
  const img = x.createImageData(size, size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = i / size, v = j / size;
      const n = fbm(u * 8, v * 8, seed, 4);
      const m = fbm(u * 70, v * 70, seed + 3, 2);
      const v0 = 140 + n * 42 + m * 16;
      const k = (j * size + i) * 4;
      img.data[k] = v0; img.data[k + 1] = v0 * 0.99; img.data[k + 2] = v0 * 0.96; img.data[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  const rnd = mulberry32(seed + 5);
  for (let i = 0; i < 1400; i++) {
    const px = rnd() * size, py = rnd() * size;
    x.fillStyle = `rgba(60,58,54,${0.03 + rnd() * 0.10})`;
    x.fillRect(px, py, 1 + rnd() * 6, 1 + rnd() * 6);
  }
  return tex(c, { repeat: [1, 1] });
}

/* ------------------------------------------------------------------- metal */
export function metal(seed = 44) {
  const size = 256;
  const c = canvas(size, size), x = c.getContext('2d');
  x.fillStyle = '#9aa1a8'; x.fillRect(0, 0, size, size);
  const rnd = mulberry32(seed);
  for (let i = 0; i < 5000; i++) {
    const y = rnd() * size;
    x.strokeStyle = `rgba(${200 + rnd() * 40 | 0},${205 + rnd() * 40 | 0},${212 + rnd() * 40 | 0},${0.04 + rnd() * 0.11})`;
    x.lineWidth = 0.6 + rnd();
    x.beginPath(); x.moveTo(0, y); x.lineTo(size, y + (rnd() - 0.5) * 2); x.stroke();
  }
  for (let i = 0; i < 400; i++) {
    const px = rnd() * size, py = rnd() * size;
    x.fillStyle = `rgba(70,74,80,${0.05 + rnd() * 0.22})`;
    x.beginPath(); x.arc(px, py, 0.6 + rnd() * 2.4, 0, 7); x.fill();
  }
  return tex(c, { repeat: [1, 1] });
}

/* ------------------------------------------------------------------- crowd */
export function crowd(seed = 55) {
  // a tile of spectators: rows of coloured blobs, used on stand seating
  const w = 512, h = 256;
  const c = canvas(w, h), x = c.getContext('2d');
  x.fillStyle = '#2b3038'; x.fillRect(0, 0, w, h);
  const rnd = mulberry32(seed);
  const palette = ['#e8e2d8', '#d94f3d', '#2f6fd0', '#e9b23a', '#6fbf73', '#c9c9cf', '#1b2029', '#ff7a45', '#8f6ad4'];
  const rows = 16, cols = 40;
  for (let r = 0; r < rows; r++) {
    for (let cI = 0; cI < cols; cI++) {
      if (rnd() < 0.08) continue;
      const px = (cI + 0.5) * (w / cols) + (rnd() - 0.5) * 3;
      const py = (r + 0.55) * (h / rows) + (rnd() - 0.5) * 2;
      const col = palette[(rnd() * palette.length) | 0];
      x.fillStyle = col;
      x.beginPath(); x.ellipse(px, py - 3, 2.6, 3.4, 0, 0, 7); x.fill();     // torso
      x.fillStyle = '#2a2118';
      x.beginPath(); x.arc(px, py - 7.6, 1.9, 0, 7); x.fill();               // head
    }
  }
  return tex(c, { repeat: [1, 1] });
}

/* ----------------------------------------------------------------- foliage */
export function foliage(seed = 66) {
  const size = 256;
  const c = canvas(size, size), x = c.getContext('2d');
  x.clearRect(0, 0, size, size);
  const rnd = mulberry32(seed);
  const leaf = (px, py, r, shade) => {
    x.fillStyle = `rgba(${shade[0]},${shade[1]},${shade[2]},0.95)`;
    x.beginPath(); x.ellipse(px, py, r, r * 0.78, rnd() * 3.14, 0, 7); x.fill();
  };
  for (let i = 0; i < 260; i++) {
    const a = rnd() * Math.PI * 2, d = Math.pow(rnd(), 0.6) * size * 0.42;
    const px = size / 2 + Math.cos(a) * d, py = size / 2 + Math.sin(a) * d;
    const t = 1 - d / (size * 0.46);
    leaf(px, py, 4 + rnd() * 9, [40 + 60 * t, 70 + 70 * t, 30 + 30 * t]);
  }
  const t = tex(c, { repeat: [1, 1] });
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------------- fence */
export function fence(seed = 77) {
  const size = 256;
  const c = canvas(size, size), x = c.getContext('2d');
  x.clearRect(0, 0, size, size);
  x.strokeStyle = 'rgba(180,188,196,0.85)';
  x.lineWidth = 1.4;
  const step = 16;
  for (let i = -size; i < size * 2; i += step) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i + size, size); x.stroke();
    x.beginPath(); x.moveTo(i, size); x.lineTo(i + size, 0); x.stroke();
  }
  return tex(c, { repeat: [1, 1] });
}

/* -------------------------------------------------------------------- signs */
export function sign(text, { bg = '#0e1116', fg = '#f2f5f9', accent = '#ff5a1f', w = 512, h = 128, font = 'bold 54px system-ui, Helvetica, Arial' } = {}) {
  const c = canvas(w, h), x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  x.fillStyle = accent; x.fillRect(0, h - 10, w, 10);
  x.fillStyle = fg; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, w / 2, h / 2 - 4);
  return tex(c, { repeat: [1, 1] });
}

/* --------------------------------------------------------------- save/load */
export function checkered(size = 256) {
  const c = canvas(size, size), x = c.getContext('2d');
  const n = 16, s = size / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    x.fillStyle = (i + j) % 2 ? '#f2f4f7' : '#15181c';
    x.fillRect(i * s, j * s, s, s);
  }
  return tex(c, { repeat: [1, 1] });
}

export function radialShadow(size = 256) {
  const c = canvas(size, size), x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.30)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  return tex(c, { repeat: [1, 1], srgb: true });
}
