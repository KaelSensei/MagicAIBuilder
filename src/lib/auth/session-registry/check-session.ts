/**
 * Whether a session still stands: the one rule behind every server read of the
 * session (I-61 requirement 1.2).
 *
 * Identity context, application.
 *
 * @module auth/session-registry/check-session
 */
import type { SecurityLog } from "@/lib/auth/security-log/security-log";
import { isLastSeenStale, isLive } from "./session-lifetime";
import type {
  CheckedSession,
  SessionAccount,
  SessionStore,
} from "./session-store";
import type { TokenSession } from "./session-token";

/** What the registry needs of its surroundings. */
export interface SessionRegistryPorts {
  readonly store: SessionStore;
  /** What the account's owner reads in Settings → Security. */
  readonly log: SecurityLog;
  readonly now: () => Date;
  /** Told of a write the request went on without. */
  readonly onFailure: (action: string, error: unknown) => void;
}

/** The session to check: the account the token names, and its session. */
export interface SessionClaim extends TokenSession {
  readonly userId: string;
}

/** What the registry says of a session. */
export type SessionStanding =
  | {
      readonly kind: "registered";
      readonly account: SessionAccount;
      readonly record: CheckedSession;
    }
  /** It stands, and its row is still to be written. */
  | { readonly kind: "unregistered"; readonly account: SessionAccount }
  /** Its account is gone, or it was ended, ran out or never had a row. */
  | { readonly kind: "over" };

const OVER: SessionStanding = { kind: "over" };

/**
 * Checks a session in one read, and notes at most once an hour that it is in
 * use.
 *
 * @throws when the store cannot be read. The caller then knows nothing: it
 *   must neither serve the player's data nor sign them out.
 */
export async function checkSession(
  {
    store,
    now,
    onFailure,
  }: Pick<SessionRegistryPorts, "store" | "now" | "onFailure">,
  claim: SessionClaim
): Promise<SessionStanding> {
  const found = await store.find(claim);
  if (found === null) return OVER;

  const { account, record } = found;
  const at = now();
  // Without its table the registry knows of no session, ended or not.
  if (record === "no-registry") return { kind: "unregistered", account };
  if (record === null) {
    const { unregisteredUntil } = claim;
    return unregisteredUntil !== undefined && at.getTime() < unregisteredUntil
      ? { kind: "unregistered", account }
      : OVER;
  }
  if (!isLive(record, at)) return OVER;

  if (isLastSeenStale(record, at)) {
    // Awaited: a serverless instance can freeze once it has answered.
    await store
      .touch(claim, at)
      .catch((error: unknown) => onFailure("touch", error));
  }
  return { kind: "registered", account, record };
}
