# Vue Utilities

## Overview

Monorepo with independently-versioned packages:

- **vuebugger**: Vue devtools plugin for debugging composables and reactive state
- **vueltip**: Headless tooltip component with smart visibility detection
- **vuetification**: Headless notification component
- **shared**: Internal shared types/utilities (`@vingy/shared`)

## Stack

- **pnpm workspaces** with catalog protocol for centralized versions
- **vite** — ESM-only builds with `.d.ts` types
- **Vitest** — dual projects: unit tests (Node) + browser tests (Browser/Playwright)

## Commands

The toolchain (node, just, and pnpm via corepack) comes from the Nix flake: `nix develop`, or let direnv load it.

All tasks run via just: `just <task>`

`install` `build` `dev` `test` `oxlint` `oxfmt` (check) `oxfmt-fix` (write) `bump`

## Skills

Read the relevant skill before writing code in that area:

| When you need to...    | Read                                                     |
| ---------------------- | -------------------------------------------------------- |
| Write or modify tests  | [Testing Decisions](.github/skills/testing-decisions.md) |
| Design or manage state | [State Management](.github/skills/state-management.md)   |
| Write any code         | [Common Pitfalls](.github/skills/common-pitfalls.md)     |
