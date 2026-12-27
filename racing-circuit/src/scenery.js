// Trackside scenery: trees, grandstands, pit complex, marshal posts, signage.
import * as THREE from 'three';
import * as T from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------------------------------------------------------------- helpers */
function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** extruded profile along a straight line: profile = [[lat, height], ...] */
function extrudeProfile(profile, length, depthAxis = 'x') {
  const pts = profile.map(([a, b]) => new THREE.Vector2(a, b));
  const shape = new THREE.Shape(pts);
  const g = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, steps: 1 });
  g.translate(0, 0, -length / 2);
  return g;
}

/* ------------------------------------------------------------------ trees */
export function buildTrees(scene, track, quality = 'high') {
  const count = quality === 'low' ? 900 : quality === 'med' ? 1800 : 3200;
  const rnd = T.mulberry32(101);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < track.n; i++) {
    minX = Math.min(minX, track.x[i]); maxX = Math.max(maxX, track.x[i]);
    minZ = Math.min(minZ, track.z[i]); maxZ = Math.max(maxZ, track.z[i]);
  }
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < count * 24) {
    guard++;
    const ang = rnd() * Math.PI * 2;
    const rad = 30 + Math.pow(rnd(), 0.62) * 1250;
    const x = cx + Math.cos(ang) * rad * 1.15;
    const z = cz + Math.sin(ang) * rad;
    const near = track.nearest(x, z);
    if (near.dist < 34) continue;                 // keep the racing surface clear
    if (near.dist < 90 && Math.abs(near.lateral) < 90 && rnd() < 0.65) continue;
    // cluster: probability rises with a noise field → clumps of woodland
    const dens = T.fbm(x * 0.0025, z * 0.0025, 77, 4);
    if (rnd() > 0.18 + dens * 1.15) continue;
    spots.push([x, z, near.i, near.dist]);
  }

  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 3.6, 6, 1);
  trunkGeo.translate(0, 1.8, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.95, metalness: 0 });

  const canopyGeo = new THREE.IcosahedronGeometry(2.6, 1);
  {
    const p = canopyGeo.getAttribute('position');
    const nrnd = T.mulberry32(9);
    for (let i = 0; i < p.count; i++) {
      const s = 0.72 + nrnd() * 0.55;
      p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 1.15, p.getZ(i) * s);
    }
    canopyGeo.computeVertexNormals();
    canopyGeo.translate(0, 4.9, 0);
  }
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x385a2c, roughness: 0.92, flatShading: true, metalness: 0 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
  const canopy = new THREE.InstancedMesh(canopyGeo, canopyMat, spots.length);
  trunks.castShadow = canopy.castShadow = true;
  canopy.receiveShadow = true;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
  const col = new THREE.Color();
  spots.forEach(([x, z], i) => {
    const h = 0.85 + rnd() * 0.9;
    const y = track.y[track.nearest(x, z).i];
    pos.set(x, y - 0.2, z);
    q.setFromAxisAngle(V(0, 1, 0), rnd() * 6.28);
    sc.set(h * (0.85 + rnd() * 0.4), h * (0.8 + rnd() * 0.6), h * (0.85 + rnd() * 0.4));
    m.compose(pos, q, sc);
    trunks.setMatrixAt(i, m);
    canopy.setMatrixAt(i, m);
    col.setHSL(0.24 + rnd() * 0.06, 0.30 + rnd() * 0.18, 0.28 + rnd() * 0.16);
    canopy.setColorAt(i, col);
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopy.instanceMatrix.needsUpdate = true;
  if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true;
  scene.add(trunks, canopy);
  return { trunks, canopy, count: spots.length };
}

/* ------------------------------------------------------------ grandstand */
function grandstand(track, { s0, len, side, rows = 12, name = '' }) {
  const g = new THREE.Group();
  const mid = s0 + len / 2;
  const midP = track.posAt(mid, 0, 0);
  const i = track.idxAt(mid);
  const heading = track.hdg[i];
  const nx = -Math.sin(heading), nz = Math.cos(heading);      // left normal
  const depth = rows * 0.85 + 3.0;
  const rise = rows * 0.52 + 1.1;
  const front = 3.0;                                           // from the barrier line
  const center = midP.clone().add(new THREE.Vector3(nx, 0, nz).multiplyScalar(side * (20.1 + front + depth / 2)));
  g.position.copy(center);
  g.rotation.y = -heading + (side > 0 ? Math.PI : 0);

  const concrete = new THREE.MeshStandardMaterial({ map: T.concrete(), color: 0xcac7c2, roughness: 0.9 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8d959d, roughness: 0.72, metalness: 0.38 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x272b31, roughness: 0.9 });

  // stepped body: front face at local +z, back at -z, rising toward the back
  const profile = [[-depth / 2, 0], [depth / 2, 0], [depth / 2, 1.0]];
  for (let r = rows; r >= 1; r--) {
    const zz = depth / 2 - 1.4 - r * 0.85;
    const yy = 1.0 + r * 0.52;
    profile.push([zz + 0.42, yy], [zz - 0.42, yy - 0.52]);
  }
  profile.push([-depth / 2, 0.2]);
  const shape = new THREE.Shape(profile.map(([a, b]) => new THREE.Vector2(a, b)));
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, steps: 1 });
  bodyGeo.translate(0, 0, -len / 2);
  bodyGeo.rotateY(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, concrete);
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);

  // spectators: one quad laid on the rake, textured with the crowd tile
  {
    const crowdTex = T.crowd();
    crowdTex.repeat.set(Math.max(1, Math.round(len / 9)), 1);
    const zFront = depth / 2 - 1.35, zBack = -depth / 2 + 0.2;
    const yFront = 1.05, yBack = 1.05 + rise;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      -len / 2, yFront, zFront, len / 2, yFront, zFront, len / 2, yBack, zBack, -len / 2, yBack, zBack,
    ], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.computeVertexNormals();
    const crowd = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: crowdTex, roughness: 0.95 }));
    crowd.receiveShadow = true;
    g.add(crowd);
  }

  // roof, columns, back wall
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xb9c0c6, roughness: 0.66, metalness: 0.3 });
  g.add(box(len + 3.2, 0.42, depth + 3.0, steel, 0, rise + 3.4, 0));
  g.add(box(len + 3.2, 0.06, depth + 3.0, roofMat, 0, rise + 3.63, 0));
  // ribs so the roof never reads as a blank plane from above
  const ribGeo = new THREE.BoxGeometry(len + 2.4, 0.16, 0.22);
  for (let k = 1; k <= 5; k++) {
    const rib = new THREE.Mesh(ribGeo, steel);
    rib.position.set(0, rise + 3.68, -depth / 2 - 0.6 + (k / 6) * (depth + 2.4));
    g.add(rib);
  }
  g.add(box(len + 2.8, 0.12, depth + 2.6, darkMat, 0, rise + 3.16, 0));
  const colGeo = new THREE.BoxGeometry(0.34, rise + 3.4, 0.34);
  for (let k = 0; k <= 6; k++) {
    const col = new THREE.Mesh(colGeo, steel);
    col.position.set(-len / 2 + (k / 6) * len, (rise + 3.4) / 2, depth / 2 + 0.9);
    col.castShadow = true;
    g.add(col);
  }
  g.add(box(len, rise + 1.4, 0.45, concrete, 0, (rise + 1.4) / 2, -depth / 2));
  if (name) {
    const signMat = new THREE.MeshStandardMaterial({ map: T.sign(name, { bg: '#12161c', fg: '#f4f7fb', accent: '#ff5a1f' }), roughness: 0.6 });
    const sMesh = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(26, len * 0.42), 2.4), signMat);
    sMesh.position.set(0, rise + 2.5, depth / 2 + 1.55);
    g.add(sMesh);
  }
  return g;
}

/* --------------------------------------------------------------- pit lane */
const HW = 6.6;

/** place a box aligned to the track: x along the tangent, z along the left normal */
function boxOnTrack(track, s, lat, lift, w, h, d, mat, group) {
  const f = track.frameAt(s);
  const p = track.posAt(s, lat, lift);
  const m = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(Math.cos(f.h), 0, Math.sin(f.h)),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(-Math.sin(f.h), 0, Math.cos(f.h))
  );
  m.setPosition(p);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.applyMatrix4(m);
  mesh.castShadow = true; mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

/** ribbon between two arc lengths with a lateral function, for the pit lane surface */
function laneRibbon(track, s0, s1, latFn, cols = 3, width = 3.4, lift = 0.02, step = 3) {
  const list = [];
  for (let s = s0; s <= s1; s += step) list.push(s);
  const pos = [], uv = [], idx = [];
  list.forEach((s, r) => {
    const taper = Math.min(1, Math.min(r * step, (s1 - s)) / 26);
    const lat = latFn(taper);
    for (let c = 0; c < cols; c++) {
      const l = lat + (c - (cols - 1) / 2) * width;
      const p = track.posAt(s, l, lift);
      pos.push(p.x, p.y, p.z);
      uv.push(s / 12, c / (cols - 1));
    }
    if (r > 0) {
      for (let c = 0; c < cols - 1; c++) {
        const a = (r - 1) * cols + c, b = a + 1, d = r * cols + c, e = d + 1;
        idx.push(a, b, d, b, e, d);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildPit(scene, track, side = -1) {
  const group = new THREE.Group();
  const S0 = 6, S1 = 470;                 // pit lane runs down the main straight
  const laneLat = side * (HW + 8.4);
  const wallLat = side * (HW + 3.1);

  const asphalt = T.asphalt(13, 512);
  const laneMat = new THREE.MeshStandardMaterial({ map: asphalt.map, roughness: 0.96, color: 0x8e949a });

  // ---- pit lane surface
  {
    const g = laneRibbon(track, S0, S1, (taper) => laneLat * taper + side * (HW + 1.1) * (1 - taper), 3, 3.5);
    const m = new THREE.Mesh(g, laneMat);
    m.receiveShadow = true;
    group.add(m);
    // white lane edge
    const edge = laneRibbon(track, S0 + 12, S1 - 12, () => laneLat - side * 5.1, 2, 0.18, 0.035, 4);
    group.add(new THREE.Mesh(edge, new THREE.MeshStandardMaterial({ color: 0xe9ecf0, roughness: 0.7 })));
  }

  // ---- pit wall + timing monitors
  {
    const wallMat = new THREE.MeshStandardMaterial({ map: T.concrete(), color: 0xe2ded6, roughness: 0.85 });
    const g = laneRibbon(track, S0 + 40, S1 - 40, () => wallLat, 2, 0.5, 0.0, 4);
    const wall = new THREE.Mesh(g, wallMat);
    wall.material.side = THREE.DoubleSide;
    wall.castShadow = true; wall.receiveShadow = true;
    group.add(wall);
    // the wall ribbon is flat, so give it height with a second strip
    const g2 = laneRibbon(track, S0 + 40, S1 - 40, () => wallLat, 2, 0.5, 0.95, 4);
    const wall2 = new THREE.Mesh(g2, wallMat);
    wall2.material.side = THREE.DoubleSide;
    wall2.castShadow = true;
    group.add(wall2);
    const monMat = new THREE.MeshStandardMaterial({ color: 0x0e1218, roughness: 0.4, metalness: 0.4, emissive: 0x0c1c2c, emissiveIntensity: 0.8 });
    for (let s = S0 + 70; s < S1 - 60; s += 30) {
      boxOnTrack(track, s, wallLat, 1.32, 0.14, 0.9, 1.5, monMat, group);
      boxOnTrack(track, s, wallLat, 0.55, 0.22, 0.1, 1.6, monMat, group);
    }
  }

  // ---- garages
  {
    const bMat = new THREE.MeshStandardMaterial({ map: T.concrete(), color: 0xdcd8d0, roughness: 0.78 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.62, metalness: 0.35 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x16222c, roughness: 0.12, metalness: 0.7, envMapIntensity: 1.4 });
    const girageLat = side * (HW + 27);
    const sA = 96, sB = 424;
    // main block
    boxOnTrack(track, (sA + sB) / 2, girageLat, 3.3, sB - sA, 6.6, 15, bMat, group);
    // upper storey
    boxOnTrack(track, (sA + sB) / 2, girageLat + side * 1.2, 7.0, sB - sA + 1.2, 1.4, 17.4, darkMat, group);
    // glazing band
    boxOnTrack(track, (sA + sB) / 2, girageLat - side * 7.0, 5.35, sB - sA - 4, 1.7, 0.3, glass, group);
    // roller doors
    const bays = 14;
    const bayLen = (sB - sA) / bays;
    for (let b = 0; b < bays; b++) {
      const s = sA + bayLen * (b + 0.5);
      boxOnTrack(track, s, girageLat - side * 7.55, 2.1, bayLen - 1.6, 4.2, 0.25, darkMat, group);
      // awning over the pit lane
      boxOnTrack(track, s, girageLat - side * 10.5, 4.55, bayLen - 0.6, 0.22, 6.2, darkMat, group);
      // pit box floor marking
      const mat = new THREE.MeshBasicMaterial({ color: 0xf2f4f6, transparent: true, opacity: 0.5 });
      boxOnTrack(track, s, wallLat - side * 3.6, 0.03, 0.1, 0.02, 3.2, mat, group);
    }
    // timing tower over the pit lane
    const towerS = 62;
    const tower = new THREE.Group();
    boxOnTrack(track, towerS, girageLat + side * 6, 11, 13, 22, 17, bMat, tower);
    boxOnTrack(track, towerS, girageLat + side * 6, 19.4, 13.4, 2.4, 17.4, glass, tower);
    boxOnTrack(track, towerS, girageLat + side * 6, 21.2, 14.2, 0.5, 18.2, darkMat, tower);
    const signMat = new THREE.MeshStandardMaterial({ map: T.sign('VILLA REGALIA', { bg: '#0d1015', fg: '#f6f8fb', accent: '#ff5a1f', font: 'bold 46px system-ui' }), roughness: 0.6 });
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 2.3), signMat);
    const f = track.frameAt(towerS);
    sg.position.copy(track.posAt(towerS, girageLat + side * 6 - side * 8.6, 16.5));
    sg.rotation.y = -f.h + Math.PI / 2;
    tower.add(sg);
    group.add(tower);
  }

  scene.add(group);
  return group;
}

/* ------------------------------------------------------------- paddock etc */
export function buildPaddock(scene, track, side = -1) {
  const g = new THREE.Group();
  const bMat = new THREE.MeshStandardMaterial({ map: T.concrete(), color: 0xd2cfc8, roughness: 0.8 });
  const tentMat = new THREE.MeshStandardMaterial({ color: 0xdedad2, roughness: 0.7, side: THREE.DoubleSide });
  for (let i = 0; i < 10; i++) {
    const s = 110 + i * 30;
    const lat = side * (HW + 48);
    if (i % 3 === 0) {
      boxOnTrack(track, s, lat, 1.7, 16, 3.4, 10, bMat, g);
      boxOnTrack(track, s, lat, 3.6, 16.4, 0.25, 10.4, new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.9 }), g);
    } else {
      const f = track.frameAt(s);
      const p = track.posAt(s, lat, 0);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(10.5, 3.6, 4), tentMat);
      roof.rotation.y = f.h + Math.PI / 4;
      roof.position.set(p.x, p.y + 3.6, p.z);
      roof.castShadow = true;
      g.add(roof);
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x9aa1a8, metalness: 0.6, roughness: 0.4 });
      for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) {
        boxOnTrack(track, s, lat + dz, 1.25, 0.22, 2.5, 0.22, poleMat, g);
      }
    }
  }
  scene.add(g);
  return g;
}

/* ------------------------------------------------- marshals, flags, signs */
export function buildTrackside(scene, track, quality = 'high') {
  const group = new THREE.Group();
  const hutMat = new THREE.MeshStandardMaterial({ color: 0xd9d5cc, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xd8541f, roughness: 0.6, metalness: 0.1 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xb9c0c7, roughness: 0.4, metalness: 0.8 });

  // marshal posts at the corner exits
  let placed = 0;
  for (let i = 0; i < track.n && placed < 22; i++) {
    if (Math.abs(track.kap[i]) < 1 / 80) continue;
    if (i % 55) continue;
    const side = track.kap[i] > 0 ? -1 : 1;
    const s = track.s[i];
    const p = track.posAt(s, side * 17.5, 0);
    const hut = new THREE.Group();
    hut.position.copy(p);
    hut.rotation.y = -track.hdg[i];
    hut.add(box(2.4, 2.3, 2.0, hutMat, 0, 1.15, 0));
    const r = box(2.9, 0.18, 2.5, roofMat, 0, 2.42, 0);
    r.rotation.x = 0.06;
    hut.add(r);
    // flag pole
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5.2, 6), poleMat);
    pole.position.set(1.6, 2.6, 0);
    hut.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.95, 6, 3),
      new THREE.MeshStandardMaterial({ color: placed % 3 === 0 ? 0xffcf3a : placed % 3 === 1 ? 0xd0221c : 0x2f7fd0, side: THREE.DoubleSide, roughness: 0.8 }));
    flag.position.set(2.35, 4.75, 0);
    flag.userData.wave = Math.random() * 6.28;
    hut.add(flag);
    group.add(hut);
    placed++;
  }

  // sponsor boards around the circuit
  const sponsors = [
    ['VILLA REGALIA', '#0d1015', '#ff5a1f'], ['AERIS', '#11161d', '#ff7a3c'],
    ['VESPER', '#101319', '#cfd8e3'], ['TIDE 63', '#0d1a1f', '#39c2c9'],
    ['NINE DISTRICTS', '#0b0d10', '#d9e2ec'], ['REGALIA L-08', '#101418', '#8fb6d6'],
    ['SOLA', '#0e1216', '#f0b429'], ['STRATA', '#101214', '#c8d0d8'],
  ];
  sponsors.forEach(([txt, bg, accent], si) => {
    const mat = new THREE.MeshStandardMaterial({
      map: T.sign(txt, { bg, fg: '#f4f7fb', accent, font: 'bold 52px system-ui' }), roughness: 0.62, metalness: 0.1,
    });
    for (let k = 0; k < 3; k++) {
      const s = ((si * 0.13 + k * 0.31) % 1) * track.L;
      const side = (si + k) % 2 ? 1 : -1;
      const p = track.posAt(s, side * 21.4, 1.75);
      const b = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.8), mat);
      b.position.copy(p);
      b.rotation.y = -track.hdg[track.idxAt(s)] + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
      b.castShadow = true;
      group.add(b);
      // two posts so the board does not float
      const postMat = new THREE.MeshStandardMaterial({ color: 0x6a7076, roughness: 0.6, metalness: 0.5 });
      for (const e of [-1, 1]) {
        const pp = track.posAt(s + e * 3.1, side * 21.4, 0.8);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), postMat);
        post.position.copy(pp);
        post.castShadow = true;
        group.add(post);
      }
    }
  });

  scene.add(group);
  return group;
}

export { grandstand };
