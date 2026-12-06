---
description: '@alixex/ranpress: der reine Mechanismus-Generator hinter ran.chaxus.com mit Frontmatter, Markdown + Shiki, inkrementellem Build-Cache, Suchindex und Dist-Prüfung.'
---

# @alixex/ranpress

Der reine Mechanismus-Generator für statische Websites hinter [ran.chaxus.com](https://ran.chaxus.com/). Er übernimmt Frontmatter, Markdown + Shiki-Rendering, inhaltsbasierten inkrementellen Build-Cache, Suchindexierung, hostgetreue lokale Preview-/Dev-Server und Ausgabeverifizierung — ohne Routen, Templates oder Themes vorzuschreiben.

- **npm**: <a href="https://www.npmjs.com/package/@alixex/ranpress">`@alixex/ranpress`</a> ·
  **Quellcode**: <a href="https://github.com/chaxus/ran/tree/main/packages/ranpress">`packages/ranpress`</a>

```bash
npm install -D @alixex/ranpress
```

## Kernfunktionen

| Bereich                        | Exporte                                                                           |
| ------------------------------ | --------------------------------------------------------------------------------- |
| **Erkennung & Frontmatter**    | `readSources`, `parseFrontmatter`                                                 |
| **Markdown & Inhaltsverz.**    | `createMarkdown`, `slugify`, `truncate`, `DEFAULT_LANGS`                          |
| **Inkrementeller Build-Cache** | `createBuildCache(cacheDir, versionKey)` (`hash`, `get`, `set`, `flush`, `stats`) |
| **Suche & Sitemap**            | `buildIndex`, `tokenize`, `renderSitemap`                                         |
| **Ausgabe & Verifizierung**    | `prepareDist`, `writeOut`, `dropViteManifest`, `verifyDist`, `verifyOrExit`       |
| **Hostgetreue Server**         | `createPreviewServer`, `createDevServer`, `resolveHost`                           |

## Beispiel für inkrementellen Build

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
