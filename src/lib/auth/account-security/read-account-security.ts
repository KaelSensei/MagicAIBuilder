/**
 * Reads what Settings → Security shows of an account: its live sessions and
 * the latest lines of its log (I-61 requirements 1.5 and 9.1).
 *
 * Identity context, application.
 *
 * @module auth/account-security/read-account-security
 */
import {
  oldestEventKept,
  type SecurityLog,
} from "@/lib/auth/security-log/security-log";
import type {
  SessionKey,
  SessionStore,
} from "@/lib/auth/session-registry/session-store";
import {
  EVENTS_SHOWN_AT_MOST,
  type AccountSecurity,
} from "./security-contract";

/** What the reading needs from the outside. */
export interface AccountSecurityPorts {
  readonly sessions: Pick<SessionStore, "listLive">;
  readonly log: Pick<SecurityLog, "latest">;
  readonly now: () => Date;
}

/**
 * @param asking - the session that asks, marked in the list
 * @throws when the database does not answer
 */
export async function readAccountSecurity(
  { sessions, log, now }: AccountSecurityPorts,
  asking: SessionKey
): Promise<AccountSecurity> {
  const at = now();
  const [live, events] = await Promise.all([
    sessions.listLive(asking, at),
    log.latest(asking.userId, oldestEventKept(at), EVENTS_SHOWN_AT_MOST),
  ]);
  return {
    sessions:
      live?.map(({ createdAt, lastSeenAt, ...session }) => ({
        ...session,
        createdAt: createdAt.toISOString(),
        lastSeenAt: lastSeenAt.toISOString(),
      })) ?? null,
    events:
      events?.map(({ at: happenedAt, ...event }) => ({
        ...event,
        at: happenedAt.toISOString(),
      })) ?? null,
  };
}
