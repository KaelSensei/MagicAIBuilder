---
name: verify
description:
  Prove that a change to MagicAIBuilder works before saying it does. The checks from the fastest
  to the most real (a focused Vitest run, the full gate, the Docker Playwright suite, the running
  app looked at in a browser), with this repository's exact commands, where each one runs (the
  Windows PC or the VPS), what none of them covers, and the closing report whose "Not verified"
  line is mandatory. Use before claiming a fix, a feature or a refactor works, before opening a
  PR, when asked to "verify", "prove it", "check it in the app", "screenshot it", or to measure a
  performance target before and after.
---

# Verify

A change is verified when a check that could have failed ran and passed, and you can show the
output. Reading the code, a green type check or "it should work" are not verification.

This skill says **how** to verify in this repository. **What** to verify (the levels: smoke,
sanity, happy path, negative, regression, e2e) and the TDD evidence come from the `tdd` skill and
[`docs/engineering/tdd-with-ai.md`](../../../docs/engineering/tdd-with-ai.md). What blocks a merge
is in [`quality-gate.md`](../../../docs/engineering/quality-gate.md); if this file and that page
disagree, the page wins and this file gets fixed.

## Which check proves what

From the fastest to the most real. Put each claim at the lowest level that can prove it, then
climb only as far as the change reaches.

| #   | Check                    | Command                                                                                                                                 | Proves                                                                                                       | Does not prove                                                   | Where   | Cost      |
| --- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- | ------- | --------- |
| 1   | Focused test             | `TZ=UTC npx vitest run <file> -t "<test name>"`                                                                                         | the one behaviour you changed, Red before and Green after                                                    | that nothing else broke                                          | PC, VPS | seconds   |
| 2   | Types                    | `npx tsc --noEmit`                                                                                                                      | the code compiles against every caller                                                                       | any behaviour                                                    | PC, VPS | ~1 min    |
| 3   | Lint                     | `pnpm lint`                                                                                                                             | zero warnings in `src` and `e2e`                                                                             | any behaviour                                                    | PC, VPS | ~1 min    |
| 4   | Architecture             | `pnpm arch`                                                                                                                             | no cycle, no layer breach, no browser import of server code                                                  | any behaviour                                                    | PC, VPS | ~1 min    |
| 5   | Unit + integration suite | `TZ=UTC pnpm test` (CI runs `pnpm test:coverage`)                                                                                       | every Vitest test, including the route-handler and Prisma-fake integration tests                             | a real browser, a real database, the real Next.js server         | VPS, CI | ~18 min   |
| 6   | Mutation (domain only)   | `pnpm mutation`                                                                                                                         | the tests of `src/modules/*/domain/**` fail when that code is wrong                                          | code outside a `domain/` folder; it is advisory and never blocks | VPS     | minutes   |
| 7   | Build + bundle budget    | `pnpm build`, then `node scripts/check-bundle-budget.mjs`                                                                               | the production build compiles; key routes stay within `perf-budgets.json`                                    | runtime behaviour                                                | VPS     | minutes   |
| 8   | One E2E spec in Docker   | `PLAYWRIGHT_SPEC=e2e/<file>.spec.ts docker compose -f docker-compose.e2e.yml up --build --abort-on-container-exit --exit-code-from e2e` | that journey in Chromium, desktop and phone (Pixel 7, iPhone 13 at 360 px), against Postgres and a built app | the other journeys; live Scryfall; production auth               | VPS     | ~3 min    |
| 9   | Full E2E gate            | `bash scripts/e2e-pre-push.sh` (what `git push` runs)                                                                                   | every journey, signed out and signed in, desktop and phone                                                   | `@external` and `@perf` tests (excluded by default); production  | VPS     | ~6–10 min |
| 10  | The app, looked at       | see _Look at the running app_                                                                                                           | what a player actually sees, at the widths that matter                                                       | anything you did not look at                                     | VPS     | minutes   |
| 11  | Lighthouse               | `pnpm build && pnpm lighthouse`                                                                                                         | performance, accessibility and SEO scores of `/`, `/fr` and `/auth/signin`                                   | signed-in pages, real-user data                                  | VPS     | minutes   |

After rows 8 and 9, always clean up: `docker compose -f docker-compose.e2e.yml down -v`. The
pre-push script does it for you; a hand-run row 8 does not. The container writes
`playwright-report/` and `test-results/` as root through its bind mount, so removing a temporary
worktree afterwards needs `sudo rm -rf -- <that worktree>`; never point it anywhere else.

Rows 6, 7 and 11 were not tried on the PC (2026-12-23); with Node 22.11 the build likely fails
there like `next dev` does. Run them on the VPS.

### Where each check runs

- **Windows PC**: rows 1 to 4 and focused runs of row 1 are reliable (about 70 s each for
  `tsc`, `lint` and `arch`, measured 2026-12-23). The full suite (row 5) is **not** a verdict
  here: on 2026-12-23 it took 20 minutes and failed 39 tests that pass on Linux (Windows paths
  in the source-scanning tests, the bash-script tests, jsdom's `MessageEvent` under Node 22.11,
  timeouts under load). Run row 5 on the VPS or leave it to CI, and say so. There is no Docker
  and no `.env.local`, so no E2E and no signed-in screen, and `git push` fails there: the
  pre-push hook runs the Docker E2E suite. Commit on the PC, then push from a VPS worktree of
  the branch, where the hook runs for real. Use `TZ=UTC`: two tests assert a UTC
  time and fail in Paris time.
- **Node version on the PC**: `next dev` needs Node 22.12 or later (`require()` of an ES module,
  used by Tailwind's `magic-string`). Under 22.11 every page answers 500 with `ERR_REQUIRE_ESM`
  in `next/font`; check `node -v` before blaming the change. CI and the VPS run a later 22.
- **VPS** (`vps-perso`, reached with the Windows OpenSSH binary,
  `/c/Windows/System32/OpenSSH/ssh.exe vps-perso`): every row. It has Docker, the shared dev
  Postgres (`magicaibuilder-db-1`) and the helper `~/bin/mab` (not in the repository; read it
  with `sed -n 1,45p ~/bin/mab`). Verify from a worktree of the branch under test:
  `git -C ~/MagicAIBuilder worktree add --detach ~/<name> origin/<branch>`, then link
  `~/MagicAIBuilder/.env` and `.env.local` into it and run `pnpm install --prefer-offline`, which also installs the git hooks: without it a push from that worktree runs no E2E gate at all.
  `~/MagicAIBuilder` itself is the checkout `mab` starts the database from, not your branch.
  Never run `docker compose` with the default file from a worktree: it would start a second dev
  database.
- **CI** runs rows 2 to 5 and 7 on every PR, row 9 on PRs into `staging` and `main` and nightly on
  `dev`. A PR into `dev` does **not** run the E2E suite in CI: if you did not run it, nobody did
  before the merge.

### Which rows a change needs

| Change                                  | Minimum                                                                 |
| --------------------------------------- | ----------------------------------------------------------------------- |
| Docs only                               | Prettier on the files (the pre-commit hook does it); no test run needed |
| Pure domain or application code         | 1 → 5, plus 6 when a `domain/` folder changed                           |
| Route handler, Prisma query, migration  | 1 → 5, plus 8 on the spec that crosses it                               |
| UI component or page                    | 1 → 5, plus 8 on its spec, plus 10 at desktop and 360 px                |
| A flow a player walks through           | 1 → 5, 9, and 10 on the happy path                                      |
| A performance target                    | measure before, change, measure after with the same command (see below) |
| Dependencies, Next.js config, the build | 1 → 5, 7, 9                                                             |

## Look at the running app

Tests prove what they assert. Looking at the app catches what nobody thought to assert: a
layout that overflows at 360 px, a missing translation, a dialog that cannot be closed.

1. **Start it.**
   - VPS, with the dev database (the usual place): from the worktree,
     `PORT=3005 ~/bin/mab dev` (pick a port no other worktree uses: `ss -tlnp | grep ':30'`
     lists them). Curl and Playwright reach it at `http://localhost:3005` on the VPS; from the
     PC, over Tailscale, at `http://100.108.38.24:3005`. The first request to a page compiles it
     (about 20 s).
   - PC, no database: `pnpm dev:local`, then `http://localhost:3000` (English, unprefixed) or
     `http://localhost:3000/fr`. Needs Node 22.12 or later (above). Signed-in pages render their
     signed-out branch.
2. **Check it answers.** `curl -s http://localhost:3005/api/health` returns
   `{"status":"ok","db":"ok",…}` with HTTP 200; `503` means the database is unreachable (always
   the case on the PC, which has no `DATABASE_URL`).
3. **Look at it, at both widths.** Screenshots go to `test-results/` (git-ignored), never into
   the repository:

   ```bash
   pnpm exec playwright screenshot --full-page --viewport-size "1280,800" \
     http://localhost:3005/fr test-results/verify/landing-desktop.png
   pnpm exec playwright screenshot --full-page --device "Pixel 7" --viewport-size "360,780" \
     http://localhost:3005/fr test-results/verify/landing-phone.png
   ```

   If Playwright answers "Executable doesn't exist" after a dependency bump, install the
   browser it now expects into the user cache: `pnpm exec playwright install chromium`.
   Screenshots taken on the VPS are copied to the PC with
   `ssh.exe vps-perso "cat <worktree>/test-results/verify/<name>.png" > <local path>`. Then open
   the PNG with the Read tool and describe what you see; do not claim a screenshot shows
   something you did not look at.

4. **Signed-in screens and interactions** are looked at through Playwright, because the session
   comes from `e2e/auth.setup.ts`. Run the spec that reaches the screen with a trace, then open
   the trace, which holds a screenshot of every step:

   ```bash
   PLAYWRIGHT_SPEC=e2e/<file>.authed.spec.ts docker compose -f docker-compose.e2e.yml up \
     --build --abort-on-container-exit --exit-code-from e2e
   pnpm exec playwright show-trace test-results/<test folder>/trace.zip
   ```

   A failing test keeps its trace (`trace: "retain-on-failure"`). For a passing one, add a
   `page.screenshot({ path: "test-results/verify/<name>.png" })` to a local, uncommitted copy of
   the spec, or attach the trace of a deliberate run.

5. **Stop it.** Stop the dev server you started (`kill` the pid that `ss -tlnp` shows on your
   port). Leave the shared dev database running.

A UI change in a PR carries a desktop and a phone screenshot (or a short recording) when it
helps the reviewer; the PR template asks for it.

## Measure a performance target

When the goal is a number ("this screen loads in under 500 ms"), the number is the finish line.

1. Write the target and the command that measures it before changing anything: a Playwright
   timing, `pnpm lighthouse` (LCP, CLS), `node scripts/check-bundle-budget.mjs` (first-load
   JavaScript), or `curl -s -o /dev/null -w "%{time_total}\n" <url>` for an endpoint.
2. Measure the baseline on the same machine and build kind you will measure after (a `next dev`
   timing is not a production timing). Run it at least three times and keep the median.
3. Change one thing, measure again with the same command, keep or revert. Iterate until the
   target is met or you can show why it cannot be.
4. Report before, after, the command, the machine and the number of runs.

## What this verification does not cover

- **Production.** Nothing here runs against Vercel or the Neon database, and nothing should.
  Production auth (Google OAuth) and a production build of the signed-in pages are never tested
  locally: the E2E stack uses a development build and the `PLAYWRIGHT_TEST` session bypass.
- **Live providers.** The E2E stack answers Scryfall from recorded fixtures and cannot reach it;
  `@external` tests (Moxfield, live Scryfall data) are excluded by default. Run them on purpose
  with `PLAYWRIGHT_GREP_INVERT=""` and say so.
- **Real latency.** `@perf` tests are excluded from the blocking run; a shared VPS is noisy.
- **AI output quality.** Without an API key the AI Deck Builder falls back to a placeholder list.
- **Real phones.** The phone projects emulate Pixel 7 and iPhone 13 viewports in Chromium and
  WebKit; there is no native build and no real-device check.
- **Card-rule correctness** beyond what a test asserts. A Comprehensive Rules claim needs its CR
  number and the `mtg-rules` skill, not a green suite.

## Never, to get green

- Never delete, skip, `.only`, weaken or loosen a test or an assertion. A wrong test is its own
  change, in its own commit, with the reason.
- Never add Playwright retries or raise a timeout to hide a flake (quality-gate.md says why).
- Never skip a hook: no `--no-verify`, no `SKIP_E2E=1` unless the owner asks, and then say so
  in the PR. The one documented exception: SonarCloud is advisory, so when the local hook on
  `gh pr create` refuses because of open Sonar issues, `SONAR_GATE_OVERRIDE=1` is the procedure
  ([quality-gate.md](../../../docs/engineering/quality-gate.md#what-is-reported-but-does-not-block));
  give the reason in the PR body.
- Never add an `eslint-disable`, a `@ts-expect-error`, an `as` or a `!` to silence a check.
- Never edit `eslint-suppressions.json` or `.dependency-cruiser-known-violations.json` to absorb
  a new violation.
- Never claim a check ran when it did not, and never paste output from an earlier run.
- Never point a check at production, and never delete data you did not create. The E2E stack's
  `down -v` removes only its own throwaway volume (`pgdata_e2e`); never run `down -v` on the dev
  stack, and never `pnpm db:reset` the shared dev database on the VPS.

## Report

End with this report: in the chat, and in the PR's _Verification_ section. When the work is a
fix or a feature, it fills the Verified, Evidence and Not verified lines of the `craft` QA
report; it does not replace it.

```text
Expected:      <the behaviour or target, in domain language, before the change>
Ran:           <each command, where (PC / VPS / CI), and its result: counts, exit code, duration>
Evidence:      <output pasted or summarised with its numbers, screenshot or trace paths>
Not verified:  <what did not run and why, and who will cover it: CI, the pre-push gate, the owner>
```

**The "Not verified" line is mandatory.** "Nothing" is almost never true: at least production
is not verified. Name the rows of the table above that you skipped.
