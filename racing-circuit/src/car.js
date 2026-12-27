// The car: GLB payload decode, geometry merging, material tuning, wheels and lights.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from './textures.js';

const PAINT_SPEC = {
  '01': { clearcoat: 1.0, clearcoatRoughness: 0.06, roughness: 0.30, metalness: 0.22, env: 1.35 },
  '02': { roughness: 0.86, metalness: 0.0, env: 0.5 },
  '03': { roughness: 0.92, metalness: 0.0, env: 0.35 },
  '04': { roughness: 0.52, metalness: 0.28, env: 0.9 },
  '05': { roughness: 0.06, metalness: 0.0, env: 2.0, transmission: 0.72, transparent: true, opacity: 0.55 },
  '06': { roughness: 0.26, metalness: 1.0, env: 1.5 },
  '07': { roughness: 0.34, metalness: 1.0, env: 1.5 },
  '08': { emissiveIntensity: 2.4 },
  '09': { emissiveIntensity: 0.9 },
  '10': { roughness: 0.14, metalness: 0.5, clearcoat: 1.0, clearcoatRoughness: 0.05, env: 1.6 },
  '11': { roughness: 0.42, metalness: 0.35 },
  '14': { roughness: 0.95, metalness: 0.0 },
  '15': { roughness: 0.10, metalness: 0.25, env: 1.8 },
  '18': { roughness: 0.36, metalness: 0.30, clearcoat: 0.8, clearcoatRoughness: 0.10, env: 1.2 },
};

export async function decodePayload() {
  const el = document.getElementById('payload');
  const b64 = el.textContent.trim();
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  let glbBytes = bytes;
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    // gzip via the platform decoder
    const ds = new DecompressionStream('gzip');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    glbBytes = new Uint8Array(await new Response(stream).arrayBuffer());
  }
  el.remove();
  return glbBytes.buffer;
}

function mergeParts(parts) {
  const geos = parts.map((p) => p.geo);
  const merged = BufferGeometryUtils.mergeGeometries(geos, true);
  return { geometry: merged, materials: parts.map((p) => p.mat) };
}

/** apply the world transform of a subtree to its geometries and collect them */
function collect(node) {
  const out = [];
  node.updateWorldMatrix(true, true);
  node.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    if (g.attributes.uv2) g.deleteAttribute('uv2');
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (g.attributes.tangent) g.deleteAttribute('tangent');
    if (g.attributes.color) g.deleteAttribute('color');
    if (!g.index) {
      // ensure everything is indexable for merging
      const count = g.attributes.position.count;
      g.setIndex([...Array(count).keys()]);
    }
    out.push({ geo: g, mat: o.material });
  });
  return out;
}

export async function loadCarModel(payload) {
  const loader = new GLTFLoader();
  const gltf = await new Promise((res, rej) => loader.parse(payload, '', res, rej));
  const root = gltf.scene;
  root.updateWorldMatrix(true, true);

  // ---- measure -----------------------------------------------------------
  const bb = new THREE.Box3().setFromObject(root);
  const size = bb.getSize(new THREE.Vector3());
  const centre = bb.getCenter(new THREE.Vector3());
  const longAxis = size.z >= size.x ? 'z' : 'x';
  const yawFix = longAxis === 'x' ? Math.PI / 2 : 0;

  const wheels = ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'].map((n) => root.getObjectByName(n)).filter(Boolean);
  const calipers = ['Monobloc caliper FL', 'Monobloc caliper FR', 'Monobloc caliper RL', 'Monobloc caliper RR']
    .map((n) => root.getObjectByName(n)).filter(Boolean);
  const wheelSet = new Set();
  wheels.forEach((w) => w.traverse((o) => wheelSet.add(o)));

  // ---- body: group by material ------------------------------------------
  const byMat = new Map();
  root.traverse((o) => {
    if (!o.isMesh || wheelSet.has(o)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const m = mats[0];
    if (!byMat.has(m)) byMat.set(m, []);
    o.updateWorldMatrix(true, false);
    const g = o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    if (g.attributes.uv2) g.deleteAttribute('uv2');
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (g.attributes.tangent) g.deleteAttribute('tangent');
    if (g.attributes.color) g.deleteAttribute('color');
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    byMat.get(m).push({ geo: g, mat: m });
  });

  const car = new THREE.Group();
  const chassis = new THREE.Group();
  car.add(chassis);
  const bodyGroup = new THREE.Group();
  chassis.add(bodyGroup);
  const mats = new Map();
  for (const [mat, parts] of byMat) {
    const tuned = tuneMaterial(mat);
    mats.set(mat, tuned);
    parts.forEach((p) => (p.mat = tuned));
    let geo;
    try {
      geo = BufferGeometryUtils.mergeGeometries(parts.map((p) => p.geo), false);
    } catch (e) {
      // fall back to per-part meshes
      parts.forEach((p) => bodyGroup.add(new THREE.Mesh(p.geo, tuned)));
      continue;
    }
    if (!geo) { parts.forEach((p) => bodyGroup.add(new THREE.Mesh(p.geo, tuned))); continue; }
    const mesh = new THREE.Mesh(geo, tuned);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    bodyGroup.add(mesh);
  }
  // ---- calipers (static, stay with the uprights) -------------------------
  calipers.forEach((c) => {
    const parts = collect(c);
    if (!parts.length) return;
    const { geometry, materials } = mergeParts(parts);
    const m = new THREE.Mesh(geometry, materials.map((mm) => tuneMaterial(mm)));
    m.castShadow = true;
    chassis.add(m);
  });

  // ---- wheels ------------------------------------------------------------
  const wheelInfo = [];
  wheels.forEach((w, idx) => {
    const nodeBB = new THREE.Box3().setFromObject(w);
    const c = nodeBB.getCenter(new THREE.Vector3());
    const radius = Math.max(nodeBB.getSize(new THREE.Vector3()).y, nodeBB.getSize(new THREE.Vector3()).z) * 0.5;
    const parts = collect(w);
    if (!parts.length) return;
    const { geometry, materials } = mergeParts(parts);
    geometry.translate(-c.x, -c.y, -c.z);
    const mesh = new THREE.Mesh(geometry, materials.map((mm) => tuneMaterial(mm)));
    mesh.castShadow = true;
    const pivot = new THREE.Group();
    pivot.position.copy(c);
    pivot.name = `wheelpivot_${w.name}`;
    pivot.userData.wheelPivot = w.name;
    pivot.add(mesh);
    chassis.add(pivot);
    wheelInfo.push({
      name: w.name, pivot, radius,
      front: w.name.includes('F'),
      left: w.name.includes('L'),
      spin: 0,
    });
  });

  // ---- lights ------------------------------------------------------------
  const brakeMats = [];
  const drlMats = [];
  const screenMats = [];
  for (const [orig, tuned] of mats) {
    const n = (orig.name || '').toLowerCase();
    if (n.startsWith('09')) brakeMats.push(tuned);
    if (n.startsWith('08')) drlMats.push(tuned);
  }

  // shadows / contact
  const blobTex = T.radialShadow();
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(size.z * 1.45, size.z * 1.45),
    new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: 0.72, depthWrite: false, color: 0x000000 })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;
  blob.renderOrder = 2;
  car.add(blob);

  // normalise the model inside the chassis: rotate the long axis onto Z, then
  // centre it on the origin and drop it onto y = 0
  chassis.rotation.y = yawFix;
  car.updateMatrixWorld(true);
  const bb2 = new THREE.Box3().setFromObject(chassis);
  const c2 = bb2.getCenter(new THREE.Vector3());
  chassis.position.set(-c2.x, -bb2.min.y, -c2.z);
  car.updateMatrixWorld(true);

  return {
    group: car, wheels: wheelInfo, mats, brakeMats, drlMats,
    size, wheelbase: 2.96, blob,
    paint: (hex) => {
      for (const [orig, tuned] of mats) {
        const n = orig.name || '';
        if (n.startsWith('01') || n.startsWith('18')) {
          tuned.color.setHex(hex);
        }
      }
    },
    setBrake: (on) => brakeMats.forEach((m) => { m.emissiveIntensity = on ? 2.6 : 0.55; }),
    setDRL: (v) => drlMats.forEach((m) => { m.emissiveIntensity = v; }),
  };
}

function tuneMaterial(src) {
  const m = src.clone();
  const name = (src.name || '').trim();
  const key = name.slice(0, 2);
  const spec = PAINT_SPEC[key];
  m.side = THREE.FrontSide;
  if (src.map) m.map.colorSpace = THREE.SRGBColorSpace;
  if (spec) {
    if (spec.roughness !== undefined) m.roughness = spec.roughness;
    if (spec.metalness !== undefined) m.metalness = spec.metalness;
    if (spec.clearcoat !== undefined) { m.clearcoat = spec.clearcoat; m.clearcoatRoughness = spec.clearcoatRoughness ?? 0.1; }
    if (spec.env !== undefined) m.envMapIntensity = spec.env;
    if (spec.transmission !== undefined) { m.transmission = spec.transmission; m.opacity = spec.opacity ?? 1; m.transparent = true; m.depthWrite = false; m.thickness = 0.02; }
    if (spec.emissiveIntensity !== undefined) { m.emissiveIntensity = spec.emissiveIntensity; }
  }
  if (key === '09') { m.emissive = new THREE.Color(0xff2a08); m.emissiveIntensity = 0.6; }
  if (key === '08') { m.emissive = new THREE.Color(0xdff1ff); m.emissiveIntensity = 2.0; }
  if (key === '11') { m.emissive = new THREE.Color(0x220800); m.emissiveIntensity = 0.0; }
  m.envMapIntensity = m.envMapIntensity ?? 1.0;
  return m;
}
