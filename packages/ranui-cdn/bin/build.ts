import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const cdnRoot = resolve(here, '..');
const cdnDist = resolve(cdnRoot, 'dist');
const ranuiRoot = resolve(cdnRoot, '../ranui');
const ranuiBin = resolve(ranuiRoot, 'node_modules/.bin');

rmSync(cdnDist, { recursive: true, force: true });
mkdirSync(cdnDist, { recursive: true });

const env = { ...process.env, RANUI_IIFE_OUT_DIR: cdnDist };

execFileSync(join(ranuiBin, 'vite'), ['build', '-c', './build/config.bundle.ts'], {
  cwd: ranuiRoot,
  env,
  stdio: 'inherit',
});
execFileSync(join(ranuiBin, 'tsx'), ['./bin/build-iife.ts'], {
  cwd: ranuiRoot,
  env,
  stdio: 'inherit',
});

const licenseFile = join(cdnDist, 'IIFE-LICENSES.md');
const fontNotice =
  '\n## Bundled mathematical fonts\n\nSee the `ranui` package (`dist/third-party/math-fonts/NOTICE.md`) for Latin Modern Math and Temml/KaTeX font assets embedded in the JavaScript.\n';
if (existsSync(licenseFile)) {
  const text = readFileSync(licenseFile, 'utf8');
  if (!text.includes('## Bundled mathematical fonts')) {
    writeFileSync(licenseFile, text + fontNotice);
  }
}

console.log('Built standalone ranui IIFE CDN bundles into packages/ranui-cdn/dist');
