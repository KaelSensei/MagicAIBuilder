/**
 * Reads what Settings → Security shows of an account: its live sessions, what
 * opens it, its two-step sign-in and the latest lines of its log (I-61
 * requirements 1.5, 3.6, 4.3, 9.1 and 10.1).
 *
 * Identity context, application.
 *
 * @module auth/account-security/read-account-security
 */
import type { PasskeyStore } from "@/lib/auth/passkeys/passkey-store";
import {
  oldestEventKept,
  type SecurityLog,
} from "@/lib/auth/security-log/security-log";
import type {
  SessionKey,
  SessionStore,
} from "@/lib/auth/session-registry/session-store";
import type { TwoStepStore } from "@/lib/auth/two-step/two-step-store";
import {
  EVENTS_SHOWN_AT_MOST,
  type AccountSecurity,
} from "./security-contract";

/** What the reading needs from the outside. */
export interface AccountSecurityPorts {
  readonly sessions: Pick<SessionStore, "listLive">;
  readonly log: Pick<SecurityLog, "latest">;
  readonly passkeys: Pick<PasskeyStore, "waysIn">;
  readonly passkeysOffered: boolean;
  readonly twoStep: Pick<TwoStepStore, "statusOf">;
  /** Whether the server has the key of two-step sign-in. */
  readonly twoStepOffered: boolean;
  readonly now: () => Date;
}

/**
 * @param asking - the session that asks, marked in the list
 * @throws when the database does not answer
 */
export async function readAccountSecurity(
  ports: AccountSecurityPorts,
  asking: SessionKey
): Promise<AccountSecurity> {
  const { sessions, log, passkeys, passkeysOffered, twoStep } = ports;
  const at = ports.now();
  const [live, events, waysIn, status] = await Promise.all([
    sessions.listLive(asking, at),
    log.latest(asking.userId, oldestEventKept(at), EVENTS_SHOWN_AT_MOST),
    passkeys.waysIn(asking.userId),
    twoStep.statusOf(asking.userId),
  ]);
  return {
    passkeysOffered,
    twoStep: status && { ...status, isOffered: ports.twoStepOffered },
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
    waysIn: waysIn && {
      ...waysIn,
      passkeys: waysIn.passkeys.map(
        ({ createdAt, lastUsedAt, ...passkey }) => ({
          ...passkey,
          createdAt: createdAt.toISOString(),
          lastUsedAt: lastUsedAt?.toISOString() ?? null,
        })
      ),
    },
  };
}
