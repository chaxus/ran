# `@alixex/ranui-cdn`

Standalone classic-script (`<script defer>`) IIFE CDN bundles for `ranui` Web Components.

Separating the ~28 MB of self-contained IIFE bundles (`index.iife.js` + `iife/*.iife.js`) from the core `ranui` ESM package allows bundler users (`npm install ranui`) to skip downloading classic script distributions while keeping CDN `<script>` usage intact.

```html
<script src="https://cdn.jsdelivr.net/npm/@alixex/ranui-cdn/dist/iife/button.iife.js" defer></script>
<r-button type="primary">Save</r-button>
```
