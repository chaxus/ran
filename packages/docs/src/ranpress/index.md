---
description: '@alixex/ranpress: mechanism-only static site generator behind ran.chaxus.com with frontmatter, Markdown + Shiki, incremental build cache, search index, and dist verification.'
---

# @alixex/ranpress

The mechanism-only static site generator behind [ran.chaxus.com](https://ran.chaxus.com/). It handles frontmatter, Markdown + Shiki rendering, content-hash incremental build caching, search indexing, host-faithful local preview/dev servers, and output verification — without dictating your routes, templates, or theme.

- **npm**: <a href="https://www.npmjs.com/package/@alixex/ranpress">`@alixex/ranpress`</a> ·
  **source**: <a href="https://github.com/chaxus/ran/tree/main/packages/ranpress">`packages/ranpress`</a>

```bash
npm install -D @alixex/ranpress
```

## Core capabilities

| Area                        | Exports                                                                           |
| --------------------------- | --------------------------------------------------------------------------------- |
| **Discovery & frontmatter** | `readSources`, `parseFrontmatter`                                                 |
| **Markdown & TOC**          | `createMarkdown`, `slugify`, `truncate`, `DEFAULT_LANGS`                          |
| **Incremental build cache** | `createBuildCache(cacheDir, versionKey)` (`hash`, `get`, `set`, `flush`, `stats`) |
| **Search & sitemap**        | `buildIndex`, `tokenize`, `renderSitemap`                                         |
| **Output & verification**   | `prepareDist`, `writeOut`, `dropViteManifest`, `verifyDist`, `verifyOrExit`       |
| **Host-faithful servers**   | `createPreviewServer`, `createDevServer`, `resolveHost`                           |

## Incremental build example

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
