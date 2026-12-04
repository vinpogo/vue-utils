# Contributing to @vingy/vue-utilities

Thank you for contributing! This monorepo uses pnpm workspaces, and derives
versions and changelogs from the commit history with
[nimver](https://github.com/vinpogo/nimver).

## Development Setup

The toolchain (node, [just](https://just.systems), and pnpm via corepack) comes from the
Nix flake. You need [Nix](https://nixos.org) with flakes enabled; then either
run `direnv allow` once (the shell loads whenever you `cd` in) or enter it by
hand with `nix develop`.

```bash
# Install dependencies (also wires up the commit-msg hook, see Versioning)
just install

# Build all packages and typecheck
just build

# Run tests (both browser and unit tests)
just test

# Run dev mode (watches for changes and rebuilds all packages)
just dev

# Run the demo application
pnpm demo

# Lint and format code
just oxlint
just oxlint --fix
just oxfmt          # check only
just oxfmt-fix      # write the fixes
```

I usually run `pnpm demo` in parallel to `just dev`.

## Making Changes

1. Create a branch from `main`
2. Make your changes in the relevant package under `packages/`
3. Add tests if applicable
4. Ensure code passes linting: `just oxlint`
5. Run tests: `just test`
6. open a PR

> Please provide a description of the intended change in the PR.

> Commit messages **must** follow the [conventional commit standard](https://www.conventionalcommits.org/en/v1.0.0/) —
> they are the only input to versioning and the changelog. The `commit-msg` hook
> rejects anything it cannot read.

## Versioning

This monorepo uses [semantic versioning](https://semver.org). Each package is
versioned independently; `nimver` reads the commits since a package's last
release tag and works out both the next version and the changelog entry.

There are no changeset files to write. The commit message _is_ the changelog.

### Commit types

| Type                                            | Effect                    |
| ----------------------------------------------- | ------------------------- |
| `feat`                                          | minor bump                |
| `fix`, `perf`, `refactor`, `revert`             | patch bump                |
| `docs`, `style`, `chore`, `test`, `build`, `ci` | in the changelog, no bump |
| `version`, `wip`                                | not in the changelog      |

A `!` before the colon, or a `BREAKING CHANGE:` footer, is always a major bump.
Any other type is rejected by the `commit-msg` hook. The mapping lives in
[`.nimver/config.ini`](./.nimver/config.ini).

`just install` installs that hook for you via a `postinstall` script, and
refreshes it on every install so it keeps pointing at the current binary. If you
ever need it back by hand:

```bash
pnpm exec nimver install-hooks --force
```

### Which package a commit belongs to

A changed file belongs to the package whose `package.json` is its nearest
ancestor, so `packages/vueltip/src/index.ts` releases `@vingy/vueltip`. Files
that belong to no package — `packages/shared/`, `demo/`, anything in the repo
root — count toward **every** package, which is how a change to the shared
types republishes the packages that inline them.

### Writing a better changelog line

By default the commit subject becomes the changelog line. A `Release-Note:`
footer overrides it when the subject is not what a consumer needs to read:

```
fix(vueltip): tighten the reference-element check

Release-Note: Tooltips no longer flicker when the reference is re-rendered.
```

### Cutting a release

```bash
just bump --dry-run      # preview versions + changelog entries
just bump                # write them, commit, and tag
git push --follow-tags   # pushing the tags publishes to npm
```

`bump` updates each affected `package.json` and `CHANGELOG.md`, makes one
`version:` commit, and tags it once per released package. Each pushed tag
triggers its own [`publish.yml`](./.github/workflows/publish.yml) run, which
publishes only the package that tag names and creates a GitHub release from its
changelog entry. To release a single package, pass its name:
`just bump @vingy/vueltip`.

Because versions come from history, CI needs the full history and the tags —
that is why release tooling never runs on a shallow clone.

## Code Quality

Code quality is checked automatically in CI.

## Project Structure

- `packages/shared/` - Shared types and utilities
- `packages/vuebugger/` - Vue debugging utilities
- `packages/vueltip/` - Vue tooltip components/composables
- `packages/vuetification/` - Vue notifications
- `demo/` - Demo application for testing packages

## Questions?

See the [main README](./README.md) or open an issue for questions!
