# `@alixex/ranui-cdn`

Standalone classic-script (`<script defer>`) IIFE CDN bundles for `ranui` Web Components.

Starting in **`ranui@1.0.0`**, all self-contained IIFE bundles (`dist/index.iife.js`, `dist/iife/*.iife.js`, and `dist/IIFE-LICENSES.md`) moved here so bundler users (`npm install ranui`) receive a slim ESM-only package (~2.6 MB tarball, ~9.7 MB unpacked) while classic `<script>` CDN usage remains first-class.

## Usage

Per-component (recommended):

```html
<script src="https://cdn.jsdelivr.net/npm/@alixex/ranui-cdn@1/dist/iife/button.iife.js" defer></script>
<r-button type="primary">Save</r-button>
```

Full bundle (all components):

```html
<script src="https://cdn.jsdelivr.net/npm/@alixex/ranui-cdn@1/dist/index.iife.js" defer></script>
```

## Migrating from `ranui@0.5.x`

Replace the package name in your `<script>` URLs:

- `ranui@0.5.x/dist/iife/<name>.iife.js` → `@alixex/ranui-cdn@1/dist/iife/<name>.iife.js`
- `ranui@0.5.x/dist/index.iife.js` → `@alixex/ranui-cdn@1/dist/index.iife.js`

## Building in the monorepo

```sh
pnpm -F @alixex/ranui-cdn build
```
