import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const builderPath = resolve(here, '../bin/build.ts');

test('CDN build script targets ranui IIFE bundles and licenses', () => {
  assert.equal(existsSync(builderPath), true);
  const src = readFileSync(builderPath, 'utf8');
  assert.ok(src.includes('config.bundle.ts'));
  assert.ok(src.includes('build-iife.ts'));
  assert.ok(src.includes('IIFE-LICENSES.md'));
});
