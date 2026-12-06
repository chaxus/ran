---
description: '@alixex/ranpress：驱动 ran.chaxus.com 的轻量静态站点生成器，提供 Frontmatter、Markdown + Shiki、增量构建缓存、搜索索引与产物校验。'
---

# @alixex/ranpress

驱动 [ran.chaxus.com](https://ran.chaxus.com/) 的纯机制静态站点生成器（SSG）：只提供 Frontmatter 解析、Markdown + Shiki 渲染、内容哈希增量构建缓存、搜索索引、与 Cloudflare 托管行为一致的本地 preview/dev 服务器以及构建产物校验，不绑定路由、主题或模板框架。

- **npm**：<a href="https://www.npmjs.com/package/@alixex/ranpress">`@alixex/ranpress`</a> ·
  **源码**：<a href="https://github.com/chaxus/ran/tree/main/packages/ranpress">`packages/ranpress`</a>

```bash
npm install -D @alixex/ranpress
```

## 核心能力

| 模块                       | 导出                                                                                   |
| -------------------------- | -------------------------------------------------------------------------------------- |
| **文件发现与 Frontmatter** | `readSources`、`parseFrontmatter`                                                      |
| **Markdown 与目录**        | `createMarkdown`、`slugify`、`truncate`、`DEFAULT_LANGS`                               |
| **增量构建缓存**           | `createBuildCache(cacheDir, versionKey)`（`hash` / `get` / `set` / `flush` / `stats`） |
| **搜索与 Sitemap**         | `buildIndex`、`tokenize`、`renderSitemap`                                              |
| **产物写入与校验**         | `prepareDist`、`writeOut`、`dropViteManifest`、`verifyDist`、`verifyOrExit`            |
| **本地服务器**             | `createPreviewServer`、`createDevServer`、`resolveHost`                                |

## 增量构建示例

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
