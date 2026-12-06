# ranui — consumer orientation

Use this file first when installing or prompting an agent against the published package.
Contributor recipes live in [docs/REFERENCE.md](./docs/REFERENCE.md) and [docs/CODING.md](./docs/CODING.md).

## Install

```sh
npm install ranui
```

```ts
import 'ranui/style';
import 'ranui/button';
import 'ranui/input';
```

Prefer per-component subpaths (`ranui/button`, `ranui/select`, …), or `ranui/auto` (~1 kB gzip)
to auto-discover and lazy-load `<r-*>` tags on demand. Importing from `ranui` loads the barrel
and registers every exported component module it re-exports — not `r-scratch` (use `ranui/scratch`).
Companion tags register with their owners: `r-option` / `r-dropdown-item` with `ranui/select`,
`r-content` with `ranui/popover`.

Tree-shakeable pure entries without custom-element registration: `ranui/theme`, `ranui/i18n`,
`ranui/ssr`, `ranui/ssr-stream`, `ranui/builder`, `ranui/icons`, `ranui/markdown-static`, `ranui/testing`.

Heavy renderers (`ranui/markdown`, `ranui/mermaid`, `ranui/math`, `ranui/player`) load their
engines on demand; only import them when the host needs them.

## Upgrading from `0.5.x` to `1.0.0`

- **`ranui@1.0.0` is ESM-only.** Classic `<script>` IIFE bundles (`dist/index.iife.js`, `dist/iife/*.iife.js`) moved to `@alixex/ranui-cdn`. Replace `ranui/dist/iife/...` with `@alixex/ranui-cdn/dist/iife/...` (or switch to ESM / `ranui/auto`).
- **ESM subpaths are unchanged.** Component registration chunks emit to `dist/chunks/` (side-effectful) and pure/lazy chunks to `dist/pure/` (tree-shakeable). Never deep-import hashed files under `dist/`.

## Contracts

| Need                                         | Read                                                                                                     |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Attributes, properties, events, slots, parts | [docs/COMPONENTS.json](./docs/COMPONENTS.json) (preferred) or [docs/COMPONENTS.md](./docs/COMPONENTS.md) |
| Public CSS variables                         | [docs/style-tokens-public.md](./docs/style-tokens-public.md)                                             |
| Design methods + ranui token adapter         | [docs/DESIGN.md](./docs/DESIGN.md#ranui-implementation-adapter)                                          |
| Form-associated fields / `serializeForm`     | docs/REFERENCE.md form sections; `r-input`, `r-checkbox`, `r-select`                                     |
| SSR                                          | `ranui/ssr` + docs/REFERENCE.md SSR notes                                                                |
| Closed-shadow tests                          | `ranui/testing` (`insideShadow`, `settlePainted`)                                                        |
| JSX / globals                                | `import type {} from 'ranui/typings'`                                                                    |

Validate markup against the installed JSON:

```sh
pnpm exec tsx node_modules/ranui/bin/check-component-attrs.ts path/to/file.html
```

Do not invent attributes from the website or from an unreleased checkout when a host
install is present — the installed `docs/COMPONENTS.*` wins.
