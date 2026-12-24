import * as THREE from 'three';
import { clamp, nearestRoad, ROAD_NETWORK, surfaceAt, terrainHeight, trackElevation, TRACK, WATER_LEVEL } from './physics.ts';
import { buildWorldData, SPEED_TRAPS, type WorldData, type ScatterItem } from './world.ts';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const UP = new THREE.Vector3(0, 1, 0);

export interface WheelRig { steerG: THREE.Group; spin: THREE.Group; front: boolean; }
export interface CarRig {
  vehicle: THREE.Group;
  body: THREE.Object3D;
  wheels: WheelRig[];
  headlights: THREE.SpotLight[];
  headMat: THREE.MeshStandardMaterial;
  tailMat: THREE.MeshStandardMaterial;
  headMats: THREE.MeshStandardMaterial[];
  tailMats: THREE.MeshStandardMaterial[];
  flame: THREE.Mesh;
  paint: THREE.Material;
}
export interface TimePreset {
  sunDir: THREE.Vector3; sunColor: number; sunIntensity: number;
  hemiSky: number; hemiGround: number; hemiIntensity: number;
  skyTop: number; skyHorizon: number; fog: number; fogDensity: number;
  exposure: number; headlights: number; water: number;
}
export type TimePresetName = 'midday' | 'golden' | 'dusk';
export interface SceneThemeState { sunDir: THREE.Vector3; headlightFactor: number; preset: string; }
export interface ChunkVisual { cx: number; cz: number; root: THREE.Group; near: THREE.Group; far: THREE.Group; }
export interface World3D {
  scene: THREE.Scene;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  skyUniforms: Record<string, THREE.IUniform>;
  clouds: THREE.Group;
  waterMat: THREE.MeshPhysicalMaterial;
  data: WorldData;
  chunkObjs: ChunkVisual[];
  state: SceneThemeState;
  trafficAgents: unknown[];
  updateTraffic: () => void;
  applyTimeOfDay: (name: string) => TimePreset;
  updateChunks: (carX: number, carZ: number, viewRadius: number, lodDistance: number) => void;
  updateSkyAndClouds: (carX: number, carZ: number, dt: number) => void;
}


function mat4(x: number, y: number, z: number, rx: number = 0, ry: number = 0, rz: number = 0, sx: number = 1, sy: number = 1, sz: number = 1): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  m.compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz)
  );
  return m;
}

export function mergeParts(parts: { geo: THREE.BufferGeometry; matrix?: THREE.Matrix4; color: number }[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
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

function pineGeo(far: boolean): THREE.BufferGeometry {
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

function roundTreeGeo(far: boolean): THREE.BufferGeometry {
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

function blossomGeo(far: boolean): THREE.BufferGeometry {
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

function instanced(geo: THREE.BufferGeometry, material: THREE.Material, list: ScatterItem[], colorFn?: (item: ScatterItem, color: THREE.Color, i: number) => void): THREE.InstancedMesh | null {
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
      colorFn(item, color, i);
      mesh.setColorAt(i, color);
    }
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function canvasTexture(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number = 1024, h: number = 160): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function buildCar(carId: string): CarRig {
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

  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, rx: number = 0) => {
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

  const wheels: WheelRig[] = [];
  const makeWheel = (x: number, z: number, front: boolean): WheelRig => {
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
    return { steerG, spin, front };
  };
  makeWheel(-0.84, -1.33, true);
  makeWheel(0.84, -1.33, true);
  makeWheel(-0.84, 1.33, false);
  makeWheel(0.84, 1.33, false);

  const headlights: THREE.SpotLight[] = [];
  for (const x of [-0.55, 0.55]) {
    const spot = new THREE.SpotLight(0xffe9bb, 0, 85, 0.46, 0.55, 1.15);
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

  return { vehicle, body, wheels, headlights, headMat, tailMat, headMats: [headMat], tailMats: [tailMat], flame, paint };
}

export const TIME_PRESETS: Record<TimePresetName, TimePreset> = {
  midday: {
    sunDir: new THREE.Vector3(0.45, 0.9, 0.3).normalize(),
    sunColor: 0xfff3dd, sunIntensity: 3.1,
    hemiSky: 0xbfd9ff, hemiGround: 0x8a7f63, hemiIntensity: 0.85,
    skyTop: 0x2f6fd6, skyHorizon: 0xbfe0f7, fog: 0xc4dcee, fogDensity: 0.00045,
    exposure: 1.05, headlights: 0.5, water: 0x1a6d8c,
  },
  golden: {
    sunDir: new THREE.Vector3(-0.85, 0.28, 0.35).normalize(),
    sunColor: 0xffb45e, sunIntensity: 3.3,
    hemiSky: 0x9db8e8, hemiGround: 0x7d6a4e, hemiIntensity: 0.62,
    skyTop: 0x3a5fa8, skyHorizon: 0xffc98a, fog: 0xe8c493, fogDensity: 0.00058,
    exposure: 1.12, headlights: 0.8, water: 0x2a6d84,
  },
  dusk: {
    sunDir: new THREE.Vector3(-0.95, 0.1, -0.2).normalize(),
    sunColor: 0xfa9a68, sunIntensity: 1.7,
    hemiSky: 0x6d7fb8, hemiGround: 0x453f38, hemiIntensity: 0.62,
    skyTop: 0x2a3a75, skyHorizon: 0xc9845f, fog: 0x655a74, fogDensity: 0.00085,
    exposure: 1.06, headlights: 1, water: 0x1a4a63,
  },
};

export function buildScene3D(): World3D {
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
    sunDirection: { value: new THREE.Vector3(0, 1, 0) },
    sunColor: { value: new THREE.Color(0xffffff) },
    offset: { value: 33 },
    exponent: { value: 0.72 },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(3200, 24, 14),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: 'varying vec3 vWorldPosition; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vWorldPosition = wp.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 sunDirection; uniform vec3 sunColor; uniform float offset; uniform float exponent; varying vec3 vWorldPosition; void main(){ vec3 dir = normalize(vWorldPosition - cameraPosition); float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y; vec3 col = mix(horizonColor, topColor, pow(max(h, 0.0), exponent)); float sd = max(dot(dir, normalize(sunDirection)), 0.0); col += sunColor * (pow(sd, 350.0) * 1.7 + pow(sd, 10.0) * 0.22); gl_FragColor = vec4(col, 1.0); }',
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
    const verts: number[] = [], cols: number[] = [], idx: number[] = [];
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

  const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x1a6d8c, roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.94 });
  {
    const waterGeo = new THREE.PlaneGeometry(2200, 900, 1, 1);
    waterGeo.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.position.set(0, WATER_LEVEL, 720);
    water.receiveShadow = true;
    scene.add(water);
  }

  for (const roadDef of ROAD_NETWORK) {
    const pts = roadDef.points;
    const acrossOff = [-5.5, -3.4, -1.7, 0, 1.7, 3.4, 5.5];
    const verts: number[] = [], cols: number[] = [], idx: number[] = [];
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

  const data = buildWorldData();
  const sceneryMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const treeNearGeos = [pineGeo(false), roundTreeGeo(false), blossomGeo(false)];
  const treeFarGeos = [pineGeo(true), roundTreeGeo(true), blossomGeo(true)];
  const chunkObjs: ChunkVisual[] = [];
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
    const addBoth = (geo: THREE.BufferGeometry, list: ScatterItem[], colorFn?: (item: ScatterItem, color: THREE.Color, i: number) => void) => {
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
    addBoth(sharedGeo.house, chunk.houses, (item, color) => color.setHSL(0.1, 0.25, 0.82 + (item.tint ?? 0) * 0.18));
    addBoth(sharedGeo.tent, chunk.tents);
    root.traverse((o) => { o.matrixAutoUpdate = false; });
    scene.add(root);
    chunkObjs.push({ cx: chunk.cx, cz: chunk.cz, root, near, far });
  }

  const trafficAgents: unknown[] = [];
  function updateTraffic() {}

  const state: SceneThemeState = {
    sunDir: TIME_PRESETS.midday.sunDir.clone(),
    headlightFactor: 0,
    preset: 'midday',
  };

  function applyTimeOfDay(name: string): TimePreset {
    const preset = TIME_PRESETS[name as TimePresetName] ?? TIME_PRESETS.midday;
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
    skyUniforms.sunDirection.value.copy(preset.sunDir);
    skyUniforms.sunColor.value.set(preset.sunColor);
    (scene.fog as THREE.FogExp2).color.set(preset.fog);
    (scene.fog as THREE.FogExp2).density = preset.fogDensity;
    waterMat.color.set(preset.water);
    return preset;
  }

  function updateChunks(carX: number, carZ: number, viewRadius: number, lodDistance: number): void {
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

  function updateSkyAndClouds(carX: number, carZ: number, dt: number): void {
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

async function fetchCarBuffer(carId: string): Promise<ArrayBuffer> {
  if (!carGlbBuffers.has(carId)) {
    const url = new URL(`assets/cars/${carId}.glb`, document.baseURI);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`car glb ${carId} ${res.status}`);
    carGlbBuffers.set(carId, await res.arrayBuffer());
  }
  return carGlbBuffers.get(carId);
}

export async function loadCarGLB(carId: string): Promise<CarRig> {
  const buffer = await fetchCarBuffer(carId);
  const gltf = await gltfLoader.parseAsync(buffer, '');
  const root = gltf.scene;
  const vehicle = new THREE.Group();
  const body = new THREE.Group();
  vehicle.add(body);
  const orient = new THREE.Group();
  orient.add(root);
  body.add(orient);
  const named: Record<string, THREE.Object3D> = {};
  root.traverse((o) => { named[o.name] = o; });
  const wpos = (name: string): THREE.Vector3 => {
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
  let headMat: THREE.MeshStandardMaterial | null = null;
  let tailMat: THREE.MeshStandardMaterial | null = null;
  let paint: THREE.MeshStandardMaterial | null = null;
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = true;
    const mesh = o as THREE.Mesh;
    const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.Material[];
    let needsUv = false;
    for (const m of mats) {
      const sm = m as THREE.MeshStandardMaterial; if (sm.map || sm.normalMap || sm.roughnessMap || sm.metalnessMap) needsUv = true;
      const n = (m.name || '').toLowerCase();
      if (!headMat && /drl|headlight|headlamp/.test(n)) headMat = m as THREE.MeshStandardMaterial;
      else if (!tailMat && /ruby|taillight|tail lamp|light guide/.test(n)) tailMat = m as THREE.MeshStandardMaterial;
      else if (!paint && /(race|paint|livery)/.test(n)) paint = m as THREE.MeshStandardMaterial;
    }
    if (needsUv && !mesh.geometry.attributes.uv) {
      const count = mesh.geometry.attributes.position.count;
      mesh.geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    if (/light|lens|drl/.test((o.name || '').toLowerCase())) o.castShadow = false;
  });
  vehicle.updateMatrixWorld(true);
  const wheels: WheelRig[] = [];
  const wheelDefs = [
    ['FL', true],
    ['FR', true],
    ['RL', false],
    ['RR', false],
  ];
  for (const [tag, front] of wheelDefs as [string, boolean][]) {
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
  const headlights: THREE.SpotLight[] = [];
  for (const s of [-1, 1]) {
    const x = s * trackHalf * 0.62;
    const spot = new THREE.SpotLight(0xffe9bb, 0, 85, 0.46, 0.55, 1.15);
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
  const headMats: THREE.MeshStandardMaterial[] = [];
  const tailMats: THREE.MeshStandardMaterial[] = [];
  if (headMat) {
    (headMat as THREE.MeshStandardMaterial).emissive = new THREE.Color(0xffdf9e);
    headMats.push(headMat);
  } else {
    headMat = new THREE.MeshStandardMaterial({ color: 0xfff2cf, emissive: 0xffdf9e, emissiveIntensity: 1.2, roughness: 0.25, metalness: 0.1 });
    headMats.push(headMat);
    for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.05), headMat);
      lens.position.set(s * trackHalf * 0.62, 0.66, noseZ - 0.02);
      lens.castShadow = false;
      vehicle.add(lens);
    }
  }
  if (tailMat) {
    (tailMat as THREE.MeshStandardMaterial).emissive = new THREE.Color(0xff2233);
    tailMats.push(tailMat);
  } else {
    tailMat = new THREE.MeshStandardMaterial({ color: 0x7d1220, emissive: 0xd81f35, emissiveIntensity: 1.2, roughness: 0.3, metalness: 0.1 });
    tailMats.push(tailMat);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(trackHalf * 1.72, 0.11, 0.05), tailMat);
    bar.position.set(0, 0.72, rearZ + 0.02);
    bar.castShadow = false;
    vehicle.add(bar);
  }
  if (!paint) paint = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4 });
  if (paint && !(paint instanceof THREE.MeshPhysicalMaterial)) {
    const phys = new THREE.MeshPhysicalMaterial({
      color: paint.color, map: paint.map, roughnessMap: paint.roughnessMap,
      metalnessMap: paint.metalnessMap, normalMap: paint.normalMap,
      roughness: paint.roughness, metalness: paint.metalness,
      clearcoat: 1.0, clearcoatRoughness: 0.08, envMapIntensity: 1.25,
    });
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mesh = o as THREE.Mesh;
      if (Array.isArray(mesh.material)) mesh.material = mesh.material.map((m) => (m === paint ? phys : m));
      else if (mesh.material === paint) mesh.material = phys;
    });
    paint = phys;
  }
  return { vehicle, body, wheels, headlights, headMat, tailMat, headMats, tailMats, flame, paint };
}

export async function loadMapGLB(world: World3D): Promise<boolean> {
  try {
    const url = new URL('assets/map.glb', document.baseURI);
    const res = await fetch(url);
    if (!res.ok) return false;
    const gltf = await gltfLoader.parseAsync(await res.arrayBuffer(), '');
    gltf.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mesh = o as THREE.Mesh;
      const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.Material[];
      const isGround = mats.some((m) => m.name.startsWith('terrain_') || m.name.startsWith('road') || m.name === 'dirt_mat');
      if (isGround) for (const m of mats) { const sm = m as THREE.MeshStandardMaterial; if (sm.map) { sm.bumpMap = sm.map; sm.bumpScale = 0.6; } }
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
