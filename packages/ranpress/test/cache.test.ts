import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createBuildCache } from '../src/cache.ts';

const tempDirs: string[] = [];
const makeTempDir = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'ranpress-cache-'));
  tempDirs.push(dir);
  return dir;
};

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('createBuildCache', () => {
  it('persists entries across cache instances and invalidates on hash or version change', () => {
    const dir = makeTempDir();
    const cache1 = createBuildCache(dir, 'v1');
    const h1 = cache1.hash('# Hello', 'en');
    expect(cache1.get('hello.md', h1)).toBeUndefined();
    cache1.set('hello.md', h1, { html: '<h1>Hello</h1>', toc: [] });
    cache1.flush();

    const cache2 = createBuildCache(dir, 'v1');
    expect(cache2.get('hello.md', h1)).toEqual({ html: '<h1>Hello</h1>', toc: [] });
    expect(cache2.get('hello.md', cache2.hash('# Changed', 'en'))).toBeUndefined();
    expect(cache2.stats()).toEqual({ hits: 1, misses: 1, entries: 1 });

    // Bumping versionKey invalidates previous cache automatically
    const cache3 = createBuildCache(dir, 'v2');
    expect(cache3.get('hello.md', h1)).toBeUndefined();
    expect(cache3.stats().entries).toBe(0);
  });
});
