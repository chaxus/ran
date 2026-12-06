---
name: ranview
description: Build framework-free DOM, SVG, reactive signal UIs, and zero-runtime static HTML/SVG with @alixex/ranview and @alixex/ranview/static.
---

# Using `@alixex/ranview`

`@alixex/ranview` provides fluent, framework-free DOM/SVG construction with fine-grained signals (`@alixex/ranview`) and zero-runtime static HTML/SVG serialization (`@alixex/ranview/static`).

## Entry Points

- `@alixex/ranview` — Client-side DOM/SVG builders + fine-grained `Signal` / `Computed` / `Effect`.
- `@alixex/ranview/static` — Build-time / SSR HTML & SVG serialization (`Div`, `Header`, `Nav`, `Span`, `ButtonBuilder`, `View`, `Svg`, `raw`). Outputs strings via `.serialize()` with automatic escaping and zero client runtime.
- `@alixex/ranview/signal` — Standalone fine-grained reactive primitives.

## Static HTML & SVG Construction Pattern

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

## Critical Pitfalls (Do Not Repeat)

1. **Always pass kebab-case to `.data(...)`**: `@alixex/ranview/static`'s `.data(key, value)` serializes `data-${key}` literally — it does **not** auto-convert camelCase. Write `.data('search-open', '')` (produces `data-search-open=""`), **never** `.data('searchOpen', '')`.
2. **Use `Svg(tag)` for SVG elements**: Do not interpolate raw `<svg>` strings when building with `ranview/static`; use `Svg('svg')`, `Svg('path')`, `Svg('circle')`, etc. for safe attribute escaping and composability.
3. **Use `raw(html)` only for already-sanitized/trusted HTML** (such as build-time Markdown output from `ranui/markdown-static`); use `.text(...)` for all untrusted or plain strings.
4. **Check installed version**: Always verify exported symbols against the host's installed `node_modules/@alixex/ranview/README.md` and `dist/*.d.ts`.
