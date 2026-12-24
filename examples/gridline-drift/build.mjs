import * as esbuild from 'esbuild';

await esbuild.build({
  entryPoints: {
    game: 'main.ts',
    previewcar: 'previewcar.ts',
    previewmap: 'previewmap.ts',
    'index-2d': 'index2d.ts',
  },
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outdir: 'assets',
  alias: {
    three: './vendor/three.module.js',
    'three/addons': './vendor/examples/jsm',
  },
});
console.log('built assets/game.js, assets/previewcar.js, assets/previewmap.js, assets/index-2d.js');
