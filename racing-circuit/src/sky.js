// Sky, sun and image-based lighting.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

export const TIMES = {
  golden: { elevation: 14, azimuth: 214, turbidity: 3.6, rayleigh: 2.0, mie: 0.0026, mieG: 0.80,
    sunColor: 0xffdcb8, sunIntensity: 3.5, fog: 0xc8bda9, fogDensity: 0.00020, envIntensity: 1.0, exposure: 0.54 },
  afternoon: { elevation: 26, azimuth: 232, turbidity: 2.9, rayleigh: 1.45, mie: 0.0032, mieG: 0.80,
    sunColor: 0xfff4e6, sunIntensity: 3.7, fog: 0xbcc9d6, fogDensity: 0.00017, envIntensity: 1.0, exposure: 0.54 },
  dusk: { elevation: 3.2, azimuth: 206, turbidity: 6.4, rayleigh: 2.8, mie: 0.010, mieG: 0.78,
    sunColor: 0xff9a63, sunIntensity: 2.0, fog: 0xb08066, fogDensity: 0.00026, envIntensity: 0.9, exposure: 0.78 },
};

export function createSky(renderer, scene, preset = 'golden') {
  const cfg = TIMES[preset] || TIMES.golden;

  const sky = new Sky();
  sky.scale.setScalar(70000);
  const u = sky.material.uniforms;
  u.turbidity.value = cfg.turbidity;
  u.rayleigh.value = cfg.rayleigh;
  u.mieCoefficient.value = cfg.mie;
  u.mieDirectionalG.value = cfg.mieG;
  scene.add(sky);

  const sunDir = new THREE.Vector3();
  const phi = THREE.MathUtils.degToRad(90 - cfg.elevation);
  const theta = THREE.MathUtils.degToRad(cfg.azimuth);
  sunDir.setFromSphericalCoords(1, phi, theta);
  u.sunPosition.value.copy(sunDir);

  // sun light (shadow caster, frustum is retargeted every frame around the car)
  const sun = new THREE.DirectionalLight(cfg.sunColor, cfg.sunIntensity);
  sun.position.copy(sunDir).multiplyScalar(900);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const d = 95;
  sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
  sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 1900;
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.045;
  sun.shadow.radius = 1.6;
  scene.add(sun);
  scene.add(sun.target);

  // sky-dome fill so shadowed faces keep their ambient colour
  const hemi = new THREE.HemisphereLight(0xc6dbf4, 0x6b5d47, 1.05);
  scene.add(hemi);

  // image-based lighting from the actual sky
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const envSky = new Sky();
  envSky.scale.setScalar(70000);
  Object.assign(envSky.material.uniforms, u);   // share the same uniforms object
  envScene.add(envSky);
  const envRT = pmrem.fromScene(envScene, 0, 1, 20000);
  scene.environment = envRT.texture;
  scene.environmentIntensity = cfg.envIntensity;

  scene.fog = new THREE.FogExp2(cfg.fog, cfg.fogDensity);
  renderer.toneMappingExposure = cfg.exposure;

  return { sky, sun, cfg, sunDir, hemi };
}
