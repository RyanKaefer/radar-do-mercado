// Gera ../cinematic.js, a cinematic que toca quando a pessoa cria a conta.
// Uso: npm i esbuild three opentype.js polygon-clipping @fontsource/sofia-sans-extra-condensed em outra pasta e, aqui, NODE_PATH=<node_modules> node construir.mjs
import { createRequire } from 'node:module'; import fs from 'node:fs'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
const mod = process.env.NODE_PATH.split(';')[0], esbuild = createRequire(mod + '/x.js')('esbuild'), aqui = f => fileURLToPath(new URL(f, import.meta.url));
await esbuild.build({ entryPoints: [aqui('cinematic.js')], outfile: aqui('../cinematic.js'), bundle: true, nodePaths: [mod], minify: true, format: 'iife', globalName: 'BV', loader: { '.woff': 'binary', '.svg': 'text' }, target: 'es2020' });
const js = fs.readFileSync(aqui('../cinematic.js')); console.log('cinematic.js:', js.length >> 10, 'KB, compactada:', zlib.gzipSync(js).length >> 10, 'KB');
