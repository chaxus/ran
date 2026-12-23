/**
 * Verifies `changelogs/`:
 *   1. Every `changelogs/YYYY-MM-DD*.md` entry is indexed in `changelogs/README.md`.
 *   2. No changelog file contains secrets, private keys, tokens, or personal local paths.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { localPaths } from './verify-local-paths.ts';

const ENTRY_FILE = /^\d{4}-\d{2}-\d{2}(?:-[a-z0-9.-]+)?\.md$/;

const SECRET_PATTERNS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: 'GitHub PAT', pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/ },
  { label: 'GitHub fine-grained token', pattern: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/ },
  { label: 'OpenAI/Anthropic-style key', pattern: /\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}\b/ },
  { label: 'AWS access key', pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: 'PEM private key', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { label: 'npm token', pattern: /\bnpm_[A-Za-z0-9]{20,}\b/ },
];

export interface ChangelogCheckResult {
  failures: string[];
  checkedFiles: number;
}

export function scanChangelogSecrets(text: string): string[] {
  const hits: string[] = [];
  for (const { label, pattern } of SECRET_PATTERNS) {
    if (pattern.test(text)) hits.push(label);
  }
  const paths = localPaths(text);
  if (paths.length > 0) hits.push(`local path (${paths[0]})`);
  return hits;
}

export function verifyChangelogsDir(dir: string): ChangelogCheckResult {
  const failures: string[] = [];
  const entries = readdirSync(dir)
    .filter((name) => name.endsWith('.md') && name !== 'README.md')
    .sort();

  const readmePath = resolve(dir, 'README.md');
  const readme = readFileSync(readmePath, 'utf8');

  for (const hit of scanChangelogSecrets(readme)) {
    failures.push(`changelogs/README.md: potential secret or privacy leak (${hit})`);
  }

  for (const name of entries) {
    if (!ENTRY_FILE.test(name)) {
      failures.push(`changelogs/${name}: filename must match YYYY-MM-DD[-slug].md`);
    }
    if (!readme.includes(name)) {
      failures.push(`changelogs/${name}: missing index row in changelogs/README.md`);
    }
    const content = readFileSync(resolve(dir, name), 'utf8');
    for (const hit of scanChangelogSecrets(content)) {
      failures.push(`changelogs/${name}: potential secret or privacy leak (${hit})`);
    }
  }

  return { failures, checkedFiles: entries.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const { failures, checkedFiles } = verifyChangelogsDir(resolve(root, 'changelogs'));
  if (failures.length > 0) {
    for (const failure of failures) console.error(`✗ ${failure}`);
    process.exit(1);
  }
  console.log(`Changelogs: ok (${checkedFiles} entry file(s) verified, 0 privacy/secret leaks).`);
}
