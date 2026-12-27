# Security Notes

## Input Sanitization

- Deck names: HTML-stripped + trimmed + max 200 chars (enforced in API routes)
- Deck import: card names HTML-stripped, quantity clamped 1–99, max 500 lines

## Password sign-in

**A new password has 12 to 128 characters**, with no rule on what they are (I-61 requirements 5.1 and 5.2, `src/lib/auth/password-policy.ts`). Each Unicode code point counts as one, and nothing is trimmed, normalised or cut. The rule is for new passwords only: an older password of 8 characters still signs in.

**Hashes.** A new password is hashed whole with Argon2id at 19 MiB, 2 passes and 1 thread, one of [OWASP's minimums](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) (read 2026-12-27; `src/lib/auth/password-hash.ts`). A bcrypt hash from before is checked as it was made, then replaced after a successful sign-in, unless the account's hash changed in the meantime (`password-upgrade.ts`). If the new hash cannot be stored, the sign-in still succeeds and the next one tries again. No password and no hash is ever logged.

**What stays on bcrypt.** bcrypt read 72 bytes. When the password typed has 72 bytes or more, the server cannot tell whether the end of it is right, so it keeps the old hash: storing a slip would lock the player out, and no reset exists yet. Such an account opens with the first 72 bytes of its password, as before, until the player can change it (I-61 slice 6).

**Same time for everyone.** Each attempt is checked with both algorithms, against a fixed dummy hash where the account has none: an unknown address, an account that only uses Google, one still on bcrypt and one on Argon2id all cost the same work (requirement 8.6). A test fails when a dummy's cost differs from that of real hashes. What remains: a successful sign-in that replaces its hash takes one more hash and one write, which only someone with the right password sees; and sign-up still answers 409 for an address that already has an account.

**Memory.** Argon2 runs on Node's worker threads, four by default, so one server instance holds at most four checks of 19 MiB at a time, about 76 MiB, and the others wait their turn. The limits below keep one client or one e-mail from filling that queue.

Password attempts, at sign-in and before the deletion of an account, have two limits. Both are checked before any read of the account or hash work, and both count **wrong passwords only**: an attempt counts as failed until its password proves right, so attempts sent at once cannot pass together (`src/lib/auth/password-attempt.ts`).

- **Per client address, all e-mails together:** 50 in 15 minutes (I-61 requirement 8.2). An attempt it refuses is not counted against the e-mail.
- **Per e-mail, whether or not an account has it:** after five wrong passwords in a row, the next attempt waits 15 seconds, then 30, and so on, doubling to 15 minutes (requirement 8.3). A right password, or a day without an attempt, starts the count again.

**How this avoids a malicious lockout.** After a sign-in, the network it came from is known as the account's own for 30 days, and its failures are counted apart. A stranger's wrong passwords make strangers wait, not the owner at home. An owner on a new network can have to wait, 15 minutes at most, and Google sign-in never waits. Requirement 8.5 asks for a signed device cookie; that comes with the session registry (I-61 slice 2), and the network stands in for it until then. The stop at 100 failures (8.3) waits for a password reset to exist: before that it would lock the owner out for good.

Refusals look like a wrong password, for a known address and an unknown one alike. An attacker with many addresses still gets four guesses an hour per e-mail once the wait is at its longest, and five more from each network the account uses.

## Rate limits

Every limit is one line of `src/lib/rate-limit/limits.ts`: its number, its window and its tier. `src/lib/api/route-limits.ts` says which verb of which route spends which limit, and `route-limits.test.ts` compares that with the route files. A new route, or a write with neither a limit nor a stated reason, fails the test.

| Tier       | Counted in                                       | For                                                                                                                |
| ---------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `shared`   | The `RateLimitCounter` table, for every instance | What hurts when abused: sign-in, sign-up, account changes, AI, imports, exports, community writes, problem reports |
| `instance` | Each server instance's memory                    | Frequent reads a cache mostly answers, where counting would cost more than the read                                |

- **What is stored.** The limit's name, an HMAC of the account id, address or e-mail under the server's secret (`AUTH_SECRET`), a number and two dates. Never an address or an e-mail in clear, and none is logged. Changing the secret starts every counter again. Expired rows are deleted by later requests, up to 500 at a time.
- **An IPv6 client is counted by its /64 network**, since one client can use every address of it.
- **When the database fails**, or the table does not exist yet, the instance counts in its own memory for 30 seconds before it asks again. A query has half a second to answer. One log line says so ("Shared rate limits unavailable"). The limits are then looser, never absent.

The decision and its alternatives are in [ADR 0013](../adr/0013-shared-rate-limits-in-postgresql.md).

## CSV exports

Every CSV download builds its text cells with `src/lib/csv.ts`: the acquisition plan, the collection export, the deck shopping list and the deck statistics export. A cell that starts with `=`, `+`, `-`, `@`, a tab, a carriage return, a line feed or a full-width `＝＋－＠` gets a leading single quote, so a spreadsheet shows it as text instead of running it as a formula ([OWASP, CSV Injection](https://owasp.org/www-community/attacks/CSV_Injection), read 2026-11-10). Excel may drop that quote after the file is saved and reopened; OWASP knows no escaping that is safe for every reader.

## External API Calls

- **Scryfall JSON API**: Called directly from the browser for search/collection where applicable
- **Scryfall card images**: Proxied via `GET /api/proxy-card-image?url=…` for print/proxy export only — browser `fetch()` to `cards.scryfall.io` is blocked by CORS; the route only allows `https://cards.scryfall.io/*`, never follows a redirect (no open SSRF), and gives each client IP 300 requests a minute
- **Commander Spellbook**: `POST /api/combos` takes one deck's card list (at most 2 commanders and 250 main-deck names) and makes one `find-my-combos` call for it — no free-form proxying. Results are cached server-side for 6 hours by a hash of the normalized list; each client address gets 30 lookups per minute, and each server instance makes at most 60 Spellbook calls per minute (Spellbook's guide calls 80 safe)
- **EDHREC**: If added in future phases, MUST be proxied via a Next.js API route — do not call directly from browser

## LLM Integration (Phase 4)

> ⚠️ CRITICAL: Never expose LLM API keys client-side.

When adding AI-assisted deck building:

- Store the API key in an environment variable (e.g. `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`)
- Create a server-side API route: `POST /api/ai/suggest`
- The route receives the deck state, calls the LLM, returns suggestions
- The client NEVER sees the API key — it only calls `/api/ai/suggest`

## XSS

React escapes all rendered values by default. Do NOT use `dangerouslySetInnerHTML` with any user-controlled or Scryfall-sourced data.

## SSRF

The Spellbook proxy only forwards whitelisted query parameters (`cards`, `format`) with a 500-char cap. The card-image proxy validates the `url` parameter is exactly `https://cards.scryfall.io/…` before fetching, and fetches with `redirect: "manual"`: a redirect answers 502 instead of being followed, since the allowlist only saw the first URL ([OWASP SSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html), read 2026-11-10). Never forward arbitrary user-controlled URLs to server-side fetch calls, and never let a server-side fetch follow redirects after an allowlist check.
