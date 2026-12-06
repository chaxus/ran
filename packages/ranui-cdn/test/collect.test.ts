import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const collectorPath = resolve(here, '../bin/collect.ts');

test('collector script exists and targets ranui IIFE artifacts', () => {
  assert.equal(existsSync(collectorPath), true);
  const src = readFileSync(collectorPath, 'utf8');
  assert.ok(src.includes('index.iife.js'));
  assert.ok(src.includes('IIFE-LICENSES.md'));
});
