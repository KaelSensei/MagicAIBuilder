/**
 * A giver's reservations on several lists, and under several links of one list (I-56 slice 4).
 */
import { describe, expect, it } from "vitest";
import { giftRef } from "@/lib/collection/wanted/gifts/gift-ref";
import type { HeldReservation, ReservedList } from "./gift-reservation-store";
import { heldLists } from "./held-lists";
import { hashOfSecret } from "./reservation-hash";

const NOW = new Date("2026-12-29T10:00:00.000Z");
const ANAS: ReservedList = {
  id: "list-of-ana",
  ownerId: "ana",
  token: "new-token",
  round: 0,
  resetAt: null,
};
const DINAS: ReservedList = { ...ANAS, id: "list-of-dina", token: "other" };

const held = (
  id: string,
  list: ReservedList,
  token: string
): HeldReservation => ({
  list,
  reservation: {
    id,
    giftId: `gift-of-${id}`,
    cardName: "Sol Ring",
    copies: 1,
    reserverId: null,
    keyHash: "hash-of-ben",
    linkHash: hashOfSecret(token),
    state: "active",
    round: 0,
    isOnThePage: true,
    createdAt: NOW,
    renewedAt: null,
  },
});

describe("a giver's lists", () => {
  it("are told apart, the one they reserved on last first", () => {
    const lists = heldLists(
      [
        held("3", DINAS, "other"),
        held("2", ANAS, "new-token"),
        held("1", DINAS, "other"),
      ],
      NOW
    );
    expect(
      lists.map(({ reservations }) => reservations.map(({ id }) => id))
    ).toEqual([["3", "1"], ["2"]]);
    expect(lists.map(({ link }) => link)).toEqual([
      { state: "same", path: "/wishlist/other" },
      { state: "same", path: "/wishlist/new-token" },
    ]);
  });

  it("open for a giver who reserved under the present link too, not only under the old one", () => {
    const [list] = heldLists(
      [held("2", ANAS, "new-token"), held("1", ANAS, "old-token")],
      NOW
    );
    expect(list?.link).toEqual({ state: "same", path: "/wishlist/new-token" });
  });
});

it("a gift's name on its page is short, and another one under another link", () => {
  expect(giftRef("a-token", "an-item")).toMatch(/^[\w-]{16}$/);
  expect(giftRef("a-token", "an-item")).not.toBe(giftRef("other", "an-item"));
});
