---
description: '@alixex/ranpress: generador de sitios estáticos centrado en mecanismos detrás de ran.chaxus.com con frontmatter, Markdown + Shiki, caché incremental, índice de búsqueda y verificación de dist.'
---

# @alixex/ranpress

El generador de sitios estáticos centrado en mecanismos detrás de [ran.chaxus.com](https://ran.chaxus.com/). Gestiona frontmatter, renderizado Markdown + Shiki, caché de build incremental por hash de contenido, indexación de búsqueda, servidores locales de vista previa y desarrollo fieles al host y verificación de salida — sin imponer rutas, plantillas ni temas.

- **npm**: <a href="https://www.npmjs.com/package/@alixex/ranpress">`@alixex/ranpress`</a> ·
  **código**: <a href="https://github.com/chaxus/ran/tree/main/packages/ranpress">`packages/ranpress`</a>

```bash
npm install -D @alixex/ranpress
```

## Capacidades principales

| Área                             | Exportaciones                                                                     |
| -------------------------------- | --------------------------------------------------------------------------------- |
| **Descubrimiento y frontmatter** | `readSources`, `parseFrontmatter`                                                 |
| **Markdown y TOC**               | `createMarkdown`, `slugify`, `truncate`, `DEFAULT_LANGS`                          |
| **Caché de build incremental**   | `createBuildCache(cacheDir, versionKey)` (`hash`, `get`, `set`, `flush`, `stats`) |
| **Búsqueda y sitemap**           | `buildIndex`, `tokenize`, `renderSitemap`                                         |
| **Salida y verificación**        | `prepareDist`, `writeOut`, `dropViteManifest`, `verifyDist`, `verifyOrExit`       |
| **Servidores fieles al host**    | `createPreviewServer`, `createDevServer`, `resolveHost`                           |

## Ejemplo de build incremental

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
