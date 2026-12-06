---
description: '@alixex/ranpress: ran.chaxus.com を支えるメカニズム特化型の静的サイトジェネレーター。フロントマター、Markdown + Shiki、差分ビルドキャッシュ、検索インデックス、出力検証を提供。'
---

# @alixex/ranpress

[ran.chaxus.com](https://ran.chaxus.com/) を支えるメカニズム特化型の静的サイトジェネレーターです。フロントマター、Markdown + Shiki レンダリング、コンテンツハッシュによる差分ビルドキャッシュ、検索インデックス、ホスト忠実なローカルプレビュー / 開発サーバー、出力検証を提供し、ルート・テンプレート・テーマのポリシーはサイト側に委ねます。

- **npm**: <a href="https://www.npmjs.com/package/@alixex/ranpress">`@alixex/ranpress`</a> ·
  **ソース**: <a href="https://github.com/chaxus/ran/tree/main/packages/ranpress">`packages/ranpress`</a>

```bash
npm install -D @alixex/ranpress
```

## 主な機能

| 領域                     | エクスポート                                                                      |
| ------------------------ | --------------------------------------------------------------------------------- |
| **探索とフロントマター** | `readSources`, `parseFrontmatter`                                                 |
| **Markdown と目次**      | `createMarkdown`, `slugify`, `truncate`, `DEFAULT_LANGS`                          |
| **差分ビルドキャッシュ** | `createBuildCache(cacheDir, versionKey)` (`hash`, `get`, `set`, `flush`, `stats`) |
| **検索とサイトマップ**   | `buildIndex`, `tokenize`, `renderSitemap`                                         |
| **出力と検証**           | `prepareDist`, `writeOut`, `dropViteManifest`, `verifyDist`, `verifyOrExit`       |
| **ホスト忠実なサーバー** | `createPreviewServer`, `createDevServer`, `resolveHost`                           |

## 差分ビルドの例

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
