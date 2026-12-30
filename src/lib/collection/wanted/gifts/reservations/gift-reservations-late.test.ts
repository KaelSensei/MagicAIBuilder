/**
 * What a giver reads when the owner acts between the moment the link is recognised and the moment the
 * list is held (I-56 slice 4).
 */
import { beforeEach, describe, expect, it } from "vitest";
import { makeGiftReservations } from "./gift-reservations";
import type { GiftReservationStore } from "./gift-reservation-store";
import type { Giver } from "./reservation";
import {
  aSharedList,
  TOKEN,
  type SharedListWorld,
} from "./testing/reservation-world";

const BEN: Giver = { accountId: null, keyHash: "hash-of-ben" };

let world: SharedListWorld;
beforeEach(async () => {
  world = await aSharedList();
});
/** The use cases over a store in which the owner was a little faster. */
const over = (store: Partial<GiftReservationStore>) =>
  makeGiftReservations({
    settings: world.settings,
    store: { ...world.store, ...store },
    now: world.now,
  });

describe("an owner who is faster than the giver", () => {
  it("has turned the link off: nothing is told and nothing reserved", async () => {
    const reservations = over({
      read: async () => null,
      atList: async () => null,
    });
    expect(await reservations.marks(TOKEN, BEN)).toEqual({ kind: "closed" });
    expect(
      await reservations.reserve(TOKEN, BEN, { gift: world.ring, copies: 1 })
    ).toEqual({ kind: "closed" });
  });

  it("has removed the card: it is gone", async () => {
    const reservations = over({
      atList: (token, work) =>
        world.store.atList(token, (desk) =>
          work({ ...desk, add: async () => null })
        ),
    });
    expect(
      await reservations.reserve(TOKEN, BEN, { gift: world.ring, copies: 1 })
    ).toEqual({ kind: "gone" });
  });
});
