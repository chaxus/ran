# 2026-12-06 — Security alerts, CI repair, install-size & tree-shaking optimization

## 1. Context

Starting state on `chaxus/ran`:

- 2 open Dependabot alerts (`#266`, `#267`) on `dompurify` (`< 3.4.18` / `< 3.5.0`) via transitive `mermaid@11.17.2`.
- 4 open High CodeQL code-scanning alerts (`#104`, `#105`, `#106` in `packages/ranui/utils/markdown-static.ts`; `#107` in `packages/ran-mcp/src/catalog.ts`).
- 3 open PRs (`#574`, `#575`, `#580`), with pre-existing `main` CI breaks introduced during recent multi-package additions (`@alixex/ranpress`, `ran-mcp`, `ranui-cdn`, `ranview`/`ranpress` docs).
- GitHub Secret Scanning & Push Protection were disabled.
- Combined 4-package production install size (`verify:release`) had grown to `99.56 MB` (`99,560,801` bytes).

## 2. Thinking and evaluation

| Area                                                           | Option                                                                                                           | Verdict      | Reason                                                                                                                                                                      |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dompurify` transitive pin                                     | Add `'mermaid>dompurify': 3.5.1` in `pnpm-workspace.yaml` overrides                                              | **Chosen**   | Matches existing `'mermaid>katex': 0.18.2` pattern; removes `dompurify@3.4.17` from lockfile cleanly.                                                                       |
| CodeQL ReDoS / sanitization                                    | Rewrite regexes to complex non-backtracking regex                                                                | **Rejected** | CodeQL still flagged `TAG_RE` even after removing overlapping `\s*`.                                                                                                        |
| CodeQL ReDoS / sanitization                                    | Single-pass linear `indexOf('<')` / `indexOf('>')` scanners                                                      | **Chosen**   | Strictly $O(n)$, immune to nested `<scr<script>ipt>` reassembly, 0 CodeQL alerts.                                                                                           |
| `@alixex/ranpress` `vite` dep                                  | Keep `vite` in runtime `dependencies`                                                                            | **Rejected** | Pulls ~37 MB of Vite/esbuild/rolldown into every consumer install, even for markdown/search/preview-only usage.                                                             |
| `@alixex/ranpress` `vite` dep                                  | Move `vite` to optional `peerDependencies` (`>=7.0.0`) + lazy `import('vite')` in `prepareDist`                  | **Chosen**   | Cuts combined production install size by 37.3% (`99.56 MB -> 62.46 MB`) with zero API breakage.                                                                             |
| `ranui` `sideEffects`                                          | Broad `"./dist/**/*.js"`                                                                                         | **Rejected** | Prevents tree-shaking of pure utility subpaths (`builder`, `icons`, `ssr`, `theme`, `i18n`, `markdown-static`).                                                             |
| `ranui` `sideEffects`                                          | Split Rollup chunks into `dist/chunks/` (component registration) vs `dist/pure/` (pure utilities & lazy engines) | **Chosen**   | Preserves all `customElements.define` side-effect imports while leaving `dist/pure/` and pure subpaths 100% tree-shakeable.                                                 |
| IIFE Shiki bloat                                               | Drop `shiki/bundle/web` `bundledLanguages` in `packages/ranui/build/shiki-web.ts`                                | **Chosen**   | `highlight.ts` already loads `@shikijs/langs/*` directly; removes duplicate grammar bundles from `index.iife.js` and `iife/markdown.iife.js` while keeping `bundledThemes`. |
| Split IIFE out of `ranui` npm tarball into `@alixex/ranui-cdn` | Remove `dist/iife/` from `ranui` immediately                                                                     | **Deferred** | Breaking change for existing CDN `<script src=".../ranui@x/dist/iife/...">` consumers; should be planned for next minor/major release.                                      |

## 3. Approach

- **PR #585 (merged as `2b5e68ff1`)**:
  - `pnpm-workspace.yaml` / `pnpm-lock.yaml`: pinned `'mermaid>dompurify': 3.5.1`.
  - `packages/ranui/utils/markdown-static.ts` & `packages/ranui/test/unit/markdown-static.test.ts`: linear `stripHtmlTags` scanner + regression tests.
  - `packages/ran-mcp/src/catalog.ts` & `packages/ran-mcp/test/server.test.ts`: linear `indexOf` tag scanner + ReDoS regression test.
  - `.github/workflows/ci.yml`, `.github/workflows/e2e.yml`, `packages/docs/bin/build.sh`: build `@alixex/ranpress` before docs verification/builds.
  - `packages/manifest.json`: declared `ran-mcp` and `ranui-cdn`.
  - `packages/docs/test/browser/site-layout.spec.ts` & `layout-audit.spec.ts`: updated footer link count (`6`) and drawer destinations for `ranview` & `ranpress`.
- **PR #588 (`chore/polish-extreme`)**:
  - `packages/ranpress/src/driver.ts` & `packages/ranpress/package.json`: lazy `import('vite')` + optional `vite` peerDependency.
  - `packages/ranui/vite.config.ts`, `packages/ranui/package.json`, `packages/ranui/test/e2e/package-engines.spec.ts`: `dist/chunks/` vs `dist/pure/` chunk split and fine-grained `sideEffects`.
  - `packages/ranui/build/shiki-web.ts`: removed duplicate `shiki/bundle/web` `bundledLanguages`.
  - `packages/ran-mcp/tsconfig.json`, `packages/ranui-cdn/tsconfig.json`, `packages/ranui-cdn/test/collect.test.ts`, `packages/manifest.json`: full 8-package `["tsc", "test"]` CI coverage.
  - `packages/ranview/package.json`, `packages/ranpress/package.json`: normalized `repository.url` (`.git`) for zero `publint` suggestions.
  - `packages/docs/{ja,ko,de,es,pt,fa}/src/{ranview,ranpress}/index.md`, `packages/docs/build/langs/locales.ts`, `packages/docs/test/browser/layout-audit.spec.ts`: full 8-language docs parity across all 7 trees.
  - `packages/ranui/test/unit/plugins.load-svg.test.ts`: Vite 8.4.0/8.4.1 `Plugin.load` signature compatibility.
  - `packages/ranui/CLAUDE.md`, `plugins/ran/skills/ranpress/SKILL.md`, `changelogs/README.md`: documented architectural splits for agents and future upgrades.
- **GitHub repo settings**: enabled Secret Scanning and Push Protection via API; merged `#574` and `#575`.

## 4. Problems and fixes

1. **CodeQL still flagged tightened `TAG_RE`** in `packages/ran-mcp/src/catalog.ts` → replaced full-string regex with linear `indexOf('<')`/`indexOf('>')` loop; CodeQL alerts dropped to 0.
2. **`package-engines.spec.ts` failed after `dist/pure/` split** (`packages/ranui/test/e2e/package-engines.spec.ts:9` read `../../dist/` directly) → updated to read `../../dist/pure/`.
3. **PR #580 failed `ranui tsc` on Vite 8.4.1** (`test/unit/plugins.load-svg.test.ts:15` `Plugin.load` 3-arg signature) → narrowed call cast to work on both Vite 8.4.0 and 8.4.1.

## 5. Verification

- GitHub Security API: `0` open Dependabot alerts, `0` open CodeQL alerts, `secret_scanning: enabled`, `secret_scanning_push_protection: enabled`.
- `pnpm release:prepare && pnpm verify:release`: dropped from `99,560,801` bytes to `62,461,827` bytes (3565 files) after optional `vite` peerDep, and further reduced after `shiki-web.ts` cleanup; `bin/package-size-budgets.json` tightened to `70,000,000` bytes.
- `pnpm run verify:consumers`, `pnpm run verify:docs` (8 languages, 216 labels), `pnpm run publint` (4 packages, 0 suggestions), `node bin/run-checks.ts tsc` (all 8 packages), `pnpm lint:es` (0 errors, 0 warnings).

## 6. Leftovers

- Rebase and merge Dependabot PR `#580` (`prettier 3.10.2` + `vite 8.4.1`) once `#588` lands on `main`.
- Future major/minor: evaluate moving `dist/iife/` + `dist/index.iife.js` out of `ranui` into `@alixex/ranui-cdn` (would cut another ~15–20 MB from `ranui` unpacked size).
