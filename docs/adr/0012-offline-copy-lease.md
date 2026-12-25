---
status: proposed
date: 2026-12-25
decision-makers: Project owner (pending); I-19 coding agent
---

# Read a saved deck offline under a lease that ends with the sign-in

## Context and Problem Statement

A player saves one deck on a device and reads it with no connection
([I-19](../product/specs/i19-offline-game-night-viewing.md)). This needs a service worker, which
answers requests for the whole site, and a copy of private data that stays on the device.

Two things can go badly wrong:

- **A bad worker locks players out of the live site.** It outlives the deployment that shipped it,
  and a reload does not remove it.
- **One player reads another's deck.** Requirement 3.2 forbids it, on a shared computer too. But
  the session is a cookie that scripts cannot read (`HttpOnly`), so with no connection nothing on
  the device can say who is signed in.

What may the site show when it cannot check the session, and how is the worker kept harmless?

## Decision Drivers

- A failure of anything offline must never break the online site.
- When in doubt about whose deck it is, show nothing.
- The game night still has to work: a phone that was online this week opens the deck in a basement.
- Pages that never save a deck should pay almost nothing.

## Considered Options

For reading without a session:

1. **Never open the copy unless the session is confirmed.** Safe, and useless: there is no
   connection to confirm it with.
2. **Open whatever copy is on the device.** Works, but a copy outlives the sign-in by months.
3. **Open the copy under a lease**: the account that saved it, until the date the site last gave
   for the end of that account's sign-in.
4. **Encrypt the copy with a key derived from a PIN.** Stronger, and one more thing to type and to
   forget at the table. It can be added on top of option 3.

For the worker: (a) a caching library such as Workbox or `next-pwa`, which stores the app shell and
answers from the cache first; (b) a small worker written by hand, network first, that only knows
the files of the saved deck.

## Decision Outcome

Chosen: **option 3, the lease**, and **(b), the small worker**.

### The lease

Local storage holds `{ copyId, accountId, deckId, confirmedAt, expiresAt }` (`offline/lease.ts`).
The deck, its images and the page that reads it are in one Cache Storage cache per copy
(`offline/copy-store.ts`). The copy opens only if the lease names it and the copy's own record
names the same account. `offline/access.ts` holds the rule:

| What the site says about the session | What happens to the copy                                                         |
| ------------------------------------ | -------------------------------------------------------------------------------- |
| The account that saved it            | It opens, and its end date moves to the end of the session                       |
| Another account, or nobody           | It is deleted and nothing of it is shown                                         |
| Nothing (no connection, or an error) | It opens until the lease ends, then it is deleted                                |
| Nothing, and the clock went back     | It stays closed when the clock is more than an hour before the last confirmation |

"What the site says" is a direct request to `/api/auth/session`, not `useSession`, which reads a
lost connection as a sign-out. The lease lasts as long as a session does: 7 days after the last
visit (`auth/edge-config.ts`).

Every sign-in and sign-out in the app deletes the copy **before** the session changes
(`afterOfflinePurge`). A sign-in too: it may replace another player's session, and offline nothing
would tell the two apart. Every page also checks the copy when it loads (`OfflineCopyGuard`), which
covers a session that expired or was revoked. The lease goes first, in one synchronous step, so the
copy is unreadable in every tab even if the browser then fails to delete a file. A download holds a
ticket that a sign-out removes, so one still running in another tab cannot put its copy in place.

### The worker

- It is registered when a player saves a deck, never before, and removed with the last copy.
- It asks the network first and passes the live answer on untouched, error pages included. A saved
  page answers only a page load that the network rejected; a saved script, one that the network
  rejected or no longer has.
- It never touches the API, writes, other sites, or any file but `/_next/static/`. It stores
  nothing.
- The offline page is a static page of its own (`/offline/en`, `/offline/fr`), saved with every
  file it needs. A new release cannot leave a saved page with half its scripts.

### Taking it out of service

1. **Set `NEXT_PUBLIC_OFFLINE_DECKS=off` and deploy.** No page offers to save a deck, and each
   device deletes its copy and its worker at its next page load.
2. **If the worker itself does harm**, also replace `public/offline-sw.js` with the three lines in
   its header. The browser checks that file, past its HTTP cache, at every page load
   (`updateViaCache: "none"`), and the new worker takes over at once and removes itself. Never
   delete the file: a device that still has the old worker needs an answer there.

### Consequences

- Good, because a device without a saved deck has no worker, so a worker's fault cannot reach it.
- Good, because the rule is a pure function with a table of tests, apart from the browser.
- Good, because a sign-out reaches every tab without a message between them.
- Bad, because a player who has not opened the site for 7 days finds the deck deleted. The dialog
  and the offline page both show the date.
- Bad, because signing in again after an expired session means downloading again.
- Bad, because **the lease protects against the app, not against the owner of the device**. Someone
  who holds an unlocked device can read its browser storage with developer tools, or set the clock
  back by less than the time since the last visit. The copy holds the list, the card texts and the
  primer. It leaves out the owner's notes, tags, budget and prices.
- Neutral, because a request that hangs is not cut short: a page load on a very weak signal waits as
  long as it does today.

### Confirmation

- `src/lib/offline/offline-worker.test.ts` runs the shipped worker against a network that answers,
  fails, or has lost a file.
- `src/components/auth/offline-purge-callers.test.ts` fails when a file calls `signIn` or
  `signOut` without the deletion.
- `e2e/offline-deck.authed.spec.ts` covers airplane mode and the change of account in a browser.
