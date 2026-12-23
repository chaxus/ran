# 2026-12-23 — Security advisories cleared, dependency slimming & zero lint/build warnings

## 1. Context

Starting state on `chaxus/ran`:

- 2 open Dependabot PRs (`#601` `actions/setup-node` 4 → 7; `#602` 11 minor/patch npm updates), both green across CI, E2E, Visual, and Cloudflare Pages.
- 2 open High Dependabot security alerts (`#270` `probe-image-size <= 7.4.0` via `less`; `#271` `es-toolkit < 1.53.1` via `mermaid`), plus 2 additional `pnpm audit` advisories (`parse5 < 8.1.1` High via `jsdom`; `semver < 7.8.6` Moderate).
- Dead override `'@babel/core': 7.29.7` still sitting in `pnpm-workspace.yaml`, duplicated package versions (`jsdom`, `marked`, `minisearch`, `shiki`) across workspace manifests, and unused `jscpd` root devDependency + `.jscpd.json`.
- 6 standing `oxlint` warnings (`no-unused-vars` / `no-unused-private-class-members`) and 2 Vite `INEFFECTIVE_DYNAMIC_IMPORT` warnings during `ranui` builds (`components/loading/variants/{circle,dot}`).

## 2. Thinking and evaluation

| Area                      | Option                                                                                                                                                                 | Verdict           | Reason                                                                                                                                                                                                |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Security advisories       | Pin patched transitive versions in `pnpm-workspace.yaml` `overrides` (`probe-image-size: 7.5.0`, `'mermaid>es-toolkit': 1.54.0`, `parse5: 8.1.1`, `'semver@7': 7.8.6`) | **Chosen**        | Brings `pnpm audit --audit-level=low` and GitHub Security alerts to 0 with zero breaking API changes.                                                                                                 |
| `jscpd` / `cpd`           | Keep in root `devDependencies` vs drop completely                                                                                                                      | **Chosen (drop)** | Never wired into CI; `docs/plans/2026-10-18-optimization-audit.md` already confirmed high false-positive noise on 8-language docs mirrors.                                                            |
| `terser` removal          | Replace `terser` with `esbuild`/`oxc` right away                                                                                                                       | **Deferred**      | `packages/ranui/vite.config.ts:102` explicitly documents that `terser` preserves valid classic script syntax for the full IIFE dependency graph. Keep until full IIFE + CDN E2E is verified on `oxc`. |
| `less` & `mermaid`        | Remove in this pass                                                                                                                                                    | **Deferred**      | 90 `.less` files and `r-mermaid` chunking deserve dedicated migration PRs rather than riding on a security/cleanup pass.                                                                              |
| `loading` dynamic imports | Exclude `circle` and `dot` from `import.meta.glob`                                                                                                                     | **Chosen**        | Both are already synchronously imported in `SYNC_VARIANTS`; excluding them eliminates both `INEFFECTIVE_DYNAMIC_IMPORT` build warnings cleanly.                                                       |

## 3. Approach

- **Merged green Dependabot PRs**: `#601` and `#602`.
- **PR #603 (`fix/security-deps-2026-12-23`, merged as `d921188`)**:
  - `pnpm-workspace.yaml`, `pnpm-lock.yaml`: bumped `probe-image-size` → `7.5.0`, added `'mermaid>es-toolkit': 1.54.0`, `parse5: 8.1.1`, `'semver@7': 7.8.6`, removed dead `'@babel/core': 7.29.7`.
  - `packages/{docs,ranui,ranuts,ranview}/package.json`: consolidated `jsdom: 30.1.3` into `catalog:`.
- **PR #604 (`chore/slim-deps-2026-12-23`)**:
  - `package.json`, `.gitignore`, `.jscpd.json` (deleted), `pnpm-lock.yaml`: removed `jscpd`, `"cpd"` script, and `.jscpd.json` (`pnpm-lock.yaml` −78 lines net).
  - `pnpm-workspace.yaml`, `packages/{docs,ranpress,ranui}/package.json`: consolidated `marked`, `minisearch`, and `shiki` into `catalog:`.
- **Zero-warning cleanup PR (`chore/zero-lint-and-build-warnings`)**:
  - `packages/ranui/components/player/index.ts`: removed unused `private _events` declaration in `SHook`.
  - `packages/ranui/utils/menubar.ts`: removed write-only `hoverGen` counter.
  - `packages/ranuts/src/utils/audioRecorder.ts`: dropped unused `private` modifiers on `WebmBase` constructor params (`_name`, `_type`).
  - `packages/ranuts/test/utils/idb.test.ts`: removed write-only `pending` field in `HandoffTransaction`.
  - `packages/ranui/test/setup.ts`: removed unused `private callback` field in `ResizeObserver` test polyfill.
  - `packages/ranui/components/loading/index.ts`: excluded `circle` and `dot` from `import.meta.glob`.
  - `bin/lint.sh`: upgraded `oxlint` to `--deny-warnings` ratchet and wired `node bin/verify-changelogs.ts`.
  - `bin/verify-changelogs.ts` & `bin/test/verify-changelogs.test.ts`: automated CI gate enforcing `changelogs/README.md` index coverage and scanning for leaked tokens/keys/personal local paths.
  - `AGENTS.md`: added strict exhaustive-changelog and no-privacy/no-secrets rules aligned with `cordon`.
  - `changelogs/2026-12-23-security-deps-and-zero-warnings.md` & `changelogs/README.md`: recorded this session's work.

## 4. Problems and fixes

1. **Removing `private pending = 0` in `packages/ranuts/test/utils/idb.test.ts` broke `ranuts tsc`** because `this.pending++` / `this.pending--` were still referenced inside `objectStore().get()` → removed those two write-only lines as well; `tsc` and all 1,033 `ranuts` tests passed.
2. **Running `pnpm -r test` before building `@alixex/ranpress`** caused `packages/docs` tests to fail resolving `@alixex/ranpress/search-shared` → ran `pnpm -F @alixex/ranpress build` first; all 8 workspace packages' test suites passed.

## 5. Verification

- `pnpm audit --audit-level=low`: **No known vulnerabilities found** (0 vulnerabilities; GitHub default branch alerts cleared after `#603` merged).
- `pnpm exec oxlint --config .oxlintrc.json --deny-warnings .`: **0 warnings and 0 errors** across 906 files.
- `pnpm lint:prettier`: all matched files formatted.
- `pnpm -F ranui tsc && pnpm -F ranuts tsc`: passed.
- `pnpm -F ranui build`: passed with **0 `INEFFECTIVE_DYNAMIC_IMPORT`** warnings.
- `pnpm -F ranui test && pnpm -F ranuts test`: passed (including 75 files / 1,033 tests in `ranuts`).

## 6. Leftovers

- Wait for CI on `#604` and `#605` to finish and merge.
- Larger future slimming candidates (separate dedicated PRs): migrating 90 `.less` files to native CSS (removes `less` + `probe-image-size` chain), and externalizing/lazy-loading `mermaid` + heavy media engines (`dashjs`, `hls.js`, `mpegts.js`).
