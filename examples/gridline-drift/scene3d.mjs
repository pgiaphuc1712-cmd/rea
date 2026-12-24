import * as THREE from 'three';
import { clamp, nearestRoad, ROAD_NETWORK, surfaceAt, terrainHeight, trackElevation, TRACK, WATER_LEVEL } from './physics.mjs';
import { buildWorldData, SPEED_TRAPS } from './world.mjs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const UP = new THREE.Vector3(0, 1, 0);

function mat4(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4();
  m.compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz)
  );
  return m;
}

export function mergeParts(parts) {
  const positions = [];
  const normals = [];
  const colors = [];
  const uvs = [];
  for (const part of parts) {
    const geo = part.geo.index ? part.geo.toNonIndexed() : part.geo;
    if (part.matrix) geo.applyMatrix4(part.matrix);
    const pos = geo.attributes.position;
    const nor = geo.attributes.normal;
    const uv = geo.attributes.uv;
    const col = new THREE.Color(part.color);
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(nor ? nor.getX(i) : 0, nor ? nor.getY(i) : 1, nor ? nor.getZ(i) : 0);
      uvs.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      colors.push(col.r, col.g, col.b);
    }
    if (geo !== part.geo) geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  out.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return out;
}

function pineGeo(far) {
  if (far) return mergeParts([
    { geo: new THREE.CylinderGeometry(0.14, 0.22, 2.2, 5), matrix: mat4(0, 1.1, 0), color: 0x5a4230 },
    { geo: new THREE.ConeGeometry(1.5, 4.6, 7), matrix: mat4(0, 4.0, 0), color: 0x2e5d33 },
  ]);
  return mergeParts([
    { geo: new THREE.CylinderGeometry(0.13, 0.26, 2.6, 7), matrix: mat4(0, 1.3, 0), color: 0x6b4c36 },
    { geo: new THREE.ConeGeometry(1.65, 2.6, 9), matrix: mat4(0, 3.1, 0), color: 0x38693a },
    { geo: new THREE.ConeGeometry(1.25, 2.3, 9), matrix: mat4(0, 4.5, 0, 0, 0.4, 0), color: 0x437a41 },
    { geo: new THREE.ConeGeometry(0.8, 1.9, 8), matrix: mat4(0, 5.8, 0, 0, 0.9, 0), color: 0x4c8547 },
  ]);
}

function roundTreeGeo(far) {
  if (far) return mergeParts([
    { geo: new THREE.CylinderGeometry(0.16, 0.26, 2.4, 5), matrix: mat4(0, 1.2, 0), color: 0x6b4c36 },
    { geo: new THREE.IcosahedronGeometry(1.7, 1), matrix: mat4(0, 3.6, 0), color: 0x4a7a35 },
  ]);
  return mergeParts([
    { geo: new THREE.CylinderGeometry(0.15, 0.3, 2.6, 7), matrix: mat4(0, 1.3, 0), color: 0x6b4c36 },
    { geo: new THREE.IcosahedronGeometry(1.75, 2), matrix: mat4(0, 3.7, 0), color: 0x55823a },
    { geo: new THREE.IcosahedronGeometry(1.15, 1), matrix: mat4(1.15, 3.0, 0.4), color: 0x639046 },
    { geo: new THREE.IcosahedronGeometry(0.95, 1), matrix: mat4(-1.05, 3.3, -0.5), color: 0x4c7a38 },
  ]);
}

function blossomGeo(far) {
  if (far) return mergeParts([
    { geo: new THREE.CylinderGeometry(0.14, 0.24, 2.2, 5), matrix: mat4(0, 1.1, 0), color: 0x5d4034 },
    { geo: new THREE.IcosahedronGeometry(1.6, 1), matrix: mat4(0, 3.4, 0), color: 0xd9a7bd },
  ]);
  return mergeParts([
    { geo: new THREE.CylinderGeometry(0.14, 0.28, 2.4, 7), matrix: mat4(0, 1.2, 0), color: 0x5d4034 },
    { geo: new THREE.IcosahedronGeometry(1.7, 2), matrix: mat4(0, 3.5, 0), color: 0xe3b3c9 },
    { geo: new THREE.IcosahedronGeometry(1.1, 1), matrix: mat4(1.1, 2.9, 0.3), color: 0xecc3d8 },
    { geo: new THREE.IcosahedronGeometry(0.9, 1), matrix: mat4(-1.0, 3.1, -0.4), color: 0xd89bb6 },
  ]);
}

function rockGeo() {
  const g = new THREE.DodecahedronGeometry(1, 0);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) * 0.72);
  g.computeVertexNormals();
  const tinted = g.toNonIndexed();
  tinted.deleteAttribute('uv');
  const colors = new Float32Array(tinted.attributes.position.count * 3);
  const c = new THREE.Color(0x8b8d90);
  for (let i = 0; i < tinted.attributes.position.count; i++) {
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  tinted.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return tinted;
}

function bushGeo() {
  return mergeParts([
    { geo: new THREE.IcosahedronGeometry(0.85, 1), matrix: mat4(0, 0.55, 0, 0, 0, 0, 1, 0.75, 1), color: 0x4a7034 },
  ]);
}

function houseGeo() {
  return mergeParts([
    { geo: new THREE.BoxGeometry(7, 3.4, 5.4), matrix: mat4(0, 1.7, 0), color: 0xe6dcc8 },
    { geo: new THREE.CylinderGeometry(0.02, 3.15, 2.2, 4, 1), matrix: mat4(0, 4.5, 0, 0, Math.PI / 4, 0, 1.22, 1, 0.92), color: 0x7a4a3a },
    { geo: new THREE.BoxGeometry(1.1, 2.1, 0.14), matrix: mat4(-1.6, 1.05, -2.76), color: 0x5a4030 },
    { geo: new THREE.BoxGeometry(1.4, 1.1, 0.12), matrix: mat4(1.7, 2.0, -2.76), color: 0x2e3d4d },
    { geo: new THREE.BoxGeometry(1.4, 1.1, 0.12), matrix: mat4(-2.2, 2.0, -2.76), color: 0x2e3d4d },
    { geo: new THREE.BoxGeometry(0.7, 1.6, 0.7), matrix: mat4(2.2, 4.6, 0.6), color: 0x9a8f7d },
  ]);
}

function tentGeo() {
  return mergeParts([
    { geo: new THREE.CylinderGeometry(2.3, 2.5, 2.2, 8), matrix: mat4(0, 1.1, 0), color: 0xf0ead8 },
    { geo: new THREE.ConeGeometry(2.9, 1.7, 8), matrix: mat4(0, 3.0, 0), color: 0x2c6bef },
  ]);
}

function instanced(geo, material, list, colorFn) {
  if (!list.length) return null;
  const mesh = new THREE.InstancedMesh(geo, material, list.length);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  list.forEach((item, i) => {
    dummy.position.set(item.x, item.y, item.z);
    dummy.rotation.set(0, item.yaw || 0, 0);
    dummy.scale.setScalar(item.scale || 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (colorFn) {
      colorFn(item, color);
      mesh.setColorAt(i, color);
    }
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function canvasTexture(draw, w = 1024, h = 160) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function buildCar(carId) {
  const isKairo = carId === 'kairo';
  const paint = new THREE.MeshPhysicalMaterial({
    color: isKairo ? 0x1f5fe0 : 0xd9761a,
    metalness: 0.25, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12,
  });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x10151f, metalness: 0.4, roughness: 0.08, clearcoat: 1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.75, metalness: 0.2 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.95 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.28, metalness: 0.9 });
  const accent = new THREE.MeshStandardMaterial({ color: isKairo ? 0xe8b64c : 0x1b1e24, roughness: 0.4, metalness: 0.4 });

  const vehicle = new THREE.Group();
  const body = new THREE.Group();
  vehicle.add(body);

  const shape = new THREE.Shape();
  shape.moveTo(-2.3, 0.32);
  shape.lineTo(-2.34, 0.68);
  shape.lineTo(-2.05, 0.8);
  shape.lineTo(-0.9, 0.87);
  shape.lineTo(0.85, 0.84);
  shape.lineTo(1.75, 0.68);
  shape.lineTo(2.26, 0.46);
  shape.lineTo(2.28, 0.3);
  shape.lineTo(1.55, 0.2);
  shape.lineTo(-1.55, 0.2);
  shape.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: 1.66, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 2, steps: 1 });
  bodyGeo.translate(0, 0, -0.83);
  bodyGeo.rotateY(Math.PI / 2);
  const bodyMesh = new THREE.Mesh(bodyGeo, paint);
  bodyMesh.castShadow = true;
  body.add(bodyMesh);

  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.18, 0.82);
  cabinShape.lineTo(-0.94, 1.2);
  cabinShape.lineTo(-0.28, 1.3);
  cabinShape.lineTo(0.52, 1.26);
  cabinShape.lineTo(1.02, 0.86);
  cabinShape.lineTo(0.9, 0.82);
  cabinShape.closePath();
  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, { depth: 1.22, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, steps: 1 });
  cabinGeo.translate(0, 0, -0.61);
  cabinGeo.rotateY(Math.PI / 2);
  const cabin = new THREE.Mesh(cabinGeo, glass);
  cabin.castShadow = true;
  body.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.05, 0.85), paint);
  roof.position.set(0, 1.39, 0.12);
  roof.castShadow = true;
  body.add(roof);

  const addBox = (w, h, d, x, y, z, mat, rx = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rx;
    mesh.castShadow = true;
    body.add(mesh);
    return mesh;
  };

  addBox(1.7, 0.06, 0.5, 0, 0.16, -2.25, dark);
  addBox(1.7, 0.05, 0.34, 0, 0.14, 2.2, dark);
  addBox(0.16, 0.3, 0.5, -0.88, 0.2, 0, dark);
  addBox(0.16, 0.3, 0.5, 0.88, 0.2, 0, dark);
  addBox(1.78, 0.16, 0.1, 0, 0.52, 2.32, dark);
  addBox(1.78, 0.06, 0.42, 0, 1.04, 2.22, dark, -0.18);
  addBox(0.08, 0.34, 0.2, -0.55, 0.9, 2.18, dark);
  addBox(0.08, 0.34, 0.2, 0.55, 0.9, 2.18, dark);
  addBox(0.1, 0.05, 0.22, -0.98, 1.02, -1.02, paint);
  addBox(0.1, 0.05, 0.22, 0.98, 1.02, -1.02, paint);
  addBox(1.5, 0.05, 0.18, 0, 0.66, -2.28, accent, 0.5);

  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff2cf, emissive: 0xffdf9e, emissiveIntensity: 0.7, roughness: 0.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x7d1220, emissive: 0xd81f35, emissiveIntensity: 0.9, roughness: 0.3 });
  addBox(0.42, 0.13, 0.06, -0.55, 0.58, -2.36, headMat, 0.35);
  addBox(0.42, 0.13, 0.06, 0.55, 0.58, -2.36, headMat, 0.35);
  const tail = addBox(1.62, 0.15, 0.07, 0, 0.64, 2.44, tailMat);
  tail.castShadow = false;

  const exhaustGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.22, 10);
  exhaustGeo.rotateX(Math.PI / 2);
  for (const x of [-0.62, 0.62]) {
    const ex = new THREE.Mesh(exhaustGeo, rimMat);
    ex.position.set(x, 0.3, 2.36);
    body.add(ex);
  }

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.02, 3.6), accent);
  stripe.position.set(0, 0.9, 0.1);
  stripe.rotation.x = 0.04;
  body.add(stripe);

  const wheels = [];
  const makeWheel = (x, z, front) => {
    const steerG = new THREE.Group();
    steerG.position.set(x, 0.33, z);
    const spin = new THREE.Group();
    const tireGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.31, 20);
    tireGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    spin.add(tire);
    const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.29, 16);
    rimGeo.rotateZ(Math.PI / 2);
    spin.add(new THREE.Mesh(rimGeo, rimMat));
    for (let i = 0; i < 5; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.07), dark);
      spoke.rotation.x = (i / 5) * Math.PI * 2;
      spoke.position.x = x < 0 ? -0.13 : 0.13;
      spin.add(spoke);
    }
    const hubGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.32, 10);
    hubGeo.rotateZ(Math.PI / 2);
    spin.add(new THREE.Mesh(hubGeo, accent));
    steerG.add(spin);
    vehicle.add(steerG);
    wheels.push({ steerG, spin, front });
  };
  makeWheel(-0.84, -1.33, true);
  makeWheel(0.84, -1.33, true);
  makeWheel(-0.84, 1.33, false);
  makeWheel(0.84, 1.33, false);

  const headlights = [];
  for (const x of [-0.55, 0.55]) {
    const spot = new THREE.SpotLight(0xffe9bb, 0, 65, 0.42, 0.5, 1.1);
    spot.position.set(x, 0.62, -2.2);
    const target = new THREE.Object3D();
    target.position.set(x * 1.4, 0.05, -26);
    vehicle.add(target);
    spot.target = target;
    vehicle.add(spot);
    headlights.push(spot);
  }

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.85, 10),
    new THREE.MeshBasicMaterial({ color: 0x6db3ff, transparent: true, opacity: 0.85 })
  );
  flame.rotation.x = -Math.PI / 2;
  flame.position.set(0, 0.34, 2.85);
  flame.visible = false;
  body.add(flame);

  return { vehicle, body, wheels, headlights, tailMat, headMat, flame, paint };
}

export const TIME_PRESETS = {
  midday: {
    sunDir: new THREE.Vector3(0.45, 0.9, 0.3).normalize(),
    sunColor: 0xfff3dd, sunIntensity: 3.1,
    hemiSky: 0xbfd9ff, hemiGround: 0x8a7f63, hemiIntensity: 0.85,
    skyTop: 0x2f6fd6, skyHorizon: 0xbfe0f7, fog: 0xc4dcee, fogDensity: 0.00045,
    exposure: 1.05, headlights: 0, water: 0x1a6d8c,
  },
  golden: {
    sunDir: new THREE.Vector3(-0.85, 0.28, 0.35).normalize(),
    sunColor: 0xffb45e, sunIntensity: 3.3,
    hemiSky: 0x9db8e8, hemiGround: 0x7d6a4e, hemiIntensity: 0.62,
    skyTop: 0x3a5fa8, skyHorizon: 0xffc98a, fog: 0xe8c493, fogDensity: 0.00058,
    exposure: 1.12, headlights: 0.35, water: 0x2a6d84,
  },
  dusk: {
    sunDir: new THREE.Vector3(-0.95, 0.1, -0.2).normalize(),
    sunColor: 0xfa9a68, sunIntensity: 1.7,
    hemiSky: 0x6d7fb8, hemiGround: 0x453f38, hemiIntensity: 0.62,
    skyTop: 0x2a3a75, skyHorizon: 0xc9845f, fog: 0x655a74, fogDensity: 0.00085,
    exposure: 1.06, headlights: 1, water: 0x1a4a63,
  },
};

export function buildScene3D() {
  const scene = new THREE.Scene();
  scene.userData.groundMeshes = [];
  scene.fog = new THREE.FogExp2(0xc4dcee, 0.00055);

  const sun = new THREE.DirectionalLight(0xfff3dd, 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -70; sun.shadow.camera.right = 70;
  sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70;
  sun.shadow.camera.near = 10; sun.shadow.camera.far = 320;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x8a7f63, 0.85);
  scene.add(hemi);

  const skyUniforms = {
    topColor: { value: new THREE.Color(0x2f6fd6) },
    horizonColor: { value: new THREE.Color(0xbfe0f7) },
    offset: { value: 33 },
    exponent: { value: 0.72 },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(3200, 24, 14),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: 'varying vec3 vWorldPosition; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vWorldPosition = wp.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 topColor; uniform vec3 horizonColor; uniform float offset; uniform float exponent; varying vec3 vWorldPosition; void main(){ float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y; gl_FragColor = vec4(mix(horizonColor, topColor, pow(max(h, 0.0), exponent)), 1.0); }',
      side: THREE.BackSide, depthWrite: false, fog: false,
    })
  );
  sky.frustumCulled = false;
  scene.add(sky);

  const clouds = new THREE.Group();
  {
    const cloudGeo = new THREE.IcosahedronGeometry(1, 1);
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.26 });
    const items = [];
    let seed = 42;
    const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 350 + rnd() * 1100;
      items.push({
        x: Math.cos(a) * r, z: Math.sin(a) * r,
        y: 215 + rnd() * 110, yaw: rnd() * Math.PI,
        sx: 55 + rnd() * 90, sy: 15 + rnd() * 13, sz: 26 + rnd() * 34,
      });
    }
    const mesh = new THREE.InstancedMesh(cloudGeo, cloudMat, items.length);
    const dummy = new THREE.Object3D();
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.yaw, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    clouds.add(mesh);
  }
  scene.add(clouds);

  {
    const size = 2300, seg = 210;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cGrass = new THREE.Color(0x55803c);
    const cGrass2 = new THREE.Color(0x6f9a48);
    const cDirt = new THREE.Color(0x8a7358);
    const cRock = new THREE.Color(0x7d7f85);
    const cSand = new THREE.Color(0xc2b28a);
    const cSnow = new THREE.Color(0xeef2f5);
    const tmp = new THREE.Color();
    const heights = new Float32Array(pos.count);
    const roadDists = new Float32Array(pos.count);
    let hint = 0;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      heights[i] = terrainHeight(x, z, hint);
      roadDists[i] = nearestRoad(x, z).d;
      pos.setY(i, heights[i]);
    }
    const stride = seg + 1;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = heights[i];
      const d = roadDists[i];
      const hx = (heights[Math.min(pos.count - 1, i + 1)] - heights[Math.max(0, i - 1)]);
      const hz = (heights[Math.min(pos.count - 1, i + stride)] - heights[Math.max(0, i - stride)]);
      const slope = Math.hypot(hx, hz) / ((2300 / seg) * 2);
      const n = 0.5 + 0.5 * Math.sin(x * 0.17 + z * 0.11) * Math.sin(x * 0.05 - z * 0.23);
      tmp.copy(cGrass).lerp(cGrass2, n);
      if (y > 95) tmp.lerp(cSnow, Math.min(1, (y - 95) / 55));
      else if (slope > 0.55) tmp.lerp(cRock, Math.min(1, (slope - 0.55) * 1.6));
      if (y < WATER_LEVEL + 1.6) tmp.lerp(cSand, 0.75);
      if (d < 13) tmp.lerp(cDirt, 1 - Math.min(1, Math.max(0, (d - 7.5) / 5.5)));
      colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
    terrain.receiveShadow = true;
    scene.add(terrain);
    scene.userData.groundMeshes.push(terrain);
  }

  {
    const across = [-6.2, -4.6, -3.1, -1.6, 0, 1.6, 3.1, 4.6, 6.2];
    const samples = TRACK.samples;
    const verts = [], cols = [], idx = [];
    const cAsphalt = new THREE.Color(0x2c3036);
    const cAsphalt2 = new THREE.Color(0x343942);
    const cGravel = new THREE.Color(0x8a7355);
    const cGravel2 = new THREE.Color(0x77624a);
    const cEdge = new THREE.Color(0xd8dde3);
    const cKerb = new THREE.Color(0x9c3a34);
    const tmp = new THREE.Color();
    samples.forEach((smp, i) => {
      const mat = surfaceAt(smp.s);
      const gravel = mat === 'Gravel';
      const yBase = trackElevation(smp.s);
      across.forEach((off, k) => {
        const x = smp.x + smp.rx * off;
        const z = smp.z + smp.rz * off;
        const crown = 0.14 * Math.max(0, 1 - (off / 6.2) ** 2);
        const edgeDrop = Math.abs(off) > 5.6 ? -0.05 : 0;
        verts.push(x, yBase + crown + edgeDrop, z);
        const au = Math.abs(off) / 6.2;
        if (au > 0.93) {
          tmp.copy(Math.floor(smp.s / 9) % 2 ? cEdge : cKerb);
          if (gravel) tmp.copy(cGravel2);
        } else if (gravel) {
          tmp.copy(cGravel).lerp(cGravel2, 0.5 + 0.5 * Math.sin(smp.s * 0.7 + off));
          if (Math.abs(Math.abs(off) - 2.1) < 0.8) tmp.multiplyScalar(0.82);
        } else {
          tmp.copy(cAsphalt).lerp(cAsphalt2, 0.5 + 0.5 * Math.sin(smp.s * 0.35 + off * 1.7));
          if (Math.abs(Math.abs(off) - 3.1) < 0.55) tmp.multiplyScalar(0.78);
          if (Math.abs(off) < 0.09) tmp.lerp(cEdge, 0.12);
        }
        cols.push(tmp.r, tmp.g, tmp.b);
      });
      if (i > 0) {
        const a = (i - 1) * across.length, b = i * across.length;
        for (let k = 0; k < across.length - 1; k++) {
          idx.push(a + k, b + k, a + k + 1, b + k, b + k + 1, a + k + 1);
        }
      }
    });
    {
      const a = (samples.length - 1) * across.length;
      for (let k = 0; k < across.length - 1; k++) idx.push(a + k, k, a + k + 1, k, k + 1, a + k + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const road = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
    road.receiveShadow = true;
    scene.add(road);
    scene.userData.groundMeshes.push(road);
  }

  {
    const mat = new THREE.MeshStandardMaterial({ color: 0xb9c0c9, roughness: 0.35, metalness: 0.85 });
    for (const sideSign of [-1, 1]) {
      const pts = [];
      TRACK.samples.forEach((smp, i) => {
        if (i % 4) return;
        const off = sideSign * 7.6;
        pts.push(new THREE.Vector3(smp.x + smp.rx * off, trackElevation(smp.s) + 0.62, smp.z + smp.rz * off));
      });
      const curve = new THREE.CatmullRomCurve3(pts, true);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 360, 0.05, 6, true), mat);
      tube.castShadow = false;
      scene.add(tube);
    }
    const postGeo = new THREE.BoxGeometry(0.14, 0.62, 0.14);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x8f969f, roughness: 0.5, metalness: 0.7 });
    const posts = [];
    TRACK.samples.forEach((smp, i) => {
      if (i % 2) return;
      for (const sideSign of [-1, 1]) {
        const off = sideSign * 7.6;
        posts.push({ x: smp.x + smp.rx * off, z: smp.z + smp.rz * off, y: trackElevation(smp.s) + 0.31, yaw: Math.atan2(smp.tx, -smp.tz), scale: 1 });
      }
    });
    const postMesh = instanced(postGeo, postMat, posts);
    if (postMesh) {
      postMesh.castShadow = false;
      scene.add(postMesh);
    }
  }

  {
    const smp = TRACK.samples[0];
    const group = new THREE.Group();
    const right = new THREE.Vector3(smp.rx, 0, smp.rz).normalize();
    const tangent = new THREE.Vector3(smp.tx, 0, smp.tz).normalize();
    const basis = new THREE.Matrix4().makeBasis(right, UP.clone(), tangent);
    group.quaternion.setFromRotationMatrix(basis);
    group.position.set(smp.x, trackElevation(smp.s), smp.z);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x22304f, roughness: 0.5, metalness: 0.4 });
    for (const sx of [-7.8, 7.8]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 6.6, 0.7), pillarMat);
      pillar.position.set(sx, 3.3, 0);
      pillar.castShadow = true;
      group.add(pillar);
    }
    const bannerTex = canvasTexture((g, w, h) => {
      g.fillStyle = '#070b16'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#2c6bef'; g.fillRect(0, h - 26, w, 10);
      g.fillStyle = '#e8b64c'; g.fillRect(0, h - 40, w, 5);
      g.fillStyle = '#ffffff';
      g.font = '800 64px Archivo, Arial, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('GRIDLINE ◆ NORTH SHORE', w / 2, h / 2 - 8);
      g.font = '600 26px Archivo, Arial, sans-serif';
      g.fillStyle = '#93a4c4';
      g.fillText('FREE ROAM · DRIFT · TIME TRIAL', w / 2, h - 58);
    });
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(16.4, 1.9, 0.35),
      new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.6, metalness: 0.1 })
    );
    banner.position.set(0, 5.9, 0);
    banner.castShadow = true;
    group.add(banner);

    const checkTex = canvasTexture((g, w, h) => {
      const n = 12, m = 3;
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        g.fillStyle = (i + j) % 2 ? '#111318' : '#e8eef4';
        g.fillRect(i * w / n, j * h / m, w / n + 1, h / m + 1);
      }
    }, 512, 128);
    checkTex.wrapS = THREE.RepeatWrapping;
    const lineGeo = new THREE.PlaneGeometry(12.4, 2.4);
    lineGeo.rotateX(-Math.PI / 2);
    const line = new THREE.Mesh(lineGeo, new THREE.MeshStandardMaterial({ map: checkTex, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }));
    line.position.set(0, 0.17, 0);
    line.receiveShadow = true;
    group.add(line);
    scene.add(group);
  }

  const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x1a6d8c, roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.94 });
  {
    const waterGeo = new THREE.PlaneGeometry(2200, 900, 1, 1);
    waterGeo.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.position.set(0, WATER_LEVEL, 720);
    water.receiveShadow = true;
    scene.add(water);
  }

  {
    const seg = 140;
    const levels = [
      { r: 1180, y: -12 },
      { r: 1380, y: 55 },
      { r: 1600, y: 195 },
      { r: 1850, y: 40 },
    ];
    const verts = [], cols = [], idx = [];
    const cRock = new THREE.Color(0x6f7076);
    const cSnow = new THREE.Color(0xf2f5f8);
    const cLow = new THREE.Color(0x51683f);
    const tmp = new THREE.Color();
    for (let i = 0; i <= seg; i++) {
      const a = (i % seg) / seg * Math.PI * 2;
      const ridge = 0.65 + 0.35 * Math.sin(a * 5 + 1.2) * Math.cos(a * 3);
      levels.forEach((lv) => {
        const y = lv.y * ridge + (lv.y > 100 ? (Math.sin(a * 11) * 38) : 0);
        verts.push(Math.cos(a) * lv.r, Math.max(-14, y), Math.sin(a) * lv.r);
        if (Math.max(-14, y) > 165) tmp.copy(cSnow);
        else if (Math.max(-14, y) > 70) tmp.copy(cRock);
        else tmp.copy(cLow);
        cols.push(tmp.r, tmp.g, tmp.b);
      });
    }
    for (let i = 0; i < seg; i++) {
      for (let k = 0; k < levels.length - 1; k++) {
        const a = i * levels.length + k, b = (i + 1) * levels.length + k;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const ring = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide }));
    scene.add(ring);
  }

  for (const roadDef of ROAD_NETWORK) {
    const pts = roadDef.points;
    const acrossOff = [-5.5, -3.4, -1.7, 0, 1.7, 3.4, 5.5];
    const verts = [], cols = [], idx = [];
    const cA = new THREE.Color(roadDef.kind === 'Gravel' ? 0x7d6750 : 0x2e333b);
    const cB = new THREE.Color(roadDef.kind === 'Gravel' ? 0x6b5844 : 0x383e47);
    const cEdgeN = new THREE.Color(0xcfd6de);
    const tmpC = new THREE.Color();
    pts.forEach((pt, i) => {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      let tx = next.x - prev.x, tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      tx /= len; tz /= len;
      const rx = tz, rz = -tx;
      acrossOff.forEach((off) => {
        const crown = 0.13 * Math.max(0, 1 - (off / 5.5) ** 2);
        verts.push(pt.x + rx * off, pt.y + crown, pt.z + rz * off);
        tmpC.copy(cA).lerp(cB, 0.5 + 0.5 * Math.sin(pt.s * 0.8 + off * 1.3));
        if (Math.abs(off) > 5.1) tmpC.copy(cEdgeN);
        cols.push(tmpC.r, tmpC.g, tmpC.b);
      });
      if (i > 0) {
        const a = (i - 1) * acrossOff.length, b = i * acrossOff.length;
        for (let k = 0; k < acrossOff.length - 1; k++) idx.push(a + k, b + k, a + k + 1, b + k, b + k + 1, a + k + 1);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
    mesh.receiveShadow = true;
    scene.add(mesh);
    scene.userData.groundMeshes.push(mesh);
  }

  for (const trap of SPEED_TRAPS) {
    const group = new THREE.Group();
    const heading = new THREE.Vector3(Math.sin(trap.yaw), 0, -Math.cos(trap.yaw));
    const right = new THREE.Vector3(Math.cos(trap.yaw), 0, Math.sin(trap.yaw));
    const negHeading = heading.clone().multiplyScalar(-1);
    group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, UP.clone(), negHeading));
    group.position.set(trap.x, trap.y, trap.z);
    const poleMatT = new THREE.MeshStandardMaterial({ color: 0x39414d, roughness: 0.5, metalness: 0.7 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.6, 8), poleMatT);
    pole.position.set(7.6, 2.3, 0);
    pole.castShadow = true;
    group.add(pole);
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xe8b64c, roughness: 0.45, metalness: 0.3 });
    const camBox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 0.8), boxMat);
    camBox.position.set(7.6, 4.5, 0);
    camBox.castShadow = true;
    group.add(camBox);
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: 0x10151f, roughness: 0.15, metalness: 0.4 })
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(7.6, 4.5, 0.5);
    group.add(lens);
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(11, 0.05, 0.5),
      new THREE.MeshStandardMaterial({ color: 0xe8b64c, roughness: 0.8, emissive: 0x8a6a20, emissiveIntensity: 0.35 })
    );
    strip.position.set(0, 0.18, 0);
    group.add(strip);
    scene.add(group);
  }

  const data = buildWorldData();
  const sceneryMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const treeNearGeos = [pineGeo(false), roundTreeGeo(false), blossomGeo(false)];
  const treeFarGeos = [pineGeo(true), roundTreeGeo(true), blossomGeo(true)];
  const chunkObjs = [];
  for (const chunk of data.chunks) {
    const root = new THREE.Group();
    const near = new THREE.Group();
    const far = new THREE.Group();
    root.add(near, far);
    for (let t = 0; t < 3; t++) {
      const list = chunk.trees.filter((tree) => tree.type === t);
      const nm = instanced(treeNearGeos[t], sceneryMat, list, (item, color) => color.setScalar(0.85 + (item.scale % 0.3)));
      if (nm) near.add(nm);
      const fm = instanced(treeFarGeos[t], sceneryMat, list);
      if (fm) {
        fm.castShadow = false;
        far.add(fm);
      }
    }
    const sharedGeo = { rock: rockGeo(), bush: bushGeo(), house: houseGeo(), tent: tentGeo() };
    const addBoth = (geo, list, colorFn) => {
      const nm = instanced(geo, sceneryMat, list, colorFn);
      if (nm) near.add(nm);
      const fm = instanced(geo, sceneryMat, list, colorFn);
      if (fm) {
        fm.castShadow = false;
        far.add(fm);
      }
    };
    addBoth(sharedGeo.rock, chunk.rocks);
    addBoth(sharedGeo.bush, chunk.bushes);
    addBoth(sharedGeo.house, chunk.houses, (item, color) => color.setHSL(0.1, 0.25, 0.82 + item.tint * 0.18));
    addBoth(sharedGeo.tent, chunk.tents);
    root.traverse((o) => { o.matrixAutoUpdate = false; });
    scene.add(root);
    chunkObjs.push({ cx: chunk.cx, cz: chunk.cz, root, near, far });
  }

  {
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.1, 5.4, 6);
    poleGeo.translate(0, 2.7, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a4149, roughness: 0.5, metalness: 0.7 });
    const headGeo = new THREE.SphereGeometry(0.22, 8, 6);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfff6da, emissive: 0xffedb5, emissiveIntensity: 0.25 });
    buildScene3D._lampHeadMat = headMat;
    const poles = [], heads = [];
    TRACK.samples.forEach((smp, i) => {
      if (i % 18) return;
      const sideSign = (i / 18) % 2 ? -1 : 1;
      const off = sideSign * 8.4;
      const x = smp.x + smp.rx * off, z = smp.z + smp.rz * off;
      const y = trackElevation(smp.s);
      poles.push({ x, z, y, yaw: 0, scale: 1 });
      heads.push({ x, z, y: y + 5.5, yaw: 0, scale: 1 });
    });
    const poleMesh = instanced(poleGeo, poleMat, poles);
    if (poleMesh) { poleMesh.castShadow = false; scene.add(poleMesh); }
    const headMesh = instanced(headGeo, headMat, heads);
    if (headMesh) { headMesh.castShadow = false; scene.add(headMesh); }
  }

  const trafficAgents = [];
  let trafficMesh = null;
  {
    const wheelGeoT = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 10);
    wheelGeoT.rotateZ(Math.PI / 2);
    const carGeoT = mergeParts([
      { geo: new THREE.BoxGeometry(1.8, 0.55, 4.4), matrix: mat4(0, 0.62, 0), color: 0xffffff },
      { geo: new THREE.BoxGeometry(1.62, 0.52, 2.1), matrix: mat4(0, 1.12, 0.25), color: 0x232830 },
      { geo: wheelGeoT.clone(), matrix: mat4(-0.85, 0.33, -1.45), color: 0x151515 },
      { geo: wheelGeoT.clone(), matrix: mat4(0.85, 0.33, -1.45), color: 0x151515 },
      { geo: wheelGeoT.clone(), matrix: mat4(-0.85, 0.33, 1.45), color: 0x151515 },
      { geo: wheelGeoT.clone(), matrix: mat4(0.85, 0.33, 1.45), color: 0x151515 },
      { geo: new THREE.BoxGeometry(0.36, 0.12, 0.06), matrix: mat4(-0.55, 0.72, -2.21), color: 0xffe9bb },
      { geo: new THREE.BoxGeometry(0.36, 0.12, 0.06), matrix: mat4(0.55, 0.72, -2.21), color: 0xffe9bb },
      { geo: new THREE.BoxGeometry(0.36, 0.12, 0.06), matrix: mat4(-0.55, 0.72, 2.21), color: 0xd81f35 },
      { geo: new THREE.BoxGeometry(0.36, 0.12, 0.06), matrix: mat4(0.55, 0.72, 2.21), color: 0xd81f35 },
    ]);
    const makeRoute = (points, closed) => {
      const cum = [0];
      for (let i = 1; i < points.length; i++) {
        cum.push(cum[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
      }
      let total = cum[cum.length - 1];
      if (closed) total += Math.hypot(points[0].x - points[points.length - 1].x, points[0].z - points[points.length - 1].z);
      return { points, closed, cum, total };
    };
    const mainRoute = makeRoute(TRACK.samples.map((smp) => ({ x: smp.x, z: smp.z, y: trackElevation(smp.s) })), true);
    const routes = [mainRoute, ...ROAD_NETWORK.map((r) => makeRoute(r.points, false))];
    const addAgent = (route, dist, dir, speed) => {
      trafficAgents.push({ route, dist, dir, speed, seg: 0, x: 0, y: 0, z: 0, yaw: 0 });
    };
    for (let i = 0; i < 8; i++) addAgent(mainRoute, (i / 8) * mainRoute.total + i * 37, 1, 13 + (i % 3) * 2.5);
    addAgent(routes[1], 120, 1, 15);
    addAgent(routes[1], 430, -1, 14);
    addAgent(routes[2], 200, 1, 12);
    addAgent(routes[3], 260, 1, 11);
    addAgent(routes[4], 150, 1, 16);
    addAgent(routes[4], 520, -1, 13);
    trafficMesh = new THREE.InstancedMesh(carGeoT, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 }), trafficAgents.length);
    trafficMesh.castShadow = true;
    trafficMesh.receiveShadow = true;
    trafficMesh.frustumCulled = false;
    const palette = [0xb9c0c9, 0xc23b3b, 0xe8e6df, 0x2c4a7d, 0xd8a71f, 0x3f7d4e, 0x7d3f6d, 0xd9761a];
    const colT = new THREE.Color();
    trafficAgents.forEach((agent, i) => {
      colT.set(palette[i % palette.length]);
      trafficMesh.setColorAt(i, colT);
    });
    if (trafficMesh.instanceColor) trafficMesh.instanceColor.needsUpdate = true;
    scene.add(trafficMesh);
  }

  const trafficDummy = new THREE.Object3D();
  function updateTraffic(dt) {
    if (!trafficMesh) return;
    trafficAgents.forEach((agent, index) => {
      const route = agent.route;
      agent.dist += agent.speed * agent.dir * dt;
      if (route.closed) {
        agent.dist = ((agent.dist % route.total) + route.total) % route.total;
      } else {
        while (agent.dist > route.total || agent.dist < 0) {
          if (agent.dist > route.total) { agent.dist = route.total - (agent.dist - route.total); agent.dir = -1; }
          if (agent.dist < 0) { agent.dist = -agent.dist; agent.dir = 1; }
        }
      }
      const pts = route.points;
      let seg = agent.seg;
      const segCount = route.closed ? pts.length : pts.length - 1;
      seg = ((seg % segCount) + segCount) % segCount;
      while (route.cum[seg + 1] !== undefined && route.cum[seg + 1] < agent.dist) seg = (seg + 1) % segCount;
      while (agent.dist < route.cum[seg]) seg = (seg - 1 + segCount) % segCount;
      agent.seg = seg;
      const a = pts[seg];
      const b = pts[(seg + 1) % pts.length];
      const segLen = Math.max(0.001, (route.closed && seg === pts.length - 1)
        ? Math.hypot(b.x - a.x, b.z - a.z)
        : route.cum[Math.min(seg + 1, route.cum.length - 1)] - route.cum[seg]);
      const t = clamp((agent.dist - route.cum[seg]) / segLen, 0, 1);
      let hx = b.x - a.x, hz = b.z - a.z;
      const hl = Math.hypot(hx, hz) || 1;
      hx /= hl; hz /= hl;
      const travelX = hx * agent.dir, travelZ = hz * agent.dir;
      const rightX = -travelZ, rightZ = travelX;
      agent.x = a.x + (b.x - a.x) * t + rightX * 2.1;
      agent.z = a.z + (b.z - a.z) * t + rightZ * 2.1;
      agent.y = a.y + (b.y - a.y) * t;
      agent.yaw = Math.atan2(travelX, -travelZ);
      trafficDummy.position.set(agent.x, agent.y + 0.02, agent.z);
      trafficDummy.rotation.set(0, -agent.yaw, 0);
      trafficDummy.scale.setScalar(1);
      trafficDummy.updateMatrix();
      trafficMesh.setMatrixAt(index, trafficDummy.matrix);
    });
    trafficMesh.instanceMatrix.needsUpdate = true;
  }
  updateTraffic(0);

  const state = {
    sunDir: TIME_PRESETS.midday.sunDir.clone(),
    headlightFactor: 0,
    preset: 'midday',
  };

  function applyTimeOfDay(name) {
    const preset = TIME_PRESETS[name] ?? TIME_PRESETS.midday;
    state.preset = name;
    state.sunDir.copy(preset.sunDir);
    state.headlightFactor = preset.headlights;
    sun.color.set(preset.sunColor);
    sun.intensity = preset.sunIntensity;
    hemi.color.set(preset.hemiSky);
    hemi.groundColor.set(preset.hemiGround);
    hemi.intensity = preset.hemiIntensity;
    skyUniforms.topColor.value.set(preset.skyTop);
    skyUniforms.horizonColor.value.set(preset.skyHorizon);
    scene.fog.color.set(preset.fog);
    scene.fog.density = preset.fogDensity;
    waterMat.color.set(preset.water);
    if (buildScene3D._lampHeadMat) buildScene3D._lampHeadMat.emissiveIntensity = 0.25 + preset.headlights * 2.4;
    return preset;
  }

  function updateChunks(carX, carZ, viewRadius, lodDistance) {
    for (const c of chunkObjs) {
      const d = Math.hypot(c.cx - carX, c.cz - carZ);
      const visible = d < viewRadius + 240;
      c.root.visible = visible;
      if (!visible) continue;
      const near = d < lodDistance;
      c.near.visible = near;
      c.far.visible = !near;
      for (const child of c.near.children) child.castShadow = near;
    }
  }

  function updateSkyAndClouds(carX, carZ, dt) {
    sky.position.set(carX, 0, carZ);
    clouds.rotation.y += dt * 0.0022;
    clouds.position.set(carX, 0, carZ);
    if (waterMat.normalMap) {
      waterMat.normalMap.offset.x = (waterMat.normalMap.offset.x + dt * 0.006) % 1;
      waterMat.normalMap.offset.y = (waterMat.normalMap.offset.y + dt * 0.0022) % 1;
    }
  }

  return { scene, sun, hemi, sky, skyUniforms, clouds, waterMat, data, chunkObjs, state, trafficAgents, updateTraffic, applyTimeOfDay, updateChunks, updateSkyAndClouds };
}


const gltfLoader = new GLTFLoader();
gltfLoader.setMeshoptDecoder(MeshoptDecoder);
const carGlbBuffers = new Map();

async function fetchCarBuffer(carId) {
  if (!carGlbBuffers.has(carId)) {
    const url = new URL(`./assets/cars/${carId}.glb`, import.meta.url);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`car glb ${carId} ${res.status}`);
    carGlbBuffers.set(carId, await res.arrayBuffer());
  }
  return carGlbBuffers.get(carId);
}

export async function loadCarGLB(carId) {
  const buffer = await fetchCarBuffer(carId);
  const gltf = await gltfLoader.parseAsync(buffer, '');
  const root = gltf.scene;
  const vehicle = new THREE.Group();
  const body = new THREE.Group();
  vehicle.add(body);
  const orient = new THREE.Group();
  orient.add(root);
  body.add(orient);
  const named = {};
  root.traverse((o) => { named[o.name] = o; });
  const wpos = (name) => {
    const p = new THREE.Vector3();
    named[name].getWorldPosition(p);
    return p;
  };
  let yaw = Math.PI / 2;
  if (named.Wheel_FL && named.Wheel_FR && named.Wheel_RL && named.Wheel_RR) {
    const fc = wpos('Wheel_FL').add(wpos('Wheel_FR')).multiplyScalar(0.5);
    const rc = wpos('Wheel_RL').add(wpos('Wheel_RR')).multiplyScalar(0.5);
    const fwd = fc.sub(rc);
    fwd.y = 0;
    fwd.normalize();
    yaw = Math.atan2(fwd.x, -fwd.z);
  }
  orient.rotation.y = yaw;
  vehicle.updateMatrixWorld(true);
  let headMat = null;
  let tailMat = null;
  let paint = null;
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    let needsUv = false;
    for (const m of mats) {
      if (m.map || m.normalMap || m.roughnessMap || m.metalnessMap) needsUv = true;
      const n = (m.name || '').toLowerCase();
      if (!headMat && /drl|headlight|headlamp/.test(n)) headMat = m;
      else if (!tailMat && /ruby|taillight|tail lamp|light guide/.test(n)) tailMat = m;
      else if (!paint && /(race|paint|livery)/.test(n)) paint = m;
    }
    if (needsUv && !o.geometry.attributes.uv) {
      const count = o.geometry.attributes.position.count;
      o.geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    if (/light|lens|drl/.test((o.name || '').toLowerCase())) o.castShadow = false;
  });
  vehicle.updateMatrixWorld(true);
  const wheels = [];
  const wheelDefs = [
    ['FL', true],
    ['FR', true],
    ['RL', false],
    ['RR', false],
  ];
  for (const [tag, front] of wheelDefs) {
    const node = named[`Wheel_${tag}`] || named[`spin_${tag}`];
    if (!node) throw new Error(`missing wheel ${tag}`);
    const pos = new THREE.Vector3();
    node.getWorldPosition(pos);
    vehicle.worldToLocal(pos);
    const steerG = new THREE.Group();
    steerG.position.copy(pos);
    const spin = new THREE.Group();
    steerG.add(spin);
    vehicle.add(steerG);
    vehicle.updateMatrixWorld(true);
    spin.attach(node);
    const cal = named[`Caliper_${tag}`];
    if (cal) steerG.attach(cal);
    wheels.push({ steerG, spin, front });
  }
  vehicle.updateMatrixWorld(true);
  const bbox = new THREE.Box3().setFromObject(vehicle);
  const noseZ = bbox.min.z;
  const rearZ = bbox.max.z;
  const trackHalf = wheels.reduce((a, w) => Math.max(a, Math.abs(w.steerG.position.x)), 0.8);
  const headlights = [];
  for (const s of [-1, 1]) {
    const x = s * trackHalf * 0.62;
    const spot = new THREE.SpotLight(0xffe9bb, 0, 65, 0.42, 0.5, 1.1);
    spot.position.set(x, 0.62, noseZ + 0.35);
    const target = new THREE.Object3D();
    target.position.set(x * 1.5, 0.05, noseZ - 24);
    vehicle.add(target);
    spot.target = target;
    vehicle.add(spot);
    headlights.push(spot);
  }
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.85, 10),
    new THREE.MeshBasicMaterial({ color: 0x6db3ff, transparent: true, opacity: 0.85 })
  );
  flame.rotation.x = -Math.PI / 2;
  flame.position.set(0, 0.32, rearZ + 0.1);
  flame.visible = false;
  body.add(flame);
  if (!headMat) headMat = new THREE.MeshStandardMaterial({ color: 0xfff2cf, emissive: 0xffdf9e, emissiveIntensity: 0.7, roughness: 0.2 });
  if (!tailMat) tailMat = new THREE.MeshStandardMaterial({ color: 0x7d1220, emissive: 0xd81f35, emissiveIntensity: 0.9, roughness: 0.3 });
  if (!paint) paint = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4 });
  return { vehicle, body, wheels, headlights, tailMat, headMat, flame, paint };
}

export async function loadMapGLB(world) {
  try {
    const url = new URL('./assets/map.glb', import.meta.url);
    const res = await fetch(url);
    if (!res.ok) return false;
    const gltf = await gltfLoader.parseAsync(await res.arrayBuffer(), '');
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const isGround = mats.some((m) => m.name.startsWith('terrain_') || m.name.startsWith('road') || m.name === 'dirt_mat');
      o.castShadow = !isGround;
      o.receiveShadow = true;
    });
    world.scene.add(gltf.scene);
    for (const m of world.scene.userData.groundMeshes || []) m.visible = false;
    return true;
  } catch {
    return false;
  }
}
