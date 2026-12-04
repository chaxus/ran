# Changelog — 2026-12-04 (`ranuts@0.5.7`, `ranui@0.5.7`, CI & security hardening)

PRs: [#561](https://github.com/chaxus/ran/pull/561), [#562](https://github.com/chaxus/ran/pull/562), [#565](https://github.com/chaxus/ran/pull/565), [#567](https://github.com/chaxus/ran/pull/567), [#568](https://github.com/chaxus/ran/pull/568), [#569](https://github.com/chaxus/ran/pull/569), [#571](https://github.com/chaxus/ran/pull/571), [#564](https://github.com/chaxus/ran/pull/564), [#572](https://github.com/chaxus/ran/pull/572) · Closed: [#563](https://github.com/chaxus/ran/pull/563), [#523](https://github.com/chaxus/ran/pull/523)

## 1. Context

1. Auditing `ranuts/document` surfaced five reusable zero-dependency utilities (OLE2/CFB
   reader, broken PNG ancillary chunk sanitizer, quoted-attribute-aware XML tag scanner,
   retry/bounded fetch, and NDJSON stream parser) that belonged in `ranuts`.
2. CI had recurring `Semantic Pull Request` `startup_failure` runs, a `ranui` button SSR
   double-paint warning (`eslint(no-unused-expressions)`), and a detached
   `window.requestIdleCallback` receiver hazard in `whenIdle`.
3. `packages/ranui/package.json` pinned `"dompurify": "3.4.17"`, causing downstream
   Dependabot high/medium security advisories (`< 3.4.18`, `< 3.5.0`) and forcing
   downstream consumers like `ranuts/document` to maintain `overrides.dompurify`.

## 2. Thinking and evaluation

| Option                                                                                                                   | Decision              | Reason                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------- | --------------------------------------------------------------------------------------------------- |
| Keep CFB/PNG/XML/retry/NDJSON helpers inside `ranuts/document`                                                           | **Rejected**          | ~550 lines of general-purpose zero-dep utilities duplicated outside `ranuts`                        |
| Upstream all 5 modules to `ranuts` and publish `ranuts@0.5.7`                                                            | **Chosen**            | Clean shared ownership; `ranuts/document` drops ~605 net lines in Wave 3                            |
| Fix `dompurify` only via downstream `overrides` in `ranuts/document`                                                     | **Rejected**          | Leaves `ranui` pinned on vulnerable `3.4.17` for every consumer                                     |
| Upgrade `packages/ranui/package.json` to `"dompurify": "^3.5.1"`, regenerate `pnpm-lock.yaml`, and publish `ranui@0.5.7` | **Chosen**            | Fixes advisories at the owner package and allows downstream consumers to drop `overrides.dompurify` |
| Rebase and merge stale `#523` (`feat(ranview): Host protocol`)                                                           | **Rejected (Closed)** | Companion spec `#522` is closed and `#523` had no active consumer (`build(otherHost)` / `host-nsh`) |

## 3. Approach

- **`ranuts@0.5.7` (`#561`, `#562`, `#568`)**:
  - Added `packages/ranuts/src/utils/cfb.ts`, `png.ts`, `xml.ts`, `fetchWithRetry` /
    `fetchBounded` in `request.ts`, and `packages/ranuts/src/stream/ndjson.ts` with tests
    and API docs; raised `ranuts.archiveBytes` budget `600000 → 620000` in
    `bin/package-size-budgets.json`.
  - Hardened `whenIdle` in `packages/ranuts/src/utils/prefetch.ts` to keep `window` as
    receiver on `requestIdleCallback`/`cancelIdleCallback` and added a concurrent
    `setTimeout` guard with single-shot cleanup (`#568`).
  - Published `ranuts@0.5.7` via `release.yml` (run `#47259370716`).
- **`ranui@0.5.7` (`#565`, `#569`, `#571`)**:
  - Fixed `packages/ranui/components/button/index.ts:258` double SSR icon paint and
    `no-unused-expressions` warning (`#565`).
  - Upgraded `packages/ranui/package.json` `dompurify` to `^3.5.1`, handled nullable
    `DOMPurify.sanitize(..., PURIFY_CONFIG)` return type in
    `packages/ranui/components/markdown/render.ts:254`, and regenerated `pnpm-lock.yaml`
    (`#569`, superseding broken Dependabot `#563`).
  - Published `ranui@0.5.7` via `release.yml` (run `#47281482426`).
- **CI & deps (`#567`, `#564`, `#572`)**:
  - Switched `.github/workflows/semantic-pull-request.yml` from `pull_request_target` to
    `pull_request` and updated `bin/test/workflows.test.ts` (`#567`).
  - Rebase-merged green Dependabot updates `#564` (`terser 5.51.3`) and `#572` (7 minor/patch
    updates).

## 4. Problems and fixes

1. **`ranuts.archiveBytes` budget exceeded on `#561`**: tarball grew to `605542` bytes vs
   `600000` budget. **Fix**: raised `ranuts.archiveBytes` to `620000` in
   `bin/package-size-budgets.json`.
2. **`bin/test/workflows.test.ts` failed after removing `pull_request_target`**: test
   asserted `targets.length > 0`. **Fix (`#567`)**: asserted `workflows.length > 0` while
   keeping the concurrency guard for any future `pull_request_target` workflow.
3. **`dompurify@3.5.1` TS widening (`components/markdown/render.ts:254`)**:
   `DOMPurify.sanitize` with `RETURN_DOM_FRAGMENT: true` now returns
   `DocumentFragment | null`. **Fix (`#569`)**: added
   `?? document.createDocumentFragment()`.
4. **Shallow clone `git commit --amend` pitfall during `#566`**: amending on a `--depth=1`
   clone created an orphan commit and auto-closed `#566`. **Fix**: cloned with `--depth=2`
   and opened clean single-commit `#567`.

## 5. Verification

- `ranuts@0.5.7`: all CI checks passed; `release.yml` run `#47259370716` (`prepare` &
  `publish`) succeeded; verified live on npm.
- `ranui@0.5.7`: local `ranui` build + 112/112 unit test files (1,805 passed) +
  `oxlint --deny-warnings` + `prettier --check`; `#569` (23/23) and `#571` (23/23) CI
  passed; `release.yml` run `#47281482426` succeeded; verified live on npm.
- `#564` (19/19), `#567` (23/23), `#568` (22/22 Actions), `#572` (20/20) all rebased and
  merged.

## 6. Leftovers

- `chaxus/ran` currently has 0 open PRs; `#568` (`whenIdle` hardening) is on `main` and
  will ship in the next `ranuts` release (`0.5.8`).
- `mermaid` inside `chaxus/ran`'s own lockfile still transitively references
  `dompurify@3.4.17` (docs/demo only, not shipped in `ranui` or `ranuts` runtime deps).
