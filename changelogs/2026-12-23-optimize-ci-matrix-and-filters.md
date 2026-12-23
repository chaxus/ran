# 2026-12-23 — Optimize CI Matrix & Markdown-Only PR Filtering

## 1. Context

- While landing PRs `#604`, `#605`, and `#606`, `CI/Build&Test: node-26, macos-latest` repeatedly queued for 15 minutes with zero runner assignment (`runner_name: ""`, `steps: []`) and was cancelled by GitHub Actions, leaving PRs in `UNSTABLE` even when Ubuntu (`node-24`, `node-26`), Windows (`node-26`), Lint, CodeQL, E2E, and Visual checks all passed in 1–5 minutes.
- Additionally, `.github/workflows/ci.yml` includes `**/*.md` in `on.pull_request.paths` so `Lint & Type-check` validates Markdown links and changelog/doc gates, which also caused Markdown-only PRs (e.g. `changelogs/`, `README.md`) to trigger the full multi-OS `Build&Test` matrix.

## 2. Thinking and Evaluation

| Option                                                                                                                       | Decision     | Reason                                                                                                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keep `macos-latest` on every PR                                                                                              | **Rejected** | `chaxus/ran` is a pure TS/JS web monorepo; GitHub's `macos-latest` pool routinely queues 15m and cancels before starting, blocking PR velocity without adding PR-level signal beyond Ubuntu + Windows |
| Remove `macos-latest` completely                                                                                             | **Rejected** | Keeping macOS coverage on `push` to `main` and `workflow_dispatch` still verifies macOS filesystem/tooling behavior on every merge                                                                    |
| Gate `macos-latest` to `push`/`workflow_dispatch` + skip `build-test` on Markdown-only PRs via a 5s `changes` pre-flight job | **Chosen**   | Eliminates 15m PR queue cancellations, preserves 3-OS coverage on `main`, and cuts docs/changelog-only PR CI from ~4–15m to ~1m with zero third-party action dependencies                             |
| Share built `ranuts`/`ranui` artifacts across `e2e.yml` shards                                                               | **Deferred** | Artifact upload/download across 4 parallel container jobs adds transfer overhead and complexity for modest wall-clock savings; revisit only if E2E build time grows materially                        |

## 3. Approach

- **`.github/workflows/ci.yml`**:
  - Added `workflow_dispatch:` trigger and `pull-requests: read` permission (read-only, needed for `gh api .../pulls/<n>/files`).
  - Added a 5-minute-bounded `changes` pre-flight job (`ubuntu-latest`, no checkout, ~5s) that outputs:
    - `code`: `false` when every changed file in a PR ends in `.md`, `true` otherwise (with safe fallback to `true` on any API error, and always `true` on `push`/`workflow_dispatch`).
    - `matrix`: JSON array of `{os, node_version}` — PRs run `ubuntu-latest (24, 26)` + `windows-latest (26)`; `push` to `main` and `workflow_dispatch` also include `macos-latest (26)`.
  - Wired `build-test` with `needs: [changes]`, `if: github.repository == 'chaxus/ran' && (github.event_name != 'pull_request' || needs.changes.outputs.code == 'true')`, and `matrix.include: ${{ fromJSON(needs.changes.outputs.matrix) }}`.
- **`bin/test/workflows.test.ts`**:
  - Added a regression test asserting that `ci.yml` defines a timeout-bounded `changes` job and wires `build-test` to `needs.changes.outputs.code` and `fromJSON(needs.changes.outputs.matrix)`.
- **`changelogs/README.md`**:
  - Added index row for this entry.

## 4. Problems and Fixes

- **Silent 15m cancellations on `macos-latest`**:
  - _Symptom_: `gh pr checks` showed `CI/Build&Test: node-26, macos-latest` cancelled at `15m00s` with `BlobNotFound` on log fetch.
  - _Root cause_: `gh api repos/chaxus/ran/actions/jobs/<id>` confirmed `runner_name: ""` and `steps: []` — the job never acquired a macOS runner before GitHub's queue timeout.
  - _Fix_: Moved `macos-latest` out of the PR matrix and onto `push` (`main`) / `workflow_dispatch` in `.github/workflows/ci.yml`.

## 5. Verification

- `pnpm verify:scripts`: all tests pass (including the new `workflows.test.ts` assertion).
- `node bin/verify-md-links.ts` & `node bin/verify-local-paths.ts` & `pnpm lint:prettier`: all pass.
- Verified `gh api repos/chaxus/ran/branches/main/protection` returns 404 (no required check name lock on `macos-latest`).

## 6. Leftovers

- Monitor post-merge `push` runs on `main` to confirm `macos-latest` completes cleanly outside PR critical paths.
