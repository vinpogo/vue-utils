# Changelog

## [2.5.0] - 2026-12-29

### vueltip
- Tooltips now open when the trigger is tapped on touch and pen devices, and close on a tap outside the trigger and the tooltip.

### Commits
- feat(vueltip): show tooltip on tap and hide on outside tap

## [2.4.1] - 2026-12-15

### Commits
- fix(vueltip): handle null element in beforeUnmount hook

## [2.4.0] - 2026-12-04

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
- docs: add vuebugger agent skill
- chore: add vuebuger skills to vuebugger versionoing attribution
- build(deps): bump the npm_and_yarn group across 1 directory with 6 updates
- fix(vueltip): unmount tooltip on app unmount
- fix(vueltip): make plugin options optional
- fix(vueltip): generate keys without crypto.randomUUID
- fix(vueltip): detect modal dialogs with :modal
- feat(vueltip): render tooltip inside open popovers
- fix(vueltip): register escape listener without component
- feat(vueltip): link tooltip to trigger via aria-describedby
- fix(vueltip): correct textarea type guard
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
- docs(vueltip): fix README inaccuracies
- test(vueltip): drop bot-speed hover race test
- chore: bump nimver

## [2.3.1] - 2026-10-19

### Commits
- build(deps): bump vue-tsc from 3.3.8 to 3.3.11
- chore: replace changesets with nimver releases
- build(deps): bump pinia from 3.0.4 to 4.0.2
- refactor(demo): remove unused pinia
- chore: demo as own package so commits do not accidentally bump other packages
- chore: bump dependencies

## 2.3.0

### Minor Changes

- [#71](https://github.com/vinpogo/vue-utils/pull/71) [`1eede22`](https://github.com/vinpogo/vue-utils/commit/1eede224ceaca9e3ab71ebb467a6c0188e5dc5d4) Thanks [@vinpogo](https://github.com/vinpogo)! - Export the `TooltipDirective`, `Value` and `Modifier` types. `TooltipDirective`
  in particular has to be exported for the `GlobalDirectives` augmentation to
  survive the `.d.ts` rollup — without it, `vue-tsc` resolved `v-tooltip`'s value
  to `any` and silently accepted malformed bindings.

### Patch Changes

- [#71](https://github.com/vinpogo/vue-utils/pull/71) [`cead3b8`](https://github.com/vinpogo/vue-utils/commit/cead3b8a33f69317a7c01c822b2ce8ac726d1bf6) Thanks [@vinpogo](https://github.com/vinpogo)! - Fix modal dialog reparenting: the tooltip is now restored to its original parent
  after leaving a `<dialog>`, works when the reference changes without the tooltip
  hiding in between, and reparents correctly when the tooltip is rendered with
  `v-if`.

## 2.2.2

### Patch Changes

- [#61](https://github.com/vinpogo/vue-utils/pull/61) [`9e6f681`](https://github.com/vinpogo/vue-utils/commit/9e6f6817a461030cc87e6b52ef1a1c08455d1725) Thanks [@dependabot](https://github.com/apps/dependabot)! - Support `@floating-ui/vue` v2 alongside v1.

  The peer range widens from `^1.1.10` to `^1.1.10 || ^2.0.1`. `@floating-ui/vue` v2.0.0's only
  breaking change was dropping `vue-demi` (ending Vue 2 / Vue <3.3.0 support); the public API
  vueltip uses is unchanged, and vueltip is Vue 3-only regardless, so no consumer migration is
  required.

- [#61](https://github.com/vinpogo/vue-utils/pull/61) [`9e6f681`](https://github.com/vinpogo/vue-utils/commit/9e6f6817a461030cc87e6b52ef1a1c08455d1725) Thanks [@dependabot](https://github.com/apps/dependabot)! - deps: update dependencies

## 2.2.1

### Patch Changes

- [#57](https://github.com/vinpogo/vue-utils/pull/57) [`aabb85e`](https://github.com/vinpogo/vue-utils/commit/aabb85eab0f9a95cd01a3d72a6e859cacdee5e7f) Thanks [@vinpogo](https://github.com/vinpogo)! - fix: inline `@vingy/shared` types in published `.d.ts`

- [#58](https://github.com/vinpogo/vue-utils/pull/58) [`9a596e9`](https://github.com/vinpogo/vue-utils/commit/9a596e9fcc8778b47d018ba544739768563ca6e4) Thanks [@vinpogo](https://github.com/vinpogo)! - deps: update dependencies

- [#55](https://github.com/vinpogo/vue-utils/pull/55) [`f5c6838`](https://github.com/vinpogo/vue-utils/commit/f5c68383369c5f0e0edd9ed2391e46617514db32) Thanks [@vinpogo](https://github.com/vinpogo)! - deps: update dependencies

## 2.2.0

### Minor Changes

- [#52](https://github.com/vinpogo/vue-utils/pull/52) [`eb3f6fd`](https://github.com/vinpogo/vue-utils/commit/eb3f6fde71bd001d33c58d98569e9c85494f2046) Thanks [@vinpogo](https://github.com/vinpogo)! - feat: close tooltip on `Esc`

## 2.1.1

### Patch Changes

- [#50](https://github.com/vinpogo/vue-utils/pull/50) [`ee02b86`](https://github.com/vinpogo/vue-utils/commit/ee02b8652219c407e0956b91dea8f38eadb4b5c5) Thanks [@vinpogo](https://github.com/vinpogo)! - ref: vueltip no longer creates its own app to render the tooltip

## 2.1.0

### Minor Changes

- [#48](https://github.com/vinpogo/vue-utils/pull/48) [`98250aa`](https://github.com/vinpogo/vue-utils/commit/98250aa50c30cfc2a479b7072b2b47e5dd0568c1) Thanks [@vinpogo](https://github.com/vinpogo)! - Add themable basic tooltip component for a quicker start

## 2.0.1

### Patch Changes

- [#45](https://github.com/vinpogo/vue-utils/pull/45) [`c36c8c8`](https://github.com/vinpogo/vue-utils/commit/c36c8c8b66121a5a993900c48270e034b5a5ebeb) Thanks [@vinpogo](https://github.com/vinpogo)! - fix: tooltip disappears automatically when hovered element unmounts

## 2.0.0

### Major Changes

- [#33](https://github.com/vinpogo/vue-utils/pull/33) [`8603532`](https://github.com/vinpogo/vue-utils/commit/8603532f718bb9de8672b9ca93a2939f392864a3) Thanks [@vinpogo](https://github.com/vinpogo)! - Breaking: rename 'content' to 'text'

### Minor Changes

- [#33](https://github.com/vinpogo/vue-utils/pull/33) [`42b4422`](https://github.com/vinpogo/vue-utils/commit/42b442286a527b8d08bbe7c767a7d35073d3e26b) Thanks [@vinpogo](https://github.com/vinpogo)! - Add custom data to directive to enable complex tooltips

### Patch Changes

- [#33](https://github.com/vinpogo/vue-utils/pull/33) [`14b2d6b`](https://github.com/vinpogo/vue-utils/commit/14b2d6bea10362d2abef72c8895221bb848dc75b) Thanks [@vinpogo](https://github.com/vinpogo)! - Prefix default attributes with `data`

## 1.3.1

### Patch Changes

- 94eb7ab: update dependencies
- 6066521: When using v-if to control visibility of the tooltip element, hovering the tooltip, now keeps it visible.

## 1.3.0

### Minor Changes

- 36adc3f: allow undefined and null as value

## 1.2.0

### Minor Changes

- 64a2fd8: allow placement via directive arg

### Patch Changes

- 55c6067: updates tooltip content when it changes dynamically
- e2b04eb: update placementAttribute and truncateAttribute when binding update

## 1.1.0

### Minor Changes

- dd312f3: allow to control which direction to detect for truncation

## 1.0.0

### Major Changes

- 461579b: Proper typescript support

## 0.3.0

### Minor Changes

- 5c84b00: Tooltip component can now be passed via plugin options

## 0.2.0

### Minor Changes

- 0a4d31d: fixes type for optional plugin settings
