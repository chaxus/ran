---
description: '@alixex/ranpress: 프론트매터, Markdown + Shiki, 증분 빌드 캐시, 검색 인덱스 및 dist 검증을 제공하는 ran.chaxus.com의 메커니즘 전용 정적 사이트 생성기.'
---

# @alixex/ranpress

[ran.chaxus.com](https://ran.chaxus.com/)을 구동하는 메커니즘 전용 정적 사이트 생성기입니다. 프론트매터, Markdown + Shiki 렌더링, 콘텐츠 해시 기반 증분 빌드 캐시, 검색 인덱싱, 호스트와 동일한 로컬 미리보기/개발 서버, 출력 검증을 처리하며 라우트·템플릿·테마 정책은 강제하지 않습니다.

- **npm**: <a href="https://www.npmjs.com/package/@alixex/ranpress">`@alixex/ranpress`</a> ·
  **소스**: <a href="https://github.com/chaxus/ran/tree/main/packages/ranpress">`packages/ranpress`</a>

```bash
npm install -D @alixex/ranpress
```

## 핵심 기능

| 영역                   | 내보내기                                                                          |
| ---------------------- | --------------------------------------------------------------------------------- |
| **탐색 및 프론트매터** | `readSources`, `parseFrontmatter`                                                 |
| **Markdown 및 목차**   | `createMarkdown`, `slugify`, `truncate`, `DEFAULT_LANGS`                          |
| **증분 빌드 캐시**     | `createBuildCache(cacheDir, versionKey)` (`hash`, `get`, `set`, `flush`, `stats`) |
| **검색 및 사이트맵**   | `buildIndex`, `tokenize`, `renderSitemap`                                         |
| **출력 및 검증**       | `prepareDist`, `writeOut`, `dropViteManifest`, `verifyDist`, `verifyOrExit`       |
| **호스트 충실 서버**   | `createPreviewServer`, `createDevServer`, `resolveHost`                           |

## 증분 빌드 예제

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
