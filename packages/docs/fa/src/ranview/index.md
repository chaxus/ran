---
description: '@alixex/ranview: ساخت DOM و SVG بدون فریم‌ورک با سیگنال‌های ریزدانه و سریال‌سازی ایستای HTML/SVG بدون زمان اجرا.'
---

# @alixex/ranview

ساخت DOM و SVG بدون فریم‌ورک همراه با سیگنال‌های واکنش‌گرای ریزدانه (`@alixex/ranview`) و سریال‌سازی ایستای HTML/SVG بدون کد سمت کلاینت (`@alixex/ranview/static`).

- **npm**: <a href="https://www.npmjs.com/package/@alixex/ranview">`@alixex/ranview`</a> ·
  **منبع**: <a href="https://github.com/chaxus/ran/tree/main/packages/ranview">`packages/ranview`</a>

```bash
npm install @alixex/ranview
```

## نقاط ورود

| ایمپورت                  | کاربرد                                                                         | محیط اجرا             |
| ------------------------ | ------------------------------------------------------------------------------ | --------------------- |
| `@alixex/ranview`        | سازنده‌های روان DOM/SVG + `Signal` / `Computed` / `Effect` ریزدانه             | browser               |
| `@alixex/ranview/static` | سریال‌سازی HTML/SVG در زمان ساخت و SSR (`.serialize()`) بدون زمان اجرای کلاینت | node + edge + browser |
| `@alixex/ranview/signal` | اولیه‌های واکنش‌گرای ریزدانه مستقل                                             | browser + node        |

## مثال HTML و SVG ایستا

```ts
import { ButtonBuilder, Div, Header, Nav, Span, Svg, View } from '@alixex/ranview/static';

const icon = () =>
  Svg('svg')
    .attrs({ viewBox: '0 0 24 24', width: 14, height: 14, fill: 'none', stroke: 'currentColor' })
    .ariaHidden(true)
    .children(Svg('circle').attrs({ cx: 11, cy: 11, r: 6 }));

const html = Header()
  .class('site-header')
  .children(
    Nav().children(View('a').attr('href', '/').children(Span().text('Home'))),
    ButtonBuilder().attr('type', 'button').data('search-open', '').children(icon()),
  )
  .serialize();
```

## قراردادهای کلیدی

- کلیدهای **kebab-case** را به `.data('search-open', '')` بدهید (`data-search-open=""` تولید می‌شود).
- برای عناصر SVG به‌جای رشته‌های خام `<svg>` از `Svg(tag)` استفاده کنید.
- از `raw(html)` فقط برای HTML معتبر یا پاک‌سازی‌شده استفاده کنید؛ برای متن ساده از `.text(...)` بهره ببرید.
