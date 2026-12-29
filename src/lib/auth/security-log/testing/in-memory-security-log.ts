/**
 * The in-memory fake of the `SecurityLog` port. Tests only.
 *
 * @module auth/security-log/testing/in-memory-security-log
 */
import type {
  SecurityEvent,
  SecurityLog,
} from "@/lib/auth/security-log/security-log";

/** A line and whose it is. */
export interface StoredEvent extends SecurityEvent {
  readonly userId: string;
}

/** The fake, with the calls a test reads it with. */
export interface InMemorySecurityLog {
  readonly log: SecurityLog;
  readonly events: () => readonly StoredEvent[];
  /** Deletes an account's lines, as the schema's cascade does. */
  readonly deleteAccount: (userId: string) => void;
}

/** Builds an empty log. */
export function inMemorySecurityLog(): InMemorySecurityLog {
  let events: readonly StoredEvent[] = [];
  return {
    events: () => events,
    deleteAccount: (userId) => {
      events = events.filter((event) => event.userId !== userId);
    },
    log: {
      record: async (userId, event) => {
        events = [...events, { userId, ...event }];
      },
      latest: async (userId, since, atMost) =>
        events
          .filter((event) => event.userId === userId && event.at >= since)
          .toSorted((one, other) => other.at.getTime() - one.at.getTime())
          .slice(0, atMost)
          .map(({ userId: _owner, ...event }) => event),
      forget: async (before) => {
        events = events.filter(({ at }) => at >= before);
      },
    },
  };
}
