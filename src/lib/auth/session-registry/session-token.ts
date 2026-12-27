/**
 * What the Auth.js token says about its row in the session registry (I-61
 * requirement 1.1). The token names the row; only the row says whether the
 * session still stands.
 *
 * Identity context. Pure, and safe on the Edge runtime: the middleware issues
 * tokens again too.
 *
 * | Token                | Carries                      | Its row                         |
 * | -------------------- | ---------------------------- | ------------------------------- |
 * | registered           | `sid`, `endsAt`              | must exist                      |
 * | waiting for its row  | `sid`, `unregisteredUntil`   | may be missing until that date  |
 * | from before the registry | neither                  | is named after the token's `jti` |
 *
 * @module auth/session-registry/session-token
 */
import type { JWT } from "next-auth/jwt";
import { INACTIVITY_LIMIT_MS } from "./session-lifetime";

/** 128 bits, as requirement 1.1 asks. */
const SID_BYTES = 16;

/** The session a token names. */
export interface TokenSession {
  readonly sid: string;
  /**
   * Until when the session stands without a row, in milliseconds since 1970.
   * Undefined once its row was written: from then on, no row means no session.
   */
  readonly unregisteredUntil?: number;
}

/** A new random session id. */
export function newSid(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(SID_BYTES));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    ""
  );
}

/** Names a session just opened. It waits for its row, which only Node can write. */
export function nameNewSession(token: JWT, now: number): void {
  token.sid = newSid();
  token.unregisteredUntil = now + INACTIVITY_LIMIT_MS;
}

/**
 * The session a token names, whatever version of the site issued it.
 *
 * A token without a `sid` comes from a version without the registry. Auth.js
 * gives every token a random UUID, `jti`, which becomes its `sid`: two copies
 * of one token name one session, so ending one ends the other. It stands
 * without a row for what was left of its own seven days, no longer.
 */
export function sessionOfToken(token: JWT): TokenSession | null {
  if (typeof token.sid === "string") {
    return typeof token.unregisteredUntil === "number"
      ? { sid: token.sid, unregisteredUntil: token.unregisteredUntil }
      : { sid: token.sid };
  }
  const { jti, iat } = token;
  if (typeof jti !== "string" || typeof iat !== "number") return null;
  return {
    sid: jti,
    unregisteredUntil: iat * 1000 + INACTIVITY_LIMIT_MS,
  };
}

/**
 * Writes the name of an older token's session into it. Auth.js gives a token a
 * new `jti` each time it issues it, so the first one seen has to stay.
 */
export function keepSessionName(token: JWT): void {
  const session = sessionOfToken(token);
  if (session === null) return;
  token.sid = session.sid;
  if (session.unregisteredUntil !== undefined) {
    token.unregisteredUntil = session.unregisteredUntil;
  }
}

/** Notes that the session has its row, and when it ends at the latest. */
export function markRegistered(token: JWT, absoluteExpiresAt: Date): void {
  delete token.unregisteredUntil;
  token.endsAt = absoluteExpiresAt.getTime();
}

/**
 * The end of the session as the browser is told it: a saved offline deck stays
 * open until then (ADR 0012), so it must not outlive the absolute limit.
 */
export function sessionEnd(token: JWT, cookieExpires: string): string {
  if (typeof token.endsAt !== "number") return cookieExpires;
  return new Date(
    Math.min(token.endsAt, Date.parse(cookieExpires))
  ).toISOString();
}
