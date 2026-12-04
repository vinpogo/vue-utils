# Changelog

## [0.4.5] - 2026-12-04

### Commits
- perf(vuebugger): send lightweight timeline payload
- fix(vuebugger): point devtools logo to vue-utils repo
- docs(vuebugger): document module-level debug() replacement
- fix: widen vue peer range to ^3.5.0
- chore: ignore vitest attachments directory
- build: mark root package private
- build: drop stale packageManager from packages
- build: remove unused vue tooling from vuebugger and shared
- build: scope node types out of library code
- refactor: use type-only imports consistently
- conf: enable suspicious and perf oxlint categories
- ci: add github-actions to dependabot
- chore: add oxfmt-fix just recipe
- ci: run checks on push to main
- ci: gate publish on lint, typecheck and tests
- docs(vuebugger): fix README inaccuracies
- chore: bump nimver

## [0.4.4] - 2026-12-02

### vuebugger
- The agent endpoint now answers as soon as every tab has replied, and marks tabs that didn't reply in time with `fresh: false`. `?history=<n>` and `?since=<ms>` return each entry's recent changes, recorded at most every 100ms, or on every change with `debug(name, state, { history: 'every-change' })`. The endpoint also works when the page's HTML isn't served by Vite.

### Commits
- ci: publish only the tagged package and create its github release
- chore: leave generated changelogs out of oxfmt
- chore: bump @vingy/nimver to 5.2.0
- build(deps): bump oxfmt from 0.73.0 to 0.74.0
- build(deps): bump @vingy/nimver from 5.2.0 to 5.3.1
- build: replace mise with a nix flake and just
- chore: add merge skill
- chore: bump @tsconfig/node24 to 24.0.6
- chore: bump @types/node to 24.19.4
- chore: bump vue to 3.5.46
- chore: bump vue-tsc and @vue/language-core to 3.3.14
- chore: bump @microsoft/api-extractor to 7.60.2
- chore: bump @vitejs/plugin-vue to 6.0.11
- chore: bump vitest and @vitest/browser-playwright to 5.1.2
- chore: bump playwright to 1.65.1
- chore: bump vite to 8.4.0
- chore: bump oxlint to 1.96.0
- chore: bump oxfmt to 0.81.0
- chore: bump tailwindcss and @tailwindcss/vite to 4.3.5
- chore: bump pnpm to 10.34.9
- ci: bump actions/checkout to v7
- ci: bump actions/cache to v6
- ci: bump cachix/install-nix-action to v32
- ci: bump softprops/action-gh-release to v3.0.5
- build: move to node 26
- chore: bump pnpm to 12.25.1
- feat(vuebugger): serve tracked state to agents via a vite dev-server endpoint
- docs: add vuebugger agent skill
- chore: add vuebuger skills to vuebugger versionoing attribution
- fix(vuebugger): only serve agent state to local callers
- fix(vuebugger): group agent state in maps so browser ids cannot pollute prototypes
- fix(vuebugger): clear agent state on the server when the app unmounts
- fix(vuebugger): keep __proto__ keys when serializing agent state
- build(deps): bump the npm_and_yarn group across 1 directory with 6 updates
- feat(vuebugger): add history tracking and refresh logic
- fix(vuebugger): keep no history with historySize 0
- fix(vuebugger): only count snapshots that answer the current refresh

## [0.4.4-beta.3] - 2026-12-02

### Commits
- fix(vuebugger): keep no history with historySize 0
- fix(vuebugger): only count snapshots that answer the current refresh

## [0.4.4-beta.2] - 2026-12-02

### vuebugger
- The agent endpoint now answers as soon as every tab has replied, and marks tabs that didn't reply in time with `fresh: false`. `?history=<n>` and `?since=<ms>` return each entry's recent changes, recorded at most every 100ms, or on every change with `debug(name, state, { history: 'every-change' })`. The endpoint also works when the page's HTML isn't served by Vite.

### Commits
- feat(vuebugger): add history tracking and refresh logic

## [0.4.4-beta.1] - 2026-12-02

### Commits
- ci: publish only the tagged package and create its github release
- chore: leave generated changelogs out of oxfmt
- chore: bump @vingy/nimver to 5.2.0
- build(deps): bump oxfmt from 0.73.0 to 0.74.0
- build(deps): bump @vingy/nimver from 5.2.0 to 5.3.1
- build: replace mise with a nix flake and just
- chore: add merge skill
- chore: bump @tsconfig/node24 to 24.0.6
- chore: bump @types/node to 24.19.4
- chore: bump vue to 3.5.46
- chore: bump vue-tsc and @vue/language-core to 3.3.14
- chore: bump @microsoft/api-extractor to 7.60.2
- chore: bump @vitejs/plugin-vue to 6.0.11
- chore: bump vitest and @vitest/browser-playwright to 5.1.2
- chore: bump playwright to 1.65.1
- chore: bump vite to 8.4.0
- chore: bump oxlint to 1.96.0
- chore: bump oxfmt to 0.81.0
- chore: bump tailwindcss and @tailwindcss/vite to 4.3.5
- chore: bump pnpm to 10.34.9
- ci: bump actions/checkout to v7
- ci: bump actions/cache to v6
- ci: bump cachix/install-nix-action to v32
- ci: bump softprops/action-gh-release to v3.0.5
- build: move to node 26
- chore: bump pnpm to 12.25.1
- feat(vuebugger): serve tracked state to agents via a vite dev-server endpoint
- docs: add vuebugger agent skill
- chore: add vuebuger skills to vuebugger versionoing attribution
- fix(vuebugger): only serve agent state to local callers
- fix(vuebugger): group agent state in maps so browser ids cannot pollute prototypes
- fix(vuebugger): clear agent state on the server when the app unmounts
- fix(vuebugger): keep __proto__ keys when serializing agent state

## [0.4.3] - 2026-10-19

### vuebugger
- `@vue/devtools-kit` was still bundled into production builds even when `__ENABLE_VUEBUGGER__` was set to `false`. The devtools integration is now loaded via a dynamic import, so builds with the flag set to `false` drop it entirely.

### Commits
- build(deps): bump vue-tsc from 3.3.8 to 3.3.11
- chore: replace changesets with nimver releases
- build(deps): bump pinia from 3.0.4 to 4.0.2
- refactor(demo): remove unused pinia
- chore: demo as own package so commits do not accidentally bump other packages
- fix(vuebugger): load devtools integration lazily
- chore: bump dependencies

## 0.4.2

### Patch Changes

- [#61](https://github.com/vinpogo/vue-utils/pull/61) [`9e6f681`](https://github.com/vinpogo/vue-utils/commit/9e6f6817a461030cc87e6b52ef1a1c08455d1725) Thanks [@dependabot](https://github.com/apps/dependabot)! - deps: update dependencies

## 0.4.1

### Patch Changes

- [#58](https://github.com/vinpogo/vue-utils/pull/58) [`9a596e9`](https://github.com/vinpogo/vue-utils/commit/9a596e9fcc8778b47d018ba544739768563ca6e4) Thanks [@vinpogo](https://github.com/vinpogo)! - deps: update dependencies

- [#55](https://github.com/vinpogo/vue-utils/pull/55) [`f5c6838`](https://github.com/vinpogo/vue-utils/commit/f5c68383369c5f0e0edd9ed2391e46617514db32) Thanks [@vinpogo](https://github.com/vinpogo)! - deps: update dependencies

## 0.4.0

### Minor Changes

- [#52](https://github.com/vinpogo/vue-utils/pull/52) [`98dd281`](https://github.com/vinpogo/vue-utils/commit/98dd281d6634eea4a0c0e4c8ecdc5d71bcd97947) Thanks [@vinpogo](https://github.com/vinpogo)! - feat: @vingy/vuebugger can now be bundled for production builds

- [#52](https://github.com/vinpogo/vue-utils/pull/52) [`4077e4f`](https://github.com/vinpogo/vue-utils/commit/4077e4f7204c68c024e55e5f02ea6870b68930bc) Thanks [@vinpogo](https://github.com/vinpogo)! - feat: add possibility to disable debugging via options

### Patch Changes

- [#52](https://github.com/vinpogo/vue-utils/pull/52) [`c721a27`](https://github.com/vinpogo/vue-utils/commit/c721a2749e494eb216c3e12e4469b48321579764) Thanks [@vinpogo](https://github.com/vinpogo)! - fix: module level debug calls no longer leak on HMR

## 0.3.4

### Patch Changes

- [#42](https://github.com/vinpogo/vue-utils/pull/42) [`765781e`](https://github.com/vinpogo/vue-utils/commit/765781e8656b998dba5eae0ec8cbe4defe5e5828) Thanks [@vinpogo](https://github.com/vinpogo)! - fix: import.meta.ENV not being optional

## 0.3.3

### Patch Changes

- 94eb7ab: update dependencies

## 0.3.2

### Patch Changes

- 0a4d31d: fixes type for optional plugin settings
