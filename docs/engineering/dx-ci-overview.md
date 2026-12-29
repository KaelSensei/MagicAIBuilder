# MagicAIBuilder — DX / CI-CD Overview

> Quality stack, deployment, and observability setup for the project.

---

## Tech Stack

| Layer           | Tech                    | Notes                 |
| --------------- | ----------------------- | --------------------- |
| Framework       | Next.js 15 (App Router) |                       |
| Language        | TypeScript 5 strict     | Zero `any`, zero `as` |
| Styling         | Tailwind CSS 4          |                       |
| State           | Zustand 5               |                       |
| ORM             | Prisma 6                | PostgreSQL            |
| Tests           | Vitest 3 + Playwright   |                       |
| Package manager | pnpm 10                 |                       |

---

## Deployment

| Component | Service                       | Plan              |
| --------- | ----------------------------- | ----------------- |
| App       | Vercel                        | Hobby (free)      |
| Database  | Neon (Vercel Marketplace)     | Not recorded here |
| URL       | `magic-ai-builder.vercel.app` | No custom domain  |

**DB connection:**

- Local: Docker PostgreSQL (`localhost:5432`)
- Production: Neon's pooled connection for the app, its direct connection for migrations ([infrastructure.md](infrastructure.md#3-run-migrations-on-neon))
- Auto-deploy on every push to `main`; `dev` and `staging` deployments are validation environments.
- Feature, fix and chore branches get no Vercel preview deployment. `vercel.json` turns them off by branch prefix (`git.deploymentEnabled`, glob patterns: <https://vercel.com/docs/project-configuration/git-configuration>, read 2026-11-25). Every preview stores its own serverless functions, and the Hobby plan's 10 GB of function storage filled up on 2026-11-25, after about thirty PRs in one day; over that limit, Vercel deletes older deployments immediately (<https://vercel.com/changelog/hobby-projects-now-retain-fewer-deployments-to-free-up-storage>). A branch prefix missing from the list still deploys, so add new prefixes there. Merging does not depend on Vercel: the PR gate is GitHub Actions (`ci.yml`, `lighthouse.yml`), which builds the app itself.

---

## Branch workflow

| Branch    | Role                                        | Entry condition                         | Exit condition                                  |
| --------- | ------------------------------------------- | --------------------------------------- | ----------------------------------------------- |
| `dev`     | Daily integration of features and fixes     | Feature/fix PR reviewed and checks pass | Candidate is selected for alpha validation      |
| `staging` | QA alpha candidate and colleague validation | Promotion PR from `dev`                 | QA and colleague validation complete            |
| `main`    | Validated release code                      | Promotion PR from `staging`             | Release is deployed through the production path |

Feature and fix PRs target `dev`. Promotion PRs are the only way to move code from `dev` to `staging`, then from `staging` to `main`. Do not skip a branch or merge feature work directly into `staging` or `main`.

The `staging` checkpoint includes QA sign-off for the critical desktop and responsive mobile-web journeys, plus colleague validation. The project does not currently have a native mobile or TestFlight build, so TestFlight validation becomes active only after that build exists.

## CI / GitHub Actions

Three workflows run on every push to `main` and every PR targeting `dev`, `staging` or `main`. A fourth, `e2e.yml`, runs the Playwright suite on PRs targeting `staging` or `main`, nightly on `dev` and on demand. It is the only place the full suite runs by default (see [quality-gate.md](quality-gate.md#e2e-gate) and [ADR 0011](../adr/0011-run-the-full-suites-on-github-not-on-the-shared-machine.md)). A fifth, `mutation.yml`, runs StrykerJS on the domain folders every Sunday and on the PRs that change them; it is advisory. A sixth, `rules-freshness.yml`, checks no code: it watches for a new edition of the Comprehensive Rules. Two more look at security: `codeql.yml` analyses the code, and `scorecard.yml` scores the repository's practices; neither blocks a merge.

### `ci.yml` — Main pipeline (required on `main`)

Four kinds of job share the work, and a last one gives the verdict. Each job that works starts with `pnpm install --frozen-lockfile`.

```
checks     Audit, ESLint, Architecture, tsc
           → pnpm audit --prod --audit-level=high       (blocks)
           → pnpm audit --prod --audit-level=moderate   (report only)
           → pnpm lint                                  (eslint flat config; any warning fails)
           → pnpm arch                                  (dependency-cruiser; a cycle or a new boundary violation fails)
           → npx tsc --noEmit
test       Unit tests (1) to (4), side by side
           → vitest run --config vitest.shard.config.ts --shard=<n>/4
           → upload .vitest-reports/ (results and coverage of the shard)
coverage   Merged coverage, after the four shards
           → pnpm test:coverage --merge-reports         (runs no test; fails under a layer floor in src/modules/)
build      Production build
           → pnpm build
           → node scripts/check-bundle-budget.mjs       (gzip first-load JS per key route against perf-budgets.json)
sonar      SonarCloud, after the merged coverage; advisory (continue-on-error), the verdict does not wait for it
           → SonarCloud scan                            (reads coverage/lcov.info from the job above; runs no test)
ci         Lint, Typecheck, Test, Build, after checks, test, coverage and build
           → fails unless each of these four ended as "success"
```

- **The required check is the last job.** It has `if: always()`, because GitHub skips a job whose `needs` failed, and [a skipped required check counts as passing](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks). A failed, cancelled or skipped job therefore fails it. When you add a job to `ci.yml`, add it to that job's `needs`, unless it is advisory; `scripts/ci-required-check.test.ts` fails otherwise. Do not rename it: branch protection and the merge scripts wait for its exact name.
- **When it is red**, open the job it names in its log. A failing test is printed by its shard.
- **Shards.** Vitest splits the test files, not the tests, by a hash of their path. The number of shards is the length of the `shard` list in `ci.yml`. No shard checks a coverage floor; the merge checks them on the whole suite.
- **Coverage figures.** The suite's totals (`Test Files`, `Tests`) and the `All files` line are in the log of "Merged coverage", step "Merge the reports and check the coverage floors".

To reproduce the split on a few folders, with no `.vitest-reports/` left from an earlier run (the merge reads every file in it):

```bash
npx vitest run --config vitest.shard.config.ts --shard=1/2 src/modules/combos
npx vitest run --config vitest.shard.config.ts --shard=2/2 src/modules/combos
pnpm test:coverage --merge-reports --coverage.include='src/modules/combos/**'
```

#### The SonarCloud job (advisory)

A failed scan never blocks a merge, and the required check does not wait for it. The job reads the coverage that "Merged coverage" uploaded, so a red test or a missed coverage floor means no scan. Until 2026-12-26 it was a workflow of its own, `sonar.yml`, which ran the whole suite a second time.

It fails loudly when `SONAR_TOKEN` is missing, and only warns on fork and Dependabot PRs, which GitHub runs without repository secrets.

### `lighthouse.yml` — Performance, accessibility and SEO audit

```
PostgreSQL 16 (a service container, thrown away with the job)
pnpm install --frozen-lockfile
→ prisma migrate deploy
→ scripts/seed-performance-fixture.ts    (the decks the audit opens)
→ pnpm build
→ bash scripts/lighthouse-ci.sh
    pnpm lighthouse    (lhci autorun; URLs and thresholds in lighthouserc.yml)
    on a failure: a warning, .lighthouseci/ moved to .lighthouseci-first-attempt/,
                  and pnpm lighthouse once more
→ bash scripts/lighthouse-summary.sh    (every run's scores, in the log and on the summary page)
→ upload .lighthouseci/ and .lighthouseci-first-attempt/ as an artifact
→ vitest run .prisma.test.ts            (query budgets and database contracts)
```

Each URL runs three times and is judged by its median run (`aggregationMethod: median-run`). The URL fails when that run scores below a category threshold, paints its largest content after 2,500 ms, or shifts its layout by more than 0.1 (I-71 spec 2.4). A failed Lighthouse run is re-run once, and only a second failure fails the workflow (I-71 spec 2.5). `src/test/lighthouse-budgets.test.ts` runs `lighthouserc.yml` through LHCI's own assertion code, and `scripts/lighthouse-ci.test.ts` covers the re-run. It is not a required check.

Two of the five URLs read the database: `/deck/audit-deck-1`, a 100-card public deck, and `/commanders/atraxa-praetors-voice/decks`, ten decks led by one commander. `src/test/performance-fixture.ts` makes their rows: invented players, real card names, fixed ids and dates. Their card images are the app's own card back, so the audit does not time Scryfall's image host. On these two pages the LCP and CLS limits fail the job, and the category scores only warn until a first run has given a baseline (I-71 slice 8).

**Query budgets and database contracts.** The same job runs every `*.prisma.test.ts` file on its database, whatever the audit's verdict. No other job runs them: without `CONTRACT_TEST_DATABASE_URL` they are skipped. `src/test/query-budgets.prisma.test.ts` counts the SQL statements of the main reads on a small and on a full fixture, and fails when the count grows with the data or passes the read's budget (I-71 spec 2.3). To run them here, start a throwaway PostgreSQL, apply the migrations and name it:

```sh
CONTRACT_TEST_DATABASE_URL=postgresql://… pnpm exec vitest run .prisma.test.ts --no-file-parallelism
```

### `e2e.yml` — Playwright suite in Docker

Runs on PRs targeting `staging` or `main`, nightly on `dev` (03:17 UTC) and on demand; not on PRs targeting `dev`. GitHub does not require it, but a promotion waits for it and does not merge when it fails.

```
"Browser tests", three shards side by side (PLAYWRIGHT_SPEC="--shard=<n>/3"):
  docker compose -f docker-compose.e2e.yml up --build --exit-code-from e2e
    (Postgres → prisma migrate deploy → next build → Playwright against next start)
  → upload playwright-report/ and test-results/ as playwright-report-<n>
  → docker compose down -v
→ "Playwright in Docker": passes only when every shard succeeded
```

On demand, the `spec` input runs chosen files only: `gh workflow run e2e.yml --ref <branch> -f spec="e2e/<file>.spec.ts"`.

### `mutation.yml` — Mutation testing (advisory)

Runs every Sunday on `dev` (17:41 UTC), on PRs that change `src/modules/*/domain/**`, `stryker.config.mjs`, `vitest.mutation.config.ts` or the workflow itself, and on demand. One job per context with a `domain/` folder. Stryker's `thresholds.break` is `null`, so no score fails a job, and none is a required check. On the weekly run, a context that gives no score turns its job red. Details and the baseline: [quality-gate.md](quality-gate.md#mutation-testing-advisory).

```
pnpm install --frozen-lockfile
→ restore reports/mutation/stryker-incremental.json from the Actions cache
→ pnpm mutation --mutate "<the context's domain files>"  (stryker.config.mjs; writes reports/mutation/)
→ node scripts/mutation-summary.mjs          (the score, appended to the step summary)
→ upload reports/mutation/ as an artifact; save the incremental file to the cache
```

### `rules-freshness.yml` — Is there a new edition of the Comprehensive Rules?

Runs on Mondays (06:23 UTC) against `dev`, and on demand; never on a PR. It compares the TXT that [Wizards' rules page](https://magic.wizards.com/en/rules) links with the edition the app serves. While they differ, one issue is open with the link and the rules cited in `src/` that moved or changed; the edition itself lands in a reviewed PR, by the [drop-in checklist](../../src/modules/rules-reference/README.md#the-comprehensive-rules-file). A red run means the check itself failed, most often because Wizards' page or file could not be read.

```
node scripts/rules-freshness.mjs                 (locally: prints what the issue would say)
node scripts/rules-freshness.mjs --open-issue    (the workflow: gh issue create, or edit the open one)
```

No workflow checks the Secret Lair and The List set codes of the printing rules yet (I-57 requirement 1.5). `pnpm printing:set-codes` checks them by hand: one request to Scryfall, and exit 1 with a line per code to review.

### `codeql.yml` — Security analysis (report only)

Runs CodeQL's default queries on the TypeScript code and on the workflows: on every PR targeting `dev`, `staging` or `main`, on every push to `dev` and `main`, and on Mondays (04:11 UTC). A PR shows the alerts it adds; all of them are in the repository's _Security_ tab. It is not a required check.

### `scorecard.yml` — OpenSSF Scorecard (report only)

Runs on `main` only, which is all Scorecard reads: after each release, when the branch's protection changes, and on Mondays (05:37 UTC). It publishes the score that the badge in `README.md` shows; the [public report](https://scorecard.dev/viewer/?uri=github.com/KaelSensei/MagicAIBuilder) says what each check found.

To see the score of a change before it is released, run it on a checkout, without a token. The checks that read GitHub's API (reviews, branch protection, activity) are left out:

```
docker run --rm -v "$PWD":/src:ro ghcr.io/ossf/scorecard:v5.7.0 --local=/src --show-details
```

### Workflow security

`scripts/workflow-security.test.ts` holds three rules for every workflow, a new one included:

- **An action is pinned by commit**, with its version in a comment: `uses: actions/checkout@<commit> # v7.0.1`. A tag can be moved to other code, a commit cannot. Dependabot updates both.
- **The workflow's token only reads.** A job that must write asks for that one permission itself, as `rules-freshness.yml` does to open its issue.
- **`scorecard.yml` keeps [Scorecard's publishing rules](https://github.com/ossf/scorecard-action#workflow-restrictions).** Breaking one would only show after a release, as a badge that no longer moves.

---

## Branch Protection

Read with `gh api` on 2026-11-10: only `main` is protected. It requires the check `Lint, Typecheck, Test, Build` and a branch that is up to date with `main`. `dev` and `staging` have no protection rule; their PRs run the same checks, and the CI check must be green before a merge.

SonarCloud also runs on PRs, as an advisory report. Record its result in the PR; it does not block a merge while the integration is repaired (see `CLAUDE.md`).

---

## Local DX

### Pre-commit (Husky + lint-staged)

On every `git commit`, `.husky/pre-commit` runs `pnpm exec lint-staged --no-stash`, which automatically runs:

- `eslint --fix` on staged `.ts` / `.tsx` files (rules in `eslint.config.mjs`)
- `prettier --write` on `.json`, `.md`, `.yml`, `.yaml`

**Why `--no-stash`.** By default lint-staged backs up the working tree with `git stash create` + `git stash store` before its tasks and drops the entry afterwards ("Backed up original state in git stash" on every commit). The git stash stack is shared by the main checkout and every worktree, and several agents commit concurrently from different worktrees, so one hook could drop another worktree's stash entry. With `--no-stash` the hook never touches the stash. Two consequences, from the lint-staged 16.4.0 README ("Command line flags"):

- `--no-stash` implies `--no-revert`: when a task fails, lint-staged leaves the task's modifications in the index and aborts the commit, instead of reverting them. Fix the reported error and commit again.
- Partially staged files are still protected. lint-staged hides their unstaged hunks in a patch file (`.git/lint-staged_unstaged.patch`) and applies it back after the tasks (`lib/gitWorkflow.js`); that mechanism does not use the stash, so `--no-hide-partially-staged` is **not** needed and must not be added, since it would commit the unstaged hunks too.

Every commit now prints lint-staged's own warning, `Skipping backup because --no-stash was used. This might result in data loss.`; it is expected. `scripts/pre-commit-hook.test.ts` pins the flag.

### Pre-push (Husky)

A push starts no test run. `RUN_E2E=1 git push` first runs `scripts/e2e-pre-push.sh`, the full Playwright suite in Docker (`docker-compose.e2e.yml`), and a failing test then blocks the push. `scripts/pre-push-hook.test.ts` pins both. CI runs the same stack in `e2e.yml`; see [quality-gate.md](quality-gate.md#e2e-gate).

### Useful scripts

```bash
pnpm dev              # local dev server
pnpm dev:local        # local dev server on 127.0.0.1:3000
pnpm lint             # full lint
pnpm arch             # architecture gate (dependency-cruiser)
pnpm arch:graph       # regenerate docs/engineering/dependency-graph.generated.md
pnpm test             # unit tests
pnpm test:coverage    # tests + coverage report
pnpm build            # production build
pnpm git:prune        # owner only: show a plan, ask, then delete merged branches (local + remote) and clean worktrees
```

### Environment variables

| Variable                 | Where                 | Purpose                   |
| ------------------------ | --------------------- | ------------------------- |
| `DATABASE_URL`           | `.env.local` + Vercel | PostgreSQL connection     |
| `ANTHROPIC_API_KEY`      | `.env.local` + Vercel | AI suggestions (optional) |
| `NEXT_PUBLIC_SENTRY_DSN` | `.env.local` + Vercel | Sentry error tracking     |
| `SENTRY_AUTH_TOKEN`      | Vercel only           | Source maps upload        |
| `SONAR_TOKEN`            | GitHub Secrets        | SonarCloud analysis       |

---

## Code Quality

### SonarCloud

- Analysis on every PR, **advisory** (`continue-on-error: true` on the job `sonar` of `ci.yml`)
- Coverage uploaded from CI (lcov format); SonarCloud's coverage scope excludes `src/app/**`, `src/components/**` and `src/modules/*/ui/**` ([ADR 0010](../adr/0010-coverage-scope-by-layer.md))
- Targets: see [quality-gate.md](quality-gate.md#sonarcloud-targets-advisory)

### Test coverage (Vitest)

Vitest measures coverage over all of `src`. `pnpm test:coverage` fails when `src/modules/*/domain/**` falls under 90% of lines or branches, or `src/modules/*/application/**` under 80% ([ADR 0010](../adr/0010-coverage-scope-by-layer.md)). No file matches a floor until the first context moves. The current figures and their sources are in [quality-gate.md](quality-gate.md#coverage).

### Dependabot

Automated updates every Monday — **minor and patch only**.
Major versions are upgraded manually to avoid breaking changes
(TypeScript, Prisma, ESLint, Next.js all have non-trivial migration guides).

---

## Observability

| Tool          | Purpose                                 | Plan     |
| ------------- | --------------------------------------- | -------- |
| Sentry        | Error tracking — client + server + edge | Free     |
| `/api/health` | DB connectivity check + latency         | Internal |
| UptimeRobot   | Monitors `/api/health` every 5 minutes  | Free     |

### Health check

`GET /api/health` returns:

```json
{ "status": "ok", "db": "ok", "latencyMs": 12 }
```

or `503` if the database is unreachable.

### Sentry

- `sentry.client.config.ts` — browser errors, 10% trace sampling
- `sentry.server.config.ts` — API route errors
- `sentry.edge.config.ts` — edge runtime errors
- Source maps uploaded automatically on every Vercel deploy

---

## Remaining work

- [ ] Increase `lib/deck/store.ts` coverage (82% → 90%)
- [ ] Missing tests: `forceSave`, `promoteToCommander`, `swapCardPrinting`
- [x] Run the Playwright suite in CI (`e2e.yml`, on PRs targeting `staging` or `main` and nightly on `dev`)
- [ ] Posthog or Plausible for user analytics
- [ ] Document UptimeRobot setup in technical.md
