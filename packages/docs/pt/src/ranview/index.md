---
description: '@alixex/ranview: construção de DOM e SVG sem framework com signals granulares e serialização estática de HTML/SVG sem runtime.'
---

# @alixex/ranview

Construção de DOM e SVG sem framework com signals reativos granulares (`@alixex/ranview`) e serialização estática de HTML/SVG sem runtime no cliente (`@alixex/ranview/static`).

- **npm**: <a href="https://www.npmjs.com/package/@alixex/ranview">`@alixex/ranview`</a> ·
  **código**: <a href="https://github.com/chaxus/ran/tree/main/packages/ranview">`packages/ranview`</a>

```bash
npm install @alixex/ranview
```

## Pontos de entrada

| Importação               | Finalidade                                                                        | Runtime               |
| ------------------------ | --------------------------------------------------------------------------------- | --------------------- |
| `@alixex/ranview`        | Builders fluentes de DOM/SVG + `Signal` / `Computed` / `Effect` granulares        | browser               |
| `@alixex/ranview/static` | Serialização HTML/SVG em build e SSR (`.serialize()`) com zero runtime no cliente | node + edge + browser |
| `@alixex/ranview/signal` | Primitivas reativas granulares independentes                                      | browser + node        |

## Exemplo de HTML e SVG estático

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

## Convenções principais

- Passe chaves em **kebab-case** para `.data('search-open', '')` (gera `data-search-open=""`).
- Use `Svg(tag)` para elementos SVG em vez de interpolação crua de `<svg>`.
- Use `raw(html)` apenas para HTML confiável ou sanitizado; use `.text(...)` para texto simples.
