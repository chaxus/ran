# ranui Design Tokens — 1-Page Quick Reference

Generated from `theme/tokens.less`. For machine-readable W3C DTCG JSON, import `ranui/tokens.json`. For per-component override tokens, see `docs/style-tokens-public.md`.

| Token                          | Default (Light)                                                                                        |
| ------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `--ran-color-bg`               | `var(--ran-background-100)`                                                                            |
| `--ran-color-bg-subtle`        | `var(--ran-background-200)`                                                                            |
| `--ran-color-bg-muted`         | `var(--ran-gray-100)`                                                                                  |
| `--ran-color-bg-hover`         | `var(--ran-gray-200)`                                                                                  |
| `--ran-color-text`             | `var(--ran-gray-1000)`                                                                                 |
| `--ran-color-text-secondary`   | `var(--ran-gray-900)`                                                                                  |
| `--ran-color-border`           | `var(--ran-gray-400)`                                                                                  |
| `--ran-color-border-secondary` | `var(--ran-gray-300)`                                                                                  |
| `--ran-color-border-hover`     | `var(--ran-gray-500)`                                                                                  |
| `--ran-color-focus`            | `var(--ran-blue-700)`                                                                                  |
| `--ran-focus-ring`             | `0 0 0 2px var(--ran-background-100), 0 0 0 4px var(--ran-color-focus)`                                |
| `--ran-font-mono`              | `'Geist Mono', ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace` |
| `--ran-font-size`              | `14px`                                                                                                 |
| `--ran-radius-sm`              | `8px`                                                                                                  |
| `--ran-radius-md`              | `12px`                                                                                                 |
| `--ran-radius-lg`              | `16px`                                                                                                 |
| `--ran-radius-full`            | `9999px`                                                                                               |
| `--ran-space-1`                | `4px`                                                                                                  |
| `--ran-space-2`                | `8px`                                                                                                  |
| `--ran-space-3`                | `12px`                                                                                                 |
| `--ran-space-4`                | `16px`                                                                                                 |
| `--ran-space-6`                | `24px`                                                                                                 |
| `--ran-space-8`                | `32px`                                                                                                 |
| `--ran-motion-duration-fast`   | `0.14s`                                                                                                |
| `--ran-motion-ease-standard`   | `cubic-bezier(0.2, 0, 0, 1)`                                                                           |
| `--ran-motion-ease-smooth`     | `cubic-bezier(0.4, 0, 0.2, 1)`                                                                         |

## Theme Override Pattern

```css
:root {
  --ran-color-bg: #faf9f6;
  --ran-color-text: #1c1b19;
  --ran-radius-md: 8px;
}
html[data-ran-theme='dark'] {
  --ran-color-bg: #111110;
  --ran-color-text: #eae8e3;
}
```
