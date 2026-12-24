
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const params = new URLSearchParams(location.search);
const carId = params.get('car') || 'kairo';
const view = params.get('view') || 'hero';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(2);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a2233);
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 100);

const sun = new THREE.DirectionalLight(0xffe6c0, 3.2);
sun.position.set(6, 9, -4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -6; sun.shadow.camera.right = 6;
sun.shadow.camera.top = 6; sun.shadow.camera.bottom = -6;
scene.add(sun);
scene.add(new THREE.HemisphereLight(0x9db8e8, 0x4a4238, 0.85));
const fill = new THREE.DirectionalLight(0xbfd4ff, 0.8);
fill.position.set(-6, 3, 5);
scene.add(fill);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;

const ground = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
const grid = new THREE.GridHelper(18, 18, 0x3d4656, 0x2a3038);
grid.position.y = 0.01;
scene.add(grid);

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const gltf = await loader.loadAsync(`./assets/cars/${carId}.glb`);
const vehicle = new THREE.Group();
const orient = new THREE.Group();
orient.add(gltf.scene);

// Orient generically: nose (front axle side) -> -Z, matching the game rig.
vehicle.updateMatrixWorld(true);
const named: Record<string, THREE.Object3D> = {};
gltf.scene.traverse((o) => { named[o.name] = o; });
function wpos(name: string): THREE.Vector3 {
  const p = new THREE.Vector3();
  named[name]!.getWorldPosition(p);
  return p;
}
let fl: THREE.Object3D | null = null, fr: THREE.Object3D | null = null;
if (named.Wheel_FL && named.Wheel_FR) {
  const fc = wpos('Wheel_FL').add(wpos('Wheel_FR')).multiplyScalar(0.5);
  const rc = wpos('Wheel_RL').add(wpos('Wheel_RR')).multiplyScalar(0.5);
  const fwd = fc.clone().sub(rc); fwd.y = 0; fwd.normalize();
  orient.rotation.y = Math.atan2(fwd.x, -fwd.z);
  fl = named.Wheel_FL; fr = named.Wheel_FR;
} else {
  orient.rotation.y = Math.PI / 2;
}
vehicle.add(orient);
gltf.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = false; } });
scene.add(vehicle);
vehicle.updateMatrixWorld(true);

const bbox = new THREE.Box3().setFromObject(vehicle);
const size = bbox.getSize(new THREE.Vector3());
const ctr = bbox.getCenter(new THREE.Vector3());
const L = Math.max(size.x, size.z);

const spinTest = params.get('spin') === '1';
if (spinTest && fl) {
  const vp = (node: THREE.Object3D): THREE.Vector3 => {
    const p = new THREE.Vector3();
    node.getWorldPosition(p);
    return vehicle.worldToLocal(p);
  };
  for (const [node, tag] of [[fl!, 'FL'], [fr!, 'FR']] as [THREE.Object3D, string][]) {
    const pos = vp(node);
    const steerG = new THREE.Group();
    steerG.position.copy(pos);
    const spinG = new THREE.Group();
    steerG.add(spinG);
    vehicle.add(steerG);
    vehicle.updateMatrixWorld(true);
    spinG.attach(node);
    const cal = named[`Caliper_${tag}`];
    if (cal) steerG.attach(cal);
    steerG.rotation.y = tag === 'FL' ? -0.42 : 0.42;
    spinG.rotation.x = tag === 'FL' ? 0.85 : 2.4;
  }
}

const d = L * 1.45;
if (view === 'side') camera.position.set(d, size.y * 0.9, 0);
else if (view === 'front') camera.position.set(0, size.y * 0.8, -d * 0.95);
else if (view === 'rear') camera.position.set(-d * 0.7, size.y * 1.6, d * 0.75);
else if (view === 'top') camera.position.set(ctr.x + 0.01, d * 1.5, ctr.z + 0.01);
else if (view === 'wheel' && fl) {
  const p = new THREE.Vector3(); fl.getWorldPosition(p);
  camera.position.set(p.x - 1.7, p.y + 0.45, p.z - 1.9);
  camera.lookAt(p.x, p.y, p.z);
}
else camera.position.set(d * 0.72, size.y * 1.5, -d * 0.72);
if (view !== 'wheel') camera.lookAt(ctr.x, size.y * 0.45, ctr.z);
renderer.render(scene, camera);
(window as unknown as { __ready: boolean }).__ready = true;
