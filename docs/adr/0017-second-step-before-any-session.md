---
status: proposed
date: 2026-12-28
decision-makers: Project owner
---

# Ask for the second step before any session, and seal its secrets with a key of the server

## Context and Problem Statement

[I-61](../product/specs/i61-account-security.md) slice 9 lets a player ask for a code of an authenticator
app after their password or Google. Auth.js 5 has no second step. Where does the question stand, so that
no provider, page or direct call goes round it? And the app's secret must be readable by the server to
check a code: how is it kept, and what happens when its key is missing?

## Decision Drivers

- No session, cookie or session row exists before the code (requirement 4.4).
- Every way in meets the question, those added later included.
- A copy of the database alone gives no code.
- The site works as before without the key and before the migration; an account that has two-step on is
  never let in without it.

## Considered Options

For the question:

1. **In Auth.js's `signIn` callback, before any session. A second provider ends the sign-in.**
2. A session marked "half signed in". Every reader of a session, now and later, must know the mark: one
   that forgets it lets a stolen password in.
3. In each provider's `authorize`. Google has none, and a new provider could forget it.

For what waits between the two steps:

1. **A row, and a random value in a cookie of the browser.**
2. A signed cookie alone. Nothing counts its five attempts or makes it serve once.

For the secret:

1. **AES-256-GCM with a key from the environment, the account's id as associated data.**
2. In clear, as many sites do: a copy of the database makes codes for everybody.
3. A key service. It is a new provider and a call per sign-in, for a site of this size.

## Decision Outcome

Chosen: option 1 each time.

- `admitSignIn` in `src/lib/auth/config.ts` answers for every provider. When the account has two-step on
  and the provider is not `passkey`, it writes a `PendingSignIn`, and Auth.js sends the browser to
  `/auth/two-step` without a session. The provider `second-step` checks the code and opens the session,
  under the method of the first step.
- When it cannot be read whether an account has two-step on, for another reason than a missing table, the
  sign-in fails. It never goes on without the question.
- The row is taken by a conditional `DELETE`, an accepted step by a conditional `UPDATE`, a recovery code
  by another: each serves once on any instance.
- `TWO_STEP_KEY` seals new secrets. `TWO_STEP_KEY_PREVIOUS` still opens the old ones, and each is sealed
  again when its code is next accepted.
- The QR code is made by a module of our own (`src/lib/qr/`, about 550 lines). A package would do the same
  for one call; the secret goes to no other service either way.

### Consequences

- Good, because a provider added later opens no session until somebody decides whether it asks for the
  second step: `firstStepOf` throws for a name it does not know.
- Good, because a stolen database has no code in it, and a stolen key has none either.
- Bad, because losing `TWO_STEP_KEY` breaks every app at once: players need a recovery code or a passkey.
- Bad, because each sign-in reads one row more, and one sign-in with two-step writes and deletes one.
- Bad, because a player who loses the app, the codes and the passkeys loses the account. A delayed way
  back is open question 1 of the specification.

### Confirmation

`two-step-sign-in.test.ts` runs the real Auth.js handlers: password, Google, a direct
call to the callback of the second step, another browser's cookie, the sixth code, a late one, one shown
twice. The sign-in after a sign-up is the password one, so it has no test of its own. The
contract suites run on the fakes and, when asked, on PostgreSQL, with races. `totp.test.ts` holds the
vectors of RFC 6238, appendix B.

## More Information

- RFC 6238, <https://www.rfc-editor.org/rfc/rfc6238> (read 2026-12-28)
- RFC 4226, <https://www.rfc-editor.org/rfc/rfc4226> (read 2026-12-28)
- NIST SP 800-38D on GCM, <https://csrc.nist.gov/pubs/sp/800/38/d/final> (read 2026-12-28)
