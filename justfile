default:
    @just --list

install *args:
    pnpm install {{args}}

build:
    pnpm build
    pnpm typecheck

dev:
    pnpm dev

bump *args:
    pnpm bump {{args}}

test *args:
    pnpm test {{args}}

oxlint *args:
    pnpm oxlint {{args}}

oxfmt:
    pnpm oxfmt --check

oxfmt-fix:
    pnpm oxfmt
