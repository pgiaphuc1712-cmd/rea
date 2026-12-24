
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const params = new URLSearchParams(location.search);
const view = params.get('view') || 'overview';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1.5);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b5d9);
scene.fog = new THREE.Fog(0xa8c4dd, 400, 2600);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.5, 8000);

const sun = new THREE.DirectionalLight(0xffe9c4, 3.0);
sun.position.set(300, 500, -250);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -160; sun.shadow.camera.right = 160;
sun.shadow.camera.top = 160; sun.shadow.camera.bottom = -160;
sun.shadow.bias = -0.0005;
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xbdd6f2, 0x5a5348, 0.75));

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const gltf = await loader.loadAsync('./assets/map.glb');
let tris = 0;
gltf.scene.traverse((o) => {
  if (!(o instanceof THREE.Mesh)) return;
  const mesh = o as THREE.Mesh;
  const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.Material[];
  const isGround = mats.some((m) => m.name === 'terrain_mat' || m.name === 'road_mat');
  mesh.castShadow = !isGround;
  mesh.receiveShadow = true;
  const pos = mesh.geometry.attributes.position;
  const idx = mesh.geometry.index;
  tris += (idx ? idx.count : pos.count) / 3;
});
scene.add(gltf.scene);
console.log('map tris', tris, 'objects ok');

const views: Record<string, [number[], number[]]> = {
  overview: [[0, 1050, -1450], [0, 0, 60]],
  festival: [[58, 40, 452], [16, 27, 418]],
  harbor: [[48, 42, -38], [-9, 17, 28]],
  village: [[78, 38, 348], [33, 12, 408]],
  summit: [[40, 34, -255], [-17, 9, -188]],
  shore: [[20, 55, 330], [-45, 26, 415]],
  house: [[58, 18, 388], [33, 11, 406]],
  fest2: [[70, 40, 392], [22, 30, 422]],
};
const [camPos, look] = views[view] || views.overview;
camera.position.set(camPos[0]!, camPos[1]!, camPos[2]!);
const sunTarget = new THREE.Vector3(look[0], look[1], look[2]);
sun.target.position.copy(sunTarget);
scene.add(sun.target);
sun.position.set(look[0] + 160, look[1] + 260, look[2] - 140);
camera.lookAt(look[0]!, look[1]!, look[2]!);
renderer.render(scene, camera);
(window as unknown as { __ready: boolean }).__ready = true;
