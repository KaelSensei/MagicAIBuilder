# Security Notes

## Input Sanitization

- Deck names: HTML-stripped + trimmed + max 200 chars (enforced in API routes)
- Deck import: card names HTML-stripped, quantity clamped 1–99, max 500 lines

## Password sign-in

Sign-in runs one bcrypt comparison for every attempt it checks. When the address is unknown, or its account only uses Google, the password is compared against a fixed dummy hash of the same cost as a real one (`src/lib/auth/password-hash.ts`), and the attempt is refused whatever the comparison answers. The response time therefore no longer shows which addresses have a password (I-61 requirement 8.6). When the sign-up cost changes, the dummy hash must change with it (a test fails otherwise), and stored hashes must move to the new cost, since an account at the old cost would answer in another time. This does not stop account enumeration: sign-up still answers 409 for an address that already has an account.

Password attempts have two limits over 15 minutes, both checked before any database read or hash work: 50 per client IP across all addresses (key `login-ip:<ip>`, I-61 requirement 8.2), then 10 per submitted address (key `login:<address>`). An attempt refused by the IP limit is not counted against the address, so it cannot help lock a player out. Both refusals look like a wrong password. The limits do not cover an attacker who spreads attempts over many IPs, and ten attempts from anywhere still block an address until its window ends. A request that names no client IP has only the limit per address. The counters live in the memory of each server instance (`src/lib/rate-limit.ts`), so instances count separately and a restart clears them, until the shared store of I-05 exists.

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
