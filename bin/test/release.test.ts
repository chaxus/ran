import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  assertPublication,
  validatePlan,
  checkRegistry,
  verifyArtifacts,
  verifyPackedManifest,
  parsePackageSelection,
  RELEASE_PACKAGES,
} from '../release.ts';

const manifests = (): {
  name: string;
  version: string;
  engines: { node: string };
  dependencies: Record<string, string>;
}[] => [
  { name: 'ranuts', version: '0.5.0-rc.0', engines: { node: '>=24.0.0' }, dependencies: {} },
  {
    name: '@alixex/ranview',
    version: '0.2.0-rc.0',
    engines: { node: '>=24.0.0' },
    dependencies: { ranuts: 'workspace:*' },
  },
  {
    name: 'ranui',
    version: '0.5.0-rc.0',
    engines: { node: '>=24.0.0' },
    dependencies: { ranuts: 'workspace:*', '@alixex/ranview': 'workspace:*' },
  },
  {
    name: '@alixex/ranpress',
    version: '0.1.0-rc.0',
    engines: { node: '>=24.0.0' },
    dependencies: {},
  },
];

test('releases the libraries in dependency order and accepts a non-empty subset', () => {
  assert.deepEqual(
    RELEASE_PACKAGES.map((p) => p.name),
    manifests().map((p) => p.name),
  );
  const all = manifests();
  assert.equal(validatePlan(all, { tag: 'rc', nodeVersion: '24.0.0' }).length, 4);
  assert.equal(validatePlan([all[2]], { tag: 'rc', nodeVersion: '24.0.0', allowlist: all }).length, 1);
  assert.equal(validatePlan([all[0], all[2]], { tag: 'rc', allowlist: all }).length, 2);
});

test('rejects unsupported runtime, drifting engines and missing workspace dependencies', () => {
  assert.throws(() => validatePlan(manifests(), { tag: 'rc', nodeVersion: '23.11.0' }), /Node 24/);
  const engines = manifests();
  engines[2].engines.node = '>=20.19.0';
  assert.throws(() => validatePlan([engines[2]], { tag: 'rc', allowlist: engines }), /engines/);
  const dependencies = manifests();
  dependencies[2].dependencies.ranuts = '0.4.1-alpha.2';
  assert.throws(() => validatePlan([dependencies[2]], { tag: 'rc', allowlist: dependencies }), /workspace/);
});

test('requires an explicit matching channel and rejects unsafe versions or unknown packages', () => {
  assert.throws(() => validatePlan(manifests(), { tag: 'latest' }), /tag/);
  assert.throws(() => validatePlan(manifests(), { tag: 'beta' }), /tag/);
  const mixed = manifests();
  mixed[1].version = '0.2.0-beta.0';
  assert.throws(() => validatePlan(mixed, { tag: 'rc' }), /tag/);
  const invalid = manifests();
  invalid[0].version = '../escape';
  assert.throws(() => validatePlan(invalid, { tag: 'rc' }), /version/);
  assert.throws(
    () =>
      validatePlan([{ name: 'docs', version: '1.0.0', engines: { node: '>=24.0.0' }, dependencies: {} }], {
        tag: 'rc',
        allowlist: manifests(),
      }),
    /Unknown release package/,
  );
  assert.throws(
    () => validatePlan([manifests()[2], manifests()[0]], { tag: 'rc', allowlist: manifests() }),
    /dependency order/,
  );
  const stable = manifests().map((p) => ({ ...p, version: p.version.replace('-rc.0', '') }));
  assert.equal(validatePlan([stable[2]], { tag: 'latest', allowlist: stable }).length, 1);
});

test('package selection parses comma lists and treats all as the full set', () => {
  assert.equal(parsePackageSelection(undefined), undefined);
  assert.equal(parsePackageSelection(''), undefined);
  assert.equal(parsePackageSelection('all'), undefined);
  assert.deepEqual(parsePackageSelection('ranui'), ['ranui']);
  assert.deepEqual(parsePackageSelection('ranuts, ranui'), ['ranuts', 'ranui']);
});

test('registry preflight accepts only explicit 404s as unpublished versions', async () => {
  const calls: string[] = [];
  await checkRegistry(manifests(), {
    request: async (url) => {
      calls.push(url);
      return new Response('', { status: 404 });
    },
  });
  assert.equal(calls.length, 4);
  assert.ok(calls.some((url) => url.includes('%40alixex%2Franview')));
  assert.ok(calls.some((url) => url.includes('%40alixex%2Franpress')));
  for (const status of [200, 401, 403, 429, 500]) {
    await assert.rejects(
      checkRegistry(manifests(), { request: async () => new Response('{}', { status }) }),
      /published|registry/i,
    );
  }
  await assert.rejects(
    checkRegistry(manifests(), {
      request: async () => {
        throw new Error('offline');
      },
    }),
    /offline/,
  );
});

test('publish retries skip only archives whose registry integrity matches exactly', async () => {
  const plan = manifests().map((p) => ({ ...p, integrity: 'sha512-expected' }));
  const existing = await checkRegistry(plan, {
    resume: true,
    request: async () => Response.json({ dist: { integrity: 'sha512-expected' } }),
  });
  assert.equal(existing.size, 4);
  await assert.rejects(
    checkRegistry(plan, { resume: true, request: async () => Response.json({ dist: { integrity: 'sha512-other' } }) }),
    /integrity/,
  );
});

test('artifact verification rejects missing or changed bytes and unexpected paths', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'ran-release-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const { createHash } = await import('node:crypto');
  const plan = manifests();
  const packages = [];
  for (const [index, manifest] of plan.entries()) {
    const archive = `${RELEASE_PACKAGES[index].directory}-${manifest.version}.tgz`;
    const bytes = Buffer.from(manifest.name);
    await writeFile(join(root, archive), bytes);
    packages.push({
      name: manifest.name,
      version: manifest.version,
      archive,
      integrity: `sha512-${createHash('sha512').update(bytes).digest('base64')}`,
    });
  }
  const receipt = { tag: 'rc', packages };
  await writeFile(join(root, 'release.json'), JSON.stringify(receipt));
  assert.equal((await verifyArtifacts(root, plan, 'rc')).packages.length, 4);
  const subset = [packages[2]];
  await writeFile(join(root, 'release.json'), JSON.stringify({ tag: 'rc', packages: subset }));
  assert.equal((await verifyArtifacts(root, [plan[2]], 'rc')).packages.length, 1);
  await writeFile(join(root, 'release.json'), JSON.stringify(receipt));
  const first = join(root, packages[0].archive);
  const original = await readFile(first);
  await writeFile(first, 'modified');
  await assert.rejects(verifyArtifacts(root, plan, 'rc'), /integrity/);
  await writeFile(first, original);
  await rm(first);
  await assert.rejects(verifyArtifacts(root, plan, 'rc'), /ENOENT/);
  await writeFile(first, original);
  await assert.rejects(verifyArtifacts(root, plan, 'rc', { requireVerification: true }), /verify:release/);
  await writeFile(join(root, 'verified.json'), JSON.stringify({ artifacts: receipt }));
  await verifyArtifacts(root, plan, 'rc', { requireVerification: true });
  await writeFile(join(root, 'verified.json'), JSON.stringify({ artifacts: { ...receipt, tag: 'latest' } }));
  await assert.rejects(verifyArtifacts(root, plan, 'rc', { requireVerification: true }), /different release/);
  packages[0].archive = '../outside.tgz';
  await writeFile(join(root, 'release.json'), JSON.stringify(receipt));
  await assert.rejects(verifyArtifacts(root, plan, 'rc'), /archive/);
});

test('the repository declares one Node baseline, channel and build lifecycle', async () => {
  const { readPlan } = await import('../release.ts');
  const plan = await readPlan();
  assert.deepEqual(
    plan.map((p) => p.name),
    RELEASE_PACKAGES.map((p) => p.name),
  );
});

test('readPlan can target a single package and auto-skips versions already on npm', async () => {
  const { readPlan } = await import('../release.ts');
  const onlyRanui = await readPlan(undefined, { packages: ['ranui'], registry: false });
  assert.deepEqual(
    onlyRanui.map((p) => p.name),
    ['ranui'],
  );
  const workspace = await readPlan();
  const auto = await readPlan(undefined, {
    registry: true,
    request: async (url) => {
      const ranui = workspace.find((pkg) => pkg.name === 'ranui');
      if (url.endsWith(`/${ranui?.version}`) && url.includes('ranui')) return new Response('', { status: 404 });
      return Response.json({ dist: { integrity: 'sha512-other' } });
    },
  });
  assert.deepEqual(
    auto.map((p) => p.name),
    ['ranui'],
  );
  await assert.rejects(
    readPlan(undefined, {
      packages: ['ranui'],
      registry: true,
      request: async () => Response.json({ dist: {} }),
    }),
    /Nothing to release/,
  );
});

test('packed internal dependencies must resolve to the workspace library versions', () => {
  const plan = manifests();
  const packed = {
    ...plan[2],
    type: 'module',
    dependencies: { ranuts: plan[0].version, '@alixex/ranview': plan[1].version },
  };
  verifyPackedManifest(packed, plan[2], plan);
  for (const version of ['workspace:*', '0.4.1-alpha.2']) {
    assert.throws(() =>
      verifyPackedManifest({ ...packed, dependencies: { ...packed.dependencies, ranuts: version } }, plan[2], plan),
    );
  }
});

test('actual uploads require explicit intent, a clean main checkout and the original source commit', () => {
  const source = { confirm: true, preparedClean: true, commit: 'abc', head: 'abc', dirty: '', branch: 'main' };
  assertPublication(source);
  assertPublication({ ...source, branch: '', ciRef: 'refs/heads/main' });
  for (const changed of [
    { confirm: false },
    { preparedClean: false },
    { preparedClean: undefined },
    { head: 'other' },
    { dirty: ' M package.json' },
    { branch: 'codex/reliability-fixes' },
  ]) {
    assert.throws(() => assertPublication({ ...source, ...changed }));
  }
});
