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

**How this avoids a malicious lockout.** After a sign-in, the browser and the network it came from are known as the account's own for 30 days, and the failures of each are counted apart (requirement 8.5). A stranger's wrong passwords make strangers wait, not the owner at home or on their own laptop elsewhere. An owner on a new browser and a new network can have to wait, 15 minutes at most, and Google sign-in never waits. The browser is known by a cookie that opens nothing ([Sessions](#sessions)). The stop at 100 failures (8.3) waits for a password reset to exist: before that it would lock the owner out for good.

Refusals look like a wrong password, for a known address and an unknown one alike. An attacker with many addresses still gets four guesses an hour per e-mail once the wait is at its longest, and five more from each network the account uses.

## Sessions

Each sign-in is a row of `UserSession`, and the Auth.js cookie only names it. Every server read of the session checks the row and the account, in one statement (`src/lib/auth/session-registry/`). A session that is ended is refused at the next request, on every server instance. The decision and what it costs are in [ADR 0015](../adr/0015-session-registry.md).

| Limit              | Value                                                                                         |
| ------------------ | --------------------------------------------------------------------------------------------- |
| Without use        | 7 days. The row notes the last use at most once an hour, and gives that hour back             |
| In all             | 30 days after the sign-in, then the player signs in again                                     |
| Kept after the end | 30 days after the 30-day limit, so 60 days after the sign-in; or until the account is deleted |

The numbers are in `session-lifetime.ts` (I-61 requirement 1.3; OWASP ASVS 5.0, 7.1.1). There is no scheduled job: each sign-in deletes up to 100 rows that are past their date, so a row can stay a little longer when nobody signs in.

- **What ends a session.** Signing out ends its row, so a copy of the cookie is refused too. The player can end one of their other sessions, or all of them, from Settings → Security ([below](#sessions-and-activity-a-player-can-see)). Signing in again in the same browser ends the session it replaces: no cookie of that browser names it any more. Deleting the account deletes its rows in the same transaction, on every device.
- **What is stored.** How the player signed in, the browser and the system by name, the country in two letters as Vercel's edge gives it, and dates. Never an IP address, a user agent or the cookie. The browser's own cookie is stored as an HMAC that differs for each account. The account archive holds the rows, without the two identifiers.
- **The middleware** reads the cookie only, to send a signed-out visitor to the sign-in page. No private data is rendered from that.
- **When the database does not answer**, the session is neither accepted nor ended: the API answers 500 and the browser keeps its cookie. A sign-in goes on without its row, which the next page writes. A sign-out clears the cookie; if the row could not be ended, one log line says so ("The session registry failed", action `revoke`), and a copy of the cookie lasts until it runs out.
- **The device cookie** `mab.device` is 128 random bits, `HttpOnly`, for 30 days after a sign-in, sent to `/api` only. It is not a proof of anything: it lets the password limits tell the owner's browser from a stranger's.

### Sessions and activity a player can see

Settings → Security (I-61 requirements 1.5, 1.6 and 9.1) lists the live sessions of the account and its log. Nothing is cached.

- **What the page gets.** The row's id, the browser, the system, the country, the sign-in method and dates. Never `sid`, `deviceId` or an IP address; the answer's schema is strict (`security-contract.ts`). What is not known is null and shown as unknown.
- **Ending sessions** needs a recent proof ([below](#a-proof-before-a-sensitive-action)) and never ends the session that asks. Another player's session, an unknown one and one already over get the same 404. The sessions end and their lines are written in one statement.
- **The log** is the table `SecurityEvent`. It holds 13 events: a sign-in, a session ended from the page, a change of password, a passkey added, a passkey removed, a passkey refused because it may have been copied, a Google account linked, an address Google confirmed, two-step sign-in turned on, turned off, new recovery codes, a recovery code used, and a wrong code at the second step. A type this version of the site does not know is left out of the page. Signing out by oneself and making an API key are not in it. It is kept 90 days (`EVENT_RETENTION_MS`): older lines are never shown, and each sign-in deletes up to 100 of them. It goes with the account, and the account archive holds it.
- **When the log cannot be written**, a sign-in goes on and one log line says so (action `log`). Before its migration is applied, sessions still end, without a line, and the page says that activity is not recorded yet.
- **A gap in the 7 days after the registry was released.** A session from before the registry that has opened no page since has no row: it is not in the list, and "Sign out everywhere else" cannot end it. It ends by itself in that time.

## Passkeys

A player adds passkeys in Settings → Security and signs in with one, without typing anything (I-61 requirement 3). The code is in `src/lib/auth/passkeys/`, and the decision in [ADR 0016](../adr/0016-passkeys-behind-our-own-routes.md).

- **What is kept.** The public key, the credential's name, the last signature counter, whether the device syncs it, the name the player gave it, and dates. Nothing in the database can sign in. The account archive leaves out the credential's name and the key.
- **Adding one needs a recent proof** ([below](#a-proof-before-a-sensitive-action)), so a stolen session cannot leave itself a way back in. An account holds 20 at most.
- **Each challenge** is 32 random bytes, kept in `AuthChallenge` for five minutes, bound to what it is for and, except at sign-in, to the account and the session that asked. The statement that reads it deletes it, before anything else is checked: it serves once, right or wrong.
- **What an answer is checked against** comes from the configuration, never from a header of the request: the domain, the origin, the challenge, the signature, and that the player unlocked their device. **On a Vercel preview, staging included, passkeys are off.** Another domain would make every passkey unusable.
- **A counter that does not grow** refuses the sign-in and writes `passkey-refused` in the account's log: the key may have been copied. The comparison is part of the `UPDATE` that notes the use. A passkey that always says 0, as synced ones do, is accepted.
- **Nothing tells who has an account.** The sign-in page sends no address and gets the same question as everybody. An unknown credential, a wrong signature and a late answer get the same refusal.
- **Limits.** Per client address in 15 minutes: 150 challenges and 50 answers. Per account: 60 requests to add, rename or prove. They are apart from the password's: a passkey still opens the account while passwords wait (requirement 8.4).
- **The last way in stays.** Removing the only passkey of an account without a password or Google is refused, in the transaction that removes it, with the account's row locked: two removals at once cannot take both. Removing one offers to sign out every other session, ticked at first. Losing a passkey does not end the sessions it opened by itself.
- **Before the migration is applied**, the page shows no passkey section, the routes answer 503 and everything else works as before.

## Two-step sign-in

A player may add an authenticator app in Settings → Security. After the password or Google, the site then asks for its code, or for one of ten recovery codes (I-61 requirement 4). The code is in `src/lib/auth/two-step/`, and the decision in [ADR 0017](../adr/0017-second-step-before-any-session.md).

- **No way round.** The question is asked in Auth.js's `signIn` callback, which every provider goes through, so a direct call to `/api/auth/callback/*` meets it too. Until the code is right there is no session, no session cookie and no row. Only a passkey skips it: it checks its owner. Linking Google opens no session, and giving the password again takes a code.
- **What waits** is a row of `PendingSignIn`, for five minutes and five codes. The browser holds a random value in the `HttpOnly` cookie `mab.second-step`; the row holds its SHA-256. The `DELETE` that takes the row opens the session, so it serves once.
- **The codes** follow RFC 6238: six digits, SHA-1, 30 seconds, one step of drift each way, compared in constant time. The `UPDATE` that accepts a step refuses it when that step or a later one was accepted: a code serves once, also when two requests arrive together, and a code used to sign in cannot then turn two-step off.
- **The secret** has 160 random bits. The database holds it sealed with AES-256-GCM under `TWO_STEP_KEY`, with the account's id as associated data: moved to another account's row, it does not open. The page gets it once, in an answer that is not cached, and draws the QR code itself. It is in no address, log or analytics event, and no other service sees it.
- **The recovery codes** have 120 random bits each and are kept as SHA-256 digests. An `UPDATE` spends each once. New ones delete the old ones.
- **Turning it off** takes a passkey, or a code each time. Turning it on or off offers to sign out every other session, ticked at first.
- **Guessing, and locking the owner out.** After five wrong codes in a row, the account waits longer and longer, as passwords do, except from the browser and the network the owner uses. Those counters are not the password's. A recovery code cannot be guessed, so only the client address limits it (50 codes in 15 minutes), and a passkey needs no code: a stranger who knows the password cannot keep the owner out. Each wrong code leaves a line in the account's log.
- **Losing the phone, the codes and every passkey** closes the account for good. The page says so before two-step is turned on. A way back is the owner's decision (open question 1 of the specification).

### The key

`TWO_STEP_KEY` is 32 random bytes in base64. Make it with `openssl rand -base64 32` and set it in the host's environment, one for production and another for previews. Never commit it, and keep a copy where the other production secrets are.

- **Without it, or with a value that is not 32 bytes**, two-step is not offered and other players notice nothing. An account that has it on is **not** let in without a second step: a recovery code or a passkey opens it, and the pages say so. One log line names the variable, never its value.
- **Losing it** makes every stored secret unreadable. Players sign in with a recovery code or a passkey, turn two-step off and on again, and add their app anew. Those who have neither cannot sign in.
- **Changing it.** Put the old value in `TWO_STEP_KEY_PREVIOUS`, the new one in `TWO_STEP_KEY`, and deploy. Each secret is sealed again with the new key the next time its code is accepted. The old variable may go once this answers 0, where the id is the first 16 hexadecimal digits of the old key's SHA-256: `SELECT count(*) FROM "TotpFactor" WHERE "keyId" = '…'`. To compute it: `openssl base64 -d -A <<< "$OLD" | sha256sum`.
- **If it leaks**, change it. It opens nothing without the database too; with both, a thief can make codes, and still needs the password.

**Before the migration** `20261228070000_add_two_step`, the page shows no section, the routes answer 503 and signing in works as before.

## Google: signing in and linking

A player signs in with Google, and links it to an account that has a password or a passkey from Settings → Security (I-61 requirements 6.4, 10.1 and 10.2). The code is in `src/lib/auth/google-link/`.

- **The same address is never enough.** A sign-in with Google whose address has an account that Google does not open is refused: signing up does not check the address, so the account can be somebody else's. The page says to sign in the usual way and link Google from the settings.
- **An open session is not enough either.** Auth.js links any new Google identity to the session the browser holds. A stolen session could so make itself a way in for good. Our `signIn` callback runs first: an identity that does not open the session's account is refused, and only a link asked for in the settings joins one to an account.
- **Asking needs a recent proof** ([below](#a-proof-before-a-sensitive-action)). The `state` of that round trip is the ticket: Auth.js checks it against a cookie of the browser, and its SHA-256 digest is kept in `AuthChallenge` for five minutes, with the account and the session that asked. The answer deletes it before anything else is checked, so it serves once, and only while that session stands.
- **One identity, one account.** An identity that opens another account is refused with the sentence "This Google account cannot be linked to your account", which does not say why. An account has one Google identity. The account's row is held while both are checked, and the unique key of `Account` settles a race between two accounts.
- **The address stays the account's own**, even when Google's differs. `User.emailVerified` is noted only when Google says that it verified the address, and the address is the account's.
- **No token is kept.** The site never calls Google for the player, so it stores Google's id of the person and nothing else. The migration `20261228030000_clear_google_tokens` empties the columns of the older rows.
- **Links made before 2026-12-28** may have been made without a proof, by the behaviour above. Nothing tells them apart, so a sign-in with Google still proves who is there only with the account's own address.
- **Unlinking is not offered.** When it is, it has to lock the account's row (`account-lock.ts`) and keep the last way in, as removing a passkey does.
- **Limit.** 10 requests to link in 15 minutes per account.
- **Before the migration of `AuthChallenge` is applied**, the button answers that Google's page could not be opened, and signing in with Google works as before.

## A proof before a sensitive action

A session alone proves too little: a browser left open or a stolen cookie has one. Some actions ask for a proof that the account's owner is there (I-61 requirements 2.1 and 2.2). The check is one module, `src/lib/auth/reauthentication/`.

| Action                       | What it asks                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------------ |
| Creating an API key          | A proof of the last 10 minutes in this session                                       |
| Ending other sessions        | The same                                                                             |
| Adding or removing a passkey | The same                                                                             |
| Linking Google               | The same                                                                             |
| Turning two-step sign-in on  | The same                                                                             |
| Making new recovery codes    | The same                                                                             |
| Turning two-step sign-in off | A passkey, or a code each time with a proof of the last 10 minutes or the password   |
| Deleting the account         | The password, each time; without a password, a Google sign-in of the last 10 minutes |
| Changing the password        | The current password, each time                                                      |

- **What counts.** A sign-in, the password given again to `POST /api/user/reauth`, or one of the account's passkeys given to `POST /api/user/reauth/passkey`. The time is `UserSession.reauthenticatedAt`, so a proof counts in its own session only. The password is checked as at sign-in, with the same counters.
- **An account without a password** gives a passkey, or signs in with Google again. Only the address the account was opened with counts, once Google has verified it (`provesOwnership` in `edge-config.ts`). Google can answer without asking for its own password: the round trip shows who is signed in to Google in that browser.
- **An account with a password** that signed in with Google a moment ago is proven too, but its deletion still asks for the password.
- **When two-step sign-in is on**, the password alone proves nothing: it goes with a code ([above](#two-step-sign-in)). A change of password and a deletion ask for the code too, unless the session gave a proof in the last 10 minutes, which already took one.
- **When the session has no row to note the proof on**, the answer is 409 and the player is told to sign in again, which counts by itself.

### Changing the password

`PUT /api/user/password` (I-61 requirements 1.8 and 5.6), from Settings → Security. The use case is `src/lib/auth/password-change/`.

- **The current password is always asked**, however recent the last proof. Wrong ones share sign-in's counters. The new one follows the sign-up rule, 12 to 128 characters; one that breaks it is refused before an attempt is counted.
- **A new password known from a public leak** is refused with 422, after the current one proved right ([below](#leaked-passwords)).
- **The other sessions** end with the change unless the player unticks the box. The session that asks stays, under the same name.
- **One transaction** holds the new hash, the end of the sessions and the lines of the log. When one write fails, none stays. The hash is replaced only while it is the one the current password was checked against: of two requests at once, the second gets 409 and changes nothing.
- **What stays valid:** API keys, share links and sign-in with Google. The form says so for API keys.
- **An account without a password** gets 403 `no-password`, and the page says why there is nothing to change.
- **Before the migrations of `UserSession` and `SecurityEvent` are applied**, a password cannot be changed: the answer is 500 and nothing is written.
- **A gap of an instant.** A sign-in whose old password was checked just before the change can open its session just after it. That session is not ended; it is in the list, as any other.

### Leaked passwords

A password known from a public leak is refused at sign-up and at a change, and has to be replaced after a sign-in with it (I-61 requirements 5.3 and 5.4; OWASP ASVS 5.0, 6.2.4 and 6.2.12). The code is `src/lib/auth/leaked-passwords/`.

- **What leaves the server.** The first five of the 40 characters of the password's SHA-1 hash, to `api.pwnedpasswords.com`, with `Add-Padding: true` and `MagicAIBuilder` as user agent ([documentation](https://haveibeenpwned.com/API/v3#PwnedPasswords), read 2026-12-27). Never the password, the whole hash, an e-mail address or anything of the player. The service sees the server's address, not theirs. The answer is compared here and not kept.
- **When it does not answer** within 2 seconds, or answers something else than hashes, a list in the code decides: the 10,000 most common passwords, and the 31,000 of at least 12 characters among the million most common. One log line gives the error's class. When the list fails too, the password is accepted: an outage locks nobody out.
- **The list** is `common-passwords.json`, 0.6 MB, loaded on the server at its first use. It comes from [Pwdb-Public](https://github.com/ignis-sec/Pwdb-Public) (MIT, 2020). `pnpm passwords:common` writes it again from a pinned commit whose SHA-256 is checked.
- **Sign-up** checks the password before it looks up the address, so a leaked password gets the same answer for an address that has an account and one that has none.
- **Sign-in** checks only after the password proved right. A wrong password is answered as before, and takes as long.
- **After a sign-in with a leaked password**, the session opens `/auth/change-password`, the sign-in pages and the report form. The middleware sends every other page there, `requireAuth` answers 403 `password-change-required`, and a public route takes the player for a visitor. Only `PUT /api/user/password` is open to such a session. The limit is a mark of the stored hash in the encrypted cookie: it ends, on every device, as soon as the account has another hash.
- **What the limit leaves alone.** Sessions already open, sign-in with Google and API keys. And where the change could not be stored, before the migration of `SecurityEvent`, no session is limited.
- **Sentry** receives `/range/[prefix]` in place of the address asked (`src/lib/telemetry/scrub-url.ts`).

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
- **Pwned Passwords**: called by the server only, with five characters of a hash; see [Leaked passwords](#leaked-passwords)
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
