---
description: '@alixex/ranview：无框架依赖的 DOM 与 SVG 构造器，内置细粒度信号与零运行时静态 HTML/SVG 序列化。'
---

# @alixex/ranview

无框架依赖的 DOM 与 SVG 链式构造器：客户端提供细粒度响应式信号（`@alixex/ranview`），构建期与服务端提供零运行时静态 HTML/SVG 序列化（`@alixex/ranview/static`）。

- **npm**：<a href="https://www.npmjs.com/package/@alixex/ranview">`@alixex/ranview`</a> ·
  **源码**：<a href="https://github.com/chaxus/ran/tree/main/packages/ranview">`packages/ranview`</a>

```bash
npm install @alixex/ranview
```

## 入口

| 导入路径                 | 用途                                                                | 运行环境              |
| ------------------------ | ------------------------------------------------------------------- | --------------------- |
| `@alixex/ranview`        | 链式 DOM/SVG 构造器 + 细粒度 `Signal` / `Computed` / `Effect`       | browser               |
| `@alixex/ranview/static` | 构建期与 SSR 静态 HTML/SVG 序列化（`.serialize()`），零客户端运行时 | node + edge + browser |
| `@alixex/ranview/signal` | 独立的细粒度响应式原语                                              | browser + node        |

## 静态 HTML 与 SVG 示例

```ts
import { ButtonBuilder, Header, Nav, Span, Svg, View } from '@alixex/ranview/static';

const icon = () =>
  Svg('svg')
    .attrs({ viewBox: '0 0 24 24', width: 14, height: 14, fill: 'none', stroke: 'currentColor' })
    .ariaHidden(true)
    .children(Svg('circle').attrs({ cx: 11, cy: 11, r: 6 }));

const html = Header()
  .class('site-header')
  .children(
    Nav().children(View('a').attr('href', '/').children(Span().text('首页'))),
    ButtonBuilder().attr('type', 'button').data('search-open', '').children(icon()),
  )
  .serialize();
```

## 关键约定

- `.data(...)` 必须传入 **kebab-case**（如 `.data('search-open', '')` 输出 `data-search-open=""`）。
- SVG 统一使用 `Svg(tag)` 构造，避免拼接原始 `<svg>` 字符串。
- `raw(html)` 仅用于受信任的编译期 HTML；普通文本一律使用 `.text(...)` 自动转义。
