import { copyFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
await mkdir(dist, { recursive: true });
await Promise.all([
  copyFile(new URL('index.html', import.meta.url), new URL('index.html', dist)),
  copyFile(new URL('app.css', import.meta.url), new URL('app.css', dist)),
  build({
    entryPoints: [fileURLToPath(new URL('app.mjs', import.meta.url))],
    outfile: fileURLToPath(new URL('app.js', dist)),
    bundle: true,
    format: 'esm',
    target: 'es2022',
    minify: true,
  }),
]);
