/**
 * Writes and ends sessions as Auth.js opens, re-issues and closes them (I-61
 * requirements 1.1 and 1.7). `config.ts` calls these from its callbacks.
 *
 * Identity context, application. A registry that fails never decides anything
 * here: a sign-in goes on and gets its row at a later request, and a session
 * that cannot be checked is kept, not ended. No player data depends on that:
 * `current-session.ts` checks again before every read of it.
 *
 * @module auth/session-registry/register-session
 */
import type { JWT } from "next-auth/jwt";
import { oldestEventKept } from "@/lib/auth/security-log/security-log";
import {
  checkSession,
  type SessionRegistryPorts,
  type SessionStanding,
} from "./check-session";
import { absoluteExpiryFrom, RETENTION_MS } from "./session-lifetime";
import type { SessionKey, SignInMethod, SignInPlace } from "./session-store";
import { markRegistered, sessionOfToken } from "./session-token";

/** How and where a session was opened. */
export interface SessionOrigin {
  readonly method: SignInMethod | null;
  /** Reads the place only when a row is written. */
  readonly placeFor: (userId: string) => SignInPlace;
}

/** The session a token names, or null when it names no account or no session. */
function keyOf(token: JWT) {
  const session = sessionOfToken(token);
  return typeof token.id === "string" && token.id !== "" && session !== null
    ? { userId: token.id, ...session }
    : null;
}

/** A session without a row, and the token that names it. */
interface Unregistered {
  readonly key: SessionKey;
  readonly token: JWT;
}

async function writeSession(
  { store, now }: SessionRegistryPorts,
  { key: { userId, sid }, token }: Unregistered,
  { method, placeFor }: SessionOrigin
): Promise<Date> {
  const createdAt = now();
  const absoluteExpiresAt = absoluteExpiryFrom(createdAt);
  await store.open({
    userId,
    sid,
    method,
    ...placeFor(userId),
    createdAt,
    absoluteExpiresAt,
    reauthenticatedAt:
      typeof token.signedInAt === "number" ? new Date(token.signedInAt) : null,
  });
  return absoluteExpiresAt;
}

/**
 * Gives a session its row and says so in its token. A failure leaves the token
 * waiting for its row.
 */
async function register(
  ports: SessionRegistryPorts,
  session: Unregistered,
  origin: SessionOrigin
): Promise<void> {
  try {
    markRegistered(session.token, await writeSession(ports, session, origin));
  } catch (error) {
    ports.onFailure("open", error);
  }
}

/**
 * Registers the session a sign-in just opened, ends the one it replaces in the
 * same browser and notes the sign-in in the account's log. Then it deletes some
 * rows nobody needs any more: the site has no scheduled job. The token is
 * marked in place.
 *
 * Each write stands alone: one that fails is logged and holds back no other.
 */
export async function registerSignIn(
  ports: SessionRegistryPorts,
  token: JWT,
  origin: SessionOrigin
): Promise<void> {
  const key = keyOf(token);
  if (key === null) return;
  const { method } = origin;
  const { deviceId, ...place } = origin.placeFor(key.userId);
  const placeFor = () => ({ deviceId, ...place });
  await register(ports, { key, token }, { method, placeFor });

  const { store, log } = ports;
  const at = ports.now();
  const attempt = (action: string, write: Promise<void>) =>
    write.catch((error: unknown) => ports.onFailure(action, error));
  await Promise.all([
    deviceId && attempt("replace", store.replace(key, deviceId, at)),
    attempt(
      "log",
      log.record(key.userId, { type: "sign-in", method, ...place, at })
    ),
    attempt(
      "forget",
      store.forgetExpired(new Date(at.getTime() - RETENTION_MS))
    ),
    attempt("forget-log", log.forget(oldestEventKept(at))),
  ]);
}

/**
 * Checks the session before Auth.js issues its token again, and gives a row to
 * one that has none yet: a session opened before the registry, or while it
 * failed.
 *
 * @returns null when the session is over: Auth.js then clears the cookie
 */
export async function renewSession(
  ports: SessionRegistryPorts,
  token: JWT,
  placeFor: SessionOrigin["placeFor"]
): Promise<JWT | null> {
  const key = keyOf(token);
  if (key === null) return token;

  let standing: SessionStanding;
  try {
    standing = await checkSession(ports, key);
  } catch (error) {
    // Auth.js clears the cookie when this throws: an outage would sign out
    // every player who opens a page.
    ports.onFailure("check", error);
    return token;
  }

  switch (standing.kind) {
    case "over":
      return null;
    case "registered":
      markRegistered(token, standing.record.absoluteExpiresAt);
      return token;
    case "unregistered":
      await register(ports, { key, token }, { method: null, placeFor });
      return token;
    default: {
      const unhandled: never = standing;
      return unhandled;
    }
  }
}

/**
 * Ends the session of the token that signs out. One without a row gets it
 * first, so that a copy of its token is refused too.
 *
 * A failure is logged: the browser is signed out all the same, and a copy of
 * the token then lasts until it expires.
 */
export async function endSession(
  ports: SessionRegistryPorts,
  token: JWT | null,
  placeFor: SessionOrigin["placeFor"]
): Promise<void> {
  const key = token && keyOf(token);
  if (!token || !key) return;
  try {
    if (key.unregisteredUntil !== undefined) {
      await writeSession(ports, { key, token }, { method: null, placeFor });
    }
    await ports.store.revoke(key, "signed-out", ports.now());
  } catch (error) {
    ports.onFailure("revoke", error);
  }
}
