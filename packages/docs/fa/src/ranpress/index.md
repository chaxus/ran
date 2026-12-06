---
description: '@alixex/ranpress: مولد سایت ایستای مبتنی بر مکانیزم پشت ran.chaxus.com با frontmatter، Markdown + Shiki، کش ساخت افزایشی، نمایه جستجو و اعتبارسنجی dist.'
---

# @alixex/ranpress

مولد سایت ایستای مبتنی بر مکانیزم در پس [ran.chaxus.com](https://ran.chaxus.com/). این بسته frontmatter، رندر Markdown + Shiki، کش ساخت افزایشی بر پایه هش محتوا، نمایه‌سازی جستجو، سرورهای محلی preview/dev هم‌رفتار با میزبان و اعتبارسنجی خروجی را مدیریت می‌کند — بدون آن‌که مسیرها، قالب‌ها یا پوسته را تحمیل کند.

- **npm**: <a href="https://www.npmjs.com/package/@alixex/ranpress">`@alixex/ranpress`</a> ·
  **منبع**: <a href="https://github.com/chaxus/ran/tree/main/packages/ranpress">`packages/ranpress`</a>

```bash
npm install -D @alixex/ranpress
```

## قابلیت‌های اصلی

| بخش                            | خروجی‌ها                                                                          |
| ------------------------------ | --------------------------------------------------------------------------------- |
| **کشف فایل و frontmatter**     | `readSources`, `parseFrontmatter`                                                 |
| **Markdown و فهرست مطالب**     | `createMarkdown`, `slugify`, `truncate`, `DEFAULT_LANGS`                          |
| **کش ساخت افزایشی**            | `createBuildCache(cacheDir, versionKey)` (`hash`, `get`, `set`, `flush`, `stats`) |
| **جستجو و نقشه سایت**          | `buildIndex`, `tokenize`, `renderSitemap`                                         |
| **خروجی و اعتبارسنجی**         | `prepareDist`, `writeOut`, `dropViteManifest`, `verifyDist`, `verifyOrExit`       |
| **سرورهای هم‌رفتار با میزبان** | `createPreviewServer`, `createDevServer`, `resolveHost`                           |

## مثال ساخت افزایشی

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
