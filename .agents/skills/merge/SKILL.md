---
name: merge
description: >-
  Land the current change in the vinpogo/vue-utils repository by opening (or
  updating) a pull request into main and waiting for CI and the Greptile review.
  Only invoke this when the user has explicitly asked to merge or land the
  change (for example via Merge Change or /merge), not merely for review,
  preparation, passing checks, or skill installation. Applies only to the
  vue-utils repository.
disable-model-invocation: true
metadata:
  delta-action: land
---

# Merge (vue-utils)

Applies only to the `vinpogo/vue-utils` repository (remote `origin` =
`git@github.com:vinpogo/vue-utils.git`). In any other repository, stop and say
this skill does not apply.

Invoking this skill **is** the merge request. Do not reply that you are waiting
for an explicit merge request and do not ask again whether to proceed. Stop only
for the genuine blockers described below.

## What "done" means here

The user merges PRs themselves. This workflow ends at an **open PR into `main`**
whose head is the change, with every check passed and Greptile's feedback
reported. Never run `gh pr merge`, never push to `main`, never enable
auto-merge. In the final report state plainly that the changes are **not on
`main` yet** and that the PR should be **rebase-merged** (not squashed): nimver
derives versions and changelogs from each individual commit
(`CONTRIBUTING.md`, "Versioning"), and the "Protect main" ruleset allows only
rebase or squash with linear history.

## Permission scope

Running this skill authorizes, for this change only: pushing the feature branch
(including `--force-with-lease` after a rebase) and creating or editing its PR.
It does **not** authorize pushing to `main`, pushing tags, `just bump`, npm
publishing, `gh release`, or touching any other branch. Those still need the
user's explicit confirmation, each one separately.

## 1. Preflight

1. `git remote get-url origin` must point at `vinpogo/vue-utils`.
2. `gh auth status` must succeed. If not, stop: not merged, gh not authenticated.
3. `git fetch origin --prune` (local `main`/`origin/main` are often stale).
4. Identify the change: `git status`, current branch, and
   `git log --oneline origin/main..HEAD`.
5. If on `main` (or detached), create a branch named `<type>/<topic>` matching
   the commits' conventional type (e.g. `fix/vueltip-flicker`,
   `chore/bump-deps`) and switch to it. Never commit onto `main`.
6. Check for an existing PR for the branch:
   `gh pr list --head <branch> --state all --json number,state,headRefOid`.
   - Open PR: update it.
   - Merged/closed PR: the earlier work already landed (or was dropped). Only
     the commits not yet in `origin/main` form the new change; open a new PR
     for them (on a fresh branch name if the old remote branch still exists).

## 2. Uncommitted work

- Commit changes that clearly belong to the requested change. Anything
  unrelated or of unclear ownership: stop and report — never commit, stash
  away, or discard it silently.
- Commit messages are a **single conventional-commit subject line**:
  `git commit -m "<type>(<scope>)?: <subject>"`. No body, no footers, no
  `Co-Authored-By` trailer.
- Allowed types and their bump effect are in `.nimver/config.ini` and
  `CONTRIBUTING.md`; the nimver `commit-msg` hook (installed by
  `postinstall` in `package.json`) rejects anything else. Do not bypass it with
  `--no-verify`; fix the message.
- Dependency bumps: one `chore: bump <name>` commit per dependency or group
  (versions live in the catalog in `pnpm-workspace.yaml`).

## 3. Rebase onto main

`git rebase origin/main` (non-interactive). Commits already upstream are dropped
automatically.

Conflict policy: **resolve automatically when the intended result is clear**,
e.g. both sides bumped catalog versions or `pnpm-lock.yaml` — take the union
of intended versions, then regenerate the lockfile with `just install`
(`justfile`: `install` → `pnpm install`) instead of hand-merging it. Preserve
all unrelated work. If intent is ambiguous, or resolution would change
behaviour beyond the change, run `git rebase --abort` and stop: report that
nothing was merged and describe the conflicting files and both sides.

## 4. Local verification

Run inside the flake dev shell. If `node`/`pnpm` do not come from the flake
(direnv not loaded), prefix each with `nix develop --command`. These mirror the
CI matrix in `.github/workflows/ci.yml` (`just ${{ matrix.task }}` for
`oxlint`, `oxfmt`, `build`, `test`), with recipes in `justfile`:

```bash
just install --frozen-lockfile   # justfile: install *args → pnpm install
just oxlint                      # justfile: pnpm oxlint
just oxfmt                       # justfile: pnpm oxfmt --check
just build                       # justfile: pnpm build && pnpm typecheck
just test --run                  # justfile: pnpm test {{args}} → vitest --run
```

If `--frozen-lockfile` fails because the change intentionally alters
dependencies, run `just install` and commit the lockfile with the related
`chore: bump` commit. Browser tests need Playwright's chromium; if it is
missing, install it with `pnpm exec playwright install chromium` (as CI does
in `ci.yml`). Any failure: fix it if it is clearly part of this change,
otherwise stop before pushing and report. Never skip, disable, or loosen a check.

## 5. Publish

1. `git push --force-with-lease -u origin <branch>` (feature branch only).
2. Create the PR if none is open:
   `gh pr create --base main --head <branch> --title "<conventional title>" --body "<description>"`.
   The title follows conventional commits; the body briefly describes the
   intended change (`CONTRIBUTING.md`: "Please provide a description of the
   intended change in the PR"). For an existing open PR, update the title/body
   with `gh pr edit` if the scope changed.
3. Record the pushed head: `git rev-parse HEAD`, and confirm
   `gh pr view <n> --json headRefOid` matches it.

## 6. Wait for checks

`gh pr checks <n> --watch --interval 30` until nothing is pending. Required to
pass, on the exact head SHA recorded above:

- `ci (oxlint)`, `ci (oxfmt)`, `ci (build)`, `ci (test)` (GitHub Actions,
  `.github/workflows/ci.yml`)
- `Greptile Review` (check run from the `greptile-apps` app)

To confirm the results belong to the current head, use
`gh api repos/vinpogo/vue-utils/commits/<sha>/check-runs --jq '.check_runs[] | {name, status, conclusion}'`.
Pending, failing, cancelled, missing, or stale checks are **not** success:
report the PR as not ready. A failing CI job: read its log
(`gh run view <run-id> --log-failed`), fix if clearly part of this change,
commit, re-run local verification, push, and wait again; otherwise stop and
report.

If the `Greptile Review` check never appears, check for a `greptile-apps[bot]`
comment saying it skipped the PR (e.g. "PR author is in the excluded authors
list") and report that instead of treating it as passed.

## 7. Collect Greptile feedback

Gather everything from `greptile-apps` / `greptile-apps[bot]` for the current
head:

```bash
gh api repos/vinpogo/vue-utils/commits/<sha>/check-runs --jq '.check_runs[] | select(.app.slug=="greptile-apps") | .output'
gh api repos/vinpogo/vue-utils/pulls/<n>/reviews --jq '.[] | select(.user.login=="greptile-apps[bot]")'
gh api repos/vinpogo/vue-utils/pulls/<n>/comments --jq '.[] | select(.user.login=="greptile-apps[bot]") | {path, line, body, commit_id}'
gh api repos/vinpogo/vue-utils/issues/<n>/comments --jq '.[] | select(.user.login=="greptile-apps[bot]") | .body'
```

Report each finding with file, line, and a short summary of the comment. Do not
act on the findings automatically — pass them back to the user.

## 8. Final report

- PR number and URL, branch, head SHA.
- Status of every check (all five) on that SHA.
- Greptile findings (or that there were none / it skipped).
- Explicitly: the changes are **not yet merged into `main`**; merge the PR with
  **rebase** when satisfied.
- If stopped early: say nothing was merged, at which step, and why.
