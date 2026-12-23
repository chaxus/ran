import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { scanChangelogSecrets, verifyChangelogsDir } from '../verify-changelogs.ts';

test('scanChangelogSecrets flags tokens, private keys, and personal local paths', () => {
  assert.deepEqual(scanChangelogSecrets('Updated /Users/me/project with `wrangler secret put NAME`.'), []);
  assert.ok(scanChangelogSecrets('token: ghp_1234567890abcdefghij123456').length > 0);
  assert.ok(scanChangelogSecrets('key: sk-ant-1234567890abcdefghijklmnop').length > 0);
  assert.ok(scanChangelogSecrets('-----BEGIN PRIVATE KEY-----\nabc').length > 0);
  const samplePersonalPath = ['', 'Users', 'alice', 'secret-repo'].join('/');
  assert.ok(scanChangelogSecrets(`path: ${samplePersonalPath}`).length > 0);
});

test('verifyChangelogsDir requires README index entries and clean content', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ran-changelogs-'));
  try {
    writeFileSync(
      join(dir, 'README.md'),
      '| Date | File | One-liner |\n| 2026-12-23 | [2026-12-23-ok.md](./2026-12-23-ok.md) | ok |\n',
    );
    writeFileSync(join(dir, '2026-12-23-ok.md'), '# 2026-12-23 — OK\n\nClean entry.\n');
    assert.deepEqual(verifyChangelogsDir(dir).failures, []);

    writeFileSync(join(dir, '2026-12-23-unindexed.md'), '# Unindexed\n');
    const res = verifyChangelogsDir(dir);
    assert.equal(res.failures.length, 1);
    assert.match(res.failures[0]!, /missing index row/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
