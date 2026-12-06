import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

interface ComponentProp {
  name: string;
  type?: string;
  desc?: string;
}

interface ComponentEvent {
  name: string;
  detail?: string[];
  desc?: string;
}

interface ComponentEntry {
  tag: string;
  file: string;
  attributes?: string[];
  properties?: ComponentProp[];
  events?: ComponentEvent[];
  slots?: Array<{ name: string; desc?: string }>;
  parts?: Array<{ name: string; desc?: string }>;
  cssProperties?: Array<{ name: string; desc?: string }>;
  description?: string;
}

interface ComponentsDoc {
  count: number;
  elements: ComponentEntry[];
}

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(here, '..');
const componentsJsonPath = resolve(pkgRoot, 'docs/COMPONENTS.json');
const cemOutPath = resolve(pkgRoot, 'custom-elements.json');

const toClassName = (tag: string): string =>
  tag
    .split('-')
    .map((part) => (part ? part[0]!.toUpperCase() + part.slice(1) : ''))
    .join('') + 'Element';

const doc = JSON.parse(readFileSync(componentsJsonPath, 'utf8')) as ComponentsDoc;

const modules = doc.elements.map((el) => {
  const propMap = new Map((el.properties ?? []).map((p) => [p.name.toLowerCase(), p]));
  const attributes = (el.attributes ?? []).map((attr) => {
    const matched = propMap.get(attr.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()).toLowerCase());
    return {
      name: attr,
      ...(matched?.type ? { type: { text: matched.type } } : {}),
      ...(matched?.desc ? { description: matched.desc } : {}),
    };
  });
  const members = (el.properties ?? []).map((p) => ({
    kind: 'field',
    name: p.name,
    ...(p.type ? { type: { text: p.type } } : {}),
    ...(p.desc ? { description: p.desc } : {}),
  }));
  const events = (el.events ?? []).map((ev) => ({
    name: ev.name,
    type: {
      text: ev.detail?.length ? `CustomEvent<{ ${ev.detail.map((d) => `${d}: unknown`).join('; ')} }>` : 'CustomEvent',
    },
    ...(ev.desc ? { description: ev.desc } : {}),
  }));

  return {
    kind: 'javascript-module',
    path: el.file,
    declarations: [
      {
        kind: 'class',
        name: toClassName(el.tag),
        tagName: el.tag,
        customElement: true,
        ...(el.description ? { description: el.description } : {}),
        ...(attributes.length ? { attributes } : {}),
        ...(members.length ? { members } : {}),
        ...(events.length ? { events } : {}),
        ...(el.slots?.length
          ? { slots: el.slots.map((s) => ({ name: s.name, ...(s.desc ? { description: s.desc } : {}) })) }
          : {}),
        ...(el.parts?.length
          ? { cssParts: el.parts.map((p) => ({ name: p.name, ...(p.desc ? { description: p.desc } : {}) })) }
          : {}),
        ...(el.cssProperties?.length
          ? {
              cssProperties: el.cssProperties.map((c) => ({
                name: c.name,
                ...(c.desc ? { description: c.desc } : {}),
              })),
            }
          : {}),
      },
    ],
    exports: [
      {
        kind: 'custom-element-definition',
        name: el.tag,
        declaration: { name: toClassName(el.tag), module: el.file },
      },
    ],
  };
});

const cem = {
  schemaVersion: '2.1.0',
  readme: 'README.md',
  modules,
};

writeFileSync(cemOutPath, JSON.stringify(cem, null, 2) + '\n', 'utf8');
console.log(`Generated custom-elements.json (${modules.length} custom elements)`);
