/**
 * Who may read the saved copy (I-19 requirements 3.1 to 3.3): the account that
 * saved it, while its sign-in lasts.
 */
import { describe, expect, it } from "vitest";
import { offlineAccess, type SessionAnswer } from "./access";
import type { OfflineLease } from "./lease";

const HOUR = 60 * 60 * 1000;
const SAVED_AT = Date.UTC(2026, 11, 20, 18);
const LEASE: OfflineLease = {
  copyId: "copy-1",
  accountId: "player-a",
  deckId: "deck-1",
  confirmedAt: SAVED_AT,
  expiresAt: SAVED_AT + 100 * HOUR,
};
const NO_ANSWER: SessionAnswer = { kind: "unknown" };
const signedInAs = (accountId: string, expiresAt = 0): SessionAnswer => ({
  kind: "signedIn",
  accountId,
  expiresAt,
});

describe("with an answer about the session", () => {
  it("opens the copy to the account that saved it, for as long as its sign-in now lasts", () => {
    const now = SAVED_AT + 200 * HOUR;

    expect(
      offlineAccess(LEASE, signedInAs("player-a", now + HOUR), now)
    ).toEqual({
      kind: "open",
      lease: { ...LEASE, confirmedAt: now, expiresAt: now + HOUR },
    });
  });

  it("withdraws the copy from any other account", () => {
    expect(
      offlineAccess(LEASE, signedInAs("player-b", SAVED_AT * 2), SAVED_AT)
    ).toEqual({ kind: "withdrawn", reason: "otherAccount" });
  });

  it("withdraws the copy once nobody is signed in", () => {
    expect(offlineAccess(LEASE, { kind: "signedOut" }, SAVED_AT)).toEqual({
      kind: "withdrawn",
      reason: "signedOut",
    });
  });
});

describe("with no answer about the session, as in a room with no signal", () => {
  it("opens the copy until the moment its account's sign-in ends", () => {
    expect(offlineAccess(LEASE, NO_ANSWER, LEASE.expiresAt - 1)).toEqual({
      kind: "open",
      lease: LEASE,
    });
    expect(offlineAccess(LEASE, NO_ANSWER, LEASE.expiresAt)).toEqual({
      kind: "withdrawn",
      reason: "expired",
    });
  });

  it("keeps the copy shut, without deleting it, while the device's clock reads earlier than the last check", () => {
    expect(offlineAccess(LEASE, NO_ANSWER, SAVED_AT - HOUR)).toEqual({
      kind: "open",
      lease: LEASE,
    });
    expect(offlineAccess(LEASE, NO_ANSWER, SAVED_AT - HOUR - 1)).toEqual({
      kind: "clockBehind",
    });
  });
});

it("has nothing to open when no copy is saved, whoever is signed in", () => {
  for (const answer of [
    NO_ANSWER,
    signedInAs("player-a"),
    { kind: "signedOut" } as const,
  ]) {
    expect(offlineAccess(null, answer, SAVED_AT)).toEqual({ kind: "none" });
  }
});
