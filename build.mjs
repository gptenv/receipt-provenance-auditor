import { build } from 'esbuild';
await build({ entryPoints: ['worker.mjs'], outfile: 'dist/index.js', bundle: true, format: 'esm', platform: 'browser', target: 'es2022', external: ['node:*', 'url'], sourcemap: false, legalComments: 'none' });
console.log('Bundled Worker to dist/index.js');
