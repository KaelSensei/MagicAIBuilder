# Security principles and threat model

What is really protected in MagicAIBuilder, what an agent is free to touch, and what it never does.
The aim is the right amount of caution: none spent on what cannot be harmed, all of it on what can.

The rules for writing secure code are in [`.agents/rules/security.mdc`](../.agents/rules/security.mdc)
(always on). The controls the application already has are in
[`security/security.md`](security/security.md) and
[`security/production-checklist.md`](security/production-checklist.md). This page says where they
matter and why. How someone outside the project reports a vulnerability is in
[`.github/SECURITY.md`](../.github/SECURITY.md).

## Where things stand (2026-12-25)

- **Production is live.** `main` deploys to Vercel at <https://magic-ai-builder.vercel.app>, with its
  data in a hosted Neon Postgres ([infrastructure.md](engineering/infrastructure.md#production-deployment-vercel--neon)).
  Anyone can create an account there, so treat every row as a real person's data. By the owner's word
  of 2026-12-24, nobody uses the site yet.
- **Real secrets exist**: the production database credential and Vercel's environment variables. They
  never enter the repository, a chat or a log. The values in `docker-compose.e2e.yml` and
  `docker-compose.yml` (`magic_dev_only`, `playwright-test-secret`, `playwright`) are local fixtures,
  not secrets.
- **A write to the production database needs the owner's explicit yes each time**, a migration included.
- **`staging` is a git branch, not a deployment.** Nothing runs behind it.

The application's own threat model below applies now.

## What is protected

| Asset                                 | Why it matters                                                                                                                                  | How it is protected                                                                                                                                                                                                                                                                                          |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The branches `dev`, `staging`, `main` | The release chain. A lost or rewritten branch loses everyone's work; an unreviewed push reaches the next promotion.                             | Nothing is committed, pushed or merged without the owner's approval. Never force-push, delete or rewrite them. Never enable `delete_branch_on_merge` (it deleted `staging` once). Branch cleanup goes through `scripts/utils/git-prune.sh` only ([CLAUDE.md](../CLAUDE.md#branch-flow--dev--staging--main)). |
| The owner's GitHub account            | Agents push and open PRs as the owner, and only `main` has a protection rule ([D-87](product/owner-decisions.md#d-87-protect-dev-and-staging)). | No change to repository settings, secrets, rulesets or Actions without the owner asking. No automated PR review or approval in CI.                                                                                                                                                                           |
| The VPS (`vps-perso`)                 | It hosts the shared dev database, other agents' worktrees and the owner's tools, and is reachable over Tailscale only.                          | Do not change its firewall, SSH, Tailscale or users. Do not expose a port outside Tailscale.                                                                                                                                                                                                                 |
| Shared state other agents rely on     | Several agents work at once, from different worktrees, on the PC and the VPS.                                                                   | Never `pnpm db:reset` or drop the volume of the shared VPS dev database. Never use `git stash` (the stack is shared by every worktree). Never remove a worktree, branch or process you did not create.                                                                                                       |
| Future users' data and future secrets | Accounts, emails, password hashes, decks, collections, personal API keys (`/api/v1`), and billed AI keys.                                       | Written into the code from day one: the route-handler rules, secrets in server-only environment variables, no `NEXT_PUBLIC_` secret, nothing secret in logs ([security.mdc](../.agents/rules/security.mdc)).                                                                                                 |

## What is free to touch

An agent does these without asking, as long as it stays inside the work it was given:

- **Its own worktree**, on the PC or the VPS: edit, build, test, run the app, take screenshots,
  delete what it generated (`test-results/`, `playwright-report/`, `reports/`, `.next/`).
- **The shared VPS dev database** (`magicaibuilder-db-1`): read, write, create rows, apply
  migrations, seed (`~/bin/mab migrate`, `~/bin/mab seed`). Its data is development data, not user
  data. The one limit is the reset, above.
- **The E2E stack** (`docker-compose.e2e.yml`): its own Compose project and a throwaway volume
  removed by `down -v` after every run.
- **Local branches it created**, including a temporary worktree on the VPS, removed when done.
- **`staging` as code**: it is only a branch, so reading it or comparing with it is harmless. Moving
  it still follows the promotion rules.

## Ask first, never

| Ask the owner first                                                                   | Never                                                                                                                     |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| A commit, a push, a PR or a merge                                                     | Reset or drop the shared VPS dev database                                                                                 |
| Anything that costs money: a billed API key, a paid plan, a cloud resource            | Force-push, delete or rewrite `dev`, `staging` or `main`                                                                  |
| A change to GitHub settings, CI workflows, git hooks or a quality gate                | Skip a hook (`--no-verify`, `SKIP_E2E=1`) without the owner asking; Sonar's override only as quality-gate.md documents it |
| Publishing anything outside the repository (an issue, a comment, an external service) | Put a secret, a token or a real person's data in the repository, a log, a test fixture or a prompt                        |
| A Claude cloud session, a scheduled routine, an automated review                      | Run `docker compose` with the default file from a worktree (it starts a second dev database)                              |

## The application's threat model

**What an attacker wants:** another player's private decks and collections, account takeover,
a personal API key, free use of the paid AI routes, the server fetching a URL for them (SSRF), and
script running in another player's browser (XSS).

**Trust boundaries:** the browser and every request body, URL and header are untrusted; so are the
answers of Scryfall, Commander Spellbook, Moxfield, Archidekt and any imported file. The server and
the database are trusted. Only server code holds secrets.

**Controls in place**, with their evidence: authentication and ownership checks on every
mutating route, Zod input parsing, rate limits shared by every server instance on sign-in, AI, imports and community writes, Argon2id
password hashes with the same work for an unknown address, CSV formula escaping, an allowlisted image proxy that
follows no redirect, security headers and a Content Security Policy
([security.md](security/security.md), [production-checklist.md](security/production-checklist.md)).

**Known gaps before a public launch**
([production-checklist.md, follow-ups](security/production-checklist.md#follow-ups-not-in-this-change)):
no email is verified; `script-src`
keeps `'unsafe-inline'`; the database backup window is not chosen. Account recovery and second
factors are [D-49](product/owner-decisions.md).

## When this page changes

Revise it, with the owner, at the first of these: a deployment that real people can reach; the
first real secret (a billed key, a production database, a live OAuth client); `staging` getting a
deployment; a second person with write access. Until then, prefer acting over asking for anything
listed under _What is free to touch_.

## Open

- [D-04](product/owner-decisions.md#d-04-hosting-plans-region-and-budget): hosting plans, region,
  budget and backups.
- [D-87](product/owner-decisions.md#d-87-protect-dev-and-staging): a protection rule on `dev` and
  `staging`.
- [D-49](product/owner-decisions.md): account recovery and second factors.
