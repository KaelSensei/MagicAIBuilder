---
status: accepted
date: 2026-12-25
decision-makers: Project owner
---

# Run the full suites on GitHub, and only the touched tests on the shared machine

## Context and Problem Statement

Every check ran twice: once on the owner's server before the push, once on GitHub. The server has 4 cores and 7.6 GB of memory, runs several agents and other projects, and does one heavy job at a time, so each full run made every other job wait.

Measured on 2026-12-24 and 2026-12-25:

| Check                                             | On the server                      | On GitHub                                                      |
| ------------------------------------------------- | ---------------------------------- | -------------------------------------------------------------- |
| Full Playwright suite in Docker (about 360 tests) | 15 to 20 minutes, before each push | 11 to 22 minutes: every night on `dev`, and on each promotion  |
| Types, lint and the full unit suite (1,250 files) | 17 to 65 minutes, waiting included | 15 to 25 minutes on each pull request, with coverage and build |

`dev` often receives more than ten changes a day. Where should each suite run, and how often?

## Considered Options

- Keep both full suites before every push.
- Run the full Playwright suite once a week, on the server.
- Run the full suites on GitHub only, and the touched tests on the server.

## Decision Outcome

Chosen option: the full suites on GitHub, the touched tests on the server.

| When                 | Where          | What                                                                                      |
| -------------------- | -------------- | ----------------------------------------------------------------------------------------- |
| Before a push        | the server     | types, lint, architecture, the unit tests and Playwright specs of what the change touches |
| Each pull request    | GitHub         | "Lint, Typecheck, Test, Build": the full unit suite, coverage, build, bundle budget       |
| Every night on `dev` | GitHub         | the full Playwright suite                                                                 |
| Each promotion       | GitHub         | the full Playwright suite again; a promotion does not merge unless it passes              |
| Sunday evening       | GitHub, server | the full mutation run on the domain folders, then the quality report                      |

- `.husky/pre-push` starts nothing by default. `RUN_E2E=1 git push` runs the full suite first, for a change that touches most journeys.
- A red nightly run is read the same day.
- **When GitHub starts no job because of a payment error**, the same checks run on the server before the merge, the full Playwright suite included for a promotion. This replaces the rule of 2026-12-20, which merged at once.

Once a week was rejected for the Playwright suite: a failure found on Sunday would have to be searched among dozens of changes, some already released.

### Consequences

- Good, because a change reaches `dev` in 20 to 30 minutes instead of 45 or more (estimate, to be measured).
- Good, because the server is free for the work itself.
- Bad, because a broken journey that its own specs do not cover can sit on `dev` until the next nightly run. It cannot be released: the promotion runs the suite again.
- Bad, because the workflow depends on GitHub Actions. The repository is public, so its standard runners are free today; the fallback above covers a refusal.
- Bad, because GitHub starts scheduled runs late: the run planned at 03:17 UTC started between 10:18 and 10:35 UTC on 2026-12-22, 23 and 24.

## More Information

This changes how often [ADR 0005](0005-testing-strategy-fakes-contracts-and-characterization.md) §8 runs the mutation tests, from nightly to weekly. The rest of ADR 0005 stands.
