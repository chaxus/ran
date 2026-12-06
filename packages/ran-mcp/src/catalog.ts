import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ComponentProperty {
  name: string;
  type?: string;
  desc?: string;
}

export interface ComponentEvent {
  name: string;
  detail?: string[];
  desc?: string;
}

export interface ComponentElement {
  tag: string;
  file: string;
  attributes: string[];
  properties?: ComponentProperty[];
  events?: ComponentEvent[];
  slots?: Array<{ name: string; desc?: string }>;
  parts?: Array<{ name: string; desc?: string }>;
  cssProperties?: Array<{ name: string; desc?: string }>;
}

export interface ComponentsManifest {
  count: number;
  elements: ComponentElement[];
}

export interface ValidationIssue {
  file: string;
  tag: string;
  attribute?: string;
  message: string;
  validAttributes?: string[];
}

export interface ValidationResult {
  valid: boolean;
  issueCount: number;
  issues: ValidationIssue[];
}

export interface LookupResult {
  tag: string;
  importPath: string;
  attributes: string[];
  properties: ComponentProperty[];
  events: ComponentEvent[];
  slots: Array<{ name: string; desc?: string }>;
  cssParts: Array<{ name: string; desc?: string }>;
  cssProperties: Array<{ name: string; desc?: string }>;
  example: string;
}

const TAG_PREFIX_RE = /^r-([a-z0-9-]+)(?:$|[\s/])/i;
const ATTR_RE = /([:@]?[A-Za-z_:][\w:.-]*)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g;

const kebab = (name: string): string =>
  name
    .replace(/^[:@]/, '')
    .replace(/^r-/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/_/g, '-')
    .toLowerCase();

const isSkippableAttr = (name: string): boolean => {
  if (name.startsWith('on') && name.length > 2) return true;
  if (name.startsWith('data-') || name.startsWith('aria-')) return true;
  if (name.startsWith('@') || name.startsWith(':') || name.startsWith('v-') || name.startsWith('x-')) return true;
  return ['class', 'className', 'style', 'id', 'key', 'ref', 'slot', 'part', 'exportparts'].includes(name);
};

export const resolveComponentsManifestPath = (cwd = process.cwd()): string => {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(cwd, 'node_modules/ranui/docs/COMPONENTS.json'),
    resolve(cwd, 'packages/ranui/docs/COMPONENTS.json'),
    resolve(here, '../../ranui/docs/COMPONENTS.json'),
    resolve(here, '../../../node_modules/ranui/docs/COMPONENTS.json'),
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  throw new Error('Could not locate ranui/docs/COMPONENTS.json. Install `ranui` or run inside the `ran` workspace.');
};

export const loadCatalog = (manifestPath?: string): ComponentsManifest => {
  const path = manifestPath ?? resolveComponentsManifestPath();
  return JSON.parse(readFileSync(path, 'utf8')) as ComponentsManifest;
};

const importPathFor = (tag: string): string => {
  const sub = tag === 'r-img' ? 'image' : tag.replace(/^r-/, '');
  return `ranui/${sub}`;
};

export const lookupComponent = (catalog: ComponentsManifest, query: string): LookupResult[] => {
  const q = query.trim().toLowerCase().replace(/^</, '').replace(/>$/, '');
  const exact = catalog.elements.filter((el) => el.tag === q || el.tag === `r-${q}`);
  const matches =
    exact.length > 0
      ? exact
      : catalog.elements.filter(
          (el) =>
            el.tag.includes(q) ||
            el.attributes.some((a) => a.toLowerCase().includes(q)) ||
            (el.properties ?? []).some((p) => p.name.toLowerCase().includes(q)),
        );

  return matches.slice(0, 5).map((el) => {
    const sampleAttr = el.attributes[0] ? ` ${el.attributes[0]}=""` : '';
    return {
      tag: el.tag,
      importPath: importPathFor(el.tag),
      attributes: el.attributes,
      properties: el.properties ?? [],
      events: el.events ?? [],
      slots: el.slots ?? [],
      cssParts: el.parts ?? [],
      cssProperties: el.cssProperties ?? [],
      example: `<${el.tag}${sampleAttr}></${el.tag}>`,
    };
  });
};

export const listComponents = (
  catalog: ComponentsManifest,
  filter?: string,
): Array<{ tag: string; importPath: string; attributes: string[] }> => {
  const f = filter?.trim().toLowerCase();
  return catalog.elements
    .filter((el) => !f || el.tag.includes(f))
    .map((el) => ({
      tag: el.tag,
      importPath: importPathFor(el.tag),
      attributes: el.attributes,
    }));
};

export const validateMarkup = (
  catalog: ComponentsManifest,
  code: string,
  filename = 'snippet.html',
): ValidationResult => {
  const allowed = new Map<string, { all: Set<string>; attrs: string[] }>();
  for (const el of catalog.elements) {
    const set = new Set<string>();
    for (const a of el.attributes) set.add(a.toLowerCase());
    for (const p of el.properties ?? []) {
      set.add(p.name.toLowerCase());
      set.add(kebab(p.name));
    }
    allowed.set(el.tag, { all: set, attrs: el.attributes });
  }

  const issues: ValidationIssue[] = [];
  let pos = 0;
  while (pos < code.length) {
    const lt = code.indexOf('<', pos);
    if (lt === -1) break;
    const gt = code.indexOf('>', lt + 1);
    if (gt === -1) break;
    pos = gt + 1;

    const inner = code.slice(lt + 1, gt);
    if (inner.startsWith('/')) continue;
    const tagMatch = TAG_PREFIX_RE.exec(inner);
    if (!tagMatch) continue;

    const tag = `r-${tagMatch[1]!.toLowerCase()}`;
    const entry = allowed.get(tag);
    if (!entry) {
      issues.push({
        file: filename,
        tag,
        message: `Unknown ranui tag <${tag}>`,
      });
      continue;
    }
    const attrChunk = inner.slice(tagMatch[0].length);
    for (const am of attrChunk.matchAll(ATTR_RE)) {
      const rawName = am[1];
      if (!rawName || isSkippableAttr(rawName)) continue;
      const normalized = kebab(rawName);
      if (!entry.all.has(normalized) && !entry.all.has(rawName.toLowerCase())) {
        issues.push({
          file: filename,
          tag,
          attribute: rawName,
          message: `Unknown attribute \`${rawName}\` on <${tag}>`,
          validAttributes: entry.attrs,
        });
      }
    }
  }

  return {
    valid: issues.length === 0,
    issueCount: issues.length,
    issues,
  };
};
