---
description: '@alixex/ranview: フレームワーク不要の細粒度シグナル付き DOM/SVG ビルダーとゼロランタイム静的 HTML/SVG シリアライザー。'
---

# @alixex/ranview

フレームワーク不要の DOM / SVG 構築と細粒度リアクティブシグナル（`@alixex/ranview`）、およびゼロランタイム静的 HTML / SVG シリアライズ（`@alixex/ranview/static`）を提供します。

- **npm**: <a href="https://www.npmjs.com/package/@alixex/ranview">`@alixex/ranview`</a> ·
  **ソース**: <a href="https://github.com/chaxus/ran/tree/main/packages/ranview">`packages/ranview`</a>

```bash
npm install @alixex/ranview
```

## エントリーポイント

| インポート               | 用途                                                                             | ランタイム            |
| ------------------------ | -------------------------------------------------------------------------------- | --------------------- |
| `@alixex/ranview`        | チェーン可能な DOM/SVG ビルダー + 細粒度 `Signal` / `Computed` / `Effect`        | browser               |
| `@alixex/ranview/static` | ビルド時・SSR 向け HTML/SVG シリアライズ（`.serialize()`）、クライアント JS ゼロ | node + edge + browser |
| `@alixex/ranview/signal` | スタンドアロンの細粒度リアクティブプリミティブ                                   | browser + node        |

## 静的 HTML & SVG の例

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

## 主な規約

- `.data('search-open', '')` には **kebab-case** のキーを渡します（`data-search-open=""` を出力）。
- SVG 要素には生の `<svg>` 文字列補間ではなく `Svg(tag)` を使用します。
- `raw(html)` は信頼済みまたはサニタイズ済みの HTML にのみ使用し、通常の文字列には `.text(...)` を使用します。
