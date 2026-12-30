/**
 * What the owner's side does to the reservations of their list, as cases of the
 * `GiftReservationStore` contract.
 *
 * @module collection/wanted/gifts/reservations/testing/gift-reservation-owner-cases
 */
import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import {
  aBrowser,
  aReservation,
  closeToGifts,
  NOW,
  reserve,
  shared,
  type GiftReservationStoreCase,
} from "./gift-reservation-store-kit";

/** The owner removes cards, clears the list, changes the link, and accounts are deleted. */
export const OWNER_CASES: readonly GiftReservationStoreCase[] = [
  {
    name: "says of a card that left the page that it did, and keeps its name",
    run: async (harness) => {
      const { store, items } = harness;
      const { ownerId, token, ids } = await shared(harness, ["A", "B"]);
      const giver = aBrowser();
      for (const giftId of ids) {
        await reserve(store, token, aReservation(giftId, giver));
      }

      await items.remove(ownerId, ids[0]);
      await closeToGifts(items, ownerId, ids[1]);

      const held = await store.heldBy(giver);
      expect(held.map(({ reservation }) => reservation)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            giftId: null,
            isOnThePage: false,
            cardName: "Sol Ring",
          }),
          expect.objectContaining({ giftId: ids[1], isOnThePage: false }),
        ])
      );
      expect(held).toHaveLength(2);
    },
  },
  {
    name: "starts a new round when the owner clears the list, and still tells the giver",
    run: async (harness) => {
      const { store, settings } = harness;
      const { ownerId, token, ids } = await shared(harness, ["A"]);
      const giver = aBrowser();
      await reserve(store, token, aReservation(ids[0], giver));

      await settings.clearReservations(ownerId, NOW);

      const board = await store.read(token);
      expect(board?.list).toMatchObject({ round: 1, resetAt: NOW });
      expect(board?.made).toEqual([]);
      expect(await store.heldBy(giver)).toMatchObject([
        { list: { round: 1, resetAt: NOW }, reservation: { round: 0 } },
      ]);
      await reserve(store, token, aReservation(ids[0], giver));
      expect((await store.read(token))?.made).toMatchObject([{ round: 1 }]);
    },
  },
  {
    name: "keeps the reservations when the link is replaced, turned off and on again",
    run: async (harness) => {
      const { store, settings } = harness;
      const { ownerId, token, ids } = await shared(harness, ["A"]);
      const id = await reserve(store, token, aReservation(ids[0], aBrowser()));
      const [second, third] = [randomUUID(), randomUUID()];

      await settings.replace(ownerId, { current: token, next: second });
      expect(await store.read(token)).toBeNull();
      expect((await store.read(second))?.made).toMatchObject([{ id }]);

      await settings.close(ownerId);
      expect(await store.read(second)).toBeNull();
      await settings.open(ownerId, third);
      expect((await store.read(third))?.made).toMatchObject([{ id }]);
    },
  },
  {
    name: "keeps a reservation whose giver deleted their account, for nobody",
    run: async (harness) => {
      const { store, seedAccount, deleteAccount } = harness;
      const { token, ids } = await shared(harness, ["A"]);
      const ben = { accountId: await seedAccount(), keyHash: null };
      await reserve(store, token, aReservation(ids[0], ben));

      await deleteAccount(ben.accountId);

      expect((await store.read(token))?.made).toMatchObject([
        { reserverId: null, keyHash: null, state: "active" },
      ]);
      expect(await store.heldBy(ben)).toEqual([]);
    },
  },
  {
    name: "deletes the reservations with the account of the list's owner",
    run: async (harness) => {
      const { store, deleteAccount } = harness;
      const { ownerId, token, ids } = await shared(harness, ["A"]);
      const giver = aBrowser();
      await reserve(store, token, aReservation(ids[0], giver));
      await deleteAccount(ownerId);
      expect(await store.read(token)).toBeNull();
      expect(await store.heldBy(giver)).toEqual([]);
    },
  },
];
