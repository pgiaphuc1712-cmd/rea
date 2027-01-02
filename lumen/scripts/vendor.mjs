import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(here, '..', 'node_modules', 'three');
const outRoot = path.resolve(here, '..', 'vendor', 'three');

const entries = [
  'build/three.module.js',
  'examples/jsm/postprocessing/EffectComposer.js',
  'examples/jsm/postprocessing/RenderPass.js',
  'examples/jsm/postprocessing/UnrealBloomPass.js',
  'examples/jsm/postprocessing/OutputPass.js',
  'examples/jsm/postprocessing/ShaderPass.js',
  'examples/jsm/shaders/FXAAShader.js',
];

const importPattern = /(?:from\s*|import\s*)['"]([^'"]+)['"]/g;
const copied = new Set();
const queue = [...entries];

function copy(rel) {
  if (copied.has(rel)) return;
  copied.add(rel);
  const src = path.join(pkgRoot, rel);
  const dest = path.join(outRoot, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const code = fs.readFileSync(src, 'utf8');
  fs.writeFileSync(dest, code);
  for (const match of code.matchAll(importPattern)) {
    const spec = match[1];
    if (!spec.startsWith('.')) continue;
    const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(rel), spec));
    queue.push(resolved);
  }
}

while (queue.length) copy(queue.shift());

fs.copyFileSync(path.join(pkgRoot, 'LICENSE'), path.join(outRoot, 'three.LICENSE'));

const manifest = {
  three: '0.188.0',
  files: [...copied].sort(),
};
fs.writeFileSync(path.join(outRoot, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`vendored ${copied.size} files into ${outRoot}`);
