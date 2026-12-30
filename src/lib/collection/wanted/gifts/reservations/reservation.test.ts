/**
 * When a reservation holds, and what its giver may still do with it (I-56 slice 4).
 */
import { describe, expect, it } from "vitest";
import {
  changedBy,
  heldUntil,
  isGiversOwn,
  openCopies,
  standingOf,
  type ReservationFacts,
  type ReservationState,
} from "./reservation";

const DAY = 24 * 60 * 60 * 1000;
const MADE = new Date("2026-12-01T10:00:00.000Z");
const after = (days: number, ms = 0) =>
  new Date(MADE.getTime() + days * DAY + ms);
const A_LIST = { round: 0, now: after(1) };

const aReservation = (
  over: Partial<ReservationFacts> = {}
): ReservationFacts => ({
  state: "active",
  copies: 1,
  round: 0,
  isOnThePage: true,
  createdAt: MADE,
  renewedAt: null,
  ...over,
});

describe("how a reservation stands", () => {
  it("holds for 30 days, to the millisecond", () => {
    expect(heldUntil(aReservation())).toEqual(after(30));
    expect(standingOf(aReservation(), { ...A_LIST, now: after(30, -1) })).toBe(
      "active"
    );
    expect(standingOf(aReservation(), { ...A_LIST, now: after(30) })).toBe(
      "lapsed"
    );
  });

  it("holds for 30 days more from its renewal", () => {
    const renewed = aReservation({ renewedAt: after(20) });
    expect(heldUntil(renewed)).toEqual(after(50));
    expect(standingOf(renewed, { ...A_LIST, now: after(49) })).toBe("active");
    expect(standingOf(renewed, { ...A_LIST, now: after(50) })).toBe("lapsed");
  });

  it("does not lapse once bought", () => {
    const bought = aReservation({ state: "bought" });
    expect(standingOf(bought, { ...A_LIST, now: after(400) })).toBe("bought");
  });

  it.each<ReservationState>(["active", "bought"])(
    "counts for nothing once its card left the page, when %s",
    (state) => {
      const gone = aReservation({ state, isOnThePage: false });
      expect(standingOf(gone, A_LIST)).toBe("void");
      expect(standingOf(gone, { ...A_LIST, now: after(31) })).toBe("void");
    }
  );

  it.each<ReservationState>(["active", "bought"])(
    "counts for nothing once the list was cleared, when %s, its card gone or not",
    (state) => {
      const cleared = { ...A_LIST, round: 1 };
      expect(standingOf(aReservation({ state }), cleared)).toBe("reset");
      expect(
        standingOf(aReservation({ state, isOnThePage: false }), cleared)
      ).toBe("reset");
      expect(standingOf(aReservation({ state, round: 1 }), cleared)).toBe(
        state
      );
    }
  );

  it("stays released, whatever happens to the list", () => {
    const released = aReservation({ state: "released", isOnThePage: false });
    expect(standingOf(released, { round: 3, now: after(99) })).toBe("released");
  });
});

describe("the copies still open", () => {
  it("are those that no active or bought reservation takes", () => {
    const made = [
      aReservation({ copies: 2 }),
      aReservation({ copies: 1, state: "bought" }),
      aReservation({ copies: 4, state: "released" }),
      aReservation({ copies: 8, round: 1 }),
    ];
    expect(openCopies(9, made, A_LIST)).toBe(6);
    // The active one lapses, the bought one does not.
    expect(openCopies(9, made, { ...A_LIST, now: after(30) })).toBe(8);
  });

  it("are never fewer than none, when the owner now asks for less", () => {
    expect(openCopies(1, [aReservation({ copies: 3 })], A_LIST)).toBe(0);
  });
});

describe("whose reservation it is", () => {
  const account = { reserverId: "ben", keyHash: null };
  const browser = { reserverId: null, keyHash: "hash" };
  it("is its account's, or that of whoever has its key", () => {
    expect(isGiversOwn(account, { accountId: "ben", keyHash: null })).toBe(
      true
    );
    expect(isGiversOwn(browser, { accountId: null, keyHash: "hash" })).toBe(
      true
    );
    expect(isGiversOwn(browser, { accountId: "ben", keyHash: "hash" })).toBe(
      true
    );
  });

  it("is nobody else's, and an account that was deleted leaves it to nobody", () => {
    expect(isGiversOwn(account, { accountId: "cleo", keyHash: "hash" })).toBe(
      false
    );
    expect(isGiversOwn(browser, { accountId: "ben", keyHash: "other" })).toBe(
      false
    );
    const orphan = { reserverId: null, keyHash: null };
    expect(isGiversOwn(orphan, { accountId: null, keyHash: null })).toBe(false);
    expect(isGiversOwn(account, { accountId: null, keyHash: null })).toBe(
      false
    );
  });
});

describe("what a giver changes", () => {
  const now = after(5);
  it("marks an active one bought, and keeps it 30 more days", () => {
    expect(changedBy("bought", "active", now)).toEqual({ state: "bought" });
    expect(changedBy("renew", "active", now)).toEqual({ renewedAt: now });
  });

  it("gives up any of them, one that no longer counts included", () => {
    for (const standing of [
      "active",
      "bought",
      "lapsed",
      "reset",
      "void",
    ] as const) {
      expect(changedBy("release", standing, now)).toEqual({
        state: "released",
      });
    }
  });

  it("changes nothing when asked twice, or when a bought one is renewed", () => {
    expect(changedBy("bought", "bought", now)).toEqual({});
    expect(changedBy("renew", "bought", now)).toEqual({});
    expect(changedBy("release", "released", now)).toEqual({});
  });

  it("cannot bring back one that no longer counts", () => {
    for (const standing of ["lapsed", "reset", "void", "released"] as const) {
      expect(changedBy("bought", standing, now)).toBeNull();
      expect(changedBy("renew", standing, now)).toBeNull();
    }
  });
});
