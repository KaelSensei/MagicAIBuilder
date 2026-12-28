# Production security checklist — 20 points

Status audited against the code on **2026-08-20**. Items marked _fixed 2026-08-20_ were
closed by `fix/security-hardening` the same day; everything else is either already in
place or tracked in **Follow-ups** below. Companion to the fuller
[`audit-2026-07-20.md`](./audit-2026-07-20.md), whose open findings
(CSP, HSTS, COOP/CORP) are closed by the same change.

## Authentication & secrets

| #   | Item                    | Status | Evidence                                                                                                                                                                                                                                                                                           |
| --- | ----------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | API keys only in `.env` | ✅     | No literal keys in `src/`; every provider key is read from `process.env`                                                                                                                                                                                                                           |
| 2   | `.env` gitignored       | ✅     | `.gitignore` `.env*`; only `.env.example` / `.env.sonar.example` are tracked                                                                                                                                                                                                                       |
| 3   | Rate limiting on login  | ✅     | 50 wrong passwords / 15 min per IP, a growing wait per email after 5 in a row (`src/lib/auth/password-attempt.ts`), signup 5 / 15 min per IP. Counted in PostgreSQL for all instances, once the migration `20261226220000_add_rate_limit_counter` is applied; in each instance's memory until then |
| 4   | Hashed passwords        | ✅     | Argon2id, 19 MiB and 2 passes (`src/lib/auth/password-hash.ts`); a bcrypt hash is replaced at the next sign-in                                                                                                                                                                                     |
| 5   | Expiring sessions       | ✅     | _fixed 2026-08-20_ — JWT `maxAge` 7 days, `updateAge` 24 h (`src/lib/auth/edge-config.ts`). Was the library default of 30 days with nothing asserted                                                                                                                                               |
| 6   | Confirmed email         | ❌     | Only by Google: a sign-in with it notes `emailVerified` for the account's own address (I-61 slice 10). No mail is ever sent; signup creates the account directly — see follow-up                                                                                                                   |

### Two-step sign-in, before it is offered (I-61 slice 9)

Until both are done, two-step is not offered and nothing else changes. How to replace the key and what losing it means: [security.md](security.md#the-key).

- [ ] Apply the migration `20261228070000_add_two_step` (three new tables, nothing changed).
- [ ] Set `TWO_STEP_KEY` to the output of `openssl rand -base64 32` in the production environment, then deploy. Previews and staging get another value, never the same one. Keep a copy with the other production secrets.

## Authorization & permissions

| #   | Item                           | Status | Evidence                                                                                                                                              |
| --- | ------------------------------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 7   | RLS enabled                    | N/A    | Prisma with a single application role; authorization lives in the app layer, not in Postgres policies                                                 |
| 8   | Rights verified server-side    | ✅     | `requireAuth` / `requireDeckOwner` (`src/lib/auth/helpers.ts`) on every mutating deck route; comments, votes, ratings and collection check the author |
| 9   | Public keys on the client only | ✅     | No `"use client"` file reads `process.env`; only `NEXT_PUBLIC_*` values cross to the browser                                                          |

## Network & transport

| #   | Item             | Status | Evidence                                                                                                                                                                                                         |
| --- | ---------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 10  | HTTPS everywhere | ✅     | _fixed 2026-08-20_ — `Strict-Transport-Security` (2 years, subdomains, preload), a **Content-Security-Policy**, COOP and CORP, all built and unit-tested in `src/lib/security-headers.ts`. Vercel terminates TLS |
| 11  | CORS configured  | ✅     | No `Access-Control-*` header anywhere → same-origin only, which is the whole usage; `proxy-card-image` exists precisely so the browser never fetches cross-origin                                                |
| 12  | Signed webhooks  | N/A    | No webhook endpoint                                                                                                                                                                                              |

## Inputs & uploads

| #   | Item               | Status | Evidence                                                                                                                                                                                          |
| --- | ------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 13  | Validated inputs   | ✅ ⚠️  | Zod on 18 routes. Four bound their input by hand without a schema (`cache/search`, `cache/cards`, `decks/[id]/snapshots`, `decks/[id]/playtest-sessions`); all are authenticated and rate-limited |
| 14  | Max upload size    | ✅     | No upload endpoint. Cache writes capped at 500 KB / 50 KB → 413. _fixed 2026-08-20_ — `proxy-card-image` now refuses upstream bodies over 5 MB (declared **and** measured)                        |
| 15  | File type verified | ✅     | `proxy-card-image`: https + `cards.scryfall.io` allowlist, `image/*` content-type required                                                                                                        |

## Exposure & logs

| #   | Item                        | Status | Evidence                                                                                                                                                                                                                                                         |
| --- | --------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 16  | Detailed errors off in prod | ✅     | _fixed 2026-08-20_ — the four routes that echoed `error.message` (`ai/build`, `ai/suggest`, `import/url` 500 path, `meta/[slug]`) now log it and answer with a fixed line. `import/url` keeps its parser messages on the 422 path: they are written for the user |
| 17  | Clean `console.log`         | ✅     | None in `src/` outside the logger itself; the one stray `console.error` went with #16                                                                                                                                                                            |
| 18  | Unique auth error message   | ✅     | Credentials provider returns `null` for unknown user, missing hash and wrong password alike; one UI string. Signup does say "email already registered" — a deliberate UX trade                                                                                   |

## Maintenance

| #   | Item                    | Status | Evidence                                                                                                                                                                                                                                                                                  |
| --- | ----------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 19  | Dependencies up to date | ✅ ⚠️  | Dependabot weekly, grouped, majors held for review (`.github/dependabot.yml`). CI runs production high-severity and full moderate-severity `pnpm audit`; the 2026-09-26 local production audit found no known vulnerabilities. CodeQL analyses every PR (`.github/workflows/codeql.yml`). |
| 20  | Auto backup             | ⚠️     | Neon provides point-in-time restore by default; the retention window on this project has **not been verified** — see follow-up                                                                                                                                                            |

## Follow-ups (not in this change)

- **Email verification (#6).** Needs a mail provider (Resend is the obvious fit on Vercel), a verification route and a gate on sign-in. Medium effort; the schema is already there.
- **Backups (#20).** Open the Neon console, confirm the restore window on the production branch (free tier is 24 h at the time of writing; paid tiers go to 7–30 days), and record it here.
- **Static analysis.** Restore SonarCloud access: the configured token returns HTTP 403 before analysis, so the current quality gate is unknown. CodeQL now runs beside it, as an independent check.
- **Card package provenance.** Package preview and apply now reverify card metadata against Scryfall rather than trusting package authors; monitor upstream availability because verification fails closed.
- **CSP nonces.** `script-src` still carries `'unsafe-inline'` because Next.js hydrates through inline scripts. Removing it needs a per-request nonce threaded through middleware and the root layout.
