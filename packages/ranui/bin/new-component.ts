/**
 * Canonical component scaffolder for `ranui`.
 *
 * Usage:
 *   pnpm -F ranui new:component <kebab-name> [--dry-run] [--root <dir>]
 *
 * Creates `components/<name>/index.ts`, `components/<name>/index.less`, and
 * `test/unit/<name>.contract.test.ts` following `docs/REFERENCE.md` and `docs/CODING.md`.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ScaffoldFile {
  relativePath: string;
  content: string;
}

export interface ScaffoldResult {
  name: string;
  tag: string;
  className: string;
  files: ScaffoldFile[];
}

const VALID_NAME_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

export const toPascalCase = (kebab: string): string =>
  kebab
    .split('-')
    .map((part) => (part[0] ? part[0].toUpperCase() + part.slice(1) : ''))
    .join('');

export const planComponentScaffold = (rawName: string): ScaffoldResult => {
  const name = rawName.trim().toLowerCase().replace(/^r-/, '');
  if (!VALID_NAME_RE.test(name)) {
    throw new Error(
      `Invalid component name "${rawName}". Expected lowercase kebab-case (e.g. "badge" or "date-picker").`,
    );
  }
  const tag = `r-${name}`;
  const className = toPascalCase(name);

  const indexTs = `import componentCss from './index.less?inline';
import { createRef, Div, EventManager, Slot } from '@/utils/builder';
import { RanElement } from '@/utils/ssr';
import { ensureShadowRoot, shadowPart, syncSheetAttribute } from '@/utils/component';
import { defineSSR } from '@/utils/ssr-registry';

export class ${className} extends RanElement {
  _events = new EventManager();
  _shadowDom!: ShadowRoot;
  _rootEl!: HTMLElement;

  static get observedAttributes(): string[] {
    return ['sheet'];
  }

  constructor() {
    super();
    this._shadowDom = ensureShadowRoot(this, componentCss);
    const rootRef = createRef<HTMLDivElement>();
    this._shadowDom.appendChild(
      Div()
        .class('ran-${name}')
        .attr('part', '${name}')
        .ref(rootRef)
        .children(Slot())
        .build(),
    );
    this._rootEl = shadowPart(rootRef, '${name}');
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    if (name === 'sheet') syncSheetAttribute(this._shadowDom, newValue);
  }

  disconnectedCallback(): void {
    this._events.clear();
  }
}

defineSSR('${tag}', ${className});
export default ${className};
`;

  const indexLess = `:host {
  display: inline-flex;
  box-sizing: border-box;
  font-family: var(--ran-font-family, inherit);
  color: var(--ran-text-color, inherit);
}

.ran-${name} {
  display: inline-flex;
  align-items: center;
}
`;

  const testTs = `import { describe, expect, it } from 'vitest';
import { ${className} } from '../../components/${name}';

describe('<${tag}>', () => {
  it('registers and renders its shadow part', () => {
    expect(customElements.get('${tag}')).toBe(${className});
    const el = document.createElement('${tag}') as ${className};
    document.body.appendChild(el);
    expect(el._rootEl.getAttribute('part')).toBe('${name}');
    el.remove();
  });
});
`;

  return {
    name,
    tag,
    className,
    files: [
      { relativePath: `components/${name}/index.ts`, content: indexTs },
      { relativePath: `components/${name}/index.less`, content: indexLess },
      { relativePath: `test/unit/${name}.contract.test.ts`, content: testTs },
    ],
  };
};

export const writeComponentScaffold = (
  rawName: string,
  options: { root?: string; dryRun?: boolean } = {},
): ScaffoldResult => {
  const root = options.root ?? resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const plan = planComponentScaffold(rawName);
  const componentDir = join(root, 'components', plan.name);
  if (existsSync(componentDir)) {
    throw new Error(`Component directory already exists: ${componentDir}`);
  }
  if (!options.dryRun) {
    for (const file of plan.files) {
      const target = join(root, file.relativePath);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, file.content, 'utf8');
    }
  }
  return plan;
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const rootIdx = args.indexOf('--root');
  const root = rootIdx !== -1 ? args[rootIdx + 1] : undefined;
  const name = args.find((arg, i) => !arg.startsWith('--') && i !== rootIdx + 1);
  if (!name) {
    console.error('Usage: pnpm -F ranui new:component <kebab-name> [--dry-run] [--root <dir>]');
    process.exit(1);
  }
  const result = writeComponentScaffold(name, { root, dryRun });
  const verb = dryRun ? 'Would create' : 'Created';
  for (const file of result.files) {
    console.log(`${verb}: packages/ranui/${file.relativePath}`);
  }
  console.log(`\nNext steps for <${result.tag}> (${result.className}):`);
  console.log(
    `  1. Add '${result.name}': resolve(__dirname, 'components/${result.name}/index.ts') to componentEntries in vite.config.ts`,
  );
  console.log(`  2. Add "./${result.name}" to exports and "./dist/${result.name}.js" to sideEffects in package.json`);
  console.log(`  3. Export ${result.className} from packages/ranui/index.ts (if part of the barrel)`);
  console.log(`  4. Run: pnpm -F ranui doc:api && pnpm -F ranui doc:style && pnpm -F ranui verify:design`);
}
