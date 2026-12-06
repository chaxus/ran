import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const cdnDist = resolve(here, '../dist');
const ranuiDist = resolve(here, '../../ranui/dist');

if (!existsSync(resolve(ranuiDist, 'iife'))) {
  throw new Error('Missing packages/ranui/dist/iife — run `pnpm -F ranui build` first.');
}

rmSync(cdnDist, { recursive: true, force: true });
mkdirSync(cdnDist, { recursive: true });
cpSync(resolve(ranuiDist, 'iife'), resolve(cdnDist, 'iife'), { recursive: true });
if (existsSync(resolve(ranuiDist, 'index.iife.js'))) {
  cpSync(resolve(ranuiDist, 'index.iife.js'), resolve(cdnDist, 'index.iife.js'));
}
if (existsSync(resolve(ranuiDist, 'IIFE-LICENSES.md'))) {
  cpSync(resolve(ranuiDist, 'IIFE-LICENSES.md'), resolve(cdnDist, 'IIFE-LICENSES.md'));
}
console.log('Collected standalone ranui IIFE bundles into packages/ranui-cdn/dist');
