import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'textures');
mkdirSync(OUT, { recursive: true });

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
function writePng(name, w, px) {
  const stride = w * 4 + 1;
  const raw = Buffer.alloc(stride * w);
  for (let y = 0; y < w; y++) {
    raw[y * stride] = 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const o = y * stride + 1 + x * 4;
      raw[o] = px[i];
      raw[o + 1] = px[i + 1];
      raw[o + 2] = px[i + 2];
      raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(w, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  writeFileSync(join(OUT, name), png);
  console.log(name, png.length);
}

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);

function canvas(size, fn) {
  const px = new Uint8Array(size * size * 4);
  const set = (x, y, r, g, b) => {
    x = ((x % size) + size) % size;
    y = ((y % size) + size) % size;
    const i = (y * size + x) * 4;
    px[i] = clamp255(r);
    px[i + 1] = clamp255(g);
    px[i + 2] = clamp255(b);
    px[i + 3] = 255;
  };
  const get = (x, y) => {
    x = ((x % size) + size) % size;
    y = ((y % size) + size) % size;
    const i = (y * size + x) * 4;
    return [px[i], px[i + 1], px[i + 2]];
  };
  fn(set, get);
  return px;
}

function tileNoise(size, cells, rng) {
  const g = new Float32Array(cells * cells);
  for (let i = 0; i < g.length; i++) g[i] = rng();
  const sm = (t) => t * t * (3 - 2 * t);
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const gy = (y / size) * cells;
    const y0 = Math.floor(gy);
    const fy = sm(gy - y0);
    for (let x = 0; x < size; x++) {
      const gx = (x / size) * cells;
      const x0 = Math.floor(gx);
      const fx = sm(gx - x0);
      const a = g[((y0 % cells) * cells + (x0 % cells))];
      const b = g[((y0 % cells) * cells + ((x0 + 1) % cells))];
      const c = g[(((y0 + 1) % cells) * cells + (x0 % cells))];
      const d = g[(((y0 + 1) % cells) * cells + ((x0 + 1) % cells))];
      out[y * size + x] = a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    }
  }
  return out;
}
function fbm(size, octaves, rng) {
  const out = new Float32Array(size * size);
  let amp = 1;
  let tot = 0;
  let cells = 4;
  for (let o = 0; o < octaves; o++) {
    const n = tileNoise(size, cells, rng);
    for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
    tot += amp;
    amp *= 0.55;
    cells *= 2;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
const shade = (base, mul, add = 0) => [base[0] * mul + add, base[1] * mul + add, base[2] * mul + add];

function quantize(px, step = 5) {
  for (let i = 0; i < px.length; i += 4) {
    px[i] = Math.round(px[i] / step) * step;
    px[i + 1] = Math.round(px[i + 1] / step) * step;
    px[i + 2] = Math.round(px[i + 2] / step) * step;
  }
}

function speckle(size, px, rng, count, colors, rMin, rMax) {
  for (let n = 0; n < count; n++) {
    const cx = (rng() * size) | 0;
    const cy = (rng() * size) | 0;
    const r = rMin + rng() * (rMax - rMin);
    const c = colors[(rng() * colors.length) | 0];
    const r2 = r | 0;
    for (let dy = -r2; dy <= r2; dy++) {
      for (let dx = -r2; dx <= r2; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        const x = ((cx + dx) % size + size) % size;
        const y = ((cy + dy) % size + size) % size;
        const i = (y * size + x) * 4;
        const lift = dy < 0 ? 1.08 : 0.9;
        px[i] = clamp255(c[0] * lift);
        px[i + 1] = clamp255(c[1] * lift);
        px[i + 2] = clamp255(c[2] * lift);
      }
    }
  }
}

const S = 512;
const S2 = 256;

{
  const rng = mulberry(101);
  const n = fbm(S, 5, rng);
  const px = canvas(S, (set) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const v = 205 + (n[y * S + x] - 0.5) * 78 + (rng() - 0.5) * 22;
      set(x, y, v, v, v);
    }
  });
  quantize(px);
  writePng('detail.png', S, px);
}

function asphalt(size, markings, seed) {
  const rng = mulberry(seed);
  const n = fbm(size, 5, rng);
  const px = canvas(size, (set) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const t = x / size;
      let track = 0;
      const d1 = Math.exp(-(((t - 0.30) ** 2) / 0.004));
      const d2 = Math.exp(-(((t - 0.70) ** 2) / 0.004));
      track = (d1 + d2) * 10;
      let v = 64 + (n[y * size + x] - 0.5) * 34 - track + (rng() - 0.5) * 13;
      if (markings) {
        const worn = rng() > 0.16;
        if (worn && (t > 0.035 && t < 0.055 || t > 0.945 && t < 0.965)) v = 196 + (rng() - 0.5) * 26;
        if (worn && Math.abs(t - 0.5) < 0.011 && (y % size) / size < 0.27) v = 214 + (rng() - 0.5) * 24;
      }
      set(x, y, v * 0.96, v, v * 1.07);
    }
  });
  speckle(size, px, rng, size * 2, [[104, 110, 118], [88, 94, 102], [124, 128, 134]], 0.6, 1.7);
  speckle(size, px, rng, size, [[36, 38, 44]], 1, 3);
  quantize(px);
  return px;
}
writePng('asphalt_mark.png', S, asphalt(S, true, 202));
writePng('asphalt_plain.png', S, asphalt(S, false, 203));

{
  const rng = mulberry(303);
  const n = fbm(S, 4, rng);
  const px = canvas(S, (set) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const v = 0.78 + (n[y * S + x] - 0.5) * 0.3;
      set(x, y, 138 * v, 122 * v, 95 * v);
    }
  });
  const tones = [[168, 152, 120], [146, 130, 102], [118, 106, 84], [186, 170, 138], [98, 90, 74], [156, 138, 110]];
  speckle(S, px, rng, 5200, tones, 1.2, 4.2);
  quantize(px);
  writePng('gravel.png', S, px);
}

{
  const rng = mulberry(404);
  const n = fbm(S2, 5, rng);
  const px = canvas(S2, (set) => {
    for (let y = 0; y < S2; y++) for (let x = 0; x < S2; x++) {
      const v = 0.8 + (n[y * S2 + x] - 0.5) * 0.42 + (rng() - 0.5) * 0.11;
      set(x, y, 128 * v, 104 * v, 74 * v);
    }
  });
  speckle(S2, px, rng, 260, [[142, 120, 88], [112, 94, 66], [154, 132, 98]], 0.8, 2.0);
  quantize(px);
  writePng('dirt.png', S2, px);
}

{
  const rng = mulberry(505);
  const n = fbm(S, 5, rng);
  const px = canvas(S, (set) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const v = 0.94 + (n[y * S + x] - 0.5) * 0.13 + (rng() - 0.5) * 0.045;
      const streak = Math.max(0, Math.sin(x * 0.11) * Math.sin(x * 0.013 + 2)) * 0.028 * (y / S);
      set(x, y, 232 * v, 220 * v - streak * 255, 198 * v - streak * 255);
    }
  });
  quantize(px);
  writePng('plaster.png', S, px);
}

{
  const rng = mulberry(606);
  const px = canvas(S, (set, get) => {
    const mortar = [108, 100, 88];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) set(x, y, ...mortar);
    const rowH = 42;
    for (let row = 0; row * rowH < S + rowH; row++) {
      let x = -((row * 37) % 70);
      while (x < S) {
        const w = 52 + ((row * 53 + ((x / 53) | 0) * 29) % 3) * 22 + (rng() * 18) | 0;
        const tone = 0.72 + rng() * 0.5;
        const base = [156 * tone, 144 * tone, 124 * tone];
        for (let yy = row * rowH + 3; yy < Math.min(row * rowH + rowH - 3, S); yy++) {
          for (let xx = Math.max(0, x + 3); xx < Math.min(x + w - 3, S); xx++) {
            const edge = (yy - (row * rowH) < 6) ? 1.13 : (row * rowH + rowH - yy < 7 ? 0.8 : 1);
            const side = (xx - x < 5) ? 1.07 : (x + w - xx < 6 ? 0.87 : 1);
            const m = edge * side * (0.93 + rng() * 0.13);
            set(xx, yy, base[0] * m, base[1] * m, base[2] * m);
          }
        }
        x += w;
      }
    }
  });
  quantize(px);
  writePng('stone.png', S, px);
}

{
  const rng = mulberry(707);
  const px = canvas(S, (set) => {
    const mortar = [176, 164, 148];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) set(x, y, ...mortar);
    const bh = 24;
    const bw = 78;
    for (let row = 0; row * bh < S; row++) {
      const off = (row % 2) * (bw / 2);
      for (let bx = -bw; bx < S + bw; bx += bw) {
        const tone = 0.78 + rng() * 0.42;
        const warm = rng() * 14;
        const base = [158 * tone + warm, 88 * tone + warm * 0.4, 66 * tone];
        for (let yy = row * bh + 2; yy < row * bh + bh - 2; yy++) {
          for (let xx = bx + off + 2; xx < bx + off + bw - 2; xx++) {
            const m = (0.92 + rng() * 0.15) * (yy - row * bh < 4 ? 1.08 : 1);
            set(xx, yy, base[0] * m, base[1] * m, base[2] * m);
          }
        }
      }
    }
  });
  quantize(px);
  writePng('brick.png', S, px);
}

{
  const rng = mulberry(808);
  const n = fbm(S, 4, rng);
  const px = canvas(S, (set) => {
    const plankH = 64;
    const tones = [];
    for (let i = 0; i < S / plankH; i++) tones.push(0.8 + rng() * 0.38);
    for (let y = 0; y < S; y++) {
      const row = (y / plankH) | 0;
      const fy = (y % plankH) / plankH;
      const gap = fy < 0.045 || fy > 0.955;
      for (let x = 0; x < S; x++) {
        const grain = 0.94 + 0.09 * Math.sin(x * 0.05 + 3 * Math.sin(y * 0.4 + row * 7)) + (n[y * S + x] - 0.5) * 0.16 + (rng() - 0.5) * 0.06;
        let m = tones[row % tones.length] * grain;
        if (gap) m *= 0.45;
        set(x, y, 148 * m, 112 * m, 76 * m);
      }
    }
  });
  quantize(px);
  writePng('planks.png', S, px);
}

{
  const rng = mulberry(909);
  const n = fbm(S2, 3, rng);
  const px = canvas(S2, (set) => {
    for (let y = 0; y < S2; y++) for (let x = 0; x < S2; x++) {
      const rib = 0.74 + 0.26 * Math.sin((x / S2) * Math.PI * 2 * 14);
      const seam = (x % 128) < 2 ? 0.72 : 1;
      const rustZone = Math.max(0, (y / S2 - 0.72)) * Math.max(0, n[y * S2 + x] - 0.32) * 5;
      let r = 210 * rib * seam;
      let g = 216 * rib * seam;
      let b = 222 * rib * seam;
      r += rustZone * 40;
      g -= rustZone * 34;
      b -= rustZone * 44;
      const m = 0.96 + (rng() - 0.5) * 0.05;
      set(x, y, r * m, g * m, b * m);
    }
  });
  quantize(px);
  writePng('corrugated.png', S2, px);
}

function roofTiles(size, base, vary, rowH, tileW, seed, scallop) {
  const rng = mulberry(seed);
  return canvas(size, (set) => {
    for (let y = 0; y < size; y++) {
      const row = (y / rowH) | 0;
      const fy = (y % rowH) / rowH;
      for (let x = 0; x < size; x++) {
        const off = (row % 2) * (tileW / 2);
        const fx = (((x + off) % tileW) + tileW) % tileW / tileW;
        let m = 0.82 + vary * ((((row * 31 + ((x + off) / tileW | 0) * 17) % 7) / 7) - 0.5) * 2;
        m *= 0.72 + 0.38 * (1 - fy);
        if (scallop) m *= 0.8 + 0.28 * Math.sin(fx * Math.PI);
        else if (fx < 0.06 || fx > 0.94) m *= 0.62;
        if (fy > 0.9) m *= 0.55;
        m *= 0.95 + (rng() - 0.5) * 0.09;
        set(x, y, base[0] * m, base[1] * m, base[2] * m);
      }
    }
  });
}
{
  const px = roofTiles(S, [150, 62, 48], 0.32, 40, 44, 111, true);
  quantize(px);
  writePng('roof_tiles.png', S, px);
  const px2 = roofTiles(S, [74, 80, 92], 0.26, 30, 46, 112, false);
  quantize(px2);
  writePng('roof_shingle.png', S, px2);
}

{
  const rng = mulberry(1212);
  const n = fbm(S2, 3, rng);
  const px = canvas(S2, (set) => {
    for (let y = 0; y < S2; y++) for (let x = 0; x < S2; x++) {
      const stripe = ((x / 32) | 0) % 2 === 0;
      const v = 0.92 + (n[y * S2 + x] - 0.5) * 0.12 + (rng() - 0.5) * 0.04;
      const base = stripe ? 248 : 196;
      set(x, y, base * v, base * v, base * (v + 0.015));
    }
  });
  quantize(px);
  writePng('canvas_stripe.png', S2, px);
}

{
  const rng = mulberry(1313);
  const n = fbm(S2, 4, rng);
  const px = canvas(S2, (set) => {
    for (let y = 0; y < S2; y++) for (let x = 0; x < S2; x++) {
      const streak = 0.75 + 0.35 * Math.abs(Math.sin(x * 0.55 + 2.4 * Math.sin(y * 0.05)));
      const v = streak * (0.8 + (n[y * S2 + x] - 0.5) * 0.4);
      set(x, y, 112 * v, 88 * v, 64 * v);
    }
  });
  quantize(px);
  writePng('bark.png', S2, px);
}

{
  const rng = mulberry(1414);
  const px = canvas(S, (set) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const bx = (x / 16) | 0;
      const by = (y / 16) | 0;
      const h = Math.sin(bx * 12.9898 + by * 78.233) * 43758.5453;
      const r = h - Math.floor(h);
      const glow = (Math.sin(x * 0.01) * Math.cos(y * 0.013) * 0.5 + 0.5);
      let cr = 10, cg = 14, cb = 30;
      if (r > 0.72) { cr = 40 + glow * 160; cg = 180 + glow * 60; cb = 230; }
      else if (r > 0.55) { cr = 200; cg = 70 + glow * 80; cb = 160; }
      else if (r > 0.42) { cr = 230 + glow * 25; cg = 200; cb = 120; }
      else if (glow > 0.78) { cr = 90; cg = 150; cb = 210; }
      const m = 0.82 + rng() * 0.3;
      set(x, y, cr * m, cg * m, cb * m);
    }
  });
  quantize(px, 16);
  writePng('led_screen.png', S, px);
}

{
  const rng = mulberry(1515);
  const size = 256;
  const h = fbm(size, 5, rng);
  const px = canvas(size, (set) => {
    const at = (x, y) => h[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 2.4;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 2.4;
      const inv = 1 / Math.hypot(dx, dy, 1);
      set(x, y, (-dx * inv * 0.5 + 0.5) * 255, (dy * inv * 0.5 + 0.5) * 255, (inv * 0.5 + 0.5) * 255);
    }
  });
  quantize(px, 3);
  writePng('water_normal.png', size, px);
}

console.log('done ->', OUT);
