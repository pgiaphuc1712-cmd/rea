// Terrain: heightfield shaped around the circuit, with a graded verge and distant hills.
import * as THREE from 'three';
import * as T from './textures.js';

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function buildTerrain(scene, track, quality = 'high') {
  // bounds
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < track.n; i++) {
    minX = Math.min(minX, track.x[i]); maxX = Math.max(maxX, track.x[i]);
    minZ = Math.min(minZ, track.z[i]); maxZ = Math.max(maxZ, track.z[i]);
  }
  const pad = 1150;
  minX -= pad; maxX += pad; minZ -= pad; maxZ += pad;
  const sizeX = maxX - minX, sizeZ = maxZ - minZ;
  const seg = quality === 'low' ? 150 : quality === 'med' ? 200 : 256;

  const geo = new THREE.PlaneGeometry(sizeX, sizeZ, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + (minX + maxX) / 2;
    const wz = pos.getZ(i) + (minZ + maxZ) / 2;
    const near = track.nearest(wx, wz);
    const h = hills(wx, wz);
    const verge = track.y[near.i] - 0.98;
    // flat corridor out to 34 m, then blend to natural ground by 150 m
    const t = smoothstep(34, 150, near.dist);
    const y = verge * (1 - t) + h * t;
    pos.setY(i, y);
    pos.setX(i, wx);
    pos.setZ(i, wz);
    // grass colour variation, drier far from the track, darker in hollows
    const n = T.fbm(wx * 0.004, wz * 0.004, 3, 4);
    const n2 = T.fbm(wx * 0.05, wz * 0.05, 9, 3);
    const dry = smoothstep(0.42, 0.85, n);
    // mowing bands, ~14 m wide, running across the estate
    const band = 0.5 + 0.5 * Math.sin((wx * 0.42 + wz * 0.19) * 0.30);
    const mow = 0.93 + band * 0.14;
    const shade = (0.84 + n2 * 0.26) * mow;
    c.setRGB(
      (0.28 + dry * 0.24) * shade,
      (0.40 + dry * 0.15) * shade,
      (0.19 + dry * 0.05) * shade
    );
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  pos.needsUpdate = true;
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const grassTex = T.grass(12);
  grassTex.repeat.set(140, 140);
  const mat = new THREE.MeshStandardMaterial({
    map: grassTex, vertexColors: true, roughness: 1.0, metalness: 0.0,
    color: 0xf2f4ef,
  });
  const ground = new THREE.Mesh(geo, mat);
  ground.receiveShadow = true;
  scene.add(ground);

  /* ---- distant ridges --------------------------------------------------- */
  const ridges = new THREE.Group();
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0xa6b4bd, roughness: 1, metalness: 0, flatShading: true, fog: true });
  const rnd = T.mulberry32(4242);
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + rnd() * 0.24;
    const dist = 5200 + rnd() * 2600;
    const w = 2600 + rnd() * 1800, h = 260 + rnd() * 320;
    const g = new THREE.ConeGeometry(w * 0.34, h, 7, 1);
    const p = g.getAttribute('position');
    for (let k = 0; k < p.count; k++) {
      p.setX(k, p.getX(k) * (0.8 + rnd() * 0.5));
      p.setZ(k, p.getZ(k) * (0.8 + rnd() * 0.5));
      p.setY(k, p.getY(k) + (rnd() - 0.5) * h * 0.12);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, ridgeMat);
    m.position.set(Math.cos(ang) * dist, h * 0.42 - 60, Math.sin(ang) * dist);
    m.rotation.y = rnd() * 3;
    ridges.add(m);
  }
  scene.add(ridges);

  return { ground, ridges };
}

/** terrain height away from the circuit */
function hills(x, z) {
  const a = T.fbm(x * 0.0012, z * 0.0012, 5, 5);
  const b = T.fbm(x * 0.006, z * 0.006, 17, 4);
  const ridge = Math.sin(x * 0.0009 + z * 0.0013) * 0.5 + 0.5;
  return (a - 0.5) * 26 + (b - 0.5) * 5 + ridge * 9 - 2;
}
