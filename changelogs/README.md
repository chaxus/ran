# Changelogs: process log

This directory records `chaxus/ran` work **as it happened**: why we did it, what options
we evaluated, what changed, every pitfall and root cause we hit, how we verified it, and
what remains. Outcomes live in code and git history; process lives here.

## Naming

`YYYY-MM-DD-<short-english-slug>.md`; date is when the work landed (merged).

File names sort by date only; order within a day is in the index table below.

## Structure per entry (exhaustive / 事无巨细)

1. **Context**: why we did it, starting state, related prior entries
2. **Thinking and evaluation**: options table with Chosen / Rejected / Deferred and reasons
3. **Approach**: what changed (file paths), key design choices
4. **Problems and fixes**: every pitfall in the session, root cause, fix (file-level)
5. **Verification**: what we ran, exact numbers, what we did not verify
6. **Leftovers**: unfinished work, known gaps, next steps

One-line summaries are not done. Record facts and judgments at the time only; mark
speculation explicitly.

### Never put privacy or security material here

No API tokens, OAuth client secrets/private keys, passwords, personal emails, account/user
IDs, raw cookies, or private console fields. OK: public URLs, cookie **names**, config
paths, secret slot names. Never paste secret values.

## Index

| Date       | File                                                                                             | One-liner                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| 2026-12-23 | [2026-12-23-optimize-ci-matrix-and-filters.md](./2026-12-23-optimize-ci-matrix-and-filters.md)   | Gate `macos-latest` to `push`/`workflow_dispatch` and skip `build-test` on Markdown-only PRs                           |
| 2026-12-23 | [2026-12-23-migrate-less-to-native-css.md](./2026-12-23-migrate-less-to-native-css.md)           | Migrate all 90 `.less` stylesheets to native CSS, remove `less` + `probe-image-size` chain (0 CVEs, 18 fewer packages) |
| 2026-12-23 | [2026-12-23-security-deps-and-zero-warnings.md](./2026-12-23-security-deps-and-zero-warnings.md) | Clear all 4 security advisories, drop `jscpd`/`.jscpd.json`, consolidate `catalog:`, zero `oxlint` & build warnings    |
| 2026-12-06 | [2026-12-06-security-and-polish.md](./2026-12-06-security-and-polish.md)                         | Resolve all 6 security alerts, fix CI gates, cut install size >37%, split `ranui` `pure`/`chunks`, 8-locale docs       |
| 2026-12-04 | [2026-12-04-ranuts-and-ranui-0.5.7.md](./2026-12-04-ranuts-and-ranui-0.5.7.md)                   | Upstream 5 modules (`ranuts@0.5.7`), upgrade `dompurify@^3.5.1` (`ranui@0.5.7`), harden `whenIdle` & CI                |
| 2026-10-19 | [2026-10-19.md](./2026-10-19.md)                                                                 | Stable npm release (`ranuts@0.5.0`, `@alixex/ranview@0.2.0`, `ranui@0.5.0`)                                            |
| 2026-10-18 | [2026-10-18.md](./2026-10-18.md)                                                                 | Pre-release verification and RC polish                                                                                 |
| 2026-10-17 | [2026-10-17.md](./2026-10-17.md)                                                                 | Release preparation and verification log                                                                               |
| 2026-07-25 | [2026-07-25.md](./2026-07-25.md)                                                                 | July milestone process log                                                                                             |
| 2026-07-19 | [2026-07-19.md](./2026-07-19.md)                                                                 | July milestone process log                                                                                             |
| 2026-07-11 | [2026-07-11.md](./2026-07-11.md)                                                                 | Initial changelog process log                                                                                          |
