# 2026-12-23 — Migrate all 90 `.less` stylesheets to native CSS and remove `less`

## 1. Context

Starting state on `chaxus/ran`:

- `packages/ranui` contained 90 `.less` stylesheets using 14 Less mixins (`theme/dark.less`, `theme/surface-frost.less`, `components/player/index.less`, `components/dropdown/index.less`, and 6 pilot glass controls), 128 `@var` declarations, 151 `//` single-line comments, and 0 Less color/math functions (already using native `color-mix()` and CSS Custom Properties).
- `less@4.9.1` pulled the legacy `probe-image-size` / `needle` / `mime` / `source-map` chain that had triggered two High CVEs in 2026 (SVG ReDoS and EXIF sub-IFD fan-out DoS) and required `preprocessorMaxWorkers: 0` in `packages/ranui/vite.config.ts` to work around Vite 8 worker-pool handshake flakes.

## 2. Thinking and evaluation

| Area                    | Option                                                                                                                                                                                                                           | Verdict      | Reason                                                                                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Migration method        | Hand-rewrite 90 `.less` files from scratch                                                                                                                                                                                       | **Rejected** | High risk of BEM `&__elem` or specificity regressions across 43 components and Visual snapshots.                                               |
| Migration method        | Convert `//` comments to `/* ... */` first, preserve `theme/{tokens,index,undefined,font}.css` as native `@import` CSS, and compile component `.less` files losslessly with the installed `less` compiler before uninstalling it | **Chosen**   | Guarantees 100% selector and specificity parity with previous compiled output while preserving `/* design-ok: ... */` annotations.             |
| Glass surface fallbacks | Keep 6 copies of 15-line multi-line `rgba(...)` fallback literals inside each component                                                                                                                                          | **Rejected** | Duplicated across 6 components and tripped `verify:design` `bare-colour` / `dark-unsafe-fallback` rules once expanded out of `theme/`.         |
| Glass surface fallbacks | Reference `--ran-surface-glass-*` tokens from `theme/tokens.css` directly in the 6 glass pilot components                                                                                                                        | **Chosen**   | Eliminates duplicated raw color literals, passes `verify:design`, and keeps light/dark glass parity via `theme/tokens.css` & `theme/dark.css`. |

## 3. Approach

- **Stylesheets (90 `.less` → 88 native `.css`)**:
  - Preserved `packages/ranui/theme/{tokens,index,undefined,font}.css` as native CSS with `@import`.
  - Losslessly compiled `packages/ranui/theme/dark.css` and all component/variant/FOUC stylesheets to native CSS, then deleted all 90 `.less` files (including pure-mixin helpers `packages/ranui/base.less` and `packages/ranui/theme/surface-frost.less`).
  - Simplified expanded glass-surface blocks in `packages/ranui/components/{button,card,dropdown,input,message,modal}/index.css` to reference `--ran-surface-glass-*` tokens directly.
  - Restored `/* design-ok: ... */` annotations on `packages/ranui/components/colorpicker/panel.css` and `packages/ranui/components/player/index.css`.
- **Imports, tooling & docs**:
  - Updated 101 TS/JS files from `.less?inline` / `.less` to `.css?inline` / `.css`.
  - Removed `css.preprocessorMaxWorkers` and `css.preprocessorOptions.less` from `packages/ranui/vite.config.ts`.
  - Updated `packages/ranui/package.json`, `packages/docs/package.json`, `packages/ranui/bin/*`, `packages/docs/build/*`, `bin/test/declarations.test.ts`, `.prettierignore`, `AGENTS.md`, `packages/ranui/docs/design-rule-baseline.json`, and regenerated all 10 style-token docs (`pnpm -F ranui doc:style`).
  - Updated `packages/ranui/test/unit/theme.skin-tokens.test.ts` to assert native CSS dark/glass contracts instead of `.ran-theme-dark()` and `surface-frost.less`.
- **Dependency removal**:
  - Removed `less` from `pnpm-workspace.yaml` `catalog:` and `packages/ranui/package.json`, removed `probe-image-size` from `overrides:`, and regenerated `pnpm-lock.yaml` (dropped 18 transitive packages; 0 `less`, 0 `probe-image-size`).

## 4. Problems and fixes

1. **`vite@8.4.4` retained `less@4.9.1` as a cached optional peer in `pnpm-lock.yaml`** after removing `less` from `packages/ranui/package.json` → regenerated `pnpm-lock.yaml` cleanly (`rm -rf node_modules packages/*/node_modules pnpm-lock.yaml && pnpm install`), removing `less` and `probe-image-size` completely.
2. **`verify:design` flagged expanded `surface-frost` color fallbacks and shifted `design-ok` comments** → switched the 6 frost pilot components to `--ran-surface-glass-*` tokens, restored `design-ok` comments in `colorpicker/panel.css` and `player/index.css`, and lowered `docs/design-rule-baseline.json` from 109 to 103 known violations.
3. **`test/unit/theme.skin-tokens.test.ts` asserted removed Less mixin `.ran-theme-dark()` and `surface-frost.css`** → updated assertions to verify native CSS `prefers-color-scheme: dark`, `prefers-reduced-transparency`, and `--ran-surface-glass-` directly.

## 5. Verification

- `grep -E " (less|probe-image-size)@" pnpm-lock.yaml`: **0 matches**
- `pnpm audit --audit-level=low`: **No known vulnerabilities found**
- `pnpm -F ranui verify:design` & `pnpm -F docs verify:design`: passed (baseline tightened to 103 known violations)
- `pnpm -F ranui doc:style:check`: passed across all 10 generated style-token docs
- `pnpm lint:prettier`: passed
- `pnpm -F @alixex/ranpress build && pnpm -F ranui build`: passed
- `pnpm -F ranui tsc && pnpm -F docs tsc && pnpm verify:scripts`: passed
- `pnpm -r test`: all 8 workspace packages passed (including all 1,839 tests in `ranui`)

## 6. Leftovers

- Verify GitHub Actions `Visual (Linux arm64)` and Chromium E2E suites on this PR before merging.
