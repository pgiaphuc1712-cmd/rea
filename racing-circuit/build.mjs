// Build: bundle the ESM sources with esbuild and inline everything into one HTML file.
//   node build.mjs [--glb path/to/car.glb] [--out dist/index.html] [--dev]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';

const ROOT = dirname(new URL(import.meta.url).pathname);
const req = createRequire(process.env.ESBUILD_BASE || '/tmp/rb/package.json');
const esbuild = req('esbuild');

const args = process.argv.slice(2);
const getArg = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : def;
};
const dev = args.includes('--dev');
const glbPath = resolve(ROOT, getArg('--glb', process.env.GLB || '/tmp/cds/x/Aeris-R09-Archive/Aeris/Aeris-R09.glb'));
const outPath = resolve(ROOT, getArg('--out', 'dist/index.html'));

async function main() {
  const t0 = Date.now();
  const result = await esbuild.build({
    entryPoints: [resolve(ROOT, 'src/main.js')],
    bundle: true,
    format: 'iife',
    target: ['chrome110'],
    minify: !dev,
    sourcemap: dev ? 'inline' : false,
    legalComments: 'none',
    nodePaths: ['/tmp/rb/node_modules'],
    write: false,
    logLevel: 'warning',
  });
  let js = result.outputFiles[0].text;
  js = js.replace(/<\/script/gi, '<\\/script');
  console.log(`bundle  ${(js.length / 1024).toFixed(0)} kB`);

  const glb = await readFile(glbPath);
  const gz = gzipSync(glb, { level: 9 });
  const b64 = gz.toString('base64');
  console.log(`payload ${(glb.length / 1e6).toFixed(2)} MB → gzip ${(gz.length / 1e6).toFixed(2)} MB → b64 ${(b64.length / 1e6).toFixed(2)} MB`);

  let html = await readFile(resolve(ROOT, 'src/index.html'), 'utf8');
  html = html.replace('__PAYLOAD__', () => b64);
  html = html.replace('__APP__', () => js);
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, html);
  console.log(`wrote ${outPath} (${(html.length / 1e6).toFixed(2)} MB) in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

main().catch((e) => { console.error(e); process.exit(1); });
