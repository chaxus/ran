---
description: '@alixex/ranpress: gerador de sites estáticos focado em mecanismos por trás de ran.chaxus.com com frontmatter, Markdown + Shiki, cache incremental, índice de busca e verificação de dist.'
---

# @alixex/ranpress

O gerador de sites estáticos focado em mecanismos por trás de [ran.chaxus.com](https://ran.chaxus.com/). Cuida de frontmatter, renderização Markdown + Shiki, cache incremental de build por hash de conteúdo, indexação de busca, servidores locais de preview e desenvolvimento fiéis ao host e verificação de saída — sem ditar rotas, templates ou tema.

- **npm**: <a href="https://www.npmjs.com/package/@alixex/ranpress">`@alixex/ranpress`</a> ·
  **código**: <a href="https://github.com/chaxus/ran/tree/main/packages/ranpress">`packages/ranpress`</a>

```bash
npm install -D @alixex/ranpress
```

## Recursos principais

| Área                           | Exportações                                                                       |
| ------------------------------ | --------------------------------------------------------------------------------- |
| **Descoberta e frontmatter**   | `readSources`, `parseFrontmatter`                                                 |
| **Markdown e sumário**         | `createMarkdown`, `slugify`, `truncate`, `DEFAULT_LANGS`                          |
| **Cache incremental de build** | `createBuildCache(cacheDir, versionKey)` (`hash`, `get`, `set`, `flush`, `stats`) |
| **Busca e sitemap**            | `buildIndex`, `tokenize`, `renderSitemap`                                         |
| **Saída e verificação**        | `prepareDist`, `writeOut`, `dropViteManifest`, `verifyDist`, `verifyOrExit`       |
| **Servidores fiéis ao host**   | `createPreviewServer`, `createDevServer`, `resolveHost`                           |

## Exemplo de build incremental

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
