---
name: ranpress
description: Build fast, verified static sites with @alixex/ranpress (frontmatter, Markdown + Shiki, incremental build cache, search index, host-faithful preview/dev, and dist verification).
---

# Using `@alixex/ranpress`

`@alixex/ranpress` is a mechanism-only static site generator (no opinions about routes, themes, or templates). Compose it with `@alixex/ranview/static` and `ranui`.

## Core Primitives

- **Discovery & Frontmatter**: `readSources`, `parseFrontmatter`
- **Markdown**: `createMarkdown`, `slugify`, `truncate`, `DEFAULT_LANGS`
- **Incremental Build Cache**: `createBuildCache(cacheDir, versionKey)` — hashes input content with SHA-256 and reuses compiled HTML/TOC/metadata across rebuilds (`get`, `set`, `flush`, `stats`)
- **Output & Verification**: `prepareDist`, `writeOut`, `dropViteManifest`, `verifyDist`, `verifyOrExit`
- **Search & Feeds**: `buildIndex`, `tokenize`, `renderSitemap`
- **Host-Faithful Local Servers**: `createPreviewServer`, `createDevServer` (mirrors Cloudflare `_redirects`, 308 directory redirects, and real 404 status codes)

## Incremental Build Pattern

```ts
import { createBuildCache, createMarkdown, parseFrontmatter } from '@alixex/ranpress';

const cache = createBuildCache('.ranpress/cache', 'v1');
const md = await createMarkdown();

for (const file of files) {
  const digest = cache.hash(file.raw);
  let rendered = cache.get<{ html: string }>(file.path, digest);
  if (!rendered) {
    const { body } = parseFrontmatter(file.raw);
    rendered = { html: md.render(body).html };
    cache.set(file.path, digest, rendered);
  }
}
cache.flush();
```

## Critical Pitfalls

1. **Always run `verifyDist` / `verifyOrExit` in CI**: Catches broken internal links, missing assets, and redirect loops before deployment.
2. **Bump `versionKey` in `createBuildCache`** whenever you change your Markdown renderer plugins or page template structure.
3. **Check installed version**: Always verify exported symbols against the host's installed `node_modules/@alixex/ranpress/README.md` and `dist/*.d.ts`.
4. **`vite` is an optional `peerDependency` (`>=7.0.0`)**: `prepareDist` lazy-imports `vite` at runtime. Install `vite` in the host project when calling `prepareDist`; Markdown, search, cache, sitemap, verify, and preview/dev servers work without installing `vite`.
