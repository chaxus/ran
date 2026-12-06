import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export interface CacheStats {
  hits: number;
  misses: number;
  entries: number;
}

export interface BuildCache {
  /** Hash arbitrary input string(s) into a deterministic SHA-256 hex digest. */
  hash(...parts: string[]): string;
  /** Return cached value if key exists and content hash matches; otherwise undefined. */
  get<T>(key: string, contentHash: string): T | undefined;
  /** Store a JSON-serializable value under key + content hash. */
  set<T>(key: string, contentHash: string, value: T): void;
  /** Persist dirty changes to disk. Safe to call repeatedly; no-op if unchanged. */
  flush(): void;
  /** Current session hit/miss/entry counts for build telemetry. */
  stats(): CacheStats;
}

interface StoredEnvelope {
  version: string;
  entries: Record<string, { hash: string; value: unknown }>;
}

/**
 * Content-addressed incremental build cache for SSG pipelines.
 *
 * Unchanged Markdown/frontmatter inputs reuse compiled HTML, TOC, and metadata across
 * rebuilds instead of re-running syntax highlighting and math rendering on every file.
 */
export const createBuildCache = (cacheDir: string, versionKey = '1'): BuildCache => {
  const filePath = join(cacheDir, 'build-cache.json');
  let entries: Record<string, { hash: string; value: unknown }> = {};
  let dirty = false;
  let hits = 0;
  let misses = 0;

  if (existsSync(filePath)) {
    try {
      const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as Partial<StoredEnvelope>;
      if (parsed.version === versionKey && parsed.entries && typeof parsed.entries === 'object') {
        entries = parsed.entries;
      }
    } catch {
      entries = {};
    }
  }

  const hash = (...parts: string[]): string => {
    const h = createHash('sha256');
    for (const part of parts) {
      h.update(part);
      h.update('\0');
    }
    return h.digest('hex');
  };

  const get = <T>(key: string, contentHash: string): T | undefined => {
    const record = entries[key];
    if (record && record.hash === contentHash) {
      hits++;
      return record.value as T;
    }
    misses++;
    return undefined;
  };

  const set = <T>(key: string, contentHash: string, value: T): void => {
    entries[key] = { hash: contentHash, value };
    dirty = true;
  };

  const flush = (): void => {
    if (!dirty) return;
    mkdirSync(dirname(filePath), { recursive: true });
    const payload: StoredEnvelope = { version: versionKey, entries };
    writeFileSync(filePath, JSON.stringify(payload), 'utf8');
    dirty = false;
  };

  const stats = (): CacheStats => ({
    hits,
    misses,
    entries: Object.keys(entries).length,
  });

  return { hash, get, set, flush, stats };
};
