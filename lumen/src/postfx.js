import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 1.0 },
    uGrain: { value: 0.035 },
    uAberration: { value: 0.0022 },
    uDamage: { value: 0 },
    uSaturation: { value: 1.08 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uAberration;
    uniform float uDamage;
    uniform float uSaturation;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);
      vec2 dir = normalize(centered + vec2(0.00001));
      float ab = uAberration * r2 * 4.0;
      vec3 color;
      color.r = texture2D(tDiffuse, vUv + dir * ab).r;
      color.g = texture2D(tDiffuse, vUv).g;
      color.b = texture2D(tDiffuse, vUv - dir * ab).b;
      float luma = dot(color, vec3(0.299, 0.587, 0.114));
      color = mix(vec3(luma), color, uSaturation);
      color = mix(color, color * vec3(1.07, 1.0, 0.93), 0.55);
      color += vec3(0.0, 0.014, 0.032) * (1.0 - luma);
      float vignette = smoothstep(0.95, 0.18, r2 * uVignette * 1.7);
      color *= mix(1.0, vignette, 0.8);
      float grain = hash(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 91.7) - 0.5;
      color += grain * uGrain;
      color = mix(color, vec3(0.62, 0.04, 0.06), uDamage * (0.18 + r2 * 1.4));
      gl_FragColor = vec4(color, 1.0);
    }
  `,
};

export function createPostFX(renderer, scene, camera, quality) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  if (quality === 'low') {
    return {
      quality,
      bloom: null,
      grade: null,
      render(dt) {
        renderer.render(scene, camera);
      },
      setSize(width, height) {
        renderer.setSize(width, height, false);
      },
      setDamage() {},
      dispose() {},
    };
  }
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {
    type: THREE.HalfFloatType,
    samples: quality === 'high' ? 4 : 0,
  });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.38, 0.45, 1.0);
  const bloomScale = quality === 'high' ? 1 : 0.5;
  const bloomSetSize = bloom.setSize.bind(bloom);
  bloom.setSize = (width, height) => bloomSetSize(
    Math.max(1, Math.floor(width * bloomScale)),
    Math.max(1, Math.floor(height * bloomScale)),
  );
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader);
  grade.renderToScreen = true;
  composer.addPass(grade);
  let time = 0;
  return {
    quality,
    bloom,
    grade,
    render(dt) {
      time += dt;
      grade.uniforms.uTime.value = time;
      composer.render();
    },
    setSize(width, height) {
      composer.setSize(width, height);
      bloom.setSize(width, height);
    },
    setDamage(value) {
      grade.uniforms.uDamage.value = value;
    },
    setBloom(strength) {
      bloom.strength = strength;
    },
    dispose() {
      composer.dispose();
      target.dispose();
      bloom.dispose();
      grade.dispose();
    },
  };
}
