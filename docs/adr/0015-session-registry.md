---
status: proposed
date: 2026-12-27
decision-makers: Project owner
---

# Check every session in PostgreSQL, and keep the cookie as its name only

## Context and Problem Statement

A sign-in was a self-contained cookie: an encrypted token of 7 days, issued again on every use.
Signing out cleared the cookie of one browser, so a copy of it stayed valid, and an active session
never ended. [I-61](../product/specs/i61-account-security.md) slice 2 asks for a row per sign-in,
which the server can end, and for limits of 7 days without use and 30 days in all.

Auth.js cannot keep its sessions in the database here: a password sign-in always writes a token
(`lib/actions/callback/index.js` in @auth/core 0.41.3), and the middleware runs on the Edge runtime,
where Prisma does not work.

Where is a session checked, what does the check cost, and what happens to the players already signed
in, during a rollback, and when the database does not answer?

## Decision Drivers

- A session that ends is refused at the next request (AC-61-105).
- The release signs nobody out, and neither does going back to the version before.
- A database outage must not look like a sign-out.
- A signed-in request already read the account once. It should not cost a second round trip.
- As little personal data as possible.

## Considered Options

1. **A row per session, read at every server read of the session.**
2. **The same, with the answer kept in memory for a short time.**
3. **A list of ended sessions only**, with the token believed otherwise.
4. **Short tokens** of a few minutes, renewed against the database.

## Decision Outcome

Chosen option: 1.

- The token carries `sid`, a random 128-bit name. `UserSession` holds the row
  (`src/lib/auth/session-registry/`).
- `readCurrentSession` is the only reader of the cookie for the site's own code. `requireAuth` and
  every page or route that asks for the viewer go through it. `session-readers.test.ts` fails when
  another module imports the Auth.js instance.
- **One statement** reads the account and the session by their unique keys. It replaces the look-up
  `requireAuth` made, so the API costs what it did.
- `/api/auth/session`, which every page asks once, makes the same check, and clears the cookie of a
  session that has ended.
- **The middleware does not check.** It chooses between a page and the sign-in page, from the cookie
  alone. No private data is rendered from that.

### Players already signed in

A token without a `sid` was issued before this release. Auth.js gives each token a random UUID, its
`jti`, and that becomes the `sid`. The session is accepted without a row until 7 days after that token
was issued, its own lifetime. The first page the player opens writes the row, and from then on it is
required. Two copies of one token name one session, so signing out ends both. The 30 days start when the
row is written.

One thing is left: a copy taken before the release, from an earlier issue of the token than the one that
got the row, has another `jti`. It lasts until its own 7 days are over, as it did before.

### Going back to the version before

It reads `id` and `signedInAt` from the token, which have not changed, and ignores the rest: nobody is
signed out. While it runs, ended sessions are accepted again, as they were. A sign-in made then is a
session without a `sid` for the next release. If the old version runs for more than 7 days,
`lastSeenAt` has not moved in that time, so the players of the registry sign in again when it is back.

### When the database does not answer

A session is **neither accepted nor ended, for as long as the outage lasts**. The API answers 500, as it
did, and never 401. `/api/auth/session` keeps the cookie, so the page stays signed in and "saving is
paused" works as designed. Nothing private is served: that needs the same database.

The rate limits fall back to memory in the same case ([ADR 0013](0013-shared-rate-limits-in-postgresql.md)).
A limit can be looser for a while. A session that was ended must not come back.

- A sign-in whose row cannot be written succeeds, and gets its row when a page opens.
- A sign-out clears the cookie even when the row cannot be ended. It is logged. A copy of the token then
  lasts until it runs out.
- **Before the migration is applied**, PostgreSQL says that the table does not exist. Only then is a
  session accepted on its account alone, as before this release.

### The device cookie

`mab.device` holds 128 random bits, for 30 days after a sign-in, sent to `/api` only. It opens nothing.
It has two uses: the password failures of a browser the account knows are counted apart (I-61 8.5), and a
session's row says which browser opened it, for the notices of slice 13.

The specification has a signed cookie and a `DeviceCookie` table. Neither is needed. The server keeps
the value only as an HMAC under its secret, different for each account and each use, so a forged value is
a browser it has never seen. The rows also cannot tell that two accounts share a browser.

### A browser that signs in again

Added with slice 4. A browser holds one session cookie, so a new sign-in leaves the row of the old one with nothing to name it but a copy. The sign-in ends that row, found by the same account and the same device cookie (`replaced`). Without it, every Google round trip that proves who is there would add a line to the player's list. If two sign-ins of one browser cross, the last answer can hold the session the other just ended, and the player signs in once more.

### Consequences

- Good, because an ended session is refused everywhere at the next request, with no delay to explain.
- Good, because a copied cookie of an ended session can no longer link a Google account: Auth.js checks
  only the token there, so the route takes such a cookie off the request.
- Bad, because a page that read the cookie alone costs one more statement when its visitor is signed in.
  So does `/api/auth/session`, which read nothing. A sign-in costs up to seven more short statements.
  A visitor without a session costs nothing more.
- Bad, because an active player signs in again every 30 days.
- Bad, because the API is refused during an outage even for a session that was checked a second before.

### Confirmation

`src/app/api/auth/[...nextauth]/session-registry.test.ts` drives the real Auth.js route, callbacks and
`requireAuth` through each case above. One contract suite runs on both stores; on PostgreSQL it is opt-in
(`CONTRACT_TEST_DATABASE_URL`) and runs in the Lighthouse workflow, with the query budgets.

## Pros and Cons of the Options

### Kept in memory for a short time

- Good, because it saves a statement when a player's requests follow each other on one instance.
- Bad, because each instance has its own memory: an ended session would be served elsewhere until the time
  is over.
- Bad, because it saves little: the API needs the account in the same statement.

### A list of ended sessions

- Good, because the table is smaller.
- Bad, because it reads the database as often, and cannot show a player their sessions (slice 4).

### Short tokens

- Good, because most requests read nothing.
- Bad, because an ended session lasts for minutes, and a page cannot set a cookie to renew it.

## More Information

- OWASP ASVS 5.0, 7.1.1, 7.4.1 and 7.4.2, as cited in the specification.
- Revisit the statement per page if it shows in the database's load: option 2 fits behind
  `readCurrentSession` without touching its callers.
