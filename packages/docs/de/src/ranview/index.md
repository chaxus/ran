---
description: '@alixex/ranview: Framework-freie DOM- und SVG-Erstellung mit feingranularen Signals sowie Zero-Runtime-HTML/SVG-Serialisierung.'
---

# @alixex/ranview

Framework-freie DOM- und SVG-Konstruktion mit feingranularen reaktiven Signals (`@alixex/ranview`) sowie statischer HTML/SVG-Serialisierung ohne Client-Runtime (`@alixex/ranview/static`).

- **npm**: <a href="https://www.npmjs.com/package/@alixex/ranview">`@alixex/ranview`</a> ·
  **Quellcode**: <a href="https://github.com/chaxus/ran/tree/main/packages/ranview">`packages/ranview`</a>

```bash
npm install @alixex/ranview
```

## Einstiegspunkte

| Import                   | Zweck                                                                          | Laufzeit              |
| ------------------------ | ------------------------------------------------------------------------------ | --------------------- |
| `@alixex/ranview`        | Fluent-DOM/SVG-Builder + feingranulare `Signal` / `Computed` / `Effect`        | browser               |
| `@alixex/ranview/static` | Build-Zeit- & SSR-HTML/SVG-Serialisierung (`.serialize()`) ohne Client-Runtime | node + edge + browser |
| `@alixex/ranview/signal` | Eigenständige feingranulare reaktive Primitive                                 | browser + node        |

## Statisches HTML- & SVG-Beispiel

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

## Wichtige Konventionen

- Übergeben Sie **kebab-case**-Schlüssel an `.data('search-open', '')` (erzeugt `data-search-open=""`).
- Verwenden Sie `Svg(tag)` für SVG-Elemente statt roher `<svg>`-String-Interpolation.
- Verwenden Sie `raw(html)` nur für vertrauenswürdiges oder bereinigtes HTML; nutzen Sie `.text(...)` für einfachen Text.
