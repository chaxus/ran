import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(here, '..');
const tokensLessPath = resolve(pkgRoot, 'theme/tokens.less');
const dtcgOutPath = resolve(pkgRoot, 'tokens.json');
const quickrefOutPath = resolve(pkgRoot, 'docs/TOKENS_QUICKREF.md');

const css = readFileSync(tokensLessPath, 'utf8');

// Extract top-level light-mode `--ran-*` declarations from the first :root block
const rootMatch = css.match(/:root\s*\{([\s\S]*?)\}/);
const rootBlock = rootMatch ? rootMatch[1]! : css;

const tokens = new Map<string, string>();
for (const m of rootBlock.matchAll(/(--ran-[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
  const name = m[1]!.trim();
  const value = m[2]!.trim().replace(/\s+/g, ' ');
  if (!tokens.has(name)) tokens.set(name, value);
}

const inferType = (name: string, value: string): string => {
  if (name.includes('color') || /^#|^rgba?\(|^hsla?\(|^oklch\(/.test(value)) return 'color';
  if (name.includes('font-family')) return 'fontFamily';
  if (name.includes('font-weight')) return 'fontWeight';
  if (name.includes('duration')) return 'duration';
  if (name.includes('ease')) return 'cubicBezier';
  if (name.includes('shadow')) return 'shadow';
  if (name.includes('z-')) return 'number';
  if (/^-?\d+(\.\d+)?(px|rem|em|%|vw|vh)$/.test(value)) return 'dimension';
  return 'string';
};

const groupFor = (name: string): string => {
  const stripped = name.replace(/^--ran-/, '');
  const prefix = stripped.split('-')[0] ?? 'other';
  if (['color', 'bg', 'text', 'border', 'blue', 'gray', 'red', 'green', 'amber'].includes(prefix)) return 'color';
  if (['space', 'size', 'gutter'].includes(prefix)) return 'dimension';
  if (prefix === 'radius') return 'radius';
  if (['font', 'line', 'letter'].includes(prefix)) return 'typography';
  if (prefix === 'motion') return 'motion';
  if (prefix === 'shadow' || prefix === 'focus') return 'elevation';
  if (prefix === 'z') return 'zIndex';
  return 'other';
};

const grouped: Record<string, Record<string, { $value: string; $type: string; $description: string }>> = {};
for (const [name, value] of tokens) {
  const group = groupFor(name);
  grouped[group] ??= {};
  const key = name.replace(/^--ran-/, '');
  grouped[group]![key] = {
    $value: value,
    $type: inferType(name, value),
    $description: `CSS custom property ${name}`,
  };
}

const dtcg = {
  $schema: 'https://tr.designtokens.org/format/',
  $description: 'W3C Design Tokens (DTCG) export for ranui public theme tokens, generated from theme/tokens.less.',
  ran: grouped,
};

writeFileSync(dtcgOutPath, JSON.stringify(dtcg, null, 2) + '\n', 'utf8');

const PRIORITY_TOKENS = [
  '--ran-color-bg',
  '--ran-color-bg-subtle',
  '--ran-color-bg-muted',
  '--ran-color-bg-hover',
  '--ran-color-text',
  '--ran-color-text-secondary',
  '--ran-color-border',
  '--ran-color-border-secondary',
  '--ran-color-border-hover',
  '--ran-color-focus',
  '--ran-focus-ring',
  '--ran-font-sans',
  '--ran-font-mono',
  '--ran-font-size',
  '--ran-radius-sm',
  '--ran-radius-md',
  '--ran-radius-lg',
  '--ran-radius-full',
  '--ran-space-1',
  '--ran-space-2',
  '--ran-space-3',
  '--ran-space-4',
  '--ran-space-6',
  '--ran-space-8',
  '--ran-motion-duration-fast',
  '--ran-motion-ease-standard',
  '--ran-motion-ease-smooth',
];

const rows = PRIORITY_TOKENS.filter((t) => tokens.has(t)).map((t) => `| \`${t}\` | \`${tokens.get(t)!}\` |`);
// Fallback: if fewer than 15 matched, append first 30 parsed tokens
if (rows.length < 15) {
  for (const [t, v] of [...tokens.entries()].slice(0, 30)) {
    if (!PRIORITY_TOKENS.includes(t)) rows.push(`| \`${t}\` | \`${v}\` |`);
  }
}

const quickref = `# ranui Design Tokens — 1-Page Quick Reference

Generated from \`theme/tokens.less\`. For machine-readable W3C DTCG JSON, import \`ranui/tokens.json\`. For per-component override tokens, see \`docs/style-tokens-public.md\`.

| Token | Default (Light) |
| --- | --- |
${rows.join('\n')}

## Theme Override Pattern

\`\`\`css
:root {
  --ran-color-bg: #faf9f6;
  --ran-color-text: #1c1b19;
  --ran-radius-md: 8px;
}
html[data-ran-theme='dark'] {
  --ran-color-bg: #111110;
  --ran-color-text: #eae8e3;
}
\`\`\`
`;

writeFileSync(quickrefOutPath, quickref, 'utf8');
console.log(`Generated tokens.json (${tokens.size} tokens) and docs/TOKENS_QUICKREF.md (${rows.length} quickref rows)`);
