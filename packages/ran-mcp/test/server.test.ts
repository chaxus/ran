import assert from 'node:assert/strict';
import test from 'node:test';
import { loadCatalog } from '../src/catalog.ts';
import { handleRequest } from '../src/server.ts';

const catalog = loadCatalog();

test('initialize and tools/list expose ran_lookup, ran_validate, and ran_list_components', () => {
  const init = handleRequest({ jsonrpc: '2.0', id: 1, method: 'initialize' }, catalog);
  assert.ok(init?.result);

  const list = handleRequest({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, catalog);
  assert.ok(list);
  const tools = (list.result as { tools: Array<{ name: string }> }).tools;
  assert.deepEqual(
    tools.map((t) => t.name),
    ['ran_lookup', 'ran_validate', 'ran_list_components'],
  );
});

test('ran_lookup returns compact structured contract for r-button', () => {
  const res = handleRequest(
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'ran_lookup', arguments: { query: 'button' } } },
    catalog,
  );
  assert.ok(res);
  const text = (res.result as { content: Array<{ text: string }> }).content[0]!.text;
  const parsed = JSON.parse(text) as { count: number; matches: Array<{ tag: string; importPath: string }> };
  assert.equal(parsed.count, 1);
  assert.equal(parsed.matches[0]!.tag, 'r-button');
  assert.equal(parsed.matches[0]!.importPath, 'ranui/button');
});

test('ran_validate passes valid markup and catches hallucinated tags and attributes', () => {
  const ok = handleRequest(
    {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'ran_validate', arguments: { code: '<r-button type="primary">Save</r-button>' } },
    },
    catalog,
  );
  assert.ok(ok);
  assert.equal((ok.result as { isError?: boolean }).isError, false);

  const bad = handleRequest(
    {
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: {
        name: 'ran_validate',
        arguments: { code: '<r-button variant="ghost">Save</r-button><r-nonexistent></r-nonexistent>' },
      },
    },
    catalog,
  );
  assert.ok(bad);
  assert.equal((bad.result as { isError?: boolean }).isError, true);
  const report = JSON.parse((bad.result as { content: Array<{ text: string }> }).content[0]!.text) as {
    valid: boolean;
    issueCount: number;
    issues: Array<{ tag: string; attribute?: string }>;
  };
  assert.equal(report.valid, false);
  assert.equal(report.issueCount, 2);
  assert.equal(report.issues[0]!.attribute, 'variant');
  assert.equal(report.issues[1]!.tag, 'r-nonexistent');

  const selfClosing = handleRequest(
    {
      jsonrpc: '2.0',
      id: 51,
      method: 'tools/call',
      params: { name: 'ran_validate', arguments: { code: '<r-button/><r-button type="primary" />' } },
    },
    catalog,
  );
  assert.ok(selfClosing);
  assert.equal((selfClosing.result as { isError?: boolean }).isError, false);

  const start = performance.now();
  const pathological = handleRequest(
    {
      jsonrpc: '2.0',
      id: 52,
      method: 'tools/call',
      params: { name: 'ran_validate', arguments: { code: `<r--${'\t'.repeat(50000)}` } },
    },
    catalog,
  );
  assert.ok(pathological);
  assert.equal((pathological.result as { isError?: boolean }).isError, false);
  assert.ok(performance.now() - start < 500, 'ran_validate should stay linear on unclosed tags');
});

test('ran_list_components returns all 43 custom elements', () => {
  const res = handleRequest(
    { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'ran_list_components', arguments: {} } },
    catalog,
  );
  assert.ok(res);
  const parsed = JSON.parse((res.result as { content: Array<{ text: string }> }).content[0]!.text) as {
    count: number;
  };
  assert.equal(parsed.count, 43);
});
