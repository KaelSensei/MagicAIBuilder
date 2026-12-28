---
status: proposed
date: 2026-12-27
decision-makers: Project owner
---

# Keep passkeys behind our own routes, tied to one configured address

## Context and Problem Statement

[I-61](../product/specs/i61-account-security.md) slice 8 lets a player sign in with a passkey. The
specification already rules out Auth.js's own passkey provider: it is experimental, pins a library of
2024, and lets a signed-out visitor create an account (requirement 3.2).

Three questions were left. Where is a challenge kept, so that it serves once on every server instance?
Which address are passkeys made for, on a site that also runs on preview addresses and may move to a
domain of its own? And who compares the signature counter, when two sign-ins can arrive together?

## Decision Drivers

- A challenge serves once, whatever the answer, on any instance.
- Nothing a client writes, such as the `Host` header, decides what an answer is checked against.
- The site works as before until the migration is applied, and in browsers without passkeys.
- Signing in with a passkey opens the same session as any other sign-in ([ADR 0015](0015-session-registry.md)).

## Considered Options

For the challenge:

1. **A row of `AuthChallenge`, deleted by the statement that reads it.**
2. A signed cookie. It needs no table, but a copy of it can be shown again: "once" needs a server's memory.

For the address:

1. **One address, from the configuration. No passkeys elsewhere.**
2. The address of the request. A client writes it, and each preview would make passkeys that open nothing
   the next day.

## Decision Outcome

Chosen: option 1 in both cases.

- `DELETE … RETURNING` takes the challenge first, before anything else is checked. It is bound to its
  kind (adding, signing in, proving) and, but for a sign-in, to the account and the session that asked.
- `relyingParty()` (`src/lib/auth/passkeys/relying-party.ts`) reads the configuration. In production it is
  the address of the canonical links. Locally it is `localhost`. **On a Vercel preview there is none**: the
  routes answer 503, the settings do not show the section, and the sign-in page has no button. The
  staging site is a preview for Vercel, so passkeys are tried in the Playwright journey and locally.
- `@simplewebauthn/server` checks the answer. It is given 0 as the last counter, and the store compares
  the real one in the `UPDATE` that notes the use, so that two copies of a key cannot both pass.
- A Credentials provider named `passkey` starts the session.
- A recent proof is asked before the challenge of a new passkey is sent, not again when it comes back:
  the challenge belongs to that session, lasts five minutes and serves once.

### Consequences

- Good, because a stolen database holds nothing that signs in: public keys, and challenges of five
  minutes.
- Good, because no visitor's request decides which site an answer is checked for.
- Bad, because **a move to another domain makes every passkey unusable**. Their owners sign in another
  way and add a new one. A player whose only way in is a passkey would be locked out; none can be in that
  position today, since a password cannot be removed nor Google unlinked. Settle the domain, or publish
  [related origins](https://www.w3.org/TR/webauthn-3/#sctn-related-origins), before slice 10 or 12 allows
  it.
- Bad, because the sign-in page writes one row each time it opens in a browser that can fill in a
  passkey, and one every four minutes while it stays open. A later request deletes up to 100 expired rows.

### Confirmation

`check-passkey.test.ts` and `register-passkey.test.ts` run the real library against a software
authenticator: another origin, another domain, a challenge shown twice or late or by another session, no
user verification, a wrong key, a counter that goes backwards. The contract suites run on the fakes and,
when asked, on PostgreSQL. `e2e/passkeys.spec.ts` uses Chromium's virtual authenticator.

## More Information

- W3C, Web Authentication Level 3, <https://www.w3.org/TR/webauthn-3/> (read 2026-12-27)
- SimpleWebAuthn 14.2 documentation, <https://simplewebauthn.dev/docs/packages/server> (read 2026-12-27)
