---
description: '@alixex/ranview: 프레임워크 없는 세밀한 시그널 기반 DOM/SVG 빌더 및 제로 런타임 정적 HTML/SVG 직렬화.'
---

# @alixex/ranview

프레임워크 없는 DOM 및 SVG 구성과 세밀한 반응형 시그널(`@alixex/ranview`), 그리고 제로 런타임 정적 HTML/SVG 직렬화(`@alixex/ranview/static`)를 제공합니다.

- **npm**: <a href="https://www.npmjs.com/package/@alixex/ranview">`@alixex/ranview`</a> ·
  **소스**: <a href="https://github.com/chaxus/ran/tree/main/packages/ranview">`packages/ranview`</a>

```bash
npm install @alixex/ranview
```

## 진입점

| 가져오기                 | 용도                                                                     | 런타임                |
| ------------------------ | ------------------------------------------------------------------------ | --------------------- |
| `@alixex/ranview`        | 유창한 DOM/SVG 빌더 + 세밀한 `Signal` / `Computed` / `Effect`            | browser               |
| `@alixex/ranview/static` | 빌드 타임 및 SSR HTML/SVG 직렬화(`.serialize()`), 클라이언트 런타임 제로 | node + edge + browser |
| `@alixex/ranview/signal` | 독립형 세밀한 반응형 프리미티브                                          | browser + node        |

## 정적 HTML & SVG 예제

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

## 주요 규칙

- `.data('search-open', '')`에는 **kebab-case** 키를 전달합니다(`data-search-open=""` 출력).
- SVG 요소에는 원시 `<svg>` 문자열 보간 대신 `Svg(tag)`를 사용합니다.
- `raw(html)`은 신뢰할 수 있거나 정제된 HTML에만 사용하고, 일반 문자열에는 `.text(...)`를 사용합니다.
