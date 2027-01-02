import * as THREE from 'three';
import { TAU, clamp, lerp, smoothstep, fbm2, mulberry32, radialTexture, glowSprite } from './util.js';

export const WATER_LEVEL = 0.15;
export const ARENA_RADIUS = 26;

const SKY_NIGHT = {
  top: new THREE.Color(0x0a1030),
  horizon: new THREE.Color(0x274a5e),
  fog: new THREE.Color(0x1b3446),
  deep: new THREE.Color(0x0a1c28),
};

const SKY_DAWN = {
  top: new THREE.Color(0x2a3a6e),
  horizon: new THREE.Color(0xf0a878),
  fog: new THREE.Color(0xd98f6a),
  deep: new THREE.Color(0x2a3a4a),
};

export function groundHeight(x, z) {
  const r = Math.hypot(x, z);
  let h = 0;
  h += 0.3 * smoothstep(30, 26, r);
  h += 0.6 * smoothstep(22, 18, r);
  h += 0.6 * smoothstep(12, 9, r);
  h += 0.28 * smoothstep(7.5, 6.9, r);
  h += 0.28 * smoothstep(5.9, 5.3, r);
  h += 0.28 * smoothstep(4.3, 3.7, r);
  const detail = smoothstep(9, 15, r);
  h += (0.24 * fbm2(x * 0.12, z * 0.12, 4) + 0.07 * fbm2(x * 0.45, z * 0.45, 3)) * detail;
  for (const pool of POOLS) {
    const distance = Math.hypot(x - pool.x, z - pool.z);
    h -= pool.depth * smoothstep(pool.radius, pool.radius * 0.3, distance);
  }
  h -= 4.5 * smoothstep(28, 34, r);
  return h;
}

const POOLS = [
  { x: 9, z: 8, radius: 3.8, depth: 1.5 },
  { x: -6, z: -12, radius: 4.2, depth: 1.6 },
  { x: 13, z: -3, radius: 3.4, depth: 1.4 },
];

function makeStarTexture(width = 1024, height = 512) {
  const random = mulberry32(1234);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 70; i += 1) {
    const x = random() * width;
    const y = height * 0.12 + random() * height * 0.5 + Math.sin(x * 0.02) * 40;
    const radius = 30 + random() * 90;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, 'rgba(120,140,190,0.10)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  for (let i = 0; i < 2400; i += 1) {
    const x = random() * width;
    const y = random() * height * 0.62;
    const radius = random() < 0.93 ? 0.5 + random() * 0.7 : 1.1 + random() * 1.1;
    const alpha = 0.25 + random() * 0.75;
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

function makeBeamTexture(width = 64, height = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(width, height);
  for (let y = 0; y < height; y += 1) {
    const vertical = Math.pow(y / (height - 1), 1.6);
    for (let x = 0; x < width; x += 1) {
      const u = (x / (width - 1)) * 2 - 1;
      const alpha = vertical * Math.exp(-u * u * 6);
      const i = (y * width + x) * 4;
      image.data[i] = 255;
      image.data[i + 1] = 255;
      image.data[i + 2] = 255;
      image.data[i + 3] = Math.min(255, alpha * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeStoneTexture(size = 512) {
  const random = mulberry32(99);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const broad = fbm2(x * 0.035, y * 0.035, 5) * 0.5 + 0.5;
      const grain = fbm2(x * 0.42 + 50, y * 0.42, 3) * 0.5 + 0.5;
      const value = clamp(0.5 + broad * 0.32 + grain * 0.22, 0, 1) * 255;
      const i = (y * size + x) * 4;
      image.data[i] = value;
      image.data[i + 1] = value;
      image.data[i + 2] = value;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  ctx.strokeStyle = 'rgba(18,22,26,0.45)';
  for (let i = 0; i < 30; i += 1) {
    let x = random() * size;
    let y = random() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let step = 0; step < 6; step += 1) {
      x += (random() - 0.5) * 90;
      y += (random() - 0.5) * 90;
      ctx.lineTo(x, y);
    }
    ctx.lineWidth = 0.6 + random() * 1.5;
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

const SKY_VERT = `
varying vec3 vDir;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vDir = normalize(world.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const SKY_FRAG = `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSea;
uniform vec3 uMoonDir;
uniform float uTime;
uniform float uDawn;
varying vec3 vDir;

uniform sampler2D uStars;

void main() {
  vec3 dir = normalize(vDir);
  float up = clamp(dir.y, -1.0, 1.0);
  vec3 col = mix(uHorizon, uTop, pow(clamp(up, 0.0, 1.0), 0.55));
  col = mix(col, uSea, smoothstep(0.02, -0.12, up));
  vec2 starUv = vec2(atan(dir.z, dir.x) * 0.15915494 + 0.5, asin(clamp(dir.y, -1.0, 1.0)) * 0.31830989 + 0.5);
  vec3 stars = texture2D(uStars, starUv).rgb;
  float twinkle = 0.82 + 0.18 * sin(uTime * 2.1 + starUv.x * 60.0);
  col += stars * twinkle * smoothstep(0.0, 0.25, up) * (1.0 - uDawn) * 1.5;
  float moon = max(dot(dir, normalize(uMoonDir)), 0.0);
  col += vec3(0.9, 0.94, 1.0) * smoothstep(0.9996, 0.9998, moon) * 3.0 * (1.0 - uDawn * 0.7);
  col += vec3(0.35, 0.45, 0.7) * pow(moon, 120.0) * 0.35 * (1.0 - uDawn * 0.6);
  col += vec3(0.2, 0.3, 0.5) * pow(moon, 40.0) * 0.14 * (1.0 - uDawn * 0.6);
  col += vec3(1.0, 0.55, 0.25) * pow(max(dot(dir, normalize(vec3(-0.6, 0.12, -0.8))), 0.0), 6.0) * uDawn * 0.55;
  gl_FragColor = vec4(col, 1.0);
}
`;

const WATER_VERT = `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const WATER_FRAG = `
uniform float uTime;
uniform vec3 uMoonDir;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uDeep;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uBrazierPos[3];
uniform vec3 uBrazierColor[3];
uniform float uBrazierLit[3];
varying vec3 vWorld;

vec2 waveGrad(vec2 p, vec2 dir, float freq, float amp, float speed) {
  float phase = dot(p, dir) * freq + uTime * speed;
  return dir * (amp * freq * cos(phase));
}

void main() {
  vec2 p = vWorld.xz;
  vec2 grad = vec2(0.0);
  grad += waveGrad(p, normalize(vec2(1.0, 0.35)), 0.85, 0.055, 1.1);
  grad += waveGrad(p, normalize(vec2(-0.45, 1.0)), 1.6, 0.03, 1.7);
  grad += waveGrad(p, normalize(vec2(0.7, -0.85)), 3.2, 0.014, 2.4);
  vec3 n = normalize(vec3(-grad.x, 1.0, -grad.y));
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
  vec3 reflected = reflect(-viewDir, n);
  vec3 sky = mix(uSkyHorizon, uSkyTop, clamp(reflected.y * 1.5, 0.0, 1.0));
  vec3 color = mix(uDeep, sky, clamp(0.32 + fres * 0.68, 0.0, 1.0));
  float spec = pow(max(dot(reflected, normalize(uMoonDir)), 0.0), 90.0);
  color += vec3(0.7, 0.8, 1.0) * spec * 1.8;
  for (int i = 0; i < 3; i++) {
    float d = distance(vWorld.xz, uBrazierPos[i].xz);
    float glow = uBrazierLit[i] * exp(-d * d * 0.085);
    float ripple = 0.72 + 0.28 * sin(d * 2.6 - uTime * 2.2);
    color += uBrazierColor[i] * glow * ripple * 1.15;
  }
  float depth = distance(cameraPosition, vWorld);
  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * depth * depth);
  color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));
  gl_FragColor = vec4(color, 1.0);
}
`;

const MIST_VERT = `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const MIST_FRAG = `
uniform float uTime;
uniform vec3 uColor;
uniform float uOpacity;
uniform float uSpeed;
uniform float uScale;
varying vec3 vWorld;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < OCTAVES; i++) {
    v += a * noise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 p = vWorld.xz * uScale + vec2(uTime * uSpeed, uTime * uSpeed * 0.35);
  float n = fbm(p);
  float edge = 1.0 - smoothstep(30.0, 90.0, length(vWorld.xz));
  float nearFade = smoothstep(5.0, 22.0, distance(cameraPosition, vWorld));
  float alpha = smoothstep(0.42, 0.85, n) * uOpacity * edge * nearFade;
  gl_FragColor = vec4(uColor, alpha);
}
`;

const PARTICLE_VERT = `
uniform float uTime;
uniform float uSize;
uniform float uRise;
uniform float uSpread;
attribute float aSeed;
varying float vAlpha;
void main() {
  vec3 p = position;
  float t = uTime * (0.4 + aSeed * 0.8);
  p.x += sin(t * 1.7 + aSeed * 20.0) * uSpread;
  p.z += cos(t * 1.3 + aSeed * 13.0) * uSpread;
  p.y += mod(uTime * uRise * (0.5 + aSeed) + aSeed * 7.0, uRise * 3.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (240.0 / max(-mv.z, 0.1)) * (0.6 + aSeed * 0.8);
  vAlpha = 0.35 + 0.65 * aSeed;
}
`;

const PARTICLE_FRAG = `
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;
void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  float a = smoothstep(0.5, 0.0, d);
  a *= a;
  gl_FragColor = vec4(uColor, a * vAlpha * uOpacity);
}
`;

const FLAME_VERT = `
uniform float uTime;
uniform float uLit;
attribute float aSeed;
varying float vAlpha;
void main() {
  vec3 p = position;
  float life = fract(uTime * (0.55 + aSeed * 0.5) + aSeed);
  p.y += life * (1.6 + aSeed * 1.4);
  float radius = (1.0 - life) * (0.25 + aSeed * 0.35);
  float angle = aSeed * 40.0 + uTime * (1.5 + aSeed);
  p.x += cos(angle) * radius;
  p.z += sin(angle) * radius;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (0.25 + aSeed * 0.45) * uLit * (240.0 / max(-mv.z, 0.1)) * (1.0 - life * 0.5);
  vAlpha = (1.0 - life) * uLit;
}
`;

const FLAME_FRAG = `
uniform vec3 uColorA;
uniform vec3 uColorB;
varying float vAlpha;
void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  float a = smoothstep(0.5, 0.05, d);
  vec3 col = mix(uColorB, uColorA, a);
  gl_FragColor = vec4(col, a * vAlpha * 0.75);
}
`;

const COLUMN_VERT = `
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const COLUMN_FRAG = `
uniform float uTime;
uniform float uOpacity;
uniform vec3 uColor;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  float vertical = pow(1.0 - vUv.y, 1.4);
  float bands = 0.75 + 0.25 * sin(vWorld.y * 1.6 - uTime * 3.0 + vUv.x * 20.0);
  float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
  float a = vertical * bands * (0.35 + 0.65 * edge) * uOpacity;
  gl_FragColor = vec4(uColor, a);
}
`;

function makeParticleSystem({ count, color, size, rise, spread, opacity, seed = 1, area = 30, height = 16, baseY = 0 }) {
  const random = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const angle = random() * TAU;
    const radius = Math.sqrt(random()) * area;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = baseY + random() * height;
    positions[i * 3 + 2] = Math.sin(angle) * radius;
    seeds[i] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: size },
      uRise: { value: rise },
      uSpread: { value: spread },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
    },
    vertexShader: PARTICLE_VERT,
    fragmentShader: PARTICLE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

function makeFlame(count, seed) {
  const random = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const angle = random() * TAU;
    const radius = random() * 0.35;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = random() * 0.2;
    positions[i * 3 + 2] = Math.sin(angle) * radius;
    seeds[i] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uLit: { value: 0 },
      uColorA: { value: new THREE.Color(0xfff0b0) },
      uColorB: { value: new THREE.Color(0xff5a1e) },
    },
    vertexShader: FLAME_VERT,
    fragmentShader: FLAME_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

export function createWorld(scene, quality = 'high') {
  const random = mulberry32(20260102);
  const world = {
    colliders: [],
    braziers: [],
    motes: [],
    mood: 0,
    time: 0,
  };

  const skyUniforms = {
    uTop: { value: SKY_NIGHT.top.clone() },
    uHorizon: { value: SKY_NIGHT.horizon.clone() },
    uSea: { value: new THREE.Color(0x061019) },
    uMoonDir: { value: new THREE.Vector3(-0.45, 0.42, -0.79).normalize() },
    uTime: { value: 0 },
    uDawn: { value: 0 },
    uStars: { value: makeStarTexture() },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(420, 32, 20),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true,
      fog: false,
    }),
  );
  sky.renderOrder = 999;
  sky.frustumCulled = false;
  scene.add(sky);
  world.sky = sky;

  scene.fog = new THREE.FogExp2(SKY_NIGHT.fog.getHex(), 0.021);

  const hemi = new THREE.HemisphereLight(0x35507a, 0x0a1018, 0.38);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0x9fb8ff, 1.15);
  moon.position.copy(skyUniforms.uMoonDir.value).multiplyScalar(60);
  moon.castShadow = quality !== 'low';
  if (moon.castShadow) {
    moon.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
    moon.shadow.camera.left = -34;
    moon.shadow.camera.right = 34;
    moon.shadow.camera.top = 34;
    moon.shadow.camera.bottom = -34;
    moon.shadow.camera.near = 1;
    moon.shadow.camera.far = 140;
    moon.shadow.bias = -0.0012;
    moon.shadow.normalBias = 0.04;
  }
  scene.add(moon);
  world.moon = moon;
  world.hemi = hemi;

  const stoneTexture = makeStoneTexture();
  const terrainMap = stoneTexture.clone();
  terrainMap.repeat.set(14, 14);
  terrainMap.colorSpace = THREE.SRGBColorSpace;
  terrainMap.needsUpdate = true;
  const terrainBump = stoneTexture.clone();
  terrainBump.repeat.set(14, 14);
  terrainBump.needsUpdate = true;

  const terrainSegments = quality === 'low' ? 96 : 180;
  const terrainGeometry = new THREE.PlaneGeometry(76, 76, terrainSegments, terrainSegments);
  terrainGeometry.rotateX(-Math.PI / 2);
  const pos = terrainGeometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const stoneLow = new THREE.Color(0x1a232b);
  const stoneMid = new THREE.Color(0x39454f);
  const stoneHigh = new THREE.Color(0x4d5a63);
  const moss = new THREE.Color(0x2c4034);
  const sand = new THREE.Color(0x4a4636);
  const tmpColor = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = groundHeight(x, z);
    pos.setY(i, h);
    const n = fbm2(x * 0.3 + 11, z * 0.3 - 7, 3) * 0.5 + 0.5;
    if (h < WATER_LEVEL + 0.25) {
      tmpColor.copy(stoneLow).lerp(sand, clamp((h + 1.5) / 2.2, 0, 1) * 0.5);
    } else if (h < 1.2) {
      tmpColor.copy(stoneLow).lerp(stoneMid, smoothstep(WATER_LEVEL, 1.2, h));
      tmpColor.lerp(sand, clamp(1 - Math.abs(h - WATER_LEVEL - 0.2) * 3, 0, 1) * 0.35);
    } else {
      tmpColor.copy(stoneMid).lerp(stoneHigh, smoothstep(1.2, 3.2, h));
      tmpColor.lerp(moss, clamp(n - 0.45, 0, 1) * 0.8 * smoothstep(1.0, 2.0, h));
    }
    const shade = 0.85 + n * 0.3;
    colors[i * 3] = tmpColor.r * shade;
    colors[i * 3 + 1] = tmpColor.g * shade;
    colors[i * 3 + 2] = tmpColor.b * shade;
  }
  terrainGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeometry.computeVertexNormals();
  const terrain = new THREE.Mesh(
    terrainGeometry,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: terrainMap,
      bumpMap: quality === 'low' ? null : terrainBump,
      bumpScale: 0.4,
      roughness: 0.8,
      metalness: 0.08,
    }),
  );
  terrain.receiveShadow = quality !== 'low';
  scene.add(terrain);
  world.terrain = terrain;

  const brazierPositions = [0, 1, 2].map((i) => {
    const angle = (Math.PI / 2) + (i * TAU) / 3;
    return new THREE.Vector3(Math.cos(angle) * 13.5, 0, Math.sin(angle) * 13.5);
  });
  for (const p of brazierPositions) p.y = groundHeight(p.x, p.z);

  const waterUniforms = {
    uTime: { value: 0 },
    uMoonDir: { value: skyUniforms.uMoonDir.value.clone() },
    uSkyTop: { value: SKY_NIGHT.top.clone() },
    uSkyHorizon: { value: SKY_NIGHT.horizon.clone() },
    uDeep: { value: SKY_NIGHT.deep.clone() },
    uFogColor: { value: SKY_NIGHT.fog.clone() },
    uFogDensity: { value: 0.021 },
    uBrazierPos: { value: brazierPositions.map((p) => p.clone()) },
    uBrazierColor: { value: [new THREE.Color(0xff8a3c), new THREE.Color(0xff8a3c), new THREE.Color(0xff8a3c)] },
    uBrazierLit: { value: [0, 0, 0] },
  };
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900, 1, 1),
    new THREE.ShaderMaterial({
      uniforms: waterUniforms,
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = WATER_LEVEL;
  scene.add(water);
  world.water = water;

  const mistLayers = [];
  const mistCount = quality === 'low' ? 1 : 2;
  for (let i = 0; i < mistCount; i += 1) {
    const mist = new THREE.Mesh(
      new THREE.PlaneGeometry(220, 220),
      new THREE.ShaderMaterial({
        defines: { OCTAVES: quality === 'low' ? 3 : 5 },
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(0x6f93ad) },
          uOpacity: { value: i === 0 ? 0.16 : 0.1 },
          uSpeed: { value: 0.35 + i * 0.25 },
          uScale: { value: 0.035 + i * 0.02 },
        },
        vertexShader: MIST_VERT,
        fragmentShader: MIST_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    mist.rotation.x = -Math.PI / 2;
    mist.position.y = 0.55 + i * 1.1;
    scene.add(mist);
    mistLayers.push(mist);
  }

  const columnMap = stoneTexture.clone();
  columnMap.repeat.set(2, 2);
  columnMap.colorSpace = THREE.SRGBColorSpace;
  columnMap.needsUpdate = true;
  const stoneMaterial = new THREE.MeshStandardMaterial({ color: 0x8a97a3, roughness: 0.9, metalness: 0.06, map: columnMap, bumpMap: columnMap, bumpScale: 0.25 });
  const darkStoneMaterial = new THREE.MeshStandardMaterial({ color: 0x4a555f, roughness: 0.94, metalness: 0.05, map: columnMap, bumpMap: columnMap, bumpScale: 0.2 });

  const columnAngles = [0.35, 0.95, 1.75, 2.5, 3.2, 3.85, 4.5, 5.15, 5.75];
  columnAngles.forEach((angle, index) => {
    const radius = index % 2 === 0 ? 17.5 : 23.5;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const baseY = groundHeight(x, z);
    const group = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 1.7), darkStoneMaterial);
    plinth.position.y = 0.2;
    group.add(plinth);
    const broken = random() > 0.45;
    const height = broken ? 1.6 + random() * 2.4 : 4.2 + random() * 2.6;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.62, height, 12, 1), stoneMaterial);
    shaft.position.y = 0.45 + height / 2;
    shaft.rotation.z = (random() - 0.5) * (broken ? 0.22 : 0.06);
    group.add(shaft);
    if (!broken) {
      const capital = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 1.5), darkStoneMaterial);
      capital.position.y = 0.45 + height + 0.2;
      group.add(capital);
    }
    group.position.set(x, baseY - 0.1, z);
    group.rotation.y = random() * TAU;
    group.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = quality !== 'low';
        o.receiveShadow = quality !== 'low';
      }
    });
    scene.add(group);
    world.colliders.push({ x, z, r: 0.95 });
  });

  for (let i = 0; i < 7; i += 1) {
    const angle = random() * TAU;
    const radius = 19 + random() * 7;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const length = 2.4 + random() * 2.6;
    const fallen = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, length, 10), stoneMaterial);
    fallen.rotation.set(Math.PI / 2, 0, random() * TAU);
    fallen.position.set(x, groundHeight(x, z) + 0.45, z);
    fallen.castShadow = quality !== 'low';
    fallen.receiveShadow = quality !== 'low';
    scene.add(fallen);
  }

  for (let i = 0; i < 26; i += 1) {
    const angle = random() * TAU;
    const radius = 8 + random() * 20;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const size = 0.25 + random() * 0.7;
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), darkStoneMaterial);
    rock.position.set(x, groundHeight(x, z) + size * 0.35, z);
    rock.rotation.set(random() * TAU, random() * TAU, random() * TAU);
    rock.scale.y = 0.6 + random() * 0.5;
    rock.castShadow = quality !== 'low';
    rock.receiveShadow = quality !== 'low';
    scene.add(rock);
    if (size > 0.6) world.colliders.push({ x, z, r: size * 0.8 });
  }

  for (let i = 0; i < 5; i += 1) {
    const start = (i / 5) * TAU + 0.2;
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(31, 31.6, 3.4, 20, 1, true, start, 0.62),
      new THREE.MeshStandardMaterial({ color: 0x333f49, roughness: 0.95, side: THREE.DoubleSide }),
    );
    wall.position.y = 0.6;
    wall.receiveShadow = quality !== 'low';
    scene.add(wall);
  }

  const altarY = 2.34;
  const altar = new THREE.Group();
  const stepDefs = [
    { r: 7.2, y: 1.64 },
    { r: 5.6, y: 1.92 },
    { r: 4.0, y: 2.2 },
  ];
  for (const step of stepDefs) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(step.r, step.r + 0.18, 0.28, 48), stoneMaterial);
    mesh.position.y = step.y;
    mesh.receiveShadow = quality !== 'low';
    mesh.castShadow = quality !== 'low';
    altar.add(mesh);
  }
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.4, 0.5, 40), darkStoneMaterial);
  dais.position.y = altarY + 0.1;
  dais.receiveShadow = quality !== 'low';
  altar.add(dais);
  const runeRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 0.06, 8, 64),
    new THREE.MeshStandardMaterial({ color: 0x223038, emissive: 0x2a6f8a, emissiveIntensity: 0.4, roughness: 0.4, metalness: 0.6 }),
  );
  runeRing.rotation.x = -Math.PI / 2;
  runeRing.position.y = altarY + 0.36;
  altar.add(runeRing);
  world.altarRing = runeRing;

  const ringGlow = new THREE.Mesh(
    new THREE.RingGeometry(6.6, 7.0, 64),
    new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
  );
  ringGlow.rotation.x = -Math.PI / 2;
  ringGlow.position.y = WATER_LEVEL + 0.06;
  altar.add(ringGlow);
  world.altarRingGlow = ringGlow;

  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.2, 1.1), stoneMaterial);
    pillar.position.set(side * 3.6, altarY + 3.1, 0);
    pillar.castShadow = quality !== 'low';
    pillar.receiveShadow = quality !== 'low';
    altar.add(pillar);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.55, 10, 28, Math.PI), stoneMaterial);
  arch.position.y = altarY + 6.2;
  arch.castShadow = quality !== 'low';
  altar.add(arch);

  const bellProfile = [
    [0.0, 2.6], [0.32, 2.55], [0.46, 2.3], [0.58, 1.9], [0.72, 1.4], [0.92, 0.8],
    [1.22, 0.35], [1.48, 0.14], [1.52, 0.0], [1.36, 0.0], [1.16, 0.26], [0.86, 0.74],
    [0.66, 1.34], [0.52, 1.9], [0.36, 2.2], [0.0, 2.25],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const bellMaterial = new THREE.MeshStandardMaterial({ color: 0x9a7c42, metalness: 0.9, roughness: 0.28, emissive: 0x000000, envMapIntensity: 2.4 });
  const metalMaterials = [bellMaterial];
  const bell = new THREE.Mesh(new THREE.LatheGeometry(bellProfile, 40), bellMaterial);
  const bellGroup = new THREE.Group();
  bell.position.y = -2.6;
  bell.castShadow = quality !== 'low';
  bellGroup.add(bell);
  const bellRunes = new THREE.Mesh(
    new THREE.TorusGeometry(1.5, 0.035, 8, 48),
    new THREE.MeshStandardMaterial({ color: 0x4a3a20, emissive: 0xffb347, emissiveIntensity: 0, roughness: 0.6, metalness: 0.3 }),
  );
  bellRunes.rotation.x = Math.PI / 2;
  bellRunes.position.y = -2.5;
  bellGroup.add(bellRunes);
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshStandardMaterial({ color: 0x2a2418, metalness: 0.8, roughness: 0.4 }));
  clapper.position.y = -2.2;
  bellGroup.add(clapper);
  bellGroup.position.set(0, altarY + 5.9, 0);
  altar.add(bellGroup);
  metalMaterials.push(bellRunes.material, clapper.material, runeRing.material);
  world.metalMaterials = metalMaterials;
  world.bell = { group: bellGroup, material: bellMaterial, runes: bellRunes, swing: 0, toll: 0 };
  scene.add(altar);
  world.altar = { group: altar, position: new THREE.Vector3(0, altarY, 0), radius: 7, y: altarY };

  const glowTexture = radialTexture(128);
  world.glowTexture = glowTexture;
  const beamTexture = makeBeamTexture();

  const brazierBowlMaterial = new THREE.MeshStandardMaterial({ color: 0x3a3128, metalness: 0.75, roughness: 0.45 });
  metalMaterials.push(brazierBowlMaterial);
  brazierPositions.forEach((position, index) => {
    const group = new THREE.Group();
    group.position.copy(position);
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 1.5, 12), darkStoneMaterial);
    pedestal.position.y = 0.75;
    pedestal.castShadow = quality !== 'low';
    group.add(pedestal);
    const bowlProfile = [
      [0.0, 0.0], [0.35, 0.02], [0.62, 0.16], [0.78, 0.42], [0.84, 0.6],
      [0.74, 0.6], [0.66, 0.4], [0.5, 0.22], [0.0, 0.18],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlProfile, 24), brazierBowlMaterial);
    bowl.position.y = 1.5;
    bowl.castShadow = quality !== 'low';
    group.add(bowl);
    const ember = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 24),
      new THREE.MeshBasicMaterial({ color: 0x2a1a10 }),
    );
    ember.rotation.x = -Math.PI / 2;
    ember.position.y = 1.62;
    group.add(ember);
    const flame = makeFlame(70, 100 + index);
    flame.position.y = 1.6;
    group.add(flame);
    const light = new THREE.PointLight(0xff9a4a, 0, 20, 1.8);
    light.position.y = 2.4;
    const halo = glowSprite(0xffa050, 4.0, glowTexture);
    halo.position.y = 2.1;
    halo.material.opacity = 0;
    group.add(halo);
    const groundGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshBasicMaterial({ map: glowTexture, color: 0xff8a3c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    groundGlow.rotation.x = -Math.PI / 2;
    groundGlow.position.y = 0.12;
    group.add(groundGlow);
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial({
      map: beamTexture,
      color: 0xffc98a,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    beacon.scale.set(1.8, 18, 1);
    beacon.position.y = 10;
    group.add(beacon);
    scene.add(group);
    const brazier = {
      index,
      group,
      position: position.clone().setY(position.y + 1.7),
      basePosition: position.clone(),
      lit: false,
      light,
      flame,
      halo,
      ember,
      groundGlow,
      beacon,
      setLit(value) {
        this.lit = value;
        waterUniforms.uBrazierLit.value[index] = value ? 1 : 0;
        if (value && !light.parent) group.add(light);
        if (!value && light.parent) group.remove(light);
      },
    };
    world.braziers.push(brazier);
    world.colliders.push({ x: position.x, z: position.z, r: 0.75 });
  });

  const motePositions = [
    { angle: 0.5, radius: 22 },
    { angle: 2.6, radius: 23 },
    { angle: 4.4, radius: 21 },
  ];
  motePositions.forEach((def, index) => {
    const x = Math.cos(def.angle) * def.radius;
    const z = Math.sin(def.angle) * def.radius;
    const group = new THREE.Group();
    group.position.set(x, Math.max(groundHeight(x, z), WATER_LEVEL) + 1.6, z);
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.28, 1),
      new THREE.MeshBasicMaterial({ color: 0xfff3c4 }),
    );
    group.add(core);
    const halo = glowSprite(0xffd27a, 3.4, glowTexture);
    group.add(halo);
    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.02, 6, 32),
      new THREE.MeshBasicMaterial({ color: 0xffe6a8, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending }),
    );
    orbit.rotation.x = Math.PI / 2.4;
    group.add(orbit);
    scene.add(group);
    world.motes.push({
      index,
      group,
      core,
      halo,
      orbit,
      active: true,
      baseY: group.position.y,
      position: group.position.clone(),
    });
  });

  const dust = makeParticleSystem({ count: quality === 'low' ? 320 : 750, color: 0x9fc4e8, size: 0.32, rise: 0.5, spread: 0.9, opacity: 0.32, seed: 5, area: 32, height: 14, baseY: 0.4 });
  scene.add(dust);
  const fireflies = makeParticleSystem({ count: quality === 'low' ? 50 : 110, color: 0x9fffd8, size: 0.5, rise: 0.12, spread: 1.6, opacity: 0.4, seed: 9, area: 27, height: 3.5, baseY: 0.5 });
  scene.add(fireflies);
  world.dust = dust;
  world.fireflies = fireflies;

  const columnMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(0xffe0a8) },
    },
    vertexShader: COLUMN_VERT,
    fragmentShader: COLUMN_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const lightColumn = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.2, 90, 32, 1, true), columnMaterial);
  lightColumn.position.set(0, 40, 0);
  lightColumn.visible = false;
  scene.add(lightColumn);
  world.lightColumn = lightColumn;

  const shockwave = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.25, 96),
    new THREE.MeshBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
  );
  shockwave.rotation.x = -Math.PI / 2;
  shockwave.position.y = WATER_LEVEL + 0.1;
  scene.add(shockwave);
  world.shockwave = shockwave;

  world.setMood = (value) => {
    world.mood = clamp(value, 0, 1);
    const t = world.mood;
    skyUniforms.uTop.value.copy(SKY_NIGHT.top).lerp(SKY_DAWN.top, t);
    skyUniforms.uHorizon.value.copy(SKY_NIGHT.horizon).lerp(SKY_DAWN.horizon, t);
    skyUniforms.uDawn.value = t;
    waterUniforms.uSkyTop.value.copy(SKY_NIGHT.top).lerp(SKY_DAWN.top, t);
    waterUniforms.uSkyHorizon.value.copy(SKY_NIGHT.horizon).lerp(SKY_DAWN.horizon, t);
    waterUniforms.uDeep.value.copy(SKY_NIGHT.deep).lerp(SKY_DAWN.deep, t);
    waterUniforms.uFogColor.value.copy(SKY_NIGHT.fog).lerp(SKY_DAWN.fog, t);
    scene.fog.color.copy(SKY_NIGHT.fog).lerp(SKY_DAWN.fog, t);
    scene.fog.density = lerp(0.021, 0.012, t);
    waterUniforms.uFogDensity.value = scene.fog.density;
    hemi.intensity = lerp(0.38, 1.15, t);
    hemi.color.setHex(0x35507a).lerp(new THREE.Color(0xffc9a0), t);
    moon.intensity = lerp(1.45, 0.5, t);
    for (const mist of mistLayers) mist.material.uniforms.uColor.value.setHex(0x6f93ad).lerp(new THREE.Color(0xffc9a0), t);
  };

  world.triggerFinale = () => {
    world.lightColumn.visible = true;
    world.shockwave.material.opacity = 1;
    world.shockwave.scale.setScalar(1);
    world.bell.toll = 1;
  };

  world.update = (dt, elapsed, state = {}) => {
    world.time = elapsed;
    skyUniforms.uTime.value = elapsed;
    waterUniforms.uTime.value = elapsed;
    dust.material.uniforms.uTime.value = elapsed;
    fireflies.material.uniforms.uTime.value = elapsed;
    for (let i = 0; i < mistLayers.length; i += 1) mistLayers[i].material.uniforms.uTime.value = elapsed + i * 40;
    for (const brazier of world.braziers) {
      brazier.flame.material.uniforms.uTime.value = elapsed;
      const target = brazier.lit ? 1 : 0;
      const uniforms = brazier.flame.material.uniforms;
      uniforms.uLit.value = lerp(uniforms.uLit.value, target, 1 - Math.exp(-4 * dt));
      brazier.light.intensity = lerp(brazier.light.intensity, brazier.lit ? 10 : 0, 1 - Math.exp(-3 * dt));
      brazier.halo.material.opacity = lerp(brazier.halo.material.opacity, brazier.lit ? 0.45 : 0, 1 - Math.exp(-3 * dt));
      brazier.groundGlow.material.opacity = lerp(brazier.groundGlow.material.opacity, brazier.lit ? 0.22 : 0, 1 - Math.exp(-3 * dt));
      brazier.ember.material.color.setHex(brazier.lit ? 0xffb060 : 0x2a1a10);
      brazier.beacon.visible = !brazier.lit;
      brazier.beacon.material.opacity = 0.3 + 0.12 * Math.sin(elapsed * 2 + brazier.index * 2);
      if (brazier.lit) {
        brazier.light.intensity *= 0.92 + 0.08 * Math.sin(elapsed * 9 + brazier.index * 2.1) + 0.04 * Math.sin(elapsed * 23 + brazier.index);
      }
    }
    for (const mote of world.motes) {
      if (!mote.active) continue;
      mote.group.position.y = mote.baseY + Math.sin(elapsed * 1.6 + mote.index * 2) * 0.22;
      mote.core.rotation.y += dt * 1.4;
      mote.core.rotation.x += dt * 0.7;
      mote.orbit.rotation.z += dt * 1.1;
      mote.halo.material.opacity = 0.65 + 0.25 * Math.sin(elapsed * 3 + mote.index);
    }
    const bell = world.bell;
    if (bell.toll > 0) {
      bell.toll = Math.max(0, bell.toll - dt * 0.12);
      bell.swing += dt;
      bell.group.rotation.z = Math.sin(bell.swing * 2.4) * 0.16 * bell.toll;
      bell.material.emissive.setHex(0xffb347);
      bell.material.emissiveIntensity = bell.toll * 0.35;
      bell.runes.material.emissiveIntensity = bell.toll * 1.1;
    } else if (state.surge) {
      bell.runes.material.emissiveIntensity = 0.6 + 0.4 * Math.sin(elapsed * 3);
    }
    if (world.lightColumn.visible) {
      world.lightColumn.material.uniforms.uTime.value = elapsed;
      world.lightColumn.material.uniforms.uOpacity.value = lerp(
        world.lightColumn.material.uniforms.uOpacity.value,
        state.finale ? 0.5 : 0.18,
        1 - Math.exp(-2 * dt),
      );
      world.lightColumn.rotation.y += dt * 0.25;
    }
    if (world.shockwave.material.opacity > 0.001) {
      const s = world.shockwave.scale.x + dt * 26;
      world.shockwave.scale.setScalar(s);
      world.shockwave.material.opacity = Math.max(0, 1 - s / 42);
    }
    world.altarRing.material.emissiveIntensity = state.surge ? 1.2 + Math.sin(elapsed * 4) * 0.5 : 0.4;
    world.altarRingGlow.material.opacity = state.surge ? 0.28 + Math.sin(elapsed * 2.5) * 0.12 : 0;
  };

  return world;
}
