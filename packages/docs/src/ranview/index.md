---
description: '@alixex/ranview: framework-free DOM and SVG construction with fine-grained signals, plus zero-runtime static HTML/SVG serialization.'
---

# @alixex/ranview

Framework-free DOM and SVG construction with fine-grained reactive signals (`@alixex/ranview`) and zero-runtime static HTML/SVG serialization (`@alixex/ranview/static`).

- **npm**: <a href="https://www.npmjs.com/package/@alixex/ranview">`@alixex/ranview`</a> ·
  **source**: <a href="https://github.com/chaxus/ran/tree/main/packages/ranview">`packages/ranview`</a>

```bash
npm install @alixex/ranview
```

## Entry points

| Import                   | Purpose                                                                           | Runtime               |
| ------------------------ | --------------------------------------------------------------------------------- | --------------------- |
| `@alixex/ranview`        | Fluent DOM/SVG builders + fine-grained `Signal` / `Computed` / `Effect`           | browser               |
| `@alixex/ranview/static` | Build-time & SSR HTML/SVG serialization (`.serialize()`) with zero client runtime | node + edge + browser |
| `@alixex/ranview/signal` | Standalone fine-grained reactive primitives                                       | browser + node        |

## Static HTML & SVG example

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

## Key conventions

- Pass **kebab-case** keys to `.data('search-open', '')` (emits `data-search-open=""`).
- Use `Svg(tag)` for SVG elements instead of raw `<svg>` string interpolation.
- Use `raw(html)` only for trusted/sanitized HTML; use `.text(...)` for plain strings.
