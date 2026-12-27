---
status: accepted
date: 2026-12-27
decision-makers: Project owner
---

# Hash passwords with Argon2id through a native library, and check both algorithms while bcrypt hashes remain

## Context and Problem Statement

Sign-up accepted 128 characters and hashed them with bcrypt, which reads 72 bytes and ignores the
rest. [I-61](../product/specs/i61-account-security.md) requirement 5.5 asks for Argon2id, with each
bcrypt hash replaced at its owner's next sign-in. No password reset exists yet, so an account locked
out by the change stays locked out.

Which Argon2 implementation, at what cost, and how do the two algorithms live side by side?

## Decision Drivers

- A sign-in that works today works tomorrow.
- The response time does not tell which addresses have a password (requirement 8.6).
- The code runs on Vercel's Node.js runtime, in CI and in the Docker E2E image, whatever their Node
  version, and never reaches a browser or the Edge middleware.

## Considered Options

1. **`@node-rs/argon2`**: Rust, prebuilt for each platform.
2. **`crypto.argon2`** of Node.js itself.
3. **`argon2`** (node-argon2): C, prebuilt or compiled at install.
4. **`hash-wasm`**: WebAssembly.

## Decision Outcome

Chosen option: 1, behind one port, `PasswordHasher` (`src/lib/auth/password-hasher.ts`), whose adapter
is the only file that names a library.

- **Cost:** 19 MiB, 2 passes, 1 thread, one of the equivalent minimums of
  [OWASP's Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
  (read 2026-12-27). The one that takes 46 MiB costs more memory for the same defence.
- **Both algorithms run at every check**, against a dummy hash where the account has none. An unknown
  address, an account on bcrypt and one on Argon2id then take the same time.
- **The new hash is stored only if the old one is still there**, in one `UPDATE`. A failure is logged
  without its message and does not fail the sign-in.
- **A bcrypt hash stays when the password fills its 72 bytes.** bcrypt cannot say whether the text
  after them was right. Hashing a slip there would lock the player out at the next sign-in.

### Consequences

- Good, because a new password is checked to its last character.
- Good, because the library is native code on worker threads: a check is about 33 ms, off the event
  loop.
- Bad, because a check still costs bcrypt's 290 ms on the event loop, as before, until the bcrypt
  half is removed.
- Bad, because an account whose password has 72 bytes or more keeps its truncated check until the
  player can change the password (I-61 slice 6).
- Bad, because a native binary must reach the server bundle. `@node-rs/argon2` is on Next.js's own
  list of packages it does not bundle, and its file tracing finds the binary.

### Confirmation

One contract suite runs on the adapter and on the fake. `password-hash.test.ts` holds the cost, and
that the dummy hashes cost the same as real ones.

## Pros and Cons of the Options

### Node.js's own `crypto.argon2`

- Good, because it needs no dependency.
- Bad, because it is absent from Node 22.24, which CI and development use. It is there in Node 26.15,
  the E2E image's. No file pins the version Vercel runs.

### `argon2` (node-argon2)

- Good, because it is maintained and also runs on worker threads.
- Bad, because it brings an install script, which pnpm blocks here so that only its prebuilt files
  would serve, and four dependencies.

### `hash-wasm`

- Good, because one file runs everywhere.
- Bad, because WebAssembly runs on the event loop, so each check would stop the others.

## More Information

- [Node.js versions on Vercel](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
  (read 2026-12-27).
- Revisit when CI, the E2E image and Vercel all run a Node version with `crypto.argon2`: its hashes can
  be written in the same format, so only the adapter changes.
- Remove the bcrypt half once no `User.password` starts with `$2`.
