---
description: '@alixex/ranview: construcción de DOM y SVG sin framework con señales de grano fino y serialización estática HTML/SVG sin runtime.'
---

# @alixex/ranview

Construcción de DOM y SVG sin framework con señales reactivas de grano fino (`@alixex/ranview`) y serialización estática de HTML/SVG sin runtime en el cliente (`@alixex/ranview/static`).

- **npm**: <a href="https://www.npmjs.com/package/@alixex/ranview">`@alixex/ranview`</a> ·
  **código**: <a href="https://github.com/chaxus/ran/tree/main/packages/ranview">`packages/ranview`</a>

```bash
npm install @alixex/ranview
```

## Puntos de entrada

| Importación              | Propósito                                                                         | Entorno               |
| ------------------------ | --------------------------------------------------------------------------------- | --------------------- |
| `@alixex/ranview`        | Constructores fluidos de DOM/SVG + `Signal` / `Computed` / `Effect` de grano fino | browser               |
| `@alixex/ranview/static` | Serialización HTML/SVG en build y SSR (`.serialize()`) sin runtime en el cliente  | node + edge + browser |
| `@alixex/ranview/signal` | Primitivas reactivas independientes de grano fino                                 | browser + node        |

## Ejemplo de HTML y SVG estático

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

## Convenciones clave

- Pasa claves en **kebab-case** a `.data('search-open', '')` (genera `data-search-open=""`).
- Usa `Svg(tag)` para elementos SVG en lugar de interpolar cadenas `<svg>` sin procesar.
- Usa `raw(html)` solo para HTML confiable o saneado; usa `.text(...)` para cadenas de texto plano.
