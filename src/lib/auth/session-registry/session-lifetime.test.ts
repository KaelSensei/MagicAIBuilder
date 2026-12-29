import { describe, expect, it } from "vitest";
import {
  ABSOLUTE_LIMIT_MS,
  absoluteExpiryFrom,
  INACTIVITY_LIMIT_MS,
  isLastSeenStale,
  isLive,
  LAST_SEEN_RESOLUTION_MS,
  type SessionRecord,
} from "./session-lifetime";

const OPENED = new Date("2026-12-27T10:00:00.000Z");
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function aRecord(overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    lastSeenAt: OPENED,
    absoluteExpiresAt: absoluteExpiryFrom(OPENED),
    revokedAt: null,
    ...overrides,
  };
}
const after = (ms: number) => new Date(OPENED.getTime() + ms);

describe("how long a session stands", () => {
  it("allows seven days without use and thirty in all (I-61 1.3)", () => {
    expect([INACTIVITY_LIMIT_MS / DAY, ABSOLUTE_LIMIT_MS / DAY]).toEqual([
      7, 30,
    ]);
  });

  it("runs out seven days after the last use, plus the hour the row can lag", () => {
    const limit = 7 * DAY + LAST_SEEN_RESOLUTION_MS;
    expect(isLive(aRecord(), after(limit - 1))).toBe(true);
    expect(isLive(aRecord(), after(limit))).toBe(false);
  });

  it("runs out thirty days after the sign-in, even in use", () => {
    const inUse = aRecord({ lastSeenAt: after(30 * DAY - HOUR) });
    expect(isLive(inUse, after(30 * DAY - 1))).toBe(true);
    expect(isLive(inUse, after(30 * DAY))).toBe(false);
  });

  it("is over as soon as it is ended", () => {
    expect(isLive(aRecord({ revokedAt: OPENED }), OPENED)).toBe(false);
  });

  it("is worth noting as used again after an hour", () => {
    expect(isLastSeenStale(aRecord(), after(HOUR - 1))).toBe(false);
    expect(isLastSeenStale(aRecord(), after(HOUR))).toBe(true);
  });
});
