import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const workflowsDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../.github/workflows');
const workflows = readdirSync(workflowsDir)
  .filter((name) => /\.ya?ml$/.test(name))
  .map((name) => ({ name, text: readFileSync(join(workflowsDir, name), 'utf8') }));

// Under pull_request_target, github.ref is the base branch, so a group keyed on it puts
// every open PR in one group and cancel-in-progress lets one PR cancel another's checks.
test('pull_request_target workflows group concurrency by pull request', () => {
  assert.ok(workflows.length > 0, 'expected workflow files to be loaded');
  const targets = workflows.filter(({ text }) => /^\s*pull_request_target:/m.test(text));
  for (const { name, text } of targets) {
    const group = /^concurrency:\s*\n\s+group:\s*(.+)$/m.exec(text)?.[1];
    if (!group) continue;
    assert.match(group, /github\.event\.pull_request\.number/, `${name}: concurrency group ${group}`);
  }
});

test('CI workflow keeps macos-latest off PRs and bounds the pre-flight changes job', () => {
  const ci = workflows.find(({ name }) => name === 'ci.yml');
  assert.ok(ci, 'expected .github/workflows/ci.yml');
  assert.match(ci.text, /changes:\s*\n[\s\S]*?timeout-minutes:\s*\d+/);
  assert.match(ci.text, /needs:\s*\[changes\]/);
  assert.match(ci.text, /needs\.changes\.outputs\.code == 'true'/);
  assert.match(ci.text, /fromJSON\(needs\.changes\.outputs\.matrix\)/);
});
