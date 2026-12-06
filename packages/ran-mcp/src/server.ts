import { createInterface } from 'node:readline';
import { listComponents, loadCatalog, lookupComponent, validateMarkup } from './catalog.ts';
import type { ComponentsManifest } from './catalog.ts';

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string };
}

const TOOLS = [
  {
    name: 'ran_lookup',
    description:
      'Look up a ranui Web Component by tag or keyword (e.g. "button", "r-modal", "mermaid") and return its exact attributes, properties, events, slots, CSS parts, and import path.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Tag name or keyword (e.g. "r-button", "modal", "markdown").' },
      },
      required: ['query'],
    },
  },
  {
    name: 'ran_validate',
    description:
      'Validate `<r-*>` tags and attribute names in an HTML, JSX, TSX, Vue, or Svelte snippet against the installed ranui component manifest.',
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string', description: 'Markup or component source snippet containing `<r-*>` elements.' },
        filename: { type: 'string', description: 'Optional filename for diagnostic reporting.' },
      },
      required: ['code'],
    },
  },
  {
    name: 'ran_list_components',
    description: 'List all available `<r-*>` ranui Web Components with their import paths and observed attributes.',
    inputSchema: {
      type: 'object',
      properties: {
        filter: { type: 'string', description: 'Optional substring filter for tag names.' },
      },
    },
  },
];

export const handleRequest = (req: JsonRpcRequest, catalog: ComponentsManifest): JsonRpcResponse | null => {
  // JSON-RPC notifications have no id and require no response
  if (req.id === undefined) return null;

  if (req.method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id: req.id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: '@alixex/ran-mcp', version: '0.1.0' },
      },
    };
  }

  if (req.method === 'ping') {
    return { jsonrpc: '2.0', id: req.id, result: {} };
  }

  if (req.method === 'tools/list') {
    return { jsonrpc: '2.0', id: req.id, result: { tools: TOOLS } };
  }

  if (req.method === 'tools/call') {
    const name = String(req.params?.name ?? '');
    const args = (req.params?.arguments ?? {}) as Record<string, unknown>;

    if (name === 'ran_lookup') {
      const query = String(args.query ?? '');
      const matches = lookupComponent(catalog, query);
      return {
        jsonrpc: '2.0',
        id: req.id,
        result: {
          content: [{ type: 'text', text: JSON.stringify({ query, count: matches.length, matches }, null, 2) }],
        },
      };
    }

    if (name === 'ran_validate') {
      const code = String(args.code ?? '');
      const filename = args.filename ? String(args.filename) : 'snippet.html';
      const report = validateMarkup(catalog, code, filename);
      return {
        jsonrpc: '2.0',
        id: req.id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(report, null, 2) }],
          isError: !report.valid,
        },
      };
    }

    if (name === 'ran_list_components') {
      const filter = args.filter ? String(args.filter) : undefined;
      const items = listComponents(catalog, filter);
      return {
        jsonrpc: '2.0',
        id: req.id,
        result: {
          content: [{ type: 'text', text: JSON.stringify({ count: items.length, components: items }, null, 2) }],
        },
      };
    }

    return {
      jsonrpc: '2.0',
      id: req.id,
      error: { code: -32601, message: `Unknown tool: ${name}` },
    };
  }

  return {
    jsonrpc: '2.0',
    id: req.id,
    error: { code: -32601, message: `Method not found: ${req.method}` },
  };
};

export const startStdioServer = (manifestPath?: string): void => {
  const catalog = loadCatalog(manifestPath);
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const req = JSON.parse(trimmed) as JsonRpcRequest;
      const res = handleRequest(req, catalog);
      if (res) process.stdout.write(`${JSON.stringify(res)}\n`);
    } catch (err) {
      const res: JsonRpcResponse = {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: `Parse error: ${(err as Error).message}` },
      };
      process.stdout.write(`${JSON.stringify(res)}\n`);
    }
  });
};
